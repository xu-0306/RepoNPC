"""Closed chat diagnostic events preserve the existing answer decisions."""

from __future__ import annotations

import io
import json
import sys
from dataclasses import replace
from json import JSONDecodeError

import pytest
from pydantic import ValidationError
from pydantic_core import PydanticCustomError

from reponpc.chat import answers
from reponpc.chat.answers import AnswerDiagnostic, no_match_answer, validate_v2_answer
from reponpc.chat.service import _log_discarded_segments, _log_no_match
from reponpc.i18n.languages import language_tags
from reponpc.observability.logging import configure_logging
from tests.unit.test_answer_validation import evidence

PROJECTS = ("synthetic/aurora-vault", "laboratory/oboe-tuner")
SELECTED = {
    f"S{ordinal}": replace(evidence(f"S{ordinal}")[1], repository_slug=slug, language="rust")
    for ordinal, slug in enumerate(PROJECTS, 1)
}
EXPECTED_CODES = {
    "envelope_invalid.json_parse",
    "envelope_invalid.schema_missing_field",
    "envelope_invalid.schema_extra_field",
    "envelope_invalid.schema_type",
    "envelope_invalid.schema_length",
    "envelope_invalid.schema_other",
    "envelope_invalid.slugs_required",
    "envelope_invalid.slugs_unexpected",
    "envelope_invalid.slugs_not_selected",
    "source_id_unknown.invalid_format",
    "source_id_unknown.not_selected",
    "model_authored_markup.url",
    "model_authored_markup.html",
    "model_authored_markup.link",
    "model_authored_markup.source_marker",
    "language_fallback",
    "validation_unexpected.value",
    "validation_unexpected.type",
    "validation_unexpected.attribute",
    "validation_unexpected.key",
}


@pytest.fixture
def log_stream(monkeypatch, reponpc_logger):
    stream = io.StringIO()
    monkeypatch.setattr(sys, "stderr", stream)
    configure_logging("INFO")
    return stream


def segment(**changes):
    return {
        "kind": "project",
        "text": "El archivo registra eventos.",
        "source_ids": ["S1"],
    } | changes


def envelope(*segments, **changes):
    return {"segments": list(segments), "insufficient_evidence": False} | changes


def log_answer(raw, stream, locale="en", *, add_language=True, **kwargs):
    if add_language and isinstance(raw, dict):
        raw = {"answer_language": locale, **raw}
    result = validate_v2_answer(raw, SELECTED, locale, **kwargs)
    _log_discarded_segments(result)
    _log_no_match(result)
    payloads = [json.loads(line) for line in stream.getvalue().splitlines()]
    assert all(set(item) == {"timestamp", "severity", "event"} for item in payloads)
    assert all(item["severity"] == "INFO" for item in payloads)
    return result, [item["event"] for item in payloads]


def assert_rejected(result, events, locale, reason, *codes):
    expected = no_match_answer(locale, reason=reason)
    assert replace(result, diagnostic_codes=()) == expected
    assert events == ["chat.answer.no_match." + reason.lower()] + [
        "chat.answer." + code for code in codes
    ]


@pytest.mark.parametrize("locale", language_tags())
@pytest.mark.parametrize(
    "raw,projects,code",
    [
        ("", (), "json_parse"),
        ('{"segments":', (), "json_parse"),
        ('{"segments": [], "insufficient_evidence": false} trailing', (), "json_parse"),
        ({"segments": []}, (), "schema_missing_field"),
        (envelope(segment(), extra_field="untrusted"), (), "schema_extra_field"),
        (envelope(segment(text=12)), (), "schema_type"),
        (envelope(segment(text="")), (), "schema_length"),
        (envelope(segment(source_ids=["S1", "S1"])), (), "schema_other"),
        (envelope(segment()), PROJECTS, "slugs_required"),
        (envelope(segment(repository_slugs=[])), (), "slugs_unexpected"),
        (
            envelope(segment(repository_slugs=["different/ivory-observatory"])),
            PROJECTS,
            "slugs_not_selected",
        ),
    ],
)
def test_envelope_subcodes_keep_exact_visitor_failure(raw, projects, code, locale, log_stream):
    result, events = log_answer(raw, log_stream, locale, project_slugs=projects)
    assert_rejected(result, events, locale, "ENVELOPE_SCHEMA_INVALID", "envelope_invalid." + code)


