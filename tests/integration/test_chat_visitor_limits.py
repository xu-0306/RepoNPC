"""Per-visitor daily limit, owner-set global ceiling, and recorded token usage."""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from reponpc.chat.limits import ChatLimitError, ChatLimits
from reponpc.providers.contracts import ProviderUsage
from reponpc.runtime.chat_usage import ChatUsageStore, ChatUsageStoreError
from reponpc.runtime.database import MIGRATIONS, RuntimeDatabase

NOW = datetime(2026, 8, 12, 12, 0, tzinfo=UTC)


def make(
    tmp_path: Path, *, visitor_limit: int = 2, **overrides: object
) -> tuple[RuntimeDatabase, ChatLimits, ChatUsageStore]:
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    values: dict[str, object] = {
        "requests_per_minute": 100,
        "daily_budget": 100,
        "global_concurrency": 1,
        **overrides,
    }
    store = ChatUsageStore(database)
    store.update(replace(store.get(), visitor_daily_limit=visitor_limit))
    limits = ChatLimits(database, ip_hash_key=b"fixture-key-16bytes", **values)  # type: ignore[arg-type]
    return database, limits, store


def test_each_visitor_has_an_independent_daily_limit(tmp_path: Path) -> None:
    _db, limits, _store = make(tmp_path, visitor_limit=2)

    limits.admit_public_chat("203.0.113.1", now=NOW)
    limits.admit_public_chat("203.0.113.1", now=NOW)
    with pytest.raises(ChatLimitError) as raised:
        limits.admit_public_chat("203.0.113.1", now=NOW)
    assert raised.value.code == "VISITOR_DAILY_LIMIT"
    assert raised.value.retry_after_seconds == 12 * 3600
    # Another visitor is unaffected: the limit is per visitor, not a total.
    limits.admit_public_chat("203.0.113.2", now=NOW)
    limits.admit_public_chat("203.0.113.2", now=NOW)


def test_rejected_request_consumes_no_budget(tmp_path: Path) -> None:
    database, limits, _store = make(tmp_path, visitor_limit=1)
    limits.admit_public_chat("203.0.113.1", now=NOW)
    for _ in range(3):
        with pytest.raises(ChatLimitError):
            limits.admit_public_chat("203.0.113.1", now=NOW)
    with database.connection() as connection:
        assert connection.execute("SELECT accepted_count FROM daily_usage").fetchone()[0] == 1
        assert (
            connection.execute("SELECT accepted_count FROM visitor_daily_usage").fetchone()[0] == 1
        )


@pytest.mark.parametrize("identity", [None, "127.0.0.1", "::1", "::ffff:127.0.0.1", "unknown"])
def test_requests_without_a_visitor_identity_skip_the_per_visitor_limit(
    tmp_path: Path, identity: str | None
) -> None:
    database, limits, _store = make(tmp_path, visitor_limit=1)
    for _ in range(3):
        limits.admit_public_chat(identity, now=NOW)
    with database.connection() as connection:
        assert connection.execute("SELECT count(*) FROM visitor_daily_usage").fetchone()[0] == 0
        assert connection.execute("SELECT accepted_count FROM daily_usage").fetchone()[0] == 3


def test_limit_resets_each_utc_day_and_old_rows_are_deleted(tmp_path: Path) -> None:
    database, limits, _store = make(tmp_path, visitor_limit=1)
    limits.admit_public_chat("203.0.113.1", now=NOW)
    with pytest.raises(ChatLimitError):
        limits.admit_public_chat("203.0.113.1", now=NOW)
    limits.admit_public_chat("203.0.113.1", now=NOW + timedelta(days=1))
    limits.admit_public_chat("203.0.113.1", now=NOW + timedelta(days=3))
    with database.connection() as connection:
        rows = connection.execute("SELECT usage_date, ip_hmac FROM visitor_daily_usage").fetchall()
    assert [row[0] for row in rows] == ["2026-08-15"]
    assert "203.0.113.1" not in rows[0][1] and len(rows[0][1]) == 64


