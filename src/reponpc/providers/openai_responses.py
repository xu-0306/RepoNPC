"""Explicit Responses interface; final answers buffered, public summaries checked."""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from functools import partial
from typing import Any

from reponpc.providers.chat_stream import ProviderActivity
from reponpc.providers.contracts import (
    ProviderError,
    ProviderErrorKind,
    ProviderFailureCode,
    ProviderMessage,
    ProviderResult,
    ResponseSchema,
)
from reponpc.providers.http_transport import (
    ProviderHttpResponse,
    failure_for_status,
    failure_kind_for_status,
    raise_publish_http_error,
)
from reponpc.providers.openai_compatible import (
    OpenAICompatibleChatProvider,
    _failure_for_response,
    _json_bytes,
    _json_object,
    _usage,
    _validate_request,
)
from reponpc.providers.private_values import normalize_private_text, normalized_private_values
from reponpc.providers.public_summary import PublicSummaryFilter
from reponpc.providers.response_diagnostics import (
    ProviderResponseError,
    ResponseIssue,
    ResponsesFailureKind,
    ResponsesPayloadError,
)


def _reject_tool_item(item: object) -> None:
    item_type = item.get("type") if isinstance(item, dict) else None
    if isinstance(item_type, str) and (
        item_type.endswith("_call") or item_type in {"mcp_list_tools", "mcp_approval_request"}
    ):
        raise ResponsesPayloadError(ResponsesFailureKind.TOOL_CALL_BLOCKED)


def _result(
    payload: dict[str, Any],
    duration_ms: float,
    saw_unknown_item: bool = False,
) -> ProviderResult:
    output = payload.get("output")
    if isinstance(output, list):
        for item in output:
            _reject_tool_item(item)
    details = payload.get("incomplete_details")
    if (
        payload.get("status") == "incomplete"
        and isinstance(details, dict)
        and details.get("reason") == "max_output_tokens"
    ):
        raise ProviderResponseError(ResponseIssue.OUTPUT_LIMIT)
    status = payload.get("status")
    if status != "completed":
        kind = (
            ProviderErrorKind.UNAVAILABLE
            if status in ("failed", "cancelled", "incomplete")
            else ProviderErrorKind.UNREADABLE
        )
        raise ProviderError(ProviderFailureCode.INVALID_RESPONSE, kind=kind)
    if not isinstance(output, list):
        raise ProviderError(ProviderFailureCode.INVALID_RESPONSE)
    text = ""
    has_message = False
    for item in output:
        if not isinstance(item, dict) or not isinstance(item.get("type"), str):
            raise ProviderError(ProviderFailureCode.INVALID_RESPONSE)
        if item.get("type") == "reasoning":
            continue  # Never consume encrypted/private traces as answers.
        if item["type"] != "message":
            saw_unknown_item = True
            continue
        if (
            not isinstance(item.get("id"), str)
            or item.get("role") != "assistant"
            or item.get("status") != "completed"
        ):
            raise ProviderError(ProviderFailureCode.INVALID_RESPONSE)
        has_message = True
        parts = item.get("content")
        if not isinstance(parts, list):
            raise ProviderError(ProviderFailureCode.INVALID_RESPONSE)
        for part in parts:
            if isinstance(part, dict) and part.get("type") == "refusal":
                raise ProviderError(
                    ProviderFailureCode.INVALID_RESPONSE, kind=ProviderErrorKind.REFUSAL
                )
            if (
                not isinstance(part, dict)
                or part.get("type") != "output_text"
                or not isinstance(part.get("text"), str)
            ):
                raise ProviderError(ProviderFailureCode.INVALID_RESPONSE)
            text += part["text"]
    if not text:
        if not has_message and saw_unknown_item:
            raise ResponsesPayloadError(ResponsesFailureKind.UNKNOWN_ITEM_WITHOUT_MESSAGE)
        raise ProviderError(ProviderFailureCode.INVALID_RESPONSE)
    usage = payload.get("usage")
    try:
        parsed_usage = (
            _usage(
                {
                    "prompt_tokens": usage["input_tokens"],
                    "completion_tokens": usage["output_tokens"],
                }
            )
            if usage is not None
            else None
        )
    except KeyError, TypeError, ValueError:
        raise ProviderError(ProviderFailureCode.INVALID_RESPONSE) from None
    return ProviderResult(text, "stop", parsed_usage, None, duration_ms)


