"""ADR-102: read-only index tools, top-k setting, structural refusal and usage recording."""

from __future__ import annotations

import json
import logging
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from typing import Any

import pytest
import yaml

from reponpc.bundles.index_reader import ReadOnlyIndex
from reponpc.bundles.manager import BundleStatus
from reponpc.chat.answers import validate_v2_answer
from reponpc.chat.service import GroundedChatService, _answer_schema
from reponpc.chat.tools import IndexTools, SelectionError, action_schema
from reponpc.config.models import validate_public_config
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.sources import RepositoryBlob, ResolvedConfiguration, ResolvedRepository
from reponpc.providers import (
    ProviderCapabilities,
    ProviderError,
    ProviderFailureCode,
    ProviderHealth,
    ProviderMessage,
    ProviderResult,
    ProviderUsage,
)
from reponpc.providers.runtime import ProviderRuntime
from reponpc.runtime.chat_answer_settings import ChatAnswerSettings
from tests.fixtures.bundles.site_languages import site_data
from tools.measure_index_sources import MeasurementEmbedding

SLUGS = ("fiction/copper-garden", "fiction/tide-clock")
QUESTION = "How does copper-garden schedule watering?"
REFUSAL_PROBE = "How old is the author of copper-garden?"


@pytest.fixture
def index(tmp_path):
    provider = MeasurementEmbedding()
    data = site_data(("en", "zh-TW"), default="en")
    identity = provider.identity()
    data["retrieval"]["embedding"] = {
        "adapter": identity.adapter,
        "model": identity.model_id,
        "dimension": identity.dimension,
        "normalized": identity.normalized,
        "query_prefix": identity.query_prefix,
        "passage_prefix": identity.passage_prefix,
    }
    data["repositories"] = [
        {
            **data["repositories"][0],
            "slug": slug,
            "claims": [],
            "include": ["**/*.rs", "**/*.md", "**/*.toml"],
        }
        for slug in SLUGS
    ]
    sources = {
        "OVERVIEW.md": "# Irrigation\nWater plants on a schedule.\n",
        "Cargo.toml": '[package]\nname = "sprinkler"\nversion = "0.1.0"\n',
        "engine/controller.rs": "use crate::ledger::Journal;\n\nfn irrigate() { Journal(); }\n",
        "engine/ledger.rs": "pub struct Journal {}\n",
        **{
            f"tests/check_{n}.rs": f"#[test]\nfn watering_{n}() {{ assert!(true); }}\n"
            for n in range(14)
        },
    }
    other_only = {"clock/only_tide.rs": "fn tick() { /* tide only */ }\n"}
    config = validate_public_config(data)
    built = IndexDatabaseBuilder(provider).build(
        config=config,
        configuration_source=ResolvedConfiguration(
            SLUGS[0],
            "d" * 40,
            "reponpc.yml",
            yaml.safe_dump(data, sort_keys=False),
            f"https://github.com/{SLUGS[0]}",
        ),
        repositories=tuple(
            ResolvedRepository(
                slug,
                "d" * 40,
                "trunk",
                f"https://github.com/{slug}",
                tuple(
                    RepositoryBlob(
                        path, SourceEntryKind.REGULAR_FILE, len(text.encode()), text.encode()
                    )
                    for path, text in {**sources, **(other_only if n else {})}.items()
                ),
            )
            for n, slug in enumerate(SLUGS)
        ),
        output_path=tmp_path / "index.sqlite",
    )
    reader = ReadOnlyIndex.open(built.database_path, expected_embedding=provider.identity())
    try:
        yield reader
    finally:
        reader.close()


def _ids(reader: ReadOnlyIndex, path: str, slug: str) -> list[str]:
    return reader.file_chunks(path, (slug,))


def _tools(reader, projects=(), max_choices=20, search=lambda _q: []):
    return IndexTools(reader, tuple(projects), max_choices, search)


def _json(action: str, **fields: Any) -> str:
    return json.dumps({"action": action, "query": "", "path": "", "ids": [], **fields})


# --- tool scope -------------------------------------------------------------------


