"""Shared representations of configured provider secrets."""

from __future__ import annotations

import unicodedata
from collections.abc import Iterable
from urllib.parse import quote, quote_plus, unquote, urlsplit


def normalize_private_text(value: str) -> str:
    return "".join(unicodedata.normalize("NFKC", unquote(value)).casefold().split())


def private_variants(values: Iterable[str | None]) -> set[str]:
    variants: set[str] = set()
    for value in values:
        if not value:
            continue
        originals = [value]
        if "://" in value:
            try:
                hostname = urlsplit(value).hostname
            except ValueError:
                hostname = None
            if hostname:
                originals.append(hostname)
        for original in originals:
            variants.update((original, quote(original, safe=""), quote_plus(original, safe="")))
    return variants


def normalized_private_values(values: Iterable[str | None]) -> set[str]:
    return {normalize_private_text(value) for value in private_variants(values)}
