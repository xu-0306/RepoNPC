"""Only closed contribution diagnostics may cross the owner service-log boundary."""

import json
import logging
import re

import pytest
from fastapi.testclient import TestClient

from reponpc.admin.onboarding import ContributionRuntime, GuidedOnboardingError
from reponpc.observability.logging import (
    CONTRIBUTION_FAILURE_KINDS,
    CONTRIBUTION_STAGES,
    CONTRIBUTION_SUGGEST_ROUTE,
    SafeLogger,
)
from reponpc.providers.contracts import ProviderResult
from tests.security.test_admin_onboarding_security import ORIGIN, _application, _login
from tests.security.test_safe_logging import CapturingHandler, configured_logger
from tests.unit.test_guided_onboarding import FakeChat, _service

SLUG = "fixture/slug-canary-107"
STATEMENT = "owner-description-canary-107"
MODEL = "selected-model-canary-107"
OUTPUT = "model-reply-canary-107"
REQUEST = "request-id-canary-107"
FIELDS = {"timestamp", "severity", "event", "route_template", "status", "latency_ms"}


def test_one_safe_real_route_event_per_failed_request(tmp_path, monkeypatch, caplog):
    class Chat(FakeChat):
        model_id = MODEL

        def generate(self, messages, *_args):
            assert STATEMENT in messages[-1].content
            assert SLUG in messages[-1].content
            return ProviderResult(
                {"claims": [{"id": "example", "kind": "context", OUTPUT: OUTPUT}]},
                "stop",
                None,
                REQUEST,
                1,
            )

    app, probe = _application(tmp_path / "api")
    service, *_ = _service(tmp_path / "onboarding", chat=Chat())
    runtime = service._providers_supplier()
    service._contribution_providers_supplier = lambda: ContributionRuntime(runtime, "chat-opaque")
    monkeypatch.setattr(probe, "suggest_contributions", service.suggest_contributions)
    # The test app does not need to change global production logging configuration.
    logger = logging.getLogger("test.contribution.failure")
    monkeypatch.setattr("reponpc.main._CONTRIBUTION_LOGGER", SafeLogger(logger))
    with TestClient(app, base_url=ORIGIN) as client, caplog.at_level(logging.WARNING):
        csrf = _login(client)
        valid = {"slug": SLUG, "owner_statement": STATEMENT}
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf, "X-Request-ID": REQUEST}
        responses = [
            client.post(CONTRIBUTION_SUGGEST_ROUTE, json=valid, headers=headers),
            client.post(
                CONTRIBUTION_SUGGEST_ROUTE, json=valid | {"owner_statement": ""}, headers=headers
            ),
            client.post(
                CONTRIBUTION_SUGGEST_ROUTE,
                json=valid,
                headers=headers | {"X-CSRF-Token": "invalid"},
            ),
        ]

        def fail_unknown(**_values):
            raise GuidedOnboardingError("PROVIDER_ERROR")

        monkeypatch.setattr(probe, "suggest_contributions", fail_unknown)
        responses.append(client.post(CONTRIBUTION_SUGGEST_ROUTE, json=valid, headers=headers))
    assert [response.status_code for response in responses] == [502, 400, 403, 502]
    for response in responses:
        details = response.json()["error"]["details"]
        assert all(
            canary not in json.dumps(details)
            for canary in (SLUG, STATEMENT, MODEL, OUTPUT, REQUEST)
        )
    events = [json.loads(row.getMessage()) for row in caplog.records if row.name == logger.name]
    assert [event["event"] for event in events] == [
        "admin.contribution.role.schema_missing_field",
        "admin.contribution.prepare.invalid_request",
        "admin.contribution.prepare.verification_failed",
        "admin.contribution.prepare.unknown",
    ]
    assert all(set(event) == FIELDS for event in events)
    assert [event["severity"] for event in events] == ["WARNING", "WARNING", "WARNING", "ERROR"]
    assert all(event["latency_ms"] >= 0 for event in events)
    assert all(event["route_template"] == CONTRIBUTION_SUGGEST_ROUTE for event in events)
    assert all(canary not in caplog.text for canary in (SLUG, STATEMENT, MODEL, OUTPUT, REQUEST))


@pytest.mark.parametrize("stage", sorted(CONTRIBUTION_STAGES))
def test_log_accepts_exact_vocabulary_and_drops_even_generically_allowed_private_fields(stage):
    handler = CapturingHandler()
    logger = SafeLogger(configured_logger(handler))
    assert all(re.fullmatch(r"[a-z][a-z0-9_]{0,39}", kind) for kind in CONTRIBUTION_FAILURE_KINDS)
    for kind in sorted(CONTRIBUTION_FAILURE_KINDS):
        name = f"admin.contribution.{stage}.{kind}"
        severity = logging.ERROR if kind == "unknown" else logging.WARNING
        logger.emit(
            severity,
            name,
            route_template=CONTRIBUTION_SUGGEST_ROUTE,
            status=502,
            latency_ms=0,
            repository_slug=SLUG,
            prompt=STATEMENT,
            provider_model=MODEL,
            output=OUTPUT,
            request_id=REQUEST,
            output_tokens=987,
        )
        event = json.loads(handler.messages[-1])
        assert event["event"] == name and set(event) == FIELDS
        assert all(
            canary not in handler.messages[-1]
            for canary in (SLUG, STATEMENT, MODEL, OUTPUT, REQUEST)
        )
    for bad_name in (
        "admin.contribution.unknown.schema_type",
        "admin.contribution.prepare.dynamic",
    ):
        logger.emit(logging.ERROR, bad_name, request_id=REQUEST)
        assert set(json.loads(handler.messages[-1])) == {"timestamp", "severity", "event"}
        assert json.loads(handler.messages[-1])["event"] == "invalid_event"
