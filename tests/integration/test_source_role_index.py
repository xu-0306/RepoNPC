from __future__ import annotations

import json
import sqlite3
from datetime import UTC, datetime

import pytest

from reponpc.admin.onboarding import _analysis_candidates, _analysis_config, _pack_analysis_context
from reponpc.bundles.index_reader import IndexReadError, ReadOnlyIndex
from reponpc.bundles.manager import BundleManager
from reponpc.bundles.manifest import ManifestError, bundle_id_for, parse_bundle_manifest
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.sources import RepositoryBlob, ResolvedConfiguration, ResolvedRepository
from reponpc.runtime.database import RuntimeDatabase
from tests.integration.test_bundle_activation import _verified
from tools.measure_index_sources import MeasurementEmbedding, measure, synthetic_sources


def _index(tmp_path, sources=None, *, topics=()):
    sources = synthetic_sources() if sources is None else sources
    provider = MeasurementEmbedding()
    config, content = _analysis_config(
        slug="fixture/parcel-desk",
        ref=None,
        include=(),
        exclude=(),
        identity=provider.identity(),
        for_analysis=True,
    )
    snapshot = ResolvedRepository(
        "fixture/parcel-desk",
        "a" * 40,
        "main",
        "https://github.com/fixture/parcel-desk",
        tuple(
            RepositoryBlob(path, SourceEntryKind.REGULAR_FILE, len(text.encode()), text.encode())
            for path, text in sources.items()
        ),
        topics=topics,
    )
    built = IndexDatabaseBuilder(provider).build(
        config=config,
        configuration_source=ResolvedConfiguration(
            snapshot.slug, snapshot.commit_sha, "reponpc.yml", content, snapshot.github_html_url
        ),
        repositories=(snapshot,),
        output_path=tmp_path / "index.sqlite",
    )
    return provider, snapshot, built.database_path


def test_roles_are_stored_and_readonly_and_tests_remain_searchable(tmp_path):
    provider, snapshot, path = _index(tmp_path)
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    try:
        records = [
            reader.evidence(identifier)
            for identifier, _, _ in reader.repository_outline(snapshot.slug)
        ]
        assert {record.source_role for record in records} >= {"primary", "test", "documentation"}
        for record in records:
            assert record.source_role == record.metadata["source_role"]
        assert {record.path for record in records} >= {"SKILL.md", "README.zh-TW.md"}
        assert any(
            reader.evidence(identifier).source_role == "test"
            for identifier in reader.lexical_candidates("test_route_3", limit=100)
        )
        candidates = _analysis_candidates(
            reader, snapshot, provider.embed_query(["purpose", "flow", "architecture"])
        )
        selected = [reader.evidence(identifier) for identifier in candidates]
        assert selected[0].path == "README.md" and selected[0].start_line == 1
        assert sum(record.source_role == "test" for record in selected) <= len(selected) // 4
        packed = _pack_analysis_context(reader, candidates, 10000)
        assert "from fastapi import FastAPI" in packed.text
        assert "import sqlite3" in packed.text
        assert "A service for arranging parcel deliveries" in packed.text
        assert reader.evidence(packed.evidence_ids[0]).path == "README.md"
        with pytest.raises(sqlite3.OperationalError):
            reader._connection.execute("UPDATE evidence SET source_role = 'primary'")
    finally:
        reader.close()


@pytest.mark.parametrize("version", ["1", "2", "99"])
def test_old_and_future_index_versions_fail_safely_before_loading_vectors(tmp_path, version):
    provider, _, path = _index(tmp_path)
    with sqlite3.connect(path) as connection:
        connection.execute(
            "UPDATE bundle_meta SET value = ? WHERE key = 'index_schema_version'", (version,)
        )
        connection.execute("DROP TABLE embeddings")
    with pytest.raises(IndexReadError) as raised:
        ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    assert raised.value.code == "index_schema_incompatible"


def test_invalid_role_and_forged_schema_are_rejected_at_open(tmp_path):
    provider, _, path = _index(tmp_path)
    with sqlite3.connect(path) as connection:
        connection.execute("PRAGMA ignore_check_constraints = ON")
        connection.execute("UPDATE evidence SET source_role = 'owner_verified'")
    with pytest.raises(IndexReadError):
        ReadOnlyIndex.open(path, expected_embedding=provider.identity())


def test_test_only_product_still_has_analysis_evidence(tmp_path):
    provider, snapshot, path = _index(
        tmp_path, {"tests/test_contract.py": "def test_product():\n    assert 1 == 1\n"}
    )
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    try:
        candidates = _analysis_candidates(reader, snapshot, provider.embed_query(["a", "b", "c"]))
        assert candidates
        assert all(reader.evidence(identifier).source_role == "test" for identifier in candidates)
    finally:
        reader.close()