def test_global_ceiling_is_owner_editable_and_null_means_the_environment_value(
    tmp_path: Path,
) -> None:
    _db, limits, store = make(tmp_path, visitor_limit=50, daily_budget=3)
    store.update(replace(store.get(), global_daily_ceiling=2))
    limits.admit_public_chat("203.0.113.1", now=NOW)
    limits.admit_public_chat("203.0.113.2", now=NOW)
    with pytest.raises(ChatLimitError) as raised:
        limits.admit_public_chat("203.0.113.3", now=NOW)
    assert raised.value.code == "DAILY_BUDGET_EXHAUSTED"
    store.update(replace(store.get(), global_daily_ceiling=None))
    limits.admit_public_chat("203.0.113.3", now=NOW)
    with pytest.raises(ChatLimitError) as raised:
        limits.admit_public_chat("203.0.113.4", now=NOW)
    assert raised.value.code == "DAILY_BUDGET_EXHAUSTED"


def test_recorded_tokens_and_cost_use_the_price_in_force(tmp_path: Path) -> None:
    _db, limits, store = make(tmp_path)
    limits.admit_public_chat("203.0.113.1", now=NOW)
    limits.record_usage(ProviderUsage(1000, 200), now=NOW)  # no price yet: tokens only
    store.update(replace(store.get(), input_price_per_million=3.0, output_price_per_million=15.0))
    limits.record_usage(ProviderUsage(1000, 200), now=NOW)
    store.update(replace(store.get(), input_price_per_million=30.0))
    limits.record_usage(ProviderUsage(1000, 200), now=NOW)
    limits.record_usage(None, now=NOW)
    limits.record_usage(ProviderUsage(None, None), now=NOW)

    (day,) = store.recent_days()
    assert (day.accepted_count, day.usage_reported_count) == (1, 3)
    assert (day.input_token_count, day.output_token_count) == (3000, 600)
    # 1000*3 + 200*15 = 6000 micros, then 1000*30 + 200*15 = 33000 micros.
    assert day.estimated_cost_micros == 39000


def test_environment_prices_are_the_fallback_and_one_price_gives_no_cost(tmp_path: Path) -> None:
    _db, limits, store = make(tmp_path, input_cost_per_million=2.0, output_cost_per_million=4.0)
    limits.admit_public_chat("203.0.113.1", now=NOW)
    limits.record_usage(ProviderUsage(500, 100), now=NOW)
    assert store.recent_days()[0].estimated_cost_micros == 500 * 2 + 100 * 4

    _db2, limits2, store2 = make(tmp_path / "other", input_cost_per_million=2.0)
    limits2.admit_public_chat("203.0.113.1", now=NOW)
    limits2.record_usage(ProviderUsage(500, 100), now=NOW)
    assert store2.recent_days()[0].estimated_cost_micros is None
    assert store2.recent_days()[0].input_token_count == 500


@pytest.mark.parametrize(
    "change",
    [
        {"visitor_daily_limit": 0},
        {"visitor_daily_limit": 10_001},
        {"visitor_daily_limit": True},
        {"global_daily_ceiling": 0},
        {"input_price_per_million": -1.0},
        {"output_price_per_million": float("nan")},
        {"input_price_per_million": float("inf")},
        {"price_currency": ""},
        {"price_currency": "x" * 9},
        {"price_currency": " USD"},
        {"price_currency": "U\nD"},
    ],
)
def test_settings_reject_invalid_values(tmp_path: Path, change: dict[str, object]) -> None:
    _db, _limits, store = make(tmp_path)
    with pytest.raises(ChatUsageStoreError):
        store.update(replace(store.get(), **change))  # type: ignore[arg-type]
    assert store.get().visitor_daily_limit == 2


def test_migration_keeps_existing_usage_and_adds_safe_defaults(tmp_path: Path) -> None:
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize(migrations=tuple(m for m in MIGRATIONS if m.version < 41))
    with database.connection() as connection:
        connection.execute(
            "INSERT INTO daily_usage(usage_date, accepted_count) VALUES ('2026-08-11', 7)"
        )
    database.initialize()
    store = ChatUsageStore(database)
    settings = store.get()
    assert (settings.visitor_daily_limit, settings.global_daily_ceiling) == (20, None)
    assert (settings.input_price_per_million, settings.price_currency) == (None, "USD")
    (day,) = store.recent_days()
    assert (day.accepted_count, day.usage_reported_count, day.input_token_count) == (7, 0, None)
    database.check_integrity()
