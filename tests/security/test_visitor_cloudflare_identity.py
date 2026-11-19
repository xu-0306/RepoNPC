"""Cloudflare Tunnel visitor identity (ADR-100): one `CF-Connecting-IP`, from this computer."""

from __future__ import annotations

import asyncio

import pytest

from reponpc.chat.limits import ChatLimitError
from tests.security.test_visitor_gateway_review import _gateway, _raw_asgi_request

BODY = b'{"message":"Question","locale":"en"}'
PATH = b"/api/public/chat/stream"


class RecordingService:
    """Stands in for the chat service and records the identity it was handed."""

    def __init__(self) -> None:
        self.identities: list[str | None] = []

    def answer(self, **kwargs: object) -> object:
        self.identities.append(kwargs["client_ip"])  # type: ignore[arg-type]
        raise ChatLimitError("DAILY_BUDGET_EXHAUSTED")


def _post(app, headers=(), peer="127.0.0.1"):
    return asyncio.run(
        _raw_asgi_request(
            app, raw_path=PATH, method="POST", headers=list(headers), body=BODY, peer=peer
        )
    )


def _body(frames) -> bytes:
    return b"".join(frame.get("body", b"") for frame in frames)


@pytest.mark.parametrize(
    "value,expected",
    [("198.51.100.7", "198.51.100.7"), ("2001:db8::7", "2001:db8::7")],
)
def test_cloudflare_mode_hands_the_single_connecting_ip_to_the_chat_service(
    tmp_path, value, expected
):
    service = RecordingService()
    app, _settings = _gateway(tmp_path, service=service, identity_source="cloudflare")
    # A forwarded-for value from the same request must be ignored.
    frames = _post(
        app, [(b"cf-connecting-ip", value.encode()), (b"x-forwarded-for", b"203.0.113.9")]
    )
    assert frames[0]["status"] == 200
    assert service.identities == [expected]


@pytest.mark.parametrize(
    "value", [None, "", "198.51.100.1,198.51.100.2", "invalid", "198.51.100.1:80", "fe80::1%eth0"]
)
def test_cloudflare_mode_fails_closed_for_a_missing_or_malformed_address(tmp_path, value):
    service = RecordingService()
    app, _settings = _gateway(tmp_path, service=service, identity_source="cloudflare")
    headers = [] if value is None else [(b"cf-connecting-ip", value.encode())]
    frames = _post(app, headers)
    assert frames[0]["status"] == 400
    assert b"GATEWAY_IDENTITY_INVALID" in _body(frames)
    assert service.identities == []


def test_cloudflare_mode_rejects_duplicate_connecting_ip_headers(tmp_path):
    service = RecordingService()
    app, _settings = _gateway(tmp_path, service=service, identity_source="cloudflare")
    frames = _post(
        app, [(b"cf-connecting-ip", b"198.51.100.1"), (b"cf-connecting-ip", b"198.51.100.2")]
    )
    assert frames[0]["status"] == 400 and service.identities == []


@pytest.mark.parametrize("peer", [None, "192.0.2.1", "2001:db8::1"])
def test_cloudflare_mode_rejects_a_peer_that_is_not_this_computer(tmp_path, peer):
    service = RecordingService()
    app, _settings = _gateway(tmp_path, service=service, identity_source="cloudflare")
    frames = _post(app, [(b"cf-connecting-ip", b"198.51.100.1")], peer=peer)
    assert frames[0]["status"] == 400 and service.identities == []


def test_cloudflare_mode_accepts_an_ipv6_loopback_peer(tmp_path):
    service = RecordingService()
    app, _settings = _gateway(tmp_path, service=service, identity_source="cloudflare")
    frames = _post(app, [(b"cf-connecting-ip", b"198.51.100.1")], peer="::1")
    assert frames[0]["status"] == 200 and service.identities == ["198.51.100.1"]


