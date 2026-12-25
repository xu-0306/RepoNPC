"""Confirmed README content, actual Pages card and private download boundaries."""

from __future__ import annotations

import base64
import io
import json
import socket
import zipfile
from pathlib import Path

import pytest
from PIL import Image

from reponpc.bundles.manager import BundleActivationError
from reponpc.indexing.public_profile import LocalizedPublicProfile
from reponpc.providers.http_transport import ProviderHttpResponse
from reponpc.sharing import pages as pages_module
from reponpc.sharing.export import _read_regular_file
from reponpc.sharing.readme import render_profile_readme
from tests.browser.a5_server import build_application
from tests.security.test_a5_pages_api_review import _login
from tests.security.test_a5_sharing_review import _visitor_build
from tests.unit.test_card_pixel import svg_to_image


@pytest.mark.parametrize("growing", [False, True])
def test_export_file_read_uses_file_size_and_rejects_growth(tmp_path, monkeypatch, growing):
    path = tmp_path / "visitor.js"
    content = b"public fixture"
    path.write_bytes(content)
    original_open = Path.open

    class CheckedRead(io.BytesIO):
        def read(self, size=-1):
            assert 0 < size <= len(content) + 1
            return super().read(size)

    def open_file(candidate, *args, **kwargs):
        if candidate == path:
            return CheckedRead(content + (b"grew" if growing else b""))
        return original_open(candidate, *args, **kwargs)

    monkeypatch.setattr(Path, "open", open_file)
    if growing:
        with pytest.raises(pages_module.SiteExportError) as raised:
            _read_regular_file(tmp_path, path.name, 1_000_000_000)
        assert raised.value.code == "SHARING_EXPORT_INVALID"
    else:
        assert _read_regular_file(tmp_path, path.name, 1_000_000_000) == content


@pytest.fixture
def readme_site(tmp_path, monkeypatch):
    origin = "https://fixture.test"
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]
    app = build_application(
        tmp_path / "runtime", _visitor_build(tmp_path), origin, gateway_port=port
    )
    resources: dict[str, tuple[bytes, str, int]] = {}
    fetched = []

    def fetch(url, *, pages_origin, deadline, max_response_bytes):
        assert pages_origin == "https://fixture.github.io"
        assert deadline > 0 and max_response_bytes > 0
        fetched.append(url)
        content, kind, status = resources[url]
        assert len(content) <= max_response_bytes
        return ProviderHttpResponse(status=status, headers={"content-type": kind}, body=content)

    monkeypatch.setattr(pages_module, "fetch_pages_resource", fetch)
    client, headers = _login(app, origin)
    with client:
        yield client, headers, resources, fetched, app


def publish_fixture(client, headers, resources, base_path="project/"):
    pages_url = "https://fixture.github.io/" + base_path
    saved = client.put("/api/admin/sharing/pages", headers=headers, json={"pages_url": pages_url})
    assert saved.status_code == 200
    export = client.get("/api/admin/sharing/export")
    assert export.status_code == 200, export.text
    with zipfile.ZipFile(io.BytesIO(export.content)) as archive:
        documents = {name: archive.read(name) for name in archive.namelist()}
    # The check downloads every uploaded file (ADR-133).
    for name, content in documents.items():
        resources[pages_url + name] = (content, "application/octet-stream", 200)
    resources[pages_url] = (documents["index.html"], "text/html", 200)
    resources[pages_url + "export-manifest.json"] = (
        documents["export-manifest.json"],
        "application/json",
        200,
    )
    for locale in ("zh-TW", "en"):
        path = f"card-light-{locale}.gif"
        resources[pages_url + path] = (documents[path], "image/gif", 200)
    verified = client.post("/api/admin/sharing/verify", headers=headers)
    assert verified.status_code == 200 and verified.json()["verified"] is True
    return pages_url, documents


