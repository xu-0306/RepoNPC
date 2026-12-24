"""Persisted Pages configuration and owner-triggered publication checks."""

from __future__ import annotations

import base64
import hashlib
import json
import sqlite3
import time
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from pydantic import ValidationError

from reponpc.admin.faq import FaqError, ReviewedFaq
from reponpc.admin.scene import AdminSceneService, SceneServiceError
from reponpc.api.visitor_gateway import VisitorGateway, _pages_origin
from reponpc.bundles.manager import BundleManager
from reponpc.config.environment import _canonical_origin
from reponpc.config.models import Locale
from reponpc.i18n.plan import require_enabled
from reponpc.indexing.public_profile import LocalizedPublicProfile
from reponpc.runtime.database import RuntimeDatabase, RuntimeDatabaseError
from reponpc.sharing.export import build_site_files
from reponpc.sharing.manifest import (
    MANIFEST_NAME,
    SiteExportError,
    canonical_json_bytes,
    pages_target,
    parse_manifest,
)
from reponpc.sharing.pages_transport import fetch_pages_resource
from reponpc.sharing.readme import MAX_README_BYTES, render_profile_readme

_MAX_MANIFEST_BYTES = 4 * 1024 * 1024
_MAX_ENTRANCE_BYTES = 1024 * 1024
_VERIFY_DEADLINE_SECONDS = 30


