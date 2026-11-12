"""Offline follow-up, comparison and bounded-history regression coverage."""

import re
from dataclasses import replace

import numpy as np
import pytest

from reponpc.bundles.index_reader import ReadOnlyIndex
from reponpc.chat.service import ChatHistoryMessage, GroundedChatService, _mentioned_projects
from reponpc.providers import ProviderResult
from reponpc.providers.contracts import request_context_cost
from reponpc.providers.runtime import ProviderRuntime
from tests.integration.test_chat_grounding_security import (
    Bundles,
    Embedding,
    Index,
    Limits,
    ProjectChat,
)


class ConversationIndex(Index):
    pack_context = ReadOnlyIndex.pack_context

    def __init__(self) -> None:
        super().__init__()
        self.retrieval_policy = {"fusion": {"final_context_records": 8}}
        self.records = {
            slug: replace(
                self.item,
                evidence_id=slug,
                repository_slug=slug,
                content=f"{slug} has an input reader and an output writer.",
            )
            for slug in ("sample/river-tools", "another/orbit")
        }
        self.searches: list[tuple[str, str]] = []

    def repository_summaries(self, locale):
        return dict.fromkeys(self.records, "A project")

    def hybrid_candidates(self, message, *, query_vector, filters=None):
        assert query_vector.shape == (2,)
        slug = filters.repository_slug if filters else next(iter(self.records))
        self.searches.append((message, slug))
        return [slug]

    def evidence(self, evidence_id):
        return self.records.get(evidence_id)


class QueryEmbedding(Embedding):
    def embed_query(self, texts):
        self.calls += 1
        self.texts = texts
        return np.array([[1.0, 0.0]], dtype=np.float32)


class ContextChat(ProjectChat):
    refuse = False

    def generate(self, messages, response_schema, max_output_tokens, timeout):
        self.calls += 1
        self.messages = messages
        assert (
            request_context_cost(messages, response_schema) + max_output_tokens
            <= self.capabilities().max_context_tokens
        )
        ids = response_schema["properties"]["segments"]["items"]["properties"]["source_ids"][
            "items"
        ].get("enum", [])
        scoped = (
            "repository_slugs" in response_schema["properties"]["segments"]["items"]["properties"]
        )
        repositories = dict(
            re.findall(r"\[UNTRUSTED DATA (S\d+) [^\n]*?repository=(\S+)", messages[0].content)
        )
        return ProviderResult(
            {
                "segments": []
                if self.refuse
                else [
                    {
                        "kind": "project",
                        "text": f"Project {n} has a reader and a writer.",
                        "source_ids": [key],
                        **({"repository_slugs": [repositories[key]]} if scoped else {}),
                    }
                    for n, key in enumerate(ids)
                ],
                "insufficient_evidence": self.refuse or not ids,
            },
            "stop",
            None,
            None,
            1.0,
        )


def _service():
    bundles = Bundles()
    bundles.index = ConversationIndex()
    chat = ContextChat()
    embedding = QueryEmbedding()
    service = GroundedChatService(
        bundles=bundles,
        providers=ProviderRuntime(chat=chat, embedding=embedding),
        limits=Limits(),
        max_output_tokens=100,
        timeout_seconds=5,
    )  # type: ignore[arg-type]
    return service, bundles.index, chat, embedding


@pytest.mark.parametrize(
    "message",
    [
        "Compare river-tools with orbit: how do their main parts work?",
        "比較 orbit 與 river-tools 的用途及架構。",
        "Compare river with orbit: how do their main parts work?",
    ],
)
def test_comparison_keeps_both_projects_with_one_embedding(message):
    service, index, chat, embedding = _service()
    answer = service.answer(message=message, locale="en", history=(), client_ip=None)
    assert {citation.repository for citation in answer.citations} == set(index.records)
    assert answer.evidence_count == 2
    assert embedding.calls == chat.calls == 1
    assert {slug for _, slug in index.searches} == set(index.records)


