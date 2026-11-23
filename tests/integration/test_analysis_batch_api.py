from __future__ import annotations

import json
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from threading import Event

import pytest
from argon2 import PasswordHasher, Type
from fastapi import FastAPI
from fastapi.testclient import TestClient

from reponpc.admin.auth import AdminSessionService
from reponpc.admin.batch_resolver import (
    BatchCapacity,
    BatchPreflightPlanner,
    GitHubHttpResponse,
    GitHubRateLimiter,
    GitHubRESTMetadataResolver,
)
from reponpc.admin.batch_runtime import BatchCreateRequest, BatchItemInput, BatchRuntimeStore
from reponpc.admin.batches import AnalysisBatchService, BatchExecutionError
from reponpc.admin.operations import AdminOperations
from reponpc.main import create_app
from reponpc.runtime.database import RuntimeDatabase

ORIGIN = "https://portfolio.example.com"
PASSWORD = "npcx"
SHA = "a" * 40


class RESTTransport:
    def request(self, **values: object) -> GitHubHttpResponse:
        url = str(values["url"])
        payload = (
            {"sha": SHA}
            if "/commits/" in url
            else {"id": "R_demo", "private": False, "archived": False, "default_branch": "main"}
        )
        return GitHubHttpResponse(
            status=200,
            body=json.dumps(payload).encode(),
            headers={"X-RateLimit-Resource": "core", "X-RateLimit-Remaining": "60"},
        )


def _application(
    tmp_path: Path,
    *,
    runner=None,
    analysis_generation_attempts: int = 3,
) -> tuple[FastAPI, RuntimeDatabase]:
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    auth = AdminSessionService(
        database=database,
        username="admin",
        password_hash=PasswordHasher(type=Type.ID).hash(PASSWORD),
        identity_hmac_key=b"a" * 32,
        now=lambda: datetime(2026, 8, 16, tzinfo=UTC),
    )
    limiter = GitHubRateLimiter()
    planner = BatchPreflightPlanner(
        resolver=GitHubRESTMetadataResolver(
            transport=RESTTransport(),  # type: ignore[arg-type]
            limiter=limiter,
        ),
        limiter=limiter,
        maximum_generation_attempts=analysis_generation_attempts,
    )
    batches = AnalysisBatchService(
        store=BatchRuntimeStore(database),
        planner=planner,
        provider_ready_supplier=lambda: True,
        capacity=BatchCapacity(1, 1, 2, 1, 4),
        runner=runner or (lambda item, _cancelled: {"repository": {"slug": item.input.slug}}),
        analysis_generation_attempts=analysis_generation_attempts,
    )
    operations = AdminOperations(
        database=database,
        public_base_url=ORIGIN,
        analysis_batches=batches,
    )
    return (
        create_app(
            admin_session_service=auth,
            admin_origins=(ORIGIN,),
            admin_operations=operations,
            analysis_batch_service=batches,
        ),
        database,
    )


def _login(client: TestClient) -> str:
    response = client.post(
        "/api/admin/session",
        headers={"Origin": ORIGIN},
        json={"username": "admin", "password": PASSWORD},
    )
    assert response.status_code == 200
    return str(response.json()["csrf_token"])


def _selection(slug: str = "octocat/demo") -> dict[str, object]:
    return {"slug": slug, "confirmed": True, "include": [], "exclude": []}


