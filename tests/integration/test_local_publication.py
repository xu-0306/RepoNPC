from __future__ import annotations

import base64
import json
import threading
import time
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
import yaml
from fastapi.testclient import TestClient

from reponpc.admin.analysis_selection import AnalysisSelectionRegistry
from reponpc.admin.batch_resolver import BatchResolverError
from reponpc.admin.embedding_reindex import EmbeddingReindexCoordinator, ReindexDeadline
from reponpc.admin.local_portfolio import LocalPortfolioStore, _draft_from_validated
from reponpc.admin.local_publication import LocalPortfolioBuilder, LocalPublication
from reponpc.config.models import _LEGACY_DEFAULT_INCLUDE_PATTERNS
from reponpc.indexing.github import SourceResolutionError
from reponpc.indexing.sources import ParticipationCommit, RepositoryParticipation
from reponpc.main import create_app
from reponpc.providers.contracts import ProviderError, ProviderFailureCode
from tests.integration.test_bundle_producer_consumer import _fixture_snapshot
from tests.integration.test_embedding_reindex import _candidate, _profile, _system
from tests.integration.test_index_build import FIXTURE_CONFIG
from tests.security.test_admin_assets import ORIGIN, _login, _sprite, local_admin_application


class FixtureResolver:
    def resolve(self, **kwargs):
        assert kwargs["slug"] == _fixture_snapshot().slug
        return _fixture_snapshot()


class FixtureParticipation:
    def participation(self, **kwargs):
        snapshot = _fixture_snapshot()
        assert (kwargs["slug"], kwargs["pinned_sha"], kwargs["github_login"]) == (
            snapshot.slug,
            snapshot.commit_sha,
            "fixture-owner",
        )
        assert not kwargs["cancel_requested"]()
        assert kwargs["deadline"] > time.monotonic()
        commit = ParticipationCommit("b" * 40, "2025-03")
        return RepositoryParticipation(True, True, commit, commit, False)


def test_local_build_reuses_vectors_and_serves_truthful_assertion_citations(tmp_path: Path):
    _database, providers, manager, registry, _, transition = _system(tmp_path)
    provider = providers["a"]
    calls = []
    original = provider.embed_passages

    def count(texts):
        calls.extend(texts)
        return original(texts)

    provider.embed_passages = count
    profile = registry.create(_profile(provider))
    profile = registry.probe(profile.profile_id)
    store = LocalPortfolioStore(tmp_path / "data")
    draft = store.save(
        content=FIXTURE_CONFIG.read_text(encoding="utf-8"),
        sprite_base64=None,
        expected_revision=None,
    )
    builder = LocalPortfolioBuilder(
        draft,
        data_directory=tmp_path / "data",
        resolver=FixtureResolver(),
        max_bundle_bytes=10 * 1024 * 1024,
        participation_collector=FixtureParticipation().participation,
    )
    coordinator = EmbeddingReindexCoordinator(
        registry=registry, manager=manager, builder=builder, provider_transition=transition
    )
    completed = []
    try:
        coordinator.queue(
            profile.profile_id,
            force=True,
            on_finished=lambda outcome: completed.append((outcome.bundle_id, outcome.error_code)),
        )
        activated = coordinator.wait(profile.profile_id, timeout=30)
        assert activated.active and completed[-1][1] is None
        first = manager.status().active_bundle_id
        initial_calls = len(calls)
        changed = store.save(
            content=draft.content.replace("revision: 0", "revision: 1"),
            sprite_base64=None,
            expected_revision=draft.revision,
        )
        assert changed.revision != draft.revision
        updated_builder = LocalPortfolioBuilder(
            changed,
            data_directory=tmp_path / "data",
            resolver=FixtureResolver(),
            max_bundle_bytes=10 * 1024 * 1024,
            participation_collector=FixtureParticipation().participation,
        )
        coordinator.queue(
            profile.profile_id,
            force=True,
            builder=updated_builder,
            on_finished=lambda outcome: completed.append((outcome.bundle_id, outcome.error_code)),
        )
        coordinator.wait(profile.profile_id, timeout=30)
        assert len(calls) == initial_calls
        assert manager.status().active_bundle_id != first
        assert manager.status().previous_bundle_id == first
        with manager.acquire() as index:
            rows = [index.evidence(eid) for eid in index.vectors.evidence_ids]
            assertion = next(row for row in rows if row.evidence_class == "OWNER_ASSERTION")
            fact = next(row for row in rows if row.evidence_class == "REPOSITORY_FACT")
            participation = [row for row in rows if row.evidence_class == "PARTICIPATION"]
            assert len(participation) == 2
            assert any(
                row.github_permalink.endswith("/commit/" + "b" * 40) for row in participation
            )
        assert assertion.github_permalink.startswith("/api/public/owner-statements/")
        assert fact.github_permalink.startswith("https://github.com/")
        app = create_app(bundle_manager=manager)
        with TestClient(app) as client:
            response = client.get(assertion.github_permalink)
            assert response.status_code == 200
            assert assertion.content in response.text
            assert response.headers["content-type"].startswith("text/plain")
            assert (
                client.get(
                    assertion.github_permalink.replace(assertion.commit_sha, "0" * 40)
                ).status_code
                == 404
            )
        retained = manager.status()

        def broken(*args):
            raise RuntimeError("private upstream body must never appear")

        coordinator.queue(
            profile.profile_id,
            force=True,
            builder=broken,
            on_finished=lambda outcome: completed.append((outcome.bundle_id, outcome.error_code)),
        )
        coordinator.wait(profile.profile_id, timeout=30)
        assert completed[-1] == (None, "EMBEDDING_REINDEX_FAILED")
        assert manager.status() == retained
        assert registry.get(profile.profile_id).active
    finally:
        coordinator.shutdown()


