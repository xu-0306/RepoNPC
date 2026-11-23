"""Side-effect ordered administration operations over validated public inputs."""

from __future__ import annotations

import base64
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass, replace
from pathlib import Path
from typing import Any, cast

from reponpc.admin.analysis_selection import (
    AnalysisSelectionError,
    AnalysisSelectionRegistry,
    AnalysisSelectionView,
)
from reponpc.admin.batch_resolver import BatchPreflightPlan, RepositorySelection
from reponpc.admin.batch_runtime import (
    BatchItemInput,
    BatchItemSnapshot,
    BatchRuntimeError,
    BatchSnapshot,
)
from reponpc.admin.batches import AnalysisBatchService, BatchPreflightInput
from reponpc.admin.chat_profiles import (
    ChatProfile,
    ChatProfileError,
    ChatProfileInput,
    ChatProfileRegistry,
)
from reponpc.admin.device_check import collect_hardware_profile
from reponpc.admin.embedding_profiles import (
    EmbeddingProfile,
    EmbeddingProfileError,
    EmbeddingProfileInput,
    EmbeddingProfileRegistry,
)
from reponpc.admin.embedding_reindex import EmbeddingReindexCoordinator
from reponpc.admin.local_portfolio import LocalPortfolioStore
from reponpc.admin.local_publication import LocalPublication
from reponpc.admin.model_connections import (
    ModelConnection,
    ModelConnectionError,
    ModelConnectionInput,
    ModelConnectionRegistry,
)
from reponpc.admin.model_guidance import estimate_model_suitability, load_model_catalog
from reponpc.admin.model_operations import (
    OllamaModelOperation,
    OllamaModelOperationCoordinator,
)
from reponpc.admin.onboarding import (
    ContributionAnalysis,
    GuidedOnboardingError,
    GuidedOnboardingService,
    GuidedProfileDraft,
    GuidedRepositoryDraft,
)
from reponpc.cards.assets import CanonicalSprite, validate_sprite, validate_sprite_filename
from reponpc.cards.conversion import (
    ConversionStrategy,
    MaterialEntry,
    SpriteConversion,
    SpriteSelection,
    prepare_sprite_entries,
    prepare_sprite_material,
)
from reponpc.cards.render import (
    CardCopy,
    CardPalette,
    Extension,
    Locale,
    Theme,
    render_card_assets,
    render_readme_snippet,
)
from reponpc.cards.sprite_composer import compose_builtin
from reponpc.config.models import (
    ConfigIssue,
    ConfigValidationError,
    LocalesConfig,
    PublicConfig,
    parse_public_config_bytes,
)
from reponpc.i18n.plan import ANALYSIS_LOCALES, require_enabled
from reponpc.providers.builtin_artifacts import builtin_embedding_identity, load_builtin_manifest
from reponpc.providers.builtin_onnx import gpu_available
from reponpc.providers.gpu_runtime import (
    SPACE_FACTOR,
    detect_gpu_cached,
    installed_runtime,
    load_gpu_runtime_manifest,
)
from reponpc.runtime.database import RuntimeDatabase


