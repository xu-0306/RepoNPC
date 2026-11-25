"""Local preparation over the existing verified bundle activation lane."""

from __future__ import annotations

import base64
import hashlib
import json
import math
import os
import shutil
import tempfile
import threading
import time
from collections import deque
from collections.abc import Callable
from datetime import UTC, datetime
from functools import partial
from pathlib import Path
from typing import Annotated, Any, Literal, get_args

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from reponpc.admin.batch_resolver import (
    BatchResolverError,
    GitHubArchiveSource,
    GitHubRESTMetadataResolver,
    RepositorySelection,
)
from reponpc.admin.batches import BatchStageGates
from reponpc.admin.embedding_profiles import EmbeddingProfile, EmbeddingProfileRegistry
from reponpc.admin.embedding_reindex import (
    CancellableSourceResolver,
    EmbeddingReindexCoordinator,
    ReindexCandidate,
    ReindexDeadline,
    ReindexOutcome,
    _BoundedResolver,
    _collect_participation,
    _raise_if_stopped,
)
from reponpc.admin.local_portfolio import (
    LocalPortfolioDraft,
    LocalPortfolioError,
    LocalPortfolioStore,
)
from reponpc.admin.scene import write_presentation_receipt
from reponpc.bundles.archive import verify_bundle_archive
from reponpc.bundles.manager import BundleManager
from reponpc.config.models import parse_public_config_bytes
from reponpc.indexing.build_files import BuildFileError, replace_or_unlink
from reponpc.indexing.github import GitHubSourceResolver
from reponpc.indexing.github_publish_cache import GitHubPublishCache
from reponpc.indexing.passage_cache import PassageVectorCache
from reponpc.indexing.passage_descriptions import (
    ActivitySink,
    DescriptionProgress,
    DescriptionSupplier,
)
from reponpc.indexing.pipeline import IndexPipelineError, build_index_bundle
from reponpc.indexing.sources import (
    LOCAL_CONFIGURATION_REPOSITORY,
    EmbeddingProvider,
    RepositoryParticipation,
    ResolvedConfiguration,
    ResolvedRepository,
)


