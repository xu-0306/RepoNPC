"""One explicit overflow halves evidence on the same adapter, bounded by active work."""

import threading
import time

import pytest

from reponpc.admin import onboarding as module
from reponpc.bundles.index_reader import ReadOnlyIndex
from reponpc.chat.limits import ProviderLane
from reponpc.providers.contracts import ProviderCapabilities, ProviderError, ProviderFailureCode
from tests.integration.test_analysis_breadth_budget import _sources
from tests.integration.test_source_role_index import _index
from tests.unit.test_guided_onboarding import FakeChat, FlatRootResolver, _service


class OverflowChat(FakeChat):
    def __init__(self, *, failures=1, code=ProviderFailureCode.CONTEXT_OVERFLOW, after_call=None):
        super().__init__()
        self.failures = failures
        self.code = code
        self.after_call = after_call or (lambda: None)
        self.timeouts = []

    def capabilities(self):
        return ProviderCapabilities(False, True, True, True, True, 10000, 1000)

    def generate(self, messages, response_schema, max_output_tokens, timeout):
        self.timeouts.append(timeout)
        result = super().generate(messages, response_schema, max_output_tokens, timeout)
        self.after_call()
        if self.calls <= self.failures:
            raise ProviderError(self.code)
        return result


def _generate(tmp_path, chat, monkeypatch, *, cancel=lambda: False, deadline=None):
    embedding, snapshot, path = _index(tmp_path / "index", _sources("en", 30))
    reader = ReadOnlyIndex.open(path, expected_embedding=embedding.identity())
    service, _, _, _ = _service(tmp_path / "service", chat=chat, analysis_max_output_tokens=1000)
    runtime, limits = service._provider_dependencies()
    budgets = []
    original = module._analysis_candidates

    def candidates(*args, **kwargs):
        budgets.append(kwargs["budget"])
        return original(*args, **kwargs)

    monkeypatch.setattr(module, "_analysis_candidates", candidates)
    try:
        result = service._generate_analysis(
            reader=reader,
            snapshot=snapshot,
            query_vectors=embedding.embed_query(["a", "b", "c"]),
            metadata={},
            providers=runtime,
            limits=limits,
            lane=ProviderLane.ADMIN_BATCH,
            cancel_requested=cancel,
            deadline=deadline if deadline is not None else service._monotonic() + 300,
        )
        return result, budgets
    finally:
        reader.close()


def test_overflow_halves_budget_repacks_local_ids_and_succeeds_once(tmp_path, monkeypatch):
    chat = OverflowChat()
    (facts, envelope), budgets = _generate(tmp_path, chat, monkeypatch)
    assert chat.calls == 2 and budgets[1] == budgets[0] // 2
    assert len(chat.messages[1][-1].content) < len(chat.messages[0][-1].content)
    assert 0 < chat.timeouts[1] <= chat.timeouts[0]
    assert facts and envelope.inferences
    assert set(envelope.inferences[0].supporting_evidence_ids) <= {f["evidence_id"] for f in facts}
    assert chat.max_output_tokens == [1000, 1000]


def test_second_overflow_propagates_existing_error_without_third_call(tmp_path, monkeypatch):
    chat = OverflowChat(failures=2)
    with pytest.raises(ProviderError) as error:
        _generate(tmp_path, chat, monkeypatch)
    assert error.value.code is ProviderFailureCode.CONTEXT_OVERFLOW
    assert chat.calls == 2


_RUNTIME_RETRIED = {
    ProviderFailureCode.RATE_LIMIT,
    ProviderFailureCode.TIMEOUT,
    ProviderFailureCode.UNAVAILABLE,
}


@pytest.mark.parametrize(
    "code",
    [code for code in ProviderFailureCode if code is not ProviderFailureCode.CONTEXT_OVERFLOW],
)
def test_non_overflow_errors_never_halve_or_repack(tmp_path, monkeypatch, code):
    # Transient codes keep the runtime's same-adapter retry (2 calls); nothing is repacked.
    chat = OverflowChat(code=code, failures=2)
    with pytest.raises(ProviderError) as error:
        _generate(tmp_path, chat, monkeypatch)
    assert error.value.code is code
    assert chat.calls == (2 if code in _RUNTIME_RETRIED else 1)
    assert chat.messages[0] == chat.messages[-1]


def test_cancellation_after_overflow_prevents_repack_and_second_dispatch(tmp_path, monkeypatch):
    cancelled = threading.Event()
    chat = OverflowChat(after_call=cancelled.set)
    with pytest.raises(module.GuidedOnboardingError) as error:
        _generate(tmp_path, chat, monkeypatch, cancel=cancelled.is_set)
    assert error.value.code == "CANCELLED" and chat.calls == 1


def test_active_deadline_after_overflow_prevents_second_dispatch(tmp_path, monkeypatch):
    remaining = [10.0]

    def deadline():
        return time.monotonic() + remaining[0]

    chat = OverflowChat(after_call=lambda: remaining.__setitem__(0, -1.0))
    with pytest.raises(module.GuidedOnboardingError) as error:
        _generate(tmp_path, chat, monkeypatch, deadline=deadline)
    assert error.value.code == "ANALYSIS_TIMEOUT" and chat.calls == 1


@pytest.mark.parametrize("path", ["compatibility", "resolved"])
def test_both_product_analysis_entrypoints_use_the_bounded_retry(tmp_path, path):
    resolver = FlatRootResolver()
    chat = OverflowChat()
    service, _, _, _ = _service(
        tmp_path, resolver=resolver, chat=chat, analysis_max_output_tokens=1000
    )
    if path == "compatibility":
        result = service.analyze_repository(
            session_hash="session",
            slug="octocat/demo",
            ref=None,
            include=(),
            exclude=(),
            cancel_requested=threading.Event(),
        )
    else:
        result = service.analyze_resolved_repository(
            snapshot=resolver.resolve(slug="octocat/demo"),
            include=(),
            exclude=(),
            cancel_requested=lambda: False,
        )
    assert chat.calls == 2 and result["facts"] and result["inferences"]
