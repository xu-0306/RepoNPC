"""Classify contribution failures from the rule or adapter that detected them."""

import json
from pathlib import Path

import pytest
from pydantic import BaseModel, Field

from reponpc.admin.onboarding import (
    ContributionAnalysis,
    ContributionRuntime,
    GuidedOnboardingError,
    ProjectDescription,
    _contribution_messages,
    _contribution_response_schema,
    _parse_contribution,
    _parse_suggestion,
    _provider_error,
    _validate_contribution_termination,
)
from reponpc.api.visitor_ingress import _stream_failure_kind
from reponpc.providers.contracts import (
    ProviderError,
    ProviderFailureCode,
    ProviderMessage,
    ProviderResult,
)
from reponpc.providers.http_transport import ProviderHttpResponse
from reponpc.providers.openai_compatible import OpenAICompatibleChatProvider
from reponpc.providers.openai_responses import OpenAIResponsesChatProvider
from reponpc.providers.runtime import ProviderRuntime
from tests.unit.test_chat_stream import CAP
from tests.unit.test_guided_onboarding import FakeChat, _service
from tests.unit.test_provider_runtime import READY, FixtureEmbedding

LOCALES = ("en",)
PROFILE = "chat-abc123"
MESSAGES = (ProviderMessage("user", "Example."),)
SOURCE = "Example source."
VALID = {
    "role": {"en": "Example role"},
    "summary": {"en": "Example summary"},
    "claims": [{"id": "example-claim", "kind": "context", "statement": {"en": "Example claim"}}],
}
REFUSAL = {
    "status": "completed",
    "output": [
        {
            "type": "message",
            "id": "msg_refusal_fixture",
            "role": "assistant",
            "status": "completed",
            "content": [{"type": "refusal", "refusal": "Upstream refusal content"}],
        }
    ],
}


@pytest.mark.parametrize("locales", [("en",), ("zh-TW", "en"), ("en", "zh-CN", "zh-TW")])
def test_stage_one_example_matches_every_requested_schema_property(locales):
    messages = _contribution_messages("example/shape", "SOURCE_CANARY", locales)
    guidance, _, block = messages[0].content.partition("[OUTPUT SHAPE EXAMPLE]\n")
    example = json.loads(block.split("\n[/OUTPUT SHAPE EXAMPLE]", 1)[0])
    properties = _contribution_response_schema(locales)["properties"]
    assert example.keys() == properties.keys()
    assert len(example["claims"]) == 1
    claim = example["claims"][0]
    assert claim.keys() == properties["claims"]["items"]["properties"].keys()
    assert all(tuple(example[key]) == locales for key in ("role", "summary"))
    assert tuple(claim["statement"]) == locales
    assert "Do not copy" in guidance
    assert "SOURCE_CANARY" not in messages[0].content
    assert (
        _parse_contribution(example, SOURCE, locales).claims[0].statement.public()
        == claim["statement"]
    )


@pytest.mark.parametrize(
    ("patch", "locales", "kind"),
    [
        ({"role": None}, LOCALES, "schema_type"),
        ({"role": []}, LOCALES, "schema_type"),
        ({"role": {"en": "a" * 2001}}, LOCALES, "schema_length"),
        ({"other_unseen_key": 1}, LOCALES, "schema_extra_field"),
        ({"role": {"en": "Role"}}, ("en", "zh-TW"), "locale_missing"),
        ({"role": {"en": "Role", "zh-TW": "角色"}}, LOCALES, "locale_extra"),
        ({"role": {}}, LOCALES, "locale_empty"),
        ({"role": {"en": "  "}}, LOCALES, "locale_empty"),
        ({"role": {"zh-TW": "角色"}}, LOCALES, "locale_language_set"),
        ({"role": {"es": "Rol"}}, LOCALES, "locale_language_set"),
        ({"role": {"never-registered": "Role"}}, LOCALES, "locale_language_set"),
        ({"role": {"en": "\u0416\u0416"}}, LOCALES, "script_mismatch"),
        ({"claims": VALID["claims"] * 9}, LOCALES, "claim_count"),
        ({"claims": VALID["claims"] * 2}, LOCALES, "claim_id"),
        ({"claims": [{**VALID["claims"][0], "id": "123"}]}, LOCALES, "claim_id"),
        ({"claims": [{**VALID["claims"][0], "kind": "new"}]}, LOCALES, "claim_kind"),
    ],
)
def test_classifies_contribution_schema_rules(patch, locales, kind):
    base = VALID | {
        "summary": {locale: "Example summary" for locale in locales},
        "claims": [] if locales != LOCALES else VALID["claims"],
    }
    with pytest.raises(GuidedOnboardingError) as raised:
        _parse_contribution(base | patch, SOURCE, locales)
    assert raised.value.reason == "PROVIDER_OUTPUT_SCHEMA_INVALID"
    assert raised.value.failure_kind == kind


