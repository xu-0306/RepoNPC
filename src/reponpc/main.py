"""Production FastAPI entrypoint for RepoNPC."""

from __future__ import annotations

import asyncio
import hashlib
import logging
import sqlite3
import sys
import time
import uuid
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager, closing, suppress
from dataclasses import replace
from pathlib import Path
from threading import Lock
from typing import Any

import uvicorn
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.datastructures import Headers, MutableHeaders
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from reponpc.admin.analysis_selection import AnalysisModelPair, AnalysisSelectionRegistry
from reponpc.admin.auth import AdminSessionService
from reponpc.admin.backup_resources import validate_restore_resources
from reponpc.admin.batch_execution import PinnedBatchItemRunner
from reponpc.admin.batch_resolver import (
    ArchiveSafetyLimits,
    BatchCapacity,
    BatchPreflightPlanner,
    GitHubArchiveSource,
    GitHubRateLimiter,
    GitHubRESTMetadataResolver,
    UrllibGitHubArchiveTransport,
    UrllibGitHubRESTTransport,
)
from reponpc.admin.batch_runtime import (
    BatchRuntimeStore,
    SQLiteGitHubRateStateStore,
    SQLiteGitHubResolutionCache,
)
from reponpc.admin.batches import AnalysisBatchService, BatchStageGates
from reponpc.admin.chat_profiles import ChatProfile, ChatProfileRegistry
from reponpc.admin.embedding_profiles import (
    EmbeddingProfile,
    EmbeddingProfileError,
    EmbeddingProfileRegistry,
)
from reponpc.admin.embedding_reindex import (
    EmbeddingReindexCoordinator,
    ProductionFrozenProfileBuilder,
)
from reponpc.admin.faq import ReviewedFaq
from reponpc.admin.local_portfolio import LocalPortfolioError, LocalPortfolioStore
from reponpc.admin.local_publication import LocalArchiveResolver, LocalPublication
from reponpc.admin.maintenance import MaintenanceError, MaintenanceService
from reponpc.admin.maintenance_host import MaintenanceHost
from reponpc.admin.model_connections import (
    ModelConnectionError,
    ModelConnectionRegistry,
    ProtectedModelSecretStore,
)
from reponpc.admin.model_operations import OllamaModelOperationCoordinator
from reponpc.admin.onboarding import (
    CONTRIBUTION_MAX_OUTPUT_TOKENS,
    ContributionRuntime,
    GuidedOnboardingService,
    analysis_generation_policy_identity,
)
from reponpc.admin.operations import AdminOperations
from reponpc.admin.preview_assets import PreviewAssetStore
from reponpc.admin.scene import AdminSceneService, SceneServiceError
from reponpc.api.admin import create_admin_router
from reponpc.api.public import SetupState, create_public_router, error_response
from reponpc.api.visitor_gateway import VisitorGateway
from reponpc.api.visitor_ingress import VisitorChatWorkers
from reponpc.bundles.manager import BundleActivationError, BundleManager
from reponpc.chat.limits import ChatLimits
from reponpc.chat.policy_data import validate_policy_data
from reponpc.chat.service import GroundedChatService
from reponpc.config.environment import (
    EnvironmentIssue,
    EnvironmentSettings,
    EnvironmentValidationError,
    _canonical_origin,
    format_environment_error,
    load_environment,
)
from reponpc.config.private_files import is_owner_only, restrict_owner_only
from reponpc.i18n.catalog import translate
from reponpc.indexing.github import GitHubSourceResolver
from reponpc.indexing.github_publish_cache import GitHubPublishCache
from reponpc.indexing.passage_descriptions import PassageDescriptionGenerator
from reponpc.indexing.sources import EmbeddingIdentity, EmbeddingProvider
from reponpc.observability.logging import (
    CONTRIBUTION_SUGGEST_ROUTE,
    configure_logging,
    get_safe_logger,
)
from reponpc.providers import (
    BuiltinOnnxEmbeddingProvider,
    ChatProvider,
    OllamaChatProvider,
    OllamaEmbeddingProvider,
    OpenAICompatibleChatProvider,
    OpenAICompatibleEmbeddingProvider,
    ProviderCapabilities,
    ProviderError,
    RuntimeEmbeddingProvider,
)
from reponpc.providers.builtin_artifacts import (
    BuiltinArtifactError,
    builtin_embedding_identity,
    load_builtin_manifest,
    verify_builtin_artifacts,
)
from reponpc.providers.builtin_download import download_builtin_model
from reponpc.providers.builtin_http import PinnedBuiltinHttpTransport, PinnedGpuWheelTransport
from reponpc.providers.builtin_onnx import BuiltinDevice, gpu_available
from reponpc.providers.gpu_runtime import activate_gpu_runtime, install_gpu_runtime
from reponpc.providers.openai_responses import OpenAIResponsesChatProvider
from reponpc.providers.runtime import ProviderRuntime
from reponpc.runtime.chat_answer_settings import ChatAnswerSettings, ChatAnswerSettingsStore
from reponpc.runtime.database import RuntimeDatabase, RuntimeDatabaseError
from reponpc.scene.registry import default_scene_registry
from reponpc.sharing.pages import PagesSharingService
from reponpc.tailscale.service import TailscaleFunnelService


class PublicBoundaryMiddleware:
    """Check local hosts and attach safe headers without buffering ASGI disconnects."""

    def __init__(self, app: ASGIApp) -> None:
        self._app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return
        request_headers = Headers(scope=scope)
        contribution = scope["method"] == "POST" and scope["path"] == CONTRIBUTION_SUGGEST_ROUTE
        started = time.monotonic() if contribution else 0.0
        scope.setdefault("state", {})["request_id"] = _request_id(
            request_headers.get("X-Request-ID")
        )
        response_started = False

        def log_contribution_failure(status: int) -> None:
            stage, kind = scope["state"].get("contribution_failure", ("prepare", "unknown"))
            _CONTRIBUTION_LOGGER.emit(
                logging.ERROR if kind == "unknown" else logging.WARNING,
                f"admin.contribution.{stage}.{kind}",
                route_template=CONTRIBUTION_SUGGEST_ROUTE,
                status=status,
                latency_ms=(time.monotonic() - started) * 1000,
            )

        async def send_with_headers(message: Message) -> None:
            nonlocal response_started
            if message["type"] == "http.response.start":
                response_started = True
                if contribution and message["status"] >= 400:
                    log_contribution_failure(message["status"])
                response_headers = MutableHeaders(scope=message)
                response_headers["X-Request-ID"] = scope["state"]["request_id"]
                response_headers["Cache-Control"] = "no-store"
                for header, value in _SECURITY_HEADERS.items():
                    if header not in response_headers:
                        response_headers[header] = value
            await send(message)

        state = scope["app"].state
        if getattr(state, "deployment_profile", None) == "loopback_evaluation" and getattr(
            state, "trusted_hosts", ()
        ):
            hosts = request_headers.getlist("host")
            if len(hosts) != 1 or hosts[0].split(":")[0].lower() not in state.trusted_hosts:
                response = Response("Invalid host header", status_code=400, media_type="text/plain")
                if contribution:
                    scope["state"]["contribution_failure"] = ("prepare", "verification_failed")
                await response(scope, receive, send_with_headers)
                return
        try:
            await self._app(scope, receive, send_with_headers)
        except Exception:
            if contribution and not response_started:
                log_contribution_failure(500)
            raise


_CONTRIBUTION_LOGGER = get_safe_logger(__name__)

_SECURITY_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'none'; base-uri 'none'; connect-src 'self'; font-src 'self'; "
        "form-action 'self'; frame-ancestors 'none'; img-src 'self'; script-src 'self'; "
        "style-src 'self'"
    ),
    "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
}