def test_explicit_participation_collector_preserves_cancellation():
    import pytest

    from reponpc.admin.embedding_reindex import ReindexCancelled, _collect_participation

    stopped = [False]

    class Collector(FixtureParticipation):
        def participation(self, **kwargs):
            result = super().participation(**kwargs)
            stopped[0] = True
            return result

    with pytest.raises(ReindexCancelled):
        _collect_participation(
            Collector().participation,
            lambda: stopped[0],
            time.monotonic() + 20,
            time.monotonic,
            slug=_fixture_snapshot().slug,
            pinned_sha=_fixture_snapshot().commit_sha,
            github_login="fixture-owner",
        )


def test_local_publication_receipt_recovers_interruption(tmp_path: Path):
    _database, _providers, manager, registry, _, transition = _system(tmp_path)
    store = LocalPortfolioStore(tmp_path / "data")
    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=lambda *args: None,
        provider_transition=transition,
    )
    try:
        publication = LocalPublication(
            store=store,
            data_directory=tmp_path / "data",
            coordinator=coordinator,
            registry=registry,
            manager=manager,
            resolver=FixtureResolver(),
            max_bundle_bytes=10 * 1024 * 1024,
            transition_factory=lambda _: transition,
            stop_remote=lambda: None,
        )
        publication.job = {
            "state": "preparing",
            "revision": "f" * 64,
            "retry_at": "2026-10-20T00:02:00+00:00",
        }
        publication._persist()
        recovered = LocalPublication(
            store=store,
            data_directory=tmp_path / "data",
            coordinator=coordinator,
            registry=registry,
            manager=manager,
            resolver=FixtureResolver(),
            max_bundle_bytes=10 * 1024 * 1024,
            transition_factory=lambda _: transition,
            stop_remote=lambda: None,
        )
        assert recovered.status()["error_code"] == "EMBEDDING_REINDEX_INTERRUPTED"
        assert recovered.status()["index_ready"] is False
        assert recovered.status()["retry_at"] is None
    finally:
        coordinator.shutdown()


def test_status_does_not_call_a_rolled_back_draft_applied(tmp_path: Path):
    from types import SimpleNamespace

    store = LocalPortfolioStore(tmp_path)
    draft = store.save(
        content=FIXTURE_CONFIG.read_text(encoding="utf-8"),
        sprite_base64=None,
        expected_revision=None,
    )
    active = ["current"]
    publication = LocalPublication(
        store=store,
        data_directory=tmp_path,
        coordinator=None,
        registry=None,
        manager=SimpleNamespace(status=lambda: SimpleNamespace(active_bundle_id=active[0])),
        resolver=None,
        max_bundle_bytes=1024,
        transition_factory=lambda _: None,
        stop_remote=lambda: None,
    )
    publication.job = {"state": "ready", "revision": draft.revision, "bundle_id": "current"}
    assert publication.status()["draft_changed"] is False
    active[0] = "previous"
    assert publication.status()["index_ready"] is True
    assert publication.status()["draft_changed"] is True
    active[0] = None
    assert publication.status()["draft_changed"] is True


