"""Fail-closed grounded answer and server-owned citation validation."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, replace
from enum import StrEnum
from json import JSONDecodeError, loads
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from reponpc.bundles.index_reader import IndexedEvidence
from reponpc.chat.policy_data import (
    PersonPolicy,
    inflation_groups,
    person_policy,
    visitor_message,
)
from reponpc.i18n.languages import LANGUAGES, Locale, language_tags

_SOURCE_MARKER_RE = re.compile(r"\[(S[1-9][0-9]*)\]")
_SOURCE_ID_RE = re.compile(r"S[1-9][0-9]*")
_LINK_RE = re.compile(r"!?\[([^\]]*)\]\([^)]*\)")
_URL_RE = re.compile(r"(?i)(?:https?|ftp|file|javascript):\S+|(?:www\.)\S+")
_HTML_RE = re.compile(r"<[^>]*>")
_LINE_BREAK_RE = re.compile(r"<br\s*/?>", re.IGNORECASE)
# Consume complete quoted values before the closing delimiter. Do not
# backtrack through untrusted attribute text when a tag is incomplete.
_ANSWER_TAG_RE = re.compile(
    r"""</?(?P<name>[a-z][a-z0-9_.:-]*+)"""
    r"""(?P<attributes>[\s/]++(?=[^\s/<>])(?:"[^"]*"|'[^']*'|[^<>])*+)?\s*/?>""",
    re.IGNORECASE,
)
_UNSAFE_ANSWER_TAGS = frozenset(
    {"script", "style", "iframe", "object", "embed", "img", "a", "svg", "form"}
)
_SCRIPT_URL_RE = re.compile(r"javascript:", re.IGNORECASE)
_NO_MATCH = {language.tag: visitor_message(language.tag, "no_match") for language in LANGUAGES}
_NO_MATCH_WITHOUT_SUGGESTIONS = {
    language.tag: visitor_message(language.tag, "no_match_without_suggestions")
    for language in LANGUAGES
}
_OWNER_PLACEHOLDER = "{{owner}}"
_CJK_NUMERAL_RE = re.compile(r"[零\u3007一二兩三四五六七八九十百千万萬億]+")
_ASCII_NUMERAL_RE = re.compile(r"(?<![A-Za-z0-9_])\d+(?:[.,]\d+)*%?")
_DATE_RE = re.compile(
    r"(?<![A-Za-z0-9_])(\d{4})[-/年](\d{1,2})(?:[-/月](\d{1,2})日?)?(?![A-Za-z0-9_])"
)
_CJK_PERCENT_RE = re.compile(r"百分之([零\u3007一二兩三四五六七八九十百千万萬億]+)")
_ROLE_GROUPS = frozenset({"role", "responsibility", "lead", "founder", "manager", "architect"})


NoMatchReason = Literal[
    "MODEL_INSUFFICIENT_EVIDENCE",
    "ENVELOPE_SCHEMA_INVALID",
    "SOURCE_ID_UNKNOWN",
    "MODEL_AUTHORED_MARKUP",
    "INFERENCE_CYCLE",
    "SELECTED_MAP_INVALID",
    "ALL_SEGMENTS_DROPPED",
    "VALIDATION_UNEXPECTED",
    "NO_EVIDENCE_SELECTED",
]
NoMatchKind = Literal["no_content", "temporary"]
_NO_MATCH_KINDS: dict[NoMatchReason, NoMatchKind] = {
    "MODEL_INSUFFICIENT_EVIDENCE": "no_content",
    "NO_EVIDENCE_SELECTED": "no_content",
    "ALL_SEGMENTS_DROPPED": "no_content",
    "ENVELOPE_SCHEMA_INVALID": "temporary",
    "SOURCE_ID_UNKNOWN": "temporary",
    "MODEL_AUTHORED_MARKUP": "temporary",
    "INFERENCE_CYCLE": "temporary",
    "SELECTED_MAP_INVALID": "temporary",
    "VALIDATION_UNEXPECTED": "temporary",
}
_TEMPORARY_NO_MATCH = {
    language.tag: visitor_message(language.tag, "temporary_no_match") for language in LANGUAGES
}


def no_match_kind(reason: NoMatchReason) -> NoMatchKind:
    """Project an owner-only reason to its coarse visitor classification."""

    return _NO_MATCH_KINDS[reason]


