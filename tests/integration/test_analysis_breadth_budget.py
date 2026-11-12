"""Whole-record analysis coverage under the estimated token budget (AC-109/112)."""

import json
import threading
from dataclasses import replace

import pytest

from reponpc.admin import onboarding as module
from reponpc.bundles.index_reader import ReadOnlyIndex
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.sources import RepositoryBlob, ResolvedRepository
from reponpc.providers.contracts import request_context_cost, text_context_cost
from tests.integration.test_source_role_index import _index
from tests.unit.test_guided_onboarding import FakeResolver, TinyContextFakeChat, _service


def _sources(language="ja", count=30):
    introductions = {
        "ja": "水辺の観測を整理する仕組みです。",
        "zh-CN": "这个工具整理湿地观测并生成记录。",
        "en": "Organize observations of a wetland. ",
    }
    prose = introductions[language]
    # The first, citable record stays small; the full README is about 3000 characters.
    readme = "# Wetland\n" + prose + "\n\n## Details\n" + (prose + " datum ") * 150
    sources = {"README.md": readme[:3000], "requirements-marsh.in": "httpx==0.28.0\n"}
    for n in range(count):
        sources[f"src/reed_{n:02}.rs"] = "\n\n".join(
            f"pub fn observe_{n}_{size}() -> u32 {{\n"
            + "    // "
            + "d" * 60
            + "\n"
            + ("    // " + "p" * 60 + "\n") * size
            + f"    {n}\n}}"
            for size in (9, 28, 56)
        )
    return sources


def _pack(tmp_path, sources):
    provider, snapshot, path = _index(tmp_path / "index", sources)
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    service, _, _, _ = _service(tmp_path / "service", analysis_max_output_tokens=16384)
    runtime, _ = service._provider_dependencies()
    ids = module._analysis_candidates(reader, snapshot, provider.embed_query(["a", "b", "c"]))
    input_budget = service._analysis_context_budget(
        slug=snapshot.slug, candidate_ids=ids, providers=runtime, output_tokens=16384
    )
    overview = module._analysis_overview(
        reader,
        snapshot,
        {"description": "Wetland observations"},
        max_context_cost=input_budget // module.ANALYSIS_OVERVIEW_BUDGET_DIVISOR,
    )
    budget = service._analysis_context_budget(
        slug=snapshot.slug,
        candidate_ids=ids,
        providers=runtime,
        output_tokens=16384,
        overview=overview,
    )
    ids = module._analysis_candidates(
        reader, snapshot, provider.embed_query(["a", "b", "c"]), budget=budget
    )
    packed = module._pack_analysis_context(reader, ids, budget)
    return reader, snapshot, ids, overview, budget, packed


@pytest.mark.parametrize("language", ["ja", "zh-CN", "en"])
def test_default_budget_covers_eight_implementation_files(tmp_path, language):
    reader, snapshot, ids, overview, budget, packed = _pack(tmp_path, _sources(language))
    try:
        records = [reader.evidence(key) for key in packed.evidence_ids]
        primary = {record.path for record in records if record.source_role == "primary"}
        print(
            f"BREADTH {language} candidates={len(ids)} overview={text_context_cost(overview)} "
            f"budget={budget} packed={len(records)} primary={len(primary)}"
        )
        assert len(primary) >= 8
        assert len(records) >= 5  # v9 ASCII fixture packed five sources (two primary files).
        assert records[0].path == "README.md" and records[0].start_line == 1
        assert records[1].path == "requirements-marsh.in"
        assert len(ids) <= 200 and len(ids) == len(set(ids))
        source_ids = tuple(f"S{n}" for n in range(1, len(records) + 1))
        messages = module._analysis_messages(snapshot.slug, packed.text, source_ids, overview)
        schema = module._analysis_response_schema(source_ids)
        module._validate_analysis_request(
            messages, schema, output_tokens=16384, max_context_tokens=32768
        )
        assert request_context_cost(messages, schema) + 16384 + 256 <= 32768
        for ordinal, record in enumerate(records, 1):
            fact = module._fact_payload(record)
            assert (
                f"path={fact['path']} lines={fact['start_line']}-{fact['end_line']}]" in packed.text
            )
            assert record.content in packed.text
            assert f"[UNTRUSTED DATA S{ordinal} " in packed.text
    finally:
        reader.close()


