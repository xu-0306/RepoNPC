"""Deterministic ``tar.zst`` production and fail-closed staged verification."""

from __future__ import annotations

import hashlib
import io
import json
import os
import re
import shutil
import stat
import tarfile
import tempfile
from collections.abc import Iterable
from contextlib import suppress
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Final

from PIL import Image

from reponpc.bundles.index_reader import IndexReadError, ReadOnlyIndex
from reponpc.bundles.manifest import (
    BundleManifest,
    FileDigest,
    ManifestError,
    compatible_application,
    parse_bundle_manifest,
)
from reponpc.cards.assets import validate_sprite
from reponpc.indexing.build_files import replace_or_unlink
from reponpc.indexing.index_database import IndexBuildResult
from reponpc.indexing.public_profile import (
    PublicProfileError,
    parse_public_profile_bytes,
    validate_public_profile_metadata,
)
from reponpc.indexing.sources import EmbeddingIdentity, ResolvedConfiguration, ResolvedRepository
from reponpc.scene.images import SceneImageError, validate_scene_image
from reponpc.scene.resolve import _average_edge_color, validate_npc_separation

APPLICATION_VERSION: Final = "0.1.0"
ARCHIVE_FILE_LIMIT: Final = 64
_SCENE_PATH_RE: Final = re.compile(r"^public/scene/([0-9a-f]{64})\.(png|webp)$")


def card_variant_paths(locales: Iterable[str]) -> tuple[str, ...]:
    tags = tuple(locales)
    return tuple(
        f"public/card-{theme}-{locale}.{extension}"
        for theme in ("light", "dark")
        for locale in tags
        for extension in ("svg", "gif", "png")
    )


def required_payload_paths(locales: Iterable[str]) -> frozenset[str]:
    return frozenset(
        {
            "index.sqlite",
            "public/profile.json",
            "public/character.png",
            *card_variant_paths(locales),
        }
    )


class BundleError(RuntimeError):
    """A safe bundle failure code; values/paths must stay out of public output."""

    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__("bundle validation failed")


@dataclass(frozen=True, slots=True)
class BuiltBundle:
    """The immutable archive and manifest produced by the index side."""

    archive_path: Path
    manifest: BundleManifest
    archive_sha256: str
    archive_size: int


@dataclass(slots=True)
class VerifiedBundle:
    """A staged candidate with a read-only verified index handle."""

    directory: Path
    manifest: BundleManifest
    index: ReadOnlyIndex

    def close(self) -> None:
        self.index.close()