class AnswerDiagnostic(StrEnum):
    """Closed owner-log suffixes; never include provider text or identifiers."""

    JSON_PARSE = "envelope_invalid.json_parse"
    SCHEMA_MISSING_FIELD = "envelope_invalid.schema_missing_field"
    SCHEMA_EXTRA_FIELD = "envelope_invalid.schema_extra_field"
    SCHEMA_TYPE = "envelope_invalid.schema_type"
    SCHEMA_LENGTH = "envelope_invalid.schema_length"
    SCHEMA_OTHER = "envelope_invalid.schema_other"
    SLUGS_REQUIRED = "envelope_invalid.slugs_required"
    SLUGS_UNEXPECTED = "envelope_invalid.slugs_unexpected"
    SLUGS_NOT_SELECTED = "envelope_invalid.slugs_not_selected"
    SOURCE_ID_INVALID_FORMAT = "source_id_unknown.invalid_format"
    SOURCE_ID_NOT_SELECTED = "source_id_unknown.not_selected"
    MARKUP_URL = "model_authored_markup.url"
    MARKUP_HTML = "model_authored_markup.html"
    MARKUP_LINK = "model_authored_markup.link"
    MARKUP_SOURCE_MARKER = "model_authored_markup.source_marker"
    LANGUAGE_FALLBACK = "language_fallback"
    UNEXPECTED_VALUE = "validation_unexpected.value"
    UNEXPECTED_TYPE = "validation_unexpected.type"
    UNEXPECTED_ATTRIBUTE = "validation_unexpected.attribute"
    UNEXPECTED_KEY = "validation_unexpected.key"


_SCHEMA_DIAGNOSTICS = {
    "json_invalid": AnswerDiagnostic.JSON_PARSE,
    "missing": AnswerDiagnostic.SCHEMA_MISSING_FIELD,
    "extra_forbidden": AnswerDiagnostic.SCHEMA_EXTRA_FIELD,
    "bool_type": AnswerDiagnostic.SCHEMA_TYPE,
    "string_type": AnswerDiagnostic.SCHEMA_TYPE,
    "tuple_type": AnswerDiagnostic.SCHEMA_TYPE,
    "model_type": AnswerDiagnostic.SCHEMA_TYPE,
    "json_type": AnswerDiagnostic.SCHEMA_TYPE,
    "literal_error": AnswerDiagnostic.SCHEMA_TYPE,
    "too_short": AnswerDiagnostic.SCHEMA_LENGTH,
    "too_long": AnswerDiagnostic.SCHEMA_LENGTH,
    "string_too_short": AnswerDiagnostic.SCHEMA_LENGTH,
    "string_too_long": AnswerDiagnostic.SCHEMA_LENGTH,
}


def schema_diagnostic(error_type: str) -> AnswerDiagnostic:
    return _SCHEMA_DIAGNOSTICS.get(error_type, AnswerDiagnostic.SCHEMA_OTHER)


def _schema_diagnostics(error: ValidationError) -> tuple[AnswerDiagnostic, ...]:
    """Map only Pydantic types, deduplicating categories without retaining input."""

    return tuple(
        dict.fromkeys(
            schema_diagnostic(item["type"])
            for item in error.errors(include_url=False, include_context=False, include_input=False)
        )
    )


class _EnvelopeIntegrityError(ValueError):
    """An envelope-level failure that must reject the complete answer."""

    def __init__(self, reason: NoMatchReason, diagnostic: AnswerDiagnostic | None = None) -> None:
        self.reason = reason
        self.diagnostic = diagnostic
        super().__init__(reason)


class AnswerSegment(BaseModel):
    """One typed, structurally cited answer segment from provider output."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    kind: Literal["person", "participation", "project", "inference"]
    text: str = Field(min_length=1, max_length=4000, strict=True)
    source_ids: tuple[str, ...] = Field(min_length=1, max_length=8)
    repository_slugs: tuple[str, ...] | None = Field(default=None, max_length=20)

    @field_validator("source_ids", "repository_slugs")
    @classmethod
    def unique_sources(cls, value: tuple[str, ...] | None) -> tuple[str, ...] | None:
        if value is not None and len(set(value)) != len(value):
            raise ValueError("segment source IDs must be unique")
        return value


class AnswerEnvelope(BaseModel):
    """The sole provider output envelope."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    segments: tuple[AnswerSegment, ...] = Field(max_length=16)
    insufficient_evidence: bool = Field(strict=True)
    answer_language: object = None


