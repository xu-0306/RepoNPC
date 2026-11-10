"""Bounded index stops use real batch execution and retain completed vectors."""

from __future__ import annotations

import sqlite3
import threading
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from dataclasses import replace
from datetime import UTC, datetime, timedelta

import numpy as np
import pytest

from reponpc.admin.batch_execution import PinnedBatchItemRunner
from reponpc.admin.batch_resolver import BatchCapacity
from reponpc.admin.batch_runtime import BatchRuntimeStore
from reponpc.admin.batches import AnalysisBatchService, BatchExecutionError, BatchStageGates
from reponpc.admin.onboarding import GuidedOnboardingError, GuidedOnboardingService
from reponpc.chat.limits import ChatLimits, ProviderLane
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.sources import RepositoryBlob, ResolvedRepository
from reponpc.providers.contracts import ProviderError, ProviderFailureCode
from reponpc.providers.runtime import ProviderRuntime
from reponpc.runtime.database import RuntimeDatabase
from tests.integration.test_analysis_cache_reuse import (
    CountingEmbedding,
    CountingResolver,
    FailingChat,
)
from tests.unit.test_batch_execution import _request


class Clock:
    value = 0.0

    def monotonic(self):
        return self.value

    def now(self):
        return datetime(2026, 11, 11, tzinfo=UTC) + timedelta(seconds=self.value)


def _snapshot():
    return ResolvedRepository(
        slug="weather-lab/rainmap",
        commit_sha="b" * 40,
        default_branch="trunk",
        github_html_url="https://github.com/weather-lab/rainmap",
        blobs=tuple(
            RepositoryBlob(
                path=f"src/region_{number}.rs",
                entry_kind=SourceEntryKind.REGULAR_FILE,
                size_bytes=len(content),
                content=content,
            )
            for number in range(19)
            for content in [f"pub fn region_{number}() -> u32 {{\n    {number}\n}}\n".encode()]
        ),
    )


def _system(tmp_path, after_passage, *, wait_seconds=0):
    clock = Clock()
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    store = BatchRuntimeStore(database, now=clock.now)
    embedding = CountingEmbedding()
    original = embedding.embed_passages

    def embed(texts):
        result = original(texts)
        after_passage(store, clock)
        return result

    embedding.embed_passages = embed
    chat = FailingChat()
    providers = ProviderRuntime(chat=chat, embedding=embedding, max_attempts=3)
    limits = ChatLimits(
        database,
        ip_hash_key=b"offline-index-stop",
        requests_per_minute=10,
        daily_budget=10,
        global_concurrency=1,
    )
    onboarding = GuidedOnboardingService(
        source_resolver=CountingResolver(),
        providers_supplier=lambda: providers,
        limits_supplier=lambda: limits,
        staging_root=tmp_path / "staging",
        provider_timeout_seconds=45,
        monotonic=clock.monotonic,
    )
    capacity = BatchCapacity(1, 1, 2, 1, 4)

    class Gates(BatchStageGates):
        @contextmanager
        def index_work(self, cancelled=None):
            clock.value += wait_seconds
            with super().index_work(cancelled):
                yield

    gates = Gates(capacity)

    class Source:
        def fetch(self, **kwargs):
            assert not kwargs["cancel_requested"]()
            return _snapshot()

    runner = PinnedBatchItemRunner(
        store=store,
        source=Source(),
        onboarding=onboarding,
        gates=gates,
        monotonic=clock.monotonic,
    )
    service = AnalysisBatchService(
        store=store,
        planner=None,
        provider_ready_supplier=lambda: True,
        capacity=capacity,
        runner=runner,
    )
    request = replace(
        _request("offline-stop"),
        items=(
            replace(
                _request("unused").items[0],
                slug=_snapshot().slug,
                commit_sha=_snapshot().commit_sha,
            ),
        ),
    )
    batch, _ = store.create_batch(request)
    item = store.claim_next_item(batch.batch_id)
    assert item is not None
    return service, store, embedding, chat, gates, limits, item, request, clock


