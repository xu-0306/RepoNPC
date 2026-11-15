"""W2 everyday-language locations through the production chat retriever and packer.

The existing demo has four implementation features, two request-type guarantees
and two documented search features. Hash vectors make this an offline regression
baseline, not semantic model acceptance. Oracles use the original fixture only.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import pytest

from reponpc.bundles.index_reader import ReadOnlyIndex
from reponpc.config.models import load_public_config
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.sources import RepositoryBlob, ResolvedRepository
from tests.integration.test_chat_retrieval_diagnostics import service_for
from tests.integration.test_index_build import (
    FIXTURE_CONFIG,
    FIXTURE_REPOSITORY,
    FIXTURE_SHA,
    DeterministicEmbeddingProvider,
    _configuration_source,
)

# W4: replace observation-only scoring with assert hits >= this threshold per locale.
W4_REQUIRED_HITS_PER_LOCALE = 8


@dataclass(frozen=True)
class LocationCase:
    id: str
    path: str
    start_line: int
    end_line: int
    en: str
    zh_tw: str


CASES = (
    LocationCase(
        "L01",
        "src/retrieval_pipeline.py",
        6,
        8,
        "Where is the part that removes repeated search results while keeping their order?",
        "搜尋結果去掉重複項目又保留原本順序，是在哪裡做的？",  # noqa: RUF001
    ),
    LocationCase(
        "L02",
        "src/retrieval_pipeline.py",
        11,
        15,
        "Where is the part that turns a source number into a link people can open?",
        "把來源編號換成可以開啟的連結，是在哪裡做的？",  # noqa: RUF001
    ),
    LocationCase(
        "L03",
        "src/retrieval_pipeline.py",
        18,
        20,
        "Where does the app wrap project text so instructions inside it stay just data?",
        "把專案文字包起來，避免裡面的指令取得權限，是在哪裡做的？",  # noqa: RUF001
    ),
    LocationCase(
        "L04",
        "src/search_handler.ts",
        8,
        10,
        "Where is a visitor's question put together with their chosen language for searching?",
        "把訪客的問題和選擇的語言組成搜尋請求，是在哪裡做的？",  # noqa: RUF001
    ),
    LocationCase(
        "L05",
        "docs/architecture.md",
        3,
        7,
        "Where is searching for the exact words someone typed described?",
        "照著輸入的字詞精確查找資料，這個功能是在哪裡說明的？",  # noqa: RUF001
    ),
    LocationCase(
        "L06",
        "docs/architecture.md",
        3,
        7,
        "Where is finding information when someone uses different wording described?",
        "用不同說法也能找到意思相近的資料，這個功能是在哪裡說明的？",  # noqa: RUF001
    ),
    LocationCase(
        "L07",
        "src/search_handler.ts",
        3,
        6,
        "Where does a search restrict the chosen language to English or Traditional Chinese?",
        "搜尋只能選英文或繁體中文，這個限制是在哪裡定義的？",  # noqa: RUF001
    ),
    LocationCase(
        "L08",
        "src/search_handler.ts",
        3,
        6,
        "Where is the question in a search request protected against later reassignment?",
        "搜尋請求裡的問題不能在之後重新指定，這個保護是在哪裡定義的？",  # noqa: RUF001
    ),
)


@pytest.fixture
def demo_chat(tmp_path, monkeypatch):
    provider = DeterministicEmbeddingProvider()
    # Read only the existing eligible public fixture files, never excluded secret fixtures.
    paths = (
        "README.md",
        "pyproject.toml",
        "docs/architecture.md",
        "docs/adversarial-evidence.md",
        "docs/unsupported-claims.md",
        "src/retrieval_pipeline.py",
        "src/search_handler.ts",
    )
    blobs = []
    for path in paths:
        content = (FIXTURE_REPOSITORY / path).read_bytes()
        blobs.append(RepositoryBlob(path, SourceEntryKind.REGULAR_FILE, len(content), content))
    source = _configuration_source()
    repository = ResolvedRepository(
        source.repository_slug, FIXTURE_SHA, "main", source.github_html_url, tuple(blobs)
    )
    built = IndexDatabaseBuilder(provider).build(
        config=load_public_config(FIXTURE_CONFIG),
        configuration_source=source,
        repositories=(repository,),
        output_path=tmp_path / "index.sqlite",
    )
    reader = ReadOnlyIndex.open(built.database_path, expected_embedding=provider.identity())
    service, chat = service_for(reader, provider)
    selections = []
    original = reader.pack_context

    def pack(*args, **kwargs):
        packed = original(*args, **kwargs)
        selections.append(packed.evidence_ids)
        return packed

    monkeypatch.setattr(reader, "pack_context", pack)
    try:
        yield service, reader, chat, selections
    finally:
        reader.close()


def _expected_ids(reader, case):
    return {
        key
        for key, path, _ in reader.repository_outline("fixture-owner/reponpc-demo")
        if path == case.path
        and (item := reader.evidence(key)).start_line <= case.start_line
        and item.end_line >= case.end_line
    }


def _hit(expected, selected):
    return bool(expected.intersection(selected))


@pytest.mark.parametrize("locale", ["zh-TW", "en"])
def test_everyday_feature_locations_report_current_hits(demo_chat, locale, record_property):
    service, reader, chat, selections = demo_chat
    hits = 0
    assert len(CASES) == W4_REQUIRED_HITS_PER_LOCALE
    assert len({case.id for case in CASES}) == len(CASES)
    symbols = {
        item.symbol for key in reader.vectors.evidence_ids if (item := reader.evidence(key)).symbol
    }
    for case in CASES:
        question = case.en if locale == "en" else case.zh_tw
        assert all(symbol.casefold() not in question.casefold() for symbol in symbols)
        assert all(other.path.rsplit("/", 1)[-1] not in question for other in CASES)
        expected = _expected_ids(reader, case)
        assert expected, case.id
        service.answer(
            message=f"reponpc-demo: {question}", locale=locale, history=(), client_ip=None
        )
        selected = selections[-1]
        assert len(selected) == 8
        assert len(re.findall(r"\[UNTRUSTED DATA S\d+ ", chat.messages[0].content)) == len(selected)
        hit = _hit(expected, selected)
        hits += int(hit)
        print(f"W2 {locale} {case.id} hit={int(hit)}")
    assert chat.calls == len(CASES)
    record_property(f"feature_location_{locale}_hits", hits)
    record_property(f"feature_location_{locale}_total", len(CASES))
    print(f"W2 {locale} hits={hits}/{len(CASES)} target_after_W4={W4_REQUIRED_HITS_PER_LOCALE}")


def test_location_scorer_counts_an_unselected_real_answer_as_a_miss(demo_chat):
    service, reader, _, selections = demo_chat
    service.answer(message=f"reponpc-demo: {CASES[0].en}", locale="en", history=(), client_ip=None)
    selected = selections[-1]
    wrong = next(key for key in reader.vectors.evidence_ids if key not in selected)
    assert reader.evidence(wrong) is not None
    assert _hit({selected[0]}, selected)
    assert not _hit({wrong}, selected)