@pytest.mark.parametrize("replacement", ["text", "entirely_new_claim_property"])
def test_missing_field_wins_over_extra_field_for_any_claim_key(replacement):
    claim = {"id": "example-claim", "kind": "context", replacement: {"en": "Example claim"}}
    with pytest.raises(GuidedOnboardingError) as raised:
        _parse_contribution(VALID | {"claims": [claim]}, SOURCE, LOCALES)
    assert raised.value.failure_kind == "schema_missing_field"


@pytest.mark.parametrize(("content", "kind"), [("{", "json_parse"), ("[]", "schema_type")])
def test_json_decoding_and_object_shape_are_distinct(content, kind):
    with pytest.raises(GuidedOnboardingError) as raised:
        _parse_contribution(content, SOURCE, LOCALES)
    assert raised.value.failure_kind == kind


def test_unmapped_pydantic_rule_uses_other_schema_failure():
    class Model(BaseModel):
        number: int = Field(gt=2)

    with pytest.raises(GuidedOnboardingError) as raised:
        _parse_suggestion(Model, {"number": 1}, LOCALES)
    assert raised.value.failure_kind == "schema_other"


@pytest.mark.parametrize(
    "tags",
    [
        [{"kind": "unlisted", "label": {"en": "Example"}}],
        [{"kind": "technology", "label": {"en": "x" * 65}}],
        [{"kind": "technology", "label": {"en": "duplicate"}}] * 2,
        [{"kind": "technology", "label": {"en": f"Example {i}"}} for i in range(7)],
        [{"kind": "technology", "label": {"en": "Example"}}] * 13,
    ],
)
def test_tag_validation_uses_the_rule_category(tags):
    with pytest.raises(GuidedOnboardingError) as raised:
        _parse_suggestion(ProjectDescription, {"summary": VALID["summary"], "tags": tags}, LOCALES)
    assert raised.value.failure_kind == "tag_rules"


class Transport:
    def __init__(self, *responses):
        self.responses = iter(responses)
        self.calls = 0

    def request(self, *_args, **_kwargs):
        self.calls += 1
        result = next(self.responses)
        if isinstance(result, Exception):
            raise result
        status, body = result
        return ProviderHttpResponse(
            status, {}, body if isinstance(body, bytes) else json.dumps(body).encode()
        )