def build_bundle(
    *,
    index_result: IndexBuildResult,
    configuration_source: ResolvedConfiguration,
    repositories: tuple[ResolvedRepository, ...],
    bundle_id: str,
    built_at: datetime,
    public_files: dict[str, bytes],
    output_path: Path,
    application_minimum: str = APPLICATION_VERSION,
    application_maximum_exclusive: str = "0.2.0",
) -> BuiltBundle:
    """Build one deterministic archive from an integrity-checked index and assets."""

    index_path = Path(index_result.database_path)
    index_size = _validate_build_inputs(index_path, public_files)
    try:
        index_sha256 = _file_sha256(index_path)
    except OSError as exc:
        raise BundleError("bundle_payload_invalid") from exc
    files = tuple(
        sorted(
            (
                FileDigest(path="index.sqlite", size=index_size, sha256=index_sha256),
                *(
                    FileDigest(path=path, size=len(payload), sha256=_sha256(payload))
                    for path, payload in public_files.items()
                ),
            ),
            key=lambda item: item.path,
        )
    )
    manifest = BundleManifest(
        bundle_id=bundle_id,
        built_at=built_at.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z"),
        application_minimum=application_minimum,
        application_maximum_exclusive=application_maximum_exclusive,
        config_repository=configuration_source.repository_slug,
        config_commit_sha=configuration_source.commit_sha,
        config_path=configuration_source.path,
        config_sha256=_sha256(configuration_source.content.encode("utf-8")),
        repositories=tuple(
            (item.slug, item.commit_sha) for item in sorted(repositories, key=lambda x: x.slug)
        ),
        embedding=index_result.embedding,
        statistics=(
            ("evidence_records", index_result.evidence_count),
            ("repositories", index_result.repository_count),
            ("sources", index_result.source_count),
        ),
        files=files,
    )
    _validate_public_profile_payload(public_files["public/profile.json"], manifest)
    manifest_bytes = manifest.canonical_bytes()
    checksums = {
        "manifest.json": _sha256(manifest_bytes),
        **{item.path: item.sha256 for item in files},
    }
    small_archive_contents = {
        "manifest.json": manifest_bytes,
        "checksums.sha256": _checksum_bytes(checksums),
        **public_files,
    }
    output_path = Path(output_path)
    if output_path.name != f"reponpc-index-{bundle_id}.tar.zst":
        raise BundleError("bundle_filename_invalid")
    temporary: Path | None = None
    try:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        temporary = _temporary_path(output_path)
        with tarfile.open(temporary, "w:zst", format=tarfile.PAX_FORMAT) as archive:
            for path in sorted({"index.sqlite", *small_archive_contents}):
                member = tarfile.TarInfo(path)
                member.mode = 0o644
                member.mtime = 0
                member.uid = 0
                member.gid = 0
                member.uname = ""
                member.gname = ""
                if path == "index.sqlite":
                    member.size = index_size
                    with index_path.open("rb") as source:
                        archive.addfile(member, source)
                else:
                    data = small_archive_contents[path]
                    member.size = len(data)
                    archive.addfile(member, io.BytesIO(data))
        archive_sha256 = _file_sha256(temporary)
        archive_size = temporary.stat().st_size
        replace_or_unlink(lambda: os.replace(temporary, output_path), "replace_archive")
    except (OSError, tarfile.TarError) as exc:
        if temporary is not None:
            _remove_temporary(temporary)
        raise BundleError("bundle_archive_write_failed") from exc
    return BuiltBundle(
        archive_path=output_path,
        manifest=manifest,
        archive_sha256=archive_sha256,
        archive_size=archive_size,
    )


def verify_bundle_archive(
    *,
    archive_path: Path,
    staging_directory: Path,
    expected_outer_sha256: str,
    expected_embedding: EmbeddingIdentity,
    max_bundle_bytes: int,
    application_version: str = APPLICATION_VERSION,
) -> VerifiedBundle:
    """Verify outer bytes, safe members, internal checksums, assets, and index smoke."""

    archive_path = Path(archive_path)
    if (
        not archive_path.is_file()
        or archive_path.stat().st_size <= 0
        or archive_path.stat().st_size > max_bundle_bytes
        or _file_sha256(archive_path) != expected_outer_sha256
    ):
        raise BundleError("bundle_outer_checksum_invalid")
    staging_directory = Path(staging_directory)
    if staging_directory.exists():
        raise BundleError("bundle_staging_not_empty")
    staging_directory.mkdir(parents=True, exist_ok=False)
    try:
        _stage_safe_members(archive_path, staging_directory, max_bundle_bytes)
        manifest = parse_bundle_manifest((staging_directory / "manifest.json").read_bytes())
        if not compatible_application(manifest, application_version):
            raise BundleError("bundle_application_incompatible")
        if manifest.embedding != expected_embedding:
            raise BundleError("bundle_embedding_incompatible")
        _verify_layout_and_checksums(staging_directory, manifest)
        _verify_public_assets(staging_directory, manifest)
        try:
            index = ReadOnlyIndex.open(
                staging_directory / "index.sqlite", expected_embedding=expected_embedding
            )
        except IndexReadError as exc:
            raise BundleError("bundle_index_invalid") from exc
        try:
            _verify_index_profile(index, staging_directory, manifest)
        except BundleError, IndexReadError:
            index.close()
            raise
        if not index.lexical_smoke_test():
            index.close()
            raise BundleError("bundle_smoke_query_failed")
        return VerifiedBundle(directory=staging_directory, manifest=manifest, index=index)
    except BundleError, ManifestError:
        shutil.rmtree(staging_directory, ignore_errors=True)
        raise
    except (OSError, tarfile.TarError, ValueError, json.JSONDecodeError) as exc:
        shutil.rmtree(staging_directory, ignore_errors=True)
        raise BundleError("bundle_validation_failed") from exc


