"""Explicit interface: mature SSE, public summary privacy and unchanged final boundary."""

from __future__ import annotations

import json
from typing import Any

import pytest

from reponpc.providers import ProviderError, ProviderFailureCode, ProviderMessage
from reponpc.providers.http_transport import ProviderHttpResponse
from reponpc.providers.openai_responses import OpenAIResponsesChatProvider, _result
from reponpc.providers.response_diagnostics import (
    ProviderResponseError,
    ResponseIssue,
    ResponsesFailureKind,
    ResponsesPayloadError,
)
from tests.unit.test_chat_stream import CAP, StreamTransport, sse
from tests.unit.test_public_summary import KEY, PROMPT, URL

ANSWER = '{"segments":[],"insufficient_evidence":true}'
SUMMARY = "Comparing evidence before preparing a supported reply."


def completed(content: str = ANSWER) -> dict:
    return {
        "status": "completed",
        "output": [
            {
                "type": "reasoning",
                "id": "r",
                "encrypted_content": KEY,
                "summary": [{"type": "summary_text", "text": KEY}],
            },
            {
                "type": "message",
                "id": "m",
                "role": "assistant",
                "status": "completed",
                "content": [{"type": "output_text", "text": content}],
            },
        ],
        "usage": {"input_tokens": 20, "output_tokens": 30},
    }


def events(text: str = SUMMARY, payload: dict | None = None) -> list[dict]:
    return [
        {
            "type": "response.output_item.added",
            "output_index": 0,
            "item": {"id": "r", "type": "reasoning"},
        },
        {
            "type": "response.reasoning_summary_text.delta",
            "item_id": "r",
            "output_index": 0,
            "summary_index": 0,
            "delta": KEY[:8],
        },
        {
            "type": "response.reasoning_summary_text.done",
            "item_id": "r",
            "output_index": 0,
            "summary_index": 0,
            "text": text,
        },
        {
            "type": "response.output_item.added",
            "output_index": 1,
            "item": {"id": "m", "type": "message"},
        },
        {"type": "response.output_text.delta", "item_id": "m", "output_index": 1, "delta": ANSWER},
        {"type": "response.completed", "response": payload or completed()},
    ]


def provider(
    frames: list[dict], status: int = 200
) -> tuple[OpenAIResponsesChatProvider, StreamTransport]:
    transport = StreamTransport([line for frame in frames for line in sse(frame)], status)
    return OpenAIResponsesChatProvider(
        URL, "owner-selected", CAP, api_key=KEY, transport=transport
    ), transport


class SequentialStreamTransport(StreamTransport):
    def __init__(self, *streams: list[bytes]) -> None:
        super().__init__([])
        self.streams = iter(streams)
        self.timeouts: list[float] = []

    def stream_lines(self, method: str, url: str, **kwargs: Any) -> int:
        self.lines = next(self.streams)
        self.timeouts.append(kwargs["timeout"])
        return super().stream_lines(method, url, **kwargs)


def generate(
    adapter: OpenAIResponsesChatProvider, summaries: list[str], activity: list[str] | None = None
):
    return adapter.generate_with_public_summary(
        (ProviderMessage("system", PROMPT), ProviderMessage("user", "Question")),
        {},
        100,
        1,
        on_progress=(activity if activity is not None else []).append,
        on_summary=summaries.append,
        cancelled=lambda: False,
    )


def test_summary_is_complete_and_final_is_buffered_in_one_explicit_call() -> None:
    adapter, transport = provider(events())
    summaries: list[str] = []
    activity: list[str] = []
    result = generate(adapter, summaries, activity)
    assert summaries == [SUMMARY] and activity == ["thinking", "generating"]
    assert result.content == ANSWER and KEY not in repr(result)
    assert result.usage is not None and result.usage.input_tokens == 20
    assert len(transport.requests) == 1
    request = transport.requests[0]
    assert request["reasoning"] == {"summary": "auto"} and request["store"] is False
    assert "tools" not in request and "messages" not in request
    assert request["stream"] is True and request["tool_choice"] == "none"
    assert request["text"]["format"]["schema"] == {} and request["max_output_tokens"] == 100


@pytest.mark.parametrize("text", [KEY, URL, PROMPT, "x" * 4096 + KEY])
def test_unsafe_summary_suppressed_without_changing_final_answer(text: str) -> None:
    adapter, _ = provider(events(text))
    summaries: list[str] = []
    assert generate(adapter, summaries).content == ANSWER
    assert summaries == []


