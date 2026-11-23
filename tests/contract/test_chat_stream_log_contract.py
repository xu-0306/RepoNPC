"""The stream-error diagnostics are a closed, owner-only logging contract."""

import json
import logging

import pytest

from reponpc.api.visitor_ingress import _stream_failure_kind
from reponpc.observability.logging import (
    CHAT_STREAM_FAILURE_KINDS,
    CHAT_STREAM_LAST_STAGES,
    SafeLogger,
)
from reponpc.providers import ProviderError, ProviderFailureCode
from reponpc.providers.response_diagnostics import (
    ProviderResponseError,
    ResponseIssue,
    ResponsesFailureKind,
    ResponsesPayloadError,
)
from tests.security.test_safe_logging import CapturingHandler, configured_logger


def test_closed_diagnostic_vocabularies_require_explicit_contract_updates() -> None:
    assert {
        "provider_authentication",
        "provider_rate_limit",
        "provider_timeout",
        "provider_unavailable",
        "provider_invalid_response",
        "provider_context_overflow",
        "response_json",
        "response_choices",
        "response_message",
        "response_content",
        "response_output_limit",
        "response_finish_reason",
        "response_usage",
        "response_request_id",
        "empty_stream",
        "unknown_item_without_message",
        "tool_call_blocked",
        "chat_deadline_exceeded",
        "cancelled",
        "bundle_not_ready",
        "other",
    } == CHAT_STREAM_FAILURE_KINDS
    assert {
        "none",
        "searching",
        "waiting_model",
        "thinking",
        "generating",
        "validating",
    } == CHAT_STREAM_LAST_STAGES
    assert {_stream_failure_kind(ProviderError(code)) for code in ProviderFailureCode} == {
        "provider_authentication",
        "provider_rate_limit",
        "provider_timeout",
        "provider_unavailable",
        "provider_invalid_response",
        "provider_context_overflow",
    }
    assert {_stream_failure_kind(ProviderResponseError(issue)) for issue in ResponseIssue} == {
        "response_json",
        "response_choices",
        "response_message",
        "response_content",
        "response_output_limit",
        "response_finish_reason",
        "response_usage",
        "response_request_id",
    }
    assert {_stream_failure_kind(ResponsesPayloadError(kind)) for kind in ResponsesFailureKind} == {
        "empty_stream",
        "unknown_item_without_message",
        "tool_call_blocked",
    }


@pytest.mark.parametrize("kind", sorted(CHAT_STREAM_FAILURE_KINDS))
@pytest.mark.parametrize("stage", sorted(CHAT_STREAM_LAST_STAGES))
def test_only_stream_error_accepts_the_four_new_fields(kind: str, stage: str) -> None:
    handler = CapturingHandler()
    logger = SafeLogger(configured_logger(handler))
    fields = {
        "failure_kind": kind,
        "last_stage": stage,
        "elapsed_ms": 125,
        "upstream_status": 503,
    }
    for event in ("chat.stream.error", "chat.stream.complete", "provider.failed"):
        logger.emit(logging.ERROR, event, **fields, unexpected_field="synthetic-private-data")
        actual = json.loads(handler.messages[-1])
        assert set(actual) == {"timestamp", "severity", "event"} | (
            set(fields) if event == "chat.stream.error" else set()
        )
        if event == "chat.stream.error":
            assert {key: actual[key] for key in fields} == fields


@pytest.mark.parametrize(
    "fields",
    [
        {"failure_kind": "unknown", "last_stage": "evidence_ready"},
        {"failure_kind": "TIMEOUT", "last_stage": "Thinking"},
        {"failure_kind": "tool_call_without_message"},
        {"failure_kind": [], "last_stage": {}},
        {"elapsed_ms": True, "upstream_status": False},
        {"elapsed_ms": -1, "upstream_status": 99},
        {"elapsed_ms": 0.5, "upstream_status": 600},
        {"elapsed_ms": "125", "upstream_status": "503"},
        {"elapsed_ms": None, "upstream_status": 503.0},
    ],
)
def test_invalid_diagnostic_values_are_omitted_without_losing_the_event(fields: dict) -> None:
    handler = CapturingHandler()
    SafeLogger(configured_logger(handler)).emit(logging.ERROR, "chat.stream.error", **fields)
    assert len(handler.messages) == 1
    assert set(json.loads(handler.messages[0])) == {"timestamp", "severity", "event"}


@pytest.mark.parametrize("status", [100, 599])
def test_http_status_boundaries_and_zero_elapsed_are_valid(status: int) -> None:
    handler = CapturingHandler()
    SafeLogger(configured_logger(handler)).emit(
        logging.ERROR, "chat.stream.error", elapsed_ms=0, upstream_status=status
    )
    event = json.loads(handler.messages[0])
    assert type(event["elapsed_ms"]) is int and event["elapsed_ms"] == 0
    assert type(event["upstream_status"]) is int and event["upstream_status"] == status


RETRIEVAL_COUNT_FIELDS = (
    "retrieval_lexical_count",
    "retrieval_vector_count",
    "retrieval_source_code_count",
    "retrieval_documentation_count",
    "retrieval_test_count",
)


@pytest.mark.parametrize(
    "event_name", ["chat.stream.complete", "chat.stream.error", "provider.failed"]
)
def test_retrieval_totals_are_closed_and_private_to_completion(event_name: str) -> None:
    fields = dict.fromkeys(RETRIEVAL_COUNT_FIELDS, 0) | {"retrieval_project_filtered": False}
    handler = CapturingHandler()
    SafeLogger(configured_logger(handler)).emit(
        logging.INFO, event_name, **fields, retrieval_unknown="synthetic-private-data"
    )
    actual = json.loads(handler.messages[0])
    assert set(actual) == {"timestamp", "severity", "event"} | (
        set(fields) if event_name == "chat.stream.complete" else set()
    )
    if event_name == "chat.stream.complete":
        assert {name: actual[name] for name in fields} == fields
        assert all(type(actual[name]) is int for name in RETRIEVAL_COUNT_FIELDS)
        assert type(actual["retrieval_project_filtered"]) is bool


@pytest.mark.parametrize("invalid", [None, True, False, -1, 0.5, "3", [], {}])
def test_retrieval_counts_reject_non_integer_or_negative_values(invalid: object) -> None:
    handler = CapturingHandler()
    SafeLogger(configured_logger(handler)).emit(
        logging.INFO, "chat.stream.complete", **dict.fromkeys(RETRIEVAL_COUNT_FIELDS, invalid)
    )
    assert set(json.loads(handler.messages[0])) == {"timestamp", "severity", "event"}


@pytest.mark.parametrize("invalid", [None, 0, 1, "true", [], {}])
def test_project_filter_flag_requires_an_actual_boolean(invalid: object) -> None:
    handler = CapturingHandler()
    SafeLogger(configured_logger(handler)).emit(
        logging.INFO, "chat.stream.complete", retrieval_project_filtered=invalid
    )
    assert set(json.loads(handler.messages[0])) == {"timestamp", "severity", "event"}
