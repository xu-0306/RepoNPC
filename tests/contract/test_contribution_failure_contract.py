"""ADR-107 keeps contribution diagnostics additive and confined to one route."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from reponpc.admin.onboarding import ContributionRuntime, GuidedOnboardingError
from reponpc.observability.logging import CONTRIBUTION_SUGGEST_ROUTE
from tests.security.test_admin_onboarding_security import ORIGIN, _application, _login
from tests.unit.test_guided_onboarding import _service


@pytest.mark.parametrize(
    ("code", "reason", "retry", "stage", "kind", "role", "profile", "status"),
    [
        (
            "PROVIDER_ERROR",
            "PROVIDER_OUTPUT_SCHEMA_INVALID",
            None,
            "role",
            "schema_missing_field",
            None,
            "chat-opaque",
            502,
        ),
        (
            "PROVIDER_ERROR",
            "PROVIDER_OUTPUT_LIMIT_REACHED",
            None,
            "project",
            "response_output_limit",
            None,
            "chat-opaque",
            502,
        ),
        (
            "MODEL_UNAVAILABLE",
            None,
            None,
            "prepare",
            "model_not_ready",
            "content_finder",
            "chat-opaque",
            503,
        ),
        ("MODEL_UNAVAILABLE", None, None, "prepare", "model_not_ready", "chat", None, 503),
        ("CONCURRENCY_LIMIT", None, 1, "prepare", "concurrency_limit", None, None, 429),
        ("PROVIDER_ERROR", None, None, "prepare", "unknown", None, None, 502),
    ],
)
def test_exact_error_shape_preserves_the_legacy_envelope(
    tmp_path: Path, monkeypatch, code, reason, retry, stage, kind, role, profile, status
):
    app, probe = _application(tmp_path)
    error = GuidedOnboardingError(code, reason=reason, retry_after_seconds=retry)
    error.stage = stage
    error.failure_kind = None if kind in {"concurrency_limit", "unknown"} else kind
    error.model_role = role
    error.chat_profile_id = profile

    def fail(**_values):
        raise error

    monkeypatch.setattr(probe, "suggest_contributions", fail)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        response = client.post(
            CONTRIBUTION_SUGGEST_ROUTE,
            json={"slug": "fixture/project", "owner_statement": "Fixture description."},
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
        )

    details = {"stage": stage, "failure_kind": kind}
    details.update(
        (field, value)
        for field, value in (("reason", reason), ("model_role", role), ("chat_profile_id", profile))
        if value is not None
    )
    assert response.status_code == status
    assert response.headers["Cache-Control"] == "no-store"
    assert response.json() == {
        "error": {
            "code": code,
            "message": "Guided onboarding operation failed.",
            "request_id": response.headers["X-Request-ID"],
            "details": details,
            "retry_after_seconds": retry,
        }
    }


@pytest.mark.parametrize(
    ("role", "profile"), [("chat", None), ("content_finder", "chat-opaque"), (None, "chat-opaque")]
)
def test_model_readiness_uses_the_selected_role_when_available(tmp_path, role, profile):
    service, *_ = _service(tmp_path)
    service._contribution_providers_supplier = lambda: ContributionRuntime(None, profile, role)
    with pytest.raises(GuidedOnboardingError) as failure:
        service.suggest_contributions(
            session_hash="test",
            slug="fixture/project",
            owner_statement="Fixture description.",
        )
    assert failure.value.code == "MODEL_UNAVAILABLE"
    assert failure.value.stage == "prepare"
    assert failure.value.failure_kind == "model_not_ready"
    assert failure.value.model_role == role
    assert failure.value.chat_profile_id == profile
