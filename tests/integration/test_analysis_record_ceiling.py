"""Wide-context analysis can select beyond the three retrieval-query windows."""

from reponpc.admin import onboarding as module
from reponpc.bundles.index_reader import ReadOnlyIndex
from tests.integration.test_source_role_index import _index


def test_wide_window_uses_independent_200_record_ceiling_and_exact_source_enum(tmp_path):
    sources = {
        f"src/pond_{ordinal:03}.py": f"def observe_{ordinal}():\n    return {ordinal}\n"
        for ordinal in range(230)
    }
    provider, snapshot, path = _index(tmp_path, sources)
    reader = ReadOnlyIndex.open(path, expected_embedding=provider.identity())
    try:
        candidates = module._analysis_candidates(
            reader, snapshot, provider.embed_query(["a", "b", "c"]), budget=100000
        )
        assert len(module.ANALYSIS_RETRIEVAL_QUESTIONS) == 3
        assert module.ANALYSIS_CANDIDATES_PER_QUERY == 20
        assert module.ANALYSIS_CONTEXT_RECORDS == 200
        assert len(candidates) == 200 > 3 * 20
        packed = module._pack_analysis_context(reader, candidates, 100000)
        assert len(packed.evidence_ids) == 200
        ids = tuple(f"S{ordinal}" for ordinal in range(1, 201))
        schema = module._analysis_response_schema(ids)
        enum = schema["properties"]["inferences"]["items"]["properties"]["supporting_evidence_ids"][
            "items"
        ]["enum"]
        assert enum == list(ids)
        assert "S201" not in enum
        assert "[UNTRUSTED DATA S200 " in packed.text
        assert "[UNTRUSTED DATA S201 " not in packed.text
    finally:
        reader.close()