def test_test_product_with_readme_still_gets_implementation_coverage(tmp_path):
    sources = {
        "README.md": "# Contract suite\nThis product checks service contracts.\n",
        **{
            f"tests/test_contract_{number}.py": (
                f"def test_contract_{number}():\n"
                f"    actual = {number}\n    assert actual == {number}\n"
            )
            for number in range(8)
        },
    }
    provider, snapshot, path = _index(tmp_path, sources)
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    try:
        selected = [
            reader.evidence(identifier)
            for identifier in _analysis_candidates(
                reader, snapshot, provider.embed_query(["purpose", "flow", "architecture"])
            )
        ]
        assert selected[0].source_role == "documentation"
        assert sum(record.source_role == "test" for record in selected) == 8
    finally:
        reader.close()


def test_multilingual_measurement_has_no_single_line_records(tmp_path):
    result = measure(synthetic_sources(), tmp_path)
    assert result["records"] > 20
    assert result["single_line_records"] == 0
    assert result["tests_path_records"] > 90
    assert result["analysis_tests_path_ratio"] < 0.25


def test_root_markdown_still_obeys_secret_and_size_boundaries(tmp_path):
    provider, snapshot, path = _index(
        tmp_path,
        {
            "README.md": "# Product\nArrange deliveries.\n",
            "SKILL.md": "-----BEGIN RSA PRIVATE KEY-----\nfixture-canary\n",
            "README.zh-TW.md": "x" * (2 * 1024 * 1024 + 1),
        },
    )
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    try:
        assert {path for _, path, _ in reader.repository_outline(snapshot.slug)} == {"README.md"}
    finally:
        reader.close()


@pytest.mark.parametrize("version", [1, 2])
def test_old_retained_bundle_is_unavailable_after_restart_without_mutating_files(tmp_path, version):
    verified, provider = _verified(tmp_path, "current", 0)
    runtime = RuntimeDatabase(tmp_path / "runtime")
    runtime.initialize()
    manager = BundleManager(
        data_directory=tmp_path / "data",
        runtime_database=runtime,
        expected_embedding=provider.identity(),
    )
    manager.activate(verified)
    with manager.acquire_snapshot() as (_, _, public):
        directory = public.parent
    manager.close()
    manifest_path = directory / "manifest.json"
    manifest = json.loads(manifest_path.read_bytes())
    manifest["index_schema_version"] = version
    manifest_path.write_bytes(json.dumps(manifest).encode())
    before = {path: path.read_bytes() for path in directory.rglob("*") if path.is_file()}
    with pytest.raises(ManifestError):
        parse_bundle_manifest(manifest_path.read_bytes())
    restarted = BundleManager(
        data_directory=tmp_path / "data",
        runtime_database=runtime,
        expected_embedding=provider.identity(),
    )
    assert restarted.status().active_bundle_id is None
    assert {path: path.read_bytes() for path in directory.rglob("*") if path.is_file()} == before
    restarted.close()


def test_schema_three_missing_role_column_fails_safely(tmp_path):
    provider, _, path = _index(tmp_path)
    with sqlite3.connect(path) as connection:
        connection.execute("ALTER TABLE evidence DROP COLUMN source_role")
    with pytest.raises(IndexReadError) as error:
        ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    assert error.value.code == "index_schema_incompatible"


def test_raw_topics_are_search_hints_and_never_become_cited_source_content(tmp_path):
    provider, _snapshot, path = _index(
        tmp_path,
        {"README.md": "# Parcel\nArrange deliveries.\n"},
        topics=("delivery-routing-topic",),
    )
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    try:
        ids = reader.lexical_candidates("delivery-routing-topic", limit=5)
        assert ids
        evidence = reader.evidence(ids[0])
        assert evidence.metadata["github_topics"] == ["delivery-routing-topic"]
        assert evidence.path == "README.md"
        assert evidence.content == "# Parcel\nArrange deliveries."
        packed = reader.pack_context(ids, max_context_tokens=10000, token_counter=len)
        assert "delivery-routing-topic" not in packed.text
        assert "Arrange deliveries." in packed.text
    finally:
        reader.close()


def test_bundle_identity_changes_when_only_search_topics_change():
    values = dict(
        built_at=datetime(2026, 11, 10, tzinfo=UTC),
        configuration_bytes=b"fixture",
        repositories=(("fixture/parcel-desk", "a" * 40),),
        embedding=MeasurementEmbedding().identity(),
        parser_chunker_version="fixture-v3",
    )
    first = bundle_id_for(**values, repository_topics=(("fixture/parcel-desk", ("topic-a",)),))
    assert first == bundle_id_for(
        **values, repository_topics=(("fixture/parcel-desk", ("topic-a",)),)
    )
    assert first != bundle_id_for(
        **values, repository_topics=(("fixture/parcel-desk", ("topic-b",)),)
    )