@pytest.mark.parametrize(
    "raw",
    [
        envelope(segment(text="x" * 4001)),
        envelope(segment(source_ids=[])),
        envelope(segment(source_ids=[f"S{n}" for n in range(1, 10)])),
        envelope(*[segment() for _ in range(17)]),
        envelope(segment(repository_slugs=[f"synthetic/r{n}" for n in range(21)])),
    ],
)
def test_all_existing_length_bounds_retain_closed_length_diagnostic(raw, log_stream):
    result, events = log_answer(raw, log_stream)
    assert_rejected(
        result, events, "en", "ENVELOPE_SCHEMA_INVALID", "envelope_invalid.schema_length"
    )


@pytest.mark.parametrize(
    "raw,codes",
    [
        (envelope(segment(source_ids="S1")), ("schema_type",)),
        (envelope(segment(source_ids=[True])), ("schema_type", "schema_length")),
        (envelope(segment(kind="unrecognized")), ("schema_type",)),
        (envelope(segment(), insufficient_evidence=0), ("schema_type",)),
        (envelope(segment(repository_slugs=42)), ("schema_type",)),
        ([], ("schema_type",)),
    ],
)
def test_schema_types_use_fixed_category(raw, codes, log_stream):
    result, events = log_answer(raw, log_stream)
    assert_rejected(
        result,
        events,
        "en",
        "ENVELOPE_SCHEMA_INVALID",
        *("envelope_invalid." + code for code in codes),
    )


def test_schema_categories_deduplicate_without_hiding_distinct_failures(log_stream):
    raw = envelope(segment(text=42, secret_field="private"), segment(text=False))
    result, events = log_answer(raw, log_stream)
    assert_rejected(
        result,
        events,
        "en",
        "ENVELOPE_SCHEMA_INVALID",
        "envelope_invalid.schema_type",
        "envelope_invalid.schema_extra_field",
    )


def test_unknown_pydantic_type_maps_to_other_without_logging_error_details(monkeypatch, log_stream):
    canary = "UNRECOGNIZED_ERROR_CANARY_75a2"
    error = ValidationError.from_exception_data(
        canary,
        [{"type": PydanticCustomError(canary, canary), "loc": (canary,), "input": canary}],
    )

    def reject(*args, **kwargs):
        raise error

    monkeypatch.setattr(answers.AnswerEnvelope, "model_validate", reject)
    result, events = log_answer({}, log_stream)
    assert_rejected(
        result, events, "en", "ENVELOPE_SCHEMA_INVALID", "envelope_invalid.schema_other"
    )
    assert canary not in log_stream.getvalue()


def test_json_decode_exception_retains_same_parse_subcode(monkeypatch, log_stream):
    def reject(*args, **kwargs):
        raise JSONDecodeError("EXCEPTION_MESSAGE_CANARY", "RAW_DOCUMENT_CANARY", 0)

    monkeypatch.setattr(answers, "loads", reject)
    result, events = log_answer("untrusted", log_stream)
    assert_rejected(result, events, "en", "ENVELOPE_SCHEMA_INVALID", "envelope_invalid.json_parse")
    assert "CANARY" not in log_stream.getvalue()