@pytest.mark.parametrize(
    ("response", "kind", "legacy_code", "reason", "runtime_attempts"),
    [
        ((401, {}), "provider_authentication", "PROVIDER_ERROR", None, 1),
        ((403, {}), "provider_authentication", "PROVIDER_ERROR", None, 1),
        ((429, {}), "provider_rate_limit", "PROVIDER_ERROR", None, 3),
        ((504, {}), "provider_timeout", "PROVIDER_TIMEOUT", None, 3),
        (
            ProviderError(ProviderFailureCode.TIMEOUT),
            "provider_timeout",
            "PROVIDER_TIMEOUT",
            None,
            3,
        ),
        ((503, {}), "provider_unavailable", "MODEL_UNAVAILABLE", None, 3),
        (
            ProviderError(ProviderFailureCode.UNAVAILABLE),
            "provider_unavailable",
            "MODEL_UNAVAILABLE",
            None,
            3,
        ),
        ((404, {}), "provider_unavailable", "PROVIDER_ERROR", None, 1),
        ((200, b"!"), "provider_invalid_response", "PROVIDER_ERROR", None, 1),
        ((200, REFUSAL), "provider_refusal", "PROVIDER_ERROR", None, 1),
        (
            (200, {"status": "incomplete", "incomplete_details": {"reason": "max_output_tokens"}}),
            "response_output_limit",
            "PROVIDER_ERROR",
            "PROVIDER_OUTPUT_LIMIT_REACHED",
            1,
        ),
        (
            (400, {"error": {"code": "context_length_exceeded"}}),
            "provider_context_overflow",
            "PROVIDER_ERROR",
            "PROVIDER_CONTEXT_OVERFLOW",
            1,
        ),
    ],
)
def test_structured_provider_failures_keep_runtime_attempt_counts(
    response, kind, legacy_code, reason, runtime_attempts
):
    transport = Transport(*[response] * (runtime_attempts + 1))
    adapter = OpenAIResponsesChatProvider(
        "https://fixture.invalid/v1", "fixture", CAP, transport=transport
    )
    runtime = ProviderRuntime(
        chat=adapter, embedding=FixtureEmbedding(READY), max_attempts=3, retry_base_seconds=0
    )
    with pytest.raises(ProviderError) as once:
        runtime.generate_once(MESSAGES, {}, 10, 10)
    assert transport.calls == 1
    with pytest.raises(ProviderError) as retried:
        runtime.generate(MESSAGES, {}, 10, 10)
    assert transport.calls == 1 + runtime_attempts
    assert once.value.code is retried.value.code
    error = _provider_error(retried.value)
    assert (error.code, error.reason, error.failure_kind) == (legacy_code, reason, kind)


def test_chat_completions_refusal_preserves_visitor_issue_and_classifies_admin_failure():
    transport = Transport(
        (200, {"choices": [{"message": {"refusal": "Untrusted text"}, "finish_reason": "stop"}]})
    )
    adapter = OpenAICompatibleChatProvider(
        "https://fixture.invalid/v1", "fixture", CAP, transport=transport
    )
    with pytest.raises(ProviderError) as caught:
        adapter.generate(MESSAGES, {}, 10, 10)
    assert _stream_failure_kind(caught.value) == "response_content"
    assert _provider_error(caught.value).failure_kind == "provider_refusal"


def test_length_termination_precedes_parsing():
    with pytest.raises(GuidedOnboardingError) as caught:
        _validate_contribution_termination(ProviderResult(VALID, "length", None, None, 0))
    assert caught.value.failure_kind == "response_output_limit"
    assert caught.value.reason == "PROVIDER_OUTPUT_LIMIT_REACHED"


@pytest.mark.parametrize("stage", ["prepare", "role", "project"])
def test_stage_and_profile_follow_the_failed_dispatch(tmp_path: Path, stage):
    class Chat(FakeChat):
        def generate(self, *_args):
            self.calls += 1
            valid = stage == "project" and self.calls == 1
            return ProviderResult(VALID if valid else {}, "stop", None, None, 0)

    chat = Chat()
    service, *_ = _service(tmp_path, chat=chat)
    runtime = service._providers_supplier()
    service._contribution_providers_supplier = lambda: ContributionRuntime(runtime, PROFILE)
    with pytest.raises(GuidedOnboardingError) as caught:
        service.suggest_contributions(
            session_hash="test",
            slug="fixture/project",
            owner_statement="" if stage == "prepare" else SOURCE,
            locales=LOCALES,
            analysis=ContributionAnalysis(slug="fixture/project", description="Example project"),
        )
    assert caught.value.stage == stage
    assert caught.value.chat_profile_id == (None if stage == "prepare" else PROFILE)
    assert chat.calls == {"prepare": 0, "role": 1, "project": 2}[stage]


def test_local_context_limit_fails_before_dispatch(tmp_path: Path):
    class SmallContextChat(FakeChat):
        def capabilities(self):
            from dataclasses import replace

            return replace(super().capabilities(), max_context_tokens=256, max_output_tokens=128)

    chat = SmallContextChat()
    service, *_ = _service(tmp_path, chat=chat)
    with pytest.raises(GuidedOnboardingError) as caught:
        service.suggest_contributions(
            session_hash="test",
            slug="fixture/project",
            owner_statement=SOURCE,
            locales=LOCALES,
        )
    assert (caught.value.code, caught.value.stage, caught.value.failure_kind) == (
        "CONFIG_INVALID",
        "prepare",
        "provider_context_overflow",
    )
    assert chat.calls == 0