@pytest.mark.parametrize("locale,base_path", [("zh-TW", ""), ("en", "portfolio/with-path/")])
def test_download_uses_verified_public_snapshot_and_actual_card(readme_site, locale, base_path):
    client, headers, resources, fetched, app = readme_site
    pages_url, documents = publish_fixture(client, headers, resources, base_path)
    state_before = client.get("/api/admin/sharing/state").json()
    draft_before = client.get("/api/admin/portfolio").json()
    changed = client.put(
        "/api/admin/portfolio",
        headers=headers,
        json={
            "content": draft_before["content"].replace(
                "Fixture Developer", "Unapplied Draft Canary"
            ),
            "sprite_base64": draft_before["sprite_base64"],
            "expected_revision": draft_before["revision"],
        },
    )
    assert changed.status_code == 200, changed.text
    draft_before = changed.json()
    manager = app.application.state.scene_supplier().manager
    bundle_before = manager.status().active_bundle_id
    fetched.clear()
    result = client.get(f"/api/admin/sharing/readme?locale={locale}")
    assert result.status_code == 200, result.text
    assert result.headers["content-disposition"] == 'attachment; filename="README.md"'
    assert result.headers["content-type"] == "text/markdown; charset=utf-8"
    assert result.headers["cache-control"] == "no-store"
    assert result.headers["x-content-type-options"] == "nosniff"
    exported = json.loads(documents[f"profile-{locale}.json"])
    owner = exported["profile"]["display_name"]
    label = "與我的 NPC 對話" if locale == "zh-TW" else "Chat with my NPC"
    assert result.text == (
        '<div align="center">\n\n'
        f"[![{owner} · {label}](<{pages_url}card-light-{locale}.gif>)](<{pages_url}>)\n\n"
        "</div>\n"
    )
    assert exported["repositories"][0]["slug"] not in result.text
    assert "./reponpc-card.gif" not in result.text
    assert "/api/admin" not in result.text
    assert "PRIVATE_KEY_CANARY" not in result.text
    assert "Unapplied Draft Canary" not in result.text
    assert fetched == [f"{pages_url}card-light-{locale}.gif"]
    with (
        Image.open(io.BytesIO(documents[f"card-light-{locale}.gif"])) as gif,
        Image.open(io.BytesIO(documents[f"card-light-{locale}.png"])) as png,
    ):
        assert gif.size == png.size == (600, 180)
        assert gif.n_frames == 4 and gif.info["loop"] == 0
        assert gif.convert("RGB").tobytes() == png.convert("RGB").tobytes()
        assert svg_to_image(documents[f"card-light-{locale}.svg"]).tobytes() == png.tobytes()
    assert client.get("/api/admin/sharing/state").json() == state_before
    assert client.get("/api/admin/portfolio").json() == draft_before
    assert manager.status().active_bundle_id == bundle_before


def test_readme_requires_verification_private_session_origin_and_valid_locale(readme_site):
    client, headers, resources, fetched, _app = readme_site
    response = client.get("/api/admin/sharing/readme")
    assert response.status_code == 409
    assert fetched == []

    assert "content-disposition" not in response.headers
    publish_fixture(client, headers, resources)
    fetched.clear()
    assert client.get("/api/admin/sharing/readme?locale=unknown").status_code == 400
    assert client.get("/api/admin/sharing/readme?locale=es").status_code == 400
    assert (
        client.get(
            "/api/admin/sharing/readme", headers={"Origin": "https://attacker.test"}
        ).status_code
        == 403
    )
    client.cookies.clear()
    assert client.get("/api/admin/sharing/readme").status_code == 401
    assert fetched == []


