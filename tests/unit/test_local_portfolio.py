from __future__ import annotations

import base64
import hashlib
import io
import json
from pathlib import Path

import pytest
import yaml
from PIL import Image

import reponpc.admin.local_portfolio as local_portfolio
from reponpc.admin.local_portfolio import (
    LocalPortfolioDraft,
    LocalPortfolioError,
    LocalPortfolioStore,
    apply_character,
)
from reponpc.cards.assets import HARD_MAX_BYTES, validate_sprite
from reponpc.config.models import MAX_CONFIG_BYTES

FIXTURE = Path(__file__).parents[1] / "fixtures" / "phase2" / "reponpc.yml"


def _builtin_content() -> str:
    return FIXTURE.read_text(encoding="utf-8")


def _custom_content() -> str:
    values = yaml.safe_load(_builtin_content())
    values["character"]["mode"] = "custom"
    values["character"].pop("builtin")
    values["character"]["custom"] = {"sprite_path": "assets/character/fixture.png"}
    values["character"]["revision"] = 2
    return yaml.safe_dump(values, allow_unicode=True, sort_keys=False)


def _sprite_base64() -> str:
    image = Image.new("RGBA", (256, 448), (0, 0, 0, 0))
    pixels = image.load()
    for row in range(7):
        for column in range(4):
            pixels[column * 64, row * 64] = (255, 0, 0, 255)
    output = io.BytesIO()
    image.save(output, format="PNG")
    return base64.b64encode(output.getvalue()).decode("ascii")


def _store_path(root: Path) -> Path:
    return root / "local-portfolio" / "draft.json"


def test_builtin_save_read_and_exact_shape(tmp_path: Path) -> None:
    store = LocalPortfolioStore(tmp_path)

    draft = store.save(
        content=_builtin_content(),
        sprite_base64=None,
        expected_revision=None,
    )

    assert isinstance(draft, LocalPortfolioDraft)
    assert draft.sprite_base64 is None
    assert set(draft.as_dict()) == {"content", "sprite_base64", "revision"}
    assert store.read() == draft
    assert LocalPortfolioStore(tmp_path).read() == draft


def test_custom_save_canonicalises_sprite_and_round_trips(tmp_path: Path) -> None:
    store = LocalPortfolioStore(tmp_path)
    content = _custom_content()
    sprite = _sprite_base64()

    draft = store.save(
        content=content,
        sprite_base64=sprite,
        expected_revision=None,
    )

    canonical = validate_sprite(base64.b64decode(sprite), max_bytes=HARD_MAX_BYTES).content
    assert draft.sprite_base64 == base64.b64encode(canonical).decode("ascii")
    assert draft.sprite_base64 != sprite
    assert store.read() == draft
    assert _store_path(tmp_path).exists()
    assert sorted(path.name for path in _store_path(tmp_path).parent.iterdir()) == ["draft.json"]


def test_builtin_and_custom_sprite_requirements_are_enforced(tmp_path: Path) -> None:
    store = LocalPortfolioStore(tmp_path)

    with pytest.raises(LocalPortfolioError) as forbidden:
        store.save(
            content=_builtin_content(),
            sprite_base64=_sprite_base64(),
            expected_revision=None,
        )
    assert forbidden.value.code == "PORTFOLIO_INVALID"

    with pytest.raises(LocalPortfolioError) as required:
        store.save(
            content=_custom_content(),
            sprite_base64=None,
            expected_revision=None,
        )
    assert required.value.code == "PORTFOLIO_ASSET_REQUIRED"


def test_compare_and_swap_rejects_stale_revision(tmp_path: Path) -> None:
    store = LocalPortfolioStore(tmp_path)
    first = store.save(
        content=_builtin_content(),
        sprite_base64=None,
        expected_revision=None,
    )

    changed = _builtin_content().replace("Fixture Developer", "Changed Developer")
    with pytest.raises(LocalPortfolioError) as conflict:
        store.save(
            content=changed,
            sprite_base64=None,
            expected_revision="0" * 64,
        )
    assert conflict.value.code == "PORTFOLIO_CONFLICT"
    assert store.read() == first


