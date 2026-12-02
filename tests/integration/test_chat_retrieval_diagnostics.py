"""Observe real channels across a whole request without changing selected sources."""

from __future__ import annotations

import asyncio
import json
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import nullcontext
from dataclasses import asdict, replace
from pathlib import Path

import pytest
from starlette.requests import Request
from starlette.responses import StreamingResponse

import reponpc.api.visitor_ingress as ingress
import reponpc.bundles.index_reader as reader_module
import reponpc.chat.service as service_module
from reponpc.api.public import PublicChatRequest
from reponpc.bundles.index_reader import RetrievalDiagnostics, capture_retrieval_diagnostics
from reponpc.chat.service import ChatHistoryMessage, GroundedChatService
from reponpc.observability.logging import SafeLogger
from reponpc.providers.runtime import ProviderRuntime
from tests.integration.test_chat_context import ContextChat
from tests.integration.test_chat_context import _service as conversation_service
from tests.integration.test_chat_grounding_security import Bundles, Limits

pytest_plugins = ["tests.integration.test_chat_project_overview"]


def service_for(reader, embedding):
    bundles = Bundles()
    bundles.index = reader
    chat = ContextChat()
    service = GroundedChatService(
        bundles=bundles,
        providers=ProviderRuntime(chat=chat, embedding=embedding),
        limits=Limits(),
        max_output_tokens=100,
        timeout_seconds=5,
    )
    return service, chat


@pytest.mark.parametrize("scope", ["named", "unnamed", "inherited", "comparison"])
def test_request_totals_and_final_eight_are_observational(overview_index, monkeypatch, scope):
    reader, embedding, slugs = overview_index
    service, chat = service_for(reader, embedding)
    question = "watering"
    projects = () if scope == "unnamed" else slugs if scope == "comparison" else slugs[:1]
    # Isolate aggregation from name parsing; use a real lexical match in each channel.
    monkeypatch.setattr(service_module, "_conversation_projects", lambda *args: projects)
    monkeypatch.setattr(
        service_module,
        "_mentioned_projects",
        lambda *args: () if scope == "inherited" else projects,
    )
    history = (ChatHistoryMessage("user", slugs[0]),) if scope == "inherited" else ()
    channels = {"lexical": [], "vector": []}
    original_lexical, original_vector = reader.lexical_candidates, reader_module.rank_vectors
    packed = []
    original_pack = reader.pack_context

    def lexical(*args, **kwargs):
        result = original_lexical(*args, **kwargs)
        channels["lexical"].append(len(result))
        return result

    def vector(*args, **kwargs):
        result = original_vector(*args, **kwargs)
        channels["vector"].append(len(result))
        return result

    def pack(*args, **kwargs):
        result = original_pack(*args, **kwargs)
        packed.append(result.evidence_ids)
        return result

    monkeypatch.setattr(reader, "lexical_candidates", lexical)
    monkeypatch.setattr(reader_module, "rank_vectors", vector)
    monkeypatch.setattr(reader, "pack_context", pack)
    # Observer disabled: the same production retrieval/packing and query vector.
    with monkeypatch.context() as before:
        before.setattr(
            service_module,
            "capture_retrieval_diagnostics",
            lambda: nullcontext(RetrievalDiagnostics()),
        )
        service.answer(message=question, locale="en", history=history, client_ip=None)
    baseline_channels = {key: list(values) for key, values in channels.items()}
    channels["lexical"].clear()
    channels["vector"].clear()
    delivery = service.answer(message=question, locale="en", history=history, client_ip=None)
    diagnostics = delivery.retrieval_diagnostics
    assert diagnostics is not None
    # ADR-124: an unnamed question also carries every project's summary ahead of the eight.
    listed = len(slugs) if scope == "unnamed" else 0
    assert packed[0] == packed[1] and len(packed[1]) == 8 + listed
    assert all(key.startswith("P_") for key in packed[1][:listed])
    assert not any(key.startswith("P_") for key in packed[1][listed:])
    assert channels == baseline_channels
    expected_calls = {"named": 1, "unnamed": 3, "inherited": 2, "comparison": 2}[scope]
    assert len(channels["lexical"]) == len(channels["vector"]) == expected_calls
    assert diagnostics.retrieval_lexical_count == sum(channels["lexical"])
    assert diagnostics.retrieval_vector_count == sum(channels["vector"])
    assert diagnostics.retrieval_vector_count > 0
    assert diagnostics.retrieval_lexical_count > 0
    assert diagnostics.retrieval_project_filtered is (scope != "unnamed")
    selected = [reader.evidence(key) for key in packed[1]]
    assert diagnostics.retrieval_source_code_count == sum(
        item.metadata["source_type"] == "source_code" for item in selected
    )
    assert diagnostics.retrieval_documentation_count == sum(
        item.metadata["source_type"] == "documentation" for item in selected
    )
    assert diagnostics.retrieval_test_count == sum(item.source_role == "test" for item in selected)
    assert delivery.evidence_count == 8 + listed
    assert chat.calls == 2
    print(f"W1 {scope} searches={expected_calls} final=8 totals={json.dumps(asdict(diagnostics))}")
    # No count survives outside the request, including on a shared reader.
    reader.hybrid_candidates(question, query_vector=embedding.embed_query([question])[0])
    assert diagnostics.retrieval_vector_count == sum(channels["vector"][:-1])