@pytest.mark.parametrize(
    "locale,label", [("zh-TW", "本機預覽・尚未上線"), ("en", "Local preview · not published")]
)
@pytest.mark.parametrize("configured", [False, True])
def test_local_readme_preview_has_no_unverified_destination_or_download(
    readme_site, locale, label, configured
):
    client, headers, _resources, fetched, app = readme_site
    if configured:
        assert (
            client.put(
                "/api/admin/sharing/pages",
                headers=headers,
                json={"pages_url": "https://fixture.github.io/not-verified/"},
            ).status_code
            == 200
        )
    before = client.get("/api/admin/sharing/state").json()
    calls_before = app.chat.calls
    draft = client.get("/api/admin/portfolio").json()
    assert (
        client.put(
            "/api/admin/portfolio",
            headers=headers,
            json={
                "content": draft["content"].replace(
                    "Fixture Developer", "Unapplied Preview Canary"
                ),
                "sprite_base64": draft["sprite_base64"],
                "expected_revision": draft["revision"],
            },
        ).status_code
        == 200
    )
    result = client.get(f"/api/admin/sharing/readme-preview?locale={locale}")
    assert result.status_code == 200, result.text
    assert result.headers["cache-control"] == "no-store"
    assert result.headers["x-content-type-options"] == "nosniff"
    assert "content-disposition" not in result.headers
    preview = result.json()
    assert preview["local_preview"] is True
    assert preview["label"] == label
    assert preview["markdown"].startswith(f"> {label}\n\n")
    assert "Fixture Developer" in preview["markdown"]
    assert "Unapplied Preview Canary" not in result.text
    assert "https://fixture.github.io" not in result.text
    assert "https://local-preview.github.io" not in result.text
    assert "ts.net" not in result.text
    assert "](<./>)" in preview["markdown"]
    files, _manifest = pages_module.build_site_files(
        faq=app.application.state.faq_supplier(),
        scene_service=app.application.state.scene_supplier(),
        web_dist=app.web_dist,
        pages_url="https://local-preview.github.io/",
        pages_origin="https://local-preview.github.io",
        gateway_origin=None,
    )
    document = pages_module._readme_document(files, locale)
    assert preview["markdown"] == f"> {label}\n\n" + render_profile_readme(
        document, pages_url="./", locale=locale
    ).decode("utf-8")
    with Image.open(
        io.BytesIO(base64.b64decode(preview["card_png_base64"], validate=True))
    ) as card:
        assert card.size == (600, 180)
    assert fetched == []
    assert client.get("/api/admin/sharing/state").json() == before
    assert client.get("/api/admin/sharing/readme").status_code == 409
    assert client.get("/api/admin/sharing/readme-preview?locale=unknown").status_code == 400
    assert client.get("/api/admin/sharing/readme-preview?locale=es").status_code == 400
    assert (
        client.get(
            "/api/admin/sharing/readme-preview", headers={"Origin": "https://attacker.test"}
        ).status_code
        == 403
    )
    client.cookies.clear()
    assert client.get("/api/admin/sharing/readme-preview").status_code == 401
    assert app.chat.calls == calls_before


@pytest.mark.parametrize(
    "failure", ["missing_bundle", "unsafe_source", "disabled_locale", "retired_locale"]
)
def test_local_preview_rejects_unavailable_or_unsafe_sources(readme_site, monkeypatch, failure):
    client, _headers, _resources, fetched, app = readme_site
    before = client.get("/api/admin/sharing/state").json()
    if failure == "missing_bundle":

        def unavailable():
            raise BundleActivationError("bundle_unavailable")

        monkeypatch.setattr(
            app.application.state.bundle_manager,
            "acquire",
            unavailable,
        )
    elif failure == "unsafe_source":
        (app.web_dist / "assets/visitor.js").write_text(
            "/* PRIVATE_KEY_CANARY */", encoding="utf-8"
        )
    locale = {"disabled_locale": "zh-CN", "retired_locale": "es"}.get(failure, "en")
    result = client.get(f"/api/admin/sharing/readme-preview?locale={locale}")
    assert (
        result.status_code
        == {
            "missing_bundle": 409,
            "unsafe_source": 422,
            "disabled_locale": 400,
            "retired_locale": 400,
        }[failure]
    )
    assert "content-disposition" not in result.headers
    assert "markdown" not in result.json()
    assert "PRIVATE_KEY_CANARY" not in result.text
    assert fetched == []
    assert client.get("/api/admin/sharing/state").json() == before


def test_local_preview_includes_the_unpublished_banner_in_its_size_bound(readme_site, monkeypatch):
    client, _headers, _resources, fetched, _app = readme_site
    url = "/api/admin/sharing/readme-preview?locale=en"
    first = client.get(url)
    assert first.status_code == 200
    size = len(first.json()["markdown"].encode("utf-8"))
    monkeypatch.setattr(pages_module, "MAX_README_BYTES", size)
    assert client.get(url).status_code == 200
    monkeypatch.setattr(pages_module, "MAX_README_BYTES", size - 1)
    rejected = client.get(url)
    assert rejected.status_code == 413
    assert rejected.json()["error"]["code"] == "SHARING_EXPORT_TOO_LARGE"
    assert "content-disposition" not in rejected.headers
    assert "markdown" not in rejected.json()
    assert fetched == []