@pytest.mark.parametrize(
    "path",
    [
        "../../.env",
        "..\\..\\.env",
        "C:\\Windows\\win.ini",
        "C:/Windows/win.ini",
        "/etc/passwd",
        "overview.md",  # case-changed
        "OVERVIEW.MD",
        "engine/../OVERVIEW.md",
        "./OVERVIEW.md",
        "OVERVIEW.md ",
        "OVERVIEW.md\x00.txt",
        "",
    ],
)
def test_read_file_outside_the_index_is_not_found(index, path, caplog) -> None:
    caplog.set_level(logging.DEBUG)
    tools = _tools(index, SLUGS)
    assert tools.read_file(path) == "not found"
    assert tools.stats.not_in_index == 1
    assert tools.shown == {}
    assert path.strip() == "" or path not in caplog.text


def test_read_file_returns_indexed_chunks_in_line_order_within_the_project(index) -> None:
    tools = _tools(index, SLUGS[:1])
    text = tools.read_file("OVERVIEW.md")
    assert "Water plants on a schedule." in text
    assert SLUGS[0] in text
    assert tools.read_file("clock/only_tide.rs") == "not found"  # other project's file
    assert _tools(index, SLUGS[1:]).read_file("clock/only_tide.rs") != "not found"
    assert _tools(index, ()).read_file("clock/only_tide.rs") != "not found"
    ids = index.file_chunks("OVERVIEW.md", SLUGS[:1])
    lines = [index.evidence(key).start_line for key in ids]
    assert lines == sorted(lines)


def test_read_file_result_is_capped(index) -> None:
    tools = _tools(index, SLUGS[:1])
    tools._index = type(
        "Big",
        (),
        {
            "file_chunks": lambda _s, _p, _q: ["x"],
            "evidence": lambda _s, _k: type(
                "E",
                (),
                {
                    "repository_slug": "a/b",
                    "path": "big.txt",
                    "symbol": None,
                    "start_line": 1,
                    "end_line": 2,
                    "content": "A" * 50_000,
                },
            )(),
        },
    )()
    assert len(tools.read_file("big.txt")) <= 12_000


def test_answer_may_only_choose_numbers_shown_in_this_request(index) -> None:
    tools = _tools(index, SLUGS[:1], max_choices=2)
    ids = _ids(index, "OVERVIEW.md", SLUGS[0]) + _ids(index, "Cargo.toml", SLUGS[0])
    tools.render(ids)
    assert set(tools.shown) == {1, 2}
    assert tools.parse(_json("answer", ids=[2, 1])) == ("answer", [2, 1])
    for bad in (
        _json("answer", ids=[3]),  # not shown
        _json("answer", ids=[0]),
        _json("answer", ids=[1, 1]),  # duplicate
        _json("answer", ids=[1, 2, 2]),
        _json("answer", ids=[True]),
        _json("answer", ids=["1"]),
        _json("answer", ids=[1.0]),
        _json("answer", ids="1"),
        _json("search", query=""),
        _json("read_file", path="x" * 2001),
        _json("search", query="x" * 2001),
        _json("shell", query="ls"),
        '{"action":"answer","action":"search","ids":[1]}',  # duplicate key
        "not json",
        "[]",
        "null",
    ):
        with pytest.raises(SelectionError):
            tools.parse(bad)
    tools3 = _tools(index, SLUGS[:1], max_choices=1)
    tools3.render(ids)
    with pytest.raises(SelectionError):  # over the configured chunk count
        tools3.parse(_json("answer", ids=[1, 2]))


def test_action_schema_is_closed_and_caps_ids() -> None:
    schema = action_schema(7)
    assert schema["additionalProperties"] is False
    assert schema["required"] == ["action", "query", "path", "ids"]
    assert schema["properties"]["action"]["enum"] == ["search", "read_file", "answer"]
    assert schema["properties"]["ids"]["maxItems"] == 7


