"""Admin locale boundaries use prepared content first, then the saved owner configuration."""

from __future__ import annotations

import hashlib
import json
from contextlib import contextmanager
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace
from typing import Any, cast

import pytest
import yaml
from fastapi.testclient import TestClient

from reponpc.admin.faq import ReviewedFaq
from reponpc.admin.local_portfolio import LocalPortfolioStore
from reponpc.admin.scene import AdminSceneService
from reponpc.api.admin import (
    ContributionSuggestRequest,
    OnboardingDraftRequest,
    create_admin_router,
)
from reponpc.config.models import LocalesConfig
from reponpc.i18n.catalog import translate
from reponpc.i18n.languages import language_tags
from reponpc.i18n.plan import ANALYSIS_LOCALES, LocaleNotEnabledError
from tests.integration.test_admin_onboarding import ORIGIN, _application, _login
from tests.integration.test_admin_profile_translate import translation_app as translation_app
from tests.unit.test_guided_onboarding import _service
from tests.unit.test_onboarding_languages import SITE_SETS, LanguageChat, draft_payload


class RecordingFaq:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str]] = []
        self.fail = False

    def view(self, locale):
        return self._result("view", locale)

    def public_payload(self, locale):
        return self._result("export", locale)

    def initialize_queue(self, locale):
        return self._result("queue", locale)

    def _result(self, operation, locale):
        if self.fail:
            raise LocaleNotEnabledError("disabled by service")
        self.calls.append((operation, locale))
        return {"locale": locale, "entries": []}


class PreparedScene:
    def __init__(self, locales: tuple[str, ...] = ANALYSIS_LOCALES, schema_version: int = 1):
        self.locales = locales
        self.schema_version = schema_version

    @contextmanager
    def published_profile(self):
        yield SimpleNamespace(
            document=SimpleNamespace(
                locales=dict.fromkeys(self.locales), schema_version=self.schema_version
            )
        )


def _locale_application(tmp_path: Path, site, monkeypatch: pytest.MonkeyPatch):
    application, _ = _application(tmp_path / "auth")
    # Keep create_app's real validation/error handlers; supply only the admin dependencies.
    auth = application.state.admin_session_service
    operations = application.state.admin_operations
    service, _, _, _ = _service(tmp_path / "onboarding")
    body = OnboardingDraftRequest.model_validate(draft_payload(site))
    draft = service.create_draft(
        profile=body.profile,
        repositories=body.repositories,
        locales=body.locales,
        base_config=None,
        confirmed_assertions=True,
    )
    store = LocalPortfolioStore(tmp_path / "portfolio")
    store.save(content=draft["content"], sprite_base64=None, expected_revision=None)
    operations = replace(operations, local_portfolio=store)
    application.state.admin_operations = operations
    faq = RecordingFaq()
    scene = PreparedScene()
    prepared = SimpleNamespace(active_bundle_id=None)

    @contextmanager
    def snapshot():
        yield (
            SimpleNamespace(
                locales=LocalesConfig(
                    default=scene.locales[0] if scene.schema_version == 1 else scene.locales[-1],
                    supported=scene.locales,
                )
            ),
            prepared.active_bundle_id,
            tmp_path,
        )

    application.state.bundle_manager = SimpleNamespace(
        status=lambda: prepared, acquire_snapshot=snapshot
    )
    calls: list[str] = []

    class Sharing:
        def __init__(self, **kwargs: Any):
            pass

        def readme(self, *, web_dist, locale):
            calls.append(locale)
            return "README " + locale

        def preview_readme(self, *, web_dist, locale):
            calls.append("preview:" + locale)
            return {"locale": locale, "markdown": "PREVIEW " + locale}

    def snippet(**kwargs: Any) -> str:
        return f"[![RepoNPC]({ORIGIN}/api/public/card.svg?locale={kwargs['locale']})]({ORIGIN}/)"

    monkeypatch.setattr("reponpc.api.admin.PagesSharingService", Sharing)
    monkeypatch.setattr("reponpc.api.admin._mounted_web_directory", lambda request: tmp_path)
    # Card rendering belongs to W1; isolate this worker's locale validation and dispatch.
    monkeypatch.setattr("reponpc.admin.operations.render_readme_snippet", snippet)
    application.router.routes = []
    application.include_router(
        create_admin_router(
            service_supplier=lambda: auth,
            origins_supplier=lambda: (ORIGIN,),
            operations_supplier=lambda: operations,
            faq_supplier=lambda: cast(ReviewedFaq, faq),
            scene_supplier=lambda: cast(AdminSceneService, scene),
            gateway_supplier=lambda: cast(Any, object()),
        )
    )
    return application, faq, calls, scene, prepared


