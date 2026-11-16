"""Frozen-profile reindex, switch rollback, cancellation, and restart recovery."""

from __future__ import annotations

import hashlib
import threading
from dataclasses import replace
from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from reponpc.admin.batch_resolver import BatchResolverError
from reponpc.admin.embedding_profiles import (
    EmbeddingProfile,
    EmbeddingProfileInput,
    EmbeddingProfileRegistry,
)
from reponpc.admin.embedding_reindex import (
    EmbeddingReindexCoordinator,
    ProductionFrozenProfileBuilder,
    ReindexCancelled,
    ReindexCandidate,
    ReindexTimedOut,
)
from reponpc.bundles.archive import BundleError, build_bundle, verify_bundle_archive
from reponpc.bundles.manager import ActivationTransition, BundleManager
from reponpc.bundles.manifest import bundle_id_for
from reponpc.config.models import load_public_config
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.github import SourceResolutionError
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.pipeline import IndexPipelineError
from reponpc.indexing.sources import (
    LOCAL_CONFIGURATION_REPOSITORY,
    EmbeddingIdentity,
    RepositoryBlob,
    ResolvedConfiguration,
    ResolvedRepository,
)
from reponpc.providers import ProviderHealth
from reponpc.providers.contracts import ProviderError, ProviderFailureCode
from reponpc.runtime.database import RuntimeDatabase
from tests.integration.test_bundle_producer_consumer import (
    _configuration_source,
    _fixture_snapshot,
    _public_files,
)
from tests.integration.test_index_build import FIXTURE_CONFIG


@pytest.mark.parametrize("stop", ["cancel", "deadline"])
def test_production_reindex_stops_between_passages_and_retains_cache(tmp_path, stop):
    _database, providers, manager, registry, _, _transition = _system(tmp_path)
    provider = providers["a"]
    profile = registry.probe(registry.create(_profile(provider)).profile_id)
    config_bytes = FIXTURE_CONFIG.read_bytes()

    class Resolver:
        def resolve(self, *, slug, **kwargs):
            assert not kwargs["cancel_requested"]()
            if slug == LOCAL_CONFIGURATION_REPOSITORY:
                return ResolvedRepository(
                    slug=slug,
                    commit_sha="c" * 40,
                    default_branch="trunk",
                    github_html_url=f"https://github.com/{slug}",
                    blobs=(
                        RepositoryBlob(
                            path="reponpc.yml",
                            entry_kind=SourceEntryKind.REGULAR_FILE,
                            size_bytes=len(config_bytes),
                            content=config_bytes,
                        ),
                    ),
                )
            return _fixture_snapshot()

    clock = [0.0]
    cancelled = [False]
    calls = []
    original = provider.embed_passages

    def embed(texts):
        calls.append(texts)
        result = original(texts)
        if stop == "cancel":
            cancelled[0] = True
        else:
            clock[0] = 100
        return result

    provider.embed_passages = embed
    builder = ProductionFrozenProfileBuilder(
        data_directory=tmp_path / "data",
        manager=manager,
        github_api_url="https://api.github.com",
        max_bundle_bytes=8 * 1024 * 1024,
        source_resolver=Resolver(),
        monotonic=lambda: clock[0],
    )
    previous = manager.status().active_bundle_id
    try:
        with pytest.raises(ReindexCancelled if stop == "cancel" else ReindexTimedOut):
            builder(profile, provider, lambda: cancelled[0], 20)
        assert len(calls) == 1 and len(calls[0]) <= 6
        assert len(list((tmp_path / "data" / "passage-cache").glob("*.json"))) == len(calls[0])
        assert list((tmp_path / "data" / "embedding-reindex").iterdir()) == []
        assert manager.status().active_bundle_id == previous
    finally:
        manager.close()


