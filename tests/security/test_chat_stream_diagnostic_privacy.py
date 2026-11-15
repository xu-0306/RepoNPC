"""Exception and upstream text never become owner diagnostics or SSE fields."""

import json
import logging
from dataclasses import asdict

import pytest

from reponpc.bundles.index_reader import RetrievalDiagnostics
from reponpc.chat.service import ChatDelivery
from reponpc.observability.logging import SafeLogger
from reponpc.providers import ProviderError, ProviderFailureCode
from tests.integration.test_chat_retrieval_diagnostics import capture_completion
from tests.security.test_safe_logging import CapturingHandler, configured_logger
from tests.unit.test_chat_stream_diagnostics import capture_failure


@pytest.mark.parametrize("provider", [False, True])
def test_exception_canaries_do_not_reach_any_captured_log_or_visitor_event(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture, provider: bool
) -> None:
    canaries = (
        "FAKE_SECRET_DO_NOT_USE_Q14",
        "https://synthetic-private.invalid/v1",
        "FAKE_MODEL_ANSWER_Q14",
        "FAKE_PROMPT_Q14",
        "FAKE_VISITOR_QUESTION_Q14",
    )
    text = " ".join(canaries)
    error = (
        ProviderError(ProviderFailureCode.UNAVAILABLE, upstream_status=503, upstream_message=text)
        if provider
        else RuntimeError(text)
    )
    error.args = (text,)
    data, event = capture_failure(monkeypatch, caplog, lambda: error)
    assert event["failure_kind"] == ("provider_unavailable" if provider else "other")
    assert event["last_stage"] == "thinking"
    assert type(event["elapsed_ms"]) is int
    rendered = caplog.text + json.dumps(event) + data
    assert all(canary not in rendered for canary in canaries)
    assert "failure_kind" not in data and "upstream_status" not in data


def test_retrieval_completion_never_logs_private_text_or_source_identifiers(monkeypatch, caplog):
    question = "FAKE_VISITOR_QUESTION_W1"
    answer = "FAKE_MODEL_ANSWER_W1"
    diagnostics = RetrievalDiagnostics(31, 75, 5, 2, 1, True)
    delivery = ChatDelivery(
        "fixture-index", "en", 8, answer, (), "stop", None, False, retrieval_diagnostics=diagnostics
    )
    stream, event = capture_completion(monkeypatch, caplog, delivery, question=question)
    assert all(value not in caplog.text for value in (question, answer))
    assert {key: event[key] for key in asdict(diagnostics)} == asdict(diagnostics)
    assert all(key not in stream for key in asdict(diagnostics))

    canaries = (
        question,
        answer,
        "FAKE_PROMPT_W1",
        "FAKE_PASSAGE_W1",
        "sk-" + "SYNTHETIC_NOT_A_REAL_KEY_1234567890",
        "synthetic-owner/private-project",
        "src/private_module.py",
        "private_function",
        "E_" + "f" * 24,
    )
    handler = CapturingHandler()
    fields = {key: list(canaries) for key in asdict(diagnostics)}
    fields.update(
        question=question,
        answer=answer,
        prompt=canaries[2],
        evidence=list(canaries),
        repository_slug=canaries[5],
        path=canaries[6],
        symbol=canaries[7],
        evidence_id=canaries[8],
    )
    SafeLogger(configured_logger(handler)).emit(logging.INFO, "chat.stream.complete", **fields)
    assert all(canary not in handler.messages[0] for canary in canaries)
    assert set(json.loads(handler.messages[0])) == {"timestamp", "severity", "event"}