def test_loop_rounds_invalid_actions_and_caps(index) -> None:
    initial = _ids(index, "OVERVIEW.md", SLUGS[0])

    def run(responses, search=lambda _q: [], max_choices=20):
        tools = _tools(index, SLUGS[:1], max_choices, search)
        queue = list(responses)
        outputs = []

        def call(messages):
            outputs.append(messages[-1]["content"])
            return queue.pop(0)

        return tools, tools.run(initial, "q", call), outputs

    tools, chosen, _ = run([_json("answer", ids=[1])])
    assert chosen == initial[:1] and tools.stats.model_calls == 1 and not tools.stats.fallback

    # Three tool rounds without an answer: normal retrieval, no fourth model call.
    tools, chosen, _ = run([_json("read_file", path="Cargo.toml")] * 3)
    assert chosen is None and tools.stats.model_calls == 3 and tools.stats.fallback

    # Two invalid actions: fallback.
    tools, chosen, _ = run(["nope", _json("answer", ids=[9])])
    assert chosen is None and tools.stats.invalid_actions == 2 and tools.stats.model_calls == 2

    # One invalid action, then a valid answer still works.
    tools, chosen, _ = run(["nope", _json("answer", ids=[1])])
    assert chosen == initial[:1]

    # Empty ids is a deliberate "evidence is insufficient".
    tools, chosen, _ = run([_json("answer", ids=[])])
    assert chosen == []

    # Search shows at most 10 new results and never repeats shown ones.
    many = [
        key
        for path in ("Cargo.toml", "engine/controller.rs", "engine/ledger.rs")
        for key in _ids(index, path, SLUGS[0])
    ] + [key for n in range(14) for key in _ids(index, f"tests/check_{n}.rs", SLUGS[0])]
    tools, chosen, outputs = run(
        [_json("search", query="q"), _json("answer", ids=[1])], search=lambda _q: initial + many
    )
    assert len(tools.shown) == 1 + 10
    assert outputs[1].count('"id"') == 10


# --- service ----------------------------------------------------------------------


class Permit:
    def __enter__(self) -> Permit:
        return self

    def __exit__(self, *_args: object) -> None:
        return None


@dataclass
class Limits:
    usage: list[ProviderUsage | None] = field(default_factory=list)

    def acquire(self, _client_ip: str) -> Permit:
        return Permit()

    def record_usage(self, usage: ProviderUsage | None) -> None:
        self.usage.append(usage)


class Bundles:
    def __init__(self, reader: ReadOnlyIndex) -> None:
        self.reader = reader

    @contextmanager
    def acquire(self) -> Iterator[ReadOnlyIndex]:
        yield self.reader

    def status(self) -> BundleStatus:
        return BundleStatus("fixture-index", None, None)


ANSWER = {
    "segments": [
        {
            "kind": "project",
            "text": "The controller runs the watering schedule.",
            "source_ids": ["S1"],
        }
    ],
    "insufficient_evidence": False,
}
IRRELEVANT_REFUSAL = {
    "segments": [
        {"kind": "project", "text": "Nothing here confirms that.", "source_ids": ["S1", "S2"]}
    ],
    "insufficient_evidence": True,
}


@dataclass
class Chat:
    selection: list[Any] = field(default_factory=list)
    answer: dict[str, Any] = field(default_factory=lambda: ANSWER)
    calls: list[tuple[str, dict[str, Any]]] = field(default_factory=list)

    def capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(False, True, True, True, True, 32768, 4096)

    def health(self) -> ProviderHealth:
        return ProviderHealth(True, "2026-11-18T00:00:00Z")

    def generate(
        self,
        messages: tuple[ProviderMessage, ...],
        response_schema: dict[str, Any],
        max_output_tokens: int,
        timeout: float,
    ) -> ProviderResult:
        del messages, max_output_tokens, timeout
        kind = "selection" if "action" in response_schema["properties"] else "answer"
        self.calls.append((kind, response_schema))
        if kind == "selection":
            step = self.selection.pop(0)
            if isinstance(step, Exception):
                raise step
            return ProviderResult(step, "stop", ProviderUsage(100, 10), None, 1.0)
        return ProviderResult(self.answer, "stop", ProviderUsage(1000, 50), None, 1.0)

    def kinds(self) -> list[str]:
        return [kind for kind, _ in self.calls]


def _service(reader, chat, settings, limits=None):
    runtime = ProviderRuntime(chat=chat, embedding=MeasurementEmbedding())
    return GroundedChatService(
        bundles=Bundles(reader),
        providers=runtime,
        limits=limits or Limits(),
        max_output_tokens=4096,
        timeout_seconds=30,
        answer_settings=(lambda: settings()) if callable(settings) else (lambda: settings),
    )


def _ask(service, message=QUESTION):
    return service.answer(
        message=message,
        locale="en",
        history=(),
        client_ip="127.0.0.1",
        allow_retry=False,
    )


