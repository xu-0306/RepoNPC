"""Bounded injectable HTTP transport for configured model providers."""

from __future__ import annotations

import ipaddress
import math
import re
import socket
import ssl
import threading
import time
from collections.abc import Callable, Mapping
from concurrent.futures import Future
from contextlib import suppress
from dataclasses import dataclass, field
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from http.client import HTTPConnection, HTTPException, HTTPMessage, HTTPSConnection, IncompleteRead
from typing import IO, Protocol, cast
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener  # noqa: F401

from reponpc.providers.contracts import ProviderError, ProviderErrorKind, ProviderFailureCode
from reponpc.providers.error_messages import PUBLISH_ERROR_BODY_LIMIT, publish_error_message


@dataclass(frozen=True, slots=True)
class ProviderHttpResponse:
    """One bounded response without request URL or exception reflection."""

    status: int
    headers: Mapping[str, str]
    body: bytes


class ProviderHttpTransport(Protocol):
    """Injectable request boundary used by provider contract tests."""

    def request(
        self,
        method: str,
        url: str,
        *,
        headers: Mapping[str, str],
        body: bytes | None,
        timeout: float,
    ) -> ProviderHttpResponse:
        """Issue one request inside the caller's remaining deadline."""


class _RejectRedirects(HTTPRedirectHandler):
    def redirect_request(
        self,
        req: Request,
        fp: IO[bytes],
        code: int,
        msg: str,
        headers: HTTPMessage,
        newurl: str,
    ) -> Request | None:
        del req, fp, code, msg, headers, newurl
        return None