def _requests(client, csrf, locale: str | None):
    headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
    params = {} if locale is None else {"locale": locale}
    return [
        client.get("/api/admin/portfolio/faq", params=params, headers=headers),
        client.get("/api/admin/portfolio/faq/export", params=params, headers=headers),
        client.post("/api/admin/portfolio/faq/check", json=params, headers=headers),
        client.get("/api/admin/sharing/readme", params=params, headers=headers),
        client.get(
            "/api/admin/readme-snippet",
            params={**params, "theme": "light", "extension": "svg", "revision": 1},
            headers=headers,
        ),
    ]


@pytest.mark.parametrize("site", SITE_SETS, ids=lambda site: ",".join(site))
def test_admin_locales_follow_saved_set_and_default(tmp_path: Path, site, monkeypatch) -> None:
    app, faq, calls, _, _ = _locale_application(tmp_path, site, monkeypatch)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        for locale in (None, *site):
            resolved = site[-1] if locale is None else locale
            responses = _requests(client, csrf, locale)
            assert [response.status_code for response in responses] == [200] * 5
            assert all(response.headers["cache-control"] == "no-store" for response in responses)
            assert [response.json()["locale"] for response in responses[:3]] == [resolved] * 3
            assert f"faq-{resolved}.json" in responses[1].headers["content-disposition"]
            assert responses[3].text == "README " + resolved
            assert "locale=" + resolved in responses[4].json()["asset_url"]
            assert faq.calls[-3:] == [
                (operation, resolved) for operation in ("view", "export", "queue")
            ]
            assert calls[-1] == resolved
        prior = list(faq.calls), list(calls)
        for locale in ("es", "unknown", *(tag for tag in language_tags() if tag not in site)):
            responses = _requests(client, csrf, locale)
            assert [response.status_code for response in responses] == [400] * 5
            assert all(
                response.json()["error"]["code"] == "VALIDATION_ERROR" for response in responses
            )
            assert [response.json()["error"]["details"] for response in responses] == [
                {
                    "fields": [
                        {
                            "path": ("body.locale" if index == 2 else "query.locale"),
                            "code": "invalid",
                        }
                    ]
                }
                for index in range(5)
            ]
        assert (faq.calls, calls) == prior


@pytest.mark.parametrize("site", SITE_SETS)
def test_explicit_admin_locale_uses_prepared_set_even_when_saved_set_differs(
    tmp_path: Path, site, monkeypatch
) -> None:
    saved = (next(tag for tag in language_tags() if tag != site[0]),)
    app, faq, calls, scene, prepared = _locale_application(tmp_path, saved, monkeypatch)
    scene.locales = site
    scene.schema_version = 2
    prepared.active_bundle_id = "prepared-bundle"
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        for locale in site:
            responses = _requests(client, csrf, locale)
            assert [response.status_code for response in responses] == [200] * 5
            assert [response.json()["locale"] for response in responses[:3]] == [locale] * 3
            assert calls[-1] == locale
        prior = list(faq.calls), list(calls)
        for locale in ("es", "unknown", *(tag for tag in language_tags() if tag not in site)):
            assert [response.status_code for response in _requests(client, csrf, locale)] == [
                400
            ] * 5
        assert (faq.calls, calls) == prior


def test_legacy_prepared_default_and_service_locale_error_mapping(
    tmp_path: Path, monkeypatch
) -> None:
    app, faq, calls, _, prepared = _locale_application(
        tmp_path, tuple(reversed(ANALYSIS_LOCALES)), monkeypatch
    )
    prepared.active_bundle_id = "legacy-bundle"
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        responses = _requests(client, csrf, None)
        assert [response.status_code for response in responses] == [200] * 5
        assert [response.json()["locale"] for response in responses[:3]] == [
            ANALYSIS_LOCALES[0]
        ] * 3
        assert calls[-1] == ANALYSIS_LOCALES[0]
        faq.fail = True
        for response in _requests(client, csrf, ANALYSIS_LOCALES[0])[:3]:
            assert response.status_code == 400
            assert response.json()["error"]["code"] == "VALIDATION_ERROR"
            assert response.json()["error"]["details"]["fields"][0]["path"].endswith(".locale")
            assert response.json()["error"]["details"]["fields"][0]["code"] == "invalid"


