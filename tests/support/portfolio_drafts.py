"""Build otherwise intact draft files to test persisted data validation."""

import base64
import hashlib
import json
from pathlib import Path

import yaml


def localized_content(supported: tuple[str, ...], default: str) -> str:
    fixture = Path(__file__).parents[1] / "fixtures" / "phase2" / "reponpc.yml"
    values = yaml.safe_load(fixture.read_text(encoding="utf-8"))
    values["locales"] = {"default": default, "supported": list(supported)}

    def localize(source: dict[str, object]) -> dict[str, object]:
        return {tag: source.get(tag, source["zh-TW"]) for tag in supported}

    profile = values["profile"]
    for field in ("headline", "bio", "greeting", "suggested_questions"):
        profile[field] = localize(profile[field])
    for link in profile.get("links", []):
        link["label"] = localize(link["label"])
    values["card"]["call_to_action"] = localize(values["card"]["call_to_action"])
    for repo in values["repositories"]:
        for field in ("role", "summary"):
            repo[field] = localize(repo[field])
        for claim in repo.get("claims", []):
            claim["statement"] = localize(claim["statement"])
    return yaml.safe_dump(values, allow_unicode=True, sort_keys=False)


def write_raw_draft(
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
    path = root / "local-portfolio" / "draft.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, sort_keys=True), encoding="utf-8")
    return path, revision