@pytest.mark.parametrize("failure", ["missing", "wrong_type", "different_bytes", "unavailable"])
def test_remote_card_failure_never_exports_a_broken_readme(readme_site, monkeypatch, failure):
    client, headers, resources, _fetched, _app = readme_site
    pages_url, _documents = publish_fixture(client, headers, resources)
    before = client.get("/api/admin/sharing/state").json()
    if failure == "unavailable":

        def unavailable(*_args, **_kwargs):
            raise pages_module.SiteExportError("SHARING_VERIFICATION_UNAVAILABLE")

        monkeypatch.setattr(pages_module, "fetch_pages_resource", unavailable)
    else:
        path = pages_url + "card-light-en.gif"
        content, kind, status = resources[path]
        resources[path] = (
            b"wrong" if failure == "different_bytes" else content,
            "text/html" if failure == "wrong_type" else kind,
            404 if failure == "missing" else status,
        )
    result = client.get("/api/admin/sharing/readme?locale=en")
    assert result.status_code == (503 if failure == "unavailable" else 422)
    assert "content-disposition" not in result.headers
    assert "# " not in result.text
    assert client.get("/api/admin/sharing/state").json() == before


@pytest.mark.parametrize("during_fetch", [False, True])
def test_stale_snapshot_receipt_rejects_readme_without_mutating_state(
    readme_site, monkeypatch, during_fetch
):
    client, headers, resources, _fetched, _app = readme_site
    publish_fixture(client, headers, resources)
    before = client.get("/api/admin/sharing/state").json()
    build = pages_module.build_site_files
    count = 0

    def changed(**kwargs):
        nonlocal count
        count += 1
        files, manifest = build(**kwargs)
        if not during_fetch or count > 1:
            manifest = {**manifest, "content_sha256": "0" * 64}
        return files, manifest

    monkeypatch.setattr(pages_module, "build_site_files", changed)
    result = client.get("/api/admin/sharing/readme?locale=en")
    assert result.status_code == 409 and result.json()["error"]["code"] == "SHARING_CONFLICT"
    assert "content-disposition" not in result.headers
    assert client.get("/api/admin/sharing/state").json() == before


def test_public_text_and_links_cannot_inject_markdown_or_html():
    document = LocalizedPublicProfile.model_validate(
        {
            "profile": {
                "display_name": "Nova\n![injected](https://evil.test)",
                "headline": "<script>alert(1)</script>",
                "bio": "# Forged heading\n[Injected](javascript:alert(1))\n```html\n<img src=x>",
                "greeting": "Hello",
                "links": [
                    {
                        "label": "Website] ![forged",
                        "url": "https://public.example/path?q=)\n![x](javascript:x)",
                    }
                ],
            },
            "repositories": [
                {
                    "slug": "another-owner/useful-project",
                    "summary": "Confirmed [summary]",
                    "role": "Confirmed **role**",
                    "tags": [
                        "C++",
                        "C#",
                        "R&D",
                        "one\n\n# heading",
                        "` ![fake](https://evil.test) `",
                        "</details><img src=x>",
                        "\n~~~html\n<script>\n~~~",
                    ],
                    "demo_url": "https://demo.example/run(test)",
                }
            ],
            "suggested_questions": ["What did you build?"],
        }
    )
    result = render_profile_readme(
        document, pages_url="https://owner.github.io/site/", locale="en"
    ).decode()
    assert "<script>" not in result and "<img" not in result
    assert "![injected](" not in result and "[Injected](" not in result and "```html" not in result
    assert result.count("![") == 1 and result.count("](<") == 2
    assert "Nova" in result and r"\!\[injected\]" in result
    assert "javascript:" not in result and "Confirmed" not in result
    assert "https://demo.example/" not in result and "https://github.com/" not in result
    assert "https://public.example/" not in result and "another-owner" not in result
    assert result.count("</div>") == 1 and "<details>" not in result