@dataclass(frozen=True, slots=True)
class Citation:
    id: str
    evidence_id: str
    evidence_class: str
    repository: str
    commit_sha: str
    path: str
    start_line: int
    end_line: int
    title: str
    excerpt: str
    url: str


@dataclass(frozen=True, slots=True)
class ValidatedAnswer:
    answer_markdown: str
    citations: tuple[Citation, ...]
    insufficient_evidence: bool
    suggested_questions: tuple[str, ...] = ()
    # Owner-only diagnostics; never serialize this field into public delivery.
    discarded_reason_codes: tuple[str, ...] = ()
    discarded_segments: tuple[tuple[int, tuple[str, ...]], ...] = ()
    no_match_reason: NoMatchReason | None = None
    diagnostic_codes: tuple[AnswerDiagnostic, ...] = ()
    answer_language: Locale = "en"


def resolve_answer_language(
    value: object, page_locale: Locale, site_locales: Sequence[str]
) -> tuple[Locale, tuple[AnswerDiagnostic, ...]]:
    if isinstance(value, str) and value in site_locales:
        return value, ()
    return page_locale, (AnswerDiagnostic.LANGUAGE_FALLBACK,)


def validate_v2_answer(
    raw: str | dict[str, Any],
    selected_evidence: dict[str, IndexedEvidence],
    locale: Locale,
    *,
    owner_name: str | None = None,
    owner_aliases: Sequence[str] = (),
    suggested_questions: Sequence[str] = (),
    site_locales: Sequence[str] = language_tags(),
    project_slugs: Sequence[str] = (),
) -> ValidatedAnswer:
    """Validate the complete v2 provider output before public delivery."""

    suggestions = _safe_suggestions(suggested_questions)
    language_diagnostics: tuple[AnswerDiagnostic, ...] = ()
    try:
        for tag in _policy_locales(locale, site_locales):
            _load_locale_policy(tag)
        payload = loads(raw) if isinstance(raw, str) else raw
        if isinstance(payload, dict):
            locale, language_diagnostics = resolve_answer_language(
                payload.get("answer_language"), locale, site_locales
            )
        envelope = AnswerEnvelope.model_validate(payload)
        multi_project = len(project_slugs) > 1
        for segment in envelope.segments:
            if (segment.repository_slugs is not None) != multi_project:
                raise _EnvelopeIntegrityError(
                    "ENVELOPE_SCHEMA_INVALID",
                    AnswerDiagnostic.SLUGS_REQUIRED
                    if multi_project
                    else AnswerDiagnostic.SLUGS_UNEXPECTED,
                )
            if segment.repository_slugs is not None and not set(segment.repository_slugs).issubset(
                project_slugs
            ):
                raise _EnvelopeIntegrityError(
                    "ENVELOPE_SCHEMA_INVALID", AnswerDiagnostic.SLUGS_NOT_SELECTED
                )
        validated = _validate_v2_envelope(
            envelope,
            selected_evidence,
            locale,
            owner_name=owner_name,
            owner_aliases=owner_aliases,
            suggested_questions=suggestions,
            site_locales=site_locales,
        )
        return replace(
            validated, diagnostic_codes=(*validated.diagnostic_codes, *language_diagnostics)
        )
    except ValidationError as exc:
        return no_match_answer(
            locale,
            suggestions,
            reason="ENVELOPE_SCHEMA_INVALID",
            diagnostic_codes=(*_schema_diagnostics(exc), *language_diagnostics),
        )
    except JSONDecodeError:
        return no_match_answer(
            locale,
            suggestions,
            reason="ENVELOPE_SCHEMA_INVALID",
            diagnostic_codes=(AnswerDiagnostic.JSON_PARSE,),
        )
    except _EnvelopeIntegrityError as exc:
        return no_match_answer(
            locale,
            suggestions,
            reason=exc.reason,
            diagnostic_codes=(
                *((exc.diagnostic,) if exc.diagnostic is not None else ()),
                *language_diagnostics,
            ),
        )
    except (ValueError, TypeError, AttributeError, KeyError) as exc:
        diagnostic = (
            AnswerDiagnostic.UNEXPECTED_TYPE
            if isinstance(exc, TypeError)
            else AnswerDiagnostic.UNEXPECTED_ATTRIBUTE
            if isinstance(exc, AttributeError)
            else AnswerDiagnostic.UNEXPECTED_KEY
            if isinstance(exc, KeyError)
            else AnswerDiagnostic.UNEXPECTED_VALUE
        )
        return no_match_answer(
            locale,
            suggestions,
            reason="VALIDATION_UNEXPECTED",
            diagnostic_codes=(diagnostic, *language_diagnostics),
        )