class DescriptionProgressState(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    state: Literal["unavailable", "running", "done"]
    done_batches: int = Field(ge=0)
    total_batches: int = Field(ge=0)
    described: int = Field(ge=0)
    missing: int = Field(ge=0)
    eta_seconds: int | None = Field(default=None, ge=0)


ActivityStage = Literal[
    "repository",
    "read",
    "describe_batch",
    "describe_retry",
    "describe_done",
    "describe_wait",
    "describe_thinking",
    "describe_backoff",
    "describe_stopped",
    "embed",
    "verify",
]
_ACTIVITY_STAGES = get_args(ActivityStage)
_ACTIVITY_INTS = (
    "done",
    "total",
    "count",
    "cached",
    "files",
    "described",
    "missing",
    "attempt",
    "attempts",
    "wait_seconds",
)
_REQUEST_STAGES = ("describe_wait", "describe_thinking")
_ACTIVITY_TEXT_LIMITS = {"slug": 100, "path": 200, "text": 200, "provider_message": 500}
ACTIVITY_LIMIT = 40


class ActivityEntry(BaseModel):
    """One owner-visible preparation step; text is untrusted and shown as plain text only."""

    model_config = ConfigDict(extra="forbid", strict=True)
    seq: int = Field(ge=1)
    at: str
    stage: ActivityStage
    slug: str | None = None
    path: str | None = None
    paths: list[str] | None = None
    text: str | None = None
    done: int | None = Field(default=None, ge=0)
    total: int | None = Field(default=None, ge=0)
    count: int | None = Field(default=None, ge=0)
    cached: int | None = Field(default=None, ge=0)
    files: int | None = Field(default=None, ge=0)
    described: int | None = Field(default=None, ge=0)
    missing: int | None = Field(default=None, ge=0)
    status: int | None = Field(default=None, ge=100, le=599)
    provider_message: str | None = Field(default=None, max_length=500)
    wait_seconds: int | None = Field(default=None, ge=0, le=600)
    attempt: int | None = Field(default=None, ge=1)
    attempts: int | None = Field(default=None, ge=1)
    timed_out: bool | None = None
    model_activity: Literal["thinking", "generating"] | None = None
    summaries: list[Annotated[str, Field(max_length=500)]] | None = Field(
        default=None, max_length=3
    )


def _printable(value: object, limit: int) -> str:
    return "".join(ch for ch in str(value) if ch.isprintable())[:limit]


class PublicationStatusResponse(BaseModel):
    model_config = ConfigDict(extra="allow")
    activity: list[ActivityEntry] | None = None
    elapsed_seconds: int | None = None
    state: Literal["idle", "preparing", "ready", "failed"] | None = None
    revision: str | None = None
    error_code: str | None = None
    retry_at: str | None = None
    active_bundle_id: str | None = None
    draft_revision: str | None = None
    index_ready: bool | None = None
    draft_changed: bool | None = None
    description_progress: DescriptionProgressState | None = None


def _safe_description_progress(value: object) -> dict[str, Any] | None:
    try:
        result = DescriptionProgressState.model_validate(value)
    except ValidationError:
        return None
    if result.done_batches > result.total_batches:
        return None
    return result.model_dump(exclude_unset=True)


class LocalArchiveResolver:
    """Resolve a fresh commit, then use the shared bounded archive lane."""

    def __init__(
        self,
        metadata: GitHubRESTMetadataResolver,
        source: GitHubArchiveSource,
        gates: BatchStageGates,
        *,
        cache: GitHubPublishCache | None = None,
    ) -> None:
        self.metadata, self.source, self.gates = metadata, source, gates
        self.cache = cache

    def resolve(
        self,
        *,
        slug: str,
        ref: str | None,
        cancel_requested: Callable[[], bool] | None = None,
        deadline: float | None = None,
    ) -> ResolvedRepository:
        cancelled = cancel_requested or (lambda: False)
        expires = deadline if deadline is not None else math.inf
        _raise_if_stopped(cancelled, expires, time.monotonic)
        result = self.metadata.resolve_all(selections=(RepositorySelection(slug, ref),))
        if result.blockers or len(result.repositories) != 1:
            blocker = result.blockers[0] if result.blockers else None
            raise BatchResolverError(
                blocker.code if blocker is not None else "NOT_FOUND",
                retry_after_seconds=blocker.retry_after_seconds if blocker is not None else None,
            )
        with self.gates.archive_staging():
            _raise_if_stopped(cancelled, expires, time.monotonic)
            return self.source.fetch(
                repository=result.repositories[0],
                cache=self.cache,
                cancel_requested=cancelled,
                deadline=expires,
            )


class LocalPortfolioBuilder:
    def __init__(
        self,
        draft: LocalPortfolioDraft,
        *,
        data_directory: Path,
        resolver: CancellableSourceResolver,
        max_bundle_bytes: int,
        participation_collector: Callable[..., RepositoryParticipation] | None = None,
        description_supplier: DescriptionSupplier | None = None,
        description_progress: DescriptionProgress | None = None,
        description_unavailable: Callable[[], None] | None = None,
        activity: ActivitySink | None = None,
    ) -> None:
        self.description_supplier = description_supplier
        self.description_progress = description_progress
        self.description_unavailable = description_unavailable
        self.activity = activity
        self.draft = draft
        self.root = data_directory / "local-builds"
        self.resolver = resolver
        self.participation_collector = participation_collector
        self.max_bundle_bytes = max_bundle_bytes
        self.cache = PassageVectorCache(data_directory / "passage-cache")

    def __call__(
        self,
        profile: EmbeddingProfile,
        provider: EmbeddingProvider,
        cancel_requested: Callable[[], bool],
        deadline: ReindexDeadline,
    ) -> ReindexCandidate:
        generator = (
            self.description_supplier(cancel_requested) if self.description_supplier else None
        )
        if generator is not None:
            deadline.defer()
        self.root.mkdir(parents=True, exist_ok=True)
        workspace = Path(tempfile.mkdtemp(prefix="prepare-", dir=self.root))
        verified = None
        try:
            deadline.check(cancel_requested)
            config = parse_public_config_bytes(self.draft.content.encode("utf-8"))
            source_root = workspace / "source"
            source_root.mkdir()
            config_path = source_root / "reponpc.yml"
            build_content = self.draft.content
            if config.character.custom is not None:
                if self.draft.sprite_base64 is None:
                    raise LocalPortfolioError("PORTFOLIO_ASSET_REQUIRED")
                asset = source_root / config.character.custom.sprite_path
                asset.parent.mkdir(parents=True, exist_ok=True)
                asset.write_bytes(base64.b64decode(self.draft.sprite_base64, validate=True))
            if self.draft.scene_background_base64 is not None:
                from reponpc.scene.images import validate_scene_image

                raw_background = base64.b64decode(self.draft.scene_background_base64, validate=True)
                suffix = "webp" if raw_background.startswith(b"RIFF") else "png"
                image = validate_scene_image(raw_background, filename=f"applied.{suffix}")
                relative = f"assets/scene/{image.sha256}.{image.format}"
                asset = source_root / relative
                asset.parent.mkdir(parents=True, exist_ok=True)
                asset.write_bytes(image.content)
                scene = config.character.scene.model_copy(update={"background_path": relative})
                config = config.model_copy(
                    update={"character": config.character.model_copy(update={"scene": scene})}
                )
                build_content = yaml.safe_dump(
                    config.model_dump(mode="json"),
                    allow_unicode=True,
                    sort_keys=False,
                    default_flow_style=False,
                )
            config_path.write_text(build_content, encoding="utf-8")
            source = ResolvedConfiguration(
                repository_slug=LOCAL_CONFIGURATION_REPOSITORY,
                commit_sha=hashlib.sha256(build_content.encode("utf-8")).hexdigest()[:40],
                path="reponpc.yml",
                content=build_content,
                github_html_url="/",
                origin="local",
            )
            if generator is None and self.description_unavailable is not None:
                self.description_unavailable()
            built = build_index_bundle(
                config_path,
                workspace / "build",
                resolver=_BoundedResolver(
                    self.resolver,
                    cancel_requested,
                    deadline.expires_at,
                    deadline.monotonic,
                ),
                participation_collector=(
                    partial(
                        _collect_participation,
                        self.participation_collector,
                        cancel_requested,
                        deadline.expires_at,
                        deadline.monotonic,
                    )
                    if self.participation_collector is not None
                    else None
                ),
                embedding_provider=provider,
                configuration_source=source,
                embedding_identity_override=profile.identity,
                passage_cache=self.cache,
                description_generator=generator,
                before_vectors=deadline.start if generator is not None else None,
                description_progress=self.description_progress,
                activity=self.activity,
                check_stopped=partial(deadline.check, cancel_requested),
            )
            deadline.check(cancel_requested)
            if self.activity is not None:
                self.activity("verify", {})
            verified = verify_bundle_archive(
                archive_path=built.archive_path,
                staging_directory=workspace / "candidate",
                expected_outer_sha256=built.archive_sha256,
                expected_embedding=profile.identity,
                max_bundle_bytes=self.max_bundle_bytes,
            )
            deadline.check(cancel_requested)
            query = provider.embed_query(["RepoNPC semantic activation smoke"])
            if query.shape != (1, profile.dimension) or not all(
                math.isfinite(float(v)) for v in query.flat
            ):
                raise IndexPipelineError("embedding_output_invalid")
            if not verified.index.hybrid_candidates("retrieval", query_vector=query[0]):
                raise IndexPipelineError("bundle_smoke_query_failed")
            write_presentation_receipt(
                data_directory=self.root.parent,
                bundle_directory=verified.directory,
                settings=config.character.scene,
            )
            deadline.check(cancel_requested)
            return ReindexCandidate(verified, workspace)
        except Exception:
            if verified is not None:
                verified.close()
            shutil.rmtree(workspace, ignore_errors=True)
            raise


class LocalPublication:
    """Persist safe job receipts; preparation never holds an HTTP request open."""

    def __init__(
        self,
        *,
        store: LocalPortfolioStore,
        data_directory: Path,
        coordinator: EmbeddingReindexCoordinator,
        registry: EmbeddingProfileRegistry,
        manager: BundleManager,
        resolver: GitHubSourceResolver,
        max_bundle_bytes: int,
        transition_factory: Callable[
            [str], Callable[[EmbeddingProfile, EmbeddingProvider], Callable[[], None]]
        ],
        stop_remote: Callable[[], None],
        source_resolver: CancellableSourceResolver | None = None,
        participation_collector: Callable[..., RepositoryParticipation] | None = None,
        description_supplier: DescriptionSupplier | None = None,
    ) -> None:
        self.store, self.coordinator, self.registry, self.manager = (
            store,
            coordinator,
            registry,
            manager,
        )
        self.root, self.resolver, self.max_bundle_bytes = data_directory, resolver, max_bundle_bytes
        self.source_resolver = source_resolver or resolver
        self.description_supplier = description_supplier
        self.participation_collector = participation_collector
        self.transition_factory, self.stop_remote = transition_factory, stop_remote
        self.lock = threading.RLock()
        # In-memory only: the live step feed is not part of the persisted receipt.
        self._activity: deque[dict[str, Any]] = deque(maxlen=ACTIVITY_LIMIT)
        self._activity_seq = 0
        self._description_eta: int | None = None
        self._started: float | None = None
        self._ended: float | None = None
        self.path = data_directory / "local-portfolio" / "publication.json"
        self.job: dict[str, Any] = {"state": "idle", "revision": None, "error_code": None}
        if self.path.exists():
            try:
                saved = json.loads(self.path.read_text(encoding="utf-8"))
                if isinstance(saved, dict):
                    self.job = {
                        key: saved.get(key)
                        for key in (
                            "state",
                            "revision",
                            "error_code",
                            "retry_at",
                            "profile_id",
                            "chat_profile_id",
                            "bundle_id",
                            "description_progress",
                        )
                    }
                self.job["description_progress"] = _safe_description_progress(
                    self.job.get("description_progress")
                )
                if self.job.get("state") == "preparing":
                    progress = self.job.get("description_progress")
                    if isinstance(progress, dict) and progress.get("state") == "running":
                        progress["state"] = "done"
                    self.job.update(
                        state="failed", error_code="EMBEDDING_REINDEX_INTERRUPTED", retry_at=None
                    )
                    self._persist()
            except OSError, ValueError:
                self.job = {"state": "failed", "error_code": "PORTFOLIO_CORRUPT", "revision": None}

    def status(self) -> dict[str, Any]:
        with self.lock:
            active = self.manager.status().active_bundle_id
            draft = self.store.read()
            progress = _safe_description_progress(self.job.get("description_progress"))
            if progress is not None:
                progress["eta_seconds"] = (
                    self._description_eta if progress["state"] == "running" else None
                )
            return {
                **self.job,
                "retry_at": self.job.get("retry_at"),
                "description_progress": progress,
                "activity": list(self._activity),
                "elapsed_seconds": (
                    None
                    if self._started is None
                    else int((self._ended or time.monotonic()) - self._started)
                ),
                "active_bundle_id": active,
                "draft_revision": draft.revision if draft else None,
                "index_ready": active is not None,
                "draft_changed": draft is not None
                and (
                    draft.revision != self.job.get("revision")
                    or active is None
                    or active != self.job.get("bundle_id")
                ),
            }

    def prepare(
        self, *, expected_revision: str, embedding_profile_id: str, chat_profile_id: str
    ) -> dict[str, Any]:
        with self.lock:
            draft = self.store.read()
            if draft is None or draft.revision != expected_revision:
                raise LocalPortfolioError("PORTFOLIO_CONFLICT")
            if self.job.get("state") == "preparing":
                if (
                    self.job.get("revision") == draft.revision
                    and self.job.get("profile_id") == embedding_profile_id
                    and self.job.get("chat_profile_id") == chat_profile_id
                ):
                    return self.status()
                raise LocalPortfolioError("PORTFOLIO_BUSY")
            transition = self.transition_factory(chat_profile_id)
            profile = self.registry.get(embedding_profile_id)
            if profile.last_probed_at is None or profile.last_error_code is not None:
                raise LocalPortfolioError("EMBEDDING_PROBE_REQUIRED")
            draft = self.store.upgrade_for_publication(draft)
            self.stop_remote()
            self.job = {
                "state": "preparing",
                "revision": draft.revision,
                "profile_id": embedding_profile_id,
                "chat_profile_id": chat_profile_id,
                "error_code": None,
                "retry_at": None,
                "bundle_id": None,
                "description_progress": None,
            }
            self._activity.clear()
            self._description_eta = None
            self._started, self._ended = time.monotonic(), None
            self._persist()
            try:
                self.coordinator.queue(
                    embedding_profile_id,
                    force=True,
                    builder=LocalPortfolioBuilder(
                        draft,
                        data_directory=self.root,
                        resolver=self.source_resolver,
                        max_bundle_bytes=self.max_bundle_bytes,
                        participation_collector=self.participation_collector,
                        description_supplier=self.description_supplier,
                        description_progress=self._description_progress,
                        description_unavailable=self._description_unavailable,
                        activity=self._record_activity,
                    ),
                    transition=transition,
                    on_finished=self._finished,
                    source_failures_reported_by_caller=True,
                )
            except Exception:
                self._ended = time.monotonic()
                self.job.update(state="failed", error_code="PORTFOLIO_PREPARE_FAILED")
                self._persist()
                raise
            return self.status()

    def cancel(self) -> dict[str, Any]:
        with self.lock:
            if self.job.get("state") == "preparing":
                self.coordinator.cancel(str(self.job.get("profile_id", "")))
            return self.status()

    def _description_progress(
        self, done: int, total: int, described: int, missing: int, eta_seconds: int | None = None
    ) -> None:
        with self.lock:
            self._description_eta = eta_seconds
            previous = self.job.get("description_progress")
            unavailable = isinstance(previous, dict) and previous.get("state") == "unavailable"
            self.job["description_progress"] = {
                "state": "unavailable" if unavailable else "running" if done < total else "done",
                "done_batches": done,
                "total_batches": total,
                "described": described,
                "missing": missing,
            }
            self._persist()

    def _description_unavailable(self) -> None:
        with self.lock:
            self.job["description_progress"] = {
                "state": "unavailable",
                "done_batches": 0,
                "total_batches": 0,
                "described": 0,
                "missing": 0,
            }
            self._persist()

    def _record_activity(self, stage: str, fields: dict[str, Any]) -> None:
        if stage not in _ACTIVITY_STAGES:
            return
        entry: dict[str, Any] = {
            "at": datetime.now(UTC).isoformat(timespec="milliseconds"),
            "stage": stage,
        }
        for key, limit in _ACTIVITY_TEXT_LIMITS.items():
            if isinstance(fields.get(key), str):
                entry[key] = _printable(fields[key], limit)
        paths = fields.get("paths")
        if isinstance(paths, list):
            entry["paths"] = [_printable(path, 200) for path in paths[:3] if isinstance(path, str)]
        for key in _ACTIVITY_INTS:
            value = fields.get(key)
            if type(value) is int and value >= 0:
                entry[key] = value
        if stage in ("describe_backoff", "describe_stopped") or "status" in fields:
            status = fields.get("status")
            entry["status"] = status if type(status) is int and 100 <= status <= 599 else None
            entry.setdefault("provider_message", None)
        if type(fields.get("timed_out")) is bool:
            entry["timed_out"] = fields["timed_out"]
        if fields.get("model_activity") in ("thinking", "generating"):
            entry["model_activity"] = fields["model_activity"]
        with self.lock:
            if stage in _REQUEST_STAGES:
                self._record_description_request(entry, fields.get("summary"))
                return
            # Vector progress is one line that advances in place, not one entry per batch.
            if stage == "embed" and self._activity and self._activity[-1]["stage"] == "embed":
                entry["seq"] = self._activity[-1]["seq"]
                self._activity[-1] = entry
                return
            self._activity_seq += 1
            self._activity.append({"seq": self._activity_seq, **entry})

    def _record_description_request(self, entry: dict[str, Any], summary: object) -> None:
        summaries: list[str] = []
        for index in range(len(self._activity) - 1, -1, -1):
            previous = self._activity[index]
            if previous.get("done") != entry.get("done"):
                break
            if previous["stage"] not in _REQUEST_STAGES:
                continue
            summaries = previous.get("summaries", [])
            if index == len(self._activity) - 1 and previous.get("attempt") == entry.get("attempt"):
                entry.update(seq=previous["seq"], at=previous["at"])
                self._activity.pop()
            else:
                del self._activity[index]
            break
        if isinstance(summary, str) and (text := _printable(summary, 500)):
            summaries = [*summaries[-2:], text]
        if summaries:
            entry["summaries"] = summaries
        if "seq" not in entry:
            self._activity_seq += 1
            entry["seq"] = self._activity_seq
        self._activity.append(entry)

    def _finished(self, outcome: ReindexOutcome) -> None:
        with self.lock:
            self._ended = time.monotonic()
            progress = self.job.get("description_progress")
            if isinstance(progress, dict) and progress.get("state") == "running":
                progress["state"] = "done"
            self.job.update(
                state="ready" if outcome.bundle_id else "failed",
                bundle_id=outcome.bundle_id,
                error_code=outcome.error_code,
                retry_at=outcome.retry_at,
            )
            self._persist()

    def _persist(self) -> None:
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            fd, name = tempfile.mkstemp(prefix="publication-", dir=self.path.parent)
        except OSError as exc:
            raise BuildFileError("write_progress") from exc
        try:
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as stream:
                    json.dump(self.job, stream, sort_keys=True)
                    stream.flush()
                    os.fsync(stream.fileno())
            except OSError as exc:
                raise BuildFileError("write_progress") from exc
            replace_or_unlink(lambda: os.replace(name, self.path), "replace_progress")
        finally:
            replace_or_unlink(lambda: Path(name).unlink(missing_ok=True), "remove_temp")
