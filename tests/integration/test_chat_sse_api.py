"""Public chat buffers validation before emitting the stable SSE sequence."""

from __future__ import annotations

import asyncio
import json
import logging
import threading
import time
from dataclasses import dataclass, replace
from typing import get_args

import pytest
from fastapi.testclient import TestClient

from reponpc.api.public import SetupState
from reponpc.chat.answers import Citation, NoMatchReason, no_match_answer, no_match_kind
from reponpc.chat.limits import ChatLimitError
from reponpc.chat.service import ChatDelivery, GroundedChatService, delivery_events
from reponpc.main import create_app
from reponpc.providers import ProviderUsage


def test_no_match_complete_event_carries_bounded_profile_choices() -> None:
    delivery = ChatDelivery(
        "fixture-index",
        "en",
        0,
        "I couldn't find anything about that in this portfolio.",
        (),
        "stop",
        None,
        True,
        ("What does this project do?",),
        ("Contact", "https://example.com/contact"),
    )

    events = delivery_events(delivery, "request-id")

    assert [name for name, _payload in events] == ["metadata", "token", "complete"]
    assert events[-1][1]["suggested_questions"] == ["What does this project do?"]
    assert events[-1][1]["contact_link"] == {
        "label": "Contact",
        "url": "https://example.com/contact",
    }


@dataclass
class FixtureChatService:
    delivery: ChatDelivery | None = None
    error: Exception | None = None
    calls: int = 0

    def answer(self, **_kwargs: object) -> ChatDelivery:
        self.calls += 1
        if self.error is not None:
            raise self.error
        assert self.delivery is not None
        return self.delivery


def ready_state() -> SetupState:
    return SetupState(
        index_ready=True,
        index_version="fixture-index",
        model_ready=True,
        model_provider="ollama",
        model_last_checked_at="2026-08-12T00:00:00Z",
    )


def test_success_stream_has_exact_order_headers_and_server_owned_citation() -> None:
    citation = Citation(
        "S1",
        "E_" + "a" * 24,
        "REPOSITORY_FACT",
        "owner/repo",
        "b" * 40,
        "src/app.py",
        10,
        12,
        "Fixture",
        "excerpt",
        "https://github.com/owner/repo/blob/" + "b" * 40 + "/src/app.py#L10-L12",
    )
    service = FixtureChatService(
        ChatDelivery(
            "fixture-index",
            "en",
            1,
            "Supported answer. [S1]",
            (citation,),
            "stop",
            ProviderUsage(4, 2),
            False,
        )
    )
    application = create_app(
        setup_state=ready_state(),
        chat_service=service,  # type: ignore[arg-type]
    )

    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream", json={"message": "Question", "locale": "en"}
        )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    assert response.headers["x-accel-buffering"] == "no"
    events = [
        line.removeprefix("event: ")
        for line in response.text.splitlines()
        if line.startswith("event: ")
    ]
    assert events == ["metadata", "token", "citations", "complete"]
    assert "github.com/owner/repo/blob/" in response.text
    assert service.calls == 1
    assert "no_match_kind" not in response.text


def test_worker_limit_failure_is_one_safe_terminal_sse_event() -> None:
    service = FixtureChatService(error=ChatLimitError("DAILY_BUDGET_EXHAUSTED", 3600))
    application = create_app(
        setup_state=ready_state(),
        chat_service=service,  # type: ignore[arg-type]
    )

    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream", json={"message": "Question", "locale": "zh-TW"}
        )

    assert response.status_code == 200
    payload = json.loads(response.text.split("event: error\ndata: ", 1)[1].split("\n", 1)[0])
    assert payload["error"]["code"] == "DAILY_BUDGET_EXHAUSTED"
    assert payload["error"]["retry_after_seconds"] == 3600
    assert response.text.count("event: error") == 1 and "event: complete" not in response.text


