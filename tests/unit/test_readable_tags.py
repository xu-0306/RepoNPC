from __future__ import annotations

import threading
from dataclasses import replace

import pytest
from pydantic import ValidationError

import reponpc.admin.onboarding as onboarding
from reponpc.i18n.convert import convert
from reponpc.i18n.languages import language_tags
from reponpc.i18n.plan import plan_languages
from reponpc.providers.contracts import ProviderResult
from tests.unit.test_contribution_analysis import DescriptionChat, _analysis, _suggest
from tests.unit.test_guided_onboarding import FakeResolver, _metadata, _service
from tests.unit.test_onboarding_languages import LanguageChat


@pytest.mark.parametrize(
    "change",
    [
        "missing",
        "unknown_kind",
        "too_long",
        "too_many",
        "group_limit",
        "duplicate",
        "controls",
        "extra",
        "wrong_locales",
        "retired_locale",
    ],
)
def test_invalid_model_tags_fail_clearly_without_raw_topic_fallback(tmp_path, change):
    class BadChat(DescriptionChat):
        def generate(self, *args):
            result = super().generate(*args)
            if set(args[1]["properties"]) != {"summary", "tags"}:
                return result
            data = result.content
            if change == "missing":
                del data["tags"]
            elif change == "unknown_kind":
                data["tags"][0]["kind"] = "verified"
            elif change == "too_long":
                data["tags"][0]["label"]["en"] = "x" * 65
            elif change == "too_many":
                data["tags"] *= 7
            elif change == "group_limit":
                data["tags"] = [
                    {
                        "kind": "technology",
                        "label": {"zh-TW": f"技術: Python {n}", "en": f"Technology: Python {n}"},
                    }
                    for n in range(7)
                ]
            elif change == "duplicate":
                data["tags"].append(data["tags"][0])
            elif change == "controls":
                data["tags"][0]["label"]["en"] = "Technology: Py\u202ethon"
            elif change == "extra":
                data["tags"][0]["url"] = "https://untrusted.invalid"
            elif change == "wrong_locales":
                data["tags"][0]["label"] = {"zh-CN": "Python"}
            else:
                data["tags"][0]["label"] = {"es": "Python"}
            return replace(result, content=data)

    service, _, _, chat = _service(tmp_path, chat=BadChat())
    with pytest.raises(onboarding.GuidedOnboardingError) as error:
        _suggest(service, analysis=_analysis(topics=["raw-topic-canary"]))
    assert error.value.code == "PROVIDER_ERROR"
    assert error.value.reason == "PROVIDER_OUTPUT_SCHEMA_INVALID"
    assert "raw-topic-canary" not in str(error.value)
    assert chat.calls == 2


def test_empty_supported_tag_set_is_explicit_and_not_replaced_with_topics(tmp_path):
    class EmptyChat(DescriptionChat):
        def generate(self, *args):
            result = super().generate(*args)
            if set(args[1]["properties"]) == {"summary", "tags"}:
                result.content["tags"] = []
            return result

    service, _, _, chat = _service(tmp_path, chat=EmptyChat())
    result = _suggest(service, analysis=_analysis())
    assert result["proposal"]["tags"] == []
    assert result["confirmed"] is False
    assert chat.calls == 2


@pytest.mark.parametrize("locale", language_tags())
def test_readable_tag_generation_follows_site_languages_and_existing_conversion(tmp_path, locale):
    labels = {
        "zh-TW": ("技術: Python", "用途: 分享食譜"),
        "en": ("Technology: Python", "Purpose: Recipe sharing"),
    }
    labels["zh-CN"] = tuple(convert(text, "zh-TW", "zh-CN") for text in labels["zh-TW"])

    class Chat(LanguageChat):
        def generate(self, messages, schema, *args):
            if set(schema["properties"]) != {"summary", "tags"}:
                return super().generate(messages, schema, *args)
            self.calls += 1
            self.messages.append(messages)
            written = schema["properties"]["summary"]["required"]
            return ProviderResult(
                {
                    "summary": {tag: "Python recipe sharing." for tag in written},
                    "tags": [
                        {"kind": kind, "label": {tag: labels[tag][n] for tag in written}}
                        for n, kind in enumerate(("technology", "purpose"))
                    ],
                },
                "stop",
                None,
                None,
                1,
            )

    chat = Chat()
    service, *_ = _service(tmp_path, chat=chat)
    result = _suggest(service, analysis=_analysis(), locales=(locale,))
    expected = labels.get(locale) or tuple(
        convert(text, "zh-TW", locale) for text in labels["zh-TW"]
    )
    assert result["proposal"]["tags"] == list(expected)
    assert chat.calls == 2
    assert result["confirmed"] is False
    system = chat.messages[-1][0].content
    assert "technology or purpose" in system
    assert "Do not copy raw GitHub topic slugs" in system
    assert "Python" in result["proposal"]["tags"][0]
    assert all(tag in system for tag in plan_languages((locale,)).written)


