"""Bounded, untranslated error text at the provider response boundary.

Recognize error envelope fields, not provider names or message vocabulary.
Never forward an entire JSON document, HTML error page, or response headers.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections.abc import Iterable, Mapping
from html.parser import HTMLParser
from urllib.parse import quote, quote_plus, urlsplit

from reponpc.providers.private_values import private_variants

MAX_ERROR_MESSAGE_CHARS = 2000
PUBLISH_MESSAGE_LIMIT = 500
PUBLISH_ERROR_BODY_LIMIT = 16 * 1024
_MAX_ERROR_BODY_BYTES = 65536
_URL = re.compile(r"\b[a-zA-Z][a-zA-Z0-9+.-]*://[^\s<>\"']+")
_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069\ud800-\udfff]")


def _response_media_type(headers: Mapping[str, str]) -> str:
    return next(
        (
            value.split(";", 1)[0].strip().lower()
            for key, value in headers.items()
            if key.lower() == "content-type"
        ),
        "",
    )


def provider_error_message(
    body: bytes,
    headers: Mapping[str, str],
    *,
    private_values: Iterable[str | None] = (),
) -> str | None:
    """Extract a message, redact known private values, and keep its original language."""
    if not body or len(body) > _MAX_ERROR_BODY_BYTES:
        return None
    try:
        text = body.decode("utf-8", errors="strict")
    except UnicodeError:
        return None
    media_type = _response_media_type(headers)
    try:
        payload = json.loads(text)
    except ValueError, RecursionError:
        if media_type != "text/plain" or text.lstrip().startswith("<"):
            return None
        message = text
    else:
        if not isinstance(payload, dict):
            return None
        error = payload.get("error")
        candidates = (
            error.get("message") if isinstance(error, dict) else error,
            payload.get("message"),
            payload.get("detail"),
        )
        message = next(
            (value for value in candidates if isinstance(value, str) and value.strip()), ""
        )
    if not message.strip():
        return None
    # Work on the complete bounded message before truncation, so a secret at
    # the display cutoff cannot leak its prefix. No language-specific patterns.
    private: set[str] = set()
    for value in private_values:
        if not value:
            continue
        private.update((value, quote(value, safe=""), quote_plus(value, safe="")))
        if "://" in value:
            try:
                hostname = urlsplit(value).hostname
            except ValueError:
                # A key can contain URL-like punctuation without being a URL.
                hostname = None
            if hostname:
                private.add(hostname)
    for value in sorted(private, key=len, reverse=True):
        message = message.replace(value, "[redacted]")
    message = _CONTROL.sub("", _URL.sub("[redacted URL]", message)).strip()
    if not message:
        return None
    return (
        message[: MAX_ERROR_MESSAGE_CHARS - 1] + "…"
        if len(message) > MAX_ERROR_MESSAGE_CHARS
        else message
    )


_KEY_LIKE = re.compile(
    r"Bearer\s+[A-Za-z0-9_.~+/=\-]+|sk-[A-Za-z0-9_\-]{8,}|[A-Za-z0-9_\-]{32,}",
    re.IGNORECASE | re.ASCII,
)
_MASK = "•••"
_HTML_MEDIA_TYPES = {"text/html", "application/xhtml+xml"}
_GENERIC_MEDIA_TYPES = {"", "text/plain", "application/octet-stream"}
_HTML_IGNORED = {"head", "noscript", "script", "style", "svg", "template"}
_HTML_BLOCKS = {
    "address",
    "article",
    "aside",
    "blockquote",
    "body",
    "br",
    "caption",
    "dd",
    "details",
    "dialog",
    "div",
    "dl",
    "dt",
    "fieldset",
    "figcaption",
    "figure",
    "footer",
    "form",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "header",
    "hgroup",
    "hr",
    "html",
    "li",
    "main",
    "menu",
    "nav",
    "ol",
    "p",
    "pre",
    "section",
    "summary",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "ul",
}


class _PublishHtmlText(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.has_document_start = False
        self._ignored: list[str] = []
        self._in_title = False
        self._parts: list[str] = []
        self._chunks: list[str] = []

    def handle_decl(self, decl: str) -> None:
        if self.getpos() == (1, 0) and decl.split(maxsplit=1)[0].lower() == "doctype":
            self.has_document_start = True

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if self.getpos() == (1, 0):
            self.has_document_start = True
        if tag == "body" and self._ignored == ["head"]:
            self._ignored.pop()  # HTML allows an omitted </head> before <body>.
        if tag in _HTML_IGNORED:
            self._ignored.append(tag)
        elif tag == "title" and self._ignored in ([], ["head"]):
            self._finish_chunk()
            self._in_title = True
        elif not self._ignored and tag in _HTML_BLOCKS:
            self._finish_chunk()

    def handle_endtag(self, tag: str) -> None:
        if self._ignored and tag == self._ignored[-1]:
            self._ignored.pop()
        elif tag == "title" and self._in_title:
            self._finish_chunk()
            self._in_title = False
        elif not self._ignored and tag in _HTML_BLOCKS:
            self._finish_chunk()

    def handle_data(self, data: str) -> None:
        if self._in_title or not self._ignored:
            self._parts.append(data)

    def _finish_chunk(self) -> None:
        chunk = "".join(self._parts)
        self._parts.clear()
        if chunk.strip() and (not self._chunks or chunk.split() != self._chunks[-1].split()):
            self._chunks.append(chunk)

    def text(self) -> str:
        self._finish_chunk()
        return " ".join(self._chunks)


def _extract_publish_html(message: str, media_type: str) -> str:
    text = message.lstrip().removeprefix("\ufeff").lstrip()
    declared_html = media_type in _HTML_MEDIA_TYPES
    if not declared_html and (media_type not in _GENERIC_MEDIA_TYPES or not text.startswith("<")):
        return message
    parser = _PublishHtmlText()
    try:
        parser.feed(text)
        parser.close()
    except AssertionError, ValueError:
        # Keep the parsed prefix if HTMLParser rejects malformed markup.
        pass
    return parser.text() if declared_html or parser.has_document_start else message


def publish_error_message(
    body: bytes,
    headers: Mapping[str, str] | None = None,
    *,
    private_values: Iterable[str | None],
) -> str | None:
    """Project bounded upstream text for the in-memory owner activity feed."""
    message = body[:PUBLISH_ERROR_BODY_LIMIT].decode("utf-8", errors="replace")
    try:
        payload = json.loads(message)
    except ValueError, RecursionError:
        payload = None
        message = _extract_publish_html(message, _response_media_type(headers or {}))
    if isinstance(payload, dict):
        error = payload.get("error")
        candidates = (
            error.get("message") if isinstance(error, dict) else None,
            payload.get("message"),
            payload.get("detail"),
            error,
        )
        message = next(
            (value for value in candidates if isinstance(value, str) and value.strip()), message
        )
    message = "".join(
        char for char in message if char in "\n\t" or not unicodedata.category(char).startswith("C")
    )
    ranges = [match.span() for match in _KEY_LIKE.finditer(message)]
    variants = private_variants(private_values)
    # A plain-text fallback can still contain JSON-escaped connection values.
    variants.update(json.dumps(value)[1:-1] for value in tuple(variants))
    for value in variants:
        ranges.extend(
            match.span() for match in re.finditer(re.escape(value), message, re.IGNORECASE)
        )
    masked: list[str] = []
    cursor = 0
    for start, end in sorted(ranges):
        if start >= cursor:
            masked.extend((message[cursor:start], _MASK))
        cursor = max(cursor, end)
    masked.append(message[cursor:])
    return " ".join("".join(masked).split())[:PUBLISH_MESSAGE_LIMIT] or None