@pytest.mark.parametrize(
    ("locale", "message"),
    [
        ("zh-TW", "你今天的提問次數已達上限。請明天再試。"),
        ("en", "You have reached today's question limit. Please try again tomorrow."),
    ],
)
def test_visitor_daily_limit_is_a_localized_terminal_sse_event(locale: str, message: str) -> None:
    service = FixtureChatService(error=ChatLimitError("VISITOR_DAILY_LIMIT", 7200))
    application = create_app(
        setup_state=ready_state(),
        chat_service=service,  # type: ignore[arg-type]
    )

    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream", json={"message": "Question", "locale": locale}
        )

    assert response.status_code == 200
    payload = json.loads(response.text.split("event: error\ndata: ", 1)[1].split("\n", 1)[0])
    assert payload["error"]["code"] == "VISITOR_DAILY_LIMIT"
    assert payload["error"]["message"] == message
    assert payload["error"]["retry_after_seconds"] == 7200
    assert response.text.count("event: error") == 1 and "event: complete" not in response.text


def test_unready_rejection_occurs_before_chat_service_call() -> None:
    service = FixtureChatService()
    application = create_app(
        setup_state=SetupState(index_ready=False, model_ready=False),
        chat_service=service,  # type: ignore[arg-type]
    )

    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream", json={"message": "Question", "locale": "en"}
        )

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_NOT_READY"
    assert service.calls == 0


def test_invalid_chat_body_uses_common_validation_error_before_service_call() -> None:
    service = FixtureChatService()
    application = create_app(
        setup_state=ready_state(),
        chat_service=service,  # type: ignore[arg-type]
    )

    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream",
            json={
                "message": "Question",
                "locale": "en",
                "history": [{"role": "assistant", "content": "invalid first role"}],
            },
        )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert response.json()["error"]["details"]["fields"]
    assert service.calls == 0


def test_invalid_chat_body_localizes_safely_without_reflecting_input(tmp_path) -> None:
    from tests.integration.test_mvp_api import _active_public_directory

    directory, _profiles = _active_public_directory(tmp_path)
    service = FixtureChatService()
    application = create_app(
        setup_state=replace(ready_state(), public_directory=directory),
        chat_service=service,  # type: ignore[arg-type]
    )
    canary = "VALIDATION_SECRET_CANARY_8d129f"

    with TestClient(application) as client:
        zh_response = client.post(
            "/api/public/chat/stream",
            json={
                "message": canary,
                "locale": "zh-TW",
                "history": [{"role": "assistant", "content": canary}],
            },
        )
        en_response = client.post(
            "/api/public/chat/stream",
            json={
                "message": canary,
                "locale": "en",
                "history": [{"role": "assistant", "content": canary}],
            },
        )

    assert zh_response.status_code == en_response.status_code == 400
    assert zh_response.json()["error"]["message"] != en_response.json()["error"]["message"]
    assert canary not in zh_response.text
    assert canary not in en_response.text
    assert service.calls == 0


def test_configured_message_and_history_limits_reject_before_service_cost() -> None:
    service = FixtureChatService()
    application = create_app(
        setup_state=ready_state(),
        chat_service=service,  # type: ignore[arg-type]
        max_message_characters=8,
        max_history_messages=1,
        max_history_characters=6,
    )

    with TestClient(application) as client:
        message_response = client.post(
            "/api/public/chat/stream",
            json={"message": "123456789", "locale": "en"},
        )
        history_response = client.post(
            "/api/public/chat/stream",
            json={
                "message": "Question",
                "locale": "en",
                "history": [{"role": "user", "content": "1234567"}],
            },
        )

    assert message_response.status_code == history_response.status_code == 413
    assert message_response.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"
    assert history_response.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"
    assert history_response.json()["error"]["details"] == {
        "max_message_characters": 8,
        "max_history_messages": 1,
        "max_history_characters": 6,
    }
    assert service.calls == 0


def test_abstention_stream_has_no_citations_and_completes() -> None:
    service = FixtureChatService(
        ChatDelivery(
            "fixture-index",
            "zh-TW",
            0,
            "目前可用的作品集證據不足以確認這個問題。",
            (),
            "stop",
            None,
            True,
        )
    )
    application = create_app(setup_state=ready_state(), chat_service=service)  # type: ignore[arg-type]

    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream", json={"message": "問題", "locale": "zh-TW"}
        )

    events = [
        line.removeprefix("event: ")
        for line in response.text.splitlines()
        if line.startswith("event: ")
    ]
    assert events == ["metadata", "token", "complete"]
    assert '"insufficient_evidence":true' in response.text


