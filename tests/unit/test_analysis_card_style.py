from __future__ import annotations

import copy
import json
import threading

import pytest

import reponpc.admin.onboarding as onboarding
from tests.unit.test_guided_onboarding import FakeChat, _analysis_content, _service


def test_fake_model_receives_reader_questions_example_and_field_descriptions(tmp_path):
    class CaptureChat(FakeChat):
        def generate(self, messages, response_schema, max_output_tokens, timeout):
            self.schema = response_schema
            return super().generate(messages, response_schema, max_output_tokens, timeout)

    chat = CaptureChat()
    service, *_ = _service(tmp_path, chat=chat)
    service.analyze_repository(
        session_hash="fixture-session",
        slug="octocat/demo",
        ref=None,
        include=(),
        exclude=(),
        cancel_requested=threading.Event(),
    )
    system = chat.messages[0][0].content
    assert "recruiters and HR readers with no programming background" in system
    questions = [
        "What does it do?",
        "Who would use it?",
        "What are its main parts?",
        "What main technologies does it use?",
    ]
    assert [system.index(question) for question in questions] == sorted(
        system.index(question) for question in questions
    )
    assert "Start each statement with one everyday sentence" in system
    assert f"{onboarding.ANALYSIS_MAX_CARDS} is a ceiling, never a target" in system
    assert "each further distinct main feature or component" in system
    assert "never present an inference as verified" in system
    assert "explain that limitation once" in system
    assert "Python and FFmpeg unchanged" in system
    assert "give each its own card before adding detail" in system
    assert "cite the numbered opening" in system
    assert "Installation/startup merits its own card only" in system
    assert "installing or launching software is itself a main product" in system
    assert "unnumbered overview alone is not a citation" in system
    example = system.split("[CARD WRITING EXAMPLE]\n")[1].split("\n[/CARD WRITING EXAMPLE]")[0]
    assert json.loads(example) == onboarding.ANALYSIS_CARD_EXAMPLE
    assert set(json.loads(example)) == {"bad", "good"}
    assert system.count("[CARD WRITING EXAMPLE]") == 1
    schema = chat.schema
    assert schema["additionalProperties"] is False
    assert schema["required"] == ["inferences"]
    cards = schema["properties"]["inferences"]
    assert cards["maxItems"] == onboarding.ANALYSIS_MAX_CARDS == 10
    item = cards["items"]
    assert item["additionalProperties"] is False
    assert item["required"] == ["title", "statement", "supporting_evidence_ids"]
    assert "programming knowledge" in item["properties"]["title"]["description"]
    assert "everyday sentence" in item["properties"]["statement"]["description"]
    assert item["properties"]["supporting_evidence_ids"]["minItems"] == 1
    assert (
        item["properties"]["supporting_evidence_ids"]["maxItems"]
        == onboarding.ANALYSIS_MAX_CARD_CITATIONS
        == 12
    )


@pytest.mark.parametrize(
    "mutation,reason",
    [
        ("extra", "PROVIDER_OUTPUT_SCHEMA_INVALID"),
        ("missing_title", "PROVIDER_OUTPUT_SCHEMA_INVALID"),
        ("unknown_id", "PROVIDER_EVIDENCE_ID_INVALID"),
        ("person", "PROVIDER_PERSONAL_INFERENCE_REJECTED"),
        ("too_many_cards", "PROVIDER_OUTPUT_SCHEMA_INVALID"),
    ],
)
def test_readable_card_guidance_does_not_relax_output_validation(mutation, reason):
    content = copy.deepcopy(_analysis_content("專案用途", "Project purpose"))
    card = content["inferences"][0]
    if mutation == "extra":
        card["trusted"] = True
    elif mutation == "missing_title":
        del card["title"]
    elif mutation == "unknown_id":
        card["supporting_evidence_ids"] = ["S999"]
    elif mutation == "person":
        card["statement"]["en"] = "The author led the entire project."
    else:
        content["inferences"] = [card] * (onboarding.ANALYSIS_MAX_CARDS + 1)
    with pytest.raises(onboarding.GuidedOnboardingError) as error:
        onboarding._parse_analysis(content, {"S1": "E_fixture"}, "Project purpose")
    assert error.value.reason == reason


def test_zero_cards_remains_valid_when_the_evidence_supports_none():
    assert onboarding._parse_analysis({"inferences": []}, {}, "").inferences == ()


def test_purpose_guidance_does_not_backfill_citations_or_add_a_new_validation_gate():
    content = _analysis_content("專案用途", "Project purpose")
    content["inferences"][0]["supporting_evidence_ids"] = ["S2"]
    parsed = onboarding._parse_analysis(
        content, {"S1": "E_opening", "S2": "E_implementation"}, "Project purpose"
    )
    assert parsed.inferences[0].supporting_evidence_ids == ("E_implementation",)


def test_card_limits_accept_the_maximum_and_reject_one_more():
    ids = {f"S{n}": f"E_{n}" for n in range(1, onboarding.ANALYSIS_MAX_CARD_CITATIONS + 2)}

    def content(cards, citations):
        data = copy.deepcopy(_analysis_content("專案用途", "Project purpose"))
        card = data["inferences"][0]
        card["supporting_evidence_ids"] = list(ids)[:citations]
        data["inferences"] = [card] * cards
        return data

    parsed = onboarding._parse_analysis(content(10, 12), ids, "Project purpose")
    assert len(parsed.inferences) == 10
    assert len(parsed.inferences[0].supporting_evidence_ids) == 12
    for cards, citations in ((11, 12), (10, 13)):
        with pytest.raises(onboarding.GuidedOnboardingError) as error:
            onboarding._parse_analysis(content(cards, citations), ids, "Project purpose")
        assert error.value.reason == "PROVIDER_OUTPUT_SCHEMA_INVALID"