def test_recent_terminal_batch_recovery_requires_owner_and_persists_dismissal(
    tmp_path: Path,
) -> None:
    app, database = _application(tmp_path)
    store = BatchRuntimeStore(database)
    batch, _ = store.create_batch(
        BatchCreateRequest(
            plan_id="recovery-plan",
            selection_hash="a" * 64,
            idempotency_key="recovery-key",
            maximum_generation_attempts=1,
            items=(
                BatchItemInput(
                    slug="octocat/recovery",
                    ref="main",
                    include=(),
                    exclude=(),
                    commit_sha=SHA,
                ),
            ),
        )
    )
    claimed = store.claim_next_item(batch.batch_id)
    assert claimed is not None
    store.fail_item(claimed, code="PROVIDER_ERROR")
    path = f"/api/admin/onboarding/analysis-batches/{batch.batch_id}/dismiss"

    with TestClient(app, base_url=ORIGIN) as client:
        assert (
            client.get(
                "/api/admin/onboarding/analysis-batches/active", headers={"Origin": ORIGIN}
            ).status_code
            == 401
        )
        csrf = _login(client)
        recovered = client.get(
            "/api/admin/onboarding/analysis-batches/active", headers={"Origin": ORIGIN}
        )
        assert recovered.status_code == 200
        assert recovered.json()["batch_id"] == batch.batch_id
        assert recovered.json()["recovery"] is True
        assert client.post(path, headers={"Origin": ORIGIN}).status_code == 403
        dismissed = client.post(path, headers={"Origin": ORIGIN, "X-CSRF-Token": csrf})
        assert dismissed.status_code == 200
        assert dismissed.json() == {"dismissed": True}
        assert (
            client.post(path, headers={"Origin": ORIGIN, "X-CSRF-Token": csrf}).status_code == 200
        )
        assert (
            client.get(
                "/api/admin/onboarding/analysis-batches/active", headers={"Origin": ORIGIN}
            ).status_code
            == 404
        )

    with TestClient(app, base_url=ORIGIN) as client:
        _login(client)
        assert (
            client.get(
                "/api/admin/onboarding/analysis-batches/active", headers={"Origin": ORIGIN}
            ).status_code
            == 404
        )


def test_running_application_cleans_expired_terminal_batches_without_restart(
    tmp_path: Path,
) -> None:
    app, database = _application(tmp_path)
    app.state.analysis_cleanup_seconds = 0.01
    store = BatchRuntimeStore(database)
    expired, _ = store.create_batch(
        BatchCreateRequest(
            plan_id="cleanup-terminal-plan",
            selection_hash="c" * 64,
            idempotency_key="cleanup-terminal-key",
            maximum_generation_attempts=1,
            items=(
                BatchItemInput(
                    slug="octocat/expired",
                    ref="main",
                    include=(),
                    exclude=(),
                    commit_sha=SHA,
                ),
            ),
        )
    )
    claimed = store.claim_next_item(expired.batch_id)
    assert claimed is not None
    store.fail_item(claimed, code="PROVIDER_ERROR")
    active, _ = store.create_batch(
        BatchCreateRequest(
            plan_id="cleanup-active-plan",
            selection_hash="d" * 64,
            idempotency_key="cleanup-active-key",
            items=(
                BatchItemInput(
                    slug="octocat/active",
                    ref="main",
                    include=(),
                    exclude=(),
                    commit_sha="b" * 40,
                ),
            ),
        )
    )

    with TestClient(app, base_url=ORIGIN):
        with database.connection() as connection:
            connection.execute(
                "UPDATE analysis_batches SET expires_at = ? WHERE batch_id = ?",
                ("2026-01-01T00:00:00+00:00", expired.batch_id),
            )
        deadline = time.monotonic() + 2
        while time.monotonic() < deadline:
            with database.connection() as connection:
                remaining = connection.execute(
                    "SELECT COUNT(*) FROM analysis_batches WHERE batch_id = ?",
                    (expired.batch_id,),
                ).fetchone()[0]
            if remaining == 0:
                break
            time.sleep(0.01)

    with database.connection() as connection:
        expired_batches = connection.execute(
            "SELECT COUNT(*) FROM analysis_batches WHERE batch_id = ?",
            (expired.batch_id,),
        ).fetchone()[0]
        expired_events = connection.execute(
            "SELECT COUNT(*) FROM analysis_batch_events WHERE batch_id = ?",
            (expired.batch_id,),
        ).fetchone()[0]
        active_batches = connection.execute(
            "SELECT COUNT(*) FROM analysis_batches WHERE batch_id = ?",
            (active.batch_id,),
        ).fetchone()[0]
    assert expired_batches == 0
    assert expired_events == 0
    assert active_batches == 1