@pytest.mark.parametrize("stop", ["cancel", "deadline"])
def test_index_stop_cleans_staging_releases_lease_and_keeps_finished_cache(tmp_path, stop):
    def after_passage(store, clock):
        if stop == "cancel":
            assert (
                store.transition_batch(store.active_batch().batch_id, action="cancel").state
                == "cancelling"
            )
        else:
            clock.value += 1801

    service, store, embedding, chat, gates, limits, item, request, _ = _system(
        tmp_path, after_passage
    )
    service._run_item(item)
    terminal = store.get_batch(item.batch_id)
    assert terminal.state == ("cancelled" if stop == "cancel" else "failed")
    assert terminal.items[0].state == ("cancelled" if stop == "cancel" else "failed")
    assert terminal.items[0].error_code == (None if stop == "cancel" else "ANALYSIS_TIMEOUT")
    assert terminal.items[0].generation_attempt_count == 0
    assert [len(batch) for batch in embedding.passage_batches] == [6]
    assert embedding.query_batches == [] and chat.calls == 0
    assert list((tmp_path / "staging").iterdir()) == []
    assert len(list((tmp_path / "passage-cache").glob("*.json"))) == 6
    with sqlite3.connect(tmp_path / "runtime" / "runtime.sqlite") as connection:
        assert connection.execute("SELECT lease_id FROM analysis_batch_items").fetchall() == [
            (None,)
        ]
    with gates.index_work(), limits.acquire_generation(ProviderLane.ADMIN_BATCH):
        pass
    successor, _ = store.create_batch(replace(request, idempotency_key="next-offline-stop"))
    assert successor.state == "queued"


def test_index_capacity_wait_does_not_spend_active_budget(tmp_path):
    service, store, embedding, _, _, _, item, _, _ = _system(
        tmp_path,
        lambda _store, _clock: None,
        wait_seconds=2500,
    )
    service._run_item(item)
    terminal = store.get_batch(item.batch_id)
    # It reaches generation (the fixture deliberately fails there), after all passages.
    assert terminal.items[0].error_code == "MODEL_UNAVAILABLE"
    assert len(embedding.passage_batches) > 1
    assert len(embedding.query_batches) == 1
    assert terminal.items[0].execution_elapsed_seconds == 0


def test_cancel_during_transient_failure_never_retries_embedding(tmp_path):
    service, store, embedding, _, _, _, item, _, _ = _system(tmp_path, lambda *_: None)

    def fail(texts):
        embedding.passage_batches.append(texts)
        store.transition_batch(item.batch_id, action="cancel")
        raise ProviderError(ProviderFailureCode.UNAVAILABLE)

    embedding.embed_passages = fail
    service._run_item(item)
    assert store.get_batch(item.batch_id).state == "cancelled"
    assert len(embedding.passage_batches) == 1
    assert list((tmp_path / "staging").iterdir()) == []


def test_stopped_builder_preserves_last_index_and_cached_vector_order(tmp_path, monkeypatch):
    import reponpc.indexing.index_database as module
    from reponpc.config.models import load_public_config
    from reponpc.indexing.passage_cache import PassageVectorCache
    from tests.integration.test_index_build import (
        FIXTURE_CONFIG,
        DeterministicEmbeddingProvider,
        _configuration_source,
        _fixture_snapshot,
    )

    config = load_public_config(FIXTURE_CONFIG)
    snapshot = _fixture_snapshot()

    def build(root, provider, **kwargs):
        return IndexDatabaseBuilder(provider, **kwargs).build(
            config=config,
            configuration_source=_configuration_source(),
            repositories=(snapshot,),
            output_path=root / "index.sqlite",
        )

    baseline = DeterministicEmbeddingProvider()
    monkeypatch.setattr(module, "_MAX_EMBEDDING_BATCH_ITEMS", 16)
    before = build(tmp_path / "before", baseline)
    monkeypatch.setattr(module, "_MAX_EMBEDDING_BATCH_ITEMS", 6)
    cache = PassageVectorCache(tmp_path / "cache")
    provider = DeterministicEmbeddingProvider()
    target = tmp_path / "after" / "index.sqlite"
    target.parent.mkdir()
    target.write_bytes(b"last-known-good")

    def check():
        if provider.passage_batches:
            raise GuidedOnboardingError("CANCELLED")

    with pytest.raises(GuidedOnboardingError):
        build(target.parent, provider, passage_cache=cache, check_stopped=check)
    assert provider.passage_batches == [6]
    assert target.read_bytes() == b"last-known-good"
    assert list(target.parent.iterdir()) == [target]
    resumed = DeterministicEmbeddingProvider()
    after = build(target.parent, resumed, passage_cache=cache)
    assert baseline.raw_passages[:6] == provider.raw_passages
    assert baseline.raw_passages[6:] == resumed.raw_passages
    with (
        sqlite3.connect(before.database_path) as first,
        sqlite3.connect(after.database_path) as second,
    ):
        sql = "SELECT evidence_id, vector_f32_le FROM embeddings ORDER BY evidence_id"
        assert first.execute(sql).fetchall() == second.execute(sql).fetchall()


