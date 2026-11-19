"""Owner-editable chat answer settings kept in mutable runtime data (ADR-102)."""

from __future__ import annotations

from dataclasses import dataclass

from reponpc.runtime.database import RuntimeDatabase

CHUNK_COUNT_RANGE = (1, 20)
DEFAULT_CHUNK_COUNT = 20


class ChatAnswerSettingsError(ValueError):
    def __init__(self) -> None:
        super().__init__("chat answer settings are invalid")


@dataclass(frozen=True, slots=True)
class ChatAnswerSettings:
    chunk_count: int = DEFAULT_CHUNK_COUNT
    tools_enabled: bool = True


def validate(settings: ChatAnswerSettings) -> None:
    low, high = CHUNK_COUNT_RANGE
    if (
        not isinstance(settings.chunk_count, int)
        or isinstance(settings.chunk_count, bool)
        or not low <= settings.chunk_count <= high
        or not isinstance(settings.tools_enabled, bool)
    ):
        raise ChatAnswerSettingsError


class ChatAnswerSettingsStore:
    def __init__(self, database: RuntimeDatabase) -> None:
        self._database = database

    def get(self) -> ChatAnswerSettings:
        with self._database.connection() as connection:
            row = connection.execute(
                "SELECT chunk_count, tools_enabled FROM chat_answer_settings WHERE id = 1"
            ).fetchone()
        if row is None:  # pragma: no cover - migration 43 always inserts the row
            return ChatAnswerSettings()
        return ChatAnswerSettings(chunk_count=int(row[0]), tools_enabled=bool(row[1]))

    def update(self, settings: ChatAnswerSettings) -> ChatAnswerSettings:
        validate(settings)
        with self._database.connection() as connection:
            connection.execute(
                "UPDATE chat_answer_settings SET chunk_count = ?, tools_enabled = ? WHERE id = 1",
                (settings.chunk_count, int(settings.tools_enabled)),
            )
        return self.get()