def test_batch_api_requires_csrf_and_replays_safe_snapshot(tmp_path: Path) -> None:
    app, _database = _application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        forbidden = client.post(
            "/api/admin/onboarding/analysis-batches/preflight",
            headers={"Origin": ORIGIN},
            json={"selections": [_selection()]},
        )
        preflight = client.post(
            "/api/admin/onboarding/analysis-batches/preflight",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json={"selections": [_selection()]},
        )
        assert preflight.status_code == 200
        plan = preflight.json()
        created = client.post(
            "/api/admin/onboarding/analysis-batches",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json={
                "plan_id": plan["plan_id"],
                "idempotency_key": "analysis-batch-api-key",
                "selections": [_selection()],
            },
        )
        assert created.status_code == 200
        batch_id = created.json()["batch"]["batch_id"]
        snapshot = client.get(
            f"/api/admin/onboarding/analysis-batches/{batch_id}",
            headers={"Origin": ORIGIN},
        )
        with client.stream(
            "GET",
            f"/api/admin/onboarding/analysis-batches/{batch_id}/events",
            headers={"Origin": ORIGIN},
        ) as events:
            event_body = events.read().decode()

    assert forbidden.status_code == 403
    assert snapshot.status_code == 200
    assert snapshot.headers["cache-control"] == "no-store"
    assert snapshot.json()["maximum_generation_attempts"] == 3
    assert snapshot.json()["recovery_maximum_generation_attempts"] == 3
    assert snapshot.json()["items"][0]["commit_sha"] == SHA
    assert snapshot.json()["items"][0]["execution_budget_seconds"] == 1800
    assert snapshot.json()["items"][0]["recovery_execution_budget_seconds"] == 1800
    assert "api-test-token" not in snapshot.text
    assert events.status_code == 200
    assert "id: 1" in event_body
    assert "event: batch_created" in event_body


def test_legacy_analysis_is_projected_from_the_durable_batch_event_store(
    tmp_path: Path,
) -> None:
    app, database = _application(tmp_path)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        legacy = client.post(
            "/api/admin/onboarding/repositories/analyze",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json={
                "slug": "octocat/demo",
                "ref": None,
                "include": [],
                "exclude": [],
            },
        )
        assert legacy.status_code == 200, legacy.text
        with database.connection() as connection:
            row = connection.execute(
                "SELECT batch_id FROM analysis_batches ORDER BY created_at DESC LIMIT 1"
            ).fetchone()
        assert row is not None
        batch_id = str(row["batch_id"])
        snapshot_response = client.get(
            f"/api/admin/onboarding/analysis-batches/{batch_id}",
            headers={"Origin": ORIGIN},
        )
        with client.stream(
            "GET",
            f"/api/admin/onboarding/analysis-batches/{batch_id}/events",
            headers={"Origin": ORIGIN},
        ) as event_stream:
            event_body = event_stream.read().decode()

    assert legacy.json()["repository"]["slug"] == "octocat/demo"
    assert snapshot_response.status_code == 200
    snapshot = snapshot_response.json()
    assert snapshot["state"] == "completed"
    assert len(snapshot["items"]) == 1
    assert snapshot["items"][0]["slug"] == "octocat/demo"
    assert event_stream.status_code == 200
    assert "event: batch_created" in event_body
    assert "event: item_terminal" in event_body


def test_project_only_analysis_preserves_latest_owner_selection(tmp_path: Path) -> None:
    started = Event()
    released = Event()
    project = "octocat/project-0"

    def runner(item, _cancelled):
        rerun = item.input.slug == project and item.input.ref == "rerun"
        if rerun:
            started.set()
            assert released.wait(10)
        return {"repository": {"slug": item.input.slug}, "rerun": rerun}

    app, _ = _application(tmp_path, runner=runner)
    root = "/api/admin/onboarding/analysis-batches"
    full = [_selection(f"octocat/project-{index}") for index in range(5)]
    changed = [*full[:2], _selection("octocat/new-project")]
    with TestClient(app, base_url=ORIGIN) as client:
        headers = {"Origin": ORIGIN, "X-CSRF-Token": _login(client)}

        def start_batch(selections, key):
            plan = client.post(
                f"{root}/preflight", headers=headers, json={"selections": selections}
            )
            assert plan.status_code == 200, plan.text
            created = client.post(
                root,
                headers=headers,
                json={
                    "plan_id": plan.json()["plan_id"],
                    "idempotency_key": key,
                    "selections": selections,
                },
            )
            assert created.status_code == 200, created.text
            return created.json()["batch"]["batch_id"]

        def latest(selections, *, active):
            response = client.get(f"{root}/latest", headers=headers)
            assert response.status_code == 200, response.text
            body = response.json()
            assert [item["slug"] for item in body["selection"]] == [
                selection["slug"] for selection in selections
            ]
            assert body["selection_active"] is active
            return {item["slug"]: item for item in body["items"]}

        def wait_for_completion(batch_id):
            for _attempt in range(200):
                body = client.get(f"{root}/{batch_id}", headers=headers).json()
                if body["state"] == "completed":
                    return
                time.sleep(0.01)
            pytest.fail(f"Batch did not complete: {body['state']}")

        wait_for_completion(start_batch(full, "resume-full-selection"))
        original = latest(full, active=False)[project]["item_id"]
        with ThreadPoolExecutor(max_workers=1) as pool:
            pending = pool.submit(
                client.post,
                "/api/admin/onboarding/repositories/analyze",
                headers=headers,
                json={"slug": project, "ref": "rerun", "include": [], "exclude": []},
            )
            try:
                assert started.wait(10)
                assert latest(full, active=True)[project]["item_id"] == original
            finally:
                released.set()
            result = pending.result()
        assert result.status_code == 200, result.text
        newer = latest(full, active=False)[project]
        assert newer["item_id"] != original
        assert newer["result"]["rerun"] is True

        wait_for_completion(start_batch(changed, "resume-changed-selection"))
        latest(changed, active=False)
        wait_for_completion(start_batch(full[-1:], "resume-single-selection"))
        latest(full[-1:], active=False)