class RuntimeFixtureEmbedding:
    def __init__(self, model_id: str, dimension: int = 8) -> None:
        self._identity = EmbeddingIdentity(
            adapter="ollama",
            model_id=model_id,
            dimension=dimension,
            normalized=True,
            query_prefix="query: ",
            passage_prefix="passage: ",
        )

    def identity(self) -> EmbeddingIdentity:
        return self._identity

    def embed_query(self, texts: list[str]) -> np.ndarray[Any, np.dtype[np.float32]]:
        return self._embed(texts, self._identity.query_prefix)

    def embed_passages(self, texts: list[str]) -> np.ndarray[Any, np.dtype[np.float32]]:
        return self._embed(texts, self._identity.passage_prefix)

    def health(self) -> ProviderHealth:
        return ProviderHealth(True, "2026-09-01T00:00:00Z")

    def _embed(self, texts: list[str], prefix: str) -> np.ndarray[Any, np.dtype[np.float32]]:
        result = np.zeros((len(texts), self._identity.dimension), dtype=np.float32)
        for row, text in enumerate(texts):
            digest = hashlib.sha256((prefix + text).encode()).digest()
            result[row, int.from_bytes(digest[:2], "big") % self._identity.dimension] = 1.0
        return result


def _profile(provider: RuntimeFixtureEmbedding) -> EmbeddingProfileInput:
    identity = provider.identity()
    return EmbeddingProfileInput(
        provider="ollama",
        model_id=identity.model_id,
        dimension=identity.dimension,
        normalized=True,
        query_prefix=identity.query_prefix,
        passage_prefix=identity.passage_prefix,
        connection_reference="environment",
    )


def _candidate(
    root: Path,
    profile: EmbeddingProfile,
    provider: RuntimeFixtureEmbedding,
    ordinal: int,
    *,
    configuration_source: ResolvedConfiguration | None = None,
) -> ReindexCandidate:
    workspace = root / f"workspace-{ordinal}"
    workspace.mkdir()
    config = load_public_config(FIXTURE_CONFIG)
    identity = provider.identity()
    config = config.model_copy(
        update={
            "retrieval": config.retrieval.model_copy(
                update={
                    "embedding": config.retrieval.embedding.model_copy(
                        update={
                            "adapter": identity.adapter,
                            "model": identity.model_id,
                            "dimension": identity.dimension,
                            "normalized": identity.normalized,
                            "query_prefix": identity.query_prefix,
                            "passage_prefix": identity.passage_prefix,
                        }
                    )
                }
            )
        }
    )
    source = configuration_source or _configuration_source()
    snapshot = _fixture_snapshot()
    result = IndexDatabaseBuilder(provider).build(
        config=config,
        configuration_source=source,
        repositories=(snapshot,),
        output_path=workspace / "index.sqlite",
    )
    built_at = datetime(2026, 9, 1, 0, ordinal, tzinfo=UTC)
    bundle_id = bundle_id_for(
        built_at=built_at,
        configuration_bytes=source.content.encode(),
        repositories=((snapshot.slug, snapshot.commit_sha),),
        embedding=identity,
        parser_chunker_version="p2-02-v1",
    )
    bundle = build_bundle(
        index_result=result,
        configuration_source=source,
        repositories=(snapshot,),
        bundle_id=bundle_id,
        built_at=built_at,
        public_files=_public_files(
            bundle_id=bundle_id,
            built_at=built_at,
            repository_count=result.repository_count,
        ),
        output_path=workspace / f"reponpc-index-{bundle_id}.tar.zst",
    )
    verified = verify_bundle_archive(
        archive_path=bundle.archive_path,
        staging_directory=workspace / "candidate",
        expected_outer_sha256=bundle.archive_sha256,
        expected_embedding=profile.identity,
        max_bundle_bytes=1024 * 1024,
    )
    return ReindexCandidate(verified=verified, workspace=workspace)


def _system(tmp_path: Path):
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    providers = {
        "a": RuntimeFixtureEmbedding("a"),
        "b": RuntimeFixtureEmbedding("b"),
        "c": RuntimeFixtureEmbedding("c"),
    }
    manager = BundleManager(
        data_directory=tmp_path / "data",
        runtime_database=database,
        expected_embedding=providers["a"].identity(),
    )
    registry = EmbeddingProfileRegistry(
        database=database,
        provider_resolver=lambda profile: providers.get(profile.model_id),
        activation_compatible=lambda profile: (
            manager.active_embedding_identity() == profile.identity
        ),
    )
    selected: dict[str, RuntimeFixtureEmbedding] = {"provider": providers["a"]}

    def transition(profile: EmbeddingProfile, provider: Any):
        del profile
        previous = selected["provider"]
        selected["provider"] = provider

        def rollback() -> None:
            selected["provider"] = previous

        return rollback

    return database, providers, manager, registry, selected, transition