class _BuiltWebFiles(StaticFiles):
    """Serve only bundled files and use index.html for extensionless SPA routes."""

    async def get_response(self, path: str, scope: Scope) -> Response:
        state = scope["app"].state
        if getattr(state, "deployment_profile", None) == "production":
            hosts = Headers(scope=scope).getlist("host")
            authority = (
                _canonical_origin(f"{scope['scheme']}://{hosts[0]}") if len(hosts) == 1 else ""
            )
            if not authority or authority not in state.admin_origins:
                return Response(status_code=404)
        request_path = str(scope.get("path", path))
        if request_path == "/api" or request_path.startswith("/api/"):
            return await super().get_response(path, scope)
        if (
            request_path in {"/", "/index.html"}
            and (Path(self.directory or "") / "visitor.html").is_file()
        ):
            visitor_response = FileResponse(Path(self.directory or "") / "visitor.html")
            return await asyncio.to_thread(
                self._document_response, state, visitor_response, scope["method"]
            )
        try:
            response = await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code != 404 or not self._is_spa_route(path):
                raise
            response = FileResponse(Path(self.directory or "") / "index.html")
        if response.status_code == 404 and self._is_spa_route(path):
            response = FileResponse(Path(self.directory or "") / "index.html")
        if request_path == "/admin" or request_path.startswith("/admin/"):
            return response
        if isinstance(response, FileResponse) and Path(response.path).suffix == ".html":
            return await asyncio.to_thread(
                self._document_response, state, response, scope["method"]
            )
        return response

    def _document_response(self, state: Any, original: FileResponse, method: str) -> Response:
        from reponpc.api.visitor_document import render_published_visitor_document
        from reponpc.api.visitor_ingress import _regular_build_file

        try:
            root = Path(self.directory or "").absolute()
            file = _regular_build_file(
                root, Path(original.path).absolute().relative_to(root).as_posix()
            )
            if file.stat().st_size > 1024 * 1024:
                return Response(status_code=503)
            document = file.read_bytes()
            if b"data-owner-mode" not in document and b"data-visitor-toggle" not in document:
                return original
            document = render_published_visitor_document(
                document,
                bundle_manager=getattr(state, "bundle_manager", None),
                scene_supplier=getattr(state, "scene_supplier", lambda: None),
            )
        except OSError, ValueError, BundleActivationError:
            return Response(status_code=503)
        response = Response(document, media_type="text/html", headers={"Cache-Control": "no-store"})
        if method == "HEAD":
            response.body = b""
        return response

    @staticmethod
    def _is_spa_route(path: str) -> bool:
        normalized_path = path.lstrip("/")
        path_parts = Path(normalized_path).parts
        return (
            bool(normalized_path)
            and not Path(normalized_path).suffix
            and not normalized_path.startswith(("api/", "assets/"))
            and not any(part in {".", ".."} for part in path_parts)
        )


def _default_web_dist() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys._MEIPASS) / "web_dist"  # type: ignore[attr-defined]
    return Path(__file__).resolve().parents[2] / "apps" / "web" / "dist"


def _request_id(candidate: str | None) -> str:
    if candidate is not None:
        try:
            return str(uuid.UUID(candidate))
        except ValueError, AttributeError:
            pass
    return str(uuid.uuid4())


