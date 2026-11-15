"""Fixed-vocabulary diagnostics through the real buffered SSE error boundary."""

from __future__ import annotations

import asyncio
import json
import logging
import threading
from collections.abc import Callable
from types import SimpleNamespace
from typing import Any

import pytest
from starlette.requests import Request
from starlette.responses import StreamingResponse

import reponpc.api.visitor_ingress as ingress
from reponpc.api.public import PublicChatRequest
from reponpc.bundles.manager import BundleActivationError
from reponpc.chat.service import ChatCancelledError
from reponpc.observability.logging import SafeLogger
from reponpc.providers import ProviderError, ProviderFailureCode
from reponpc.providers.chat_stream import ChatStreamParser
from reponpc.providers.response_diagnostics import ProviderResponseError, ResponseIssue


def missing_terminal() -> None:
    ChatStreamParser(ollama=True, on_activity=lambda _: None).finish()


def capture_failure(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    failure: Callable[[], BaseException | None],
    stages: tuple[str, ...] = ("searching", "waiting_model", "thinking"),
    *,
    deadline: bool = False,
) -> tuple[str, dict[str, Any]]:
    logger = logging.Logger("synthetic-stream-diagnostics", level=logging.INFO)
    logger.addHandler(caplog.handler)
    monkeypatch.setattr(ingress, "_LOGGER", SafeLogger(logger))
    clock = [10.0]
    monkeypatch.setattr(ingress, "time", SimpleNamespace(monotonic=lambda: clock[0]))
    release = threading.Event()

    class FailedService:
        supports_progress = True

        def answer(self, **kwargs: Any) -> None:
            for stage in stages:
                kwargs["on_progress"](stage)
            if deadline:
                assert release.wait(3)
            error = failure()
            if error is not None:
                raise error

    async def receive() -> dict[str, Any]:
        await asyncio.Event().wait()
        return {"type": "http.disconnect"}

    async def exercise() -> str:
        request = Request(
            {
                "type": "http",
                "method": "POST",
                "path": "/api/public/chat/stream",
                "headers": [],
                "state": {"request_id": "synthetic-123"},
            },
            receive,
        )
        response = await ingress._chat_response(
            request,
            PublicChatRequest(message="synthetic input", locale="en"),
            FailedService(),
            identity=None,
            active_workers=None,
            deadline=11,
            keepalive_seconds=1,
            project_event=lambda _event, payload: payload,
            stream_error=ingress._stream_error,
        )
        assert isinstance(response, StreamingResponse)
        assert response.status_code == 200
        chunks: list[str] = []
        try:
            async for chunk in response.body_iterator:
                assert isinstance(chunk, str)
                chunks.append(chunk)
                if chunk.startswith("event: progress"):
                    clock[0] = 11.0 if deadline else 10.125
        except asyncio.CancelledError:
            assert isinstance(failure(), asyncio.CancelledError)
        finally:
            release.set()
        return "".join(chunks)

    data = asyncio.run(exercise())
    events = [json.loads(record.getMessage()) for record in caplog.records]
    errors = [event for event in events if event["event"] == "chat.stream.error"]
    assert len(errors) == 1
    return data, errors[0]


@pytest.mark.parametrize(
    ("failure", "expected"),
    [
        (lambda: ProviderError(ProviderFailureCode.TIMEOUT), "provider_timeout"),
        (lambda: ProviderError(ProviderFailureCode.UNAVAILABLE), "provider_unavailable"),
        (missing_terminal, "provider_invalid_response"),
        (lambda: ProviderResponseError(ResponseIssue.OUTPUT_LIMIT), "response_output_limit"),
        (lambda: ChatCancelledError("synthetic failure"), "cancelled"),
        (asyncio.CancelledError, "cancelled"),
        (lambda: BundleActivationError("synthetic failure"), "bundle_not_ready"),
        (lambda: RuntimeError("synthetic failure"), "other"),
    ],
)
def test_failure_event_has_safe_kind_last_delivered_stage_and_integer_elapsed(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    failure: Callable[[], BaseException | None],
    expected: str,
) -> None:
    data, event = capture_failure(monkeypatch, caplog, failure)
    assert event["failure_kind"] == expected
    assert event["severity"] == ("INFO" if expected == "cancelled" else "ERROR")
    assert event["last_stage"] == "thinking"
    assert type(event["elapsed_ms"]) is int and event["elapsed_ms"] == 125
    assert event["status"] == 502 and event["error_category"] == "internal"
    assert "upstream_status" not in event
    assert set(event) == {
        "timestamp",
        "severity",
        "event",
        "request_id",
        "route_template",
        "status",
        "error_category",
        "failure_kind",
        "last_stage",
        "elapsed_ms",
    }
    assert "event: token" not in data and "event: complete" not in data
    assert "failure_kind" not in data and "last_stage" not in data
    if expected == "provider_timeout":
        assert '"code":"REQUEST_TIMEOUT"' in data
    elif expected in {"provider_unavailable", "bundle_not_ready", "cancelled"}:
        if not isinstance(failure(), asyncio.CancelledError):
            assert '"code":"SERVICE_NOT_READY"' in data
    else:
        assert '"code":"REQUEST_FAILED"' in data


def test_chat_loop_deadline_is_distinct_from_provider_timeout(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    data, event = capture_failure(
        monkeypatch, caplog, lambda: ChatCancelledError("synthetic failure"), deadline=True
    )
    assert event["failure_kind"] == "chat_deadline_exceeded"
    assert event["last_stage"] == "thinking"
    assert type(event["elapsed_ms"]) is int and event["elapsed_ms"] == 1000
    assert '"code":"REQUEST_TIMEOUT"' in data


@pytest.mark.parametrize("code", list(ProviderFailureCode))
def test_each_provider_failure_code_and_observed_http_status(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture, code: ProviderFailureCode
) -> None:
    _, event = capture_failure(
        monkeypatch, caplog, lambda: ProviderError(code, upstream_status=503)
    )
    assert event["failure_kind"] == f"provider_{code.value}"
    assert type(event["upstream_status"]) is int and event["upstream_status"] == 503
    assert event["status"] == 502


@pytest.mark.parametrize("issue", list(ResponseIssue))
def test_each_closed_response_issue_uses_its_name_without_diagnostic_text(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture, issue: ResponseIssue
) -> None:
    _, event = capture_failure(monkeypatch, caplog, lambda: ProviderResponseError(issue))
    assert event["failure_kind"] == f"response_{issue.name.lower()}"
    assert issue.value not in caplog.text


@pytest.mark.parametrize(
    ("stages", "last"),
    [
        ((), "none"),
        (("searching",), "searching"),
        (("searching", "evidence_ready"), "searching"),
        (("waiting_model",), "waiting_model"),
        (("thinking",), "thinking"),
        (("generating",), "generating"),
        (("validating",), "validating"),
        (("untrusted-stage",), "none"),
    ],
)
def test_only_delivered_diagnostic_stages_are_recorded(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    stages: tuple[str, ...],
    last: str,
) -> None:
    data, event = capture_failure(monkeypatch, caplog, RuntimeError, stages)
    assert event["last_stage"] == last
    assert type(event["elapsed_ms"]) is int and event["elapsed_ms"] >= 0
    assert "untrusted-stage" not in data + caplog.text
    if "evidence_ready" in stages:
        assert '"stage":"evidence_ready"' in data
