"""Offline source-role ranking, comparison coverage and before/after measurement."""

from dataclasses import replace

import numpy as np
import pytest
import yaml

from reponpc.admin.onboarding import _analysis_config
from reponpc.bundles import index_reader
from reponpc.bundles.index_reader import ReadOnlyIndex, RetrievalFilters
from reponpc.chat.service import GroundedChatService
from reponpc.config.models import validate_public_config
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.sources import RepositoryBlob, ResolvedConfiguration, ResolvedRepository
from reponpc.providers.runtime import ProviderRuntime
from reponpc.retrieval.vector import VectorMatch
from tests.fixtures.bundles.site_languages import site_data
from tests.integration.test_chat_context import ContextChat
from tests.integration.test_chat_grounding_security import Bundles, Limits
from tests.integration.test_retrieval_policy import (
    _controlled_reader,
    _evidence,
    _set_ranked_evidence,
)
from tools.measure_index_sources import MeasurementEmbedding

SLUGS = ("fixture/parcel-desk", "fixture/route-board")
TECH_QUESTIONS = (
    "What technologies does this project use? Python FastAPI sqlite3",
    "這個專案用了哪些技術？Python FastAPI sqlite3",  # noqa: RUF001
    "这个项目使用哪些技术？Python FastAPI sqlite3",  # noqa: RUF001
    "¿Qué tecnologías utiliza el proyecto? Python FastAPI sqlite3",
)


class QueryEmbedding(MeasurementEmbedding):
    calls = 0

    def embed_query(self, texts):
        self.calls += 1
        return super().embed_query(texts)


@pytest.fixture
def role_index(tmp_path):
    provider = QueryEmbedding()
    analysis_config, _ = _analysis_config(
        slug=SLUGS[0],
        ref=None,
        include=(),
        exclude=(),
        identity=provider.identity(),
        for_analysis=False,
    )
    data = site_data(("en", "zh-TW", "zh-CN", "es"), default="en")
    data["retrieval"] = analysis_config.model_dump(mode="json")["retrieval"]
    data["repositories"] = [
        {
            **data["repositories"][0],
            "slug": slug,
            "claims": [],
            "role": {tag: "Delivery implementation" for tag in data["locales"]["supported"]},
            "summary": {tag: "Arrange parcel deliveries" for tag in data["locales"]["supported"]},
            "include": list(analysis_config.repositories[0].include),
        }
        for slug in SLUGS
    ]
    config = validate_public_config(data)
    content = yaml.safe_dump(data, sort_keys=False, allow_unicode=True)
    sources = {
        "README.md": "# Parcel deliveries\nPython FastAPI sqlite3 arrange deliveries.\n",
        "pyproject.toml": '[project]\nname = "parcel"\ndependencies = ["fastapi", "sqlite3"]\n',
        "src/service.py": "import sqlite3\nfrom fastapi import FastAPI\n\napp = FastAPI()\n"
        "\ndef deliver(address):\n    return address.strip()\n",
        "examples/client.py": 'def sample():\n    return "example walkthrough 範例 示例 ejemplo"\n',
        **{
            f"tests/test_delivery_{n}.py": f"def test_delivery_{n}():\n"
            '    """Python FastAPI sqlite3 regression assertions 測試 测试 pruebas."""\n'
            f"    assert {n} == {n}\n"
            for n in range(8)
        },
    }
    snapshots = tuple(
        ResolvedRepository(
            slug,
            "a" * 40,
            "main",
            f"https://github.com/{slug}",
            tuple(
                RepositoryBlob(
                    path, SourceEntryKind.REGULAR_FILE, len(text.encode()), text.encode()
                )
                for path, text in sources.items()
            ),
        )
        for slug in SLUGS
    )
    built = IndexDatabaseBuilder(provider).build(
        config=config,
        configuration_source=ResolvedConfiguration(
            SLUGS[0], "a" * 40, "reponpc.yml", content, f"https://github.com/{SLUGS[0]}"
        ),
        repositories=snapshots,
        output_path=tmp_path / "index.sqlite",
    )
    reader = ReadOnlyIndex.open(built.database_path, expected_embedding=provider.identity())
    try:
        yield reader, provider
    finally:
        reader.close()


@pytest.mark.parametrize("question", TECH_QUESTIONS)
def test_technology_questions_keep_primary_and_readme_or_dependencies(role_index, question):
    reader, provider = role_index
    ids = reader.hybrid_candidates(question, query_vector=provider.embed_query([question])[0])
    records = [reader.evidence(key) for key in ids]
    assert len(records) == 8
    assert "primary" in {record.source_role for record in records[:4]}
    assert {record.source_role for record in records[:4]} & {"metadata", "documentation"}
    assert {record.repository_slug for record in records} == set(SLUGS)
    assert sum(record.source_role == "test" for record in records) < len(records)