def create_app(
    *,
    setup_state: SetupState | None = None,
    runtime_database: RuntimeDatabase | None = None,
    bundle_manager: BundleManager | None = None,
    provider_runtime: ProviderRuntime | None = None,
    provider_adapter: str | None = None,
    provider_health_seconds: int = 60,
    chat_service: GroundedChatService | None = None,
    chat_limits: ChatLimits | None = None,
    max_message_characters: int = 2000,
    max_history_messages: int = 6,
    max_history_characters: int = 6000,
    web_dist: Path | None = None,
    admin_session_service: AdminSessionService | None = None,
    admin_origins: tuple[str, ...] = (),
    admin_operations: AdminOperations | None = None,
    analysis_batch_service: AnalysisBatchService | None = None,
    analysis_cleanup_seconds: float = 60.0,
) -> FastAPI:
    """Construct the real application and its optional immutable-bundle lifecycle."""

    validate_policy_data()
    default_scene_registry()
    if analysis_cleanup_seconds <= 0:
        raise ValueError("analysis cleanup interval must be positive")
    state = setup_state or SetupState()

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        runtime_storage_usable = bool(
            getattr(application.state, "runtime_storage_usable", state.runtime_storage_usable)
        )
        configured_database = getattr(application.state, "runtime_database", None)
        if configured_database is not None:
            try:
                configured_database.initialize()
            except RuntimeDatabaseError:
                runtime_storage_usable = False
        application.state.reponpc = replace(
            state,
            runtime_storage_usable=runtime_storage_usable,
        )
        stopped = asyncio.Event()

        provider = application.state.provider_runtime

        def poll_and_publish_provider_state() -> None:
            provider = application.state.provider_runtime
            if provider is None:
                return
            provider_status = provider.poll_health()
            registry = getattr(application.state, "embedding_profile_registry", None)
            profile_ready = registry is None or registry.active_matches(
                provider.embedding.identity()
            )
            current_state = application.state.reponpc
            application.state.reponpc = replace(
                current_state,
                model_ready=provider_status.ready and profile_ready,
                model_provider=application.state.provider_adapter,
                model_last_checked_at=provider_status.checked_at,
            )

        async def provider_lifecycle() -> None:
            while not stopped.is_set():
                try:
                    await asyncio.wait_for(
                        stopped.wait(),
                        timeout=getattr(
                            application.state,
                            "provider_health_seconds",
                            provider_health_seconds,
                        ),
                    )
                except TimeoutError:
                    await asyncio.to_thread(poll_and_publish_provider_state)

        def cleanup_runtime_state() -> None:
            batch_service = application.state.analysis_batch_service
            if batch_service is not None:
                batch_service.cleanup_expired()
            scene = application.state.scene_supplier()
            if scene is not None and scene.database is not None and runtime_storage_usable:
                try:
                    scene.cleanup_expired_background_drafts()
                except SceneServiceError, RuntimeDatabaseError:
                    logging.getLogger(__name__).warning("Scene draft cleanup unavailable")

        async def analysis_cleanup_lifecycle() -> None:
            while not stopped.is_set():
                try:
                    await asyncio.wait_for(
                        stopped.wait(),
                        timeout=getattr(
                            application.state,
                            "analysis_cleanup_seconds",
                            analysis_cleanup_seconds,
                        ),
                    )
                except TimeoutError:
                    await asyncio.to_thread(cleanup_runtime_state)

        polling_tasks: list[asyncio.Task[None]] = []
        batch_service = application.state.analysis_batch_service

        manager = application.state.bundle_manager

        def poll_and_publish_state() -> None:
            runtime_state = configured_database.bundle_state() if configured_database else None
            bundle_status = manager.status()
            current_state = application.state.reponpc
            application.state.reponpc = replace(
                current_state,
                index_ready=bundle_status.active_bundle_id is not None,
                index_version=bundle_status.active_bundle_id,
                index_last_checked_at=(
                    runtime_state.last_checked_at if runtime_state is not None else None
                ),
                public_directory=getattr(manager, "active_public_directory", lambda: None)(),
            )

        gateway = getattr(application.state, "visitor_gateway", None)
        try:
            if provider is not None:
                await asyncio.to_thread(poll_and_publish_provider_state)
            polling_tasks.append(asyncio.create_task(provider_lifecycle()))
            if batch_service is not None or (
                configured_database is not None and runtime_storage_usable
            ):
                await asyncio.to_thread(cleanup_runtime_state)
                polling_tasks.append(asyncio.create_task(analysis_cleanup_lifecycle()))
            if manager is not None:
                await asyncio.to_thread(poll_and_publish_state)
            if gateway is not None and runtime_storage_usable:
                with suppress(Exception):
                    await gateway.resume()
            yield
        finally:
            shutdown_failed = False
            if gateway is not None:
                try:
                    await gateway.shutdown()
                except Exception:
                    shutdown_failed = True
            stopped.set()
            # Wait for to_thread work to finish: cancellation would leave its writer alive.
            results = await asyncio.gather(*polling_tasks, return_exceptions=True)
            shutdown_failed = shutdown_failed or any(
                isinstance(item, BaseException) for item in results
            )
            public_workers = application.state.public_chat_workers
            public_workers.cancel_all()
            deadline = asyncio.get_running_loop().time() + 30
            while public_workers.active_count and asyncio.get_running_loop().time() < deadline:
                await asyncio.sleep(0.01)
            if public_workers.active_count or shutdown_failed:
                maintenance = getattr(application.state, "maintenance_service", None)
                if maintenance is not None:
                    await asyncio.to_thread(maintenance.close, abort_restore=True)
                raise MaintenanceError("MAINTENANCE_STOP_FAILED")
            reindex = getattr(application.state, "embedding_reindex_coordinator", None)
            if reindex is not None:
                await asyncio.to_thread(reindex.shutdown)
            model_operations = getattr(application.state, "ollama_model_operations", None)
            if model_operations is not None:
                await asyncio.to_thread(model_operations.shutdown)
            builtin = getattr(application.state, "builtin_embedding_provider", None)
            if builtin is not None:
                await asyncio.to_thread(builtin.close)
            maintenance = getattr(application.state, "maintenance_service", None)
            if maintenance is not None:
                await asyncio.to_thread(maintenance.close)
            if (
                manager is not None
                and getattr(application.state, "maintenance_host", None) is not None
            ):
                await asyncio.to_thread(manager.close)

    application = FastAPI(
        title="RepoNPC",
        version="0.1.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )

    @application.exception_handler(RequestValidationError)
    async def public_validation_error(request: Request, exc: RequestValidationError) -> Response:
        locale = "en"
        if isinstance(exc.body, dict) and exc.body.get("locale") in {"zh-TW", "en"}:
            locale = str(exc.body["locale"])
        fields: list[dict[str, str]] = []
        for error in exc.errors():
            location = error.get("loc", ())
            safe_path = ".".join(str(part) for part in location if isinstance(part, (str, int)))[
                :200
            ]
            fields.append({"path": safe_path or "request", "code": "invalid"})
        return error_response(
            request,
            status_code=400,
            code="VALIDATION_ERROR",
            message=translate(locale, "validation_error", field="request", reason="invalid"),
            details={"fields": fields[:20]},
        )

    application.add_middleware(PublicBoundaryMiddleware)

    application.state.reponpc = state
    application.state.runtime_storage_usable = state.runtime_storage_usable
    application.state.runtime_database = runtime_database
    application.state.bundle_manager = bundle_manager
    application.state.provider_runtime = provider_runtime
    application.state.analysis_runtime_supplier = lambda: application.state.provider_runtime
    application.state.description_runtime_supplier = lambda: (
        application.state.analysis_runtime_supplier()
    )
    application.state.contribution_runtime_supplier = lambda: application.state.provider_runtime
    application.state.provider_adapter = provider_adapter
    application.state.provider_health_seconds = provider_health_seconds
    application.state.chat_service = chat_service
    application.state.chat_limits = chat_limits
    application.state.max_message_characters = max_message_characters
    application.state.max_history_messages = max_history_messages
    application.state.max_history_characters = max_history_characters
    application.state.admin_session_service = admin_session_service
    application.state.admin_origins = admin_origins
    application.state.deployment_profile = None
    application.state.trusted_hosts = ()
    application.state.visitor_gateway = None
    application.state.tailscale_service = None
    application.state.admin_operations = admin_operations
    application.state.scene_service = None
    application.state.preview_asset_store = PreviewAssetStore()
    application.state.analysis_batch_service = analysis_batch_service
    application.state.analysis_cleanup_seconds = analysis_cleanup_seconds
    application.state.chat_profile_registry = (
        admin_operations.chat_profiles if admin_operations is not None else None
    )
    application.state.github_rate_limiter = None
    application.state.embedding_reindex_coordinator = None
    application.state.ollama_model_operations = (
        admin_operations.ollama_model_operations if admin_operations is not None else None
    )
    # Track detached synchronous chat writers; ChatLimits still owns admission policy.
    application.state.public_chat_workers = VisitorChatWorkers(None)

    def scene_service_supplier() -> AdminSceneService | None:
        manager = application.state.bundle_manager
        if not isinstance(manager, BundleManager):
            return None
        database = application.state.runtime_database
        operations = application.state.admin_operations
        portfolio = operations.local_portfolio if operations is not None else None
        current = application.state.scene_service
        if (
            isinstance(current, AdminSceneService)
            and current.manager is manager
            and current.database is database
            and current.portfolio is portfolio
        ):
            return current
        current = AdminSceneService(
            manager=manager,
            database=database if isinstance(database, RuntimeDatabase) else None,
            data_directory=manager.data_directory,
            portfolio=portfolio,
        )
        application.state.scene_service = current
        return current

    application.state.scene_supplier = scene_service_supplier

    def faq_service() -> ReviewedFaq | None:
        manager = application.state.bundle_manager
        database = application.state.runtime_database
        if manager is None or database is None:
            return None
        return ReviewedFaq(
            database=database,
            bundles=manager,
            chat_supplier=lambda: application.state.chat_service,
        )

    application.state.faq_supplier = faq_service

    def pages_origin() -> str | None:
        operations = application.state.admin_operations
        faq = faq_service()
        scene = scene_service_supplier()
        if operations is None or faq is None or scene is None:
            return None
        saved = PagesSharingService(
            database=operations.database,
            faq=faq,
            scene_service=scene,
            gateway_supplier=lambda: application.state.visitor_gateway,
        ).state()["pages_origin"]
        return saved if isinstance(saved, str) else None

    def tailscale_service_supplier() -> TailscaleFunnelService | None:
        gateway = application.state.visitor_gateway
        if gateway is None:
            return None
        current = application.state.tailscale_service
        profile = application.state.deployment_profile
        if current is None or current.gateway is not gateway or current.profile != profile:
            current = TailscaleFunnelService(
                profile=profile, gateway=gateway, pages_origin_supplier=pages_origin
            )
            application.state.tailscale_service = current
        return current

    application.include_router(
        create_public_router(
            state,
            chat_workers=application.state.public_chat_workers,
            state_supplier=lambda: application.state.reponpc,
            bundle_manager_supplier=lambda: application.state.bundle_manager,
            chat_service_supplier=lambda: application.state.chat_service,
            faq_supplier=faq_service,
            max_message_characters=max_message_characters,
            max_history_messages=max_history_messages,
            max_history_characters=max_history_characters,
            keepalive_seconds_supplier=lambda: getattr(
                application.state, "sse_keepalive_seconds", 15
            ),
            chat_request_limits_supplier=lambda: (
                application.state.max_message_characters,
                application.state.max_history_messages,
                application.state.max_history_characters,
            ),
            scene_supplier=scene_service_supplier,
        )
    )
    application.include_router(
        create_admin_router(
            service_supplier=lambda: application.state.admin_session_service,
            origins_supplier=lambda: application.state.admin_origins,
            operations_supplier=lambda: application.state.admin_operations,
            faq_supplier=faq_service,
            gateway_supplier=lambda: application.state.visitor_gateway,
            tailscale_supplier=tailscale_service_supplier,
            scene_supplier=scene_service_supplier,
            preview_assets_supplier=lambda: application.state.preview_asset_store,
        )
    )
    build_dir = web_dist or _default_web_dist()
    if build_dir.is_dir() and (build_dir / "index.html").is_file():
        application.mount("/", _BuiltWebFiles(directory=build_dir, html=True), name="web")
    return application


app = create_app()


def run() -> None:
    """Run the production ASGI entrypoint using validated host settings."""

    try:
        settings = load_environment()
        application = prepare_application(settings)
    except EnvironmentValidationError as exc:
        raise SystemExit(format_environment_error(exc)) from exc
    uvicorn.run(
        getattr(application.state, "maintenance_host", application),
        host=settings.host,
        port=settings.port,
        factory=False,
        proxy_headers=settings.deployment_profile != "loopback_evaluation",
        forwarded_allow_ips=",".join(getattr(settings, "trusted_proxy_cidrs", ())),
    )


def _require_private_data_directory(data_dir: Path) -> None:
    """Create or verify the Windows production data directory as owner-only (ADR-070)."""

    try:
        if not data_dir.exists():
            data_dir.mkdir(parents=True)
            restrict_owner_only(data_dir)
        elif not data_dir.is_dir() or not is_owner_only(data_dir, posix_forbidden_mode=0):
            raise OSError
    except OSError:
        raise EnvironmentValidationError(
            [
                EnvironmentIssue(
                    "REPONPC_DATA_DIR",
                    "unsafe_secret_permissions",
                    "the data directory is not owner-only",
                )
            ]
        ) from None


def prepare_application(
    settings: EnvironmentSettings, *, owned_host: bool = True, log_file_path: Path | None = None
) -> FastAPI:
    """Prepare the existing runtime for either ASGI or the owned desktop server."""

    configure_logging(settings.log_level, file_path=log_file_path)
    # Before anything imports ONNX Runtime: an installed GPU runtime (ADR-084) goes first.
    activate_gpu_runtime(settings.data_dir)
    app.state.deployment_profile = settings.deployment_profile
    app.state.trusted_hosts = tuple(host.lower() for host in getattr(settings, "trusted_hosts", ()))
    app.state.admin_origins = getattr(settings, "admin_origins", ())
    try:
        if sys.platform == "win32" and settings.deployment_profile == "production":
            _require_private_data_directory(settings.data_dir)
        runtime_database = RuntimeDatabase(
            settings.data_dir,
            busy_timeout_ms=settings.sqlite_busy_timeout_ms,
        )
        runtime_database.initialize()
        app.state.runtime_database = runtime_database
        app.state.runtime_storage_usable = True
        _configure_admin(settings, runtime_database)
        _configure_bundle_lifecycle(settings, runtime_database)
        if hasattr(settings, "chat_provider"):
            _configure_provider_lifecycle(settings, runtime_database)
            _configure_embedding_reindex(settings)
            _configure_local_publication(settings)
        batch_service = getattr(app.state, "analysis_batch_service", None)
        if batch_service is not None:
            batch_service.recover()
        if isinstance(settings, EnvironmentSettings):
            app.state.visitor_gateway = VisitorGateway(
                database=runtime_database,
                environment=settings,
                state_supplier=lambda: app.state.reponpc,
                bundle_manager_supplier=lambda: app.state.bundle_manager,
                chat_service_supplier=lambda: app.state.chat_service,
                faq_supplier=app.state.faq_supplier,
                web_dist=_default_web_dist(),
                scene_supplier=app.state.scene_supplier,
            )
            _configure_maintenance(
                settings, runtime_database, owned_host=owned_host, log_file_path=log_file_path
            )
    except RuntimeDatabaseError:
        app.state.runtime_database = None
        app.state.runtime_storage_usable = False
    return app


def _configure_maintenance(
    settings: EnvironmentSettings,
    runtime_database: RuntimeDatabase,
    *,
    owned_host: bool,
    log_file_path: Path | None = None,
) -> None:
    configured = app

    def idle_check() -> None:
        public_workers = configured.state.public_chat_workers
        gateway = getattr(configured.state, "visitor_gateway", None)
        if public_workers.active_count or (gateway is not None and gateway.workers.active_count):
            raise MaintenanceError("MAINTENANCE_BUSY")
        batches = getattr(configured.state, "analysis_batch_service", None)
        if batches is not None and batches.has_live_workers():
            raise MaintenanceError("MAINTENANCE_BUSY")
        model_operations = getattr(configured.state, "ollama_model_operations", None)
        if model_operations is not None and model_operations.busy():
            raise MaintenanceError("MAINTENANCE_BUSY")
        with runtime_database.connection() as connection:
            queued = connection.execute(
                "SELECT 1 FROM analysis_batches "
                "WHERE state IN ('queued','running','paused','cancelling') LIMIT 1"
            ).fetchone()
            reindexing = connection.execute(
                "SELECT 1 FROM embedding_profiles WHERE status='reindexing' LIMIT 1"
            ).fetchone()
        if queued or reindexing:
            raise MaintenanceError("MAINTENANCE_BUSY")

    def fresh_application() -> FastAPI:
        global app
        app = create_app()
        result = prepare_application(settings, owned_host=False, log_file_path=log_file_path)
        if not result.state.runtime_storage_usable or result.state.runtime_database is None:
            raise MaintenanceError("RESTORE_FAILED")
        return result

    def resource_check(path: Path) -> None:
        validate_restore_resources(
            path,
            runtime_database,
            settings.data_dir,
            production=settings.deployment_profile == "production",
        )
        with closing(
            sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)
        ) as connection:
            builtin = connection.execute(
                """SELECT 1 FROM embedding_profiles WHERE provider='builtin_onnx' AND
                (active=1 OR profile_id IN
                  (SELECT embedding_profile_id FROM analysis_model_selection)) LIMIT 1"""
            ).fetchone()
        if builtin is not None:
            manifest = load_builtin_manifest()
            try:
                verify_builtin_artifacts(
                    settings.data_dir / "models" / f"bge-m3-{manifest.revision}"
                )
            except BuiltinArtifactError:
                raise MaintenanceError("RESTORE_MODEL_UNAVAILABLE") from None

    configured.state.maintenance_service = MaintenanceService(
        runtime_database,
        resource_check=resource_check,
        application_factory=fresh_application,
        idle_check=idle_check,
    )
    if owned_host:
        configured.state.maintenance_host = MaintenanceHost(
            configured, restart_old=fresh_application
        )