def test_tools_off_makes_no_selection_call_and_records_the_answer_call(index) -> None:
    limits, chat = Limits(), Chat()
    delivery = _ask(_service(index, chat, ChatAnswerSettings(20, False), limits))
    assert chat.kinds() == ["answer"]
    assert len(limits.usage) == 1
    assert delivery.citations and not delivery.insufficient_evidence


def test_tools_on_counts_every_model_call(index) -> None:
    limits = Limits()
    chat = Chat(
        selection=[
            _json("search", query="watering"),
            _json("read_file", path="OVERVIEW.md"),
            _json("answer", ids=[1]),
        ]
    )
    delivery = _ask(_service(index, chat, ChatAnswerSettings(20, True), limits))
    assert chat.kinds() == ["selection"] * 3 + ["answer"]
    assert len(limits.usage) == 4
    assert [u.input_tokens for u in limits.usage] == [100, 100, 100, 1000]
    assert delivery.evidence_count == 1 and delivery.citations
    schema = chat.calls[0][1]
    assert schema["properties"]["ids"]["maxItems"] == 20


def test_selection_provider_error_falls_back_to_normal_retrieval(index) -> None:
    limits = Limits()
    chat = Chat(selection=[ProviderError(ProviderFailureCode.UNAVAILABLE)])
    delivery = _ask(_service(index, chat, ChatAnswerSettings(20, True), limits))
    assert chat.kinds() == ["selection", "answer"]
    assert len(limits.usage) == 1
    assert delivery.citations and delivery.evidence_count > 1


def test_invalid_actions_and_round_limit_fall_back(index) -> None:
    chat = Chat(selection=["junk", _json("answer", ids=[99])])
    delivery = _ask(_service(index, chat, ChatAnswerSettings(20, True)))
    assert chat.kinds() == ["selection", "selection", "answer"] and delivery.citations
    chat = Chat(selection=[_json("read_file", path="../../.env")] * 3)
    delivery = _ask(_service(index, chat, ChatAnswerSettings(20, True)))
    assert chat.kinds() == ["selection"] * 3 + ["answer"] and delivery.citations


def test_model_reporting_no_usable_evidence_gets_the_fixed_refusal(index) -> None:
    chat = Chat(selection=[_json("answer", ids=[])])
    limits = Limits()
    delivery = _ask(_service(index, chat, ChatAnswerSettings(20, True), limits), REFUSAL_PROBE)
    assert chat.kinds() == ["selection"]  # no answer call
    assert delivery.insufficient_evidence and delivery.citations == ()
    assert len(limits.usage) == 1


@pytest.mark.parametrize("tools", [False, True])
@pytest.mark.parametrize("count", [1, 8, 20])
def test_unanswerable_question_ends_in_fixed_refusal_without_citations(
    index, tools: bool, count: int
) -> None:
    # Evidence is present and related, but the model reports it cannot answer and
    # still attaches sources: the backend must show the fixed reply and no citation.
    chat = Chat(selection=[_json("answer", ids=[1])] if tools else [], answer=IRRELEVANT_REFUSAL)
    delivery = _ask(_service(index, chat, ChatAnswerSettings(count, tools)), REFUSAL_PROBE)
    assert delivery.insufficient_evidence is True
    assert delivery.citations == ()
    assert "Nothing here confirms" not in delivery.answer_markdown
    assert (
        delivery.answer_markdown == validate_v2_answer(IRRELEVANT_REFUSAL, {}, "en").answer_markdown
    )


def test_chunk_count_applies_to_the_next_request_without_restart(index) -> None:
    current = {"settings": ChatAnswerSettings(3, False)}
    service = _service(index, Chat(), lambda: current["settings"])
    assert _ask(service).evidence_count == 3
    current["settings"] = ChatAnswerSettings(20, False)
    assert _ask(service).evidence_count > 3
    current["settings"] = ChatAnswerSettings(1, False)
    assert _ask(service).evidence_count == 1


def test_answer_prompt_and_schema_keep_citations_within_the_validator_limits(index) -> None:
    schema = _answer_schema(("S1", "S2"))
    segments = schema["properties"]["segments"]
    assert segments["maxItems"] == 16
    assert segments["items"]["properties"]["source_ids"]["maxItems"] == 8
    chat = Chat()
    _ask(_service(index, chat, ChatAnswerSettings(20, False)))
    assert chat.calls[0][1]["properties"]["segments"]["maxItems"] == 16