@pytest.mark.parametrize(
    ("question", "role"),
    [
        ("regression assertions", "test"),
        ("測試", "test"),
        ("测试", "test"),
        ("pruebas", "test"),
        ("example walkthrough", "example"),
        ("範例", "example"),
        ("示例", "example"),
        ("ejemplo", "example"),
    ],
)
def test_specific_test_and_example_queries_still_retrieve_supplements(role_index, question, role):
    reader, provider = role_index
    ids = reader.hybrid_candidates(question, query_vector=provider.embed_query([question])[0])
    assert any(reader.evidence(key).source_role == role for key in ids[:3])


def test_role_weight_measurement_top_eight_before_after(role_index):
    reader, provider = role_index
    question = TECH_QUESTIONS[0]
    vector = provider.embed_query([question])[0]
    before = reader.hybrid_candidates(question, query_vector=vector, role_aware=False)
    after = reader.hybrid_candidates(question, query_vector=vector)
    counts = [
        sum(reader.evidence(key).source_role == "test" for key in ids) for ids in (before, after)
    ]
    print(f"role-ranking top8 tests: before={counts[0]}/8 after={counts[1]}/8")
    assert len(before) == len(after) == 8
    assert counts[1] < counts[0]
    assert reader.hybrid_candidates(question, query_vector=vector) == after


@pytest.mark.parametrize("locale", ["en", "zh-TW", "zh-CN", "es"])
def test_comparison_with_real_role_index_keeps_both_projects_and_single_calls(role_index, locale):
    reader, provider = role_index
    bundles = Bundles()
    bundles.index = reader
    chat = ContextChat()
    service = GroundedChatService(
        bundles=bundles,
        providers=ProviderRuntime(chat=chat, embedding=provider),
        limits=Limits(),
        max_output_tokens=100,
        timeout_seconds=5,
    )
    answer = service.answer(
        message=f"Compare {SLUGS[0]} and {SLUGS[1]}: Python FastAPI sqlite3",
        locale=locale,
        history=(),
        client_ip=None,
    )
    assert {citation.repository for citation in answer.citations} == set(SLUGS)
    assert 2 <= answer.evidence_count <= 8
    assert chat.calls == provider.calls == 1
    for slug in SLUGS:
        ids = reader.hybrid_candidates(
            TECH_QUESTIONS[0],
            query_vector=np.array([1, 0, 0], dtype=np.float32),
            filters=RetrievalFilters(repository_slug=slug),
        )
        assert all(reader.evidence(key).repository_slug == slug for key in ids)


def test_semantic_margin_promotes_relevant_supplements_without_keyword_intent(
    tmp_path, monkeypatch
):
    reader, _ = _controlled_reader(tmp_path)
    try:
        evidence = {
            key: replace(_evidence(key), source_role=role)
            for key, role in (("test", "test"), ("example", "example"), ("core", "primary"))
        }
        _set_ranked_evidence(
            reader, monkeypatch, lexical=list(evidence), vector=list(evidence), evidence=evidence
        )
        vector = reader.vectors.values[0]
        assert reader.hybrid_candidates("任意の質問", query_vector=vector)[0] == "core"
        monkeypatch.setattr(
            index_reader,
            "rank_vectors",
            lambda *args, **kwargs: [
                VectorMatch("test", 0.9),
                VectorMatch("example", 0.85),
                VectorMatch("core", 0.5),
            ],
        )
        assert reader.hybrid_candidates("任意の質問", query_vector=vector) == [
            "test",
            "example",
            "core",
        ]
        reader.retrieval_policy["fusion"]["vector_weight"] = 0
        assert reader.hybrid_candidates("任意の質問", query_vector=vector)[0] == "core"
    finally:
        reader.close()


def test_ties_unknown_roles_and_test_only_projects_are_safe(tmp_path, monkeypatch):
    reader, _ = _controlled_reader(tmp_path)
    try:
        evidence = {
            key: replace(_evidence(key), source_role=role)
            for key, role in (("a", "primary"), ("b", "future-role"), ("c", "test"))
        }
        _set_ranked_evidence(
            reader,
            monkeypatch,
            lexical=["a", "b", "c"],
            vector=["c", "b", "a"],
            evidence=evidence,
        )
        # a and c have equal RRF, while the unknown role remains neutral.
        query = reader.vectors.values[0]
        first = reader.hybrid_candidates("question", query_vector=query)
        assert first == ["a", "b", "c"]
        assert first == reader.hybrid_candidates("question", query_vector=query)
        assert first.index("a") < first.index("c")
        assert "b" in first
        evidence["a"] = replace(evidence["a"], source_role="test")
        evidence["b"] = replace(evidence["b"], source_role="example")
        assert reader.hybrid_candidates("question", query_vector=query) == ["a", "c", "b"]
    finally:
        reader.close()