@pytest.mark.parametrize("site", SITE_SETS)
def test_new_suggest_and_draft_fields_reach_real_onboarding_services(
    translation_app, tmp_path, site
) -> None:
    app, _, onboarding, _ = translation_app
    chat = LanguageChat()
    service, _, _, _ = _service(tmp_path / "suggest", chat=chat)
    app.state.admin_operations = replace(app.state.admin_operations, onboarding=service)
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
        suggestion = client.post(
            "/api/admin/onboarding/contributions/suggest",
            headers=headers,
            json={"slug": "octocat/demo", "owner_statement": "Owner tools", "locales": site},
        )
        assert suggestion.status_code == 200
        assert tuple(suggestion.json()["proposal"]["role"]) == site
        draft = client.post(
            "/api/admin/onboarding/draft", headers=headers, json=draft_payload(site)
        )
        assert draft.status_code == 200
        parsed = draft.json()["validation"]["parsed"]
        assert parsed["locales"] == {"default": site[-1], "supported": list(site)}
        assert tuple(parsed["profile"]["headline"]) == site
        assert tuple(parsed["card"]["call_to_action"]) == site
    assert chat.calls == 1
    assert onboarding._active_sessions == set()


def test_contribution_language_limit_matches_the_registry() -> None:
    locales = ContributionSuggestRequest.model_json_schema()["properties"]["locales"]
    assert locales["minItems"] == 1
    assert locales["maxItems"] == len(language_tags())


def test_retired_spanish_onboarding_suggest_and_draft_are_rejected_without_model_call(
    translation_app, tmp_path
) -> None:
    app, _, onboarding, _ = translation_app
    chat = LanguageChat()
    service, _, _, _ = _service(tmp_path / "suggest-retired", chat=chat)
    app.state.admin_operations = replace(app.state.admin_operations, onboarding=service)
    retired_draft = draft_payload(("en",))
    retired_draft["locales"] = {"default": "es", "supported": ["es"]}
    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
        for payload in (
            {"slug": "octocat/demo", "owner_statement": "Owner tools", "locales": ["es"]},
            {"slug": "octocat/demo", "owner_statement": "Owner tools", "locales": ["en", "es"]},
        ):
            response = client.post(
                "/api/admin/onboarding/contributions/suggest", headers=headers, json=payload
            )
            assert response.status_code == 400
            assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        response = client.post("/api/admin/onboarding/draft", headers=headers, json=retired_draft)
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert chat.calls == 0
    assert onboarding._active_sessions == set()


def _legacy_es_yaml(supported: tuple[str, ...], default: str) -> str:
    fixture = Path(__file__).parents[1] / "fixtures" / "phase2" / "reponpc.yml"
    values = yaml.safe_load(fixture.read_text(encoding="utf-8"))
    values["locales"] = {"default": default, "supported": list(supported)}

    def localize(source: dict[str, object], fallback: object) -> dict[str, object]:
        return {
            tag: source[tag] if tag in source else (fallback if tag == "es" else source["zh-TW"])
            for tag in supported
        }

    profile = values["profile"]
    profile["headline"] = localize(profile["headline"], "Desarrollador de prueba")
    profile["bio"] = localize(profile["bio"], "Biografía de prueba")
    profile["greeting"] = localize(profile["greeting"], "Hola visitante")
    profile["suggested_questions"] = localize(
        profile["suggested_questions"], ["¿Qué hace este proyecto?"]
    )
    for link in profile.get("links", []):
        link["label"] = localize(link["label"], "Enlace")
    values["card"]["call_to_action"] = localize(
        values["card"]["call_to_action"], "Hablar con el NPC"
    )
    for repo in values["repositories"]:
        repo["role"] = localize(repo["role"], "Autor principal")
        repo["summary"] = localize(repo["summary"], "Resumen del proyecto")
        for claim in repo.get("claims", []):
            claim["statement"] = localize(claim["statement"], "Afirmación del proyecto")
    return yaml.safe_dump(values, allow_unicode=True, sort_keys=False)


def _write_legacy_es_draft_file(portfolio_root: Path, content: str) -> tuple[Path, str]:
    revision = hashlib.sha256(content.encode("utf-8")).hexdigest()
    draft_path = portfolio_root / "local-portfolio" / "draft.json"
    draft_path.parent.mkdir(parents=True, exist_ok=True)
    draft_path.write_text(
        json.dumps(
            {"content": content, "sprite_base64": None, "revision": revision},
            ensure_ascii=False,
            sort_keys=True,
        ),
        encoding="utf-8",
    )
    return draft_path, revision


