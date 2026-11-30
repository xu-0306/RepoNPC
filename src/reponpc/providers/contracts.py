"""RepoNPC-owned runtime provider contracts.

Concrete network adapters consume these strict transport-neutral values.  The
contracts deliberately contain no endpoint, credential, fallback, or logging
policy; those remain server-owned orchestration concerns.
"""

from __future__ import annotations

import json
import math
import re
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any, Literal, Protocol, runtime_checkable

from reponpc.indexing.sources import EmbeddingProvider
from reponpc.providers.error_messages import MAX_ERROR_MESSAGE_CHARS, PUBLISH_MESSAGE_LIMIT


class ProviderFailureCode(StrEnum):
    """Stable internal provider failures from Technical Specification 13.1."""

    AUTHENTICATION = "authentication"
    RATE_LIMIT = "rate_limit"
    TIMEOUT = "timeout"
    UNAVAILABLE = "unavailable"
    INVALID_RESPONSE = "invalid_response"
    CONTEXT_OVERFLOW = "context_overflow"


class ProviderErrorKind(StrEnum):
    """Additional classifications that do not affect the provider failure code."""

    UNAVAILABLE = "provider_unavailable"
    REFUSAL = "provider_refusal"
    UNREADABLE = "provider_invalid_response"


class ProviderError(RuntimeError):
    """Safe exception text with optional bounded admin-only provider diagnostics."""

    __slots__ = ("provider_message",)

    def __init__(
        self,
        code: ProviderFailureCode,
        *,
        upstream_status: int | None = None,
        upstream_message: str | None = None,
        provider_message: str | None = None,
        retry_after_seconds: int | None = None,
        kind: ProviderErrorKind | None = None,
    ) -> None:
        if not isinstance(code, ProviderFailureCode):
            raise TypeError("code must be a ProviderFailureCode")
        if kind is not None and not isinstance(kind, ProviderErrorKind):
            raise TypeError("kind must be a ProviderErrorKind")
        if upstream_status is not None and (
            type(upstream_status) is not int or not 100 <= upstream_status <= 599
        ):
            raise ValueError("upstream_status must be an HTTP status integer")
        self.code = code
        self.kind = kind
        self.upstream_status = upstream_status
        if upstream_message is not None and (
            not isinstance(upstream_message, str) or len(upstream_message) > MAX_ERROR_MESSAGE_CHARS
        ):
            raise ValueError("upstream_message must be bounded redacted text")
        self.upstream_message = upstream_message
        if provider_message is not None and (
            not isinstance(provider_message, str) or len(provider_message) > PUBLISH_MESSAGE_LIMIT
        ):
            raise ValueError("provider_message must be bounded redacted text")
        self.provider_message = provider_message
        self.retry_after_seconds = retry_after_seconds
        super().__init__("model provider failed")

    def __reduce__(self) -> str | tuple[object, ...]:
        # Keep owner diagnostics out of serialized exception state.
        if type(self) is ProviderError:
            return type(self), (self.code,), self.__dict__
        return super().__reduce__()


@dataclass(frozen=True, slots=True)
class ProviderCapabilities:
    """Capabilities an adapter may truthfully expose to orchestration."""

    streaming: bool
    system_role: bool
    structured_output: bool
    usage_reporting: bool
    health_check: bool
    max_context_tokens: int
    max_output_tokens: int
    reasoning_supported: bool | None = None
    reasoning_control: Literal[True] | str | None = field(default=None, repr=False)

    def __post_init__(self) -> None:
        for value in (self.max_context_tokens, self.max_output_tokens):
            if isinstance(value, bool) or value <= 0:
                raise ValueError("provider token limits must be positive integers")
        if self.max_output_tokens > self.max_context_tokens:
            raise ValueError("provider output limit must not exceed context limit")
        if self.reasoning_supported is not None and type(self.reasoning_supported) is not bool:
            raise ValueError("provider reasoning support must be boolean or unknown")
        control = self.reasoning_control
        if control is not None and (
            self.reasoning_supported is not True
            or not (
                control is True
                or (
                    isinstance(control, str)
                    and re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{0,31}", control)
                )
            )
        ):
            raise ValueError("provider reasoning control must be a supported enabled value")


@dataclass(frozen=True, slots=True)
class ProviderMessage:
    """One already-policy-checked message sent to a provider adapter."""

    role: Literal["system", "user", "assistant"]
    content: str

    def __post_init__(self) -> None:
        if self.role not in {"system", "user", "assistant"}:
            raise ValueError("provider message role is invalid")
        if not self.content:
            raise ValueError("provider message content must be non-empty")