def test_protected_local_save_character_preview_and_conflict_without_github(tmp_path: Path):
    app = local_admin_application(tmp_path)
    app.state.admin_operations = replace(
        app.state.admin_operations, local_portfolio=LocalPortfolioStore(tmp_path)
    )
    body = {"content": FIXTURE_CONFIG.read_text(encoding="utf-8"), "expected_revision": None}
    with TestClient(app, base_url=ORIGIN) as client:
        assert client.get("/api/admin/portfolio", headers={"Origin": ORIGIN}).status_code == 401
        token = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": token}
        assert (
            client.put("/api/admin/portfolio", headers={"Origin": ORIGIN}, json=body).status_code
            == 403
        )
        assert (
            client.put(
                "/api/admin/portfolio",
                headers={**headers, "Origin": "https://evil.example"},
                json=body,
            ).status_code
            == 403
        )
        saved = client.put("/api/admin/portfolio", headers=headers, json=body)
        assert saved.status_code == 200
        revision = saved.json()["revision"]
        assert client.put("/api/admin/portfolio", headers=headers, json=body).status_code == 409
        assert client.get("/api/admin/portfolio", headers=headers).json()["revision"] == revision
        applied = client.post(
            "/api/admin/portfolio/character",
            headers=headers,
            json={**body, "sprite_base64": base64.b64encode(_sprite()).decode("ascii")},
        )
        assert applied.status_code == 200
        content = applied.json()["content"]
        assert "mode: custom" in content
        preview = client.post(
            "/api/admin/portfolio/preview",
            headers=headers,
            json={"content": content, "sprite_base64": applied.json()["sprite_base64"]},
        )
        assert preview.status_code == 200
        assert preview.json()["character"]["mode"] == "custom"
        assert preview.json()["cards"]["light-zh-TW"]["gif_base64"]
        assert preview.headers["cache-control"] == "no-store"
        assert client.get("/api/admin/portfolio", headers=headers).json()["revision"] == revision


def test_local_archive_resolver_pins_snapshot_and_stops_before_fetch():
    import time
    from types import SimpleNamespace

    import pytest

    from reponpc.admin.batch_resolver import (
        BatchCapacity,
        BatchResolverError,
        MetadataResolution,
        ResolutionBlocker,
    )
    from reponpc.admin.batches import BatchStageGates
    from reponpc.admin.embedding_reindex import ReindexCancelled
    from reponpc.admin.local_publication import LocalArchiveResolver

    calls = []
    repository = _fixture_snapshot()

    class Metadata:
        result = MetadataResolution((repository,), ())

        def resolve_all(self, *, selections):
            calls.append(selections[0])
            return self.result

    def fetch(**kwargs):
        assert kwargs["repository"].commit_sha == repository.commit_sha
        assert not kwargs["cancel_requested"]()
        return repository

    metadata = Metadata()
    resolver = LocalArchiveResolver(
        metadata, SimpleNamespace(fetch=fetch), BatchStageGates(BatchCapacity(1, 1, 1, 1, 1))
    )
    assert (
        resolver.resolve(slug=repository.slug, ref="release", deadline=time.monotonic() + 10)
        is repository
    )
    assert calls[0].ref == "release"
    with pytest.raises(ReindexCancelled):
        resolver.resolve(slug=repository.slug, ref=None, cancel_requested=lambda: True)
    assert len(calls) == 1
    metadata.result = MetadataResolution(
        (), (ResolutionBlocker(repository.slug, "GITHUB_RATE_LIMITED", 120),)
    )
    with pytest.raises(BatchResolverError) as error:
        resolver.resolve(slug=repository.slug, ref=None)
    assert error.value.code == "GITHUB_RATE_LIMITED"
    assert error.value.retry_after_seconds == 120