def test_midstream_internal_failure_emits_one_common_terminal_error(
    monkeypatch: object, caplog: object
) -> None:
    service = FixtureChatService(
        ChatDelivery("fixture-index", "en", 0, "Safe validated text.", (), "stop", None, False)
    )
    application = create_app(setup_state=ready_state(), chat_service=service)  # type: ignore[arg-type]

    def failing_events(*_args: object) -> object:
        yield (
            "metadata",
            {
                "request_id": "ignored-by-probe",
                "index_version": "fixture-index",
                "locale": "en",
                "evidence_count": 0,
            },
        )
        raise RuntimeError("MIDSTREAM_SECRET_CANARY_782dc2")

    monkeypatch.setattr("reponpc.api.public.delivery_events", failing_events)  # type: ignore[attr-defined]
    caplog.set_level(logging.ERROR, logger="reponpc.api.public")  # type: ignore[attr-defined]
    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream",
            headers={"X-Request-ID": "phase3-midstream-probe"},
            json={"message": "Question", "locale": "en"},
        )

    events = [
        line.removeprefix("event: ")
        for line in response.text.splitlines()
        if line.startswith("event: ")
    ]
    assert events == ["metadata", "error"]
    error_data = json.loads(response.text.split("event: error\ndata: ", 1)[1].split("\n", 1)[0])
    assert error_data["error"]["code"] == "REQUEST_FAILED"
    correlation_id = response.headers["x-request-id"]
    assert error_data["error"]["request_id"] == correlation_id
    assert "MIDSTREAM_SECRET_CANARY_782dc2" not in response.text
    assert "complete" not in events
    assert correlation_id in caplog.text  # type: ignore[attr-defined]
    assert "MIDSTREAM_SECRET_CANARY_782dc2" not in caplog.text  # type: ignore[attr-defined]


def test_first_event_is_constructed_within_250ms_after_validated_delivery(
    monkeypatch: object,
) -> None:
    service = FixtureChatService(
        ChatDelivery("fixture-index", "en", 0, "Safe validated text.", (), "stop", None, False)
    )
    observed_delay: list[float] = []
    delivery_ready_at = time.perf_counter()

    def timed_events(delivery: ChatDelivery, correlation_id: str) -> object:
        observed_delay.append(time.perf_counter() - delivery_ready_at)
        yield (
            "metadata",
            {
                "request_id": correlation_id,
                "index_version": delivery.index_version,
                "locale": delivery.locale,
                "evidence_count": delivery.evidence_count,
            },
        )
        yield (
            "complete",
            {
                "finish_reason": "stop",
                "usage": None,
                "insufficient_evidence": False,
            },
        )

    monkeypatch.setattr("reponpc.api.public.delivery_events", timed_events)  # type: ignore[attr-defined]
    application = create_app(setup_state=ready_state(), chat_service=service)  # type: ignore[arg-type]
    with TestClient(application) as client:
        delivery_ready_at = time.perf_counter()
        response = client.post(
            "/api/public/chat/stream", json={"message": "Question", "locale": "en"}
        )

    assert response.status_code == 200
    assert observed_delay and observed_delay[0] < 0.250


def test_public_boundary_enforces_overall_timeout_for_noncooperative_service() -> None:
    class SlowService(FixtureChatService):
        timeout_seconds = 0.01

        def answer(self, **kwargs: object) -> ChatDelivery:
            time.sleep(0.05)
            return super().answer(**kwargs)

    service = SlowService(
        ChatDelivery("fixture-index", "en", 0, "Too late.", (), "stop", None, False)
    )
    application = create_app(setup_state=ready_state(), chat_service=service)  # type: ignore[arg-type]

    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream", json={"message": "Question", "locale": "en"}
        )

    assert response.status_code == 200
    assert '"code":"REQUEST_TIMEOUT"' in response.text
    assert response.text.count("event: error") == 1 and "event: complete" not in response.text