@pytest.mark.parametrize(
    "mutation",
    [
        "unknown_item",
        "unregistered_delta",
        "duplicate",
        "missing_terminal",
        "missing_message_id",
        "non_string_message_id",
        "tool",
        "failed",
        "refusal",
        "error",
    ],
)
def test_malformed_and_forbidden_streams_fail_closed(mutation: str) -> None:
    frames = events()
    if mutation == "unknown_item":
        frames[2]["item_id"] = "unknown"
    elif mutation == "unregistered_delta":
        frames[4]["item_id"] = "unknown"
    elif mutation == "duplicate":
        frames.insert(3, frames[2])
    elif mutation == "missing_terminal":
        frames.pop()
    elif mutation == "missing_message_id":
        del frames[3]["item"]["id"]
    elif mutation == "non_string_message_id":
        frames[3]["item"]["id"] = 42
    elif mutation == "tool":
        item = {"id": "t", "type": "function_call", "arguments": KEY}
        frames[0]["item"]["type"] = "function_call"
        frames[0]["item"]["arguments"] = KEY
        frames[-1]["response"]["output"].insert(0, item)
    elif mutation == "failed":
        frames[-1]["type"] = "response.failed"
    elif mutation == "error":
        frames.insert(5, {"type": "error", "message": KEY})
    else:
        frames.insert(5, {"type": "response.refusal.done", "refusal": KEY})
    adapter, transport = provider(frames)
    with pytest.raises(ProviderError) as error:
        generate(adapter, [])
    if mutation == "tool":
        assert isinstance(error.value, ResponsesPayloadError)
        assert error.value.stream_failure_kind is ResponsesFailureKind.TOOL_CALL_BLOCKED
    assert len(transport.requests) == 1


def added(item: dict) -> dict:
    return {"type": "response.output_item.added", "output_index": 2, "item": item}


@pytest.mark.parametrize("item_type", ["vendor_extension", "function_call"])
def test_unknown_items_and_their_events_cannot_contribute_text(item_type: str) -> None:
    item = {
        "id": "x",
        "type": item_type,
        "content": [{"type": "output_text", "text": KEY}],
        "arguments": KEY,
    }
    payload = completed()
    payload["output"].insert(0, item)
    frames = [
        added(item),
        {"type": "response.output_text.delta", "item_id": "x", "output_index": 2, "delta": KEY},
        {
            "type": "response.reasoning_summary_text.done",
            "item_id": "x",
            "output_index": 2,
            "summary_index": 0,
            "text": "This safe-looking summary came from an ignored item.",
        },
        *events(payload=payload),
    ]
    adapter, transport = provider(frames)
    transport.lines.extend(sse("[DONE]"))
    summaries: list[str] = []
    activity: list[str] = []
    if item_type == "vendor_extension":
        assert generate(adapter, summaries, activity).content == ANSWER
        assert summaries == [SUMMARY]
        assert activity == ["thinking", "generating"]
        assert _result(payload, 0).content == ANSWER
    else:
        for run in (lambda: generate(adapter, summaries, activity), lambda: _result(payload, 0)):
            with pytest.raises(ResponsesPayloadError) as error:
                run()
            assert error.value.stream_failure_kind is ResponsesFailureKind.TOOL_CALL_BLOCKED
        assert summaries == [] and activity == []


def test_web_search_stops_stream_read_before_contributing_content() -> None:
    class StopAtTool(list[bytes]):
        def __iter__(self):
            yield from super().__iter__()
            pytest.fail("The parser read past the tool item")

    tool = {"id": "search", "type": "web_search_call", "query": KEY, "text": KEY}
    payload = completed()
    payload["output"].insert(0, tool)
    adapter, transport = provider([added(tool), *events(payload=payload)])
    transport.lines = StopAtTool(transport.lines[:2])
    summaries: list[str] = []
    activity: list[str] = []
    with pytest.raises(ResponsesPayloadError) as error:
        generate(adapter, summaries, activity)
    assert error.value.stream_failure_kind is ResponsesFailureKind.TOOL_CALL_BLOCKED
    assert error.value.code is ProviderFailureCode.INVALID_RESPONSE
    assert summaries == [] and activity == []
    assert len(transport.requests) == 1


@pytest.mark.parametrize("status", ["completed", "incomplete"])
def test_web_search_in_final_output_blocks_completed_assistant_message(status) -> None:
    payload = completed()
    payload["status"] = status
    payload["output"].insert(0, {"id": "search", "type": "web_search_call", "query": KEY})
    adapter, _ = provider([{"type": "response.completed", "response": payload}])
    for run in (lambda: _result(payload, 0), lambda: generate(adapter, [])):
        with pytest.raises(ResponsesPayloadError) as error:
            run()
        assert error.value.stream_failure_kind is ResponsesFailureKind.TOOL_CALL_BLOCKED
        assert error.value.code is ProviderFailureCode.INVALID_RESPONSE


