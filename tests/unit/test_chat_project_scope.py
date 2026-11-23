"""Multi-project declarations bind each segment's citations to its projects."""

import logging
from dataclasses import replace

import pytest

from reponpc.chat.answers import validate_v2_answer
from reponpc.chat.service import _answer_schema, _log_discarded_segments
from tests.integration.test_retrieval_policy import _evidence

PROJECTS = ("invented/copper-garden", "invented/tide-clock")
SOURCES = {
    f"S{n}": replace(_evidence(str(n)), repository_slug=slug) for n, slug in enumerate(PROJECTS, 1)
}


def segment(projects, sources=("S1",), text="A controller waters plants."):
    return {
        "kind": "project",
        "text": text,
        "source_ids": list(sources),
        "repository_slugs": projects,
    }


def validate(*segments):
    return validate_v2_answer(
        {"segments": list(segments), "insufficient_evidence": False},
        SOURCES,
        "en",
        project_slugs=PROJECTS,
    )


def test_matching_project_and_comparison_declarations_pass():
    result = validate(
        segment([PROJECTS[0]]),
        segment([PROJECTS[1]], ("S2",)),
        segment(list(PROJECTS), ("S1", "S2")),
    )
    assert not result.insufficient_evidence
    assert {item.repository for item in result.citations} == set(PROJECTS)
    assert result.discarded_segments == ()


@pytest.mark.parametrize(
    "declared,sources",
    [
        ([PROJECTS[1]], ("S1",)),
        (list(PROJECTS), ("S1",)),
        ([PROJECTS[0]], ("S1", "S2")),
        ([], ("S1",)),
    ],
)
def test_mismatch_drops_only_failing_segment_and_records_private_reason(declared, sources):
    result = validate(segment(declared, sources), segment([PROJECTS[1]], ("S2",)))
    assert not result.insufficient_evidence
    assert [item.id for item in result.citations] == ["S2"]
    assert result.discarded_segments == ((0, ("PROJECT_SOURCE_MISMATCH",)),)
    assert "PROJECT_SOURCE_MISMATCH" not in result.answer_markdown


@pytest.mark.parametrize("projects", [["invented/unknown"], [PROJECTS[0], PROJECTS[0]], None])
def test_unknown_duplicate_or_missing_project_declaration_rejects_envelope(projects):
    result = validate(segment(projects))
    assert result.no_match_reason == "ENVELOPE_SCHEMA_INVALID"
    assert result.citations == ()


def test_all_dropped_preserves_existing_no_content_behavior():
    result = validate(segment([PROJECTS[1]]))
    assert result.insufficient_evidence
    assert result.no_match_reason == "ALL_SEGMENTS_DROPPED"
    assert result.discarded_reason_codes == ("PROJECT_SOURCE_MISMATCH",)
    assert result.citations == ()


def test_discard_log_has_only_fixed_reason_without_content(caplog):
    result = validate(segment([PROJECTS[1]], text="private-answer-canary"))
    with caplog.at_level(logging.INFO):
        _log_discarded_segments(result)
    assert "chat.answer.segment_dropped.project_source_mismatch" in caplog.text
    assert "private-answer-canary" not in caplog.text
    assert all(slug not in caplog.text for slug in PROJECTS)


def test_single_project_keeps_original_schema_and_validation():
    value = segment([PROJECTS[0]])
    value.pop("repository_slugs")
    result = validate_v2_answer(
        {"segments": [value], "insufficient_evidence": False},
        {"S1": SOURCES["S1"]},
        "en",
        project_slugs=PROJECTS[:1],
    )
    assert not result.insufficient_evidence
    assert (
        "repository_slugs"
        not in _answer_schema(("S1",), PROJECTS[:1])["properties"]["segments"]["items"][
            "properties"
        ]
    )
    schema = _answer_schema(("S1", "S2"), PROJECTS)["properties"]["segments"]["items"]
    assert "repository_slugs" in schema["required"]
    assert schema["properties"]["repository_slugs"]["items"]["enum"] == list(PROJECTS)


def test_project_scope_never_weakens_markup_or_unknown_source_checks():
    sibling = segment([PROJECTS[1]], ("S2",))
    unknown = validate(segment([PROJECTS[0]], ("S99",)), sibling)
    assert unknown.citations == ()
    assert unknown.no_match_reason == "SOURCE_ID_UNKNOWN"
    markup = validate(segment([PROJECTS[0]], text="<script>doSomething()</script>"), sibling)
    assert [citation.id for citation in markup.citations] == ["S2"]
    assert markup.no_match_reason is None
    assert "doSomething" not in markup.answer_markdown
    assert markup.discarded_segments == ((0, ("model_authored_markup.html",)),)