def test_corrupt_json_and_revision_are_rejected_without_content_in_error(
    tmp_path: Path,
) -> None:
    path = _store_path(tmp_path)
    path.parent.mkdir(parents=True)
    path.write_text("{not-json", encoding="utf-8")

    with pytest.raises(LocalPortfolioError) as malformed:
        LocalPortfolioStore(tmp_path).read()
    assert malformed.value.code == "PORTFOLIO_CORRUPT"
    assert "not-json" not in str(malformed.value)
    assert str(tmp_path) not in str(malformed.value)

    path.unlink()
    store = LocalPortfolioStore(tmp_path)
    draft = store.save(
        content=_builtin_content(),
        sprite_base64=None,
        expected_revision=None,
    )
    payload = draft.as_dict()
    payload["revision"] = "0" * 64
    path.write_text(json.dumps(payload), encoding="utf-8")
    with pytest.raises(LocalPortfolioError) as wrong_revision:
        store.read()
    assert wrong_revision.value.code == "PORTFOLIO_CORRUPT"


def test_oversized_persisted_file_is_rejected_before_reading_bytes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    path = _store_path(tmp_path)
    path.parent.mkdir(parents=True)
    with path.open("wb") as stream:
        stream.seek(local_portfolio._JSON_MAX_BYTES)
        stream.write(b"x")

    def fail_read_bytes(_path: Path) -> bytes:
        raise AssertionError("oversized persisted file must be rejected before read")

    monkeypatch.setattr(Path, "read_bytes", fail_read_bytes)
    with pytest.raises(LocalPortfolioError) as error:
        LocalPortfolioStore(tmp_path).read()
    assert error.value.code == "PORTFOLIO_CORRUPT"


def test_content_and_sprite_size_bounds_are_enforced(tmp_path: Path) -> None:
    store = LocalPortfolioStore(tmp_path)
    oversized_content = _builtin_content() + "\n#" + "x" * MAX_CONFIG_BYTES
    with pytest.raises(LocalPortfolioError) as content_error:
        store.save(
            content=oversized_content,
            sprite_base64=None,
            expected_revision=None,
        )
    assert content_error.value.code == "PAYLOAD_TOO_LARGE"

    oversized_sprite = base64.b64encode(b"x" * (HARD_MAX_BYTES + 1)).decode("ascii")
    with pytest.raises(LocalPortfolioError) as sprite_error:
        store.save(
            content=_custom_content(),
            sprite_base64=oversized_sprite,
            expected_revision=None,
        )
    assert sprite_error.value.code == "PAYLOAD_TOO_LARGE"


def test_invalid_custom_sprite_path_is_rejected(tmp_path: Path) -> None:
    values = yaml.safe_load(_builtin_content())
    values["character"]["mode"] = "custom"
    values["character"].pop("builtin")
    values["character"]["custom"] = {"sprite_path": "outside/character.png"}
    invalid_content = yaml.safe_dump(values, allow_unicode=True, sort_keys=False)

    with pytest.raises(LocalPortfolioError) as error:
        LocalPortfolioStore(tmp_path).save(
            content=invalid_content,
            sprite_base64=_sprite_base64(),
            expected_revision=None,
        )
    assert error.value.code == "CONFIG_INVALID"


def test_apply_character_rewrites_config_without_writing_files(tmp_path: Path) -> None:
    original = yaml.safe_load(_builtin_content())
    draft = apply_character(_builtin_content(), _sprite_base64())
    rewritten = yaml.safe_load(draft.content)

    assert rewritten["character"]["mode"] == "custom"
    assert "builtin" not in rewritten["character"]
    assert rewritten["character"]["custom"] == {"sprite_path": "assets/character/portfolio.png"}
    assert rewritten["character"]["revision"] == original["character"]["revision"] + 1
    rewritten_without_character = dict(rewritten)
    original_without_character = dict(original)
    rewritten_without_character.pop("character")
    original_without_character.pop("character")
    assert rewritten_without_character == original_without_character
    assert not (tmp_path / "assets").exists()

    persisted = LocalPortfolioStore(tmp_path).save(
        content=draft.content,
        sprite_base64=draft.sprite_base64,
        expected_revision=None,
    )
    assert persisted.revision == draft.revision
    assert (
        persisted.revision
        == hashlib.sha256(
            draft.content.encode("utf-8") + base64.b64decode(draft.sprite_base64 or "")
        ).hexdigest()
    )


def test_apply_character_preserves_existing_custom_config_and_increments_revision() -> None:
    content = _custom_content()
    draft = apply_character(content, _sprite_base64())
    rewritten = yaml.safe_load(draft.content)
    assert rewritten["character"]["revision"] == 3
    assert rewritten["character"]["custom"]["sprite_path"] == ("assets/character/portfolio.png")


