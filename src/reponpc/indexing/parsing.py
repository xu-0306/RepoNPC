"""Deterministic syntax-aware and fallback chunk candidates for eligible text.

This module deliberately receives source text as a value.  It neither opens a
repository path nor performs eligibility, secret scanning, persistence, or
evidence-ID work; those boundaries belong to their respective Phase 2 owners.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Final, Literal

import tree_sitter_go
import tree_sitter_javascript
import tree_sitter_python
import tree_sitter_rust
import tree_sitter_typescript
from tree_sitter import Language, Node, Parser

from reponpc.indexing.line_chunker import chunk_text

SourceLanguage = Literal[
    "python",
    "javascript",
    "typescript",
    "tsx",
    "go",
    "rust",
    "markdown",
    "text",
]


@dataclass(frozen=True, slots=True)
class ChunkCandidate:
    """A bounded source excerpt with one-based, inclusive coordinates."""

    start_line: int
    end_line: int
    content: str
    language: SourceLanguage
    symbol: str | None = None
    parent_signature: str | None = None


_PATH_LANGUAGES: Final[dict[str, SourceLanguage]] = {
    ".cjs": "javascript",
    ".go": "go",
    ".js": "javascript",
    ".jsx": "javascript",
    ".markdown": "markdown",
    ".md": "markdown",
    ".mjs": "javascript",
    ".py": "python",
    ".rs": "rust",
    ".ts": "typescript",
    ".tsx": "tsx",
}
_LANGUAGES: Final[dict[SourceLanguage, Language]] = {
    "python": Language(tree_sitter_python.language()),
    "javascript": Language(tree_sitter_javascript.language()),
    "typescript": Language(tree_sitter_typescript.language_typescript()),
    "tsx": Language(tree_sitter_typescript.language_tsx()),
    "go": Language(tree_sitter_go.language()),
    "rust": Language(tree_sitter_rust.language()),
}
_SYMBOL_NODE_TYPES: Final[dict[SourceLanguage, frozenset[str]]] = {
    "python": frozenset({"class_definition", "decorated_definition", "function_definition"}),
    "javascript": frozenset(
        {"class_declaration", "function_declaration", "method_definition", "variable_declarator"}
    ),
    "typescript": frozenset(
        {
            "class_declaration",
            "enum_declaration",
            "function_declaration",
            "interface_declaration",
            "method_definition",
            "type_alias_declaration",
            "variable_declarator",
        }
    ),
    "tsx": frozenset(
        {
            "class_declaration",
            "enum_declaration",
            "function_declaration",
            "interface_declaration",
            "method_definition",
            "type_alias_declaration",
            "variable_declarator",
        }
    ),
    "go": frozenset({"function_declaration", "method_declaration", "type_declaration"}),
    "rust": frozenset(
        {"enum_item", "function_item", "impl_item", "mod_item", "struct_item", "trait_item"}
    ),
}
_NAME_NODE_TYPES: Final[frozenset[str]] = frozenset(
    {"field_identifier", "identifier", "property_identifier", "type_identifier"}
)
_MARKDOWN_HEADING: Final[re.Pattern[str]] = re.compile(r"^(#{1,6})[ \t]+(.+?)[ \t]*$")


def detect_language(path: str) -> SourceLanguage:
    """Return the deterministic parser/fallback selection for a POSIX path value."""

    if not isinstance(path, str):
        return "text"
    normalized = path.casefold()
    for suffix, language in sorted(
        _PATH_LANGUAGES.items(),
        key=lambda item: len(item[0]),
        reverse=True,
    ):
        if normalized.endswith(suffix):
            return language
    return "text"


def chunk_source(
    text: str,
    *,
    path: str,
    max_lines: int = 200,
    max_characters: int = 6_000,
    overlap_lines: int = 12,
) -> list[ChunkCandidate]:
    """Return reproducible bounded candidates for already-eligible source text.

    The function normalizes line endings before parser dispatch.  Supported
    languages prefer complete named syntax nodes; malformed and unsupported
    text remains available through Markdown-aware or line-window fallbacks.
    """

    _validate_limits(max_lines, max_characters, overlap_lines)
    if not isinstance(text, str):
        raise ValueError("text must be a string")
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    if not normalized:
        return []

    language = detect_language(path)
    if language == "markdown":
        candidates = _markdown_candidates(normalized, max_lines, max_characters, overlap_lines)
    elif language == "text":
        candidates = _fallback_candidates(
            normalized,
            language="text",
            base_line=1,
            max_lines=max_lines,
            max_characters=max_characters,
            overlap_lines=overlap_lines,
        )
    else:
        candidates = _syntax_candidates(
            normalized,
            language=language,
            max_lines=max_lines,
            max_characters=max_characters,
            overlap_lines=overlap_lines,
        )
    return _deduplicate_candidates(
        _expand_single_lines(candidates, normalized, max_lines, max_characters)
    )


def _syntax_candidates(
    text: str,
    *,
    language: SourceLanguage,
    max_lines: int,
    max_characters: int,
    overlap_lines: int,
) -> list[ChunkCandidate]:
    parser = Parser(_LANGUAGES[language])
    source_bytes = text.encode("utf-8")
    root = parser.parse(source_bytes).root_node
    nodes = []
    end_byte = 0
    for node in _symbol_nodes(root, language):
        if node.start_byte >= end_byte:
            nodes.append(node)
            end_byte = node.end_byte
    if not nodes:
        return _fallback_candidates(
            text,
            language=language,
            base_line=1,
            max_lines=max_lines,
            max_characters=max_characters,
            overlap_lines=overlap_lines,
        )

    candidates: list[ChunkCandidate] = []
    lines = text.removesuffix("\n").split("\n")
    cursor = 1
    for node in nodes:
        start_line = _line_number(source_bytes, node.start_byte)
        end_line = _line_number(source_bytes, node.end_byte - 1)
        if start_line > cursor:
            candidates.extend(
                _fallback_candidates(
                    "\n".join(lines[cursor - 1 : start_line - 1]) + "\n",
                    language=language,
                    base_line=cursor,
                    max_lines=max_lines,
                    max_characters=max_characters,
                    overlap_lines=overlap_lines,
                )
            )
        candidates.extend(
            _node_candidates(
                node,
                source_bytes=source_bytes,
                language=language,
                max_lines=max_lines,
                max_characters=max_characters,
                overlap_lines=overlap_lines,
            )
        )
        cursor = end_line + 1
    if cursor <= len(lines):
        candidates.extend(
            _fallback_candidates(
                "\n".join(lines[cursor - 1 :]),
                language=language,
                base_line=cursor,
                max_lines=max_lines,
                max_characters=max_characters,
                overlap_lines=overlap_lines,
            )
        )
    return _deduplicate_candidates(candidates)


def _symbol_nodes(root: Node, language: SourceLanguage) -> list[Node]:
    target_types = _SYMBOL_NODE_TYPES[language]
    nodes: list[Node] = []

    def visit(node: Node) -> None:
        if node.type in target_types:
            if node.type != "variable_declarator" or _contains_function_value(node):
                nodes.append(node)
            if node.type == "decorated_definition":
                return
        for child in node.named_children:
            visit(child)

    visit(root)
    return nodes


def top_level_definition_lines(text: str, *, path: str) -> frozenset[int]:
    """Read syntax scope for analysis without changing chunks or public retrieval."""

    language = detect_language(path)
    if language not in _LANGUAGES:
        return frozenset()
    source_bytes = text.encode()
    root = Parser(_LANGUAGES[language]).parse(source_bytes).root_node
    lines: set[int] = set()
    for node in _symbol_nodes(root, language):
        parent = node.parent
        while parent is not None and parent.type not in _SYMBOL_NODE_TYPES[language]:
            parent = parent.parent
        if parent is None:
            # Not node.start_point: it intermittently segfaults in tree-sitter 0.26 on Python 3.14.
            lines.add(_line_number(source_bytes, node.start_byte))
    return frozenset(lines)


def source_references(text: str, *, path: str) -> frozenset[str]:
    """Read import/call identifiers for bounded, static analysis ordering; execute nothing."""

    language = detect_language(path)
    if language not in _LANGUAGES:
        return frozenset()
    source_bytes = text.encode()
    root = Parser(_LANGUAGES[language]).parse(source_bytes).root_node
    references: set[str] = set()
    for node in _descendants(root):
        if node.type in {
            "import_statement",
            "import_from_statement",
            "import_declaration",
            "import_spec",
            "use_declaration",
            "call",
            "call_expression",
        }:
            target = (
                node.child_by_field_name("function")
                if node.type in {"call", "call_expression"}
                else node
            )
            if target is not None:
                if node.type in {"call", "call_expression"}:
                    # A field name alone cannot resolve a method to another file's function.
                    while target.type != "identifier":
                        receiver = (
                            target.child_by_field_name("object")
                            or target.child_by_field_name("operand")
                            or target.child_by_field_name("value")
                            or target.child_by_field_name("path")
                        )
                        if receiver is None:
                            break
                        target = receiver
                    if target.type == "identifier":
                        references.add(source_bytes[target.start_byte : target.end_byte].decode())
                else:
                    references.update(
                        re.findall(
                            r"[A-Za-z_]\w*",
                            source_bytes[target.start_byte : target.end_byte].decode(),
                        )
                    )
    return frozenset(references)


def callable_definition_lines(text: str, *, path: str) -> frozenset[int]:
    """Locate callable bodies for analysis; container classes are not a flow excerpt."""

    language = detect_language(path)
    if language not in _LANGUAGES:
        return frozenset()
    source_bytes = text.encode()
    root = Parser(_LANGUAGES[language]).parse(source_bytes).root_node
    callable_types = {
        "function_definition",
        "function_declaration",
        "method_definition",
        "method_declaration",
        "function_item",
    }
    lines: set[int] = set()
    for node in _symbol_nodes(root, language):
        definition = (
            node.child_by_field_name("definition") if node.type == "decorated_definition" else node
        )
        if definition is not None and (
            definition.type in callable_types
            or (definition.type == "variable_declarator" and _contains_function_value(definition))
        ):
            lines.add(_line_number(source_bytes, node.start_byte))
    return frozenset(lines)


def _contains_function_value(node: Node) -> bool:
    return any(
        descendant.type in {"arrow_function", "function", "function_expression"}
        for descendant in _descendants(node)
    )


def _descendants(node: Node) -> list[Node]:
    result: list[Node] = []
    for child in node.named_children:
        result.append(child)
        result.extend(_descendants(child))
    return result


def _node_candidates(
    node: Node,
    *,
    source_bytes: bytes,
    language: SourceLanguage,
    max_lines: int,
    max_characters: int,
    overlap_lines: int,
) -> list[ChunkCandidate]:
    start_byte = source_bytes.rfind(b"\n", 0, node.start_byte) + 1
    next_newline = source_bytes.find(b"\n", node.end_byte)
    end_byte = next_newline if next_newline >= 0 else len(source_bytes)
    content = source_bytes[start_byte:end_byte].decode("utf-8")
    symbol = _node_symbol(node, source_bytes)
    if _within_bounds(content, max_lines=max_lines, max_characters=max_characters):
        return [_candidate(source_bytes, start_byte, end_byte, language, symbol)]

    body = node.child_by_field_name("body")
    signature_end = (
        body.start_byte
        if body is not None
        else node.start_byte + len(content.split("\n")[0].encode())
    )
    signature = (
        source_bytes[node.start_byte : signature_end].decode("utf-8").strip()[:max_characters]
    )
    # Keep exact contiguous source lines; parent context is metadata, never forged source text.
    return [
        ChunkCandidate(chunk.start_line, chunk.end_line, chunk.content, language, symbol, signature)
        for chunk in _fallback_slice_candidates(
            source_bytes,
            start_byte,
            end_byte,
            language=language,
            symbol=symbol,
            max_lines=max_lines,
            max_characters=max_characters,
            overlap_lines=overlap_lines,
        )
    ]


def _node_symbol(node: Node, source_bytes: bytes) -> str | None:
    if node.type == "decorated_definition":
        definition = node.child_by_field_name("definition")
        if definition is not None:
            return _node_symbol(definition, source_bytes)
    named = node.child_by_field_name("name")
    if named is not None:
        return source_bytes[named.start_byte : named.end_byte].decode("utf-8")
    for descendant in _descendants(node):
        if descendant.type in _NAME_NODE_TYPES:
            return source_bytes[descendant.start_byte : descendant.end_byte].decode("utf-8")
    return None


def _fallback_slice_candidates(
    source_bytes: bytes,
    start_byte: int,
    end_byte: int,
    *,
    language: SourceLanguage,
    symbol: str | None,
    max_lines: int,
    max_characters: int,
    overlap_lines: int,
) -> list[ChunkCandidate]:
    content = source_bytes[start_byte:end_byte].decode("utf-8")
    base_line = _line_number(source_bytes, start_byte)
    return [
        ChunkCandidate(
            start_line=base_line + chunk.start_line - 1,
            end_line=base_line + chunk.end_line - 1,
            content=chunk.content,
            language=language,
            symbol=symbol,
        )
        for chunk in chunk_text(
            content,
            max_lines=max_lines,
            max_characters=max_characters,
            overlap_lines=overlap_lines,
        )
    ]


def _markdown_candidates(
    text: str,
    max_lines: int,
    max_characters: int,
    overlap_lines: int,
) -> list[ChunkCandidate]:
    lines = text.split("\n")
    if text.endswith("\n"):
        lines.pop()
    headings = [
        (index, match.group(2))
        for index, line in enumerate(lines)
        if (match := _MARKDOWN_HEADING.match(line)) is not None
    ]
    if not headings:
        return _fallback_candidates(
            text,
            language="markdown",
            base_line=1,
            max_lines=max_lines,
            max_characters=max_characters,
            overlap_lines=overlap_lines,
        )

    candidates: list[ChunkCandidate] = []
    if headings[0][0] > 0:
        candidates.extend(
            _fallback_candidates(
                "\n".join(lines[: headings[0][0]]),
                language="markdown",
                base_line=1,
                max_lines=max_lines,
                max_characters=max_characters,
                overlap_lines=overlap_lines,
            )
        )
    for position, (start, heading) in enumerate(headings):
        end = headings[position + 1][0] if position + 1 < len(headings) else len(lines)
        section = "\n".join(lines[start:end])
        candidates.extend(
            ChunkCandidate(
                start_line=start + chunk.start_line,
                end_line=start + chunk.end_line,
                content=chunk.content,
                language="markdown",
                symbol=heading,
            )
            for chunk in chunk_text(
                section,
                max_lines=max_lines,
                max_characters=max_characters,
                overlap_lines=overlap_lines,
            )
        )
    return _deduplicate_candidates(candidates)


def _fallback_candidates(
    text: str,
    *,
    language: SourceLanguage,
    base_line: int,
    max_lines: int,
    max_characters: int,
    overlap_lines: int,
) -> list[ChunkCandidate]:
    return [
        ChunkCandidate(
            start_line=base_line + chunk.start_line - 1,
            end_line=base_line + chunk.end_line - 1,
            content=chunk.content,
            language=language,
        )
        for chunk in chunk_text(
            text,
            max_lines=max_lines,
            max_characters=max_characters,
            overlap_lines=overlap_lines,
        )
    ]


def _candidate(
    source_bytes: bytes,
    start_byte: int,
    end_byte: int,
    language: SourceLanguage,
    symbol: str | None,
) -> ChunkCandidate:
    content = source_bytes[start_byte:end_byte].decode("utf-8")
    start_line = _line_number(source_bytes, start_byte)
    trimmed = content.rstrip("\n")
    end_line = start_line + trimmed.count("\n")
    return ChunkCandidate(start_line, end_line, content.rstrip("\n"), language, symbol)


def _line_number(source_bytes: bytes, byte_offset: int) -> int:
    return source_bytes.count(b"\n", 0, byte_offset) + 1


def _expand_single_lines(
    candidates: list[ChunkCandidate], text: str, max_lines: int, max_characters: int
) -> list[ChunkCandidate]:
    lines = text.removesuffix("\n").split("\n")
    expanded = []
    for candidate in candidates:
        if candidate.start_line == candidate.end_line and len(lines) > 1:
            for start, end in (
                (candidate.start_line, candidate.end_line + 1),
                (candidate.start_line - 1, candidate.end_line),
            ):
                if start < 1 or end > len(lines):
                    continue
                content = "\n".join(lines[start - 1 : end])
                if _within_bounds(content, max_lines=max_lines, max_characters=max_characters):
                    candidate = ChunkCandidate(
                        start,
                        end,
                        content,
                        candidate.language,
                        candidate.symbol,
                        candidate.parent_signature,
                    )
                    break
        # shortcut: impossible two-line budgets retain bounded slices; normal defaults fit pairs.
        expanded.append(candidate)
    return expanded


def _within_bounds(content: str, *, max_lines: int, max_characters: int) -> bool:
    return (
        bool(content.strip())
        and len(content.rstrip("\n")) <= max_characters
        and (content.rstrip("\n").count("\n") + 1 <= max_lines)
    )


def _deduplicate_candidates(candidates: list[ChunkCandidate]) -> list[ChunkCandidate]:
    unique = {
        (
            candidate.start_line,
            candidate.end_line,
            candidate.content,
            candidate.language,
        ): candidate
        for candidate in candidates
        if candidate.content
    }
    return sorted(
        unique.values(),
        key=lambda candidate: (
            candidate.start_line,
            candidate.end_line,
            candidate.symbol or "",
            candidate.content,
        ),
    )


def _validate_limits(max_lines: int, max_characters: int, overlap_lines: int) -> None:
    if isinstance(max_lines, bool) or not isinstance(max_lines, int) or max_lines <= 0:
        raise ValueError("max_lines must be a positive integer")
    if (
        isinstance(max_characters, bool)
        or not isinstance(max_characters, int)
        or max_characters <= 0
    ):
        raise ValueError("max_characters must be a positive integer")
    if isinstance(overlap_lines, bool) or not isinstance(overlap_lines, int) or overlap_lines < 0:
        raise ValueError("overlap_lines must be a non-negative integer")
