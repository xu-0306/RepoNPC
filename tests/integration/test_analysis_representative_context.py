"""Synthetic source selection and dependency coverage, without live model quality claims."""

import sqlite3
from collections import Counter

import numpy as np
import pytest

from reponpc.admin.onboarding import _analysis_candidates, _analysis_config, _pack_analysis_context
from reponpc.bundles.index_reader import ReadOnlyIndex
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.manifests import DEPENDENCY_MANIFEST_PATTERNS, is_dependency_manifest
from reponpc.indexing.source_roles import source_role
from reponpc.indexing.sources import ResolvedConfiguration
from tests.integration.test_source_role_index import _index


def _selected(tmp_path, sources, monkeypatch=None):
    provider, snapshot, path = _index(tmp_path, sources)
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    if monkeypatch is not None:
        # Retrieval sees only the last section; coverage must recover the actual opening.
        hits = [key for key, path, line in reader.repository_outline(snapshot.slug) if line > 1]
        monkeypatch.setattr(reader, "hybrid_candidates", lambda *args, **kwargs: hits[-3:])
    ids = _analysis_candidates(reader, snapshot, provider.embed_query(["a", "b", "c"]))
    return reader, snapshot, ids


def test_root_opening_is_numbered_even_when_retrieval_only_finds_a_later_section(
    tmp_path, monkeypatch
):
    reader, _, ids = _selected(
        tmp_path,
        {
            "README.md": "# Jardín\nCoordina el riego de huertos vecinales.\n\n"
            "## Preparación\nInstala el programa.\n\n## Uso\nAbre la consola.\n",
            "src/water.rs": "pub fn irrigate() -> u32 {\n    5\n}\n",
            "requirements-prod.in": "# Runtime dependencies\nhttpx==0.28.0\n",
        },
        monkeypatch,
    )
    try:
        records = [reader.evidence(key) for key in ids]
        assert (records[0].path, records[0].start_line) == ("README.md", 1)
        assert records[1].source_role == "metadata"
        packed = _pack_analysis_context(reader, ids, 2000)
        assert ids[0] in packed.evidence_ids
        assert "Coordina el riego" in packed.text
        assert len(ids) == len(set(ids))
    finally:
        reader.close()


@pytest.mark.parametrize("count", [1, 1000])
def test_implementation_breadth_precedes_second_record_and_referenced_files_lead(tmp_path, count):
    sources = {
        f"src/zone_{n:04}.go": (
            "package garden\n\n"
            f"func Observe{n}() int {{\n    return Supply()\n}}\n\n"
            f"func Archive{n}() int {{\n    return {n}\n}}\n"
        )
        for n in range(count)
    }
    sources["src/water.go"] = "package garden\n\nfunc Supply() int {\n    return 7\n}\n"
    reader, snapshot, ids = _selected(tmp_path, sources)
    try:
        records = [reader.evidence(key) for key in ids]
        assert records[0].path == "src/water.go"
        assert records[0].symbol == "Supply"
        first_round = records[: min(count + 1, 200)]
        assert len({r.path for r in first_round}) == len(first_round)
        assert all(r.symbol is not None for r in first_round)
        again = _analysis_candidates(reader, snapshot, np.array([[1, 0, 0]] * 3, dtype=np.float32))
        assert again == ids
        assert len(ids) <= 200 and len(ids) == len(set(ids))
    finally:
        reader.close()


def test_single_source_has_deep_definitions_without_the_old_four_record_cap(tmp_path):
    body = "export const revision = 1;\n\n" + "\n\n".join(
        f"export function layer{n}(value: number) {{\n  return value + {n};\n}}" for n in range(12)
    )
    reader, _, ids = _selected(tmp_path, {"src/garden.ts": body})
    try:
        records = [reader.evidence(key) for key in ids]
        assert len(ids) > 4
        assert {r.symbol for r in records} >= {f"layer{n}" for n in range(12)}
    finally:
        reader.close()