@pytest.mark.parametrize("count", [1, 3, 7])
def test_fewer_than_eight_files_all_receive_a_whole_representative(tmp_path, count):
    reader, _, _, _, _, packed = _pack(tmp_path, _sources("zh-CN", count))
    try:
        assert {
            reader.evidence(key).path
            for key in packed.evidence_ids
            if reader.evidence(key).source_role == "primary"
        } == {f"src/reed_{n:02}.rs" for n in range(count)}
    finally:
        reader.close()


@pytest.mark.parametrize("limit", [0, 1, 90, 150, 257, 512, 1024, 9999])
def test_overview_caps_whole_serialized_cost_and_preserves_unicode(limit):
    text = '森e\u0301🌱"\\' * 2000
    overview = module._analysis_overview(
        None, None, {"description": text, "topics": [text]}, max_context_cost=limit
    )
    assert text_context_cost(overview) <= min(limit, module.ANALYSIS_OVERVIEW_MAX_COST)
    if overview:
        payload = overview.split("\n", 1)[1].rsplit("\n", 1)[0]
        values = json.loads(payload)
        assert json.loads(json.dumps(values).encode("utf8")) == values
        prefix = values.get("description", "")
        assert text.startswith(prefix)
        assert not prefix or len(prefix) == len(text) or text[len(prefix)] != "\u0301"
        assert "readme_head" not in values


def test_renamed_files_and_functions_keep_breadth_without_semantic_name_rules(tmp_path):
    sources = _sources("ja")
    renamed = {
        path.replace("reed_", "peat_"): text.replace("observe_", "measure_")
        for path, text in sources.items()
    }
    reader, _, _, _, _, packed = _pack(tmp_path, renamed)
    try:
        paths = {reader.evidence(key).path for key in packed.evidence_ids}
        assert len(paths & {f"src/peat_{n:02}.rs" for n in range(30)}) >= 8
        assert not any("reed_" in path for path in paths)
    finally:
        reader.close()


@pytest.mark.parametrize("extension", ["rs", "py"])
def test_affordable_callable_precedes_cheap_header_and_unaffordable_body(tmp_path, extension):
    sources = _sources("ja", 12)
    if extension == "py":
        sources = {
            path.replace(".rs", ".py"): (
                "import decimal\n\n"
                + "\n\n".join(
                    f"def gauge_{n}_{size}():\n" + "    # observation\n" * size + "    return 1\n"
                    for size in (15, 60, 220)
                )
                if path.endswith(".rs")
                else text
            )
            for n, (path, text) in enumerate(sources.items())
        }
    else:
        sources = {
            path: "use std::time;\n\n" + text if path.endswith(".rs") else text
            for path, text in sources.items()
        }
    reader, _, _, _, _, packed = _pack(tmp_path, sources)
    try:
        bodies = {
            record.path
            for key in packed.evidence_ids
            if (record := reader.evidence(key)).source_role == "primary" and record.symbol
        }
        assert len(bodies) >= 8
    finally:
        reader.close()