@pytest.mark.parametrize(
    "raw,reason,code",
    [
        (envelope(segment(source_ids=["not_a_source"])), "SOURCE_ID_UNKNOWN", "invalid_format"),
        (envelope(segment(source_ids=["S48"])), "SOURCE_ID_UNKNOWN", "not_selected"),
        (envelope(segment(text="See https://untrusted.invalid")), "MODEL_AUTHORED_MARKUP", "url"),
        (envelope(segment(text="<img src=x onerror=run()>")), "MODEL_AUTHORED_MARKUP", "html"),
        (envelope(segment(text="[unsafe](relative)")), "MODEL_AUTHORED_MARKUP", "link"),
        (envelope(segment(text="Inline [S1]")), "MODEL_AUTHORED_MARKUP", "source_marker"),
    ],
)
def test_other_multi_cause_reasons_have_fixed_subcodes(raw, reason, code, log_stream):
    result, events = log_answer(raw, log_stream)
    diagnostic = reason.lower() + "." + code
    if reason == "MODEL_AUTHORED_MARKUP":
        expected = no_match_answer("en", reason=reason)
        assert (
            replace(result, diagnostic_codes=(), discarded_reason_codes=(), discarded_segments=())
            == expected
        )
        assert result.discarded_segments == ((0, (diagnostic,)),)
        assert events == [
            "chat.answer.segment_dropped." + diagnostic,
            "chat.answer.no_match.model_authored_markup",
            "chat.answer." + diagnostic,
        ]
    else:
        assert_rejected(result, events, "en", reason, diagnostic)


@pytest.mark.parametrize(
    "error_type,code",
    [(ValueError, "value"), (TypeError, "type"), (AttributeError, "attribute"), (KeyError, "key")],
)
def test_unexpected_exceptions_never_log_exception_message(
    error_type, code, monkeypatch, log_stream
):
    class UnexpectedSubclass(error_type):
        pass

    def reject(*args, **kwargs):
        raise UnexpectedSubclass("PRIVATE_EXCEPTION_CANARY")

    monkeypatch.setattr(answers, "_validate_v2_envelope", reject)
    result, events = log_answer(envelope(segment()), log_stream)
    assert_rejected(result, events, "en", "VALIDATION_UNEXPECTED", "validation_unexpected." + code)
    assert "PRIVATE_EXCEPTION_CANARY" not in log_stream.getvalue()


@pytest.mark.parametrize("dropped", [False, True])
def test_success_and_segment_only_drops_emit_no_envelope_diagnostic(dropped, log_stream):
    segments = [segment(repository_slugs=[PROJECTS[0]])]
    if dropped:
        segments.append(segment(repository_slugs=[PROJECTS[1]]))
    result, events = log_answer(envelope(*segments), log_stream, project_slugs=PROJECTS)
    assert not result.insufficient_evidence
    assert result.diagnostic_codes == ()
    assert events == (["chat.answer.segment_dropped.project_source_mismatch"] if dropped else [])


def test_other_single_origin_failures_do_not_gain_subcodes(log_stream):
    result, events = log_answer(envelope(), log_stream)
    assert_rejected(result, events, "en", "ALL_SEGMENTS_DROPPED")


def test_valid_upper_bounds_still_pass_without_diagnostics(log_stream):
    selected = {
        f"S{ordinal}": replace(SELECTED["S1"], evidence_id=f"E_synthetic_{ordinal}")
        for ordinal in range(1, 9)
    }
    raw = envelope(
        *[segment(text="x" * 4000, source_ids=list(selected)) for _ in range(16)],
        answer_language="en",
    )
    result = validate_v2_answer(raw, selected, "en")
    _log_no_match(result)
    assert not result.insufficient_evidence
    assert len(result.citations) == 8
    assert result.diagnostic_codes == ()
    assert log_stream.getvalue() == ""


def test_diagnostic_event_vocabulary_is_exact_and_closed():
    assert {code.value for code in AnswerDiagnostic} == EXPECTED_CODES
    assert len(AnswerDiagnostic) == 20


@pytest.mark.parametrize("value", [None, "ja", "es", "zh-CN", ["en"], "PRIVATE_LANGUAGE_CANARY"])
def test_invalid_or_missing_answer_language_falls_back_with_only_a_closed_event(value, log_stream):
    raw = envelope(segment(text="The code validates input."))
    if value is not None:
        raw["answer_language"] = value
    result, events = log_answer(
        raw, log_stream, "zh-TW", add_language=False, site_locales=("zh-TW", "en")
    )
    assert not result.insufficient_evidence
    assert result.answer_language == "zh-TW"
    assert events == ["chat.answer.language_fallback"]
    assert "PRIVATE_LANGUAGE_CANARY" not in log_stream.getvalue()