def _legacy_es_content(
    supported: tuple[str, ...],
    default: str,
    *,
    custom: bool = False,
    empty_bio: bool = False,
) -> str:
    values = yaml.safe_load(_custom_content() if custom else _builtin_content())
    values["locales"] = {"default": default, "supported": list(supported)}

    def localize(source: dict[str, object], fallback: object) -> dict[str, object]:
        result: dict[str, object] = {}
        for tag in supported:
            if tag in source:
                result[tag] = source[tag]
            elif tag == "es":
                result[tag] = fallback
            else:
                result[tag] = source["zh-TW"]
        return result

    profile = values["profile"]
    profile["headline"] = localize(profile["headline"], "Desarrollador de prueba")
    profile["bio"] = (
        {tag: "" for tag in supported}
        if empty_bio
        else localize(profile["bio"], "Biografía de prueba")
    )
    profile["greeting"] = localize(profile["greeting"], "Hola visitante")
    profile["suggested_questions"] = localize(
        profile["suggested_questions"], ["¿Qué hace este proyecto?"]
    )
    for link in profile.get("links", []):
        link["label"] = localize(link["label"], "Enlace")
    values["card"]["call_to_action"] = localize(
        values["card"]["call_to_action"], "Hablar con el NPC"
    )
    for repo in values["repositories"]:
        repo["role"] = localize(repo["role"], "Autor principal")
        repo["summary"] = localize(repo["summary"], "Resumen del proyecto")
        for claim in repo.get("claims", []):
            claim["statement"] = localize(claim["statement"], "Afirmación del proyecto")
    return yaml.safe_dump(values, allow_unicode=True, sort_keys=False)


def _write_raw_draft(
    root: Path,
    *,
    content: str,
    sprite_base64: str | None = None,
    scene_background: bytes | None = None,
) -> tuple[Path, str]:
    sprite_bytes = None if sprite_base64 is None else base64.b64decode(sprite_base64)
    digest = hashlib.sha256(content.encode("utf-8"))
    if sprite_bytes is not None:
        digest.update(sprite_bytes)
    if scene_background is not None:
        digest.update(scene_background)
    revision = digest.hexdigest()
    payload: dict[str, object] = {
        "content": content,
        "sprite_base64": sprite_base64,
        "revision": revision,
    }
    if scene_background is not None:
        payload["scene_background_base64"] = base64.b64encode(scene_background).decode("ascii")
    path = _store_path(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, sort_keys=True), encoding="utf-8")
    return path, revision


def _scene_png_bytes() -> bytes:
    output = io.BytesIO()
    Image.new("RGBA", (640, 360), (20, 40, 60, 255)).save(output, format="PNG")
    from reponpc.scene.images import validate_scene_image

    return validate_scene_image(output.getvalue(), filename="applied.png").content


@pytest.mark.parametrize(
    ("supported", "default", "empty_bio"),
    [
        (("es",), "es", False),
        (("es",), "es", True),
        (("en", "es"), "en", False),
        (("en", "es"), "es", False),
        (("zh-CN", "es"), "zh-CN", False),
        (("zh-TW", "zh-CN", "en", "es"), "zh-TW", False),
    ],
)
def test_legacy_es_draft_reads_intact_and_allows_verified_replacement(
    tmp_path: Path, supported: tuple[str, ...], default: str, empty_bio: bool
) -> None:
    content = _legacy_es_content(supported, default, empty_bio=empty_bio)
    path, revision = _write_raw_draft(tmp_path, content=content)
    before = path.read_bytes()
    store = LocalPortfolioStore(tmp_path)

    loaded = store.read()
    assert loaded is not None
    assert loaded.content == content
    assert loaded.revision == revision
    assert loaded.sprite_base64 is None
    assert path.read_bytes() == before

    # New saves containing retired `es` remain strictly rejected even with exact revision.
    with pytest.raises(LocalPortfolioError) as new_es_error:
        store.save(content=content, sprite_base64=None, expected_revision=revision)
    assert new_es_error.value.code == "CONFIG_INVALID"
    assert path.read_bytes() == before

    # Stale or missing revisions remain strictly rejected.
    replacement = _builtin_content()
    for stale in (None, "0" * 64):
        with pytest.raises(LocalPortfolioError) as conflict:
            store.save(content=replacement, sprite_base64=None, expected_revision=stale)
        assert conflict.value.code == "PORTFOLIO_CONFLICT"
        assert path.read_bytes() == before

    # Publication upgrade strictly rejects unmigrated `es` drafts.
    with pytest.raises(LocalPortfolioError) as publish_error:
        store.upgrade_for_publication(loaded)
    assert publish_error.value.code == "CONFIG_INVALID"
    assert path.read_bytes() == before

    # Replacing with a valid supported-language draft and matching revision succeeds.
    saved = store.save(content=replacement, sprite_base64=None, expected_revision=revision)
    assert saved.revision != revision
    assert store.read() == saved


