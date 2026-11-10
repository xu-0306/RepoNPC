"""Project context uses source structure, independent of natural-language intent."""

from dataclasses import replace

import pytest
import yaml

from reponpc.bundles.index_reader import ReadOnlyIndex, RetrievalFilters
from reponpc.config.models import validate_public_config
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.sources import RepositoryBlob, ResolvedConfiguration, ResolvedRepository
from tests.fixtures.bundles.site_languages import site_data
from tools.measure_index_sources import MeasurementEmbedding


@pytest.fixture
def overview_index(tmp_path):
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
    slugs = ("fiction/copper-garden", "fiction/tide-clock")
    data["repositories"] = [
        {
            **data["repositories"][0],
            "slug": slug,
            "claims": [],
            "include": ["**/*.rs", "**/*.go", "**/*.md", "**/*.toml"],
        }
        for slug in slugs
    ]
    sources = {
        "OVERVIEW.md": "# Irrigation\nWater plants on a schedule.\n",
        "Cargo.toml": '[package]\nname = "sprinkler"\nversion = "0.1.0"\n',
        "notes/history/stats.toml": "observations = 51\n",
        "engine/controller.rs": "use crate::ledger::Journal;\n\nfn irrigate() { Journal(); }\n",
        "engine/ledger.rs": "use std::collections::BTreeMap;\n\npub struct Journal {}\n",
        "screen/panel.go": "package panel\n\nfunc Display() { println(42) }\n",
        **{
            f"tests/check_{n}.rs": f"#[test]\nfn watering_{n}() {{ assert!(true); }}\n"
            for n in range(9)
        },
        "examples/guide.rs": 'fn example() { println!("watering walkthrough"); }\n',
    }
    config = validate_public_config(data)
    built = IndexDatabaseBuilder(provider).build(
        config=config,
        configuration_source=ResolvedConfiguration(
            slugs[0],
            "d" * 40,
            "reponpc.yml",
            yaml.safe_dump(data, sort_keys=False),
            f"https://github.com/{slugs[0]}",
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
                    for path, text in sources.items()
                ),
            )
            for slug in slugs
        ),
        output_path=tmp_path / "index.sqlite",
    )
    reader = ReadOnlyIndex.open(built.database_path, expected_embedding=provider.identity())
    try:
        yield reader, provider, slugs
    finally:
        reader.close()


@pytest.mark.parametrize(
    "question",
    ["¿Cómo está organizado?", "何でできていますか？", "使用什麼技術？"],  # noqa: RUF001
)
def test_project_overview_keeps_query_matches_and_connected_file_heads(overview_index, question):
    reader, provider, slugs = overview_index
    vector = provider.embed_query([question])[0]
    for slug in slugs:
        filters = RetrievalFilters(repository_slug=slug)
        before = reader.hybrid_candidates(
            question, query_vector=vector, filters=filters, final_limit=3
        )
        after = reader.hybrid_candidates(question, query_vector=vector, filters=filters)
        assert after[:3] == before[:3]
        assert after == reader.hybrid_candidates(question, query_vector=vector, filters=filters)
        records = [reader.evidence(key) for key in after]
        assert len(records) == 8
        assert {item.repository_slug for item in records} == {slug}
        assert {item.path for item in records} >= {
            "engine/controller.rs",
            "engine/ledger.rs",
            "Cargo.toml",
            "OVERVIEW.md",
        }
        heads = reader._project_overview(filters)
        assert {item.path for item in heads[:2]} == {"engine/controller.rs", "engine/ledger.rs"}
        assert all(item.start_line == 1 for item in heads)
        assert "notes/history/stats.toml" not in {item.path for item in heads}


def test_overview_obeys_filters_weights_limits_and_does_not_invent_sources(overview_index):
    reader, provider, slugs = overview_index
    vector = provider.embed_query(["watering walkthrough"])[0]
    filters = RetrievalFilters(repository_slug=slugs[0])
    original = reader.hybrid_candidates(
        "watering walkthrough", query_vector=vector, filters=filters
    )
    assert any(reader.evidence(key).source_role == "example" for key in original[:3])
    assert (
        reader.hybrid_candidates(
            "watering walkthrough", query_vector=vector, filters=filters, final_limit=2
        )
        == original[:2]
    )
    assert reader._project_overview(replace(filters, repository_slug="fiction/absent")) == []
    assert reader._project_overview(replace(filters, repository_slug="' OR 1=1 --")) == []
    assert reader._project_overview(replace(filters, language="unregistered")) == []
    assert reader._project_overview(replace(filters, evidence_class="OWNER_ASSERTION")) == []
    reader.retrieval_policy["source_weights"]["source_code"] = 0
    assert all(
        item.source_role in {"documentation", "metadata"}
        for item in reader._project_overview(filters)
    )
    reader.retrieval_policy["source_weights"]["repository_metadata"] = 0
    assert all(item.source_role == "documentation" for item in reader._project_overview(filters))


def test_comparison_pack_keeps_both_projects_under_existing_record_and_context_limits(
    overview_index,
):
    reader, provider, slugs = overview_index
    vector = provider.embed_query(["watering"])[0]
    rankings = [
        reader.hybrid_candidates(
            "watering", query_vector=vector, filters=RetrievalFilters(repository_slug=slug)
        )
        for slug in slugs
    ]
    ids = [key for pair in zip(*rankings, strict=True) for key in pair]
    packed = reader.pack_context(
        ids,
        max_context_tokens=5000,
        token_counter=len,
        required_repository_slugs=slugs,
        max_records=8,
    )
    assert len(packed.evidence_ids) == 8
    assert packed.token_count <= 5000
    assert {reader.evidence(key).repository_slug for key in packed.evidence_ids} == set(slugs)


def test_overview_preserves_query_ranked_test_and_example_representatives(
    overview_index, monkeypatch
):
    reader, provider, slugs = overview_index
    paths = (
        "OVERVIEW.md",
        "screen/panel.go",
        "engine/controller.rs",
        "engine/ledger.rs",
        "tests/check_0.rs",
        "examples/guide.rs",
    )
    candidates = [
        str(
            reader._connection.execute(
                "SELECT e.evidence_id FROM evidence e "
                "JOIN sources s ON s.source_id = e.source_id "
                "JOIN repositories r ON r.repo_id = s.repo_id "
                "WHERE r.slug = ? AND s.path = ? ORDER BY e.start_line LIMIT 1",
                (slugs[0], path),
            ).fetchone()[0]
        )
        for path in paths
    ]
    monkeypatch.setattr(reader, "lexical_candidates", lambda *args, **kwargs: candidates)
    monkeypatch.setattr("reponpc.bundles.index_reader.rank_vectors", lambda *args, **kwargs: [])
    selected = reader.hybrid_candidates(
        "irrigation",
        query_vector=provider.embed_query(["irrigation"])[0],
        filters=RetrievalFilters(repository_slug=slugs[0]),
    )
    records = [reader.evidence(key) for key in selected]
    assert {item.path for item in records} >= set(paths)
    assert [item.source_role for item in records[4:6]] == ["test", "example"]
    assert "Cargo.toml" in {item.path for item in records}