@pytest.mark.parametrize("mode", ["compatibility", "resolved"])
@pytest.mark.parametrize("tiny", [False, True])
def test_real_analysis_entrypoints_enforce_budget_and_breadth(tmp_path, mode, tiny, monkeypatch):
    snapshot = ResolvedRepository(
        "octocat/demo",
        "a" * 40,
        "main",
        "https://github.com/octocat/demo",
        tuple(
            RepositoryBlob(path, SourceEntryKind.REGULAR_FILE, len(text.encode()), text.encode())
            for path, text in _sources("ja").items()
        ),
    )

    class Resolver(FakeResolver):
        def resolve(self, **_values):
            return snapshot

        def repository_metadata(self, **values):
            return replace(super().repository_metadata(**values), description="界" * 100_000)

    service, _, _, chat = _service(
        tmp_path,
        resolver=Resolver(),
        chat=TinyContextFakeChat() if tiny else None,
        analysis_max_output_tokens=16384,
    )
    reserved_candidates = []
    context_budget = service._analysis_context_budget

    def reserve(**values):
        reserved_candidates.append(values["candidate_ids"])
        return context_budget(**values)

    monkeypatch.setattr(service, "_analysis_context_budget", reserve)

    def analyze():
        if mode == "resolved":
            return service.analyze_resolved_repository(
                snapshot=snapshot, include=(), exclude=(), cancel_requested=lambda: False
            )
        return service.analyze_repository(
            session_hash="breadth",
            slug=snapshot.slug,
            ref=None,
            include=(),
            exclude=(),
            cancel_requested=threading.Event(),
        )

    if tiny:
        with pytest.raises(module.GuidedOnboardingError) as error:
            analyze()
        assert error.value.code == "CONFIG_INVALID"
        assert chat.calls == 0
    else:
        result = analyze()
        facts = result["facts"]
        assert len({fact["path"] for fact in facts if fact["path"].endswith(".rs")}) >= 8
        assert facts[0]["path"] == "README.md" and facts[1]["path"] == "requirements-marsh.in"
        message = chat.messages[0][-1].content
        overview = message.split("[UNTRUSTED REPOSITORY OVERVIEW]", 1)[1].split(
            "[/UNTRUSTED REPOSITORY OVERVIEW]", 1
        )[0]
        assert len(json.loads(overview)["description"]) < 100_000
        runtime, _ = service._provider_dependencies()
        assert len(reserved_candidates) == 2
        assert 0 < len(reserved_candidates[0]) == len(reserved_candidates[1]) <= 200
        allowance = context_budget(
            slug=snapshot.slug,
            candidate_ids=reserved_candidates[0],
            providers=runtime,
            output_tokens=16384,
        )
        assert text_context_cost(
            "[UNTRUSTED REPOSITORY OVERVIEW]" + overview + "[/UNTRUSTED REPOSITORY OVERVIEW]"
        ) <= min(1024, allowance // 16)
        assert chat.calls == 1


@pytest.mark.parametrize("tests_only", [False, True])
def test_no_readme_and_test_only_products_preserve_whole_file_coverage(tmp_path, tests_only):
    sources = {path: text for path, text in _sources("zh-CN", 5).items() if path != "README.md"}
    if tests_only:
        sources = {path.replace("src/", "tests/"): text for path, text in sources.items()}
    reader, _, _, _, _, packed = _pack(tmp_path, sources)
    try:
        records = [reader.evidence(key) for key in packed.evidence_ids]
        assert len({record.path for record in records if record.path.endswith(".rs")}) == 5
        assert all(
            record.source_role == "test" for record in records if tests_only and record.symbol
        )
        assert all(record.content in packed.text for record in records)
        assert (
            module._pack_analysis_context(reader, list(packed.evidence_ids), 1).evidence_ids == ()
        )
    finally:
        reader.close()


def test_huge_readme_remains_bounded_without_hiding_small_implementation(tmp_path):
    sources = _sources("ja", 3)
    sources["README.md"] = "# 湿地\n\n" + "水辺の観測記録をまとめます。\n" * 10_000
    reader, snapshot, _, overview, _, packed = _pack(tmp_path, sources)
    try:
        records = [reader.evidence(key) for key in packed.evidence_ids]
        assert len({record.path for record in records if record.source_role == "primary"}) == 3
        assert text_context_cost(overview) <= 1024
        ids = tuple(f"S{n}" for n in range(1, len(records) + 1))
        module._validate_analysis_request(
            module._analysis_messages(snapshot.slug, packed.text, ids, overview),
            module._analysis_response_schema(ids),
            output_tokens=16384,
            max_context_tokens=32768,
        )
    finally:
        reader.close()