def test_final_composition_counts_only_records_that_fit(overview_index, monkeypatch):
    reader, embedding, slugs = overview_index
    service, _ = service_for(reader, embedding)
    original = reader.pack_context
    packed = []

    def pack(*args, **kwargs):
        kwargs["max_records"] = 1
        result = original(*args, **kwargs)
        packed.append(result)
        return result

    monkeypatch.setattr(reader, "pack_context", pack)
    delivery = service.answer(message=slugs[0], locale="en", history=(), client_ip=None)
    selected = reader.evidence(packed[0].evidence_ids[0])
    diagnostics = delivery.retrieval_diagnostics
    assert delivery.evidence_count == 1 and diagnostics is not None
    assert diagnostics.retrieval_source_code_count == int(
        selected.metadata["source_type"] == "source_code"
    )
    assert diagnostics.retrieval_documentation_count == int(
        selected.metadata["source_type"] == "documentation"
    )
    assert diagnostics.retrieval_test_count == int(selected.source_role == "test")


def test_observer_resets_after_failure_and_nested_or_concurrent_requests(overview_index):
    reader, embedding, slugs = overview_index
    vector = embedding.embed_query(["watering"])[0]
    database = Path(reader._connection.execute("PRAGMA database_list").fetchone()[2])
    with capture_retrieval_diagnostics() as outer:
        with pytest.raises(RuntimeError), capture_retrieval_diagnostics() as inner:
            reader.hybrid_candidates("watering", query_vector=vector)
            raise RuntimeError("synthetic failure")
        assert inner.retrieval_vector_count > 0
        assert outer.retrieval_vector_count == 0
        reader.hybrid_candidates("watering", query_vector=vector)
        assert outer.retrieval_vector_count == inner.retrieval_vector_count

    def search(slug):
        isolated = reader_module.ReadOnlyIndex.open(
            database, expected_embedding=embedding.identity()
        )
        try:
            with capture_retrieval_diagnostics() as diagnostics:
                isolated.hybrid_candidates(
                    "watering", query_vector=vector, filters=reader_module.RetrievalFilters(slug)
                )
        finally:
            isolated.close()
        return diagnostics.retrieval_vector_count

    with ThreadPoolExecutor(max_workers=2) as pool:
        actual = list(pool.map(search, slugs))
    assert actual == [search(slug) for slug in slugs]
    assert outer.retrieval_vector_count == inner.retrieval_vector_count


