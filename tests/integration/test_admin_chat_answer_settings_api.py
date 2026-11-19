"""Owner-only chat answer settings (ADR-102): auth, bounds, persistence, no public exposure."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from reponpc.runtime.chat_answer_settings import (
    ChatAnswerSettings,
    ChatAnswerSettingsError,
    ChatAnswerSettingsStore,
)
from reponpc.runtime.database import RuntimeDatabase
from tests.security.test_admin_assets import ORIGIN, _login, local_admin_application

BASE = "/api/admin/chat-answer-settings"


def _application(tmp_path: Path):
    app = local_admin_application(tmp_path)
    app.state.runtime_database = RuntimeDatabase(tmp_path)
    return app


def test_store_defaults_bounds_and_persistence(tmp_path: Path) -> None:
    database = RuntimeDatabase(tmp_path)
    database.initialize()
    store = ChatAnswerSettingsStore(database)
    assert store.get() == ChatAnswerSettings(chunk_count=20, tools_enabled=True)
    assert store.update(ChatAnswerSettings(1, False)) == ChatAnswerSettings(1, False)
    # A new store object (a restart) reads the persisted value.
    assert ChatAnswerSettingsStore(RuntimeDatabase(tmp_path)).get() == ChatAnswerSettings(1, False)
    for bad in (
        ChatAnswerSettings(0, True),
        ChatAnswerSettings(21, True),
        ChatAnswerSettings(True, True),  # type: ignore[arg-type]
        ChatAnswerSettings(5, 1),  # type: ignore[arg-type]
    ):
        with pytest.raises(ChatAnswerSettingsError):
            store.update(bad)
    assert store.get() == ChatAnswerSettings(1, False)


def test_settings_require_owner_origin_and_csrf(tmp_path: Path) -> None:
    app = _application(tmp_path)
    body = {"chunk_count": 5, "tools_enabled": False}
    with TestClient(app, base_url=ORIGIN) as client:
        assert client.get(BASE, headers={"Origin": ORIGIN}).status_code == 401
        assert client.put(BASE, json=body, headers={"Origin": ORIGIN}).status_code == 401
        _login(client)
        assert client.put(BASE, json=body, headers={"Origin": ORIGIN}).status_code == 403
        assert client.get(BASE, headers={"Origin": "https://evil.test"}).status_code in {401, 403}
        assert ChatAnswerSettingsStore(RuntimeDatabase(tmp_path)).get().chunk_count == 20


def test_settings_round_trip_and_invalid_bodies(tmp_path: Path) -> None:
    app = _application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
        initial = client.get(BASE)
        assert initial.status_code == 200
        assert initial.headers["cache-control"] == "no-store"
        assert initial.json() == {"settings": {"chunk_count": 20, "tools_enabled": True}}
        saved = client.put(BASE, json={"chunk_count": 7, "tools_enabled": False}, headers=headers)
        assert saved.json() == {"settings": {"chunk_count": 7, "tools_enabled": False}}
        for bad in (
            {"chunk_count": 0, "tools_enabled": True},
            {"chunk_count": 21, "tools_enabled": True},
            {"chunk_count": "5", "tools_enabled": True},
            {"chunk_count": True, "tools_enabled": True},
            {"chunk_count": 5, "tools_enabled": "yes"},
            {"chunk_count": 5},
            {"chunk_count": 5, "tools_enabled": True, "extra": 1},
        ):
            assert client.put(BASE, json=bad, headers=headers).status_code == 400
        assert client.get(BASE).json()["settings"] == {"chunk_count": 7, "tools_enabled": False}


def test_settings_are_not_on_any_public_route(tmp_path: Path) -> None:
    app = _application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        assert client.get(BASE, headers={"Origin": ORIGIN}).status_code == 401
        for public in ("/api/public/chat-answer-settings", "/api/chat-answer-settings"):
            assert client.get(public).status_code in {401, 404, 405}
        for public in ("/api/public/status", "/api/public/profile", "/api/public/faq"):
            text = client.get(public).text
            assert "chunk_count" not in text
            assert "tools_enabled" not in text
