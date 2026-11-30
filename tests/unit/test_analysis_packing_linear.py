"""Analysis packing counts linearly and honours the cancellation callback."""

import dataclasses
import random
import threading
from types import SimpleNamespace

import pytest

from reponpc.admin import onboarding as module
from reponpc.bundles.index_reader import IndexedEvidence, ReadOnlyIndex
from reponpc.chat.limits import ProviderLane
from tests.integration.test_analysis_breadth_budget import _sources
from tests.integration.test_source_role_index import _index
from tests.unit.test_guided_onboarding import FakeChat, _service


class Stop(Exception):
    pass


def _record(number: int, role: str = "primary", size: int = 120) -> IndexedEvidence:
    values = {field.name: "x" for field in dataclasses.fields(IndexedEvidence)}
    values.update(
        evidence_id=f"e{number}",
        content=("def f(x):\n    return x  # 中文\n" * (size // 20 + 1))[:size],
        metadata={"parent_signature": f"class C{number}:"},
        start_line=1 if number % 3 == 0 else 40,
        end_line=90,
        path=f"src/m{number % 8}.py",
        source_role=role,
        repository_slug="o/r",
        evidence_class="REPOSITORY_FACT",
        symbol=None,
    )
    return IndexedEvidence(**values)


def _fake_reader(records: dict[str, IndexedEvidence]) -> ReadOnlyIndex:
    reader = SimpleNamespace(evidence=records.get, retrieval_policy={"fusion": {}})
    reader.pack_context = ReadOnlyIndex.pack_context.__get__(reader)
    return reader


def test_stop_callback_interrupts_packing_and_propagates():
    records = {f"e{i}": _record(i) for i in range(50)}
    calls = []

    def stop_after_three():
        calls.append(1)
        if len(calls) > 3:
            raise Stop

    with pytest.raises(Stop):
        module._pack_analysis_context(
            _fake_reader(records), list(records), 10**7, check_stopped=stop_after_three
        )
    assert len(calls) == 4


def test_packing_counts_linearly_in_record_count(monkeypatch):
    records = {f"e{i}": _record(i, size=60) for i in range(300)}
    reader = _fake_reader(records)
    counted = []
    original = module.text_context_cost

    def counting(value: str) -> int:
        counted.append(1)
        return original(value)

    monkeypatch.setattr(module, "text_context_cost", counting)
    packed = module._pack_analysis_context(reader, list(records), 10**7)
    assert len(packed.evidence_ids) == 300
    assert len(counted) <= 2 * len(records)


def test_exact_boundary_budget_accepts_one_record_and_one_less_rejects():
    records = {"e1": _record(1)}
    reader = _fake_reader(records)
    exact = module._pack_analysis_records(reader, ("e1",), 2**63 - 1).token_count
    assert module._pack_analysis_context(reader, ["e1"], exact).evidence_ids == ("e1",)
    assert module._pack_analysis_context(reader, ["e1"], exact - 1).evidence_ids == ()


def test_generate_analysis_passes_working_callback_into_packing(tmp_path, monkeypatch):
    embedding, snapshot, path = _index(tmp_path / "index", _sources("en", 30))
    reader = ReadOnlyIndex.open(path, expected_embedding=embedding.identity())
    chat = FakeChat()
    service, _, _, _ = _service(tmp_path / "service", chat=chat, analysis_max_output_tokens=1000)
    runtime, limits = service._provider_dependencies()
    cancelled = threading.Event()
    seen = []
    original = module._pack_analysis_context

    def cancelling_pack(*args, **kwargs):
        seen.append(kwargs.get("check_stopped"))
        cancelled.set()
        return original(*args, **kwargs)

    monkeypatch.setattr(module, "_pack_analysis_context", cancelling_pack)
    try:
        with pytest.raises(module.GuidedOnboardingError) as error:
            service._generate_analysis(
                reader=reader,
                snapshot=snapshot,
                query_vectors=embedding.embed_query(["a", "b", "c"]),
                metadata={},
                providers=runtime,
                limits=limits,
                lane=ProviderLane.ADMIN_BATCH,
                cancel_requested=cancelled.is_set,
                deadline=service._monotonic() + 300,
            )
    finally:
        reader.close()
    assert error.value.code == "CANCELLED"
    assert chat.calls == 0
    assert seen and all(callable(item) for item in seen)


def test_duplicates_and_large_records_never_exceed_budget():
    rng = random.Random(7)
    records = {f"e{i}": _record(i, size=rng.choice([20, 200, 800])) for i in range(40)}
    reader = _fake_reader(records)
    ids = [*records, "e3", "e0"]
    full = module._pack_analysis_records(reader, tuple(dict.fromkeys(ids)), 2**63 - 1)
    packed = module._pack_analysis_context(reader, ids, full.token_count)
    assert packed.token_count <= full.token_count
    assert len(set(packed.evidence_ids)) == len(packed.evidence_ids)