def verify_retained_bundle_directory(
    *,
    directory: Path,
    expected_embedding: EmbeddingIdentity,
    application_version: str = APPLICATION_VERSION,
) -> VerifiedBundle:
    """Re-verify a retained immutable bundle before it becomes live again.

    Retained bundles have already passed outer-archive verification before they
    were stored.  A restart or pin must nevertheless repeat every verification
    which remains meaningful for the extracted immutable layout, rather than
    trusting a directory merely because its name appears in runtime state.
    """

    directory = Path(directory)
    try:
        manifest = parse_bundle_manifest((directory / "manifest.json").read_bytes())
        if not compatible_application(manifest, application_version):
            raise BundleError("bundle_application_incompatible")
        if manifest.embedding != expected_embedding:
            raise BundleError("bundle_embedding_incompatible")
        _verify_layout_and_checksums(directory, manifest)
        _verify_public_assets(directory, manifest)
        try:
            index = ReadOnlyIndex.open(
                directory / "index.sqlite", expected_embedding=expected_embedding
            )
        except IndexReadError as exc:
            raise BundleError("bundle_index_invalid") from exc
        try:
            _verify_index_profile(index, directory, manifest)
        except BundleError, IndexReadError:
            index.close()
            raise
        if not index.lexical_smoke_test():
            index.close()
            raise BundleError("bundle_smoke_query_failed")
        return VerifiedBundle(directory=directory, manifest=manifest, index=index)
    except BundleError, ManifestError:
        raise
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        raise BundleError("bundle_validation_failed") from exc


def _verify_index_profile(index: ReadOnlyIndex, directory: Path, manifest: BundleManifest) -> None:
    document = parse_public_profile_bytes((directory / "public/profile.json").read_bytes())
    if index.index_schema_version != manifest.index_schema_version or (
        tuple(document.locales) != index.locales.supported
        if document.schema_version == 2
        else set(document.locales) != set(index.locales.supported)
    ):
        raise BundleError("bundle_profile_invalid")
    try:
        index.validate_repository_summaries(
            {
                locale: {
                    repository.slug: repository.summary for repository in localized.repositories
                }
                for locale, localized in document.locales.items()
            }
        )
    except IndexReadError as exc:
        raise BundleError("bundle_index_invalid") from exc


def _validate_build_inputs(index_path: Path, public_files: dict[str, bytes]) -> int:
    try:
        index_stat = index_path.stat()
    except OSError as exc:
        raise BundleError("bundle_payload_invalid") from exc
    if not stat.S_ISREG(index_stat.st_mode) or index_stat.st_size <= 0:
        raise BundleError("bundle_payload_invalid")
    try:
        document = parse_public_profile_bytes(public_files["public/profile.json"])
    except (KeyError, PublicProfileError) as exc:
        raise BundleError("bundle_profile_invalid") from exc
    base_paths = required_payload_paths(document.locales) - {"index.sqlite"}
    if (
        not base_paths.issubset(public_files)
        or not _scene_file_matches_profile(public_files["public/profile.json"], public_files)
        or any(
            path not in base_paths and _SCENE_PATH_RE.fullmatch(path) is None
            for path in public_files
        )
    ):
        raise BundleError("bundle_payload_layout_invalid")
    if any(not isinstance(value, bytes) or not value for value in public_files.values()):
        raise BundleError("bundle_payload_invalid")
    return index_stat.st_size