@pytest.mark.parametrize("count", [100, 101])
def test_manual_tag_count_has_the_existing_public_profile_ceiling(count):
    data = {
        "slug": "octocat/demo",
        "role": {"zh-TW": "維護", "en": "Maintenance"},
        "summary": {"zh-TW": "專案", "en": "Project"},
        "tags": [f"tag-{n}" for n in range(count)],
    }
    if count > 100:
        with pytest.raises(ValidationError):
            onboarding.GuidedRepositoryDraft.model_validate(data)
    else:
        assert len(onboarding.GuidedRepositoryDraft.model_validate(data).tags) == 100


def test_generated_tag_limits_accept_twelve_full_length_labels():
    locales = ("zh-TW", "en")
    data = {
        "summary": {locale: "Python project" for locale in locales},
        "tags": [
            {
                "kind": kind,
                "label": {locale: f"{kind}: {number}".ljust(64, "x") for locale in locales},
            }
            for kind in ("technology", "purpose")
            for number in range(6)
        ],
    }
    result = onboarding.ProjectDescription.model_validate(data, context={"locales": locales})
    assert len(result.tags) == 12
    assert all(len(tag.label.root["en"]) == 64 for tag in result.tags)


@pytest.mark.parametrize("count", [100, 101])
def test_yaml_tag_count_agrees_with_the_public_profile_ceiling(count):
    from reponpc.config.models import ConfigValidationError, validate_public_config
    from tools.measure_index_sources import MeasurementEmbedding

    config, _ = onboarding._analysis_config(
        slug="fixture/demo",
        ref=None,
        include=(),
        exclude=(),
        identity=MeasurementEmbedding().identity(),
    )
    data = config.model_dump(mode="json")
    data["repositories"][0]["tags"] = [f"tag-{n}" for n in range(count)]
    if count > 100:
        with pytest.raises(ConfigValidationError):
            validate_public_config(data)
    else:
        assert len(validate_public_config(data).repositories[0].tags) == 100


@pytest.mark.parametrize("method", ["compatibility", "resolved"])
def test_analysis_fills_archive_topic_hints_without_extra_metadata_requests(
    tmp_path, monkeypatch, method
):
    from reponpc.indexing.index_database import IndexDatabaseBuilder

    class Resolver(FakeResolver):
        def repository_metadata(self, **_):
            return replace(_metadata(), topics=("recipe-sharing",))

    indexed_topics = []
    original = IndexDatabaseBuilder.build

    def build(builder, **kwargs):
        indexed_topics.append(kwargs["repositories"][0].topics)
        return original(builder, **kwargs)

    monkeypatch.setattr(IndexDatabaseBuilder, "build", build)
    service, _, resolver, _ = _service(tmp_path, resolver=Resolver())
    if method == "compatibility":
        result = service.analyze_repository(
            session_hash="session-a",
            slug="octocat/demo",
            ref=None,
            include=(),
            exclude=(),
            cancel_requested=threading.Event(),
        )
    else:
        snapshot = resolver.resolve(slug="octocat/demo", cancel_requested=lambda: False)
        result = service.analyze_resolved_repository(
            snapshot=snapshot, include=(), exclude=(), cancel_requested=lambda: False
        )
    assert indexed_topics == [("recipe-sharing",)]
    assert result["repository"]["topics"] == ["recipe-sharing"]