def _validate_v2_envelope(
    envelope: AnswerEnvelope,
    selected: dict[str, IndexedEvidence],
    locale: Locale,
    *,
    owner_name: str | None,
    owner_aliases: Sequence[str],
    suggested_questions: tuple[str, ...],
    site_locales: Sequence[str],
) -> ValidatedAnswer:
    """Apply envelope integrity checks, then salvage valid typed segments."""

    if envelope.insufficient_evidence:
        return no_match_answer(locale, suggested_questions, reason="MODEL_INSUFFICIENT_EVIDENCE")
    if not selected:
        return no_match_answer(locale, suggested_questions, reason="NO_EVIDENCE_SELECTED")
    if any(not _SOURCE_ID_RE.fullmatch(source_id) for source_id in selected):
        raise _EnvelopeIntegrityError("SELECTED_MAP_INVALID")

    for segment in envelope.segments:
        for source_id in segment.source_ids:
            if not _SOURCE_ID_RE.fullmatch(source_id):
                raise _EnvelopeIntegrityError(
                    "SOURCE_ID_UNKNOWN", AnswerDiagnostic.SOURCE_ID_INVALID_FORMAT
                )
            if source_id not in selected:
                raise _EnvelopeIntegrityError(
                    "SOURCE_ID_UNKNOWN", AnswerDiagnostic.SOURCE_ID_NOT_SELECTED
                )
        if segment.kind == "inference" and any(
            selected[source_id].evidence_class == "MODEL_INFERENCE"
            for source_id in segment.source_ids
        ):
            raise _EnvelopeIntegrityError("INFERENCE_CYCLE")

    safe_owner = _safe_owner_name(owner_name)
    identity_terms = _identity_terms(owner_name, owner_aliases)
    retained: list[tuple[int, str, str, tuple[str, ...]]] = []
    discarded_reason_codes: list[str] = []
    markup_diagnostics: list[AnswerDiagnostic] = []
    discarded_segments: list[tuple[int, tuple[str, ...]]] = []
    for segment_index, segment in enumerate(envelope.segments):
        source_ids = segment.source_ids
        evidence = tuple(selected[source_id] for source_id in source_ids)
        text = _LINE_BREAK_RE.sub("\n", segment.text)
        markup = _segment_markup(text)
        if markup is not None:
            discarded_segments.append((segment_index, (markup.value,)))
            if markup not in markup_diagnostics:
                markup_diagnostics.append(markup)
                discarded_reason_codes.append(markup.value)
            continue
        person_reference = _contains_person_reference(text, locale, identity_terms, site_locales)
        kind: str = segment.kind
        if segment.kind in {"project", "inference"} and person_reference:
            kind = "person"
        reasons = _segment_drop_reasons(kind, text, evidence, safe_owner=safe_owner)
        if segment.repository_slugs is not None and set(segment.repository_slugs) != {
            item.repository_slug for item in evidence if item.evidence_class != "OWNER_ASSERTION"
        }:
            reasons = (*reasons, "PROJECT_SOURCE_MISMATCH")
        if reasons:
            discarded_segments.append((segment_index, reasons))
        for reason in reasons:
            if reason not in discarded_reason_codes:
                discarded_reason_codes.append(reason)
        if not reasons:
            retained.append((segment_index, kind, text, source_ids))

    # Filtering can leave a list introduction as the final surviving paragraph.
    while retained and unicodedata.normalize("NFKC", retained[-1][2]).rstrip().endswith(":"):
        segment_index, _, _, _ = retained.pop()
        reason = "INCOMPLETE_TRAILING_SEGMENT"
        discarded_segments.append((segment_index, (reason,)))
        if reason not in discarded_reason_codes:
            discarded_reason_codes.append(reason)
    discarded_segments.sort()

    if not retained:
        return no_match_answer(
            locale,
            suggested_questions,
            reason="MODEL_AUTHORED_MARKUP" if markup_diagnostics else "ALL_SEGMENTS_DROPPED",
            discarded_reason_codes=tuple(discarded_reason_codes),
            discarded_segments=tuple(discarded_segments),
            diagnostic_codes=tuple(markup_diagnostics),
        )

    rendered: list[str] = []
    citation_ids: list[str] = []
    for _, kind, text, source_ids in retained:
        rendered.append(_render_v2_segment(kind, text, source_ids, locale, safe_owner))
        for source_id in source_ids:
            if source_id not in citation_ids:
                citation_ids.append(source_id)
    citations = tuple(_citation(source_id, selected[source_id]) for source_id in citation_ids)
    return ValidatedAnswer(
        "\n\n".join(rendered),
        citations,
        False,
        suggested_questions,
        tuple(discarded_reason_codes),
        tuple(discarded_segments),
        diagnostic_codes=tuple(markup_diagnostics),
        answer_language=locale,
    )