def _configure_admin(settings: EnvironmentSettings, runtime_database: RuntimeDatabase) -> None:
    password_hash = getattr(settings, "admin_password_hash", None)
    secrets = getattr(settings, "secrets", {})
    identity_key = secrets.get("ip_hash_key")
    if identity_key is None:
        app.state.admin_session_service = None
        app.state.admin_origins = getattr(
            settings, "admin_origins", (getattr(settings, "public_base_url", ""),)
        )
        app.state.admin_operations = None
        app.state.github_rate_limiter = None
        return
    app.state.admin_session_service = AdminSessionService(
        database=runtime_database,
        username=settings.admin_username if password_hash is not None else None,
        password_hash=password_hash.reveal() if password_hash is not None else None,
        identity_hmac_key=hashlib.sha256(identity_key.reveal().encode("utf-8")).digest(),
        idle_minutes=settings.admin_idle_minutes,
        absolute_hours=settings.admin_absolute_hours,
        deployment_profile=settings.deployment_profile,
    )
    app.state.admin_origins = getattr(settings, "admin_origins", (settings.public_base_url,))
    app.state.chat_limits = ChatLimits(
        runtime_database,
        ip_hash_key=hashlib.sha256(identity_key.reveal().encode()).digest(),
        requests_per_minute=settings.rate_limit_requests_per_minute,
        daily_budget=settings.daily_chat_request_budget,
        global_concurrency=settings.global_chat_concurrency,
        input_cost_per_million=settings.input_cost_per_million_tokens,
        output_cost_per_million=settings.output_cost_per_million_tokens,
    )
    rate_limiter = GitHubRateLimiter(
        persistence=SQLiteGitHubRateStateStore(runtime_database),
    )
    app.state.github_rate_limiter = rate_limiter
    resolution_cache = SQLiteGitHubResolutionCache(runtime_database)
    onboarding = GuidedOnboardingService(
        source_resolver=GitHubSourceResolver(
            api_base_url=settings.github_api_url,
            rate_limiter=rate_limiter,
        ),
        providers_supplier=lambda: app.state.analysis_runtime_supplier(),
        contribution_providers_supplier=lambda: app.state.contribution_runtime_supplier(),
        limits_supplier=lambda: app.state.chat_limits,
        staging_root=settings.data_dir / "onboarding-staging",
        provider_timeout_seconds=settings.chat_timeout_seconds,
        analysis_max_output_tokens=settings.analysis_max_output_tokens,
        analysis_timeout_seconds=settings.analysis_repository_timeout_seconds,
        analysis_provider_timeout_seconds=settings.analysis_provider_timeout_seconds,
        analysis_generation_attempts=settings.analysis_generation_attempts,
        analysis_max_file_bytes=settings.analysis_max_file_bytes,
        analysis_max_repository_text_bytes=settings.analysis_max_repository_text_bytes,
        analysis_max_corpus_text_bytes=settings.analysis_max_corpus_text_bytes,
    )
    capacity = BatchCapacity(
        github_requests=1,
        archive_staging=1,
        index_work=2,
        generation=max(1, settings.global_chat_concurrency),
        whole_job_items=4,
    )
    stage_gates = BatchStageGates(capacity)

    archive_source = GitHubArchiveSource(
        transport=UrllibGitHubArchiveTransport(
            timeout_seconds=float(settings.analysis_github_timeout_seconds)
        ),
        limiter=rate_limiter,
        staging_root=settings.data_dir / "analysis-archive-staging",
        limits=ArchiveSafetyLimits(
            max_compressed_bytes=settings.analysis_archive_max_compressed_bytes,
            max_uncompressed_bytes=settings.analysis_archive_max_uncompressed_bytes,
            max_entries=settings.analysis_archive_max_entries,
            max_single_file_bytes=settings.analysis_archive_max_single_file_bytes,
        ),
    )
    app.state.local_archive_source = archive_source
    app.state.local_stage_gates = stage_gates
    store = BatchRuntimeStore(runtime_database)
    runner = PinnedBatchItemRunner(
        store=store,
        source=archive_source,
        onboarding=onboarding,
        gates=stage_gates,
        analysis_max_output_tokens=settings.analysis_max_output_tokens,
        runtime_resolver=lambda pair: app.state.analysis_frozen_runtime_resolver(pair),
    )

    def analysis_policy_identity(pair: AnalysisModelPair | None) -> str:
        if pair is None:
            supplier = getattr(app.state, "analysis_runtime_supplier", None)
            runtime = supplier() if callable(supplier) else None
        else:
            resolver = getattr(app.state, "analysis_frozen_runtime_resolver", None)
            runtime = resolver(pair) if callable(resolver) else None
        return analysis_generation_policy_identity(settings.analysis_max_output_tokens, runtime)

    analysis_batches = AnalysisBatchService(
        store=store,
        planner=BatchPreflightPlanner(
            resolver=GitHubRESTMetadataResolver(
                transport=UrllibGitHubRESTTransport(
                    timeout_seconds=float(settings.analysis_github_timeout_seconds)
                ),
                limiter=rate_limiter,
                cache=resolution_cache,
            ),
            limiter=rate_limiter,
            maximum_generation_attempts=settings.analysis_generation_attempts,
        ),
        provider_ready_supplier=lambda: (
            app.state.analysis_runtime_supplier() is not None and app.state.chat_limits is not None
        ),
        capacity=capacity,
        stage_gates=stage_gates,
        runner=runner,
        analysis_pair_supplier=lambda: analysis_selection.frozen_pair(),
        embedding_identity=settings.embedding_model,
        chat_model=settings.chat_model,
        analysis_max_output_tokens=settings.analysis_max_output_tokens,
        analysis_timeout_seconds=settings.analysis_repository_timeout_seconds,
        analysis_generation_attempts=settings.analysis_generation_attempts,
        analysis_policy_supplier=analysis_policy_identity,
    )
    app.state.analysis_batch_service = analysis_batches
    embedding_identity = _configured_embedding_identity(settings)

    builtin_directory = (
        settings.data_dir / "models" / ("bge-m3-" + load_builtin_manifest().revision)
    )
    builtin_lock = Lock()
    app.state.builtin_embedding_provider = None

    def resolve_builtin(identity: EmbeddingIdentity) -> RuntimeEmbeddingProvider | None:
        profile = next(
            (
                item
                for item in embedding_profiles.list()
                if item.provider == "builtin_onnx" and item.identity == identity
            ),
            None,
        )
        if identity != builtin_embedding_identity() or profile is None:
            return None
        device: BuiltinDevice = "gpu" if profile.compute_device == "gpu" else "cpu"
        # Creating the adapter does not load weights. Its first inference
        # verifies every artifact; a missing/corrupt installation fails closed.
        with builtin_lock:
            current = app.state.builtin_embedding_provider
            if current is None or current.device != device:
                # The old adapter is dropped, not closed: a running batch may still hold it.
                app.state.builtin_embedding_provider = BuiltinOnnxEmbeddingProvider(
                    builtin_directory, device=device
                )
            return app.state.builtin_embedding_provider

    def check_builtin_device(device: str) -> None:
        """Prove the built-in model runs on a GPU before the choice is saved."""
        if device != "gpu":
            return
        if not gpu_available():
            raise EmbeddingProfileError("BUILTIN_GPU_UNAVAILABLE")
        candidate = BuiltinOnnxEmbeddingProvider(builtin_directory, device="gpu")
        try:
            if not candidate.health().ready:
                raise EmbeddingProfileError("BUILTIN_DEVICE_FAILED")
        finally:
            candidate.close()

    def install_builtin(
        *, cancelled: Callable[[], bool], on_progress: Callable[[int, int], None]
    ) -> None:
        builtin_directory.parent.mkdir(parents=True, exist_ok=True)
        download_builtin_model(
            builtin_directory,
            transport=PinnedBuiltinHttpTransport(),
            cancelled=cancelled,
            on_progress=on_progress,
        )

    def install_gpu_runtime_files(
        *, cancelled: Callable[[], bool], on_progress: Callable[[int, int], None]
    ) -> None:
        install_gpu_runtime(
            settings.data_dir,
            transport=PinnedGpuWheelTransport(),
            cancelled=cancelled,
            on_progress=on_progress,
        )

    def resolve_embedding_profile(
        profile: EmbeddingProfile,
    ) -> RuntimeEmbeddingProvider | None:
        if profile.provider == "builtin_onnx":
            if profile.connection_reference is not None or profile.connection_revision != 0:
                return None
            return resolve_builtin(profile.identity)
        environment_provider = _environment_embedding_provider(settings, profile)
        if environment_provider is not None:
            return environment_provider
        if profile.connection_reference == "environment":
            return None
        if profile.connection_reference is None:
            return None
        try:
            revision = model_connections.revision_for(
                profile.connection_reference, profile.connection_revision
            )
            if revision.provider != profile.provider:
                return None
            return _embedding_provider_from_connection(
                revision.provider,
                revision.secret.base_url,
                revision.secret.api_key,
                profile.identity if profile.dimension is not None else None,
                model=profile.model_id,
                query_prefix=profile.query_prefix,
                passage_prefix=profile.passage_prefix,
                request_timeout_seconds=settings.analysis_provider_timeout_seconds,
            )
        except ModelConnectionError:
            return None

    def profile_bundle_compatible(profile: EmbeddingProfile) -> bool:
        manager = app.state.bundle_manager
        return (
            manager is not None
            and manager.status().active_bundle_id is not None
            and manager.active_embedding_identity() == profile.identity
        )

    embedding_profiles = EmbeddingProfileRegistry(
        database=runtime_database,
        provider_resolver=resolve_embedding_profile,
        activation_compatible=profile_bundle_compatible,
    )
    model_connections = ModelConnectionRegistry(
        runtime_database,
        ProtectedModelSecretStore(
            settings.data_dir / "model-secrets" / "master.key",
            production=settings.deployment_profile == "production",
        ),
    )
    environment_embedding_connection = None
    for role, provider, base_url, secret_name, model in (
        (
            "chat",
            settings.chat_provider,
            settings.chat_base_url,
            "chat_api_key",
            settings.chat_model,
        ),
        (
            "embedding",
            settings.embedding_provider,
            settings.embedding_base_url,
            "embedding_api_key",
            settings.embedding_model,
        ),
    ):
        if provider not in {"ollama", "openai_compatible", "vllm"} or not base_url or not model:
            continue
        secret = settings.secrets.get(secret_name)
        connection = model_connections.ensure_host_managed(
            f"environment-{role}",
            display_name=f"Environment {role}",
            provider=provider,
            base_url=base_url,
            api_key=secret.reveal() if secret is not None else None,
        )
        if role == "embedding":
            environment_embedding_connection = connection
    if (
        settings.embedding_provider in {"ollama", "openai_compatible", "vllm"}
        and environment_embedding_connection is not None
        and environment_embedding_connection.source == "host-managed"
    ):
        embedding_profiles.ensure_environment_profile(
            provider=settings.embedding_provider,
            identity=embedding_identity,
            connection_reference=environment_embedding_connection.connection_id,
            connection_revision=environment_embedding_connection.revision,
        )

    def resolve_chat_profile(
        profile: ChatProfile, chat_api: str | None = None
    ) -> ChatProvider | None:
        # chat_api names an interface to try; only the test-model step passes it.
        try:
            revision = model_connections.revision_for(
                profile.connection_id, profile.connection_revision
            )
            return _chat_provider_from_connection(
                settings,
                revision.provider,
                profile.model_id,
                revision.secret.base_url,
                revision.secret.api_key,
                chat_api=chat_api or revision.secret.chat_api,
            )
        except ModelConnectionError:
            return None

    def resolve_analysis_chat_profile(profile: ChatProfile) -> ChatProvider | None:
        """Resolve a selected profile with the management-analysis output policy."""

        try:
            revision = model_connections.revision_for(
                profile.connection_id, profile.connection_revision
            )
            return _chat_provider_from_connection(
                settings,
                revision.provider,
                profile.model_id,
                revision.secret.base_url,
                revision.secret.api_key,
                capabilities=_analysis_chat_capabilities(settings, revision.provider),
                chat_api=revision.secret.chat_api,
            )
        except ModelConnectionError:
            return None

    def resolve_contribution_chat_profile(profile: ChatProfile) -> ChatProvider | None:
        """Resolve the selected profile with the fixed contribution budget."""

        try:
            revision = model_connections.revision_for(
                profile.connection_id, profile.connection_revision
            )
            return _chat_provider_from_connection(
                settings,
                revision.provider,
                profile.model_id,
                revision.secret.base_url,
                revision.secret.api_key,
                capabilities=_contribution_chat_capabilities(settings),
                chat_api=revision.secret.chat_api,
            )
        except ModelConnectionError:
            return None

    chat_profiles = ChatProfileRegistry(
        runtime_database,
        model_connections,
        resolve_chat_profile,
        on_activated=lambda _profile, provider: _replace_runtime_chat(provider),
        interface_resolver=resolve_chat_profile,
    )
    analysis_selection = AnalysisSelectionRegistry(
        runtime_database, chat_profiles, embedding_profiles, model_connections
    )

    def analysis_runtime_supplier(allow_reindexing: bool = False) -> ProviderRuntime | None:
        """Resolve the explicitly selected pair without mutating public runtime."""

        view = analysis_selection.view(allow_reindexing=allow_reindexing)
        if not view.eligible:
            return None
        try:
            chat_profile = chat_profiles.get(view.selection.chat_profile_id or "")
            embedding_profile = embedding_profiles.get(view.selection.embedding_profile_id or "")
            chat_provider = resolve_analysis_chat_profile(chat_profile)
            embedding_provider = embedding_profiles.resolve_provider(embedding_profile)
            if (
                chat_provider is None
                or embedding_provider is None
                or not isinstance(embedding_provider, RuntimeEmbeddingProvider)
            ):
                return None
            return ProviderRuntime(
                chat=chat_provider,
                embedding=embedding_provider,
                max_attempts=settings.analysis_generation_attempts,
                retry_base_seconds=5.0,
            )
        except Exception:
            return None

    def contribution_runtime_supplier() -> ContributionRuntime:
        """Resolve the same selected pair with contribution-purpose capabilities."""

        view = analysis_selection.view()
        profile_id = view.selection.chat_profile_id if view.chat["status"] != "missing" else None
        if not view.eligible:
            if view.reason in {
                "CHAT_MODEL_NOT_SELECTED",
                "CHAT_MODEL_NOT_READY",
                "CHAT_MODEL_REVISION_STALE",
            }:
                return ContributionRuntime(None, profile_id, "chat")
            if view.reason in {
                "SEARCH_MODEL_NOT_SELECTED",
                "SEARCH_MODEL_NOT_READY",
                "SEARCH_MODEL_REVISION_STALE",
            }:
                return ContributionRuntime(None, profile_id, "content_finder")
            return ContributionRuntime(None, profile_id)
        try:
            chat_profile = chat_profiles.get(view.selection.chat_profile_id or "")
            embedding_profile = embedding_profiles.get(view.selection.embedding_profile_id or "")
            chat_provider = resolve_contribution_chat_profile(chat_profile)
            embedding_provider = embedding_profiles.resolve_provider(embedding_profile)
            if chat_provider is None:
                return ContributionRuntime(None, profile_id, "chat")
            if not isinstance(embedding_provider, RuntimeEmbeddingProvider):
                return ContributionRuntime(None, profile_id, "content_finder")
            return ContributionRuntime(
                ProviderRuntime(
                    chat=chat_provider,
                    embedding=embedding_provider,
                    max_attempts=1,
                    retry_base_seconds=5.0,
                ),
                profile_id,
            )
        except Exception:
            return ContributionRuntime(None, profile_id)

    def frozen_analysis_runtime(pair: AnalysisModelPair) -> ProviderRuntime | None:
        """Resolve only the connection revisions captured by a batch."""

        try:
            chat_revision = model_connections.revision_for(
                pair.chat_connection_id, pair.chat_connection_revision
            )
            if chat_revision.provider != pair.chat_provider:
                return None
            if pair.embedding_provider == "builtin_onnx":
                embedding = resolve_builtin(pair.embedding_identity)
            elif pair.embedding_connection_id is not None:
                embedding_revision = model_connections.revision_for(
                    pair.embedding_connection_id, pair.embedding_connection_revision
                )
                if embedding_revision.provider != pair.embedding_provider:
                    return None
                embedding = _embedding_provider_from_connection(
                    pair.embedding_provider,
                    embedding_revision.secret.base_url,
                    embedding_revision.secret.api_key,
                    pair.embedding_identity,
                    request_timeout_seconds=settings.analysis_provider_timeout_seconds,
                )
            else:
                return None
            if embedding is None:
                return None
            return ProviderRuntime(
                chat=_chat_provider_from_connection(
                    settings,
                    pair.chat_provider,
                    pair.chat_model_id,
                    chat_revision.secret.base_url,
                    chat_revision.secret.api_key,
                    capabilities=_analysis_chat_capabilities(settings, pair.chat_provider),
                    chat_api=chat_revision.secret.chat_api,
                ),
                embedding=embedding,
                max_attempts=settings.analysis_generation_attempts,
                retry_base_seconds=5.0,
            )
        except ModelConnectionError, ValueError:
            return None

    app.state.analysis_runtime_supplier = analysis_runtime_supplier
    # Publishing marks the search model "reindexing"; descriptions must still find the pair then.
    app.state.description_runtime_supplier = lambda: analysis_runtime_supplier(
        allow_reindexing=True
    )
    app.state.contribution_runtime_supplier = contribution_runtime_supplier
    app.state.analysis_frozen_runtime_resolver = frozen_analysis_runtime
    app.state.analysis_selection_registry = analysis_selection
    app.state.embedding_profile_registry = embedding_profiles
    app.state.chat_profile_registry = chat_profiles
    model_operations = OllamaModelOperationCoordinator(
        embedding_profiles,
        builtin_download=install_builtin,
        gpu_runtime_install=install_gpu_runtime_files,
    )
    app.state.ollama_model_operations = model_operations

    def list_connection_models(connection_id: str) -> tuple[str, ...]:
        try:
            connection = model_connections.get(connection_id)
            if connection.provider != "ollama":
                raise EmbeddingProfileError("VALIDATION_ERROR")
            secret = model_connections.secret_for(connection_id, connection.revision)
            provider = OllamaEmbeddingProvider(
                secret.base_url, "model-list", None, allow_dimension_discovery=True
            )
            return provider.installed_models()
        except ModelConnectionError:
            raise EmbeddingProfileError("EMBEDDING_CONNECTION_REQUIRED") from None
        except ProviderError:
            raise EmbeddingProfileError("EMBEDDING_MODEL_OPERATION_FAILED") from None

    app.state.admin_operations = AdminOperations(
        database=runtime_database,
        public_base_url=settings.public_base_url,
        onboarding=onboarding,
        analysis_batches=analysis_batches,
        embedding_profiles=embedding_profiles,
        model_connections=model_connections,
        chat_profiles=chat_profiles,
        analysis_selection=analysis_selection,
        ollama_model_operations=model_operations,
        connection_model_lister=list_connection_models,
        builtin_device_check=check_builtin_device,
        data_directory=settings.data_dir,
    )