def test_local_embedding_cancellation_checks_after_inflight_batch(tmp_path):
    from reponpc.admin.embedding_reindex import ReindexCancelled, ReindexTimedOut

    _database, providers, manager, registry, _, _transition = _system(tmp_path)
    provider = providers["a"]
    profile = registry.probe(registry.create(_profile(provider)).profile_id)
    store = LocalPortfolioStore(tmp_path / "data")
    draft = store.save(
        content=FIXTURE_CONFIG.read_text(encoding="utf-8"),
        sprite_base64=None,
        expected_revision=None,
    )
    builder = LocalPortfolioBuilder(
        draft,
        data_directory=tmp_path / "data",
        resolver=FixtureResolver(),
        max_bundle_bytes=10 * 1024 * 1024,
    )
    cancelled = [False]
    calls = []
    original = provider.embed_passages

    def finish_then_cancel(texts):
        result = original(texts)
        calls.append(texts)
        cancelled[0] = True
        return result

    provider.embed_passages = finish_then_cancel
    try:
        with pytest.raises(ReindexCancelled):
            builder(profile, provider, lambda: cancelled[0], ReindexDeadline(20))
        assert len(calls) == 1 and len(calls[0]) <= 6
        assert len(list((tmp_path / "data" / "passage-cache").glob("*.json"))) == len(calls[0])
        assert list(builder.root.iterdir()) == []
        with pytest.raises(ReindexTimedOut):
            builder(profile, provider, lambda: False, ReindexDeadline(-1))
        assert len(calls) == 1
        assert list(builder.root.iterdir()) == []
    finally:
        manager.close()


def test_local_bundle_does_not_require_fixture_topic_and_restores(tmp_path):
    import re

    from reponpc.bundles.archive import verify_retained_bundle_directory
    from tests.integration.test_embedding_reindex import RuntimeFixtureEmbedding

    provider = RuntimeFixtureEmbedding("catalog")
    snapshot = _fixture_snapshot()

    def replace_word(text):
        return re.sub("retrieval", "catalogue", text, flags=re.IGNORECASE)

    snapshot = replace(
        snapshot,
        blobs=tuple(
            replace(
                blob,
                path=replace_word(blob.path),
                content=(
                    re.sub(b"retrieval", b"catalogue", blob.content, flags=re.IGNORECASE)
                    if blob.content
                    else blob.content
                ),
            )
            for blob in snapshot.blobs
        ),
    )

    class Resolver:
        def resolve(self, **kwargs):
            return snapshot

    draft = LocalPortfolioStore(tmp_path).save(
        content=replace_word(FIXTURE_CONFIG.read_text(encoding="utf-8")).replace(
            "\ncatalogue:", "\nretrieval:"
        ),
        sprite_base64=None,
        expected_revision=None,
    )

    class Profile:
        identity = provider.identity()
        dimension = provider.identity().dimension

    candidate = LocalPortfolioBuilder(
        draft, data_directory=tmp_path, resolver=Resolver(), max_bundle_bytes=10 * 1024 * 1024
    )(Profile(), provider, lambda: False, ReindexDeadline(30))
    directory = candidate.verified.directory
    assert candidate.verified.index.lexical_candidates("retrieval", limit=1) == []
    assert candidate.verified.index.lexical_smoke_test()
    candidate.verified.close()
    restored = verify_retained_bundle_directory(
        directory=directory, expected_embedding=provider.identity()
    )
    assert restored.index.lexical_smoke_test()
    restored.close()