def _segment_markup(text: str) -> AnswerDiagnostic | None:
    if _URL_RE.search(text) or _SCRIPT_URL_RE.search(text):
        return AnswerDiagnostic.MARKUP_URL
    if any(
        tag["attributes"] or tag["name"].casefold() in _UNSAFE_ANSWER_TAGS
        for tag in _ANSWER_TAG_RE.finditer(text)
    ):
        return AnswerDiagnostic.MARKUP_HTML
    if _LINK_RE.search(text):
        return AnswerDiagnostic.MARKUP_LINK
    if _SOURCE_MARKER_RE.search(text):
        return AnswerDiagnostic.MARKUP_SOURCE_MARKER
    return None


def _segment_drop_reasons(
    kind: str,
    text: str,
    evidence: tuple[IndexedEvidence, ...],
    *,
    safe_owner: str | None,
) -> tuple[str, ...]:
    reasons: list[str] = []
    if not text.strip():
        return ("INCOMPLETE_TRAILING_SEGMENT",)
    if any(item.evidence_class == "MODEL_INFERENCE" for item in evidence):
        reasons.append("MODEL_INFERENCE_SOURCE")
        return tuple(reasons)
    if kind == "person":
        owner_evidence = tuple(
            item for item in evidence if item.evidence_class == "OWNER_ASSERTION"
        )
        if safe_owner is None:
            reasons.append("OWNER_NAME_MISSING")
        if _OWNER_PLACEHOLDER not in text:
            reasons.append("OWNER_REFERENCE_MISSING")
        if not owner_evidence:
            reasons.append("OWNER_ASSERTION_MISSING")
        if owner_evidence and not _inflation_supported(text, owner_evidence):
            reasons.append("INFLATION_UNSUPPORTED")
        if owner_evidence and not _numbers_supported(text, owner_evidence):
            reasons.append("NUMBER_UNSUPPORTED")
        return tuple(reasons)
    if kind == "participation":
        participation = tuple(item for item in evidence if item.evidence_class == "PARTICIPATION")
        if safe_owner is None:
            reasons.append("OWNER_NAME_MISSING")
        if not participation:
            reasons.append("PARTICIPATION_EVIDENCE_MISSING")
        if _has_role_claim(text):
            reasons.append("PARTICIPATION_ROLE_CLAIM")
        if participation and not _numbers_supported(text, participation):
            reasons.append("NUMBER_UNSUPPORTED")
        return tuple(reasons)
    if kind == "project":
        if not any(_is_repository_evidence(item) for item in evidence):
            reasons.append("PROJECT_EVIDENCE_MISSING")
        return tuple(reasons)
    return ()


def _is_repository_evidence(evidence: IndexedEvidence) -> bool:
    return evidence.evidence_class in {"REPOSITORY_FACT", "REPOSITORY_METADATA"}


def _render_v2_segment(
    kind: str,
    text: str,
    source_ids: tuple[str, ...],
    locale: Locale,
    owner_name: str | None,
) -> str:
    rendered_text = text.replace(_OWNER_PLACEHOLDER, owner_name or "")
    if kind == "person":
        rendered_text = visitor_message(locale, "owner_prefix").format(
            owner=owner_name, text=rendered_text
        )
    markers = " ".join(f"[{source_id}]" for source_id in source_ids)
    return f"{rendered_text.strip()} {markers}".strip()