class UrllibProviderHttpTransport:
    """Production stdlib transport with pinned, policy-checked destinations."""

    def __init__(
        self,
        *,
        max_response_bytes: int = 2 * 1024 * 1024,
        resolver: Callable[..., list[tuple[object, ...]]] | None = None,
    ) -> None:
        if isinstance(max_response_bytes, bool) or max_response_bytes <= 0:
            raise ValueError("provider response limit must be positive")
        self._max_response_bytes = max_response_bytes
        self._resolver = cast(
            Callable[..., list[tuple[object, ...]]], resolver or socket.getaddrinfo
        )

    def request(
        self,
        method: str,
        url: str,
        *,
        headers: Mapping[str, str],
        body: bytes | None,
        timeout: float,
    ) -> ProviderHttpResponse:
        if not method or timeout <= 0:
            raise ProviderError(ProviderFailureCode.TIMEOUT)
        connection, target = self._connection(url, timeout)
        try:
            connection.request(method, target, body=body, headers=dict(headers))
            response = connection.getresponse()
            payload = response.read(self._max_response_bytes + 1)
            if len(payload) > self._max_response_bytes:
                raise ProviderError(
                    ProviderFailureCode.INVALID_RESPONSE, kind=ProviderErrorKind.UNREADABLE
                )
            return ProviderHttpResponse(
                status=int(response.status),
                headers=dict(response.headers.items()),
                body=payload,
            )
        except ProviderError:
            raise
        except TimeoutError as exc:
            raise ProviderError(ProviderFailureCode.TIMEOUT) from exc
        except (HTTPException, OSError) as exc:
            raise ProviderError(ProviderFailureCode.UNAVAILABLE) from exc
        finally:
            connection.close()

    def stream_lines(
        self,
        method: str,
        url: str,
        *,
        headers: Mapping[str, str],
        body: bytes | None,
        timeout: float,
        cancelled: Callable[[], bool],
        on_line: Callable[[bytes], None],
        on_error_response: Callable[[ProviderHttpResponse], None] | None = None,
    ) -> int:
        """Read a bounded NDJSON response while honoring cooperative cancellation."""

        if not method or timeout <= 0:
            raise ProviderError(ProviderFailureCode.TIMEOUT)
        if on_error_response is None:
            connection, target = self._connection(url, timeout)
            deadline = time.monotonic() + timeout
        else:
            deadline = time.monotonic() + timeout
            connection, target = self._owner_stream_connection(url, deadline, cancelled)
        consumed = 0
        finished = threading.Event()
        expired = threading.Event()
        active_socket: socket.socket | None = None

        def watch() -> None:
            while not finished.wait(0.05):
                if cancelled() or time.monotonic() >= deadline:
                    if not cancelled():
                        expired.set()
                    sock = active_socket or connection.sock
                    if sock is not None:
                        with suppress(OSError):
                            sock.shutdown(socket.SHUT_RDWR)
                        # makefile() retains the descriptor after socket.close().
                        # Windows may keep its blocking read alive after shutdown;
                        # detach closes the handle once, without a later stale-fd
                        # close when HTTPResponse releases its file reference.
                        with suppress(OSError):
                            socket.close(sock.detach())
                    connection.close()
                    return

        watcher = threading.Thread(target=watch, daemon=True)
        watcher.start()
        try:
            if cancelled():
                raise InterruptedError
            connection.request(method, target, body=body, headers=dict(headers))
            active_socket = connection.sock
            response = connection.getresponse()
            if on_error_response is not None and not 200 <= response.status < 300:
                payload = b""
                try:
                    payload = response.read(min(self._max_response_bytes, PUBLISH_ERROR_BODY_LIMIT))
                except IncompleteRead as exc:
                    payload = exc.partial
                except HTTPException, OSError:
                    # The HTTP status and headers are available even if the error body stalls.
                    payload = b""
                if cancelled():
                    raise InterruptedError
                on_error_response(
                    ProviderHttpResponse(response.status, dict(response.headers.items()), payload)
                )
                return int(response.status)
            if response.status >= 300:
                return int(response.status)
            while True:
                if cancelled():
                    raise InterruptedError
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise ProviderError(ProviderFailureCode.TIMEOUT)
                if active_socket is not None:
                    active_socket.settimeout(remaining)
                # One event may be large: the Responses API final event echoes the
                # whole instructions (prompt plus evidence). The total cap already
                # bounds memory, so a single line may use all of it.
                line = response.readline(self._max_response_bytes + 1)
                if not line:
                    break
                consumed += len(line)
                if consumed > self._max_response_bytes:
                    raise ProviderError(
                        ProviderFailureCode.INVALID_RESPONSE, kind=ProviderErrorKind.UNREADABLE
                    )
                on_line(line)
            if cancelled():
                raise InterruptedError
            if expired.is_set() or time.monotonic() >= deadline:
                raise ProviderError(ProviderFailureCode.TIMEOUT)
            return int(response.status)
        except InterruptedError:
            raise
        except ProviderError:
            raise
        except TimeoutError as exc:
            raise ProviderError(ProviderFailureCode.TIMEOUT) from exc
        except (HTTPException, OSError) as exc:
            if cancelled():
                raise InterruptedError from None
            if expired.is_set() or (on_error_response is not None and time.monotonic() >= deadline):
                raise ProviderError(ProviderFailureCode.TIMEOUT) from None
            raise ProviderError(ProviderFailureCode.UNAVAILABLE) from exc
        finally:
            finished.set()
            connection.close()
            watcher.join(timeout=0.1)

    def _owner_stream_connection(
        self, url: str, deadline: float, cancelled: Callable[[], bool]
    ) -> tuple[HTTPConnection, str]:
        if cancelled():
            raise InterruptedError
        resolved: Future[tuple[HTTPConnection, str]] = Future()

        def resolve() -> None:
            try:
                # DNS can block in the OS. This constructs a pinned connection
                # without connecting, so a late result can safely be discarded.
                resolved.set_result(
                    self._connection(url, _time_left(deadline), stream_deadline=deadline)
                )
            except ProviderError as error:
                resolved.set_exception(error)

        threading.Thread(target=resolve, daemon=True).start()
        while not cancelled():
            try:
                connection, target = resolved.result(timeout=min(0.05, _time_left(deadline)))
            except TimeoutError:
                continue
            connection.timeout = _time_left(deadline)
            return connection, target
        raise InterruptedError

    def _connection(
        self, url: str, timeout: float, *, stream_deadline: float | None = None
    ) -> tuple[HTTPConnection, str]:
        try:
            parsed = urlsplit(url)
            hostname = parsed.hostname
            if (
                parsed.scheme not in {"http", "https"}
                or hostname is None
                or parsed.username is not None
                or parsed.password is not None
                or parsed.fragment
            ):
                raise ValueError
            port = parsed.port or (443 if parsed.scheme == "https" else 80)
            address = _resolve_provider_destination(
                hostname,
                port,
                resolver=self._resolver,
                allow_private=_is_private_provider_host(hostname),
            )
            target = parsed.path or "/"
            if parsed.query:
                target = f"{target}?{parsed.query}"
            if parsed.scheme == "https":
                return _PinnedHTTPSConnection(
                    hostname, port, address, timeout, stream_deadline
                ), target
            return _PinnedHTTPConnection(hostname, port, address, timeout, stream_deadline), target
        except ProviderError:
            raise
        except OSError, ValueError, TypeError:
            raise ProviderError(ProviderFailureCode.UNAVAILABLE) from None