class PagesSharingService:
    """Store only Pages configuration and the latest owner-triggered verification."""

    def __init__(
        self,
        *,
        database: RuntimeDatabase,
        faq: ReviewedFaq,
        scene_service: AdminSceneService,
        gateway_supplier: Callable[[], VisitorGateway | None],
    ) -> None:
        if faq.bundles is not scene_service.manager:
            raise ValueError("sharing sources must use one bundle manager")
        self.database = database
        self.faq = faq
        self.scene_service = scene_service
        self.manager: BundleManager = faq.bundles
        self.gateway_supplier = gateway_supplier

    def state(self) -> dict[str, object]:
        row = self._row()
        pages_url = row["pages_url"]
        verified = bool(
            isinstance(pages_url, str)
            and row["verified_pages_url"] == pages_url
            and row["verified_content_sha256"] is not None
            and row["verified_at"] is not None
        )
        return {
            "pages_url": pages_url,
            "pages_origin": (
                _validated_target(pages_url).origin if isinstance(pages_url, str) else None
            ),
            "live_chat_origin": self._gateway_origins()[0],
            "configured": pages_url is not None,
            "verified": verified,
            "verified_at": row["verified_at"] if verified else None,
            "verified_content_sha256": (row["verified_content_sha256"] if verified else None),
        }

    def configure_pages(self, *, pages_url: str) -> dict[str, object]:
        pages_origin = self._current_origins(pages_url)[1]
        target = _validated_target(pages_url, pages_origin)
        try:
            with self.database.connection() as connection:
                connection.execute("BEGIN IMMEDIATE")
                row = connection.execute(
                    "SELECT pages_url FROM pages_sharing_state WHERE singleton_id=1"
                ).fetchone()
                if row is None:
                    raise SiteExportError("SHARING_EXPORT_UNAVAILABLE")
                if row["pages_url"] != target.url:
                    connection.execute(
                        "UPDATE pages_sharing_state SET pages_url=?, "
                        "verified_pages_url=NULL, verified_content_sha256=NULL, "
                        "verified_at=NULL WHERE singleton_id=1",
                        (target.url,),
                    )
                connection.commit()
        except SiteExportError:
            raise
        except OSError, sqlite3.Error, RuntimeDatabaseError:
            raise SiteExportError("SHARING_EXPORT_UNAVAILABLE") from None
        return self.state()

    def verify(self, *, web_dist: Path) -> dict[str, object]:
        row = self._row()
        pages_url = row["pages_url"]
        if not isinstance(pages_url, str):
            raise SiteExportError("SHARING_CONFIGURATION_INVALID")
        gateway_origin, pages_origin = self._current_origins()
        target = _validated_target(pages_url, pages_origin)
        if target.url != pages_url:
            raise SiteExportError("SHARING_CONFIGURATION_INVALID")
        try:
            _files, expected_manifest = build_site_files(
                faq=self.faq,
                scene_service=self.scene_service,
                web_dist=web_dist,
                pages_url=pages_url,
                gateway_origin=gateway_origin,
                pages_origin=pages_origin,
                origins_supplier=self.current_origins,
            )
            manifest_content = canonical_json_bytes(expected_manifest) + b"\n"
            manifest_url = f"{target.origin}{target.base_path}{MANIFEST_NAME}"
            deadline = time.monotonic() + _VERIFY_DEADLINE_SECONDS
            entrance = fetch_pages_resource(
                target.url,
                pages_origin=target.origin,
                deadline=deadline,
                max_response_bytes=_MAX_ENTRANCE_BYTES,
            )
            remote_manifest = fetch_pages_resource(
                manifest_url,
                pages_origin=target.origin,
                deadline=deadline,
                max_response_bytes=_MAX_MANIFEST_BYTES,
            )
            if not _responses_match(
                entrance,
                remote_manifest,
                manifest_content=manifest_content,
                expected=expected_manifest,
            ):
                raise SiteExportError("SHARING_VERIFICATION_FAILED")
            # The entry page alone can match while uploaded files are missing (ADR-133).
            for entry in expected_manifest["files"]:
                if entry["path"] == "index.html":
                    continue
                response = fetch_pages_resource(
                    f"{target.origin}{target.base_path}{entry['path']}",
                    pages_origin=target.origin,
                    deadline=deadline,
                    max_response_bytes=max(1, entry["size"]),
                )
                if (
                    response.status != 200
                    or hashlib.sha256(response.body).hexdigest() != entry["sha256"]
                ):
                    raise SiteExportError("SHARING_VERIFICATION_FAILED")
            if self.current_origins() != (gateway_origin, pages_origin):
                raise SiteExportError("SHARING_CONFLICT")
        except SiteExportError:
            self._clear_verification()
            raise
        except OSError, ValueError, UnicodeError, FaqError, SceneServiceError:
            self._clear_verification()
            raise SiteExportError("SHARING_VERIFICATION_UNAVAILABLE") from None

        try:
            with self.database.connection() as connection:
                connection.execute("BEGIN IMMEDIATE")
                result = connection.execute(
                    "UPDATE pages_sharing_state SET verified_pages_url=?, "
                    "verified_content_sha256=?, verified_at=? "
                    "WHERE singleton_id=1 AND pages_url=?",
                    (pages_url, expected_manifest["content_sha256"], _timestamp(), pages_url),
                )
                if result.rowcount != 1:
                    connection.rollback()
                    raise SiteExportError("SHARING_CONFLICT")
                connection.commit()
        except SiteExportError:
            raise
        except OSError, sqlite3.Error, RuntimeDatabaseError:
            raise SiteExportError("SHARING_CONFLICT") from None
        return self.state()

    def current_origins(self) -> tuple[str | None, str]:
        return self._current_origins()

    def preview_readme(self, *, web_dist: Path, locale: Locale) -> dict[str, object]:
        """Render the applied public snapshot locally, without a network destination."""
        with self.faq.bundles.acquire() as index:
            require_enabled(locale, index.locales.supported)
        # Only the manifest builder needs an origin; it is never fetched or returned.
        files, manifest = build_site_files(
            faq=self.faq,
            scene_service=self.scene_service,
            web_dist=web_dist,
            pages_url="https://local-preview.github.io/",
            pages_origin="https://local-preview.github.io",
            gateway_origin=None,
        )
        document = _readme_document(files, locale)
        label = {
            "zh-TW": "本機預覽・尚未上線",
            "zh-CN": "本机预览・尚未上线",
            "en": "Local preview · not published",
            "es": "Vista previa local · sin publicar",
        }[locale]
        content = render_profile_readme(
            document,
            pages_url="./",
            locale=locale,
            askable=_askable(files, locale, self._gateway_origins()[0]),
        )
        markdown = f"> {label}\n\n" + content.decode("utf-8")
        if len(markdown.encode("utf-8")) > MAX_README_BYTES:
            raise SiteExportError("SHARING_EXPORT_TOO_LARGE")
        return {
            "label": label,
            "local_preview": True,
            "markdown": markdown,
            "card_png_base64": base64.b64encode(files[f"card-light-{locale}.png"]).decode("ascii"),
            "bundle_id": manifest["bundle_id"],
        }

    def readme(self, *, web_dist: Path, locale: Locale) -> bytes:
        with self.faq.bundles.acquire() as index:
            require_enabled(locale, index.locales.supported)
        state = self.state()
        if not state["verified"] or not isinstance(state["pages_url"], str):
            raise SiteExportError("SHARING_CONFLICT")
        pages_url = state["pages_url"]
        gateway_origin, pages_origin = self.current_origins()
        target = _validated_target(pages_url, pages_origin)
        arguments: dict[str, Any] = {
            "faq": self.faq,
            "scene_service": self.scene_service,
            "web_dist": web_dist,
            "pages_url": pages_url,
            "gateway_origin": gateway_origin,
            "pages_origin": pages_origin,
            "origins_supplier": self.current_origins,
        }
        files, manifest = build_site_files(**arguments)
        if manifest["content_sha256"] != state["verified_content_sha256"]:
            raise SiteExportError("SHARING_CONFLICT")
        card_path = f"card-light-{locale}.gif"
        try:
            card = files[card_path]
            document = _readme_document(files, locale)
        except KeyError, TypeError, ValueError, ValidationError:
            raise SiteExportError("SHARING_EXPORT_INVALID") from None
        remote = fetch_pages_resource(
            f"{target.url}{card_path}",
            pages_origin=target.origin,
            deadline=time.monotonic() + _VERIFY_DEADLINE_SECONDS,
            max_response_bytes=len(card),
        )
        kind = str(remote.headers.get("content-type", "")).split(";", 1)[0].strip().casefold()
        if remote.status != 200 or kind != "image/gif" or remote.body != card:
            raise SiteExportError("SHARING_VERIFICATION_FAILED")
        # Do not mix a changed local snapshot or Pages receipt with the checked image.
        if self.state() != state:
            raise SiteExportError("SHARING_CONFLICT")
        _latest_files, latest_manifest = build_site_files(**arguments)
        if latest_manifest != manifest or self.state() != state:
            raise SiteExportError("SHARING_CONFLICT")
        return render_profile_readme(
            document,
            pages_url=target.url,
            locale=locale,
            askable=_askable(files, locale, gateway_origin),
        )

    def _clear_verification(self) -> None:
        try:
            with self.database.connection() as connection:
                connection.execute(
                    "UPDATE pages_sharing_state SET verified_pages_url=NULL, "
                    "verified_content_sha256=NULL, verified_at=NULL WHERE singleton_id=1"
                )
                connection.commit()
        except OSError, sqlite3.Error:
            return

    def _row(self) -> sqlite3.Row:
        try:
            with self.database.connection() as connection:
                row = connection.execute(
                    "SELECT * FROM pages_sharing_state WHERE singleton_id=1"
                ).fetchone()
            if row is None:
                raise SiteExportError("SHARING_EXPORT_UNAVAILABLE")
            return row
        except SiteExportError:
            raise
        except OSError, sqlite3.Error, RuntimeDatabaseError:
            raise SiteExportError("SHARING_EXPORT_UNAVAILABLE") from None

    def _current_origins(self, pages_url: str | None = None) -> tuple[str | None, str]:
        pages_url = self._row()["pages_url"] if pages_url is None else pages_url
        if not isinstance(pages_url, str):
            raise SiteExportError("SHARING_CONFIGURATION_INVALID")
        target = _validated_target(pages_url)
        gateway_origin, configured_pages = self._gateway_origins()
        if configured_pages is not None and configured_pages != target.origin:
            raise SiteExportError("SHARING_CONFIGURATION_INVALID")
        return gateway_origin, target.origin

    def _gateway_origins(self) -> tuple[str | None, str | None]:
        gateway = self.gateway_supplier()
        if gateway is None:
            return None, None
        try:
            value = gateway.snapshot()
        except Exception:
            raise SiteExportError("SHARING_CONFIGURATION_INVALID") from None
        if not isinstance(value, dict):
            raise SiteExportError("SHARING_CONFIGURATION_INVALID")
        gateway_origin = value.get("gateway_origin")
        pages_origin = value.get("pages_origin")
        normalized_gateway = (
            _canonical_origin(gateway_origin, https_only=True)
            if isinstance(gateway_origin, str)
            else None
        )
        normalized_pages = _pages_origin(pages_origin) if isinstance(pages_origin, str) else None
        if (
            (gateway_origin is not None and normalized_gateway is None)
            or normalized_gateway != gateway_origin
            or (pages_origin is not None and normalized_pages is None)
            or normalized_pages != pages_origin
        ):
            raise SiteExportError("SHARING_CONFIGURATION_INVALID")
        return normalized_gateway, normalized_pages