def _safe_suggestions(values: Sequence[str]) -> tuple[str, ...]:
    """Keep only bounded, display-safe suggestions supplied by the bundle."""

    if not values or isinstance(values, str):
        return ()
    result: list[str] = []
    for value in values:
        if not isinstance(value, str):
            continue
        candidate = value.strip()
        if (
            not candidate
            or len(candidate) > 240
            or _URL_RE.search(candidate)
            or _HTML_RE.search(candidate)
        ):
            continue
        if candidate not in result:
            result.append(candidate)
        if len(result) == 3:
            break
    return tuple(result)


def no_match_answer(
    locale: Locale,
    suggestions: tuple[str, ...] = (),
    *,
    reason: NoMatchReason,
    discarded_reason_codes: tuple[str, ...] = (),
    discarded_segments: tuple[tuple[int, tuple[str, ...]], ...] = (),
    diagnostic_codes: tuple[AnswerDiagnostic, ...] = (),
) -> ValidatedAnswer:
    """Match the visitor copy to safe suggestions and keep its reason owner-only."""

    temporary = no_match_kind(reason) == "temporary"
    safe_suggestions = () if temporary else _safe_suggestions(suggestions)
    return ValidatedAnswer(
        (
            _TEMPORARY_NO_MATCH
            if temporary
            else _NO_MATCH
            if safe_suggestions
            else _NO_MATCH_WITHOUT_SUGGESTIONS
        )[locale],
        (),
        True,
        safe_suggestions,
        discarded_reason_codes,
        discarded_segments,
        reason,
        diagnostic_codes,
        locale,
    )


def _safe_owner_name(owner_name: str | None) -> str | None:
    if not isinstance(owner_name, str):
        return None
    candidate = owner_name.strip()
    if (
        not candidate
        or len(candidate) > 200
        or any(character in candidate for character in "\r\n")
        or _URL_RE.search(candidate)
        or _HTML_RE.search(candidate)
    ):
        return None
    return candidate


def _identity_terms(owner_name: str | None, owner_aliases: Sequence[str]) -> tuple[str, ...]:
    values: list[str] = []
    for value in (owner_name, *owner_aliases):
        if not isinstance(value, str):
            continue
        candidate = value.strip()
        if not candidate or _safe_owner_name(candidate) is None:
            continue
        normalized = unicodedata.normalize("NFKC", candidate).casefold()
        if normalized not in {unicodedata.normalize("NFKC", item).casefold() for item in values}:
            values.append(candidate)
    return tuple(sorted(values, key=len, reverse=True))


def _load_locale_policy(locale: Locale) -> PersonPolicy:
    return person_policy(locale)


def _load_inflation_terms() -> dict[str, tuple[str, ...]]:
    return inflation_groups()


def _term_present(text: str, term: str) -> bool:
    normalized_text = unicodedata.normalize("NFKC", text).casefold()
    normalized_term = unicodedata.normalize("NFKC", term).casefold()
    if not normalized_term:
        return False
    if _contains_cjk(normalized_term):
        return normalized_term in normalized_text
    pattern = rf"(?<![A-Za-z0-9_]){re.escape(normalized_term)}(?![A-Za-z0-9_])"
    return re.search(pattern, normalized_text) is not None


def _contains_person_reference(
    text: str,
    locale: Locale,
    identities: tuple[str, ...],
    site_locales: Sequence[str] = language_tags(),
) -> bool:
    if _OWNER_PLACEHOLDER in text:
        return True
    terms, exclusions = _person_reference_policy(locale, identities, site_locales)
    searchable = _without_exclusions(text, exclusions)
    return any(_term_present(searchable, term) for term in terms)


def _person_reference_policy(
    locale: Locale, identities: tuple[str, ...], site_locales: Sequence[str]
) -> tuple[tuple[str, ...], tuple[str, ...]]:
    policies = tuple(_load_locale_policy(item) for item in _policy_locales(locale, site_locales))
    terms = (*identities, *(term for policy in policies for term in policy.references))
    exclusions = tuple(term for policy in policies for term in policy.exclusions)
    return terms, exclusions


def _policy_locales(locale: Locale, site_locales: Sequence[str]) -> tuple[Locale, ...]:
    return tuple(dict.fromkeys((locale, "en", *site_locales)))