@pytest.mark.parametrize(
    "reason", ["PROVIDER_OUTPUT_SCHEMA_INVALID", "PROVIDER_OUTPUT_LIMIT_REACHED"]
)
def test_batch_snapshot_and_events_expose_only_allowlisted_failure_reason(
    tmp_path: Path, reason: str
) -> None:
    def fail_analysis(_item, _cancelled):
        raise BatchExecutionError(
            "PROVIDER_ERROR",
            reason=reason,
        )

    app, _database = _application(tmp_path, runner=fail_analysis)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        preflight = client.post(
            "/api/admin/onboarding/analysis-batches/preflight",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json={"selections": [_selection()]},
        )
        created = client.post(
            "/api/admin/onboarding/analysis-batches",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json={
                "plan_id": preflight.json()["plan_id"],
                "idempotency_key": "analysis-batch-safe-error",
                "selections": [_selection()],
            },
        )
        batch_id = created.json()["batch"]["batch_id"]
        for _attempt in range(100):
            snapshot = client.get(
                f"/api/admin/onboarding/analysis-batches/{batch_id}",
                headers={"Origin": ORIGIN},
            )
            if snapshot.json()["state"] == "failed":
                break
            time.sleep(0.01)
        with client.stream(
            "GET",
            f"/api/admin/onboarding/analysis-batches/{batch_id}/events",
            headers={"Origin": ORIGIN},
        ) as events:
            event_body = events.read().decode()

    assert snapshot.status_code == 200
    assert snapshot.json()["items"][0]["error_code"] == "PROVIDER_ERROR"
    assert snapshot.json()["items"][0]["error_reason"] == reason
    assert reason in event_body
    assert "provider response body" not in snapshot.text