def test_shared_cache_lock_wait_is_cancellable_without_a_new_provider_call(tmp_path):
    from reponpc.indexing.passage_cache import PassageVectorCache

    cache = PassageVectorCache(tmp_path / "cache")
    provider = CountingEmbedding()
    cancelled = threading.Event()
    waiting = threading.Event()

    def check():
        waiting.set()
        if cancelled.is_set():
            raise GuidedOnboardingError("CANCELLED")

    with ThreadPoolExecutor(max_workers=1) as executor:
        with cache._lock:
            future = executor.submit(
                cache.embed_passages, provider, ["a new passage"], check_stopped=check
            )
            assert waiting.wait(1)
            cancelled.set()
            with pytest.raises(GuidedOnboardingError) as stopped:
                future.result(timeout=1)
            assert stopped.value.code == "CANCELLED"
        assert provider.passage_batches == []


def test_provider_wait_is_excluded_before_fresh_subdeadline(tmp_path):
    from reponpc.admin.onboarding import _LimitedEmbeddingProvider

    clock = Clock()
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    deadline = [20.0]

    class Limits(ChatLimits):
        def acquire_generation(self, *args, **kwargs):
            clock.value += 2000
            return super().acquire_generation(*args, **kwargs)

    provider = CountingEmbedding()
    bounded = _LimitedEmbeddingProvider(
        ProviderRuntime(chat=FailingChat(), embedding=provider),
        limits=Limits(
            database,
            ip_hash_key=b"offline-wait-budget",
            requests_per_minute=10,
            daily_budget=10,
            global_concurrency=1,
        ),
        lane=ProviderLane.ADMIN_BATCH,
        timeout_seconds=lambda: deadline[0] - clock.value,
        wait_excluded=lambda seconds: deadline.__setitem__(0, deadline[0] + seconds),
        monotonic=clock.monotonic,
    )
    result = bounded.embed_passages(["une carte de pluie"])
    assert result.shape == (1, 3)
    assert deadline[0] - clock.value == 20
    np.testing.assert_array_equal(result, [[1, 0, 0]])


@pytest.mark.parametrize("gate", ["index_work", "archive_staging"])
def test_cancelled_capacity_wait_ends_without_waiting_for_current_worker(gate):
    gates = BatchStageGates(BatchCapacity(1, 1, 1, 1, 4))
    cancelled = threading.Event()
    waiting = threading.Event()
    acquire = getattr(gates, gate)

    def worker():
        waiting.set()
        with acquire(cancelled.is_set):
            raise AssertionError("cancelled work acquired capacity")

    with ThreadPoolExecutor(max_workers=1) as pool:
        with acquire():
            future = pool.submit(worker)
            assert waiting.wait(2)
            cancelled.set()
            with pytest.raises(BatchExecutionError) as error:
                future.result(timeout=2)
            assert error.value.code == "CANCELLED"
        with acquire():
            pass


def test_provider_capacity_wait_cancels_without_starting_embedding(tmp_path):
    from reponpc.admin.onboarding import _LimitedEmbeddingProvider

    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    limits = ChatLimits(
        database,
        ip_hash_key=b"provider-wait-stop",
        requests_per_minute=10,
        daily_budget=10,
        global_concurrency=1,
    )
    cancelled = threading.Event()
    waiting = threading.Event()
    provider = CountingEmbedding()
    bounded = _LimitedEmbeddingProvider(
        ProviderRuntime(chat=FailingChat(), embedding=provider),
        limits=limits,
        lane=ProviderLane.ADMIN_BATCH,
        cancel_requested=cancelled.is_set,
    )

    def worker():
        waiting.set()
        return bounded.embed_passages(["pluie"])

    with ThreadPoolExecutor(max_workers=1) as pool:
        with limits.acquire_generation(ProviderLane.PUBLIC_CHAT):
            future = pool.submit(worker)
            assert waiting.wait(2)
            cancelled.set()
            with pytest.raises(GuidedOnboardingError) as error:
                future.result(timeout=2)
            assert error.value.code == "CANCELLED"
        with limits.acquire_generation(ProviderLane.ADMIN_BATCH):
            pass
    assert provider.passage_batches == []