def test_tool_item_only_in_done_event_is_blocked() -> None:
    done = {"type": "response.output_item.done", "item": {"type": "web_search_call"}}
    adapter, _ = provider([done, *events()])
    with pytest.raises(ResponsesPayloadError) as error:
        generate(adapter, [])
    assert error.value.stream_failure_kind is ResponsesFailureKind.TOOL_CALL_BLOCKED


@pytest.mark.parametrize(
    ("item_type", "kind"),
    [
        ("vendor_extension", ResponsesFailureKind.UNKNOWN_ITEM_WITHOUT_MESSAGE),
        ("function_call", ResponsesFailureKind.TOOL_CALL_BLOCKED),
        ("custom_tool_call", ResponsesFailureKind.TOOL_CALL_BLOCKED),
        ("web_search_call", ResponsesFailureKind.TOOL_CALL_BLOCKED),
        ("mcp_list_tools", ResponsesFailureKind.TOOL_CALL_BLOCKED),
        ("mcp_approval_request", ResponsesFailureKind.TOOL_CALL_BLOCKED),
    ],
)
@pytest.mark.parametrize("terminal", [False, True])
def test_only_unknown_output_still_fails_with_a_closed_kind(item_type, kind, terminal) -> None:
    item = {"id": "x", "type": item_type, "text": KEY}
    payload = {**completed(), "output": [item]}
    frames = [added(item)]
    if terminal:
        frames.append({"type": "response.completed", "response": payload})
    adapter, _ = provider(frames)
    for run in (lambda: generate(adapter, []), lambda: _result(payload, 0)):
        with pytest.raises(ResponsesPayloadError) as error:
            run()
        assert error.value.code is ProviderFailureCode.INVALID_RESPONSE
        assert error.value.stream_failure_kind is kind


@pytest.mark.parametrize("marker", [False, True])
def test_empty_stream_is_transient(marker: bool) -> None:
    adapter, transport = provider([])
    if marker:
        transport.lines.extend(sse("[DONE]"))
    with pytest.raises(ResponsesPayloadError) as error:
        generate(adapter, [])
    assert error.value.code is ProviderFailureCode.UNAVAILABLE
    assert error.value.stream_failure_kind is ResponsesFailureKind.EMPTY_STREAM


@pytest.mark.parametrize(
    "mutation", ["no_id", "non_string_id", "role", "status", "empty", "refusal"]
)
def test_final_assistant_message_stays_strict(mutation: str) -> None:
    payload = completed()
    message = payload["output"][1]
    if mutation == "no_id":
        del message["id"]
    elif mutation == "non_string_id":
        message["id"] = 42
    elif mutation == "role":
        message["role"] = "user"
    elif mutation == "status":
        message["status"] = "incomplete"
    elif mutation == "empty":
        message["content"] = []
    else:
        message["content"] = [{"type": "refusal", "refusal": KEY}]
    with pytest.raises(ProviderError) as error:
        _result(payload, 0)
    assert error.value.code is ProviderFailureCode.INVALID_RESPONSE


def test_output_limit_and_cancel_never_retry() -> None:
    adapter, transport = provider(
        events(
            payload={"status": "incomplete", "incomplete_details": {"reason": "max_output_tokens"}}
        )
    )
    with pytest.raises(ProviderResponseError) as error:
        generate(adapter, [])
    assert error.value.issue == ResponseIssue.OUTPUT_LIMIT
    assert len(transport.requests) == 1
    adapter, transport = provider(events())
    with pytest.raises(InterruptedError):
        adapter.generate_with_public_summary(
            (ProviderMessage("user", "Q"),),
            {},
            100,
            1,
            on_progress=lambda _: None,
            on_summary=lambda _: None,
            cancelled=lambda: True,
        )
    assert len(transport.requests) == 1


def test_probe_verifies_summary_option_but_does_not_publish_summaries() -> None:
    class Buffered:
        request_payload: dict[str, Any]

        def request(self, _method: str, url: str, **kwargs: Any):
            assert url.endswith("/responses")
            self.request_payload = json.loads(kwargs["body"])
            return ProviderHttpResponse(200, {}, json.dumps(completed()).encode())

    transport = Buffered()
    adapter = OpenAIResponsesChatProvider(URL, "owner-selected", CAP, transport=transport)
    assert adapter.generate((ProviderMessage("user", "Question"),), {}, 100, 1).content == ANSWER
    assert (
        transport.request_payload["reasoning"] == {"summary": "auto"}
        and transport.request_payload["stream"] is False
    )
    assert transport.request_payload["tool_choice"] == "none"
    assert "tools" not in transport.request_payload