def test_legacy_es_draft_with_custom_sprite_and_scene_background_round_trips_on_save(
    tmp_path: Path,
) -> None:
    canonical_sprite = validate_sprite(
        base64.b64decode(_sprite_base64()), max_bytes=HARD_MAX_BYTES
    ).content
    sprite_b64 = base64.b64encode(canonical_sprite).decode("ascii")
    scene_bytes = _scene_png_bytes()
    content = _legacy_es_content(("en", "es"), "en", custom=True)
    path, revision = _write_raw_draft(
        tmp_path, content=content, sprite_base64=sprite_b64, scene_background=scene_bytes
    )
    before = path.read_bytes()
    store = LocalPortfolioStore(tmp_path)

    loaded = store.read()
    assert loaded is not None
    assert loaded.content == content
    assert loaded.revision == revision
    assert loaded.sprite_base64 == sprite_b64
    assert path.read_bytes() == before

    saved = store.save(
        content=_custom_content(), sprite_base64=sprite_b64, expected_revision=revision
    )
    assert saved.scene_background_base64 == base64.b64encode(scene_bytes).decode("ascii")
    assert "assets/scene/" in saved.content


@pytest.mark.parametrize(
    "case",
    [
        "wrong_revision",
        "unknown_locale_fr",
        "es_plus_fr",
        "missing_es_key",
        "blank_es_headline",
        "secret_key",
        "duplicate_es",
        "default_not_supported",
        "builtin_with_sprite",
        "malformed_yaml",
    ],
)
def test_legacy_es_draft_strictly_rejects_other_corruption(tmp_path: Path, case: str) -> None:
    content = _legacy_es_content(("en", "es"), "en")
    sprite_b64: str | None = None
    values = yaml.safe_load(content)
    if case == "unknown_locale_fr":
        content = _legacy_es_content(("fr",), "fr")
    elif case == "es_plus_fr":
        content = _legacy_es_content(("es", "fr"), "es")
    elif case == "missing_es_key":
        del values["profile"]["headline"]["es"]
        content = yaml.safe_dump(values, allow_unicode=True, sort_keys=False)
    elif case == "blank_es_headline":
        values["profile"]["headline"]["es"] = "   "
        content = yaml.safe_dump(values, allow_unicode=True, sort_keys=False)
    elif case == "secret_key":
        values["api_key"] = "DO_NOT_ALLOW"
        content = yaml.safe_dump(values, allow_unicode=True, sort_keys=False)
    elif case == "duplicate_es":
        values["locales"]["supported"] = ["en", "es", "es"]
        content = yaml.safe_dump(values, allow_unicode=True, sort_keys=False)
    elif case == "default_not_supported":
        values["locales"]["default"] = "zh-TW"
        content = yaml.safe_dump(values, allow_unicode=True, sort_keys=False)
    elif case == "builtin_with_sprite":
        canonical = validate_sprite(
            base64.b64decode(_sprite_base64()), max_bytes=HARD_MAX_BYTES
        ).content
        sprite_b64 = base64.b64encode(canonical).decode("ascii")
    elif case == "malformed_yaml":
        content = "locales: [unterminated"

    path, _revision = _write_raw_draft(tmp_path, content=content, sprite_base64=sprite_b64)
    if case == "wrong_revision":
        payload = json.loads(path.read_text(encoding="utf-8"))
        payload["revision"] = "f" * 64
        path.write_text(json.dumps(payload), encoding="utf-8")

    store = LocalPortfolioStore(tmp_path)
    with pytest.raises(LocalPortfolioError) as read_error:
        store.read()
    assert read_error.value.code == "PORTFOLIO_CORRUPT"

    with pytest.raises(LocalPortfolioError) as save_error:
        store.save(content=_builtin_content(), sprite_base64=None, expected_revision="0" * 64)
    assert save_error.value.code == "PORTFOLIO_CORRUPT"