def _time_left(deadline: float) -> float:
    remaining = deadline - time.monotonic()
    if remaining <= 0:
        raise ProviderError(ProviderFailureCode.TIMEOUT)
    return remaining


class _PinnedHTTPConnection(HTTPConnection):
    def __init__(
        self,
        hostname: str,
        port: int,
        address: tuple[int, int, int, tuple[object, ...]],
        timeout: float,
        stream_deadline: float | None = None,
    ) -> None:
        super().__init__(hostname, port, timeout=timeout)
        self._provider_address = address
        self._stream_deadline = stream_deadline

    def connect(self) -> None:
        family, socktype, protocol, sockaddr = self._provider_address
        sock = socket.socket(family, socktype, protocol)
        try:
            if self._stream_deadline is not None:
                self.sock = sock
                sock.settimeout(_time_left(self._stream_deadline))
            else:
                sock.settimeout(self.timeout)
            sock.connect(sockaddr)
            self.sock = sock
        except OSError, ValueError, ProviderError:
            sock.close()
            self.close()
            raise


class _PinnedHTTPSConnection(HTTPSConnection):
    def __init__(
        self,
        hostname: str,
        port: int,
        address: tuple[int, int, int, tuple[object, ...]],
        timeout: float,
        stream_deadline: float | None = None,
    ) -> None:
        context = ssl.create_default_context()
        super().__init__(hostname, port, timeout=timeout, context=context)
        self._provider_address = address
        self._stream_deadline = stream_deadline
        self._provider_context = context

    def connect(self) -> None:
        family, socktype, protocol, sockaddr = self._provider_address
        sock = socket.socket(family, socktype, protocol)
        try:
            if self._stream_deadline is not None:
                self.sock = sock
                sock.settimeout(_time_left(self._stream_deadline))
            else:
                sock.settimeout(self.timeout)
            sock.connect(sockaddr)
            if self._stream_deadline is None:
                self.sock = self._provider_context.wrap_socket(sock, server_hostname=self.host)
            else:
                sock.settimeout(_time_left(self._stream_deadline))
                secured = self._provider_context.wrap_socket(
                    sock, server_hostname=self.host, do_handshake_on_connect=False
                )
                self.sock = secured
                secured.do_handshake()
        except OSError, ValueError, ProviderError:
            sock.close()
            self.close()
            raise


@dataclass(frozen=True, slots=True)
class ProviderOrigin:
    """One explicitly configured provider origin and optional fixed path prefix."""

    base_url: str = field(repr=False)
    allow_private_http: bool

    def __post_init__(self) -> None:
        parsed = urlsplit(self.base_url)
        if (
            not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.query
            or parsed.fragment
            or parsed.scheme not in {"http", "https"}
        ):
            raise ValueError("provider base URL is invalid")
        if parsed.scheme == "http" and not (
            self.allow_private_http and _is_private_provider_host(parsed.hostname)
        ):
            raise ValueError("insecure provider URL is not private")

    def endpoint(self, path: str) -> str:
        """Join an adapter-owned relative path without changing origin."""

        if not path or path.startswith("//"):
            raise ValueError("provider endpoint path is invalid")
        base = self.base_url.rstrip("/") + "/"
        result = urljoin(base, path.lstrip("/"))
        source = urlsplit(self.base_url)
        target = urlsplit(result)
        if (target.scheme, target.hostname, target.port) != (
            source.scheme,
            source.hostname,
            source.port,
        ):
            raise ValueError("provider endpoint changed origin")
        return result