def request_context_cost(messages: tuple[ProviderMessage, ...], schema: Any) -> int:
    """Estimate decoded message tokens plus complete serialized roles/schema/framing."""

    request = {
        "messages": [{"role": item.role, "content": ""} for item in messages],
        "format": schema,
    }
    # Transport escaping does not tokenize the decoded message a second time.
    framing = json.dumps(request, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return (
        sum(text_context_cost(item.content) for item in messages)
        + text_context_cost(framing)
        + _REQUEST_FRAMING_TOKENS
    )


def text_context_raw_weight(value: str) -> int:
    """Return the unrounded hundredths-of-token weight; it is additive over concatenation."""

    total = 0
    weights = _ASCII_TOKEN_WEIGHTS
    for character in value:
        point = ord(character)
        total += weights[point] if point < 128 else 122 if point <= 0xFFFF else 344
    return total


def text_context_cost(value: str) -> int:
    """Estimate tokens in one pass using conservatively calibrated character weights.

    GPT-family usage calibration and independent excerpts are recorded in ADR-093.
    This is an estimate, not a tokenizer or a universal model-specific upper bound.
    """

    return (text_context_raw_weight(value) + 99) // 100


_REQUEST_FRAMING_TOKENS = 128
# shortcut: GPT-family calibration, recalibrate when independent endpoint samples fail.
# Hundredths of a token: letters, digits, whitespace, backslash, punctuation.
_ASCII_TOKEN_WEIGHTS = tuple(
    22
    if 65 <= point <= 90 or 97 <= point <= 122
    else 87
    if 48 <= point <= 57
    else 12
    if point in (9, 10, 13, 32)
    else 138
    if point == 92
    else 97
    for point in range(128)
)


@dataclass(frozen=True, slots=True)
class ProviderUsage:
    """Nullable provider-reported token accounting."""

    input_tokens: int | None
    output_tokens: int | None

    def __post_init__(self) -> None:
        for value in (self.input_tokens, self.output_tokens):
            if value is not None and (isinstance(value, bool) or value < 0):
                raise ValueError("provider usage must contain non-negative integers")


@dataclass(frozen=True, slots=True)
class ProviderResult:
    """Complete buffered provider output before RepoNPC validates it."""

    content: str | dict[str, Any]
    finish_reason: str
    usage: ProviderUsage | None
    provider_request_id: str | None
    duration_ms: float

    def __post_init__(self) -> None:
        if not isinstance(self.content, (str, dict)):
            raise TypeError("provider content must be text or an object")
        if isinstance(self.content, str) and not self.content:
            raise ValueError("provider text content must be non-empty")
        if not self.finish_reason:
            raise ValueError("provider finish_reason must be non-empty")
        if not math.isfinite(self.duration_ms) or self.duration_ms < 0:
            raise ValueError("provider duration must be finite and non-negative")


@dataclass(frozen=True, slots=True)
class ProviderHealth:
    """Safe health observation without a URL or upstream diagnostic body."""

    ready: bool
    checked_at: str
    failure_code: ProviderFailureCode | None = None

    def __post_init__(self) -> None:
        if not self.checked_at:
            raise ValueError("provider health requires a checked_at value")
        if self.ready and self.failure_code is not None:
            raise ValueError("a ready provider must not expose a failure code")
        if not self.ready and self.failure_code is None:
            raise ValueError("an unavailable provider requires a stable failure code")


ResponseSchema = dict[str, Any]


@runtime_checkable
class ChatProvider(Protocol):
    """Common complete-output chat boundary for every concrete adapter."""

    def capabilities(self) -> ProviderCapabilities:
        """Return only capabilities supported by the selected adapter/model."""

    def generate(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: ResponseSchema,
        max_output_tokens: int,
        timeout: float,
    ) -> ProviderResult:
        """Return one complete buffered result or raise :class:`ProviderError`."""

    def health(self) -> ProviderHealth:
        """Return the selected provider's safe health state."""


@runtime_checkable
class RuntimeEmbeddingProvider(EmbeddingProvider, Protocol):
    """Phase 2 embedding semantics plus Phase 3 runtime health ownership."""

    def health(self) -> ProviderHealth:
        """Return safe readiness for the exact configured embedding identity."""
