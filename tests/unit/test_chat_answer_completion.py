"""Check the final surviving structure without natural-language keyword rules."""

# ruff: noqa: RUF001

import pytest

from reponpc.chat.answers import validate_v2_answer
from reponpc.chat.service import _provider_messages
from reponpc.i18n.languages import language_tags
from tests.unit.test_answer_validation import evidence


def validate(texts, *, locale="en", dropped_tail=False):
    segments = [{"kind": "project", "text": text, "source_ids": ["S1"]} for text in texts]
    if dropped_tail:
        segments.append(
            {"kind": "person", "text": "Unsupported contribution.", "source_ids": ["S1"]}
        )
    return validate_v2_answer(
        {"segments": segments, "insufficient_evidence": False}, dict([evidence("S1")]), locale
    )


@pytest.mark.parametrize(
    "locale,text",
    [
        ("en", "Available tasks:"),
        ("zh-TW", "可以安排的工作："),
        ("es", "Opciones:\n"),
        ("zh-CN", "可以处理的项目﹕ "),
    ],
)
def test_trailing_colon_segment_is_dropped_with_private_reason(locale, text):
    result = validate(["A garden controller schedules watering.", text], locale=locale)
    assert not result.insufficient_evidence
    assert text.strip() not in result.answer_markdown
    assert len(result.citations) == 1
    assert result.discarded_segments == ((1, ("INCOMPLETE_TRAILING_SEGMENT",)),)


def test_post_filtering_rechecks_new_terminal_segment_and_preserves_diagnostics():
    result = validate(
        ["A controller schedules watering.", "Available tasks:", "Further options："],
        dropped_tail=True,
    )
    assert result.answer_markdown == "A controller schedules watering. [S1]"
    assert [index for index, _ in result.discarded_segments] == [1, 2, 3]
    assert result.discarded_reason_codes.count("INCOMPLETE_TRAILING_SEGMENT") == 1
    assert "OWNER_ASSERTION_MISSING" in result.discarded_reason_codes


def test_only_incomplete_segment_uses_existing_all_dropped_no_match():
    result = validate(["Options:"])
    assert result.no_match_reason == "ALL_SEGMENTS_DROPPED"
    assert result.citations == ()


@pytest.mark.parametrize(
    "texts",
    [
        ["Options:", "- Water plants.\n- Read a sensor."],
        ["Available tasks:\n- Water plants.\n- Read a sensor."],
        ["The ratio is 1:4."],
        ["可以安排澆水，也可以查看感測器。"],
        ["Does the controller support scheduling?"],
    ],
)
def test_complete_lists_internal_colons_and_other_punctuation_are_preserved(texts):
    result = validate(texts)
    assert not result.insufficient_evidence
    assert result.discarded_segments == ()
    assert all(text in result.answer_markdown for text in texts)


@pytest.mark.parametrize("locale", language_tags())
def test_self_contained_segment_instruction_applies_to_every_site_language(locale):
    policy = _provider_messages("Explain irrigation", locale, (), "", (), system_role=True)[
        0
    ].content
    assert "include any promised examples or list in that same segment" in policy
    assert "Do not announce unwritten content" in policy
