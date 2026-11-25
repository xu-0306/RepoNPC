"""Structural extraction must not depend on provider names or error vocabulary."""

import io
import json
import pickle
from types import SimpleNamespace
from typing import ClassVar
from urllib.parse import quote, quote_plus

import pytest

from reponpc.providers.contracts import ProviderError, ProviderFailureCode
from reponpc.providers.error_messages import MAX_ERROR_MESSAGE_CHARS, provider_error_message


@pytest.mark.parametrize(
    "message",
    [
        "Credit check failed: account 82.",
        "容量が足りません。",
        "服務繁忙，請稍後。",  # noqa: RUF001 - preserve the provider's original language.
        "Échec du nœud Ω-7.",
        "xZ9_28!\nnext line",
    ],
)
@pytest.mark.parametrize("shape", ["nested", "error", "message", "detail", "plain"])
def test_preserves_unknown_messages_and_languages(message, shape):
    payload = {"error": {"message": message}} if shape == "nested" else {shape: message}
    body = message.encode() if shape == "plain" else json.dumps(payload).encode()
    assert provider_error_message(body, {"Content-Type": "text/plain; charset=utf-8"}) == message


@pytest.mark.parametrize(
    "body,headers",
    [
        (b"", {}),
        (b"null", {}),
        (b"[]", {}),
        (b'"unexpected"', {}),
        (b'{"error":{"message":42}}', {}),
        (b'{"error":{"message":" "}}', {}),
        (b'{"metadata":{"message":"not the error"}}', {}),
        (b"<html>private upstream page</html>", {"content-type": "text/plain"}),
        (b"not json", {}),
        (b"\xff", {"content-type": "text/plain"}),
        pytest.param(b"x" * 65537, {"content-type": "text/plain"}, id="oversize-body"),
    ],
)
def test_unsupported_responses_have_no_invented_message(body, headers):
    assert provider_error_message(body, headers) is None


def test_redacts_known_credentials_urls_and_encoded_values_before_truncation():
    key = "synthetic-key/+&=canary"
    url = "https://private.example.test/service"
    message = f"Rejected {key} {quote(key, safe='')} {url} private.example.test https://other.test/path?secret=123"
    result = provider_error_message(
        json.dumps({"error": {"message": message}, "metadata": "ignored"}).encode(),
        {},
        private_values=(key, url),
    )
    assert result == "Rejected [redacted] [redacted] [redacted] [redacted] [redacted URL]"
    crossing = "a" * (MAX_ERROR_MESSAGE_CHARS - 5) + key + "x" * 30
    bounded = provider_error_message(
        json.dumps({"error": crossing}).encode(), {}, private_values=(key,)
    )
    assert len(bounded) == MAX_ERROR_MESSAGE_CHARS
    assert "synt" not in bounded
    assert bounded.endswith("…")


def test_exception_text_never_contains_provider_message():
    error = ProviderError(
        ProviderFailureCode.UNAVAILABLE,
        upstream_status=503,
        upstream_message="Original private diagnostic",
    )
    assert error.upstream_message == "Original private diagnostic"
    assert "diagnostic" not in str(error) + repr(error)


def test_preserves_text_as_data_and_removes_display_controls():
    message = '<script>alert("data")</script>\n\u202efailure\x00'
    assert (
        provider_error_message(json.dumps({"message": message}).encode(), {})
        == '<script>alert("data")</script>\nfailure'
    )


def test_escaped_invalid_unicode_and_url_like_key_do_not_lose_http_diagnostic():
    key = "synthetic://[malformed-key"
    body = json.dumps({"error": f"Failure\ud800: {key}"}).encode()
    assert provider_error_message(body, {}, private_values=(key,)) == "Failure: [redacted]"


@pytest.mark.parametrize(
    ("body", "expected"),
    [
        (b'{"error":{"message":"first"},"message":"later","detail":"last"}', "first"),
        (b'{"message":"first","detail":"later","error":"last"}', "first"),
        (b'{"detail":"specific details","error":"later"}', "specific details"),
        (b'{"error":"provider text"}', "provider text"),
        (b'{"other":"provider payload"}', '{"other":"provider payload"}'),
        (b"<html>proxy unavailable</html>", "proxy unavailable"),
        (b'{"message":"one\\u0000\\u202e\\t\\n two"}', "one two"),
        (b"a phrase " * 100, ("a phrase " * 100)[:500]),
        (b" " * (16 * 1024) + b"beyond body limit", None),
        (b"", None),
    ],
)
def test_publish_error_extracts_and_bounds_arbitrary_body_text(body, expected):
    from reponpc.providers.error_messages import publish_error_message

    assert publish_error_message(body, private_values=()) == expected