@pytest.mark.parametrize(
    ("error", "expected_code", "retry_seconds"),
    [
        (
            BatchResolverError("GITHUB_RATE_LIMITED", retry_after_seconds=120),
            "GITHUB_RATE_LIMITED",
            120,
        ),
        (BatchResolverError("ARCHIVE_TOO_LARGE"), "ARCHIVE_TOO_LARGE", None),
        (SourceResolutionError("github_rate_limited", 120), "GITHUB_RATE_LIMITED", 120),
    ],
)
def test_local_source_failure_keeps_probe_selection_and_allows_retry(
    tmp_path, monkeypatch, caplog, error, expected_code, retry_seconds
):
    from tests.unit.test_analysis_selection import Profile, Profiles, _persist_references

    database, providers, manager, registry, _, transition = _system(tmp_path)
    profile = registry.probe(registry.create(_profile(providers["a"])).profile_id)
    _persist_references(database)
    selection = AnalysisSelectionRegistry(
        database, Profiles(Profile("chat-a", 3, "chat")), registry
    )
    assert selection.select(
        chat_profile_id="chat-a", embedding_profile_id=profile.profile_id
    ).eligible
    now = datetime(2026, 10, 20, 1, 0, 0, tzinfo=UTC)
    retry_at = (now + timedelta(seconds=retry_seconds)).isoformat() if retry_seconds else None
    canary = "private-source-body-token-url-canary"
    error.args = (canary,)
    error.__cause__ = RuntimeError(canary)
    entered = threading.Event()
    release = threading.Event()

    class Resolver(FixtureResolver):
        failure = error

        def resolve(self, **kwargs):
            if self.failure is not None:
                raise self.failure
            entered.set()
            assert release.wait(20)
            return super().resolve(**kwargs)

    resolver = Resolver()
    store = LocalPortfolioStore(tmp_path / "data")
    draft = store.save(
        content=FIXTURE_CONFIG.read_text(encoding="utf-8"),
        sprite_base64=None,
        expected_revision=None,
    )
    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=lambda *args: None,
        provider_transition=transition,
        now=lambda: now,
    )

    def publication():
        return LocalPublication(
            store=store,
            data_directory=tmp_path / "data",
            coordinator=coordinator,
            registry=registry,
            manager=manager,
            resolver=resolver,
            max_bundle_bytes=10 * 1024 * 1024,
            transition_factory=lambda _: transition,
            stop_remote=lambda: None,
        )

    def unexpected_probe(*args):
        pytest.fail("Local source retry must reuse the successful model probe")

    monkeypatch.setattr(registry, "probe", unexpected_probe)
    try:
        current = publication()
        assert current.status()["retry_at"] is None
        preparing = current.prepare(
            expected_revision=draft.revision,
            embedding_profile_id=profile.profile_id,
            chat_profile_id="chat-a",
        )
        assert preparing["state"] == "preparing"
        assert preparing["retry_at"] is None
        failed = coordinator.wait(profile.profile_id, timeout=20)
        status = current.status()
        assert status["state"] == "failed"
        assert status["error_code"] == expected_code
        assert status["retry_at"] == retry_at
        assert failed.status == "reindex_required"
        assert failed.last_error_code is None
        assert failed.last_error_message is None
        for field in (
            "last_probed_at",
            "observed_adapter",
            "observed_model_id",
            "observed_dimension",
            "dimension",
            "normalized",
            "query_prefix",
            "passage_prefix",
            "connection_revision",
        ):
            assert getattr(failed, field) == getattr(profile, field)
        assert selection.view().eligible
        assert selection.view().embedding["tested"] is True
        assert canary not in json.dumps(status)
        assert canary not in caplog.text
        assert any(
            event["code"] == event["cause"] == expected_code
            for record in caplog.records
            if '"event":"embedding.reindex.failed"' in record.getMessage()
            for event in (json.loads(record.getMessage()),)
        )
        assert current.cancel()["retry_at"] == retry_at
        saved = json.loads(current.path.read_text(encoding="utf-8"))
        assert saved["retry_at"] == retry_at
        recovered = publication()
        assert recovered.status()["retry_at"] == retry_at
        assert recovered.status()["error_code"] == expected_code
        resolver.failure = None
        accepted = recovered.prepare(
            expected_revision=draft.revision,
            embedding_profile_id=profile.profile_id,
            chat_profile_id="chat-a",
        )
        assert entered.wait(10)
        assert accepted["state"] == "preparing"
        assert accepted["retry_at"] is None
        assert json.loads(recovered.path.read_text(encoding="utf-8"))["retry_at"] is None
        release.set()
        ready = coordinator.wait(profile.profile_id, timeout=30)
        assert ready.active
        assert ready.last_probed_at == profile.last_probed_at
        assert recovered.status()["state"] == "ready"
        assert recovered.status()["error_code"] is None
        assert recovered.status()["retry_at"] is None
        assert publication().status()["retry_at"] is None
        assert selection.view().eligible
    finally:
        release.set()
        coordinator.shutdown()