def _configure_bundle_lifecycle(
    settings: EnvironmentSettings,
    runtime_database: RuntimeDatabase,
) -> None:
    """Restore the retained immutable bundles and reconcile their embedding identity."""

    if not hasattr(settings, "embedding_provider"):
        return
    registry = getattr(app.state, "embedding_profile_registry", None)
    active_profile = registry.active() if registry is not None else None
    environment_embedding = (
        EmbeddingIdentity(
            adapter=_provider_contract_adapter(settings.embedding_provider),
            model_id=settings.embedding_model,
            dimension=settings.embedding_dimension,
            normalized=settings.embedding_normalized,
            query_prefix="query: ",
            passage_prefix="passage: ",
        )
        if settings.embedding_provider in {"ollama", "openai_compatible", "vllm"}
        else EmbeddingIdentity("unconfigured", "unconfigured", 1, True, "", "")
    )
    embedding = active_profile.identity if active_profile is not None else environment_embedding
    manager = BundleManager(
        data_directory=settings.data_dir,
        runtime_database=runtime_database,
        expected_embedding=embedding,
        keep_valid_bundles=settings.keep_valid_bundles,
    )
    app.state.bundle_manager = manager
    if registry is not None:
        registry.reconcile_active_bundle(
            manager.active_embedding_identity(),
            manager.status().active_bundle_id,
        )


