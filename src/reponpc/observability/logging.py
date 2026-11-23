"""Allowlisted structured logging that cannot serialize sensitive request data."""

from __future__ import annotations

import json
import logging
import math
import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any, Final, get_args

from reponpc.indexing.build_files import BuildStep

MAX_TEXT_LENGTH: Final = 160
MAX_RANKS: Final = 20
_EVENT_RE: Final = re.compile(r"^[a-z][a-z0-9_.-]{0,79}$")
_SAFE_VERSION_RE: Final = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$")
_SAFE_ROUTE_RE: Final = re.compile(r"^/(?:api(?:/[a-z0-9_./{}-]+)?|healthz|readyz)$")
_SENSITIVE_TEXT_RE: Final = re.compile(
    r"(?i)(api[_ -]?key|authorization|cookie|csrf|password|secret|token|"
    r"prompt|question|answer|upload)"
)
_IP_RE: Final = re.compile(
    r"(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.])|(?:[0-9a-f]{0,4}:){2,}[0-9a-f]{0,4}",
    re.IGNORECASE,
)
_URL_RE: Final = re.compile(r"(?i)https?://")
_WINDOWS_PATH_RE: Final = re.compile(r"(?i)(?:[a-z]:[\\/]|\\\\)")
_POSIX_PATH_RE: Final = re.compile(r"(?:^|[\s'\"=:])/(?:[^/\s]+(?:/[^/\s]+)*)")
_ERROR_CATEGORIES: Final = frozenset(
    {
        "authentication",
        "configuration",
        "conflict",
        "context_overflow",
        "internal",
        "invalid_response",
        "not_found",
        "rate_limit",
        "timeout",
        "unavailable",
        "validation",
    }
)
_RATE_OUTCOMES: Final = frozenset(
    {"accepted", "concurrency_limit", "daily_budget_exhausted", "rate_limited", "rejected"}
)
CHAT_STREAM_FAILURE_KINDS: Final = frozenset(
    {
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
    }
)
CHAT_STREAM_LAST_STAGES: Final = frozenset(
    {"none", "searching", "waiting_model", "thinking", "generating", "validating"}
)
CONTRIBUTION_SUGGEST_ROUTE: Final = "/api/admin/onboarding/contributions/suggest"
CONTRIBUTION_STAGES: Final = frozenset({"prepare", "role", "project"})
CONTRIBUTION_SCHEMA_PRIORITY: Final = (
    "schema_missing_field",
    "schema_extra_field",
    "schema_type",
    "schema_length",
    "locale_language_set",
    "locale_missing",
    "locale_extra",
    "locale_empty",
    "tag_rules",
    "claim_count",
    "claim_id",
    "claim_kind",
)
CONTRIBUTION_FAILURE_KINDS: Final = (
    frozenset(kind for kind in CHAT_STREAM_FAILURE_KINDS if kind.startswith("provider_"))
    | frozenset(CONTRIBUTION_SCHEMA_PRIORITY)
    | {
        "response_output_limit",
        "provider_refusal",
        "json_parse",
        "schema_other",
        "script_mismatch",
        "invalid_request",
        "invalid_statement",
        "model_not_ready",
        "concurrency_limit",
        "service_not_ready",
        "authentication_required",
        "verification_failed",
        "unknown",
    }
)
_PROVIDER_ADAPTERS: Final = frozenset(
    {"local_sentence_transformers", "ollama", "openai_compatible"}
)


def configure_logging(level: str, *, file_path: Path | None = None) -> None:
    """Configure RepoNPC's JSON sinks without changing other loggers or handlers."""

    logger = logging.getLogger("reponpc")
    logger.setLevel(level)
    logger.propagate = False
    for handler in logger.handlers[:]:
        if getattr(handler, "_reponpc_owned", False):
            logger.removeHandler(handler)
            handler.close()

    handlers: list[logging.Handler] = [logging.StreamHandler()]
    if file_path is not None:
        file_path.parent.mkdir(parents=True, exist_ok=True)
        handlers.append(
            RotatingFileHandler(file_path, maxBytes=1_048_576, backupCount=3, encoding="utf-8")
        )
    for handler in handlers:
        handler.setFormatter(logging.Formatter("%(message)s"))
        handler._reponpc_owned = True  # type: ignore[attr-defined]
        logger.addHandler(handler)


def _safe_text(value: object, *, limit: int = MAX_TEXT_LENGTH) -> str | None:
    if not isinstance(value, str):
        return None
    normalized = value.strip()
    if not normalized:
        return ""
    if (
        _SENSITIVE_TEXT_RE.search(normalized)
        or _IP_RE.search(normalized)
        or _URL_RE.search(normalized)
        or _WINDOWS_PATH_RE.search(normalized)
        or _POSIX_PATH_RE.search(normalized)
    ):
        return "<redacted>"
    return normalized[:limit]


def _safe_int(value: object) -> int | None:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return None
    return value


def _safe_number(value: object) -> float | int | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if not math.isfinite(value) or value < 0:
        return None
    return value


def _safe_ranks(value: object) -> list[int] | None:
    if not isinstance(value, Sequence) or isinstance(value, (str, bytes, bytearray)):
        return None
    ranks: list[int] = []
    for rank in value[:MAX_RANKS]:
        safe_rank = _safe_int(rank)
        if safe_rank is None:
            return None
        ranks.append(safe_rank)
    return ranks


def _safe_event_name(value: object) -> str:
    if isinstance(value, str) and _EVENT_RE.fullmatch(value):
        if value.startswith("admin.contribution."):
            stage, _, kind = value.removeprefix("admin.contribution.").partition(".")
            if stage not in CONTRIBUTION_STAGES or kind not in CONTRIBUTION_FAILURE_KINDS:
                return "invalid_event"
        return value
    return "invalid_event"