def test_reindex_switches_profile_bundle_and_provider_and_restart_recovers(
    tmp_path: Path,
) -> None:
    database, providers, manager, registry, selected, transition = _system(tmp_path)
    counter = 0

    def builder(profile, provider, cancel_requested, deadline):
        nonlocal counter
        del cancel_requested, deadline
        counter += 1
        return _candidate(tmp_path, profile, provider, counter)

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        queued_a = coordinator.queue(profile_a.profile_id)
        assert queued_a.status == "reindexing"
        active_a = coordinator.wait(profile_a.profile_id, timeout=10)
        bundle_a = manager.status().active_bundle_id
        assert active_a.active and active_a.status == "ready" and bundle_a

        profile_b = registry.create(_profile(providers["b"]))
        coordinator.queue(profile_b.profile_id)
        active_b = coordinator.wait(profile_b.profile_id, timeout=10)
        bundle_b = manager.status().active_bundle_id
        assert active_b.active and active_b.bundle_id == bundle_b
        assert bundle_b != bundle_a
        assert manager.status().previous_bundle_id == bundle_a
        assert selected["provider"] is providers["b"]
        assert not registry.get(profile_a.profile_id).active
        with database.connection() as connection:
            intent_count = connection.execute(
                "SELECT COUNT(*) FROM embedding_switch_intent"
            ).fetchone()[0]
            assert intent_count == 0

        restarted = BundleManager(
            data_directory=tmp_path / "data",
            runtime_database=RuntimeDatabase(tmp_path / "runtime"),
            expected_embedding=providers["a"].identity(),
        )
        registry.reconcile_active_bundle(
            restarted.active_embedding_identity(), restarted.status().active_bundle_id
        )
        assert restarted.status().active_bundle_id == bundle_b
        assert registry.active() is not None
        assert registry.active().profile_id == profile_b.profile_id  # type: ignore[union-attr]
    finally:
        coordinator.shutdown()


def test_activation_persistence_failure_rolls_back_profile_provider_and_intent(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    database, providers, manager, registry, selected, transition = _system(tmp_path)
    counter = 0

    def builder(profile, provider, cancel_requested, deadline):
        nonlocal counter
        del cancel_requested, deadline
        counter += 1
        return _candidate(tmp_path, profile, provider, counter)

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)
        prior_bundle = manager.status().active_bundle_id
        profile_b = registry.create(_profile(providers["b"]))
        monkeypatch.setattr(
            database,
            "save_bundle_state",
            lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("CANARY")),
        )
        coordinator.queue(profile_b.profile_id)
        failed = coordinator.wait(profile_b.profile_id, timeout=10)
        assert failed.status == "reindex_required"
        assert failed.last_error_code == "EMBEDDING_ACTIVATION_FAILED"
        assert manager.status().active_bundle_id == prior_bundle
        assert registry.active().profile_id == profile_a.profile_id  # type: ignore[union-attr]
        assert selected["provider"] is providers["a"]
        with database.connection() as connection:
            intent_count = connection.execute(
                "SELECT COUNT(*) FROM embedding_switch_intent"
            ).fetchone()[0]
            assert intent_count == 0
    finally:
        coordinator.shutdown()