def _is_private_provider_host(hostname: str) -> bool:
    normalized = hostname.rstrip(".").casefold()
    if normalized in {"localhost", "host.docker.internal"} or normalized.endswith(".local"):
        return True
    try:
        address = ipaddress.ip_address(normalized)
    except ValueError:
        # Docker Compose service names are single-label private network names.
        return "." not in normalized
    return address.is_private or address.is_loopback or address.is_link_local


def _resolve_provider_destination(
    hostname: str,
    port: int,
    *,
    resolver: Callable[..., list[tuple[object, ...]]],
    allow_private: bool,
) -> tuple[int, int, int, tuple[object, ...]]:
    """Resolve once, reject the full set if any address violates egress policy."""

    try:
        resolved = resolver(hostname, port, type=socket.SOCK_STREAM)
        candidates: list[tuple[int, int, int, tuple[object, ...]]] = []
        for item in resolved:
            family = int(cast(int, item[0]))
            socktype = int(cast(int, item[1]))
            protocol = int(cast(int, item[2]))
            sockaddr: tuple[object, ...] = tuple(cast(tuple[object, ...], item[4]))
            address = ipaddress.ip_address(str(sockaddr[0]))
            candidate = (
                address.ipv4_mapped
                if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped
                else address
            )
            if (
                family not in {socket.AF_INET, socket.AF_INET6}
                or candidate.is_link_local
                or candidate.is_multicast
                or candidate.is_unspecified
                or (candidate.is_reserved and not candidate.is_loopback)
                or candidate in ipaddress.ip_network("2001:db8::/32")
                or (not allow_private and not candidate.is_global)
            ):
                raise ProviderError(ProviderFailureCode.UNAVAILABLE)
            candidates.append((family, socktype, protocol, sockaddr))
    except ProviderError:
        raise
    except OSError, ValueError, IndexError, TypeError:
        raise ProviderError(ProviderFailureCode.UNAVAILABLE) from None
    if not candidates:
        raise ProviderError(ProviderFailureCode.UNAVAILABLE)
    return candidates[0]


def failure_for_status(status: int) -> ProviderFailureCode:
    """Normalize upstream HTTP status without inspecting or reflecting its body."""

    if status in {401, 403}:
        return ProviderFailureCode.AUTHENTICATION
    if status == 429:
        return ProviderFailureCode.RATE_LIMIT
    if status in {408, 504}:
        return ProviderFailureCode.TIMEOUT
    if 500 <= status <= 599:
        return ProviderFailureCode.UNAVAILABLE
    return ProviderFailureCode.INVALID_RESPONSE


def failure_kind_for_status(status: int) -> ProviderErrorKind | None:
    """Distinguish an unsuccessful HTTP status from a rejected success envelope."""

    if failure_for_status(status) is ProviderFailureCode.INVALID_RESPONSE:
        return ProviderErrorKind.UNAVAILABLE
    return None


_MAX_RETRY_AFTER_SECONDS = 600


def _publish_retry_after(headers: Mapping[str, str], *, now: datetime) -> int | None:
    value = next(
        (value.strip() for key, value in headers.items() if key.lower() == "retry-after"), ""
    )
    if not value:
        return None
    if re.fullmatch(r"[0-9]+", value):
        digits = value.lstrip("0")
        return min(_MAX_RETRY_AFTER_SECONDS, int(digits[:4] or "0"))
    try:
        retry_at = parsedate_to_datetime(value)
        if retry_at.tzinfo is None:
            retry_at = retry_at.replace(tzinfo=UTC)
        seconds = math.ceil((retry_at - now).total_seconds())
    except ValueError, OverflowError:
        return None
    return min(_MAX_RETRY_AFTER_SECONDS, max(0, seconds))


def raise_publish_http_error(
    response: ProviderHttpResponse, *, private_values: tuple[str | None, ...]
) -> None:
    status = response.status
    raise ProviderError(
        failure_for_status(status),
        kind=failure_kind_for_status(status),
        upstream_status=status if 100 <= status <= 599 else None,
        provider_message=publish_error_message(
            response.body, response.headers, private_values=private_values
        ),
        retry_after_seconds=(
            _publish_retry_after(response.headers, now=datetime.now(UTC)) if status == 429 else None
        ),
    )
