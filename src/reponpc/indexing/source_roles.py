"""Conservative source roles from language and repository layout conventions.

Roles describe source material, never a person's role or the truth of its content.
Repository-authored role labels are not an input to this classifier.
"""

from __future__ import annotations

import re
from pathlib import PurePosixPath
from typing import Literal

SourceRole = Literal["primary", "test", "example", "config", "documentation", "metadata"]
SOURCE_ROLES = frozenset({"primary", "test", "example", "config", "documentation", "metadata"})
_TEST_DIRECTORIES = frozenset(
    {"test", "tests", "__tests__", "spec", "specs", "fixtures", "__fixtures__"}
)
_EXAMPLE_DIRECTORIES = frozenset({"example", "examples", "demo", "demos", "samples"})
_MANIFESTS = frozenset(
    {"pyproject.toml", "package.json", "cargo.toml", "go.mod", "requirements.txt"}
)
_CODE_SUFFIXES = frozenset({".py", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".go", ".rs"})


def source_role(path: str, content: str) -> SourceRole:
    """Use exact path segments and language naming/structure, never substring 'test'."""

    file = PurePosixPath(path.casefold())
    if file.suffix in {".md", ".markdown", ".rst", ".txt"} and file.name not in _MANIFESTS:
        return "documentation"
    if file.name in _MANIFESTS:
        return "metadata"
    if file.suffix in _CODE_SUFFIXES:
        if set(file.parts[:-1]) & _EXAMPLE_DIRECTORIES:
            return "example"
        if set(file.parts[:-1]) & _TEST_DIRECTORIES:
            return "test"
        if file.suffix == ".go" and file.stem.endswith("_test"):
            return "test"
        if file.suffix in {".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"} and re.search(
            r"\.(?:test|spec)$", file.stem
        ):
            return "test"
        if (
            file.suffix == ".py"
            and (file.stem.startswith("test_") or file.stem.endswith("_test"))
            and re.search(r"(?m)^\s*(?:async\s+)?def test_\w+\s*\(|^\s*class Test\w*\b", content)
        ):
            return "test"
        if file.suffix == ".rs" and content.lstrip().startswith(("#[test]", "#[cfg(test)]")):
            return "test"
    if file.suffix in {".json", ".toml", ".yaml", ".yml", ".ini", ".cfg"}:
        return "config"
    return "primary"