def test_cancelled_reindex_cleans_staging_and_preserves_last_known_good(
    tmp_path: Path,
) -> None:
    _database, providers, manager, registry, selected, transition = _system(tmp_path)
    entered = threading.Event()
    release = threading.Event()

    def first_builder(profile, provider, cancel_requested, deadline):
        del cancel_requested, deadline
        return _candidate(tmp_path, profile, provider, 1)

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=first_builder,
        provider_transition=transition,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)
        prior_bundle = manager.status().active_bundle_id

        def blocking_builder(profile, provider, cancel_requested, deadline):
            entered.set()
            assert release.wait(timeout=5)
            if cancel_requested():
                from reponpc.admin.embedding_reindex import ReindexCancelled

                raise ReindexCancelled
            return _candidate(tmp_path, profile, provider, 2)

        coordinator._builder = blocking_builder
        profile_b = registry.create(_profile(providers["b"]))
        coordinator.queue(profile_b.profile_id)
        assert entered.wait(timeout=5)
        assert coordinator.cancel(profile_b.profile_id)
        release.set()
        cancelled = coordinator.wait(profile_b.profile_id, timeout=10)
        assert cancelled.status == "reindex_required"
        assert cancelled.last_error_code == "EMBEDDING_REINDEX_CANCELLED"
        assert manager.status().active_bundle_id == prior_bundle
        assert registry.active().profile_id == profile_a.profile_id  # type: ignore[union-attr]
        assert selected["provider"] is providers["a"]
    finally:
        release.set()
        coordinator.shutdown()


def test_cancel_after_provider_transition_rolls_back_before_activation_commit(
    tmp_path: Path,
) -> None:
    """Cancellation accepted during transition must prevent pointer commit."""

    _database, providers, manager, registry, selected, base_transition = _system(tmp_path)
    coordinator_box: dict[str, EmbeddingReindexCoordinator] = {}
    cancel_results: list[bool] = []
    build_count = 0

    def builder(profile, provider, cancel_requested, deadline):
        nonlocal build_count
        del cancel_requested, deadline
        build_count += 1
        return _candidate(tmp_path, profile, provider, build_count)

    def transition(profile, provider):
        rollback = base_transition(profile, provider)
        if profile.model_id == "b":
            # The provider has already been selected when cancellation is
            # accepted.  The activation guard must still roll both transitions
            # back before the bundle pointer can change.
            cancel_results.append(coordinator_box["coordinator"].cancel(profile.profile_id))
        return rollback

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
    )
    coordinator_box["coordinator"] = coordinator
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)
        prior = manager.status()

        profile_b = registry.create(_profile(providers["b"]))
        coordinator.queue(profile_b.profile_id)
        cancelled = coordinator.wait(profile_b.profile_id, timeout=10)

        assert cancel_results == [True]
        assert cancelled.status == "reindex_required"
        assert cancelled.last_error_code == "EMBEDDING_REINDEX_CANCELLED"
        assert manager.status() == prior
        assert registry.active() is not None
        assert registry.active().profile_id == profile_a.profile_id  # type: ignore[union-attr]
        assert selected["provider"] is providers["a"]
    finally:
        coordinator.shutdown()