def test_reanalysis_endpoint_creates_idempotent_successor_and_preserves_source(
    tmp_path: Path,
) -> None:
    def fail_analysis(_item, _cancelled):
        raise BatchExecutionError("PROVIDER_ERROR")

    app, database = _application(
        tmp_path,
        runner=fail_analysis,
        analysis_generation_attempts=1,
    )
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        preflight = client.post(
            "/api/admin/onboarding/analysis-batches/preflight",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json={"selections": [_selection()]},
        )
        created = client.post(
            "/api/admin/onboarding/analysis-batches",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json={
                "plan_id": preflight.json()["plan_id"],
                "idempotency_key": "analysis-source-failure-key",
                "selections": [_selection()],
            },
        )
        source_batch_id = created.json()["batch"]["batch_id"]
        for _attempt in range(100):
            source = client.get(
                f"/api/admin/onboarding/analysis-batches/{source_batch_id}",
                headers={"Origin": ORIGIN},
            )
            if source.json()["state"] == "failed":
                break
            time.sleep(0.01)
        source_item_id = source.json()["items"][0]["item_id"]
        with database.connection() as connection:
            connection.execute(
                "UPDATE analysis_batch_items SET generation_attempt_count = 1 WHERE item_id = ?",
                (source_item_id,),
            )

        exhausted = client.get(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}",
            headers={"Origin": ORIGIN},
        )
        forbidden = client.post(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}/reanalyze",
            headers={"Origin": ORIGIN},
            json={
                "item_ids": [source_item_id],
                "idempotency_key": "successor-analysis-key",
            },
        )
        payload = {
            "item_ids": [source_item_id],
            "idempotency_key": "successor-analysis-key",
            "model_selection": "frozen",
            "confirm_model_change": False,
        }
        successor = client.post(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}/reanalyze",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json=payload,
        )
        repeated = client.post(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}/reanalyze",
            headers={"Origin": ORIGIN, "X-CSRF-Token": csrf},
            json=payload,
        )

    assert exhausted.status_code == 200
    exhausted_item = exhausted.json()["items"][0]
    assert exhausted_item["retryable"] is False
    assert exhausted_item["reanalyzable"] is True
    assert exhausted_item["retry_blocker"] == "ATTEMPTS_EXHAUSTED"
    assert forbidden.status_code == 403
    assert successor.status_code == 200, successor.text
    assert repeated.status_code == 200, repeated.text
    successor_body = successor.json()
    assert successor_body["created"] is True
    assert repeated.json()["created"] is False
    assert repeated.json()["batch"]["batch_id"] == successor_body["batch"]["batch_id"]
    assert successor_body["batch"]["source_batch_id"] == source_batch_id
    assert successor_body["batch"]["analysis_round"] == 2
    assert successor_body["batch"]["items"][0]["source_item_id"] == source_item_id
    assert successor_body["batch"]["items"][0]["commit_sha"] == SHA
    assert exhausted.json()["items"][0]["error_code"] == "PROVIDER_ERROR"