def _configure_provider_lifecycle(
    settings: EnvironmentSettings,
    runtime_database: RuntimeDatabase,
) -> None:
    """Attach exactly the selected chat/embedding adapters without fallback."""

    embedding_identity = _configured_embedding_identity(settings)
    capabilities = ProviderCapabilities(
        streaming=False,
        system_role=True,
        structured_output=True,
        usage_reporting=True,
        health_check=True,
        max_context_tokens=settings.chat_max_context_tokens,
        max_output_tokens=min(settings.chat_max_output_tokens, settings.chat_max_context_tokens),
    )
    chat: ChatProvider | None = None
    selected_chat_provider = settings.chat_provider
    chat_profiles: ChatProfileRegistry | None = (
        app.state.chat_profile_registry
        if isinstance(getattr(app.state, "chat_profile_registry", None), ChatProfileRegistry)
        else None
    )
    active_chat = chat_profiles.active() if isinstance(chat_profiles, ChatProfileRegistry) else None
    if active_chat is not None and chat_profiles is not None:
        chat = chat_profiles.resolve_provider(active_chat)
        operations = app.state.admin_operations
        connections = operations.model_connections if operations is not None else None
        try:
            selected_chat_provider = (
                connections.revision_for(
                    active_chat.connection_id, active_chat.connection_revision
                ).provider
                if connections is not None
                else "unconfigured"
            )
        except ModelConnectionError:
            selected_chat_provider = "unconfigured"
    elif (
        settings.chat_provider in {"ollama", "openai_compatible", "vllm"}
        and settings.chat_model
        and settings.chat_base_url
    ):
        chat = _chat_provider_from_settings(settings, capabilities)
    registry = getattr(app.state, "embedding_profile_registry", None)
    active_profile = registry.active() if registry is not None else None
    if active_profile is not None:
        embedding = registry.resolve_provider(active_profile) if registry is not None else None
    else:
        embedding = (
            _embedding_provider_from_settings(settings, embedding_identity)
            if settings.embedding_provider in {"ollama", "openai_compatible", "vllm"}
            and settings.embedding_model
            and settings.embedding_base_url
            else None
        )
    app.state.provider_health_seconds = settings.provider_health_seconds
    app.state.sse_keepalive_seconds = settings.sse_keepalive_seconds
    app.state.max_message_characters = settings.max_message_characters
    app.state.max_history_messages = settings.max_history_messages
    app.state.max_history_characters = settings.max_history_characters
    if embedding is None or chat is None:
        app.state.provider_runtime = None
        app.state.provider_adapter = (
            _provider_contract_adapter(settings.chat_provider)
            if settings.chat_provider in {"ollama", "openai_compatible", "vllm"}
            else None
        )
        app.state.chat_service = None
        # Admission controls remain available for later authenticated analysis
        # setup even when public providers are not configured at boot.
        if getattr(app.state, "chat_limits", None) is None:
            ip_hash_key = settings.secrets.get("ip_hash_key")
            if ip_hash_key is not None:
                app.state.chat_limits = ChatLimits(
                    runtime_database,
                    ip_hash_key=ip_hash_key.reveal().encode(),
                    requests_per_minute=settings.rate_limit_requests_per_minute,
                    daily_budget=settings.daily_chat_request_budget,
                    global_concurrency=settings.global_chat_concurrency,
                    input_cost_per_million=settings.input_cost_per_million_tokens,
                    output_cost_per_million=settings.output_cost_per_million_tokens,
                )
        return
    providers = ProviderRuntime(chat=chat, embedding=embedding)
    app.state.provider_runtime = providers
    app.state.provider_adapter = (
        _provider_contract_adapter(selected_chat_provider)
        if selected_chat_provider in {"ollama", "openai_compatible", "vllm"}
        else None
    )
    app.state.provider_health_seconds = settings.provider_health_seconds
    app.state.sse_keepalive_seconds = settings.sse_keepalive_seconds
    app.state.max_message_characters = settings.max_message_characters
    app.state.max_history_messages = settings.max_history_messages
    app.state.max_history_characters = settings.max_history_characters
    manager = app.state.bundle_manager
    ip_hash_key = settings.secrets.get("ip_hash_key")
    if ip_hash_key is None:
        app.state.chat_service = None
        app.state.chat_limits = None
        return
    limits = ChatLimits(
        runtime_database,
        ip_hash_key=ip_hash_key.reveal().encode(),
        requests_per_minute=settings.rate_limit_requests_per_minute,
        daily_budget=settings.daily_chat_request_budget,
        global_concurrency=settings.global_chat_concurrency,
        input_cost_per_million=settings.input_cost_per_million_tokens,
        output_cost_per_million=settings.output_cost_per_million_tokens,
    )
    app.state.chat_limits = limits
    if manager is None:
        app.state.chat_service = None
        return
    app.state.chat_service = GroundedChatService(
        bundles=manager,
        providers=providers,
        limits=limits,
        max_output_tokens=settings.chat_max_output_tokens,
        timeout_seconds=settings.chat_timeout_seconds,
        answer_settings=_chat_answer_settings_supplier(runtime_database),
    )