def test_local_provider_failure_still_writes_profile_error(tmp_path, monkeypatch, caplog):
    _database, providers, manager, registry, _, transition = _system(tmp_path)
    provider = providers["a"]
    profile = registry.probe(registry.create(_profile(provider)).profile_id)
    canary = "private-provider-response-canary"

    def unavailable(texts):
        raise ProviderError(ProviderFailureCode.UNAVAILABLE, upstream_message=canary)

    monkeypatch.setattr(provider, "embed_passages", unavailable)
    store = LocalPortfolioStore(tmp_path / "data")
    draft = store.save(
        content=FIXTURE_CONFIG.read_text(encoding="utf-8"),
        sprite_base64=None,
        expected_revision=None,
    )
    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=lambda *args: None,
        provider_transition=transition,
    )
    publication = LocalPublication(
        store=store,
        data_directory=tmp_path / "data",
        coordinator=coordinator,
        registry=registry,
        manager=manager,
        resolver=FixtureResolver(),
        max_bundle_bytes=10 * 1024 * 1024,
        transition_factory=lambda _: transition,
        stop_remote=lambda: None,
    )
    try:
        publication.prepare(
            expected_revision=draft.revision,
            embedding_profile_id=profile.profile_id,
            chat_profile_id="chat",
        )
        failed = coordinator.wait(profile.profile_id, timeout=20)
        assert failed.status == "reindex_required"
        assert failed.last_error_code == "EMBEDDING_REINDEX_FAILED"
        assert publication.status()["error_code"] == "EMBEDDING_REINDEX_FAILED"
        assert publication.status()["retry_at"] is None
        assert canary not in caplog.text
        assert canary not in json.dumps(publication.status())
    finally:
        coordinator.shutdown()


def test_index_file_lock_keeps_tested_model_and_preparation_can_resume(
    tmp_path, monkeypatch, caplog
):
    from reponpc.indexing import build_files, index_database

    _database, providers, manager, registry, _, transition = _system(tmp_path)
    original_profile = registry.probe(registry.create(_profile(providers["a"])).profile_id)
    original_bundle = _candidate(tmp_path, original_profile, providers["a"], 1).verified
    previous_bundle = original_bundle.manifest.bundle_id
    manager.activate(original_bundle)
    registry.reconcile_active_bundle(original_profile.identity, previous_bundle)
    profile = registry.probe(registry.create(_profile(providers["b"])).profile_id)
    store = LocalPortfolioStore(tmp_path / "data")
    draft = store.save(
        content=FIXTURE_CONFIG.read_text(encoding="utf-8"),
        sprite_base64=None,
        expected_revision=None,
    )
    original_replace = index_database.os.replace
    blocked = True
    pointer_attempts = 0

    def replace(source, target):
        nonlocal pointer_attempts
        if blocked and Path(target).name == "index.sqlite":
            raise PermissionError("sensitive-path-canary")
        if Path(target) == manager._pointer:
            pointer_attempts += 1
            if pointer_attempts == 1:
                raise PermissionError("locked pointer")
        original_replace(source, target)

    monkeypatch.setattr(index_database.os, "replace", replace)
    monkeypatch.setattr(build_files, "sleep", lambda _: None)
    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=lambda *args: None,
        provider_transition=transition,
    )
    publication = LocalPublication(
        store=store,
        data_directory=tmp_path / "data",
        coordinator=coordinator,
        registry=registry,
        manager=manager,
        resolver=FixtureResolver(),
        max_bundle_bytes=10 * 1024 * 1024,
        transition_factory=lambda _: transition,
        stop_remote=lambda: None,
    )
    try:

        def prepare():
            publication.prepare(
                expected_revision=draft.revision,
                embedding_profile_id=profile.profile_id,
                chat_profile_id="chat",
            )
            return coordinator.wait(profile.profile_id, timeout=20)

        failed = prepare()
        assert failed.status == "reindex_required" and failed.last_error_code is None
        assert failed.last_probed_at == profile.last_probed_at
        assert manager.status().active_bundle_id == previous_bundle
        assert publication.status()["error_code"] == "EMBEDDING_REINDEX_FAILED"
        assert '"step":"replace_index"' in caplog.text
        assert "sensitive-path-canary" not in caplog.text
        blocked = False
        assert prepare().active
        assert pointer_attempts == 2
        assert publication.status()["state"] == "ready"
    finally:
        coordinator.shutdown()


