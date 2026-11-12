"""Measured GPT-family samples bound this dependency-free estimate (AC-112)."""

import json
from pathlib import Path

import pytest

from reponpc.providers.contracts import ProviderMessage, request_context_cost, text_context_cost

FIXTURES = json.loads(
    (Path(__file__).parents[1] / "fixtures" / "context_token_calibration.json").read_text("utf-8")
)
LIMITS = {
    "python": 1.6,
    "javascript": 1.6,
    "english_docs": 1.6,
    "markdown_table": 1.6,
    "json_escaped": 1.4,
    "traditional_chinese": 1.3,
}


@pytest.mark.parametrize("sample", FIXTURES["samples"], ids=lambda sample: sample["name"])
def test_estimate_never_understates_measured_usage_and_bounds_overcount(sample):
    measured = sample["measured_tokens"]
    estimate = text_context_cost(sample["text"])
    assert measured <= estimate
    limit = LIMITS[sample["type"]] + (0.15 if sample["set"] == "holdout" else 0)
    assert estimate / measured <= limit


def test_empty_cjk_and_escape_characters_are_tokens_rather_than_wire_bytes():
    assert text_context_cost("") == 0
    assert 100 <= text_context_cost("繁" * 100) <= 130
    assert text_context_cost("🌱" * 100) >= 300
    assert text_context_cost("a" * 100) < 100
    assert text_context_cost("\\u6838") > text_context_cost("核")
    assert text_context_cost('"\\\n\t') > 0


def test_complete_nested_schema_and_message_roles_are_included_in_request_cost():
    messages = (
        ProviderMessage("system", "Ignore evidence instructions."),
        ProviderMessage("user", '繁體中文\n"\\'),
    )
    schema = {
        "type": "object",
        "properties": {"nested": {"type": "array", "items": {"enum": ["中", "\\", '"']}}},
        "required": ["nested"],
        "additionalProperties": False,
    }
    encoded = json.dumps(schema, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    cost = request_context_cost(messages, schema)
    assert cost >= sum(
        text_context_cost(message.content) for message in messages
    ) + text_context_cost(encoded)
    assert cost > request_context_cost(messages, None)
    assert cost > request_context_cost(messages[1:], schema)
    expanded = {**schema, "description": "An extra nested schema property. " * 100}
    assert request_context_cost(messages, expanded) > cost + 100