class ResponsesStreamParser:
    """Only provider-defined complete summaries from known reasoning items."""

    def __init__(
        self,
        on_activity: Callable[[ProviderActivity], None],
        on_summary: Callable[[str], None],
        project_summary: Callable[[object], str | None],
    ) -> None:
        self._on_activity = on_activity
        self._on_summary = on_summary
        self._project_summary = project_summary
        self._data: list[str] = []
        self._items: dict[tuple[object, object], str] = {}
        self._ignored_items: set[tuple[object, object]] = set()
        self._saw_unknown_item = False
        self._summaries: set[tuple[object, object, object]] = set()
        self._saw_output_item = False
        self._done = False
        self.payload: dict[str, Any] | None = None

    def line(self, line: bytes) -> None:
        try:
            value = line.decode("utf-8").rstrip("\r\n")
            if value.startswith("data:"):
                self._data.append(value[5:].lstrip(" "))
            elif not value:
                self._flush()
        except UnicodeError, ValueError, KeyError, TypeError:
            raise ProviderError(ProviderFailureCode.INVALID_RESPONSE) from None

    def _flush(self) -> None:
        if not self._data:
            return
        data = "\n".join(self._data)
        self._data.clear()
        if self._done:
            raise ValueError
        if data.strip() == "[DONE]":
            self._done = True
            return
        chunk = json.loads(data)
        if not isinstance(chunk, dict) or self.payload is not None:
            raise ValueError
        kind = chunk.get("type")
        key = (chunk.get("item_id"), chunk.get("output_index"))
        if kind == "response.output_item.added":
            item = chunk["item"]
            _reject_tool_item(item)
            self._saw_output_item = True
            if not isinstance(item, dict):
                raise ValueError
            item_type = item.get("type")
            if not isinstance(item_type, str):
                raise ValueError
            item_id = item.get("id")
            if item_type not in {"reasoning", "message"}:
                self._saw_unknown_item = True
                if isinstance(item_id, str):
                    self._ignored_items.add((item_id, chunk.get("output_index")))
                return
            if not isinstance(item_id, str):
                raise ValueError
            self._items[(item_id, chunk.get("output_index"))] = item_type
            if item_type == "reasoning":
                self._on_activity("thinking")
        elif kind == "response.output_item.done":
            _reject_tool_item(chunk.get("item"))
            self._saw_output_item = True
        elif kind == "response.reasoning_summary_text.done":
            if key in self._ignored_items:
                return
            index = chunk.get("summary_index")
            if self._items.get(key) != "reasoning" or type(index) is not int or index < 0:
                raise ValueError
            identity = (*key, index)
            if identity in self._summaries:
                raise ValueError
            self._summaries.add(identity)
            text = self._project_summary(chunk.get("text"))
            if text is not None:
                self._on_summary(text)
        elif kind == "response.output_text.delta":
            if key in self._ignored_items:
                return
            if self._items.get(key) != "message" or not isinstance(chunk.get("delta"), str):
                raise ValueError
            if chunk["delta"]:
                self._on_activity("generating")
        elif kind in {"response.completed", "response.incomplete"}:
            if not isinstance(chunk.get("response"), dict):
                raise ValueError
            self.payload = chunk["response"]
        elif kind in {
            "error",
            "response.failed",
            "response.refusal.delta",
            "response.refusal.done",
        }:
            raise ValueError
        # Unknown extensions, partial summaries and raw thinking are discarded.

    def finish(self, duration_ms: float) -> ProviderResult:
        try:
            self._flush()
            if self.payload is None:
                if not self._saw_output_item:
                    raise ResponsesPayloadError(ResponsesFailureKind.EMPTY_STREAM)
                if self._saw_unknown_item and "message" not in self._items.values():
                    raise ResponsesPayloadError(ResponsesFailureKind.UNKNOWN_ITEM_WITHOUT_MESSAGE)
                raise ValueError
            return _result(self.payload, duration_ms, self._saw_unknown_item)
        except ValueError, KeyError, TypeError:
            raise ProviderError(ProviderFailureCode.INVALID_RESPONSE) from None