def _remove_temporary(path: Path) -> None:
    with suppress(OSError):
        replace_or_unlink(lambda: path.unlink(missing_ok=True), "remove_temp")


def _stage_safe_members(archive_path: Path, staging: Path, max_size: int) -> None:
    with tarfile.open(archive_path, "r:zst") as archive:
        members = archive.getmembers()
        names = [member.name for member in members]
        if len(members) > ARCHIVE_FILE_LIMIT or len(names) != len(set(names)):
            raise BundleError("bundle_member_count_invalid")
        total_size = 0
        for member in members:
            if not member.isreg() or not _safe_member_name(member.name):
                raise BundleError("bundle_member_unsafe")
            total_size += member.size
            if member.size < 0 or total_size > max_size:
                raise BundleError("bundle_uncompressed_size_invalid")
        for member in members:
            source = archive.extractfile(member)
            if source is None:
                raise BundleError("bundle_member_unreadable")
            target = staging / member.name
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as destination:
                shutil.copyfileobj(source, destination, length=64 * 1024)


def _verify_layout_and_checksums(staging: Path, manifest: BundleManifest) -> None:
    expected_paths = {"manifest.json", "checksums.sha256", *(item.path for item in manifest.files)}
    actual_paths = {
        path.relative_to(staging).as_posix() for path in staging.rglob("*") if path.is_file()
    }
    if actual_paths != expected_paths:
        raise BundleError("bundle_layout_invalid")
    checksums = _parse_checksums((staging / "checksums.sha256").read_bytes())
    expected_checksums = {
        "manifest.json": _sha256((staging / "manifest.json").read_bytes()),
        **{item.path: item.sha256 for item in manifest.files},
    }
    if checksums != expected_checksums:
        raise BundleError("bundle_internal_checksum_invalid")
    for item in manifest.files:
        payload_path = staging / item.path
        if payload_path.stat().st_size != item.size or _file_sha256(payload_path) != item.sha256:
            raise BundleError("bundle_payload_checksum_invalid")
    if not _manifest_paths_match_profile(staging, manifest):
        raise BundleError("bundle_layout_invalid")


def _verify_public_assets(staging: Path, manifest: BundleManifest) -> None:
    try:
        profile_bytes = (staging / "public/profile.json").read_bytes()
        _validate_public_profile_payload(profile_bytes, manifest)
    except (OSError, PublicProfileError) as exc:
        raise BundleError("bundle_profile_invalid") from exc
    character_bytes = (staging / "public/character.png").read_bytes()
    try:
        character = validate_sprite(character_bytes)
        if character.content != character_bytes:
            raise ValueError("public sprite is not canonical")
    except ValueError as exc:
        raise BundleError("bundle_character_invalid") from exc
    document = parse_public_profile_bytes(profile_bytes)
    scene = document.character.scene
    scene_paths = [
        path for path in (item.path for item in manifest.files) if path.startswith("public/scene/")
    ]
    if scene is None or scene.background_url is None:
        if scene_paths:
            raise BundleError("bundle_scene_layout_invalid")
    else:
        if len(scene_paths) != 1:
            raise BundleError("bundle_scene_layout_invalid")
        path = scene_paths[0]
        match = _SCENE_PATH_RE.fullmatch(path)
        if match is None:
            raise BundleError("bundle_scene_layout_invalid")
        try:
            canonical = validate_scene_image(
                (staging / path).read_bytes(), filename=f"background.{match.group(2)}"
            )
        except SceneImageError as exc:
            raise BundleError("bundle_scene_invalid") from exc
        if (
            canonical.sha256 != match.group(1)
            or canonical.format != match.group(2)
            or canonical.content != (staging / path).read_bytes()
        ):
            raise BundleError("bundle_scene_invalid")
    try:
        with Image.open(io.BytesIO(character_bytes)) as image:
            edge = _average_edge_color(image.convert("RGBA"))
        if scene is not None:
            try:
                validate_npc_separation(scene, edge)
            except ValueError:
                raise BundleError("bundle_scene_stage_invalid") from None
    except (OSError, ValueError) as exc:
        raise BundleError("bundle_character_invalid") from exc
    for path in card_variant_paths(document.locales):
        payload = (staging / path).read_bytes()
        if not payload:
            raise BundleError("bundle_card_invalid")
        if path.endswith(".svg") and not payload.lstrip().startswith(b"<svg"):
            raise BundleError("bundle_card_invalid")