def test_client_disconnect_cancels_worker_without_answer_events() -> None:
    started = threading.Event()
    release = threading.Event()
    cancellations: list[threading.Event] = []

    class BlockingService(FixtureChatService):
        timeout_seconds = 2.0

        def answer(self, **kwargs: object) -> ChatDelivery:
            cancellations.append(kwargs["cancel_requested"])  # type: ignore[arg-type]
            started.set()
            release.wait(1.0)
            return ChatDelivery("fixture-index", "en", 0, "Late answer.", (), "stop", None, False)

    service = BlockingService()
    application = create_app(setup_state=ready_state(), chat_service=service)  # type: ignore[arg-type]
    sent: list[dict[str, object]] = []
    receives = iter(
        [
            {
                "type": "http.request",
                "body": json.dumps({"message": "Question", "locale": "en"}).encode(),
                "more_body": False,
            },
            {"type": "http.disconnect"},
        ]
    )

    async def receive() -> dict[str, object]:
        try:
            return next(receives)
        except StopIteration:
            await asyncio.sleep(0.01)
            return {"type": "http.disconnect"}

    async def send(message: dict[str, object]) -> None:
        sent.append(message)

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/api/public/chat/stream",
        "raw_path": b"/api/public/chat/stream",
        "query_string": b"",
        "root_path": "",
        "headers": [(b"content-type", b"application/json"), (b"host", b"test")],
        "client": ("203.0.113.9", 1234),
        "server": ("test", 80),
        "state": {},
    }

    async def exercise() -> None:
        task = asyncio.create_task(application(scope, receive, send))  # type: ignore[arg-type]
        assert await asyncio.to_thread(started.wait, 0.5)
        await asyncio.wait_for(task, timeout=0.5)
        release.set()
        await asyncio.sleep(0.05)

    asyncio.run(exercise())
    assert cancellations and cancellations[0].is_set()
    assert not any(b"event: token" in frame.get("body", b"") for frame in sent)


def test_local_chat_asgi_heartbeat_identity_and_usage_before_validated_answer() -> None:
    from tests.security.test_visitor_gateway_review import _HeldVisitorAnswer, _raw_asgi_request

    service = _HeldVisitorAnswer()
    application = create_app(setup_state=ready_state(), chat_service=service)  # type: ignore[arg-type]
    application.state.sse_keepalive_seconds = 0.01

    async def exercise() -> None:
        observed = asyncio.Event()
        captured: list[dict] = []

        def inspect(frame: dict) -> None:
            captured.append(frame)
            if frame.get("body", b"").startswith(b": keepalive"):
                observed.set()

        task = asyncio.create_task(
            _raw_asgi_request(
                application,
                raw_path=b"/api/public/chat/stream",
                method="POST",
                peer="203.0.113.9",
                headers=[(b"content-type", b"application/json")],
                body=b'{"message":"Question","locale":"en"}',
                on_send=inspect,
            )
        )
        try:
            await asyncio.wait_for(observed.wait(), 1)
            assert captured[0]["status"] == 200 and not service.finished.is_set()
            assert not any(b"event: token" in frame.get("body", b"") for frame in captured)
        finally:
            service.release.set()
        frames = await asyncio.wait_for(task, 1)
        payload = b"".join(frame.get("body", b"") for frame in frames)
        assert payload.count(b"event: complete") == 1 and b'"input_tokens":41' in payload
        assert service.calls[0]["client_ip"] == "203.0.113.9"
        assert service.calls[0]["allow_retry"] is True

    asyncio.run(exercise())


def test_no_content_public_stream_adds_only_coarse_kind_to_pre_reason_wire_contract():
    # Pre-ADR-064 golden payload plus ADR-066 kind; request ID/time remain dynamic.
    delivery = ChatDelivery(
        "fixture-index",
        "en",
        1,
        "I couldn't find anything about that in this portfolio. Try one of these questions.",
        (),
        "stop",
        ProviderUsage(4, 2),
        True,
        ("What does this project do?",),
        ("Contact", "https://example.com/contact"),
        no_match_reason="MODEL_INSUFFICIENT_EVIDENCE",
    )
    assert delivery_events(delivery, "fixed") == delivery_events(
        replace(delivery, no_match_reason=None), "fixed"
    )
    service = FixtureChatService(delivery)
    application = create_app(setup_state=ready_state(), chat_service=service)
    with TestClient(application) as client:
        response = client.post(
            "/api/public/chat/stream", json={"message": "Question", "locale": "en"}
        )
    assert response.status_code == 200
    data = [
        json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")
    ]
    request_id = data[0]["request_id"]
    elapsed = data[-1]["elapsed_ms"]
    assert isinstance(elapsed, int) and elapsed >= 0
    expected = (
        ': connected\n\nevent: metadata\ndata: {"request_id":"'
        + request_id
        + '","index_version":"fixture-index","locale":"en","evidence_count":1}\n\n'
        'event: token\ndata: {"delta":"I couldn\'t find anything about that in this portfolio. '
        'Try one of these questions."}\n\n'
        'event: complete\ndata: {"finish_reason":"stop",'
        '"usage":{"input_tokens":4,"output_tokens":2},'
        '"insufficient_evidence":true,"answer_language":"en","no_match_kind":"no_content",'
        '"suggested_questions":["What does this project do?"],'
        '"contact_link":{"label":"Contact","url":"https://example.com/contact"},'
        '"elapsed_ms":' + str(elapsed) + "}\n\n"
    )
    assert response.content == expected.encode("utf-8")
    assert b"no_match_reason" not in response.content
    assert all(reason.encode() not in response.content for reason in get_args(NoMatchReason))