def _askable(files: dict[str, bytes], locale: Locale, gateway_origin: str | None) -> bool:
    # build_site_files wrote the FAQ file from approved rows only.
    return gateway_origin is not None or bool(json.loads(files[f"faq-{locale}.json"])["entries"])


def _readme_document(files: dict[str, bytes], locale: Locale) -> LocalizedPublicProfile:
    try:
        profile = json.loads(files[f"profile-{locale}.json"])
        return LocalizedPublicProfile.model_validate(
            {field: profile[field] for field in ("profile", "repositories", "suggested_questions")}
        )
    except KeyError, TypeError, ValueError, ValidationError:
        raise SiteExportError("SHARING_EXPORT_INVALID") from None


def _validated_target(value: str, origin: str | None = None):
    if any(character.isspace() or ord(character) < 32 for character in value):
        raise SiteExportError("SHARING_CONFIGURATION_INVALID")
    if origin is None:
        try:
            parsed = urlsplit(value)
        except ValueError:
            raise SiteExportError("SHARING_CONFIGURATION_INVALID") from None
        origin = _pages_origin(f"{parsed.scheme}://{parsed.netloc}")
    return pages_target(value, origin)


def _responses_match(
    entrance: Any,
    remote_manifest: Any,
    *,
    manifest_content: bytes,
    expected: dict[str, Any],
) -> bool:
    if entrance.status != 200 or remote_manifest.status != 200:
        return False
    entrance_type = (
        str(entrance.headers.get("content-type", "")).split(";", 1)[0].strip().casefold()
    )
    if entrance_type != "text/html":
        return False
    manifest_content_type = (
        str(remote_manifest.headers.get("content-type", "")).split(";", 1)[0].strip().casefold()
    )
    if manifest_content_type not in {"application/json", "text/json"}:
        return False
    if remote_manifest.body != manifest_content:
        return False
    try:
        remote = parse_manifest(remote_manifest.body)
    except SiteExportError:
        return False
    if remote != expected:
        return False
    entrance_record = next(
        (entry for entry in expected["files"] if entry["path"] == "index.html"), None
    )
    if not isinstance(entrance_record, dict):
        return False
    return (
        len(entrance.body) == entrance_record["size"]
        and hashlib.sha256(entrance.body).hexdigest() == entrance_record["sha256"]
    )


def _timestamp() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")