@pytest.mark.parametrize(
    "headers",
    [
        {"Content-Type": "text/html; charset=utf-8"},
        {},
        {"content-type": "text/plain"},
        {"CONTENT-TYPE": "application/octet-stream"},
    ],
)
@pytest.mark.parametrize(
    ("title", "lead", "detail"),
    [
        ("订单状态异常", "请检查", "付款状态"),
        ("Compte suspendu", "Vérifiez", "votre abonnement"),
    ],
)
def test_publish_http_error_extracts_title_and_body(headers, title, lead, detail):
    from reponpc.providers.http_transport import ProviderHttpResponse, raise_publish_http_error

    body = f"""
      <!DOCTYPE html><html><head><title>{title}</title>
      <style>:root {{ color: red; }}</style>Unshown head text</head>
      <body><h1> {title} </h1><p>{lead} <b>{detail}</b>.</p>
      <script>alert('no');</script><noscript>No scripts</noscript>
      <template><p>Template text</p></template><svg><text>SVG label</text></svg>
      <p>A &amp; B<br>5 &lt; 7</p></body></html>
    """.encode()
    with pytest.raises(ProviderError) as raised:
        raise_publish_http_error(ProviderHttpResponse(512, headers, body), private_values=())
    assert raised.value.upstream_status == 512
    assert raised.value.provider_message == f"{title} {lead} {detail}. A & B 5 < 7"


@pytest.mark.parametrize("content_type", ["Text/HTML; charset=UTF-8", "application/xhtml+xml"])
def test_publish_error_recognizes_html_media_types_before_a_markup_prefix(content_type):
    from reponpc.providers.error_messages import publish_error_message

    body = b'<?xml version="1.0"?><!-- note --><html><body><p>Service paused</p></body></html>'
    assert (
        publish_error_message(body, {"CONTENT-TYPE": content_type}, private_values=())
        == "Service paused"
    )


@pytest.mark.parametrize("headers", [{}, {"Content-Type": "text/plain"}])
def test_publish_error_preserves_inline_markup_in_plain_text_and_json(headers):
    from reponpc.providers.error_messages import publish_error_message

    message = "Use <b>bold</b> &amp; retry"
    assert publish_error_message(message.encode(), headers, private_values=()) == message
    field = "<b>Provider warning</b> &amp; retry"
    assert (
        publish_error_message(
            json.dumps({"error": {"message": field}}).encode(), headers, private_values=()
        )
        == field
    )


@pytest.mark.parametrize(
    ("body", "headers"),
    [
        (b"<!-- first token --><html><body>message</body></html>", {}),
        (b"<html><body>message</body></html>", {"Content-Type": "application/json"}),
        (b'{"message":"<b>message</b>"}', {"Content-Type": "text/html"}),
    ],
)
def test_publish_error_uses_structure_only_for_generic_media_types_and_preserves_json(
    body, headers
):
    from reponpc.providers.error_messages import publish_error_message

    expected = "<b>message</b>" if body.startswith(b"{") else body.decode()
    assert publish_error_message(body, headers, private_values=()) == expected


def test_publish_html_error_discards_attributes_and_comments_then_masks_text():
    from reponpc.providers.error_messages import publish_error_message

    key = "synthetic/short+value"
    base = "https://private.example.test/relay"
    body = f"""<html><body>
      <p>Key: {key}</p><p>Token: sk&#45;Synthetic_789</p>
      <p>Attribute: <span data-key="{key}">label</span></p>
      <p>Comment: <!-- {key} -->kept</p>
      <p>Link: <a href="{base}">status</a></p>
    </body></html>""".encode()
    result = publish_error_message(body, {}, private_values=(key, base))
    assert result == "Key: ••• Token: ••• Attribute: label Comment: kept Link: status"


def test_publish_error_recovers_readable_text_from_unclosed_html():
    from reponpc.providers.error_messages import publish_error_message

    body = b"<!doctype html><html><head><title>Service alert</title></head><body><p>Try later"
    assert publish_error_message(body, {}, private_values=()) == "Service alert Try later"


@pytest.mark.parametrize("malformed", [b"<p>&#%s;</p>", b'<a href="&#%s;">Link</a>'])
def test_publish_html_error_keeps_parsed_prefix_for_invalid_numeric_entities(malformed):
    from reponpc.providers.error_messages import publish_error_message

    body = b"<html><body><p>Try later</p>" + malformed % (b"9" * 5000)
    assert (publish_error_message(body, {}, private_values=()) or "").startswith("Try later")


@pytest.mark.parametrize("text", [b"Try later", b"retry here " * 60])
def test_publish_error_bounds_html_before_parsing_a_truncated_tag(text):
    from reponpc.providers.error_messages import PUBLISH_ERROR_BODY_LIMIT, publish_error_message

    prefix = b"<!doctype html><html><body><p>" + text + b'</p><a href="'
    before_cut = prefix.ljust(PUBLISH_ERROR_BODY_LIMIT, b"x")
    body = before_cut + b'">Outside the byte limit</a></body></html>'
    assert publish_error_message(body, {}, private_values=()) == text.strip().decode()[:500]