def test_no_context_completion_keeps_channels_and_zero_final_counts(overview_index, monkeypatch):
    reader, embedding, _ = overview_index
    service, chat = service_for(reader, embedding)
    capabilities = replace(chat.capabilities(), max_context_tokens=101)
    monkeypatch.setattr(chat, "capabilities", lambda: capabilities)
    delivery = service.answer(message="watering", locale="en", history=(), client_ip=None)
    assert delivery.finish_reason == "insufficient_context"
    assert delivery.evidence_count == chat.calls == 0
    diagnostics = delivery.retrieval_diagnostics
    assert diagnostics is not None
    assert diagnostics.retrieval_lexical_count > 0
    assert diagnostics.retrieval_vector_count > 0
    assert (
        diagnostics.retrieval_source_code_count,
        diagnostics.retrieval_documentation_count,
        diagnostics.retrieval_test_count,
    ) == (0, 0, 0)
    assert diagnostics.retrieval_project_filtered is False


def test_source_types_and_test_role_are_independent_without_path_guesses(monkeypatch):
    service, index, _, _ = conversation_service()
    a, b = index.records
    index.records[a] = replace(index.records[a], metadata={"source_type": "source_code"})
    index.records[b] = replace(index.records[b], metadata={"source_type": "documentation"})
    index.records["test"] = replace(index.records[a], evidence_id="test", source_role="test")
    index.records["metadata"] = replace(
        index.records[b],
        evidence_id="metadata",
        metadata={"source_type": "repository_metadata"},
        source_role="metadata",
    )
    monkeypatch.setattr(index, "repository_summaries", lambda locale: dict.fromkeys((a, b), ""))
    monkeypatch.setattr(index, "hybrid_candidates", lambda *args, **kwargs: list(index.records))
    delivery = service.answer(message="watering", locale="en", history=(), client_ip=None)
    diagnostics = delivery.retrieval_diagnostics
    assert diagnostics is not None and delivery.evidence_count == 4
    assert (
        diagnostics.retrieval_source_code_count,
        diagnostics.retrieval_documentation_count,
        diagnostics.retrieval_test_count,
    ) == (2, 1, 1)


def capture_completion(monkeypatch, caplog, delivery, *, question="synthetic input"):
    logger = logging.Logger("synthetic-retrieval-completion", level=logging.INFO)
    logger.addHandler(caplog.handler)
    monkeypatch.setattr(ingress, "_LOGGER", SafeLogger(logger))

    class CompletedService:
        def answer(self, **kwargs):
            return delivery

    async def receive():
        await asyncio.Event().wait()
        return {"type": "http.disconnect"}

    async def exercise():
        request = Request(
            {
                "type": "http",
                "method": "POST",
                "path": "/api/public/chat/stream",
                "headers": [],
                "state": {"request_id": "synthetic-456"},
            },
            receive,
        )
        response = await ingress._chat_response(
            request,
            PublicChatRequest(message=question, locale="en"),
            CompletedService(),
            identity=None,
            active_workers=None,
            deadline=time.monotonic() + 5,
            keepalive_seconds=1,
            project_event=lambda _event, payload: payload,
            stream_error=ingress._stream_error,
        )
        assert isinstance(response, StreamingResponse)
        return "".join([chunk async for chunk in response.body_iterator])

    stream = asyncio.run(exercise())
    events = [json.loads(record.getMessage()) for record in caplog.records]
    completions = [event for event in events if event["event"] == "chat.stream.complete"]
    assert len(completions) == 1
    return stream, completions[0]


def test_completion_emits_actual_request_totals_without_public_fields(
    overview_index, monkeypatch, caplog
):
    reader, embedding, slugs = overview_index
    service, _ = service_for(reader, embedding)
    delivery = service.answer(message=slugs[0], locale="en", history=(), client_ip=None)
    stream, event = capture_completion(monkeypatch, caplog, delivery)
    fields = asdict(delivery.retrieval_diagnostics)
    assert {key: event[key] for key in fields} == fields
    assert event["retrieval_count"] == delivery.evidence_count == 8
    assert all(key not in stream for key in fields)
