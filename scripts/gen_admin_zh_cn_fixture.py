"""Generate the admin chrome parity fixture using the pinned Python converter."""

import json
import subprocess
from pathlib import Path

from reponpc.i18n.convert import convert

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "apps/web/src/i18n/adminChromeParity.fixture.json"


def generate() -> dict[str, str]:
    inputs: list[str] = json.loads(
        subprocess.check_output(
            ["node", str(ROOT / "scripts/admin_han_literals.mjs")], encoding="utf-8"
        )
    )
    return {text: convert(text, "zh-TW", "zh-CN") for text in sorted(inputs)}


if __name__ == "__main__":
    FIXTURE.write_text(
        json.dumps(generate(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