@pytest.mark.parametrize("reason", get_args(NoMatchReason))
@pytest.mark.parametrize("locale", ["zh-TW", "en"])
def test_no_match_complete_exposes_only_coarse_kind_locally_and_through_gateway(
    tmp_path, reason, locale
):
    from tests.security.test_visitor_gateway_review import _gateway

    answer = no_match_answer(locale, ("Next?",), reason=reason)
    kind = no_match_kind(reason)
    delivery = ChatDelivery(
        "fixture-index",
        locale,
        1,
        answer.answer_markdown,
        (),
        "stop",
        ProviderUsage(4, 2),
        True,
        answer.suggested_questions,
        None if kind == "temporary" else ("Contact", "https://example.com/contact"),
        no_match_reason=reason,
    )
    for gateway in (False, True):
        service = FixtureChatService(delivery)
        application = (
            _gateway(tmp_path, service=service)[0]
            if gateway
            else create_app(setup_state=ready_state(), chat_service=service)
        )
        with TestClient(application, base_url="https://fixture.ts.net") as client:
            response = client.post(
                "/api/public/chat/stream", json={"message": "Question", "locale": locale}
            )
        assert response.status_code == 200
        data = [
            json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")
        ]
        complete = data[-1]
        assert complete["no_match_kind"] == kind
        assert complete["insufficient_evidence"] is True
        assert complete["answer_language"] == locale
        assert complete["suggested_questions"] == ([] if kind == "temporary" else ["Next?"])
        assert set(complete) == {
            "finish_reason",
            "usage",
            "insufficient_evidence",
            "answer_language",
            "no_match_kind",
            "suggested_questions",
            "elapsed_ms",
        } | ({"contact_link"} if kind == "no_content" else set())
        assert complete["usage"] == (None if gateway else {"input_tokens": 4, "output_tokens": 2})
        assert "event: citations" not in response.text
        assert b"no_match_reason" not in response.content
        assert all(code.encode() not in response.content for code in get_args(NoMatchReason))
        assert service.calls == 1