@dataclass(frozen=True, slots=True)
class AdminOperations:
    database: RuntimeDatabase
    public_base_url: str
    onboarding: GuidedOnboardingService | None = None
    analysis_batches: AnalysisBatchService | None = None
    embedding_profiles: EmbeddingProfileRegistry | None = None
    model_connections: ModelConnectionRegistry | None = None
    chat_profiles: ChatProfileRegistry | None = None
    analysis_selection: AnalysisSelectionRegistry | None = None
    embedding_reindex: EmbeddingReindexCoordinator | None = None
    ollama_model_operations: OllamaModelOperationCoordinator | None = None
    connection_model_lister: Callable[[str], tuple[str, ...]] | None = None
    builtin_device_check: Callable[[str], None] | None = None
    data_directory: Path | None = None
    local_portfolio: LocalPortfolioStore | None = None
    local_publication: LocalPublication | None = None

    def validate_config(self, content: bytes) -> PublicConfig:
        return parse_public_config_bytes(content)

    def preview_config(
        self, content: bytes, *, sprite_content: bytes | None = None
    ) -> dict[str, Any]:
        config = self.validate_config(content)
        sprite = (
            validate_sprite(sprite_content) if sprite_content is not None else self._sprite(config)
        )
        encoded_sprite = base64.b64encode(sprite.content).decode("ascii")
        cards: dict[str, dict[str, str]] = {}
        for locale in config.locales.supported:
            for theme in ("light", "dark"):
                selected = getattr(config.card.themes, theme)
                assets = render_card_assets(
                    copy=CardCopy(
                        display_name=config.profile.display_name,
                        headline=config.profile.headline[locale],
                        call_to_action=config.card.call_to_action[locale],
                        repository_count=(
                            sum(item.enabled for item in config.repositories)
                            if config.card.show_repository_count
                            else None
                        ),
                        locale=locale,
                    ),
                    palette=CardPalette(**selected.model_dump()),
                    sprite=sprite,
                    animation_enabled=config.card.animation.enabled,
                    frame_duration_ms=config.card.animation.frame_duration_ms,
                )
                cards[f"{theme}-{locale}"] = {
                    "svg_base64": base64.b64encode(assets.svg).decode("ascii"),
                    "gif_base64": base64.b64encode(assets.gif).decode("ascii"),
                    "png_base64": base64.b64encode(assets.png).decode("ascii"),
                }
        return {
            "profile": {
                locale: {
                    "display_name": config.profile.display_name,
                    "headline": config.profile.headline[locale],
                    "bio": config.profile.bio[locale],
                    "greeting": config.profile.greeting[locale],
                }
                for locale in config.locales.supported
            },
            "character": {
                "mode": config.character.mode,
                "revision": config.character.revision,
                "png_base64": encoded_sprite,
                "sha256": sprite.sha256,
            },
            "repositories": [
                {
                    "slug": item.slug,
                    "role": item.role,
                    "summary": item.summary,
                    "claims": [
                        {"id": claim.id, "statement": claim.statement} for claim in item.claims
                    ],
                }
                for item in config.repositories
                if item.enabled
            ],
            "cards": cards,
        }

    def validate_asset(self, *, filename: str, content: bytes) -> CanonicalSprite:
        validate_sprite_filename(filename)
        return validate_sprite(content)

    def convert_asset(
        self,
        *,
        content: bytes | None,
        entries: tuple[MaterialEntry, ...] = (),
        strategy: ConversionStrategy,
        candidate_id: str | None = None,
    ) -> SpriteConversion | SpriteSelection:
        if content is not None and entries:
            raise ValueError("choose one material input form")
        if content is not None:
            return prepare_sprite_material(
                content,
                strategy=strategy,
                candidate_id=candidate_id,
            )
        return prepare_sprite_entries(
            entries,
            strategy=strategy,
            candidate_id=candidate_id,
        )

    def readme_snippet(
        self,
        *,
        locale: str,
        theme: str,
        extension: str,
        revision: int,
        locales: Sequence[str] = ANALYSIS_LOCALES,
    ) -> str:
        require_enabled(locale, locales)
        return render_readme_snippet(
            public_base_url=self.public_base_url,
            locale=cast(Locale, locale),
            theme=cast(Theme, theme),
            extension=cast(Extension, extension),
            revision=revision,
        )

    def index_status(self) -> dict[str, str | None]:
        state = self.database.bundle_state()
        return {
            "active_bundle_id": state.active_bundle_id,
            "previous_bundle_id": state.previous_bundle_id,
            "pinned_bundle_id": state.pinned_bundle_id,
            "last_checked_at": state.last_checked_at,
        }

    def list_embedding_profiles(self) -> tuple[EmbeddingProfile, ...]:
        return self._embedding_profiles().list()

    def list_model_connections(self) -> tuple[ModelConnection, ...]:
        return self._model_connections().list()

    def get_model_connection(self, connection_id: str) -> ModelConnection:
        return self._model_connections().get(connection_id)

    def model_connection_edit_endpoint(self, connection_id: str) -> dict[str, object]:
        registry = self._model_connections()
        connection = registry.get(connection_id)
        if connection.source != "managed":
            raise ModelConnectionError("NOT_FOUND")
        secret = registry.secret_for(connection_id, connection.revision)
        return {
            "connection_id": connection.connection_id,
            "revision": connection.revision,
            "base_url": secret.base_url,
        }

    def create_model_connection(
        self, values: ModelConnectionInput, *, connection_id: str | None = None
    ) -> ModelConnection:
        return self._model_connections().create(values, connection_id=connection_id)

    def update_model_connection(
        self, connection_id: str, values: ModelConnectionInput
    ) -> ModelConnection:
        return self._model_connections().update(connection_id, values)

    def delete_model_connection(self, connection_id: str) -> None:
        self._model_connections().delete(connection_id)

    def list_chat_profiles(self) -> tuple[ChatProfile, ...]:
        return self._chat_profiles().list()

    def get_chat_profile(self, profile_id: str) -> ChatProfile:
        return self._chat_profiles().get(profile_id)

    def create_chat_profile(self, values: ChatProfileInput) -> ChatProfile:
        return self._chat_profiles().create(values)

    def update_chat_profile(self, profile_id: str, values: ChatProfileInput) -> ChatProfile:
        return self._chat_profiles().update(profile_id, values)

    def delete_chat_profile(self, profile_id: str) -> None:
        self._chat_profiles().delete(profile_id)
        if self.analysis_selection is not None:
            self.analysis_selection.clear_reference(profile_id)

    def probe_chat_profile(self, profile_id: str) -> ChatProfile:
        return self._chat_profiles().probe(profile_id)

    def activate_chat_profile(self, profile_id: str) -> ChatProfile:
        return self._chat_profiles().activate(profile_id)

    def get_embedding_profile(self, profile_id: str) -> EmbeddingProfile:
        return self._embedding_profiles().get(profile_id)

    def create_embedding_profile(self, values: EmbeddingProfileInput) -> EmbeddingProfile:
        return self._embedding_profiles().create(self._bind_embedding_connection(values))

    def update_embedding_profile(
        self, profile_id: str, values: EmbeddingProfileInput
    ) -> EmbeddingProfile:
        return self._embedding_profiles().update(
            profile_id, self._bind_embedding_connection(values)
        )

    def _bind_embedding_connection(self, values: EmbeddingProfileInput) -> EmbeddingProfileInput:
        if values.provider == "builtin_onnx":
            values.validate()
            return values
        if self.model_connections is None or values.connection_reference == "environment":
            return values
        if values.connection_reference is None:
            raise EmbeddingProfileError("EMBEDDING_CONNECTION_REQUIRED")
        try:
            connection = self.model_connections.get(values.connection_reference)
        except ModelConnectionError:
            raise EmbeddingProfileError("EMBEDDING_CONNECTION_REQUIRED") from None
        if connection.provider != values.provider:
            raise EmbeddingProfileError("VALIDATION_ERROR")
        return replace(values, connection_revision=connection.revision)

    def delete_embedding_profile(self, profile_id: str) -> None:
        self._embedding_profiles().delete(profile_id)
        if self.analysis_selection is not None:
            self.analysis_selection.clear_reference(profile_id)

    def analysis_selection_view(self) -> AnalysisSelectionView:
        if self.analysis_selection is None:
            raise AnalysisSelectionError("SERVICE_NOT_READY")
        return self.analysis_selection.view()

    def select_analysis_models(
        self,
        *,
        chat_profile_id: str,
        embedding_profile_id: str,
        expected_generation: int | None = None,
    ) -> AnalysisSelectionView:
        if self.analysis_selection is None:
            raise AnalysisSelectionError("SERVICE_NOT_READY")
        return self.analysis_selection.select(
            chat_profile_id=chat_profile_id,
            embedding_profile_id=embedding_profile_id,
            expected_generation=expected_generation,
        )

    def probe_embedding_profile(self, profile_id: str) -> EmbeddingProfile:
        return self._embedding_profiles().probe(profile_id)

    def activate_embedding_profile(self, profile_id: str) -> EmbeddingProfile:
        if self.embedding_reindex is not None:
            return self.embedding_reindex.queue(profile_id)
        return self._embedding_profiles().activate(profile_id)

    def installed_ollama_embedding_models(
        self, connection_id: str | None = None
    ) -> tuple[str, ...]:
        if connection_id is not None:
            if self.connection_model_lister is None:
                raise EmbeddingProfileError("EMBEDDING_CONNECTION_REQUIRED")
            return self.connection_model_lister(connection_id)
        return self._embedding_profiles().installed_ollama_models()

    def ollama_embedding_model_action(
        self, profile_id: str, *, action: str, confirmed: bool
    ) -> EmbeddingProfile:
        return self._embedding_profiles().ollama_model_action(
            profile_id, action=action, confirmed=confirmed
        )

    def start_ollama_embedding_model_pull(
        self, profile_id: str, *, confirmed: bool
    ) -> OllamaModelOperation | None:
        if self.ollama_model_operations is None:
            self.ollama_embedding_model_action(profile_id, action="pull", confirmed=confirmed)
            return None
        return self.ollama_model_operations.queue_pull(profile_id, confirmed=confirmed)

    def get_ollama_embedding_model_operation(self, operation_id: str) -> OllamaModelOperation:
        if self.ollama_model_operations is None:
            raise EmbeddingProfileError("NOT_FOUND")
        return self.ollama_model_operations.get(operation_id)

    def builtin_model_info(self) -> dict[str, object]:
        manifest = load_builtin_manifest()
        profile = next(
            (p for p in self._embedding_profiles().list() if p.provider == "builtin_onnx"), None
        )
        operation = (
            self.ollama_model_operations.latest_builtin()
            if self.ollama_model_operations is not None
            else None
        )
        return {
            "model_id": builtin_embedding_identity().model_id,
            "display_name": manifest.model_id,
            "total_bytes": manifest.total_bytes,
            "license": manifest.license,
            "source_url": manifest.source_url,
            "profile_id": profile.profile_id if profile is not None else None,
            "compute_device": profile.compute_device if profile is not None else "cpu",
            "gpu_available": gpu_available(),
            "gpu_runtime": self.gpu_runtime_status(),
            "operation": asdict(operation) if operation is not None else None,
        }

    def gpu_runtime_status(self) -> dict[str, object]:
        """What the one-click GPU support (ADR-084) can do on this machine right now."""
        manifest = load_gpu_runtime_manifest()
        detection = detect_gpu_cached()
        operation = (
            self.ollama_model_operations.latest_gpu_runtime()
            if self.ollama_model_operations is not None
            else None
        )
        installed = (
            self.data_directory is not None
            and installed_runtime(self.data_directory, manifest) is not None
        )
        state: str = detection.state
        if gpu_available():
            state = "ready"
        elif installed:
            state = "restart_required"
        return {
            "state": state,
            "gpu_name": detection.gpu_name,
            "driver_version": detection.driver_version,
            "minimum_driver": manifest.min_driver_major,
            "download_bytes": manifest.total_bytes,
            "required_free_bytes": manifest.total_bytes * SPACE_FACTOR,
            "operation": asdict(operation) if operation is not None else None,
        }

    def start_gpu_runtime_install(self, *, confirmed: bool) -> OllamaModelOperation:
        if self.ollama_model_operations is None:
            raise EmbeddingProfileError("SERVICE_NOT_READY")
        if detect_gpu_cached().state != "can_install":
            raise EmbeddingProfileError("GPU_RUNTIME_UNAVAILABLE")
        return self.ollama_model_operations.queue_gpu_runtime(confirmed=confirmed)

    def set_builtin_device(self, device: str) -> dict[str, object]:
        """Save CPU or GPU for the built-in model; GPU is proven to work first."""
        profile = next(
            (p for p in self._embedding_profiles().list() if p.provider == "builtin_onnx"), None
        )
        if profile is None:
            raise EmbeddingProfileError("NOT_FOUND")
        if device == "gpu":
            if self.builtin_device_check is None:
                raise EmbeddingProfileError("SERVICE_NOT_READY")
            self.builtin_device_check(device)
        self._embedding_profiles().set_compute_device(profile.profile_id, device)
        return self.builtin_model_info()

    def start_builtin_download(self, *, confirmed: bool) -> OllamaModelOperation:
        if self.ollama_model_operations is None:
            raise EmbeddingProfileError("SERVICE_NOT_READY")
        return self.ollama_model_operations.queue_builtin(confirmed=confirmed)

    def check_model_device(self) -> dict[str, object]:
        hardware = collect_hardware_profile(self.database.database_path.parent)
        catalog = load_model_catalog()
        models = [
            {
                "model_id": model.model_id,
                "quantization_id": quant.quantization_id,
                "parameter_count": model.parameter_count,
                "bits_per_weight": quant.bits_per_weight,
                "download_bytes": quant.download_bytes,
                "memory_overhead_bytes": quant.memory_overhead_bytes,
                "last_reviewed": model.last_reviewed.isoformat(),
                "source_url": model.source_url,
                "license_id": model.license_id,
                "license_url": model.license_url,
                "envelope_evidence": {
                    **asdict(quant.envelope_evidence),
                    "tested_on": quant.envelope_evidence.tested_on.isoformat(),
                },
                "suitability": asdict(
                    estimate_model_suitability(model, quant, hardware, execution_target="cpu")
                ),
            }
            for model in catalog.models
            for quant in model.quantizations
        ]
        return {"hardware": asdict(hardware), "models": models}

    def cancel_ollama_embedding_model_operation(self, operation_id: str) -> OllamaModelOperation:
        if self.ollama_model_operations is None:
            raise EmbeddingProfileError("NOT_FOUND")
        return self.ollama_model_operations.cancel(operation_id)

    def discover_repositories(self, *, account: str, page: int) -> dict[str, object]:
        return self._onboarding().discover_repositories(account=account, page=page)

    def resolve_repository(self, *, repository: str, ref: str | None) -> dict[str, object]:
        return self._onboarding().resolve_repository(repository=repository, ref=ref)

    def analyze_repository(
        self,
        *,
        session_hash: str,
        slug: str,
        ref: str | None,
        include: tuple[str, ...],
        exclude: tuple[str, ...],
        cancel_requested: Any,
    ) -> dict[str, object]:
        try:
            selection = RepositorySelection(
                slug=slug,
                ref=ref,
                include=include,
                exclude=exclude,
                confirmed=True,
            )
        except ValueError as exc:
            raise BatchRuntimeError("VALIDATION_ERROR") from exc
        cancelled = getattr(cancel_requested, "is_set", None)
        if not callable(cancelled):
            raise BatchRuntimeError("VALIDATION_ERROR")
        result = self._analysis_batches().analyze_one_compatibility(
            selection=selection,
            cancelled=cancelled,
        )
        if self.onboarding is not None:
            self.onboarding.remember_analysis(session_hash, result)
        return result

    def preflight_analysis_batch(
        self, *, selections: tuple[RepositorySelection, ...]
    ) -> BatchPreflightPlan:
        return self._analysis_batches().preflight(BatchPreflightInput(selections=selections))

    def create_analysis_batch(
        self,
        *,
        plan_id: str,
        selections: tuple[RepositorySelection, ...],
        idempotency_key: str,
    ) -> tuple[BatchSnapshot, bool]:
        return self._analysis_batches().create(
            plan_id=plan_id,
            selections=selections,
            idempotency_key=idempotency_key,
        )

    def active_analysis_batch(self) -> BatchSnapshot:
        return self._analysis_batches().active()

    def recoverable_analysis_batch(
        self, *, session_hash: str | None = None
    ) -> tuple[BatchSnapshot, bool]:
        snapshot, recovery = self._analysis_batches().active_or_recoverable()
        self._remember_batch_analysis(snapshot.items, session_hash)
        return snapshot, recovery

    def latest_analysis_items(
        self, *, session_hash: str
    ) -> tuple[tuple[BatchItemSnapshot, ...], tuple[BatchItemInput, ...], bool]:
        items, selection, active = self._analysis_batches().latest_items()
        self._remember_batch_analysis(items, session_hash)
        return items, selection, active

    def dismiss_old_analysis_batches(self) -> int:
        return self._analysis_batches().dismiss_old_batches()

    def dismiss_analysis_batch(self, *, batch_id: str) -> None:
        self._analysis_batches().dismiss(batch_id)

    def analysis_batch(self, *, batch_id: str, session_hash: str | None = None) -> BatchSnapshot:
        snapshot = self._analysis_batches().get(batch_id)
        self._remember_batch_analysis(snapshot.items, session_hash)
        return snapshot

    def _remember_batch_analysis(
        self, items: tuple[BatchItemSnapshot, ...], session_hash: str | None
    ) -> None:
        if session_hash is not None and self.onboarding is not None:
            for item in items:
                if (
                    item.state == "complete"
                    and item.result is not None
                    and item.superseded_at is None
                ):
                    self.onboarding.remember_analysis(session_hash, item.result)

    def analysis_batch_events(self, *, batch_id: str, after_event_id: int | None):
        return self._analysis_batches().events(batch_id, after_event_id=after_event_id)

    def analysis_batch_action(
        self, *, batch_id: str, action: str, item_id: str | None = None
    ) -> BatchSnapshot:
        return self._analysis_batches().action(batch_id, action=action, item_id=item_id)

    def reanalyze_batch_items(
        self,
        *,
        batch_id: str,
        item_ids: tuple[str, ...],
        idempotency_key: str,
        model_selection: str,
        confirm_model_change: bool,
        expected_selection_generation: int | None,
    ) -> tuple[BatchSnapshot, bool]:
        return self._analysis_batches().reanalyze(
            batch_id,
            item_ids=item_ids,
            idempotency_key=idempotency_key,
            model_selection=model_selection,
            confirm_model_change=confirm_model_change,
            expected_selection_generation=expected_selection_generation,
        )

    def suggest_contributions(
        self,
        *,
        session_hash: str,
        slug: str,
        owner_statement: str,
        locales: Sequence[str] = ANALYSIS_LOCALES,
        analysis: ContributionAnalysis | None = None,
    ) -> dict[str, object]:
        return self._onboarding().suggest_contributions(
            session_hash=session_hash,
            slug=slug,
            owner_statement=owner_statement,
            locales=locales,
            analysis=analysis,
        )

    def create_onboarding_draft(
        self,
        *,
        profile: GuidedProfileDraft,
        repositories: tuple[GuidedRepositoryDraft, ...],
        base_config: PublicConfig | None,
        confirmed_assertions: bool,
        locales: LocalesConfig | None = None,
    ) -> dict[str, object]:
        return self._onboarding().create_draft(
            profile=profile,
            repositories=repositories,
            base_config=base_config,
            confirmed_assertions=confirmed_assertions,
            locales=locales,
        )

    def _sprite(self, config: PublicConfig) -> CanonicalSprite:
        if config.character.builtin is not None:
            return validate_sprite(compose_builtin(config.character.builtin))
        raise ConfigValidationError(
            [
                ConfigIssue(
                    path="character.custom.sprite_path",
                    code="custom_sprite_preview_needs_upload",
                    message="preview a custom sprite from the character upload",
                )
            ]
        )

    def _onboarding(self) -> GuidedOnboardingService:
        if self.onboarding is None:
            raise GuidedOnboardingError("SERVICE_NOT_READY")
        return self.onboarding

    def _analysis_batches(self) -> AnalysisBatchService:
        if self.analysis_batches is None:
            raise BatchRuntimeError("SERVICE_NOT_READY")
        return self.analysis_batches

    def _embedding_profiles(self) -> EmbeddingProfileRegistry:
        if self.embedding_profiles is None:
            raise EmbeddingProfileError("SERVICE_NOT_READY")
        return self.embedding_profiles

    def _model_connections(self) -> ModelConnectionRegistry:
        if self.model_connections is None:
            raise ModelConnectionError("SERVICE_NOT_READY")
        return self.model_connections

    def _chat_profiles(self) -> ChatProfileRegistry:
        if self.chat_profiles is None:
            raise ChatProfileError("SERVICE_NOT_READY")
        return self.chat_profiles