@pytest.mark.parametrize(
    "gateway,entries,askable",
    [
        (None, [], False),
        (None, [{"question": "Approved?"}], True),
        ("https://x.example", [], True),
    ],
)
def test_askability_needs_live_chat_or_an_approved_answer(gateway, entries, askable):
    files = {"faq-en.json": json.dumps({"entries": entries}).encode()}
    assert pages_module._askable(files, "en", gateway) is askable


@pytest.mark.parametrize(
    "locale,chat,browse",
    [
        ("zh-TW", "與我的 NPC 對話", "看我的作品"),
        ("zh-CN", "与我的 NPC 对话", "看我的作品"),
        ("en", "Chat with my NPC", "See my work"),
    ],
)
def test_readme_offers_the_work_instead_of_a_chat_when_nothing_can_be_asked(locale, chat, browse):
    document = LocalizedPublicProfile.model_validate(
        {
            "profile": {
                "display_name": "Owner",
                "headline": "Headline",
                "bio": "",
                "greeting": "Hi",
                "location": None,
                "avatar_url": None,
                "links": [],
            },
            "repositories": [],
            "suggested_questions": ["What did you build?"],
        }
    )
    url = "https://owner.github.io/"
    asking = render_profile_readme(document, pages_url=url, locale=locale).decode()
    showing = render_profile_readme(document, pages_url=url, locale=locale, askable=False).decode()
    assert chat in asking and browse not in asking
    assert browse in showing and chat not in showing
    for result, label in ((asking, chat), (showing, browse)):
        assert result == (
            '<div align="center">\n\n'
            f"[![Owner · {label}](<{url}card-light-{locale}.gif>)](<{url}>)\n\n"
            "</div>\n"
        )
        assert "GitHub" not in result
        assert "## " not in result and "<details>" not in result


def test_card_omits_large_project_text_and_enforces_utf8_bound(monkeypatch):
    document = LocalizedPublicProfile.model_validate(
        {
            "profile": {
                "display_name": "Large public portfolio",
                "headline": "Confirmed introduction",
                "bio": "<" * 100_000,
                "greeting": "Hello",
                "links": [],
            },
            "repositories": [
                {
                    "slug": "owner/project",
                    "summary": "<" * 100_000,
                    "role": "Confirmed role",
                    "tags": [],
                }
            ],
            "suggested_questions": ["What did you build?"],
        }
    )
    from reponpc.sharing import readme

    url = "https://owner.github.io/"
    card = render_profile_readme(document, pages_url=url, locale="en")
    assert b"&lt;" not in card and len(card) < 500
    monkeypatch.setattr(readme, "MAX_README_BYTES", len(card))
    assert render_profile_readme(document, pages_url=url, locale="en") == card
    monkeypatch.setattr(readme, "MAX_README_BYTES", len(card) - 1)
    with pytest.raises(pages_module.SiteExportError) as failure:
        render_profile_readme(document, pages_url="https://owner.github.io/", locale="en")
    assert failure.value.code == "SHARING_EXPORT_TOO_LARGE"


def test_retired_language_requests_are_rejected_across_public_and_admin_endpoints(readme_site):
    client, headers, _resources, fetched, app = readme_site
    calls_before = app.chat.calls
    responses = [
        client.get("/api/public/profile?locale=es"),
        client.get("/api/public/faq?locale=es"),
        client.get("/api/public/card.svg?locale=es&theme=light"),
        client.post(
            "/api/public/chat/stream",
            json={"message": "What does this project do?", "locale": "es", "history": []},
        ),
        client.get("/api/admin/portfolio/faq?locale=es"),
        client.get("/api/admin/portfolio/faq/export?locale=es"),
        client.post("/api/admin/portfolio/faq/check", headers=headers, json={"locale": "es"}),
        client.get(
            "/api/admin/readme-snippet",
            params={"locale": "es", "theme": "light", "extension": "svg", "revision": 0},
        ),
        client.get("/api/admin/sharing/readme?locale=es"),
        client.get("/api/admin/sharing/readme-preview?locale=es"),
    ]
    assert [response.status_code for response in responses] == [400] * len(responses)
    assert [response.json()["error"]["code"] for response in responses] == [
        "VALIDATION_ERROR"
    ] * len(responses)
    assert app.chat.calls == calls_before
    assert fetched == []