@pytest.mark.parametrize("second_empty", [False, True])
def test_visitor_responses_retry_delivers_once_and_charges_one_question(tmp_path, second_empty):
    from reponpc.providers.openai_responses import OpenAIResponsesChatProvider
    from reponpc.providers.runtime import ProviderRuntime
    from tests.integration.test_chat_grounding_security import Bundles, Embedding
    from tests.integration.test_chat_visitor_limits import make
    from tests.security.test_visitor_gateway_review import _gateway
    from tests.unit.test_chat_stream import CAP, sse
    from tests.unit.test_openai_responses import SequentialStreamTransport, completed

    answer = "The repository documents a retrieval feature."
    payload = completed(
        json.dumps(
            {
                "segments": [{"kind": "project", "text": answer, "source_ids": ["S1"]}],
                "insufficient_evidence": False,
                "answer_language": "en",
            }
        )
    )
    transport = SequentialStreamTransport(
        sse("[DONE]"),
        [] if second_empty else sse({"type": "response.completed", "response": payload}),
    )
    database, limits, usage = make(
        tmp_path, visitor_limit=1, input_cost_per_million=2.0, output_cost_per_million=4.0
    )
    service = GroundedChatService(
        bundles=Bundles(),
        providers=ProviderRuntime(
            chat=OpenAIResponsesChatProvider(
                "https://example.invalid/v1", "fixture", CAP, transport=transport
            ),
            embedding=Embedding(),
            retry_base_seconds=0,
        ),
        limits=limits,
        max_output_tokens=100,
        timeout_seconds=5,
    )
    application, _ = _gateway(tmp_path, service=service, identity_source="cloudflare")
    with TestClient(
        application, base_url="https://fixture.ts.net", client=("127.0.0.1", 55555)
    ) as client:
        response = client.post(
            "/api/public/chat/stream",
            headers={"CF-Connecting-IP": "203.0.113.17"},
            json={"message": "What is implemented?", "locale": "en"},
        )

    assert response.status_code == 200
    assert len(transport.requests) == 2
    assert "empty_stream" not in response.text
    with database.connection() as connection:
        assert [
            row[0] for row in connection.execute("SELECT accepted_count FROM visitor_daily_usage")
        ] == [1]
    (day,) = usage.recent_days()
    assert day.accepted_count == 1
    if second_empty:
        assert response.text.count("event: error\n") == 1
        assert '"code":"REQUEST_FAILED"' in response.text
        assert "event: token\n" not in response.text and "event: complete\n" not in response.text
        assert day.usage_reported_count == 0 and day.estimated_cost_micros is None
    else:
        assert response.text.count("event: complete\n") == 1
        assert response.text.count("event: token\n") == 1 and response.text.count(answer) == 1
        assert "event: error\n" not in response.text
        assert (day.usage_reported_count, day.input_token_count, day.output_token_count) == (
            1,
            20,
            30,
        )
        assert day.estimated_cost_micros == 20 * 2 + 30 * 4


def test_visitor_responses_tool_block_delivers_one_error_and_charges_one_question(tmp_path):
    from reponpc.providers.openai_responses import OpenAIResponsesChatProvider
    from reponpc.providers.runtime import ProviderRuntime
    from tests.integration.test_chat_grounding_security import Bundles, Embedding
    from tests.integration.test_chat_visitor_limits import make
    from tests.security.test_visitor_gateway_review import _gateway
    from tests.unit.test_chat_stream import CAP, StreamTransport, sse
    from tests.unit.test_openai_responses import added, completed

    answer = "The repository documents a retrieval feature."
    payload = completed(
        json.dumps(
            {
                "segments": [{"kind": "project", "text": answer, "source_ids": ["S1"]}],
                "insufficient_evidence": False,
                "answer_language": "en",
            }
        )
    )
    tool = {"type": "web_search_call", "id": "web", "query": "SYNTHETIC_TOOL_QUERY"}
    payload["output"].append(tool)
    message = payload["output"][1]
    transport = StreamTransport(
        sse({"type": "response.output_item.added", "output_index": 1, "item": message})
        + sse(
            {
                "type": "response.output_text.delta",
                "item_id": message["id"],
                "output_index": 1,
                "delta": answer,
            }
        )
        + sse(added(tool))
        + sse({"type": "response.completed", "response": payload})
    )
    database, limits, _ = make(tmp_path, visitor_limit=1)
    service = GroundedChatService(
        bundles=Bundles(),
        providers=ProviderRuntime(
            chat=OpenAIResponsesChatProvider(
                "https://example.invalid/v1", "fixture", CAP, transport=transport
            ),
            embedding=Embedding(),
        ),
        limits=limits,
        max_output_tokens=100,
        timeout_seconds=5,
    )
    application, _ = _gateway(tmp_path, service=service, identity_source="cloudflare")
    with TestClient(
        application, base_url="https://fixture.ts.net", client=("127.0.0.1", 55555)
    ) as client:
        response = client.post(
            "/api/public/chat/stream",
            headers={"CF-Connecting-IP": "203.0.113.17"},
            json={"message": "What is implemented?", "locale": "en"},
        )

    assert response.status_code == 200
    assert response.text.count("event: error\n") == 1
    assert '"code":"REQUEST_FAILED"' in response.text
    assert "event: token\n" not in response.text and "event: complete\n" not in response.text
    assert answer not in response.text and tool["query"] not in response.text
    assert "tool_call_blocked" not in response.text
    assert len(transport.requests) == 1
    with database.connection() as connection:
        assert [
            row[0] for row in connection.execute("SELECT accepted_count FROM visitor_daily_usage")
        ] == [1]