def _six_locale_requests(client, csrf: str, locale: str | None):
    headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}
    params = {} if locale is None else {"locale": locale}
    return [
        client.get("/api/admin/portfolio/faq", params=params, headers=headers),
        client.get("/api/admin/portfolio/faq/export", params=params, headers=headers),
        client.post("/api/admin/portfolio/faq/check", json=params, headers=headers),
        client.get("/api/admin/sharing/readme", params=params, headers=headers),
        client.get(
            "/api/admin/readme-snippet",
            params={**params, "theme": "light", "extension": "svg", "revision": 1},
            headers=headers,
        ),
        client.get("/api/admin/sharing/readme-preview", params=params, headers=headers),
    ]


@pytest.mark.parametrize(
    ("supported", "default"),
    [(("es",), "es"), (("en", "es"), "en"), (("en", "es"), "es")],
    ids=["es-only", "en+es-default-en", "en+es-default-es"],
)
def test_legacy_es_server_draft_get_validate_put_and_six_no_bundle_endpoints(
    tmp_path: Path, supported: tuple[str, ...], default: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    app, faq, calls, _, _prepared = _locale_application(tmp_path, ("zh-TW", "en"), monkeypatch)
    legacy_yaml = _legacy_es_yaml(supported, default)
    portfolio_root = tmp_path / "portfolio"
    draft_path, legacy_revision = _write_legacy_es_draft_file(portfolio_root, legacy_yaml)
    before = draft_path.read_bytes()
    replacement_yaml = (
        Path(__file__).parents[1] / "fixtures" / "phase2" / "reponpc.yml"
    ).read_text(encoding="utf-8")

    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}

        # GET returns the exact original content and revision without mutating disk.
        loaded = client.get("/api/admin/portfolio", headers=headers)
        assert loaded.status_code == 200
        assert loaded.json() == {
            "content": legacy_yaml,
            "sprite_base64": None,
            "revision": legacy_revision,
        }
        assert draft_path.read_bytes() == before

        # Validate & preview continue to reject `es` so the frontend language-repair banner fires.
        validated = client.post(
            "/api/admin/config/validate", headers=headers, json={"content": legacy_yaml}
        )
        assert validated.status_code == 422
        assert validated.json()["error"]["code"] == "CONFIG_INVALID"
        assert any(
            "locales" in field["path"] for field in validated.json()["error"]["details"]["fields"]
        )

        previewed = client.post(
            "/api/admin/portfolio/preview",
            headers=headers,
            json={"content": legacy_yaml, "sprite_base64": None, "expected_revision": None},
        )
        assert previewed.status_code == 422
        assert previewed.json()["error"]["code"] == "CONFIG_INVALID"

        # Without an active bundle, all six locale-dependent endpoints return 422 (never 500)
        # for omitted/supported locales, and 400 VALIDATION_ERROR for retired `es`.
        for locale in (None, "zh-TW", "en"):
            responses = _six_locale_requests(client, csrf, locale)
            assert [response.status_code for response in responses] == [422] * 6
            assert all(
                response.json()["error"]["code"] == "CONFIG_INVALID" for response in responses
            )
        es_responses = _six_locale_requests(client, csrf, "es")
        assert [response.status_code for response in es_responses] == [400] * 6
        assert all(
            response.json()["error"]["code"] == "VALIDATION_ERROR" for response in es_responses
        )
        assert faq.calls == []
        assert calls == []
        assert draft_path.read_bytes() == before

        # PUT strictly rejects new `es` even with matching revision, and rejects wrong revisions.
        new_es_put = client.put(
            "/api/admin/portfolio",
            headers=headers,
            json={
                "content": legacy_yaml,
                "sprite_base64": None,
                "expected_revision": legacy_revision,
            },
        )
        assert new_es_put.status_code == 422
        assert new_es_put.json()["error"]["code"] == "CONFIG_INVALID"
        assert draft_path.read_bytes() == before

        stale_put = client.put(
            "/api/admin/portfolio",
            headers=headers,
            json={
                "content": replacement_yaml,
                "sprite_base64": None,
                "expected_revision": "0" * 64,
            },
        )
        assert stale_put.status_code == 409
        assert stale_put.json()["error"]["code"] == "PORTFOLIO_CONFLICT"
        assert draft_path.read_bytes() == before

        # PUT with valid supported languages and exact legacy revision succeeds.
        saved = client.put(
            "/api/admin/portfolio",
            headers=headers,
            json={
                "content": replacement_yaml,
                "sprite_base64": None,
                "expected_revision": legacy_revision,
            },
        )
        assert saved.status_code == 200
        assert saved.json()["revision"] != legacy_revision
        assert saved.json()["content"] == replacement_yaml
        assert client.get("/api/admin/portfolio", headers=headers).json() == saved.json()