def _validate_public_profile_payload(payload: bytes, manifest: BundleManifest) -> None:
    try:
        document = parse_public_profile_bytes(payload)
        statistics = dict(manifest.statistics)
        validate_public_profile_metadata(
            document,
            index_version=manifest.bundle_id,
            built_at=manifest.built_at,
            repository_count=statistics["repositories"],
        )
    except (KeyError, PublicProfileError) as exc:
        raise BundleError("bundle_profile_invalid") from exc


def _scene_file_matches_profile(payload: bytes, public_files: dict[str, bytes]) -> bool:
    try:
        scene = parse_public_profile_bytes(payload).character.scene
    except PublicProfileError:
        return False
    names = [path for path in public_files if path.startswith("public/scene/")]
    if scene is None or scene.background_url is None:
        return not names
    if len(names) != 1:
        return False
    match = _SCENE_PATH_RE.fullmatch(names[0])
    if match is None:
        return False
    try:
        canonical = validate_scene_image(
            public_files[names[0]], filename=f"background.{match.group(2)}"
        )
    except SceneImageError:
        return False
    return (
        canonical.sha256 == match.group(1)
        and canonical.format == match.group(2)
        and canonical.content == public_files[names[0]]
    )


def _manifest_paths_match_profile(staging: Path, manifest: BundleManifest) -> bool:
    paths = {item.path for item in manifest.files}
    try:
        document = parse_public_profile_bytes((staging / "public/profile.json").read_bytes())
    except OSError, PublicProfileError:
        return False
    base = required_payload_paths(document.locales)
    if not base.issubset(paths):
        return False
    scene_paths = paths - base
    if len(scene_paths) > 1 or any(_SCENE_PATH_RE.fullmatch(path) is None for path in scene_paths):
        return False
    scene = document.character.scene
    return bool(scene is not None and scene.background_url is not None) == bool(scene_paths)


def _safe_member_name(name: str) -> bool:
    parts = name.split("/")
    return (
        bool(name)
        and not name.startswith("/")
        and "\\" not in name
        and ":" not in name
        and all(part not in {"", ".", ".."} for part in parts)
    )


def _checksum_bytes(checksums: dict[str, str]) -> bytes:
    return "".join(f"{digest}  {path}\n" for path, digest in sorted(checksums.items())).encode(
        "ascii"
    )


def _parse_checksums(value: bytes) -> dict[str, str]:
    try:
        lines = value.decode("ascii").splitlines()
    except UnicodeDecodeError as exc:
        raise BundleError("bundle_checksums_invalid") from exc
    parsed: dict[str, str] = {}
    for line in lines:
        parts = line.split("  ", maxsplit=1)
        if len(parts) != 2 or len(parts[0]) != 64 or not _safe_member_name(parts[1]):
            raise BundleError("bundle_checksums_invalid")
        if parts[1] in parsed or any(character not in "0123456789abcdef" for character in parts[0]):
            raise BundleError("bundle_checksums_invalid")
        parsed[parts[1]] = parts[0]
    return parsed


def _temporary_path(output_path: Path) -> Path:
    with tempfile.NamedTemporaryFile(
        prefix=f".{output_path.name}.",
        suffix=".tmp",
        dir=output_path.parent,
        delete=False,
    ) as handle:
        return Path(handle.name)


def _sha256(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def _file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        while chunk := source.read(64 * 1024):
            digest.update(chunk)
    return digest.hexdigest()
