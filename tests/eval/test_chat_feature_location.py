"""W4 everyday-language locations through generation, vectors, retrieval and packing.

The existing demo has four implementation features, two request-type guarantees
and two documented search features. Retain the hash-vector baseline and use word
fragments for the described pipeline and its missing-description control. These
are offline regression fixtures, not semantic model acceptance. Oracles are unchanged.
"""

from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass
from pathlib import Path

import numpy as np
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
from tests.unit.test_passage_descriptions import generator

W4_REQUIRED_HITS_PER_LOCALE = 8


class WordEmbedding(DeterministicEmbeddingProvider):
    """Offline character/word overlap; no project, symbol or question lookup."""

    def embed_passages(self, texts):
        values = np.zeros((len(texts), self.identity().dimension), dtype=np.float32)
        for row, text in enumerate(texts):
            words = re.findall(r"[a-z]{3,}|[^\x00-\x7f]{2,}", text.casefold())
            features = {word for word in words}
            features.update(word[n : n + 3] for word in words for n in range(len(word) - 2))
            for word in features:
                key = int.from_bytes(hashlib.sha256(word.encode()).digest()[:4], "big")
                values[row, key % values.shape[1]] += 1
            if not values[row].any():
                values[row, 0] = 1
        return values / np.linalg.norm(values, axis=1, keepdims=True)

    embed_query = embed_passages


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


@pytest.fixture(params=["baseline", "descriptions", "missing"])
def demo_chat(tmp_path, monkeypatch, request):
    provider = DeterministicEmbeddingProvider() if request.param == "baseline" else WordEmbedding()
    description_generator = None
    if request.param != "baseline":
        records = json.loads(
            (Path(__file__).parents[1] / "fixtures/feature_location_descriptions.json").read_text(
                encoding="utf-8"
            )
        )
        descriptions = {(item["path"], item["symbol"]): item for item in records}

        def respond(payload):
            if request.param == "missing":
                return {"items": []}
            return {
                "items": [
                    {
                        "number": item["number"],
                        "descriptions": {
                            language: descriptions[(item["path"], item["symbol"] or "")][language]
                            for language in payload["languages"]
                        },
                    }
                    for item in payload["passages"]
                ]
            }

        description_generator, _, _ = generator(tmp_path, respond)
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
    built = IndexDatabaseBuilder(provider, description_generator=description_generator).build(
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
        yield service, reader, chat, selections, request.param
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
    service, reader, chat, selections, mode = demo_chat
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
    if mode == "descriptions":
        assert hits >= W4_REQUIRED_HITS_PER_LOCALE
    elif mode == "baseline":
        assert hits == 2
        assert hits < W4_REQUIRED_HITS_PER_LOCALE
    else:
        # The same word provider must fail the gate when descriptions are removed.
        assert hits < W4_REQUIRED_HITS_PER_LOCALE


def test_location_scorer_counts_an_unselected_real_answer_as_a_miss(demo_chat):
    service, reader, _, selections, _ = demo_chat
    service.answer(message=f"reponpc-demo: {CASES[0].en}", locale="en", history=(), client_ip=None)
    selected = selections[-1]
    wrong = next(key for key in reader.vectors.evidence_ids if key not in selected)
    assert reader.evidence(wrong) is not None
    assert _hit({selected[0]}, selected)
    assert not _hit({wrong}, selected)