def test_publish_error_masks_secrets_and_is_excluded_from_exception_representations():
    from reponpc.providers.http_transport import ProviderHttpResponse, raise_publish_http_error

    key = "synthetic/a key+03"
    base = "https://private.example.test/a%20path"
    secrets = (
        key,
        quote(key, safe=""),
        quote_plus(key, safe=""),
        base,
        quote(base, safe=""),
        "private.example.test",
        "sk-Synthetic_789",
        "Bearer synthetic.012+",
        "aA9_" * 10,
    )
    original = "Provider note: " + ", ".join(secrets)
    with pytest.raises(ProviderError) as raised:
        raise_publish_http_error(
            ProviderHttpResponse(418, {}, json.dumps({"error": {"message": original}}).encode()),
            private_values=(base, key),
        )
    error = raised.value
    assert error.provider_message == "Provider note: " + ", ".join(["•••"] * len(secrets))
    assert error.upstream_status == 418 and error.upstream_message is None
    encoded = pickle.dumps(error)
    assert b"Provider note" not in encoded
    restored = pickle.loads(encoded)
    assert restored.provider_message is None and restored.upstream_status == 418
    serialized = repr(error) + str(error) + repr(error.args)
    assert "Provider note" not in serialized
    assert all(secret not in serialized for secret in secrets)


@pytest.mark.parametrize("interface", ["openai-compatible", "responses", "ollama"])
@pytest.mark.parametrize("body", [b"", b"body read only up to limit" + b" " * (16 * 1024)])
def test_publish_stream_adapters_read_bounded_error_body_only_for_owner(
    monkeypatch, interface, body
):
    from reponpc.providers import ProviderMessage
    from reponpc.providers.http_transport import UrllibProviderHttpTransport
    from reponpc.providers.ollama import OllamaChatProvider
    from reponpc.providers.openai_compatible import OpenAICompatibleChatProvider
    from reponpc.providers.openai_responses import OpenAIResponsesChatProvider
    from reponpc.providers.runtime import ProviderRuntime
    from tests.integration.test_index_build import DeterministicEmbeddingProvider
    from tests.unit.test_chat_stream import CAP

    read_limits = []

    class HttpResponse(io.BytesIO):
        status = 429
        headers: ClassVar = {"Retry-After": "7"}

        def read(self, size=-1):
            read_limits.append(size)
            return super().read(size)

    transport = UrllibProviderHttpTransport()
    monkeypatch.setattr(
        transport,
        "_connection",
        lambda *_args, **_kwargs: (
            SimpleNamespace(
                sock=None,
                request=lambda *args, **kwargs: None,
                getresponse=lambda: HttpResponse(body),
                close=lambda: None,
            ),
            "/chat",
        ),
    )
    if interface == "ollama":
        chat = OllamaChatProvider("http://localhost:11434", "chat-model", CAP, transport=transport)
    else:
        cls = (
            OpenAIResponsesChatProvider
            if interface == "responses"
            else OpenAICompatibleChatProvider
        )
        chat = cls("https://private.example.test", "chat-model", CAP, transport=transport)
    runtime = ProviderRuntime(chat=chat, embedding=DeterministicEmbeddingProvider())
    result = []
    for owner in (False, True):
        with pytest.raises(ProviderError) as raised:
            runtime.generate_with_progress(
                (ProviderMessage("user", "describe source"),),
                {},
                30,
                1,
                on_progress=lambda _: None,
                on_summary=lambda _: None,
                cancelled=lambda: False,
                owner_diagnostics=owner,
            )
        result.append(raised.value)
    assert read_limits == [16 * 1024]
    visitor, publish = result
    assert (
        visitor.upstream_status is visitor.provider_message is visitor.retry_after_seconds is None
    )
    assert publish.upstream_status == 429 and publish.retry_after_seconds == 7
    assert publish.provider_message == (body.strip().decode() or None)


@pytest.mark.parametrize("cancel", [False, True])
def test_publish_connection_setup_shares_request_deadline_without_dispatch(monkeypatch, cancel):
    from reponpc.providers import http_transport

    elapsed = 0.0
    waits = []

    class PendingResolution:
        def result(self, *, timeout):
            nonlocal elapsed
            waits.append(timeout)
            elapsed += timeout
            raise TimeoutError

    class BlockedResolver:
        def __init__(self, *, target, daemon):
            assert callable(target) and daemon

        def start(self):
            assert not waits

    monkeypatch.setattr(http_transport, "Future", PendingResolution)
    monkeypatch.setattr(http_transport, "threading", SimpleNamespace(Thread=BlockedResolver))
    monkeypatch.setattr(http_transport, "time", SimpleNamespace(monotonic=lambda: elapsed))
    transport = http_transport.UrllibProviderHttpTransport()
    with pytest.raises(InterruptedError if cancel else ProviderError) as raised:
        transport.stream_lines(
            "POST",
            "https://private.example.test",
            headers={},
            body=None,
            timeout=0.13,
            cancelled=lambda: cancel and elapsed >= 0.09,
            on_line=lambda _: pytest.fail("resolution never opened a stream"),
            on_error_response=lambda _: pytest.fail("resolution never got an HTTP response"),
        )
    if not cancel:
        assert raised.value.code == ProviderFailureCode.TIMEOUT
    assert waits == pytest.approx([0.05, 0.05] if cancel else [0.05, 0.05, 0.03])