def test_corrupt_draft_without_bundle_returns_422_on_six_admin_endpoints_and_blocks_put(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app, faq, calls, _, _prepared = _locale_application(tmp_path, ("zh-TW", "en"), monkeypatch)
    draft_path = tmp_path / "portfolio" / "local-portfolio" / "draft.json"
    draft_path.write_text("{broken-json", encoding="utf-8")
    replacement_yaml = (
        Path(__file__).parents[1] / "fixtures" / "phase2" / "reponpc.yml"
    ).read_text(encoding="utf-8")

    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}

        assert client.get("/api/admin/portfolio", headers=headers).status_code == 422
        put_response = client.put(
            "/api/admin/portfolio",
            headers=headers,
            json={"content": replacement_yaml, "sprite_base64": None, "expected_revision": None},
        )
        assert put_response.status_code == 422
        assert put_response.json()["error"]["code"] == "PORTFOLIO_CORRUPT"

        responses = _six_locale_requests(client, csrf, None)
        assert [response.status_code for response in responses] == [422] * 6
        assert all(
            response.json()["error"]["code"] == "PORTFOLIO_CORRUPT" for response in responses
        )
        assert faq.calls == []
        assert calls == []


@pytest.mark.parametrize(
    ("supported", "default"),
    [(("es",), "es"), (("en", "es"), "en")],
    ids=["es-only", "en+es"],
)
def test_legacy_es_draft_with_active_bundle_uses_bundle_locales_and_keeps_draft_readable(
    tmp_path: Path, supported: tuple[str, ...], default: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    app, faq, calls, scene, prepared = _locale_application(tmp_path, ("zh-TW", "en"), monkeypatch)
    legacy_yaml = _legacy_es_yaml(supported, default)
    draft_path, legacy_revision = _write_legacy_es_draft_file(tmp_path / "portfolio", legacy_yaml)
    before = draft_path.read_bytes()
    scene.locales = ("zh-TW", "en")
    scene.schema_version = 2
    prepared.active_bundle_id = "active-bundle"

    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}

        loaded = client.get("/api/admin/portfolio", headers=headers)
        assert loaded.status_code == 200
        assert loaded.json()["revision"] == legacy_revision
        assert loaded.json()["content"] == legacy_yaml
        assert draft_path.read_bytes() == before

        for locale in ("zh-TW", "en"):
            responses = _six_locale_requests(client, csrf, locale)
            assert [response.status_code for response in responses] == [200] * 6
        for rejected in ("es", "zh-CN"):
            responses = _six_locale_requests(client, csrf, rejected)
            assert [response.status_code for response in responses] == [400] * 6
        assert len(faq.calls) == 6
        assert len(calls) == 4


def test_zh_cn_request_validation_error_uses_chinese_catalog_on_app_handler(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    app, _, _, _, _ = _locale_application(tmp_path, ("zh-CN", "en"), monkeypatch)
    expected_zh = translate("zh-CN", "validation_error", field="request", reason="invalid")
    expected_en = translate("en", "validation_error", field="request", reason="invalid")

    with TestClient(app, base_url=ORIGIN) as client:
        csrf = _login(client)
        headers = {"Origin": ORIGIN, "X-CSRF-Token": csrf}

        zh_cn_post = client.post(
            "/api/admin/portfolio/faq/check",
            headers=headers,
            json={"locale": "zh-CN", "unexpected": True},
        )
        zh_tw_post = client.post(
            "/api/admin/portfolio/faq/check",
            headers=headers,
            json={"locale": "zh-TW", "unexpected": True},
        )
        en_post = client.post(
            "/api/admin/portfolio/faq/check",
            headers=headers,
            json={"locale": "en", "unexpected": True},
        )
        es_post = client.post(
            "/api/admin/portfolio/faq/check",
            headers=headers,
            json={"locale": "es"},
        )
        zh_cn_get = client.get(
            "/api/admin/readme-snippet",
            headers=headers,
            params={"locale": "zh-CN", "theme": "invalid", "extension": "svg", "revision": 1},
        )

    assert [r.status_code for r in (zh_cn_post, zh_tw_post, en_post, es_post, zh_cn_get)] == [
        400
    ] * 5
    assert zh_cn_post.json()["error"]["code"] == "VALIDATION_ERROR"
    assert zh_cn_post.json()["error"]["message"] == expected_zh
    assert zh_tw_post.json()["error"]["message"] == expected_zh
    assert zh_cn_get.json()["error"]["message"] == expected_zh
    assert en_post.json()["error"]["message"] == expected_en
    assert es_post.json()["error"]["message"] == expected_en