def test_followup_after_six_exchanges_retains_sources_and_recent_whole_exchanges(monkeypatch):
    service, _index, chat, embedding = _service()
    capabilities = replace(chat.capabilities(), max_context_tokens=4096)
    monkeypatch.setattr(chat, "capabilities", lambda: capabilities)
    history: tuple[ChatHistoryMessage, ...] = ()
    for n in range(6):
        question = "How does river-tools work?"
        answer = service.answer(message=question, locale="en", history=history, client_ip=None)
        assert answer.citations
        history += (
            ChatHistoryMessage("user", question + " detail" * 300),
            ChatHistoryMessage("assistant", f"river-tools round {n}."),
        )
    answer = service.answer(
        message="它是怎麼運作的？有哪幾個主要部分？",  # noqa: RUF001
        locale="zh-TW",
        history=history,
        client_ip=None,
    )
    assert {citation.repository for citation in answer.citations} == {"sample/river-tools"}
    assert "sample/river-tools" in embedding.texts[0]
    retained = chat.messages[1:-1]
    assert 0 < len(retained) < len(history)
    assert [item.role for item in retained] == ["user", "assistant"] * (len(retained) // 2)
    assert retained[-1].content == "river-tools round 5."
    assert embedding.calls == chat.calls == 7


def test_inherited_project_does_not_hide_other_projects_in_a_new_question(monkeypatch):
    service, index, _, embedding = _service()
    search = index.hybrid_candidates
    global_queries = []

    def candidates(message, *, query_vector, filters=None):
        if filters is None:
            global_queries.append(message)
            return ["another/orbit"]
        return search(message, query_vector=query_vector, filters=filters)

    monkeypatch.setattr(index, "hybrid_candidates", candidates)
    question = "What other projects read inputs?"
    answer = service.answer(
        message=question,
        locale="en",
        client_ip=None,
        history=(
            ChatHistoryMessage("user", "Explain river-tools"),
            ChatHistoryMessage("assistant", "It reads inputs. Sources: sample/river-tools"),
        ),
    )
    assert global_queries == [question]
    assert {citation.repository for citation in answer.citations} == set(index.records)
    assert embedding.calls == 1


@pytest.mark.parametrize("message", ["What is the owner's salary?", "管理員幾歲？"])  # noqa: RUF001
def test_followup_still_abstains_without_personal_support(message):
    service, _, chat, _ = _service()
    chat.refuse = True
    answer = service.answer(
        message=message,
        locale="en",
        history=(
            ChatHistoryMessage("user", "Tell me about orbit."),
            ChatHistoryMessage("assistant", "orbit reads inputs."),
        ),
        client_ip=None,
    )
    assert answer.insufficient_evidence
    assert answer.citations == ()


def test_project_names_come_from_bundle_with_identifier_boundaries_and_ambiguity():
    slugs = ("one/ink", "two/ink", "two/orbit")
    assert _mentioned_projects("thinking orbital orbit-extra", slugs) == ()
    assert _mentioned_projects("orbit.extra", slugs) == ()
    assert _mentioned_projects("ink", slugs) == ()
    assert _mentioned_projects("orbit. orbit.extra", slugs) == ("two/orbit",)
    assert _mentioned_projects("比較one/ink與ORBIT", slugs) == ("one/ink", "two/orbit")


def test_project_prefixes_are_data_derived_unambiguous_and_delimiter_bounded():
    slugs = ("fiction/copper-garden-control", "fiction/tide_clock", "other/copper-tools")
    assert _mentioned_projects("COPPER-GARDEN and tide", slugs) == slugs[:2]
    assert _mentioned_projects("copper", slugs) == ()
    assert _mentioned_projects("cop copp tidewater tide.extra", slugs) == ()
    assert _mentioned_projects("copper-garden-extra tide_more", slugs) == ()
    # An exact project name wins over another project's partial name.
    assert _mentioned_projects("copper", (*slugs, "separate/copper")) == ("separate/copper",)


@pytest.mark.parametrize("all_large", [False, True])
def test_oversized_context_blocks_skip_without_invented_sources(all_large):
    _, index, _, _ = _service()
    slugs = list(index.records)
    index.records[slugs[0]] = replace(index.records[slugs[0]], content="large " * 10000)
    if all_large:
        index.records[slugs[1]] = replace(index.records[slugs[1]], content="large " * 10000)
    packed = index.pack_context(slugs, max_context_tokens=1000, token_counter=len)
    assert packed.evidence_ids == (() if all_large else (slugs[1],))
    assert packed.token_count <= 1000
    assert ("[UNTRUSTED DATA S1 " in packed.text) is (not all_large)
    assert "[UNTRUSTED DATA S2 " not in packed.text


def test_comparison_reserves_room_before_large_first_project_fills_budget():
    _, index, _, _ = _service()
    a, b = index.records
    index.records["large"] = replace(index.records[a], evidence_id="large", content="x" * 750)
    packed = index.pack_context(
        ["large", a, b],
        max_context_tokens=1000,
        token_counter=len,
        required_repository_slugs=(a, b),
    )
    assert {index.evidence(key).repository_slug for key in packed.evidence_ids} == {a, b}
    assert packed.evidence_ids == (a, b)


def test_comparison_can_reserve_unequal_project_sizes_without_losing_a_project():
    _, index, _, _ = _service()
    a, b = index.records
    index.records[a] = replace(index.records[a], content="a" * 1200)
    index.records["b-large"] = replace(index.records[b], evidence_id="b-large", content="b" * 600)
    packed = index.pack_context(
        [a, "b-large", b],
        max_context_tokens=2000,
        token_counter=len,
        required_repository_slugs=(a, b),
    )
    assert packed.evidence_ids == (a, b)
    assert packed.token_count <= 2000


def test_comparison_packing_preserves_configured_record_ceiling():
    _, index, _, _ = _service()
    a, b = index.records
    for n in range(10):
        index.records[str(n)] = replace(index.records[a], evidence_id=str(n))
    packed = index.pack_context(
        list(index.records),
        max_context_tokens=10000,
        token_counter=len,
        required_repository_slugs=(a, b),
        max_records=8,
    )
    assert len(packed.evidence_ids) == 8
    assert {index.evidence(key).repository_slug for key in packed.evidence_ids} == {a, b}


@pytest.mark.parametrize("invalid", [True, 0, -1, 1.5])
def test_context_record_ceiling_rejects_invalid_values(invalid):
    _, index, _, _ = _service()
    with pytest.raises(ValueError, match="max_records"):
        index.pack_context([], max_context_tokens=1000, token_counter=len, max_records=invalid)
