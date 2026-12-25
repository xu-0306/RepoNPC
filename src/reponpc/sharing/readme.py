"""GitHub profile README from the same confirmed public snapshot as Pages."""

from __future__ import annotations

import html
import json
import re
from functools import lru_cache
from pathlib import Path
from typing import cast
from urllib.parse import quote

from reponpc.config.models import Locale
from reponpc.indexing.public_profile import LocalizedPublicProfile
from reponpc.sharing.manifest import SiteExportError

_MARKDOWN = re.compile(r"([\\`*_{}\[\]()#!|>~])")
MAX_README_BYTES = 500 * 1024


@lru_cache
def _readme_copy() -> dict[str, dict[str, str]]:
    return cast(
        dict[str, dict[str, str]],
        json.loads(Path(__file__).with_name("readme_copy.json").read_text(encoding="utf-8")),
    )


def _alt_text(value: str) -> str:
    value = value.replace("\r\n", "\n").replace("\r", "\n")
    value = "".join(character for character in value if character in "\n\t" or ord(character) >= 32)
    value = " ".join(value.split())
    return _MARKDOWN.sub(r"\\\1", html.escape(value, quote=False))


def render_profile_readme(
    document: LocalizedPublicProfile, *, pages_url: str, locale: Locale, askable: bool = True
) -> bytes:
    """Render only the linked NPC card. Its accessible name is the only profile text."""
    profile = document.profile
    copy = _readme_copy()[locale]
    # A site with no live chat and no approved answer is a showcase (ADR-122).
    chat_label = copy["chat" if askable else "browse"]
    card_url = quote(f"{pages_url}card-light-{locale}.gif", safe=":/%~-")
    destination = quote(pages_url, safe=":/%~-")
    # Blank lines let GitHub parse the linked image inside the fixed centering block.
    owner = _alt_text(profile.display_name)
    content = (
        '<div align="center">\n\n'
        f"[![{owner} · {chat_label}](<{card_url}>)](<{destination}>)\n\n"
        "</div>\n"
    ).encode()
    if len(content) > MAX_README_BYTES:
        raise SiteExportError("SHARING_EXPORT_TOO_LARGE")
    return content