def test_partial_batch_recovers_only_failed_item_and_preserves_successes(
    tmp_path: Path,
) -> None:
    calls: dict[str, int] = {}

    def mixed_analysis(item, _cancelled):
        slug = item.input.slug
        calls[slug] = calls.get(slug, 0) + 1
        if slug == "octocat/fails-once" and calls[slug] == 1:
            raise BatchExecutionError("PROVIDER_ERROR")
        evidence_id = f"fact-{slug.rsplit('/', 1)[-1]}"
        return {
            "repository": {
                "slug": slug,
                "commit_sha": item.input.commit_sha,
                "default_branch": "main",
                "html_url": f"https://github.com/{slug}",
            },
            "facts": [
                {
                    "evidence_class": "REPOSITORY_FACT",
                    "evidence_id": evidence_id,
                    "path": "src/main.py",
                    "start_line": 1,
                    "end_line": 2,
                    "url": f"https://github.com/{slug}/blob/{item.input.commit_sha}/src/main.py#L1-L2",
                }
            ],
            "inferences": [
                {
                    "evidence_class": "MODEL_INFERENCE",
                    "title": {"zh-TW": f"重點 {slug}", "en": f"Highlight {slug}"},
                    "statement": {"zh-TW": f"推論 {slug}", "en": f"Inference {slug}"},
                    "supporting_evidence_ids": [evidence_id],
                }
            ],
            "skipped_summary": {"count": 0, "reasons": []},
        }

    app, database = _application(
        tmp_path,
        runner=mixed_analysis,
        analysis_generation_attempts=1,
    )
    selections = [
        _selection("octocat/one"),
        _selection("octocat/fails-once"),
        _selection("octocat/two"),
    ]
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
        preflight = client.post(
            "/api/admin/onboarding/analysis-batches/preflight",
            headers=headers,
            json={"selections": selections},
        )
        created = client.post(
            "/api/admin/onboarding/analysis-batches",
            headers=headers,
            json={
                "plan_id": preflight.json()["plan_id"],
                "idempotency_key": "partial-source-batch-key",
                "selections": selections,
            },
        )
        source_batch_id = created.json()["batch"]["batch_id"]
        for _attempt in range(200):
            source_response = client.get(
                f"/api/admin/onboarding/analysis-batches/{source_batch_id}",
                headers={"Origin": ORIGIN},
            )
            if source_response.json()["state"] == "completed_with_errors":
                break
            time.sleep(0.01)

        source = source_response.json()
        failed = next(item for item in source["items"] if item["state"] == "failed")
        succeeded = [item for item in source["items"] if item["state"] == "complete"]
        # The lightweight fake runner bypasses the production runner's atomic
        # generation reservation, so mirror its one consumed dispatch here.
        with database.connection() as connection:
            connection.execute(
                "UPDATE analysis_batch_items SET generation_attempt_count = 1 WHERE item_id = ?",
                (failed["item_id"],),
            )
        exhausted_response = client.get(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}",
            headers={"Origin": ORIGIN},
        )
        failed = next(
            item
            for item in exhausted_response.json()["items"]
            if item["item_id"] == failed["item_id"]
        )
        successor_payload = {
            "item_ids": [failed["item_id"]],
            "idempotency_key": "partial-successor-key",
            "model_selection": "frozen",
            "confirm_model_change": False,
        }
        successor_response = client.post(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}/reanalyze",
            headers=headers,
            json=successor_payload,
        )
        repeated_response = client.post(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}/reanalyze",
            headers=headers,
            json=successor_payload,
        )
        conflicting_response = client.post(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}/reanalyze",
            headers=headers,
            json={**successor_payload, "idempotency_key": "partial-successor-other-key"},
        )
        successor_batch_id = successor_response.json()["batch"]["batch_id"]
        for _attempt in range(200):
            successor_snapshot_response = client.get(
                f"/api/admin/onboarding/analysis-batches/{successor_batch_id}",
                headers={"Origin": ORIGIN},
            )
            if successor_snapshot_response.json()["state"] == "completed":
                break
            time.sleep(0.01)
        source_after = client.get(
            f"/api/admin/onboarding/analysis-batches/{source_batch_id}",
            headers={"Origin": ORIGIN},
        ).json()
        latest = client.get("/api/admin/onboarding/analysis-batches/latest", headers=headers).json()
        assert [item["slug"] for item in latest["selection"]] == [
            selection["slug"] for selection in selections
        ]
        assert latest["selection_active"] is False

    assert len(succeeded) == 2
    assert {item["result"]["inferences"][0]["title"]["en"] for item in succeeded} == {
        "Highlight octocat/one",
        "Highlight octocat/two",
    }
    assert failed["retryable"] is False
    assert failed["reanalyzable"] is True
    assert successor_response.status_code == 200, successor_response.text
    assert successor_response.json()["created"] is True
    assert repeated_response.status_code == 200, repeated_response.text
    assert repeated_response.json()["created"] is False
    assert repeated_response.json()["batch"]["batch_id"] == successor_batch_id
    assert conflicting_response.status_code == 200, conflicting_response.text
    assert conflicting_response.json()["created"] is False
    assert conflicting_response.json()["batch"]["batch_id"] == successor_batch_id
    successor_snapshot = successor_snapshot_response.json()
    assert successor_snapshot["state"] == "completed"
    assert len(successor_snapshot["items"]) == 1
    assert successor_snapshot["items"][0]["slug"] == "octocat/fails-once"
    assert successor_snapshot["items"][0]["source_item_id"] == failed["item_id"]
    assert successor_snapshot["items"][0]["result"]["inferences"][0]["title"]["en"] == (
        "Highlight octocat/fails-once"
    )
    assert [item["result"] for item in source_after["items"] if item["state"] == "complete"] == [
        item["result"] for item in succeeded
    ]
    source_failed_after = next(
        item for item in source_after["items"] if item["item_id"] == failed["item_id"]
    )
    assert source_failed_after["state"] == "failed"
    assert source_failed_after["retryable"] is False
    assert source_failed_after["reanalyzable"] is False
    assert source_failed_after["retry_blocker"] == "SUCCESSOR_EXISTS"
    assert calls == {
        "octocat/one": 1,
        "octocat/fails-once": 2,
        "octocat/two": 1,
    }