def test_cancel_after_activation_commit_boundary_returns_false(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Once the manager owns the commit boundary, cancellation is rejected."""

    _database, providers, manager, registry, selected, transition = _system(tmp_path)
    build_count = 0

    def builder(profile, provider, cancel_requested, deadline):
        nonlocal build_count
        del cancel_requested, deadline
        build_count += 1
        return _candidate(tmp_path, profile, provider, build_count)

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)

        profile_b = registry.create(_profile(providers["b"]))
        cancel_results: list[bool] = []
        original_write_pointer = manager._write_pointer

        def write_pointer(bundle_id: str) -> None:
            cancel_results.append(coordinator.cancel(profile_b.profile_id))
            original_write_pointer(bundle_id)

        monkeypatch.setattr(manager, "_write_pointer", write_pointer)
        coordinator.queue(profile_b.profile_id)
        completed = coordinator.wait(profile_b.profile_id, timeout=10)

        assert cancel_results == [False]
        assert completed.status == "ready"
        assert completed.last_error_code is None
        assert manager.status().active_bundle_id == completed.bundle_id
        assert selected["provider"] is providers["b"]
    finally:
        coordinator.shutdown()


def test_deadline_after_provider_transition_rolls_back_before_activation_commit(
    tmp_path: Path,
) -> None:
    """A transition that exhausts its deadline cannot publish a bundle."""

    _database, providers, manager, registry, selected, base_transition = _system(tmp_path)
    clock = 0.0

    def builder(profile, provider, cancel_requested, deadline):
        del cancel_requested, deadline
        return _candidate(tmp_path, profile, provider, int(clock) + 1)

    def transition(profile, provider):
        nonlocal clock
        rollback = base_transition(profile, provider)
        if profile.model_id == "b":
            clock = 2.0
        return rollback

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
        timeout_seconds=1,
        monotonic=lambda: clock,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)
        prior = manager.status()

        profile_b = registry.create(_profile(providers["b"]))
        coordinator.queue(profile_b.profile_id)
        timed_out = coordinator.wait(profile_b.profile_id, timeout=10)

        assert timed_out.status == "reindex_required"
        assert timed_out.last_error_code == "EMBEDDING_REINDEX_TIMEOUT"
        assert manager.status() == prior
        assert registry.active() is not None
        assert registry.active().profile_id == profile_a.profile_id  # type: ignore[union-attr]
        assert selected["provider"] is providers["a"]
    finally:
        coordinator.shutdown()


@pytest.mark.parametrize(
    ("available", "expected"),
    [(None, 30 * 60), (lambda: False, 30 * 60), (lambda: True, 2 * 60 * 60)],
)
def test_available_descriptions_extend_only_the_overall_reindex_deadline(
    tmp_path: Path, available, expected: int
) -> None:
    _database, providers, manager, registry, _selected, transition = _system(tmp_path)
    deadlines: list[float] = []

    def builder(profile, provider, cancel_requested, deadline):
        del cancel_requested
        deadlines.append(deadline)
        return _candidate(tmp_path, profile, provider, 1)

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
        descriptions_available=available,
        monotonic=lambda: 1000.0,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)
        assert deadlines == [1000.0 + expected]
    finally:
        coordinator.shutdown()


def test_timed_out_reindex_preserves_last_known_good(tmp_path: Path) -> None:
    _database, providers, manager, registry, selected, transition = _system(tmp_path)

    def first_builder(profile, provider, cancel_requested, deadline):
        del cancel_requested, deadline
        return _candidate(tmp_path, profile, provider, 1)

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=first_builder,
        provider_transition=transition,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)
        prior_bundle = manager.status().active_bundle_id

        def timeout_builder(profile, provider, cancel_requested, deadline):
            del profile, provider, cancel_requested, deadline
            raise ReindexTimedOut

        coordinator._builder = timeout_builder
        profile_b = registry.create(_profile(providers["b"]))
        coordinator.queue(profile_b.profile_id)
        timed_out = coordinator.wait(profile_b.profile_id, timeout=10)
        assert timed_out.status == "reindex_required"
        assert timed_out.last_error_code == "EMBEDDING_REINDEX_TIMEOUT"
        assert manager.status().active_bundle_id == prior_bundle
        assert registry.active().profile_id == profile_a.profile_id  # type: ignore[union-attr]
        assert selected["provider"] is providers["a"]
    finally:
        coordinator.shutdown()


def test_restart_repairs_crash_before_pointer_swap_from_durable_intent(tmp_path: Path) -> None:
    database, providers, manager, registry, _selected, transition = _system(tmp_path)

    def builder(profile, provider, cancel_requested, deadline):
        del cancel_requested, deadline
        return _candidate(tmp_path, profile, provider, 1)

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)
        bundle_a = manager.status().active_bundle_id
        assert bundle_a is not None

        profile_b = registry.create(_profile(providers["b"]))
        registry.probe(profile_b.profile_id)
        frozen_b = registry.begin_reindex(profile_b.profile_id)
        uncommitted_bundle_b = "20260901T000200Z-000000000000"
        registry.activate_reindexed(
            frozen_b.profile_id,
            frozen_b.reindex_generation,
            uncommitted_bundle_b,
        )

        restarted = BundleManager(
            data_directory=tmp_path / "data",
            runtime_database=RuntimeDatabase(tmp_path / "runtime"),
            expected_embedding=providers["b"].identity(),
        )
        registry.reconcile_active_bundle(
            restarted.active_embedding_identity(), restarted.status().active_bundle_id
        )

        assert restarted.status().active_bundle_id == bundle_a
        assert registry.active().profile_id == profile_a.profile_id  # type: ignore[union-attr]
        with database.connection() as connection:
            intent_count = connection.execute(
                "SELECT COUNT(*) FROM embedding_switch_intent"
            ).fetchone()[0]
            assert intent_count == 0
    finally:
        coordinator.shutdown()


def test_restart_completes_crash_after_pointer_and_bundle_state(tmp_path: Path) -> None:
    database, providers, manager, registry, _selected, transition = _system(tmp_path)

    def builder(profile, provider, cancel_requested, deadline):
        del cancel_requested, deadline
        return _candidate(tmp_path, profile, provider, 1)

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
    )
    try:
        profile_a = registry.create(_profile(providers["a"]))
        coordinator.queue(profile_a.profile_id)
        coordinator.wait(profile_a.profile_id, timeout=10)

        profile_b = registry.create(_profile(providers["b"]))
        registry.probe(profile_b.profile_id)
        frozen_b = registry.begin_reindex(profile_b.profile_id)
        candidate_b = _candidate(tmp_path, frozen_b, providers["b"], 2)
        bundle_b = candidate_b.verified.manifest.bundle_id

        def crash_transition() -> ActivationTransition:
            profile_transition = registry.activate_reindexed(
                frozen_b.profile_id,
                frozen_b.reindex_generation,
                bundle_b,
            )

            def crash() -> None:
                raise SystemExit("injected crash")

            return ActivationTransition(rollback=profile_transition.rollback, commit=crash)

        with pytest.raises(SystemExit, match="injected crash"):
            manager.activate(
                candidate_b.verified,
                expected_embedding=frozen_b.identity,
                state_transition=crash_transition,
            )

        restarted = BundleManager(
            data_directory=tmp_path / "data",
            runtime_database=RuntimeDatabase(tmp_path / "runtime"),
            expected_embedding=providers["a"].identity(),
        )
        registry.reconcile_active_bundle(
            restarted.active_embedding_identity(), restarted.status().active_bundle_id
        )

        assert restarted.status().active_bundle_id == bundle_b
        assert registry.active().profile_id == profile_b.profile_id  # type: ignore[union-attr]
        with database.connection() as connection:
            intent_count = connection.execute(
                "SELECT COUNT(*) FROM embedding_switch_intent"
            ).fetchone()[0]
            assert intent_count == 0
    finally:
        coordinator.shutdown()


def test_production_builder_uses_frozen_profile_over_public_yaml_embedding(
    tmp_path: Path,
) -> None:
    provider = RuntimeFixtureEmbedding("external-model")
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    registry = EmbeddingProfileRegistry(
        database=database,
        provider_resolver=lambda _profile: provider,
        activation_compatible=lambda _profile: False,
    )
    profile = registry.create(_profile(provider))
    profile = registry.probe(profile.profile_id)
    config_bytes = FIXTURE_CONFIG.read_bytes()
    manager = BundleManager(
        data_directory=tmp_path / "active",
        runtime_database=database,
        expected_embedding=provider.identity(),
    )
    active = _candidate(
        tmp_path,
        profile,
        provider,
        0,
        configuration_source=replace(
            _configuration_source(),
            repository_slug="config-owner/profile",
            commit_sha="b" * 40,
            github_html_url="https://github.com/config-owner/profile",
        ),
    )
    active_manifest = active.verified.manifest
    manager.activate(active.verified)
    config_snapshot = ResolvedRepository(
        slug=active_manifest.config_repository,
        commit_sha=active_manifest.config_commit_sha,
        default_branch="main",
        github_html_url="https://github.com/config-owner/profile",
        blobs=(
            RepositoryBlob(
                path="reponpc.yml",
                entry_kind=SourceEntryKind.REGULAR_FILE,
                size_bytes=len(config_bytes),
                content=config_bytes,
            ),
        ),
    )
    repository_snapshot = _fixture_snapshot()

    class Resolver:
        def resolve(
            self,
            *,
            slug: str,
            ref: str | None,
            cancel_requested=None,
            deadline=None,
        ) -> ResolvedRepository:
            del cancel_requested, deadline
            if slug == config_snapshot.slug:
                assert ref == active_manifest.config_commit_sha
                return config_snapshot
            assert slug == repository_snapshot.slug
            return repository_snapshot

    builder = ProductionFrozenProfileBuilder(
        data_directory=tmp_path / "data",
        manager=manager,
        github_api_url="https://api.github.com",
        max_bundle_bytes=8 * 1024 * 1024,
        source_resolver=Resolver(),  # type: ignore[arg-type]
    )

    candidate = builder(profile, provider, lambda: False, float("inf"))
    try:
        assert candidate.verified.manifest.embedding == profile.identity
        assert candidate.verified.manifest.config_sha256 == hashlib.sha256(config_bytes).hexdigest()
        assert candidate.verified.index.embedding == profile.identity
    finally:
        candidate.verified.close()
        manager.close()


@pytest.mark.parametrize(
    ("error", "expected"),
    [
        (BatchResolverError("GITHUB_RATE_LIMITED", retry_after_seconds=120), "GITHUB_RATE_LIMITED"),
        (SourceResolutionError("github_not_found"), "NOT_FOUND"),
        (BatchResolverError("EMPTY_REPOSITORY"), "EMPTY_REPOSITORY"),
        (SourceResolutionError("github_empty_repository"), "EMPTY_REPOSITORY"),
    ],
)
def test_default_queue_source_failure_still_writes_profile_error(tmp_path, error, expected):
    _database, providers, manager, registry, _, transition = _system(tmp_path)
    profile = registry.create(_profile(providers["a"]))

    def builder(*args):
        raise error

    outcomes = []
    now = datetime(2026, 10, 20, 8, 0, 0, 500000, tzinfo=timezone(timedelta(hours=8)))
    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=builder,
        provider_transition=transition,
        now=lambda: now,
    )
    try:
        coordinator.queue(profile.profile_id, on_finished=outcomes.append)
        failed = coordinator.wait(profile.profile_id, timeout=10)
        assert outcomes[-1].error_code == expected
        assert outcomes[-1].retry_at == (
            "2026-10-20T00:02:01+00:00" if error.retry_after_seconds is not None else None
        )
        assert failed.status == "reindex_required"
        assert failed.last_error_code == expected
        assert failed.last_error_message is None
        assert manager.status().active_bundle_id is None
    finally:
        coordinator.shutdown()


@pytest.mark.parametrize("reported_by_caller", [False, True])
@pytest.mark.parametrize(
    ("error", "expected"),
    [
        (ProviderError(ProviderFailureCode.UNAVAILABLE), "EMBEDDING_REINDEX_FAILED"),
        (ProviderError(ProviderFailureCode.TIMEOUT), "EMBEDDING_REINDEX_TIMEOUT"),
        (IndexPipelineError("embedding_output_invalid"), "EMBEDDING_REINDEX_FAILED"),
        (BundleError("bundle_embedding_incompatible"), "EMBEDDING_ACTIVATION_FAILED"),
    ],
)
def test_model_and_bundle_failures_remain_profile_errors_with_source_opt_in(
    tmp_path, reported_by_caller, error, expected
):
    _database, providers, manager, registry, _, transition = _system(tmp_path)
    profile = registry.create(_profile(providers["a"]))
    outcomes = []

    def builder(*args):
        raise error

    coordinator = EmbeddingReindexCoordinator(
        registry=registry, manager=manager, builder=builder, provider_transition=transition
    )
    try:
        coordinator.queue(
            profile.profile_id,
            source_failures_reported_by_caller=reported_by_caller,
            on_finished=outcomes.append,
        )
        failed = coordinator.wait(profile.profile_id, timeout=10)
        assert failed.status == "reindex_required"
        assert failed.last_error_code == expected
        assert outcomes[-1].bundle_id is None
        assert outcomes[-1].error_code == expected
        assert outcomes[-1].retry_at is None
        assert manager.status().active_bundle_id is None
    finally:
        coordinator.shutdown()