def _chat_answer_settings_supplier(
    database: RuntimeDatabase,
) -> Callable[[], ChatAnswerSettings]:
    """Read the owner's answer settings on every request; defaults if the read fails."""

    store = ChatAnswerSettingsStore(database)

    def current() -> ChatAnswerSettings:
        try:
            return store.get()
        except RuntimeDatabaseError:
            return ChatAnswerSettings()

    return current


def _configure_embedding_reindex(settings: EnvironmentSettings) -> None:
    registry: EmbeddingProfileRegistry | None = getattr(
        app.state, "embedding_profile_registry", None
    )
    manager: BundleManager | None = app.state.bundle_manager
    operations: AdminOperations | None = app.state.admin_operations
    rate_limiter: GitHubRateLimiter | None = getattr(app.state, "github_rate_limiter", None)
    if registry is None or manager is None or operations is None or rate_limiter is None:
        return

    def provider_transition(
        profile: EmbeddingProfile,
        provider: EmbeddingProvider,
    ):
        if not isinstance(provider, RuntimeEmbeddingProvider):
            raise ValueError("runtime embedding provider is unavailable")
        current_runtime = app.state.provider_runtime
        if current_runtime is None:
            raise ValueError("public chat model is unavailable")
        previous = current_runtime.replace_embedding(provider)

        def rollback() -> None:
            current_runtime.replace_embedding(previous)

        return rollback

    def publish_activation(profile: EmbeddingProfile, bundle_id: str) -> None:
        current_runtime = app.state.provider_runtime
        if current_runtime is None:
            return
        provider_status = current_runtime.poll_health()
        current = app.state.reponpc
        app.state.reponpc = replace(
            current,
            index_ready=True,
            index_version=bundle_id,
            public_directory=manager.active_public_directory(),
            model_ready=(provider_status.ready and registry.active_matches(profile.identity)),
            model_last_checked_at=provider_status.checked_at,
        )

    github_sources = GitHubSourceResolver(
        api_base_url=settings.github_api_url, rate_limiter=rate_limiter
    )
    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=ProductionFrozenProfileBuilder(
            data_directory=settings.data_dir,
            manager=manager,
            github_api_url=settings.github_api_url,
            max_bundle_bytes=settings.max_bundle_bytes,
            source_resolver=github_sources,
            participation_collector=github_sources.participation,
            description_supplier=lambda deadline: _passage_description_generator(
                settings, deadline
            ),
        ),
        provider_transition=provider_transition,
        descriptions_available=_descriptions_available,
        on_activated=publish_activation,
    )
    app.state.embedding_reindex_coordinator = coordinator
    app.state.admin_operations = replace(operations, embedding_reindex=coordinator)


def _descriptions_available() -> bool:
    return (
        app.state.description_runtime_supplier() is not None and app.state.chat_limits is not None
    )


def _passage_description_generator(
    settings: EnvironmentSettings, deadline: float
) -> PassageDescriptionGenerator | None:
    runtime = app.state.description_runtime_supplier()
    limits = app.state.chat_limits
    if runtime is None or limits is None:
        return None
    return PassageDescriptionGenerator(
        runtime, limits, settings.data_dir / "description-cache", deadline=deadline
    )


def _configure_local_publication(settings: EnvironmentSettings) -> None:
    import threading

    operations = app.state.admin_operations
    coordinator = getattr(app.state, "embedding_reindex_coordinator", None)
    manager = app.state.bundle_manager
    if operations is None or coordinator is None or manager is None:
        return
    store = LocalPortfolioStore(settings.data_dir)
    app.state.publication_lock = threading.RLock()

    def stop_remote() -> None:
        with app.state.publication_lock:
            marker = settings.data_dir / "local-portfolio" / "source-local"
            marker.parent.mkdir(parents=True, exist_ok=True)
            marker.write_text("local-v1\n", encoding="utf-8")

    def transition_factory(chat_id: str):
        chat_registry = app.state.chat_profile_registry
        frozen = chat_registry.get(chat_id)
        if frozen.status != "ready" or frozen.last_probed_at is None:
            raise LocalPortfolioError("CHAT_PROBE_REQUIRED")
        chat = chat_registry.resolve_provider(frozen)
        if chat is None:
            raise LocalPortfolioError("CHAT_CONNECTION_REQUIRED")

        def transition(profile: EmbeddingProfile, embedding: EmbeddingProvider):
            if chat_registry.get(chat_id) != frozen:
                raise LocalPortfolioError("PORTFOLIO_MODEL_CHANGED")
            if not isinstance(embedding, RuntimeEmbeddingProvider):
                raise LocalPortfolioError("EMBEDDING_CONNECTION_REQUIRED")
            previous_runtime = app.state.provider_runtime
            previous_service = app.state.chat_service
            previous_adapter = app.state.provider_adapter
            # The callback used by ordinary activation may mutate the old runtime.
            old_chat = previous_runtime.chat if previous_runtime is not None else None
            rollback_chat = chat_registry.activate_with_rollback(chat_id)
            try:
                providers = ProviderRuntime(chat=chat, embedding=embedding)
                adapter = _provider_contract_adapter(
                    operations.model_connections.revision_for(
                        frozen.connection_id, frozen.connection_revision
                    ).provider
                )
                service = GroundedChatService(
                    bundles=manager,
                    providers=providers,
                    limits=app.state.chat_limits,
                    max_output_tokens=settings.chat_max_output_tokens,
                    timeout_seconds=settings.chat_timeout_seconds,
                    answer_settings=_chat_answer_settings_supplier(app.state.runtime_database),
                )
                app.state.provider_runtime = providers
                app.state.provider_adapter = adapter
                app.state.chat_service = service
            except Exception:
                rollback_chat()
                app.state.provider_runtime = previous_runtime
                app.state.chat_service = previous_service
                app.state.provider_adapter = previous_adapter
                if previous_runtime is not None and old_chat is not None:
                    previous_runtime.replace_chat(old_chat)
                raise

            def rollback() -> None:
                rollback_chat()
                if previous_runtime is not None and old_chat is not None:
                    previous_runtime.replace_chat(old_chat)
                app.state.provider_runtime = previous_runtime
                app.state.chat_service = previous_service
                app.state.provider_adapter = previous_adapter

            return rollback

        return transition

    publication_cache = GitHubPublishCache(settings.data_dir / "github-publish-cache")
    github_sources = GitHubSourceResolver(
        api_base_url=settings.github_api_url,
        rate_limiter=app.state.github_rate_limiter,
        participation_cache=publication_cache,
    )
    publication = LocalPublication(
        store=store,
        data_directory=settings.data_dir,
        coordinator=coordinator,
        registry=app.state.embedding_profile_registry,
        manager=manager,
        resolver=github_sources,
        participation_collector=github_sources.participation,
        max_bundle_bytes=settings.max_bundle_bytes,
        description_supplier=lambda deadline: _passage_description_generator(settings, deadline),
        transition_factory=transition_factory,
        stop_remote=stop_remote,
        source_resolver=LocalArchiveResolver(
            GitHubRESTMetadataResolver(
                transport=UrllibGitHubRESTTransport(
                    timeout_seconds=float(settings.analysis_github_timeout_seconds)
                ),
                limiter=app.state.github_rate_limiter,
                api_url=settings.github_api_url,
            ),
            app.state.local_archive_source,
            app.state.local_stage_gates,
            cache=publication_cache,
        ),
    )
    app.state.local_publication = publication
    app.state.admin_operations = replace(
        operations, local_portfolio=store, local_publication=publication
    )