def _sanitize_fields(fields: Mapping[str, Any], *, event: str) -> dict[str, Any]:
    """Return only the finite allowlisted diagnostics safe for structured logs."""

    if event == "embedding.reindex.failed":
        reindex_fields = {"message": "Reindex failed"}
        step = fields.get("step")
        if isinstance(step, str) and step in get_args(BuildStep):
            reindex_fields["step"] = step
        for key in ("type", "code", "cause"):
            value = fields.get(key)
            if isinstance(value, str) and re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,79}", value):
                reindex_fields[key] = value
        location = fields.get("location")
        if isinstance(location, str) and re.fullmatch(
            r"(?:[A-Za-z0-9_]+\.py:[0-9]+;){0,3}[A-Za-z0-9_]+\.py:[0-9]+", location
        ):
            reindex_fields["location"] = location
        return reindex_fields
    if event.startswith("passage.description."):
        # Descriptions and their provider/context metadata never cross this boundary.
        return {
            name: count
            for name in ("done_batches", "total_batches", "described", "missing")
            if event == "passage.description.progress"
            and (count := _safe_int(fields.get(name))) is not None
        }
    if event == "chat.scope.declined":
        scope = fields.get("scope")
        return (
            {"scope": scope}
            if isinstance(scope, str) and scope in ("implementation", "unrelated")
            else {}
        )
    safe: dict[str, Any] = {}
    route = fields.get("route_template")
    contribution = event.startswith("admin.contribution.")
    if (contribution and route == CONTRIBUTION_SUGGEST_ROUTE) or (
        not contribution and isinstance(route, str) and _SAFE_ROUTE_RE.fullmatch(route)
    ):
        safe["route_template"] = route
    status = _safe_int(fields.get("status"))
    if status is not None and status <= 599:
        safe["status"] = status
    latency_ms = _safe_number(fields.get("latency_ms"))
    if latency_ms is not None:
        safe["latency_ms"] = latency_ms
    if contribution:
        return safe
    request_id = _safe_text(fields.get("request_id"))
    if request_id is not None:
        safe["request_id"] = request_id
    index_version = fields.get("index_version")
    if isinstance(index_version, str) and _SAFE_VERSION_RE.fullmatch(index_version):
        safe["index_version"] = index_version
    provider_adapter = fields.get("provider_adapter")
    if provider_adapter in _PROVIDER_ADAPTERS:
        safe["provider_adapter"] = provider_adapter
    provider_model = _safe_text(fields.get("provider_model"))
    if provider_model is not None:
        safe["provider_model"] = provider_model
    retrieval_count = _safe_int(fields.get("retrieval_count"))
    if retrieval_count is not None and retrieval_count <= 100:
        safe["retrieval_count"] = retrieval_count
    retrieval_ranks = _safe_ranks(fields.get("retrieval_ranks"))
    if retrieval_ranks is not None:
        safe["retrieval_ranks"] = retrieval_ranks
    if event == "chat.stream.complete":
        for name in (
            "retrieval_lexical_count",
            "retrieval_vector_count",
            "retrieval_source_code_count",
            "retrieval_documentation_count",
            "retrieval_test_count",
        ):
            count = _safe_int(fields.get(name))
            if count is not None:
                safe[name] = count
        project_filtered = fields.get("retrieval_project_filtered")
        if isinstance(project_filtered, bool):
            safe["retrieval_project_filtered"] = project_filtered
    for name in ("input_tokens", "output_tokens"):
        token_count = _safe_int(fields.get(name))
        if token_count is not None:
            safe[name] = token_count
    rate_outcome = fields.get("rate_outcome")
    if rate_outcome in _RATE_OUTCOMES:
        safe["rate_outcome"] = rate_outcome
    error_category = fields.get("error_category")
    if error_category in _ERROR_CATEGORIES:
        safe["error_category"] = error_category
    if event == "chat.stream.error":
        failure_kind = fields.get("failure_kind")
        if isinstance(failure_kind, str) and failure_kind in CHAT_STREAM_FAILURE_KINDS:
            safe["failure_kind"] = failure_kind
        last_stage = fields.get("last_stage")
        if isinstance(last_stage, str) and last_stage in CHAT_STREAM_LAST_STAGES:
            safe["last_stage"] = last_stage
        elapsed_ms = _safe_int(fields.get("elapsed_ms"))
        if elapsed_ms is not None:
            safe["elapsed_ms"] = elapsed_ms
        upstream_status = _safe_int(fields.get("upstream_status"))
        if upstream_status is not None and 100 <= upstream_status <= 599:
            safe["upstream_status"] = upstream_status
    return safe


@dataclass(frozen=True, slots=True)
class SafeLogger:
    """Emit safe JSON events while preserving the application result on failure."""

    _logger: logging.Logger

    def emit(self, severity: int, event: object, /, **fields: Any) -> None:
        """Best-effort structured emission; arbitrary fields and errors are ignored."""

        try:
            event_name = _safe_event_name(event)
            payload = {
                "timestamp": datetime.now(UTC).isoformat(),
                "severity": logging.getLevelName(severity),
                "event": event_name,
                **(
                    {}
                    if event_name == "invalid_event"
                    and isinstance(event, str)
                    and event.startswith("admin.contribution.")
                    else _sanitize_fields(fields, event=event_name)
                ),
            }
            serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
            self._logger.log(severity, "%s", serialized)
        except Exception:
            # Observability must never change a user-facing success or failure.
            return


def get_safe_logger(name: str = "reponpc") -> SafeLogger:
    """Return a wrapper around the configured Python logger."""

    return SafeLogger(logging.getLogger(name))