def _without_exclusions(text: str, exclusions: Iterable[str]) -> str:
    result = unicodedata.normalize("NFKC", text)
    for exclusion in sorted(exclusions, key=len, reverse=True):
        result = result.replace(unicodedata.normalize("NFKC", exclusion), " ")
    return result


def _inflation_supported(text: str, owner_evidence: tuple[IndexedEvidence, ...]) -> bool:
    groups = _load_inflation_terms()
    if not groups:
        return False
    for group, terms in groups.items():
        if _has_any_term(text, terms) and not any(
            _has_any_term(evidence.content, groups.get(group, ())) for evidence in owner_evidence
        ):
            return False
    return True


def _has_role_claim(text: str) -> bool:
    groups = _load_inflation_terms()
    if not groups:
        return True
    return any(_has_any_term(text, groups.get(group, ())) for group in _ROLE_GROUPS)


def _has_any_term(text: str, terms: Iterable[str]) -> bool:
    return any(_term_present(text, term) for term in terms)


def _numbers_supported(text: str, evidence: tuple[IndexedEvidence, ...]) -> bool:
    required = _numeric_tokens(text)
    if not required:
        return True
    available = set().union(*(_numeric_tokens(item.content) for item in evidence))
    return required.issubset(available)


def _numeric_tokens(text: str) -> frozenset[str]:
    normalized = unicodedata.normalize("NFKC", text)
    values: set[str] = set()
    for match in _DATE_RE.finditer(normalized):
        year, month, day = match.groups()
        values.add(f"date:{year}-{int(month):02d}" + (f"-{int(day):02d}" if day else ""))
    without_dates = _DATE_RE.sub(" ", normalized)
    for match in _CJK_PERCENT_RE.finditer(without_dates):
        value = _parse_cjk_number(match.group(1))
        if value is not None:
            values.add(f"{value}%")
    without_percent = _CJK_PERCENT_RE.sub(" ", without_dates)
    for match in _ASCII_NUMERAL_RE.finditer(without_percent):
        values.add(_canonical_ascii_number(match.group(0)))
    for match in _CJK_NUMERAL_RE.finditer(without_percent):
        value = _parse_cjk_number(match.group(0))
        if value is not None:
            values.add(str(value))
    return frozenset(values)


def _canonical_ascii_number(value: str) -> str:
    suffix = "%" if value.endswith("%") else ""
    stripped = value.replace(",", "").rstrip("%")
    if "." in stripped:
        whole, fraction = stripped.split(".", 1)
        whole = whole.lstrip("0") or "0"
        fraction = fraction.rstrip("0")
        return (f"{whole}.{fraction}" if fraction else whole) + suffix
    return str(int(stripped or "0")) + suffix


def _parse_cjk_number(value: str) -> int | None:
    digits = {
        "零": 0,
        "\u3007": 0,
        "一": 1,
        "二": 2,
        "兩": 2,
        "三": 3,
        "四": 4,
        "五": 5,
        "六": 6,
        "七": 7,
        "八": 8,
        "九": 9,
    }
    units = {"十": 10, "百": 100, "千": 1000, "万": 10000, "萬": 10000, "億": 100000000}
    if all(character in digits for character in value):
        return int("".join(str(digits[character]) for character in value))
    total = 0
    section = 0
    number = 0
    for character in value:
        if character in digits:
            number = digits[character]
            continue
        unit = units.get(character)
        if unit is None:
            return None
        if unit < 10000:
            section += (number or 1) * unit
            number = 0
        else:
            section = (section + number) or 1
            total += section * unit
            section = 0
            number = 0
    return total + section + number


def _contains_cjk(value: str) -> bool:
    return any("\u3400" <= character <= "\u9fff" for character in value)


def _citation(source_id: str, evidence: IndexedEvidence) -> Citation:
    return Citation(
        id=source_id,
        evidence_id=evidence.evidence_id,
        evidence_class=evidence.evidence_class,
        repository=evidence.repository_slug,
        commit_sha=evidence.commit_sha,
        path=evidence.path,
        start_line=evidence.start_line,
        end_line=evidence.end_line,
        title=evidence.title or evidence.symbol or evidence.path,
        excerpt=evidence.content[:500],
        url=evidence.github_permalink,
    )