def test_aggregate_mode_ignores_connecting_ip_and_forwarded_headers(tmp_path):
    service = RecordingService()
    app, _settings = _gateway(tmp_path, service=service)
    frames = _post(
        app, [(b"cf-connecting-ip", b"198.51.100.1"), (b"x-forwarded-for", b"203.0.113.9")]
    )
    assert frames[0]["status"] == 200 and service.identities == [None]


def test_operator_trusted_proxy_mode_still_reads_forwarded_for_not_connecting_ip(tmp_path):
    service = RecordingService()
    app, _settings = _gateway(
        tmp_path, service=service, trusted=("127.0.0.1/32",), identity_source="cloudflare"
    )
    frames = _post(
        app, [(b"cf-connecting-ip", b"198.51.100.1"), (b"x-forwarded-for", b"203.0.113.9")]
    )
    assert frames[0]["status"] == 200 and service.identities == ["203.0.113.9"]


@pytest.mark.parametrize("address", ["198.51.100.7", "2001:db8::7"])
def test_worker_uses_only_worker_header(tmp_path, address):
    service = RecordingService()
    app, _ = _gateway(tmp_path, service=service, identity_source="cloudflare_worker")
    frames = _post(
        app,
        [
            (b"x-reponpc-visitor-ip", address.encode()),
            (b"cf-connecting-ip", b"198.51.100.1"),
            (b"x-forwarded-for", b"203.0.113.9"),
        ],
    )
    assert frames[0]["status"] == 200
    assert service.identities == [address]


@pytest.mark.parametrize(
    "values",
    [
        [],
        [b""],
        [b"198.51.100.1,198.51.100.2"],
        [b"invalid"],
        [b"198.51.100.1:80"],
        [b"fe80::1%eth0"],
        [b"198.51.100.1", b"198.51.100.2"],
    ],
)
def test_worker_rejects_missing_malformed_and_duplicate_headers(tmp_path, values):
    service = RecordingService()
    app, _ = _gateway(tmp_path, service=service, identity_source="cloudflare_worker")
    headers = [(b"x-reponpc-visitor-ip", value) for value in values]
    frames = _post(app, [*headers, (b"cf-connecting-ip", b"198.51.100.1")])
    assert frames[0]["status"] == 400
    assert b"GATEWAY_IDENTITY_INVALID" in _body(frames)
    assert service.identities == []


@pytest.mark.parametrize(
    "peer,expected", [(None, 400), ("192.0.2.1", 400), ("2001:db8::1", 400), ("::1", 200)]
)
def test_worker_requires_loopback_peer(tmp_path, peer, expected):
    service = RecordingService()
    app, _ = _gateway(tmp_path, service=service, identity_source="cloudflare_worker")
    frames = _post(app, [(b"x-reponpc-visitor-ip", b"198.51.100.1")], peer=peer)
    assert frames[0]["status"] == expected
    assert service.identities == (["198.51.100.1"] if expected == 200 else [])


def test_cloudflare_ignores_forged_worker_header(tmp_path):
    service = RecordingService()
    app, _ = _gateway(tmp_path, service=service, identity_source="cloudflare")
    forged = (b"x-reponpc-visitor-ip", b"203.0.113.9")
    assert _post(app, [forged])[0]["status"] == 400
    assert _post(app, [forged, (b"cf-connecting-ip", b"198.51.100.1")])[0]["status"] == 200
    assert service.identities == ["198.51.100.1"]


@pytest.mark.parametrize(
    "identity,trusted,expected",
    [("aggregate", (), None), ("cloudflare_worker", ("127.0.0.1/32",), "203.0.113.9")],
)
def test_worker_headers_follow_aggregate_and_operator_proxy_rules(
    tmp_path, identity, trusted, expected
):
    service = RecordingService()
    app, _ = _gateway(tmp_path, service=service, trusted=trusted, identity_source=identity)
    frames = _post(
        app,
        [
            (b"x-reponpc-visitor-ip", b"192.0.2.5"),
            (b"cf-connecting-ip", b"198.51.100.1"),
            (b"x-forwarded-for", b"203.0.113.9"),
        ],
    )
    assert frames[0]["status"] == 200
    assert service.identities == [expected]
