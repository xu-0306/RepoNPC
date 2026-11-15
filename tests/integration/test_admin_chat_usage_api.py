"""Owner-only chat usage settings: auth, CSRF, strict bodies, round trip."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from reponpc.runtime.database import RuntimeDatabase
from tests.security.test_admin_assets import ORIGIN, _login, local_admin_application

BASE = "/api/admin/chat-usage"
VALID = {
    "visitor_daily_limit": 10,
    "global_daily_ceiling": 300,
    "input_price_per_million": 3,
    "output_price_per_million": 15.5,
    "price_currency": "USD",
}


def _application(tmp_path: Path):
    app = local_admin_application(tmp_path)
    # Production serving attaches the runtime database at startup.
    app.state.runtime_database = RuntimeDatabase(tmp_path)
    return app


def test_chat_usage_requires_owner_origin_and_csrf(tmp_path: Path) -> None:
    app = _application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        assert client.get(BASE, headers={"Origin": ORIGIN}).status_code == 401
        csrf = _login(client)
        assert client.put(BASE, json=VALID, headers={"Origin": ORIGIN}).status_code == 403
        assert client.put(
            BASE, json=VALID, headers={"Origin": "https://evil.test"}
        ).status_code in {
            401,
            403,
        }
        assert client.get(BASE, headers={"Origin": "https://evil.test"}).status_code in {401, 403}
        assert csrf


def test_chat_usage_defaults_round_trip_and_recent_days(tmp_path: Path) -> None:
    app = _application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
        initial = client.get(BASE)
        assert initial.status_code == 200
        assert initial.headers["cache-control"] == "no-store"
        assert initial.json()["settings"] == {
            "visitor_daily_limit": 20,
            "global_daily_ceiling": None,
            "input_price_per_million": None,
            "output_price_per_million": None,
            "price_currency": "USD",
        }
        assert initial.json()["days"] == []

        saved = client.put(BASE, json=VALID, headers=headers)
        assert saved.status_code == 200
        assert saved.json()["settings"] == {**VALID, "input_price_per_million": 3.0}
        assert client.get(BASE).json()["settings"]["visitor_daily_limit"] == 10

        database = RuntimeDatabase(tmp_path)
        with database.connection() as connection:
            connection.execute(
                "INSERT INTO daily_usage(usage_date, accepted_count, usage_reported_count, "
                "input_token_count, output_token_count, estimated_cost_micros) "
                "VALUES ('2026-11-15', 4, 3, 1200, 340, 8700)"
            )
        (day,) = client.get(BASE).json()["days"]
        assert day == {
            "usage_date": "2026-11-15",
            "accepted_count": 4,
            "usage_reported_count": 3,
            "input_token_count": 1200,
            "output_token_count": 340,
            "estimated_cost_micros": 8700,
        }


@pytest.mark.parametrize(
    "change",
    [
        {"visitor_daily_limit": 0},
        {"visitor_daily_limit": 10_001},
        {"visitor_daily_limit": True},
        {"visitor_daily_limit": "10"},
        {"global_daily_ceiling": 0},
        {"input_price_per_million": -0.01},
        {"output_price_per_million": True},
        {"price_currency": ""},
        {"price_currency": "TOO-LONG-X"},
        {"unexpected": 1},
    ],
)
def test_chat_usage_rejects_invalid_bodies_without_saving(
    tmp_path: Path, change: dict[str, object]
) -> None:
    app = _application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
        response = client.put(BASE, json={**VALID, **change}, headers=headers)
        assert response.status_code == 400
        assert client.get(BASE).json()["settings"]["visitor_daily_limit"] == 20


def test_chat_usage_blank_ceiling_and_prices_clear_back_to_defaults(tmp_path: Path) -> None:
    app = _application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
        assert client.put(BASE, json=VALID, headers=headers).status_code == 200
        cleared = client.put(
            BASE,
            json={
                **VALID,
                "global_daily_ceiling": None,
                "input_price_per_million": None,
                "output_price_per_million": None,
            },
            headers=headers,
        )
        assert cleared.status_code == 200
        settings = cleared.json()["settings"]
        assert settings["global_daily_ceiling"] is None
        assert settings["input_price_per_million"] is None
