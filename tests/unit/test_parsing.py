from __future__ import annotations

import pytest

from reponpc.indexing.parsing import (
    ChunkCandidate,
    chunk_source,
    detect_language,
    top_level_definition_lines,
)


@pytest.mark.parametrize(
    "path,source,lines",
    [
        (
            "a.py",
            "class View:\n    def helper(self): pass\ndef run():\n    def nested(): pass\n",
            {1, 3},
        ),
        (
            "b.js",
            "class View { helper() {} }\nexport function run() { function nested() {} }\n",
            {1, 2},
        ),
        ("c.txt", "class View {}\n", set()),
    ],
)
def test_analysis_scope_prefers_top_level_definitions_over_nested_helpers(path, source, lines):
    assert top_level_definition_lines(source, path=path) == frozenset(lines)


@pytest.mark.parametrize(
    ("path", "expected"),
    [
        ("src/app.py", "python"),
        ("apps/web/src/app.tsx", "tsx"),
        ("src/server.mjs", "javascript"),
        ("cmd/main.go", "go"),
        ("src/lib.rs", "rust"),
        ("README.md", "markdown"),
        ("notes.txt", "text"),
    ],
)
def test_detect_language_uses_path_suffixes(path: str, expected: str) -> None:
    assert detect_language(path) == expected


@pytest.mark.parametrize(
    ("path", "source", "symbol"),
    [
        ("src/app.py", "class Service:\n    def run(self):\n        return 'ok'\n", "Service"),
        ("src/app.js", "function run() { return 'ok'; }\n", "run"),
        ("src/app.ts", "interface Service { run(): void }\n", "Service"),
        ("cmd/app.go", 'func Run() string { return "ok" }\n', "Run"),
        ("src/lib.rs", "pub struct Service {}\n", "Service"),
    ],
)
def test_supported_languages_prefer_named_symbols(path: str, source: str, symbol: str) -> None:
    candidates = chunk_source(source, path=path)

    assert any(candidate.symbol == symbol for candidate in candidates)
    assert all(
        candidate.start_line >= 1 and candidate.end_line >= candidate.start_line
        for candidate in candidates
    )
    assert all(candidate.content for candidate in candidates)


def test_supported_source_is_deterministic_and_normalizes_crlf_with_multibyte_text() -> None:
    source = "def say_hello():\r\n    return '你好'\r\n"

    first = chunk_source(source, path="src/greeting.py")
    second = chunk_source(source, path="src/greeting.py")

    assert first == second
    assert first == [
        ChunkCandidate(
            start_line=1,
            end_line=2,
            content="def say_hello():\n    return '你好'",
            language="python",
            symbol="say_hello",
        )
    ]


def test_syntax_error_falls_back_to_bounded_source_text() -> None:
    candidates = chunk_source("def broken(\n    return 1\n", path="src/broken.py")

    assert candidates == [
        ChunkCandidate(1, 2, "def broken(\n    return 1", "python"),
    ]


def test_markdown_sections_keep_heading_as_symbol_and_fallback_text_is_bounded() -> None:
    candidates = chunk_source("# Intro\n你好\n## Details\nMore\n", path="README.md")

    assert candidates == [
        ChunkCandidate(1, 2, "# Intro\n你好", "markdown", "Intro"),
        ChunkCandidate(3, 4, "## Details\nMore", "markdown", "Details"),
    ]


def test_oversized_syntax_nodes_split_on_child_boundaries_then_line_windows() -> None:
    source = "def outer():\n    first = 'abc'\n    second = 'def'\n    return first + second\n"
    candidates = chunk_source(
        source,
        path="src/app.py",
        max_lines=2,
        max_characters=25,
        overlap_lines=1,
    )

    assert candidates
    assert all(candidate.end_line - candidate.start_line + 1 <= 2 for candidate in candidates)
    assert all(len(candidate.content) <= 25 for candidate in candidates)
    assert "".join(candidate.content.replace("\n", "") for candidate in candidates)


def test_one_oversized_line_makes_progress_and_retains_coordinates() -> None:
    candidates = chunk_source(
        "def value():\n    return 'abcdefghij'\n",
        path="src/app.py",
        max_characters=5,
    )

    assert candidates
    assert all(len(candidate.content) <= 5 for candidate in candidates)
    assert all(candidate.start_line >= 1 for candidate in candidates)


@pytest.mark.parametrize(
    "kwargs",
    [
        {"max_lines": 0},
        {"max_characters": 0},
        {"overlap_lines": -1},
    ],
)
def test_invalid_limits_are_rejected(kwargs: dict[str, int]) -> None:
    with pytest.raises(ValueError):
        chunk_source("content", path="notes.txt", **kwargs)


@pytest.mark.parametrize(
    "path,source",
    [
        (
            "service.py",
            "import sqlite3\nfrom fastapi import FastAPI\n\ndef run():\n    return True\n",
        ),
        (
            "service.ts",
            "import {serve} from './http';\nexport function run() {\n  return serve();\n}\n",
        ),
        (
            "service.go",
            'package main\nimport "database/sql"\nfunc main() {\n  println("ready")\n}\n',
        ),
        ("service.rs", 'use std::path::Path;\npub fn run() {\n  println!("ready");\n}\n'),
    ],
)
def test_dependency_headers_and_all_source_lines_survive(path, source):
    candidates = chunk_source(source, path=path)
    lines = source.splitlines()
    assert all(record.start_line < record.end_line for record in candidates)
    covered = {
        line for record in candidates for line in range(record.start_line, record.end_line + 1)
    }
    assert set(range(1, len(lines) + 1)) <= covered
    for record in candidates:
        assert record.content == "\n".join(lines[record.start_line - 1 : record.end_line])


def test_long_function_has_bounded_contiguous_sections_with_parent_signature():
    source = (
        "def process(輸入):\n"
        + "".join(f"    item_{n} = 輸入\n" for n in range(500))
        + "    return 輸入\n"
    )
    records = chunk_source(source, path="service.py")
    assert len(records) > 1
    assert all(record.parent_signature == "def process(輸入):" for record in records)
    assert all(record.symbol == "process" for record in records)
    assert all(record.start_line < record.end_line for record in records)
    assert all(
        len(record.content) <= 6000 and record.end_line - record.start_line < 200
        for record in records
    )
    lines = source.splitlines()
    assert all(
        record.content == "\n".join(lines[record.start_line - 1 : record.end_line])
        for record in records
    )
    assert set(range(1, len(lines) + 1)) == {
        line for record in records for line in range(record.start_line, record.end_line + 1)
    }


def test_markdown_preamble_and_one_line_headings_are_preserved():
    source = "Product description.\n\n# Usage\n## More\nTry it.\n"
    records = chunk_source(source, path="README.md")
    assert records[0].start_line == 1
    assert all(record.start_line < record.end_line for record in records)
    assert "Product description." in records[0].content


@pytest.mark.parametrize(
    "source,path",
    [
        ("def first(): pass\ndef second(): pass\n", "module.py"),
        ("function first() {} function second() {}\n", "module.js"),
    ],
)
def test_expanding_one_line_symbols_does_not_duplicate_content_addressed_records(source, path):
    records = chunk_source(source, path=path)
    identities = {(record.start_line, record.end_line, record.content) for record in records}
    assert len(records) == len(identities) == 1
