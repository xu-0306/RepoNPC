"""Buffered OpenAI-compatible chat adapter with explicit capabilities."""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from functools import partial
from typing import Any

from reponpc.providers.chat_stream import ChatStreamParser, ProviderActivity
from reponpc.providers.contracts import (
    ChatProvider,
    ProviderCapabilities,
    ProviderError,
    ProviderErrorKind,
    ProviderFailureCode,
    ProviderHealth,
    ProviderMessage,
    ProviderResult,
    ProviderUsage,
    ResponseSchema,
)
from reponpc.providers.error_messages import provider_error_message
from reponpc.providers.http_transport import (
    ProviderHttpResponse,
    ProviderHttpTransport,
    ProviderOrigin,
    UrllibProviderHttpTransport,
    failure_for_status,
    failure_kind_for_status,
    raise_publish_http_error,
)
from reponpc.providers.model_catalog import openai_model_available
from reponpc.providers.response_diagnostics import ProviderResponseError, ResponseIssue

_CONTEXT_OVERFLOW_CODES = frozenset(
    {
        "context_length_exceeded",
        "context_window_exceeded",
        "max_context_length_exceeded",
        "prompt_too_long",
    }
)
_MODEL_LIST_UNSUPPORTED = frozenset({404, 405, 501})


@dataclass(slots=True)
class OpenAICompatibleChatProvider(ChatProvider):
    """Adapt one explicitly selected OpenAI-compatible model; never fall back."""

    base_url: str = field(repr=False)
    model: str
    capabilities_config: ProviderCapabilities
    api_key: str | None = field(default=None, repr=False)
    transport: ProviderHttpTransport = field(default_factory=UrllibProviderHttpTransport)
    allow_private_http: bool = False
    _origin: ProviderOrigin = field(init=False, repr=False)

    def __post_init__(self) -> None:
        if not self.model:
            raise ValueError("chat model must be non-empty")
        self._origin = ProviderOrigin(self.base_url, self.allow_private_http)

    def capabilities(self) -> ProviderCapabilities:
        return self.capabilities_config

    def health(self) -> ProviderHealth:
        try:
            response = self.transport.request(
                "GET",
                self._origin.endpoint("models"),
                headers=self._headers(),
                body=None,
                timeout=5.0,
            )
        except ProviderError as exc:
            return ProviderHealth(False, _checked_at(), exc.code)
        except Exception:
            return ProviderHealth(False, _checked_at(), ProviderFailureCode.UNAVAILABLE)
        if response.status != 200:
            if response.status in _MODEL_LIST_UNSUPPORTED:
                # Listing is optional; the profile probe remains authoritative.
                return ProviderHealth(ready=True, checked_at=_checked_at())
            return ProviderHealth(
                ready=False,
                checked_at=_checked_at(),
                failure_code=failure_for_status(response.status),
            )
        try:
            payload = _json_object(response.body)
            if not openai_model_available(payload, self.model):
                return ProviderHealth(False, _checked_at(), ProviderFailureCode.UNAVAILABLE)
        except ValueError:
            return ProviderHealth(
                ready=False,
                checked_at=_checked_at(),
                failure_code=ProviderFailureCode.INVALID_RESPONSE,
            )
        return ProviderHealth(ready=True, checked_at=_checked_at())

    def generate(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: ResponseSchema,
        max_output_tokens: int,
        timeout: float,
        *,
        on_progress: Callable[[ProviderActivity], None] | None = None,
        cancelled: Callable[[], bool] = lambda: False,
        owner_diagnostics: bool = False,
    ) -> ProviderResult:
        _validate_request(self.capabilities_config, messages, max_output_tokens, timeout)
        request: dict[str, Any] = {
            "model": self.model,
            "messages": [
                {"role": message.role, "content": message.content} for message in messages
            ],
            "max_tokens": max_output_tokens,
            "stream": on_progress is not None,
        }
        if self.capabilities_config.structured_output:
            request["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": "reponpc_answer",
                    "strict": True,
                    "schema": response_schema,
                },
            }
        started = time.monotonic()
        publish_error = partial(
            raise_publish_http_error, private_values=(self.base_url, self.api_key)
        )
        if on_progress is not None:
            stream_lines = getattr(self.transport, "stream_lines", None)
            if not callable(stream_lines):
                raise ProviderError(ProviderFailureCode.UNAVAILABLE)
            parser = ChatStreamParser(ollama=False, on_activity=on_progress)
            status = stream_lines(
                "POST",
                self._origin.endpoint("chat/completions"),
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
            parser.finish()
            return ProviderResult(
                content=parser.content or ({} if parser.finish_reason == "length" else ""),
                finish_reason=parser.finish_reason or "stop",
                usage=_usage(parser.payload.get("usage"))
                if self.capabilities_config.usage_reporting
                else None,
                provider_request_id=None,
                duration_ms=(time.monotonic() - started) * 1000,
            )
        response = self.transport.request(
            "POST",
            self._origin.endpoint("chat/completions"),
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
                upstream_status=response.status,
                upstream_message=provider_error_message(
                    response.body, response.headers, private_values=(self.base_url, self.api_key)
                ),
            )
        issue = ResponseIssue.JSON
        try:
            payload = _json_object(response.body)
            issue = ResponseIssue.CHOICES
            choices = payload["choices"]
            if not isinstance(choices, list) or len(choices) != 1:
                raise ValueError
            issue = ResponseIssue.MESSAGE
            choice = choices[0]
            if not isinstance(choice, dict) or not isinstance(choice.get("message"), dict):
                raise ValueError
            # Check termination before content: an exhausted output budget can
            # produce no visible text at all, even with a successful HTTP call.
            finish_reason = choice.get("finish_reason")
            issue = ResponseIssue.CONTENT
            content = choice["message"].get("content")
            if content in (None, "") and finish_reason == "length":
                raise ProviderResponseError(ResponseIssue.OUTPUT_LIMIT)
            if not isinstance(content, (str, dict)) or not content:
                if choice["message"].get("refusal"):
                    raise ProviderResponseError(issue, kind=ProviderErrorKind.REFUSAL)
                raise ValueError
            issue = ResponseIssue.FINISH_REASON
            if not isinstance(finish_reason, str) or not finish_reason:
                raise ValueError
            issue = ResponseIssue.USAGE
            usage = (
                _usage(payload.get("usage")) if self.capabilities_config.usage_reporting else None
            )
            issue = ResponseIssue.REQUEST_ID
            request_id = payload.get("id")
            if request_id is not None and not isinstance(request_id, str):
                raise ValueError
        except (KeyError, ValueError, TypeError) as exc:
            raise ProviderResponseError(issue) from exc
        return ProviderResult(
            content=content,
            finish_reason=finish_reason,
            usage=usage,
            provider_request_id=request_id,
            duration_ms=(time.monotonic() - started) * 1000,
        )

    def generate_with_progress(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: ResponseSchema,
        max_output_tokens: int,
        timeout: float,
        *,
        on_progress: Callable[[ProviderActivity], None],
        cancelled: Callable[[], bool],
        owner_diagnostics: bool = False,
    ) -> ProviderResult:
        if not callable(getattr(self.transport, "stream_lines", None)):
            return self.generate(
                messages,
                response_schema,
                max_output_tokens,
                timeout,
                owner_diagnostics=owner_diagnostics,
            )
        return self.generate(
            messages,
            response_schema,
            max_output_tokens,
            timeout,
            on_progress=on_progress,
            cancelled=cancelled,
            owner_diagnostics=owner_diagnostics,
        )

    def _headers(self, additional: dict[str, str] | None = None) -> dict[str, str]:
        headers = {"Accept": "application/json", "User-Agent": "RepoNPC-provider"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        if additional:
            headers.update(additional)
        return headers


def _validate_request(
    capabilities: ProviderCapabilities,
    messages: tuple[ProviderMessage, ...],
    max_output_tokens: int,
    timeout: float,
) -> None:
    if not messages or timeout <= 0:
        raise ProviderError(ProviderFailureCode.INVALID_RESPONSE)
    if (
        isinstance(max_output_tokens, bool)
        or not 0 < max_output_tokens <= capabilities.max_output_tokens
        or max_output_tokens >= capabilities.max_context_tokens
    ):
        raise ProviderError(ProviderFailureCode.CONTEXT_OVERFLOW)
    if not capabilities.system_role and any(message.role == "system" for message in messages):
        raise ProviderError(ProviderFailureCode.INVALID_RESPONSE)


def _usage(value: object) -> ProviderUsage | None:
    if value is None:
        return None
    if not isinstance(value, dict):
        raise ValueError
    prompt = value.get("prompt_tokens")
    completion = value.get("completion_tokens")
    if not isinstance(prompt, int) or isinstance(prompt, bool):
        raise ValueError
    if not isinstance(completion, int) or isinstance(completion, bool):
        raise ValueError
    return ProviderUsage(prompt, completion)


def _failure_for_response(status: int, body: bytes) -> ProviderFailureCode:
    """Recognize only allowlisted structured context-limit errors."""

    if status not in {400, 413, 422}:
        return failure_for_status(status)
    try:
        payload = _json_object(body)
        error = payload.get("error")
        if not isinstance(error, dict):
            raise ValueError
        candidates = (error.get("code"), error.get("type"))
        if any(value in _CONTEXT_OVERFLOW_CODES for value in candidates):
            return ProviderFailureCode.CONTEXT_OVERFLOW
    except TypeError, ValueError:
        pass
    return ProviderFailureCode.INVALID_RESPONSE


def _json_object(body: bytes) -> dict[str, Any]:
    try:
        # Match JSON byte decoding used by HTTP clients (including BOM and
        # Unicode encoding detection); answer validation is a separate layer.
        payload = json.loads(body)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError from exc
    if not isinstance(payload, dict):
        raise ValueError
    return payload


def _json_bytes(value: dict[str, Any]) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":")).encode("utf-8")


def _checked_at() -> str:
    from datetime import UTC, datetime

    return datetime.now(UTC).isoformat().replace("+00:00", "Z")
