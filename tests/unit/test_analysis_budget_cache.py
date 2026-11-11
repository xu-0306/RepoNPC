"""The v10 analysis prompt invalidates results without changing index identity (AC-109)."""

from typing import cast

from reponpc.admin.batch_execution import PinnedBatchItemRunner
from reponpc.admin.batch_resolver import BatchCapacity, GitHubArchiveSource
from reponpc.admin.batch_runtime import BatchRuntimeStore
from reponpc.admin.batches import BatchStageGates
from reponpc.admin.onboarding import GuidedOnboardingService
from reponpc.runtime.database import RuntimeDatabase
from tests.unit.test_batch_execution import Onboarding, Source, _request, _runner


def test_v9_result_is_missed_while_derived_identity_and_new_result_cache_are_reused(tmp_path):
    database = RuntimeDatabase(tmp_path)
    database.initialize()
    store = BatchRuntimeStore(database)
    old = PinnedBatchItemRunner(
        store=store,
        source=cast(GitHubArchiveSource, Source()),
        onboarding=cast(GuidedOnboardingService, Onboarding()),
        gates=BatchStageGates(BatchCapacity(1, 1, 2, 1, 4)),
        prompt_version="onboarding-prompt-v9-representative-context",
    )
    first, _ = store.create_batch(_request("v9"))
    first_item = store.claim_next_item(first.batch_id)
    assert first_item is not None
    result = old(first_item, lambda: False)
    store.complete_item(first_item, result=result)
    old_derived, old_result = old._cache_keys(first_item, None)
    assert store.get_cache(old_derived).cache_kind == "derived_index"
    assert store.get_cache(old_result).cache_kind == "validated_analysis"

    onboarding = Onboarding()
    current = _runner(store, onboarding)
    next_batch, _ = store.create_batch(_request("v10"))
    next_item = store.claim_next_item(next_batch.batch_id)
    assert next_item is not None
    new_derived, new_result = current._cache_keys(next_item, None)
    assert new_derived == old_derived and new_result != old_result
    assert store.get_cache(new_derived) is not None
    assert store.get_cache(new_result) is None
    actual = current(next_item, lambda: False)
    assert onboarding.calls == 1
    store.complete_item(next_item, result=actual)
    assert store.get_cache(old_result) is not None and store.get_cache(new_result) is not None

    warm_batch, _ = store.create_batch(_request("v10-warm"))
    warm_item = store.claim_next_item(warm_batch.batch_id)
    assert warm_item is not None
    warm = current(warm_item, lambda: False)
    assert warm == {
        key: actual[key] for key in ("repository", "facts", "inferences", "skipped_summary")
    }
    assert "canary" not in str(warm)
    assert onboarding.calls == 1