def _environment_embedding_provider(
    settings: EnvironmentSettings,
    profile: EmbeddingProfile,
) -> RuntimeEmbeddingProvider | None:
    if (
        profile.dimension is None
        or profile.connection_reference != "environment"
        or profile.provider != settings.embedding_provider
    ):
        return None
    return _embedding_provider_from_settings(
        settings,
        profile.identity,
        request_timeout_seconds=settings.analysis_provider_timeout_seconds,
    )


def _configured_embedding_identity(settings: EnvironmentSettings) -> EmbeddingIdentity:
    if (
        settings.embedding_provider not in {"ollama", "openai_compatible", "vllm"}
        or not settings.embedding_model
    ):
        return EmbeddingIdentity("unconfigured", "unconfigured", 1, True, "", "")
    return EmbeddingIdentity(
        adapter=_provider_contract_adapter(settings.embedding_provider),
        model_id=settings.embedding_model,
        dimension=settings.embedding_dimension,
        normalized=settings.embedding_normalized,
        query_prefix="query: ",
        passage_prefix="passage: ",
    )


def _chat_provider_from_settings(
    settings: EnvironmentSettings, capabilities: ProviderCapabilities
) -> ChatProvider:
    key = settings.secrets.get("chat_api_key")
    return _chat_provider_from_connection(
        settings,
        settings.chat_provider,
        settings.chat_model,
        settings.chat_base_url,
        key.reveal() if key is not None else None,
        capabilities=capabilities,
    )


def _analysis_chat_capabilities(
    settings: EnvironmentSettings, provider: str | None = None
) -> ProviderCapabilities:
    """Expose the management analysis policy without widening public chat."""

    context = settings.analysis_max_context_tokens or (
        120000
        if (provider if provider is not None else settings.chat_provider) == "openai_compatible"
        else settings.chat_max_context_tokens
    )
    return ProviderCapabilities(
        streaming=False,
        system_role=True,
        structured_output=True,
        usage_reporting=True,
        health_check=True,
        max_context_tokens=context,
        max_output_tokens=min(settings.analysis_max_output_tokens, context),
    )


def _contribution_chat_capabilities(settings: EnvironmentSettings) -> ProviderCapabilities:
    """Expose the fixed contribution budget without changing analysis identity."""

    return ProviderCapabilities(
        streaming=False,
        system_role=True,
        structured_output=True,
        usage_reporting=True,
        health_check=True,
        max_context_tokens=settings.chat_max_context_tokens,
        # Half the context at most, so the adapter keeps room for the request.
        max_output_tokens=min(
            CONTRIBUTION_MAX_OUTPUT_TOKENS, max(1, settings.chat_max_context_tokens // 2)
        ),
    )


def _chat_provider_from_connection(
    settings: EnvironmentSettings,
    provider: str,
    model: str,
    base_url: str,
    api_key: str | None,
    *,
    capabilities: ProviderCapabilities | None = None,
    chat_api: str = "chat_completions",
) -> ChatProvider:
    if chat_api not in {"chat_completions", "responses"} or (
        chat_api == "responses" and provider != "openai_compatible"
    ):
        raise ValueError("unsupported chat interface")
    selected_capabilities = capabilities or ProviderCapabilities(
        streaming=False,
        system_role=True,
        structured_output=True,
        usage_reporting=True,
        health_check=True,
        max_context_tokens=settings.chat_max_context_tokens,
        max_output_tokens=min(settings.chat_max_output_tokens, settings.chat_max_context_tokens),
    )
    if provider == "ollama":
        adapter = OllamaChatProvider(base_url, model, selected_capabilities)
        with suppress(ProviderError):
            adapter.prepare()
        # Manual/non-AI startup remains available; the adapter fails closed
        # with its preparation code before any generation request.
        return adapter
    if provider in {"openai_compatible", "vllm"}:
        adapter_type = (
            OpenAIResponsesChatProvider if chat_api == "responses" else OpenAICompatibleChatProvider
        )
        return adapter_type(
            base_url,
            model,
            selected_capabilities,
            api_key=api_key,
            allow_private_http=provider == "vllm",
        )
    raise ValueError("unsupported chat provider")


def _embedding_provider_from_connection(
    provider: str,
    base_url: str,
    api_key: str | None,
    identity: EmbeddingIdentity | None,
    *,
    model: str | None = None,
    query_prefix: str = "",
    passage_prefix: str = "",
    request_timeout_seconds: float = 30.0,
) -> RuntimeEmbeddingProvider:
    model_id = identity.model_id if identity else model
    if not model_id:
        raise ValueError("embedding model is required")
    if provider == "ollama":
        return OllamaEmbeddingProvider(
            base_url,
            model_id,
            identity,
            allow_dimension_discovery=identity is None,
            query_prefix=query_prefix,
            passage_prefix=passage_prefix,
            request_timeout_seconds=request_timeout_seconds,
        )
    if provider in {"openai_compatible", "vllm"}:
        return OpenAICompatibleEmbeddingProvider(
            base_url,
            model_id,
            identity,
            api_key=api_key,
            allow_private_http=provider == "vllm",
            allow_dimension_discovery=identity is None,
            query_prefix=query_prefix,
            passage_prefix=passage_prefix,
            request_timeout_seconds=request_timeout_seconds,
        )
    raise ValueError("unsupported embedding provider")


def _embedding_provider_from_settings(
    settings: EnvironmentSettings,
    identity: EmbeddingIdentity,
    *,
    request_timeout_seconds: float = 30.0,
) -> RuntimeEmbeddingProvider | None:
    if identity.adapter != _provider_contract_adapter(settings.embedding_provider):
        return None
    embedding_key = settings.secrets.get("embedding_api_key")
    if settings.embedding_provider == "ollama":
        return OllamaEmbeddingProvider(
            settings.embedding_base_url,
            identity.model_id,
            identity,
            request_timeout_seconds=request_timeout_seconds,
        )
    if settings.embedding_provider in {"openai_compatible", "vllm"}:
        return OpenAICompatibleEmbeddingProvider(
            settings.embedding_base_url,
            identity.model_id,
            identity,
            api_key=embedding_key.reveal() if embedding_key is not None else None,
            allow_private_http=settings.embedding_provider == "vllm",
            request_timeout_seconds=request_timeout_seconds,
        )
    return None


def _provider_contract_adapter(provider: str) -> str:
    """Map a named transport preset to the stable public/bundle adapter contract."""

    return "openai_compatible" if provider == "vllm" else provider


def _replace_runtime_chat(provider: ChatProvider) -> Callable[[], None] | None:
    runtime = getattr(app.state, "provider_runtime", None)
    if isinstance(runtime, ProviderRuntime):
        previous = runtime.replace_chat(provider)

        def restore() -> None:
            runtime.replace_chat(previous)

        return restore
    return None
