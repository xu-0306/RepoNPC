import json
from pathlib import Path

from reponpc.i18n.convert import convert


def test_admin_chrome_fixture_matches_tw2sp() -> None:
    fixture = (
        Path(__file__).resolve().parents[2] / "apps/web/src/i18n/adminChromeParity.fixture.json"
    )
    pairs = json.loads(fixture.read_text(encoding="utf-8"))
    assert pairs
    assert {text: convert(text, "zh-TW", "zh-CN") for text in pairs} == pairs