def test_scoped_retry_only_requeues_its_item_and_can_be_replayed(tmp_path: Path) -> None:
    released = Event()

    def runner(item, _cancelled):
        assert released.wait(5)
        return {"repository": {"slug": item.input.slug}}

    app, database = _application(tmp_path, runner=runner)
    store = BatchRuntimeStore(database)
    batch, _ = store.create_batch(
        BatchCreateRequest(
            plan_id="scoped-retry",
            selection_hash="a" * 64,
            idempotency_key="scoped-retry",
            items=tuple(
                BatchItemInput(slug=slug, ref=None, include=(), exclude=(), commit_sha=SHA)
                for slug in ("octocat/one", "octocat/two")
            ),
        )
    )
    for _ in batch.items:
        claimed = store.claim_next_item(batch.batch_id)
        assert claimed is not None
        store.fail_item(claimed, code="PROVIDER_ERROR")
    root = "/api/admin/onboarding/analysis-batches"
    retry = f"{root}/{batch.batch_id}/retry"
    item_id = batch.items[0].item_id
    body = {"item_id": item_id}

    with TestClient(app, base_url=ORIGIN) as client:
        try:
            assert client.post(retry, headers={"Origin": ORIGIN}, json=body).status_code == 401
            headers = {"Origin": ORIGIN, "X-CSRF-Token": _login(client)}
            assert client.post(retry, headers={"Origin": ORIGIN}, json=body).status_code == 403
            assert (
                client.post(
                    retry, headers={**headers, "Origin": "https://other.example"}, json=body
                ).status_code
                == 403
            )
            assert client.post(retry, headers=headers, json={**body, "extra": 1}).status_code == 400
            assert (
                client.post(retry, headers=headers, json={"item_id": "missing"}).status_code == 409
            )
            for _ in range(2):
                response = client.post(retry, headers=headers, json=body)
                assert response.status_code == 200
                assert response.json()["items"][1]["state"] == "failed"
            latest = client.get(f"{root}/latest", headers=headers).json()
            assert [item["slug"] for item in latest["selection"]] == [
                item.slug for item in batch.items
            ]
            assert latest["selection_active"] is True
            assert (
                sum(
                    event.event_type == "batch_retry"
                    for event in store.events_after(batch.batch_id, after_event_id=None)
                )
                == 1
            )
            assert app.openapi()["paths"][f"{root}/{{batch_id}}/retry"]["post"]["requestBody"][
                "content"
            ]["application/json"]["schema"]["anyOf"][0]["$ref"].endswith(
                "AnalysisBatchRetryRequest"
            )
        finally:
            released.set()


def test_clear_old_batches_is_owner_only_and_latest_remains_readable(tmp_path: Path) -> None:
    app, database = _application(tmp_path)
    store = BatchRuntimeStore(database)
    snapshots = []
    for key in ("previous", "current"):
        snapshot, _ = store.create_batch(
            BatchCreateRequest(
                plan_id=key,
                selection_hash="a" * 64,
                idempotency_key=key,
                items=(
                    BatchItemInput(
                        slug="octocat/repo", ref=None, include=(), exclude=(), commit_sha=SHA
                    ),
                ),
            )
        )
        claimed = store.claim_next_item(snapshot.batch_id)
        assert claimed is not None
        if key == "previous":
            store.fail_item(claimed, code="PROVIDER_ERROR")
        else:
            store.complete_item(claimed, result={"repository": {"slug": "octocat/repo"}})
        snapshots.append(snapshot)
    previous, current = snapshots
    root = "/api/admin/onboarding/analysis-batches"
    path = f"{root}/clear-old"
    with TestClient(app, base_url=ORIGIN) as client:
        assert client.post(path, headers={"Origin": ORIGIN}).status_code == 401
        assert client.get(f"{root}/latest", headers={"Origin": ORIGIN}).status_code == 401
        headers = {"Origin": ORIGIN, "X-CSRF-Token": _login(client)}
        assert client.post(path, headers={"Origin": ORIGIN}).status_code == 403
        assert (
            client.post(path, headers={**headers, "Origin": "https://other.example"}).status_code
            == 403
        )
        assert (
            client.get(f"{root}/latest", headers={"Origin": "https://other.example"}).status_code
            == 403
        )
        assert client.post(path, headers=headers).json() == {"dismissed": 1}
        assert client.post(path, headers=headers).json() == {"dismissed": 0}
        assert client.get(f"{root}/active", headers=headers).status_code == 404
        latest = client.get(f"{root}/latest", headers=headers)
        assert latest.headers["Cache-Control"] == "no-store"
        assert [item["item_id"] for item in latest.json()["items"]] == [current.items[0].item_id]
        assert latest.json()["selection"] == [
            {"slug": "octocat/repo", "ref": None, "include": [], "exclude": []}
        ]
        assert latest.json()["selection_active"] is False
        assert latest.json()["items"][0]["result"]["repository"]["slug"] == "octocat/repo"
        history = client.get(f"{root}/{previous.batch_id}", headers=headers).json()["items"][0]
        assert history["superseded_at"] is not None
        assert history["error_code"] == "PROVIDER_ERROR"
        assert "post" in app.openapi()["paths"][path]