class OpenAIResponsesChatProvider(OpenAICompatibleChatProvider):
    """Share origin/health/auth primitives; never switch or retry protocols."""

    def generate(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: ResponseSchema,
        max_output_tokens: int,
        timeout: float,
        *,
        on_progress: Callable[[ProviderActivity], None] | None = None,
        cancelled: Callable[[], bool] = lambda: False,
        on_summary: Callable[[str], None] | None = None,
        owner_diagnostics: bool = False,
    ) -> ProviderResult:
        _validate_request(self.capabilities_config, messages, max_output_tokens, timeout)
        request: dict[str, Any] = {
            "model": self.model,
            "input": [{"role": message.role, "content": message.content} for message in messages],
            "max_output_tokens": max_output_tokens,
            "store": False,
            "tool_choice": "none",
            "reasoning": {"summary": "auto"},
            "stream": on_progress is not None,
        }
        if self.capabilities_config.structured_output:
            request["text"] = {
                "format": {
                    "type": "json_schema",
                    "name": "reponpc_answer",
                    "strict": True,
                    "schema": response_schema,
                }
            }
        started = time.monotonic()
        publish_error = partial(
            raise_publish_http_error, private_values=(self.base_url, self.api_key)
        )
        if on_progress is not None:
            if owner_diagnostics:
                private = normalized_private_values((self.base_url, self.api_key))

                def project_summary(text: object) -> str | None:
                    if not isinstance(text, str) or not text.strip():
                        return None
                    normalized = normalize_private_text("".join(c for c in text if c.isprintable()))
                    return None if any(value in normalized for value in private) else text
            else:
                project_summary = PublicSummaryFilter(
                    (item.content for item in messages), (self.base_url, self.api_key)
                ).project
            parser = ResponsesStreamParser(
                on_progress, on_summary or (lambda _: None), project_summary
            )
            stream_lines = getattr(self.transport, "stream_lines", None)
            if not callable(stream_lines):
                raise ProviderError(ProviderFailureCode.UNAVAILABLE)
            status = stream_lines(
                "POST",
                self._origin.endpoint("responses"),
                headers=self._headers(
                    {"Content-Type": "application/json", "Accept": "text/event-stream"}
                ),
                body=_json_bytes(request),
                timeout=timeout,
                cancelled=cancelled,
                on_line=parser.line,
                **({"on_error_response": publish_error} if owner_diagnostics else {}),
            )
            if status != 200:
                if owner_diagnostics:
                    publish_error(ProviderHttpResponse(status, {}, b""))
                raise ProviderError(
                    failure_for_status(status), kind=failure_kind_for_status(status)
                )
            result = parser.finish((time.monotonic() - started) * 1000)
        else:
            response = self.transport.request(
                "POST",
                self._origin.endpoint("responses"),
                headers=self._headers({"Content-Type": "application/json"}),
                body=_json_bytes(request),
                timeout=timeout,
            )
            if response.status != 200:
                if owner_diagnostics:
                    publish_error(response)
                raise ProviderError(
                    _failure_for_response(response.status, response.body),
                    kind=failure_kind_for_status(response.status),
                )
            try:
                result = _result(_json_object(response.body), (time.monotonic() - started) * 1000)
            except ValueError, TypeError, KeyError:
                raise ProviderError(ProviderFailureCode.INVALID_RESPONSE) from None
        if not self.capabilities_config.usage_reporting:
            result = ProviderResult(
                result.content, result.finish_reason, None, None, result.duration_ms
            )
        return result

    def generate_with_public_summary(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: ResponseSchema,
        max_output_tokens: int,
        timeout: float,
        *,
        on_progress: Callable[[ProviderActivity], None],
        cancelled: Callable[[], bool],
        on_summary: Callable[[str], None],
        owner_diagnostics: bool = False,
    ) -> ProviderResult:
        return self.generate(
            messages,
            response_schema,
            max_output_tokens,
            timeout,
            on_progress=on_progress,
            cancelled=cancelled,
            on_summary=on_summary,
            owner_diagnostics=owner_diagnostics,
        )