def test_test_product_remains_represented_beside_long_documentation(tmp_path):
    reader, _, ids = _selected(
        tmp_path,
        {
            "README.md": "# Device contract suite\nChecks sensor protocols.\n\n"
            + "\n\n".join(f"## Protocol {n}\nA documented protocol variant.\n" for n in range(75)),
            "tests/sensor.test.ts": "export function protocol() {\n  return true;\n}\n",
        },
    )
    try:
        assert reader.evidence(ids[0]).source_role == "documentation"
        assert any(reader.evidence(key).source_role == "test" for key in ids[:6])
        assert len(ids) <= 200
    finally:
        reader.close()


def test_callable_body_precedes_container_and_opening_without_semantic_name_rules(tmp_path):
    reader, _, ids = _selected(
        tmp_path,
        {
            "src/habitats.py": (
                "from dataclasses import dataclass\n\n"
                "class Specimen:\n"
                + "".join(f"    measurement_{n} = {n}\n" for n in range(60))
                + "\ndef transform(values):\n    total = sum(values)\n    return total / 2\n"
            )
        },
    )
    try:
        records = [reader.evidence(key) for key in ids]
        assert records[0].symbol == "transform"
        assert records[1].start_line == 1
        assert any(r.symbol == "Specimen" for r in records)
    finally:
        reader.close()


@pytest.mark.parametrize(
    "path,body",
    [
        (
            "src/pond.py",
            "import garden\ndef inspect(data):\n"
            "    garden.transform(data)\n    return data.values()\n",
        ),
        (
            "src/pond.ts",
            "import garden from './garden';\n"
            "export function inspect(data) { garden.transform(data); return data.values(); }\n",
        ),
        (
            "src/pond.go",
            'package pond\nimport "garden"\n'
            "func Inspect(data Data) { garden.Transform(data); data.Values() }\n",
        ),
        (
            "src/pond.rs",
            "use crate::garden;\npub fn inspect() { garden::transform(); }\n",
        ),
    ],
)
def test_member_field_names_do_not_invent_cross_file_function_references(path, body):
    from reponpc.indexing.parsing import source_references

    references = source_references(body, path=path)
    assert "garden" in references
    assert not {"transform", "Transform", "values", "Values"} & references


@pytest.mark.parametrize("pattern", DEPENDENCY_MANIFEST_PATTERNS)
def test_all_shared_manifest_conventions_are_collected_and_classified(tmp_path, pattern):
    path = pattern.replace("*", "garden")
    content = "# declared dependency\ngarden-lib==3.8.2\n"
    reader, _, ids = _selected(tmp_path, {path: content})
    try:
        record = reader.evidence(ids[0])
        assert is_dependency_manifest(path)
        assert record.source_role == "metadata"
        assert record.metadata["source_type"] == "repository_metadata"
        assert record.content == content.rstrip("\n")
    finally:
        reader.close()


def test_manifest_names_in_documents_are_not_dependency_metadata(tmp_path):
    sources = {
        "docs/requirements-notes.txt": "# Example\nexample-lib==1.0.0\n",
        "docs/package.json": '{"example":true}\n',
        "docs/setup.py": "def demonstrate():\n    return 1\n",
        "requirements-guide.md": "# Notes\nDescribe prerequisites.\n",
    }
    reader, _, ids = _selected(tmp_path, sources)
    try:
        assert all(not is_dependency_manifest(path) for path in sources)
        assert all(reader.evidence(key).source_role != "metadata" for key in ids)
        assert (
            source_role("docs/requirements-notes.txt", sources["docs/requirements-notes.txt"])
            == "documentation"
        )
        assert all(
            reader.evidence(key).metadata["source_type"] != "repository_metadata" for key in ids
        )
    finally:
        reader.close()


