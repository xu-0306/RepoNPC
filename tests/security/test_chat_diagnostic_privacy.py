"""Synthetic provider failures yield private codes without input in any log sink."""

from __future__ import annotations

import io
import json
import sys
from dataclasses import replace

import pytest

from reponpc.bundles.index_reader import PackedContext
from reponpc.chat.answers import no_match_answer
from reponpc.chat.service import ChatHistoryMessage, GroundedChatService, delivery_events
from reponpc.i18n.languages import language_tags
from reponpc.observability.logging import configure_logging
from reponpc.providers.runtime import ProviderRuntime
from tests.integration.test_chat_grounding_security import (
    Bundles,
    Embedding,
    Index,
    Limits,
    ProjectChat,
)


@pytest.mark.parametrize("locale", language_tags())
@pytest.mark.parametrize(
    "subcode",
    [
        "json_parse",
        "schema_missing_field",
        "schema_extra_field",
        "schema_type",
        "schema_length",
        "schema_other",
        "slugs_required",
        "slugs_unexpected",
        "slugs_not_selected",
    ],
)
def test_envelope_diagnostics_are_private_across_service_and_log_sinks(
    subcode, locale, tmp_path, monkeypatch, reponpc_logger
):
    canaries = (
        "QUESTION_CANARY_4d27",
        "MODEL_OUTPUT_CANARY_8f36",
        "synthetic/SLUG_CANARY_7a81",
        "src/PATH_CANARY_2e59.rs",
        "sk-EXAMPLE-ONLY-KEY-CANARY-6b03",
        "FIELD_NAME_CANARY_5c92",
        "E_EVIDENCE_CANARY_3f08",
        "PROMPT_HISTORY_CANARY_9d47",
    )
    question, output, slug, path, key, field, evidence_id, history = canaries
    raw = {
        "segments": [
            {"kind": "project", "text": output, "source_ids": ["S1"], "repository_slugs": [slug]}
        ],
        "insufficient_evidence": False,
        "answer_language": locale,
    }
    segment = raw["segments"][0]
    if subcode == "json_parse":
        raw = json.dumps(raw)[:-1]
    elif subcode == "schema_missing_field":
        raw.pop("insufficient_evidence")
    elif subcode == "schema_extra_field":
        segment[field] = key
    elif subcode == "schema_type":
        segment["text"] = {field: output, path: key}
    elif subcode == "schema_length":
        segment["text"] = output + "x" * 4001
    elif subcode == "schema_other":
        segment["source_ids"] = ["S1", "S1"]
    elif subcode == "slugs_required":
        segment.pop("repository_slugs")
    elif subcode == "slugs_not_selected":
        segment["repository_slugs"] = ["unselected/" + field]

    class SyntheticIndex(Index):
        def __init__(self):
            super().__init__()
            first = replace(
                self.item,
                repository_slug=slug,
                path=path,
                evidence_id=evidence_id,
                content=key,
                language="rust",
            )
            self.items = [first]
            if subcode != "slugs_unexpected":
                self.items.append(
                    replace(
                        first, evidence_id="E_second_synthetic", repository_slug="lab/ceramic-bell"
                    )
                )

        def hybrid_candidates(self, *args, **kwargs):
            return [item.evidence_id for item in self.items]

        def evidence(self, candidate):
            return next((item for item in self.items if item.evidence_id == candidate), None)

        def pack_context(self, evidence_ids, **kwargs):
            return PackedContext(
                "[UNTRUSTED DATA S1]\n" + " ".join(canaries) + "\n[/UNTRUSTED DATA]",
                tuple(evidence_ids),
                100,
            )

    class SyntheticEmbedding(Embedding):
        def embed_query(self, texts):
            assert question in texts[0]
            return super().embed_query(["What is implemented?"])

    class SyntheticChat(ProjectChat):
        def generate(self, *args):
            return replace(super().generate(*args), content=raw)

    stream = io.StringIO()
    log_path = tmp_path / "logs" / "reponpc.log"
    monkeypatch.setattr(sys, "stderr", stream)
    configure_logging("INFO", file_path=log_path)
    bundles = Bundles()
    bundles.index = SyntheticIndex()
    chat, embedding = SyntheticChat(), SyntheticEmbedding()
    service = GroundedChatService(
        bundles=bundles,
        providers=ProviderRuntime(chat=chat, embedding=embedding),
        limits=Limits(),
        max_output_tokens=100,
        timeout_seconds=5,
    )
    delivery = service.answer(
        message=question,
        locale=locale,
        history=(ChatHistoryMessage("user", history),),
        client_ip="203.0.113.46",
    )
    assert chat.calls == embedding.calls == 1
    assert delivery.no_match_reason == "ENVELOPE_SCHEMA_INVALID"
    assert (
        delivery.answer_markdown
        == no_match_answer(locale, reason="ENVELOPE_SCHEMA_INVALID").answer_markdown
    )
    assert delivery.insufficient_evidence and delivery.citations == ()
    assert delivery.suggested_questions == () and delivery.contact_link is None
    assert not hasattr(delivery, "diagnostic_codes")
    public_events = delivery_events(delivery, "fixed-request-id")
    assert public_events[-1] == (
        "complete",
        {
            "finish_reason": "stop",
            "usage": None,
            "insufficient_evidence": True,
            "answer_language": locale,
            "no_match_kind": "temporary",
            "suggested_questions": [],
        },
    )
    assert "envelope_invalid" not in json.dumps(public_events)
    assert log_path.read_text(encoding="utf-8") == stream.getvalue()
    payloads = [json.loads(line) for line in stream.getvalue().splitlines()]
    assert [item["event"] for item in payloads] == [
        "chat.answer.no_match.envelope_schema_invalid",
        "chat.answer.envelope_invalid." + subcode,
    ]
    assert all(set(item) == {"timestamp", "severity", "event"} for item in payloads)
    assert all(item["severity"] == "INFO" for item in payloads)
    for canary in (*canaries, "203.0.113.46", "S1"):
        assert canary not in stream.getvalue()
        assert canary not in json.dumps(public_events)
