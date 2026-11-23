"""Text-only providers receive the same field contract as structured providers."""

import json
import re
from dataclasses import replace

import pytest

from reponpc.chat.answers import validate_v2_answer
from reponpc.chat.service import _answer_schema, _provider_messages
from reponpc.i18n.languages import language_tags
from tests.integration.test_retrieval_policy import _evidence


class PromptOnlyProvider:
    def generate(self, messages, response_schema):
        # Deliberately ignore native schema enforcement and read the prose contract.
        del response_schema
        contract = messages[0].content.split("Answer format: ", 1)[1].split("\n\n", 1)[0]
        top = re.search(r'keys: "([^"]+)" and "([^"]+)" and "([^"]+)"', contract)
        assert top is not None
        fields = re.findall(r'"([^"]+)" \(', contract)
        kinds = re.search(r"\(one of ([^)]+)\)", contract)
        assert kinds is not None
        segment = dict(
            zip(
                fields[:3],
                [json.loads("[" + kinds[1] + "]")[2], "A timer runs.", ["S1"]],
                strict=True,
            )
        )
        names = re.search(r"chosen from: ([^)]+)\)", contract)
        if names:
            segment[fields[-1]] = json.loads("[" + names[1] + "]")[:1]
        example = json.loads(contract.split("\nExample: ", 1)[1])
        assert set(example) == {top[1], top[2], top[3]}
        assert set(example[top[1]][0]) == set(segment)
        return {top[1]: [segment], top[2]: False, top[3]: example[top[3]]}


@pytest.mark.parametrize("system_role", [True, False])
@pytest.mark.parametrize("locale", language_tags())
@pytest.mark.parametrize(
    "projects",
    [(), ("fiction/fern",), ("fiction/fern", "other/clock"), ("a/one", "b/two", "c/three")],
)
def test_prompt_only_provider_uses_schema_derived_contract(projects, locale, system_role):
    schema = _answer_schema(("S1",), projects)
    messages = _provider_messages(
        "question-canary", locale, (), "evidence-canary", projects, system_role=system_role
    )
    policy = messages[0].content
    contract = policy.split("Answer format: ", 1)[1].split("\n\n", 1)[0]
    properties = schema["properties"]
    segment = properties[next(iter(properties))]["items"]
    for key in schema["required"] + segment["required"]:
        assert f'"{key}"' in contract
    for kind in segment["properties"][next(iter(segment["properties"]))]["enum"]:
        assert f'"{kind}"' in contract
    assert "question-canary" not in contract
    assert "evidence-canary" not in contract
    assert "envelope" not in policy
    assert "typed segments" not in policy
    project_key = next(
        reversed(
            _answer_schema((), ("a/a", "b/b"))["properties"]["segments"]["items"]["properties"]
        )
    )
    if project_key in segment["properties"]:
        assert f'Every segment must include "{project_key}"' in contract
        names = re.search(r"chosen from: ([^)]+)\)", contract)
        assert names is not None
        assert (
            json.loads("[" + names[1] + "]")
            == segment["properties"][project_key]["items"]["enum"]
            == list(projects)
        )
    else:
        assert f'must not have a "{project_key}" key' in contract
        assert project_key not in policy.split("Answer format:")[0]
    output = PromptOnlyProvider().generate(messages, schema)
    evidence = replace(_evidence("one"), repository_slug=projects[0] if projects else "x/y")
    answer = validate_v2_answer(output, {"S1": evidence}, locale, project_slugs=projects)
    assert not answer.insufficient_evidence
    assert answer.answer_language == locale
    assert [citation.id for citation in answer.citations] == ["S1"]