@pytest.mark.parametrize("exclude,include", [(("requirements*.in",), ()), ((), ("src/**",))])
def test_explicit_policy_still_excludes_dependency_files(tmp_path, exclude, include):
    provider, snapshot, _ = _index(
        tmp_path / "base",
        {"requirements-garden.in": "# Pin\ngarden-lib==3.8.2\n", "src/garden.rb": "puts 2\n"},
    )
    config, content = _analysis_config(
        slug=snapshot.slug,
        ref=None,
        include=include,
        exclude=exclude,
        identity=provider.identity(),
        for_analysis=True,
    )
    built = IndexDatabaseBuilder(provider).build(
        config=config,
        configuration_source=ResolvedConfiguration(
            snapshot.slug, snapshot.commit_sha, "reponpc.yml", content, snapshot.github_html_url
        ),
        repositories=(snapshot,),
        output_path=tmp_path / "index.sqlite",
    )
    assert any(skip.path == "requirements-garden.in" for skip in built.skipped_sources)
    reader = ReadOnlyIndex.open(built.database_path, expected_embedding=provider.identity())
    try:
        assert {path for _, path, _ in reader.repository_outline(snapshot.slug)} == {
            "src/garden.rb"
        }
    finally:
        reader.close()


def test_dependency_collection_preserves_size_and_secret_exclusions(tmp_path):
    provider, snapshot, path = _index(
        tmp_path,
        {
            "requirements-garden.txt": "x" * (2 * 1024 * 1024 + 1),
            "Pipfile": "-----" + "BEGIN RSA PRIVATE KEY-----\nnot-a-real-key\n",
            "src/garden.rb": "puts 2\n",
        },
    )
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    try:
        assert Counter(path for _, path, _ in reader.repository_outline(snapshot.slug)) == {
            "src/garden.rb": 1
        }
    finally:
        reader.close()


def test_source_policy_rebuild_reuses_exact_passage_vectors_without_rechunking(
    tmp_path, monkeypatch
):
    import reponpc.indexing.index_database as database_module
    import reponpc.indexing.source_roles as roles_module
    from reponpc.indexing.passage_cache import PassageVectorCache

    provider, snapshot, _ = _index(
        tmp_path / "base",
        {
            "requirements-garden.in": "# Runtime\ngarden-lib==3.8.2\n",
            "setup.py": "def project_settings():\n    return dict(version='3.8.2')\n",
        },
    )
    config, content = _analysis_config(
        slug=snapshot.slug,
        ref=None,
        include=(),
        exclude=(),
        identity=provider.identity(),
        for_analysis=True,
    )
    source = ResolvedConfiguration(
        snapshot.slug, snapshot.commit_sha, "reponpc.yml", content, snapshot.github_html_url
    )
    calls = []
    embed = provider.embed_passages

    def counted(texts):
        calls.extend(texts)
        return embed(texts)

    monkeypatch.setattr(provider, "embed_passages", counted)
    cache = PassageVectorCache(tmp_path / "cache")

    def build(name):
        return (
            IndexDatabaseBuilder(provider, passage_cache=cache)
            .build(
                config=config,
                configuration_source=source,
                repositories=(snapshot,),
                output_path=tmp_path / name / "index.sqlite",
            )
            .database_path
        )

    with monkeypatch.context() as old_policy:
        old_policy.setattr(database_module, "is_dependency_manifest", lambda path: False)
        old_policy.setattr(roles_module, "is_dependency_manifest", lambda path: False)
        before = build("before")
    assert calls
    calls.clear()
    after = build("after")
    assert calls == []
    with sqlite3.connect(before) as first, sqlite3.connect(after) as second:
        sql = (
            "SELECT evidence_id, content, vector_f32_le FROM evidence "
            "JOIN embeddings USING(evidence_id) ORDER BY evidence_id"
        )
        assert first.execute(sql).fetchall() == second.execute(sql).fetchall()
        assert second.execute(
            "SELECT DISTINCT source_role FROM evidence WHERE evidence_class='REPOSITORY_FACT'"
        ).fetchall() == [("metadata",)]
