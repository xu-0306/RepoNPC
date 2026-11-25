"""Single-owner runtime provider health and bounded retry orchestration."""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import dataclass
from threading import RLock
from typing import TypeVar

import numpy as np
from numpy.typing import NDArray

from reponpc.indexing.sources import EmbeddingIdentity, EmbeddingProvider
from reponpc.providers.contracts import (
    ChatProvider,
    ProviderError,
    ProviderFailureCode,
    ProviderHealth,
    ProviderMessage,
    ProviderResult,
    ResponseSchema,
    RuntimeEmbeddingProvider,
)
from reponpc.providers.openai_responses import OpenAIResponsesChatProvider
from reponpc.providers.response_diagnostics import ResponsesFailureKind, ResponsesPayloadError

_TRANSIENT_FAILURES = frozenset(
    {
        ProviderFailureCode.RATE_LIMIT,
        ProviderFailureCode.TIMEOUT,
        ProviderFailureCode.UNAVAILABLE,
    }
)
T = TypeVar("T")


@dataclass(frozen=True, slots=True)
class RuntimeProviderStatus:
    """One safe atomic health snapshot for the explicitly selected providers."""

    ready: bool
    checked_at: str | None
    failure_code: ProviderFailureCode | None = None


class ProviderRuntime:
    """Own selected providers, health state, and retry policy without fallback."""

    def __init__(
        self,
        *,
        chat: ChatProvider,
        embedding: RuntimeEmbeddingProvider,
        max_attempts: int = 2,
        retry_base_seconds: float = 0.05,
        sleep: Callable[[float], None] = time.sleep,
        monotonic: Callable[[], float] = time.monotonic,
    ) -> None:
        if isinstance(max_attempts, bool) or not 1 <= max_attempts <= 3:
            raise ValueError("runtime provider attempts must be between one and three")
        if retry_base_seconds < 0:
            raise ValueError("retry delay must be non-negative")
        self.chat = chat
        self._embedding = embedding
        self._embeddings: dict[EmbeddingIdentity, RuntimeEmbeddingProvider] = {
            embedding.identity(): embedding
        }
        self._max_attempts = max_attempts
        self._retry_base_seconds = retry_base_seconds
        self._sleep = sleep
        self._monotonic = monotonic
        self._lock = RLock()
        self._status = RuntimeProviderStatus(
            ready=False,
            checked_at=None,
            failure_code=ProviderFailureCode.UNAVAILABLE,
        )

    def status(self) -> RuntimeProviderStatus:
        with self._lock:
            return self._status

    @property
    def embedding(self) -> RuntimeEmbeddingProvider:
        """Return the active embedding adapter as one atomic snapshot."""

        with self._lock:
            return self._embedding

    def replace_embedding(self, embedding: RuntimeEmbeddingProvider) -> RuntimeEmbeddingProvider:
        """Atomically select one probed adapter while retaining leased identities.

        Old adapters remain addressable for requests which already leased an old
        immutable index.  They are lightweight HTTP clients, and the bundle
        manager bounds live index generations independently.
        """

        identity = embedding.identity()
        with self._lock:
            previous = self._embedding
            self._embedding = embedding
            self._embeddings[identity] = embedding
            self._status = RuntimeProviderStatus(
                ready=False,
                checked_at=_checked_at(),
                failure_code=ProviderFailureCode.UNAVAILABLE,
            )
            return previous

    def replace_chat(self, chat: ChatProvider) -> ChatProvider:
        """Atomically select a tested chat adapter for subsequent requests."""

        with self._lock:
            previous = self.chat
            self.chat = chat
            self._status = RuntimeProviderStatus(
                ready=False,
                checked_at=_checked_at(),
                failure_code=ProviderFailureCode.UNAVAILABLE,
            )
            return previous

    def poll_health(self) -> RuntimeProviderStatus:
        """Poll both selected providers once and publish one safe snapshot."""

        try:
            chat_health = self.chat.health()
        except Exception:
            chat_health = ProviderHealth(False, _checked_at(), ProviderFailureCode.UNAVAILABLE)
        embedding = self.embedding
        try:
            embedding_health = embedding.health()
        except Exception:
            embedding_health = ProviderHealth(False, _checked_at(), ProviderFailureCode.UNAVAILABLE)
        ready = chat_health.ready and embedding_health.ready
        failure = None
        if not ready:
            failure = chat_health.failure_code or embedding_health.failure_code
            if failure is None:
                failure = ProviderFailureCode.UNAVAILABLE
        checked_at = max(chat_health.checked_at, embedding_health.checked_at)
        result = RuntimeProviderStatus(ready, checked_at, failure)
        with self._lock:
            self._status = result
        return result

    def generate(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: ResponseSchema,
        max_output_tokens: int,
        timeout: float,
        *,
        on_attempt: Callable[[int], None] | None = None,
    ) -> ProviderResult:
        """Generate within one deadline and retry only the same selected adapter."""

        return self._within_deadline(
            timeout,
            lambda remaining: self.chat.generate(
                messages, response_schema, max_output_tokens, remaining
            ),
            on_attempt=on_attempt,
        )

    def generate_once(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: ResponseSchema,
        max_output_tokens: int,
        timeout: float,
    ) -> ProviderResult:
        """Call only the configured chat adapter once within the supplied sub-deadline."""

        if not isinstance(timeout, (int, float)) or isinstance(timeout, bool) or timeout <= 0:
            raise ProviderError(ProviderFailureCode.TIMEOUT)
        return self.chat.generate(messages, response_schema, max_output_tokens, float(timeout))

    def generate_with_progress(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: ResponseSchema,
        max_output_tokens: int,
        timeout: float,
        *,
        on_progress: Callable[[str], None],
        cancelled: Callable[[], bool],
        on_summary: Callable[[str], None] | None = None,
        owner_diagnostics: bool = False,
    ) -> ProviderResult:
        """Stream activity with one bounded Responses empty-stream retry when eligible."""
        with self._lock:
            chat = self.chat
        generate_summary = getattr(chat, "generate_with_public_summary", None)
        generate = getattr(chat, "generate_with_progress", None)
        options = {"owner_diagnostics": True} if owner_diagnostics else {}

        def call(remaining: float) -> ProviderResult:
            if on_summary is not None and callable(generate_summary):
                return generate_summary(
                    messages,
                    response_schema,
                    max_output_tokens,
                    remaining,
                    on_progress=on_progress,
                    cancelled=cancelled,
                    on_summary=on_summary,
                    **options,
                )
            if callable(generate):
                return generate(
                    messages,
                    response_schema,
                    max_output_tokens,
                    remaining,
                    on_progress=on_progress,
                    cancelled=cancelled,
                    **options,
                )
            return chat.generate(messages, response_schema, max_output_tokens, remaining)

        if owner_diagnostics or not isinstance(chat, OpenAIResponsesChatProvider):
            return call(timeout)

        def check_stopped() -> None:
            if cancelled():
                raise InterruptedError

        return self._within_deadline(
            timeout,
            call,
            check_stopped=check_stopped,
            retry_if=lambda error: (
                isinstance(error, ResponsesPayloadError)
                and error.stream_failure_kind is ResponsesFailureKind.EMPTY_STREAM
            ),
        )

    def embed_query(self, texts: list[str], *, timeout: float) -> NDArray[np.float32]:
        """Embed a query batch with bounded same-adapter transient retries."""

        embedding = self.embedding
        return self._within_deadline(timeout, lambda _remaining: embedding.embed_query(texts))

    def embed_passages(
        self,
        texts: list[str],
        *,
        timeout: float,
        check_stopped: Callable[[], None] | None = None,
    ) -> NDArray[np.float32]:
        """Embed passage batches with bounded same-adapter transient retries."""

        embedding = self.embedding
        return self._within_deadline(
            timeout,
            lambda _remaining: embedding.embed_passages(texts),
            check_stopped=check_stopped,
        )

    def embed_query_for(
        self,
        identity: EmbeddingIdentity,
        texts: list[str],
        *,
        timeout: float,
        allow_retry: bool = True,
    ) -> NDArray[np.float32]:
        """Embed with the adapter matching one already-leased immutable index."""

        with self._lock:
            embedding = self._embeddings.get(identity)
        if embedding is None:
            raise ProviderError(ProviderFailureCode.UNAVAILABLE)
        if not allow_retry:
            if not isinstance(timeout, (int, float)) or isinstance(timeout, bool) or timeout <= 0:
                raise ProviderError(ProviderFailureCode.TIMEOUT)
            return embedding.embed_query(texts)
        return self._within_deadline(timeout, lambda _remaining: embedding.embed_query(texts))

    def embed_query_once(self, texts: list[str], *, timeout: float) -> NDArray[np.float32]:
        """Call only the configured embedding adapter once for explicit no-retry flows."""

        if not isinstance(timeout, (int, float)) or isinstance(timeout, bool) or timeout <= 0:
            raise ProviderError(ProviderFailureCode.TIMEOUT)
        embedding = self.embedding
        return embedding.embed_query(texts)

    def _within_deadline(
        self,
        timeout: float,
        operation: Callable[[float], T],
        *,
        on_attempt: Callable[[int], None] | None = None,
        check_stopped: Callable[[], None] | None = None,
        retry_if: Callable[[ProviderError], bool] | None = None,
    ) -> T:
        if not isinstance(timeout, (int, float)) or isinstance(timeout, bool) or timeout <= 0:
            raise ProviderError(ProviderFailureCode.TIMEOUT)
        deadline = self._monotonic() + float(timeout)
        for attempt in range(self._max_attempts):
            if check_stopped is not None:
                check_stopped()
            remaining = deadline - self._monotonic()
            if remaining <= 0:
                raise ProviderError(ProviderFailureCode.TIMEOUT)
            try:
                if on_attempt is not None:
                    on_attempt(attempt + 1)
                return operation(remaining)
            except ProviderError as exc:
                if (
                    exc.code not in _TRANSIENT_FAILURES
                    or attempt + 1 >= self._max_attempts
                    or (retry_if is not None and not retry_if(exc))
                ):
                    raise
                delay = min(self._retry_base_seconds * (2**attempt), remaining)
                if delay > 0:
                    self._sleep(delay)
        raise ProviderError(ProviderFailureCode.TIMEOUT)


class LocalRuntimeEmbeddingProvider(RuntimeEmbeddingProvider):
    """Add safe runtime health to the Phase 2 local embedding implementation."""

    def __init__(self, delegate: EmbeddingProvider) -> None:
        self._delegate = delegate

    def identity(self) -> EmbeddingIdentity:
        return self._delegate.identity()

    def embed_query(self, texts: list[str]) -> NDArray[np.float32]:
        return self._delegate.embed_query(texts)

    def embed_passages(self, texts: list[str]) -> NDArray[np.float32]:
        return self._delegate.embed_passages(texts)

    def health(self) -> ProviderHealth:
        try:
            output = self._delegate.embed_query(["health"])
            if output.shape != (1, self.identity().dimension):
                raise ValueError
        except Exception:
            return ProviderHealth(False, _checked_at(), ProviderFailureCode.UNAVAILABLE)
        return ProviderHealth(True, _checked_at())


def _checked_at() -> str:
    from datetime import UTC, datetime

    return datetime.now(UTC).isoformat().replace("+00:00", "Z")