def test_portfolio_status_retry_at_http_contract_without_local_preparation(tmp_path):
    app = local_admin_application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        _login(client)
        response = client.get("/api/admin/portfolio/status", headers={"Origin": ORIGIN})
        assert response.status_code == 200
        assert response.json()["retry_at"] is None
        assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("action", ["save", "publish"])
def test_local_draft_replaces_only_the_legacy_default_include(tmp_path, action):
    store = LocalPortfolioStore(tmp_path)
    content = yaml.safe_load(FIXTURE_CONFIG.read_text(encoding="utf-8"))
    legacy = [*reversed(_LEGACY_DEFAULT_INCLUDE_PATTERNS), "  *.md  "]
    custom = ["docs/**", "!docs/scratch/**", "src/**"]
    original = content["repositories"][0]
    original["include"] = legacy
    content["repositories"].append(
        {**original, "slug": "fixture-owner/custom", "include": custom, "claims": []}
    )
    raw = yaml.safe_dump(content)

    if action == "publish":
        # Seed the format written by the previous version without invoking the new save.
        with store.mutation_lock():
            saved = _draft_from_validated(raw, None)
            store.write_draft_locked(saved)
        assert store.read() == saved
        updated = store.upgrade_for_publication(saved)
        assert updated.revision != saved.revision
    else:
        updated = store.save(content=raw, sprite_base64=None, expected_revision=None)

    assert yaml.safe_load(updated.content)["repositories"][0]["include"] == ["**"]
    assert yaml.safe_load(updated.content)["repositories"][1]["include"] == custom
    assert store.read() == updated


def test_legacy_es_draft_status_is_readable_and_prepare_rejects_without_building(tmp_path):
    import hashlib
    from types import SimpleNamespace

    from tests.integration.test_admin_language_boundaries import _legacy_es_yaml

    _database, providers, manager, registry, _, transition = _system(tmp_path)
    provider = providers["a"]
    embedding = registry.probe(registry.create(_profile(provider)).profile_id)
    selection = SimpleNamespace(
        view=lambda: SimpleNamespace(
            eligible=True,
            selection=SimpleNamespace(
                generation=1,
                embedding_profile_id=embedding.profile_id,
                chat_profile_id="chat-1",
            ),
        )
    )
    data_dir = tmp_path / "data"
    store = LocalPortfolioStore(data_dir)
    legacy_yaml = _legacy_es_yaml(("en", "es"), "es")
    legacy_revision = hashlib.sha256(legacy_yaml.encode("utf-8")).hexdigest()
    draft_path = data_dir / "local-portfolio" / "draft.json"
    draft_path.parent.mkdir(parents=True, exist_ok=True)
    draft_path.write_text(
        json.dumps(
            {"content": legacy_yaml, "sprite_base64": None, "revision": legacy_revision},
            ensure_ascii=False,
            sort_keys=True,
        ),
        encoding="utf-8",
    )
    before = draft_path.read_bytes()

    coordinator = EmbeddingReindexCoordinator(
        registry=registry,
        manager=manager,
        builder=_candidate,
        provider_transition=transition,
    )
    publication = LocalPublication(
        store=store,
        data_directory=data_dir,
        coordinator=coordinator,
        registry=registry,
        manager=manager,
        resolver=FixtureResolver(),
        max_bundle_bytes=10 * 1024 * 1024,
        transition_factory=lambda _chat_id: transition,
        stop_remote=lambda: None,
    )
    app = local_admin_application(tmp_path / "app")
    app.state.admin_operations = replace(
        app.state.admin_operations,
        local_portfolio=store,
        local_publication=publication,
        analysis_selection=selection,
    )
    try:
        with TestClient(app, base_url=ORIGIN) as client:
            csrf = _login(client)
            headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}

            status = client.get("/api/admin/portfolio/status", headers=headers)
            assert status.status_code == 200
            assert status.json()["draft_revision"] == legacy_revision

            prepared = client.post(
                "/api/admin/portfolio/prepare",
                headers=headers,
                json={
                    "expected_revision": legacy_revision,
                    "selection_generation": 1,
                    "confirmed": True,
                },
            )
            assert prepared.status_code == 422
            assert prepared.json()["error"]["code"] == "CONFIG_INVALID"
            assert manager.status().active_bundle_id is None
            assert draft_path.read_bytes() == before
    finally:
        coordinator.shutdown()
