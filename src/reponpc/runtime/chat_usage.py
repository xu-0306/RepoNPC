"""Owner-editable public chat limits, plus the recorded daily token usage."""

from __future__ import annotations

import math
import sqlite3
from dataclasses import dataclass

from reponpc.runtime.database import RuntimeDatabase

VISITOR_LIMIT_RANGE = (1, 10_000)
GLOBAL_CEILING_RANGE = (1, 1_000_000)
MAX_PRICE_PER_MILLION = 1_000_000.0


class ChatUsageStoreError(ValueError):
    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__("chat usage settings are invalid")


@dataclass(frozen=True, slots=True)
class ChatUsageSettings:
    visitor_daily_limit: int
    global_daily_ceiling: int | None
    input_price_per_million: float | None
    output_price_per_million: float | None
    price_currency: str


@dataclass(frozen=True, slots=True)
class DailyChatUsage:
    usage_date: str
    accepted_count: int
    usage_reported_count: int
    input_token_count: int | None
    output_token_count: int | None
    estimated_cost_micros: int | None


class ChatUsageStore:
    def __init__(self, database: RuntimeDatabase) -> None:
        self._database = database

    def get(self) -> ChatUsageSettings:
        with self._database.connection() as connection:
            return read_settings(connection)

    def update(self, settings: ChatUsageSettings) -> ChatUsageSettings:
        _validate(settings)
        with self._database.connection() as connection:
            connection.execute(
                "UPDATE chat_usage_settings SET visitor_daily_limit = ?, "
                "global_daily_ceiling = ?, input_price_per_million = ?, "
                "output_price_per_million = ?, price_currency = ? WHERE id = 1",
                (
                    settings.visitor_daily_limit,
                    settings.global_daily_ceiling,
                    settings.input_price_per_million,
                    settings.output_price_per_million,
                    settings.price_currency,
                ),
            )
        return self.get()

    def recent_days(self, days: int = 7) -> tuple[DailyChatUsage, ...]:
        """Newest first; days with no accepted request have no row."""

        with self._database.connection() as connection:
            rows = connection.execute(
                "SELECT usage_date, accepted_count, usage_reported_count, input_token_count, "
                "output_token_count, estimated_cost_micros FROM daily_usage "
                "ORDER BY usage_date DESC LIMIT ?",
                (days,),
            ).fetchall()
        return tuple(
            DailyChatUsage(
                usage_date=str(row[0]),
                accepted_count=int(row[1]),
                usage_reported_count=int(row[2]),
                input_token_count=None if row[3] is None else int(row[3]),
                output_token_count=None if row[4] is None else int(row[4]),
                estimated_cost_micros=None if row[5] is None else int(row[5]),
            )
            for row in rows
        )


def read_settings(connection: sqlite3.Connection) -> ChatUsageSettings:
    row = connection.execute(
        "SELECT visitor_daily_limit, global_daily_ceiling, input_price_per_million, "
        "output_price_per_million, price_currency FROM chat_usage_settings WHERE id = 1"
    ).fetchone()
    if row is None:  # pragma: no cover - migration 41 always inserts the row
        raise ChatUsageStoreError("CHAT_USAGE_UNAVAILABLE")
    return ChatUsageSettings(
        visitor_daily_limit=int(row[0]),
        global_daily_ceiling=None if row[1] is None else int(row[1]),
        input_price_per_million=None if row[2] is None else float(row[2]),
        output_price_per_million=None if row[3] is None else float(row[3]),
        price_currency=str(row[4]),
    )


def _validate(settings: ChatUsageSettings) -> None:
    if not _int_in(settings.visitor_daily_limit, VISITOR_LIMIT_RANGE):
        raise ChatUsageStoreError("CHAT_USAGE_INVALID")
    if settings.global_daily_ceiling is not None and not _int_in(
        settings.global_daily_ceiling, GLOBAL_CEILING_RANGE
    ):
        raise ChatUsageStoreError("CHAT_USAGE_INVALID")
    for price in (settings.input_price_per_million, settings.output_price_per_million):
        if price is not None and not (
            isinstance(price, (int, float))
            and not isinstance(price, bool)
            and math.isfinite(price)
            and 0 <= price <= MAX_PRICE_PER_MILLION
        ):
            raise ChatUsageStoreError("CHAT_USAGE_INVALID")
    currency = settings.price_currency
    if not (
        isinstance(currency, str)
        and 1 <= len(currency) <= 8
        and currency.isprintable()
        and currency == currency.strip()
    ):
        raise ChatUsageStoreError("CHAT_USAGE_INVALID")


def _int_in(value: object, bounds: tuple[int, int]) -> bool:
    return (
        isinstance(value, int) and not isinstance(value, bool) and bounds[0] <= value <= bounds[1]
    )
