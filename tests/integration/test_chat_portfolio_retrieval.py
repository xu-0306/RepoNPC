"""Unnamed requests reserve bounded project coverage without intent matching."""

from dataclasses import replace

import pytest

from reponpc.chat.service import ChatHistoryMessage
from tests.integration.test_chat_context import _service


def _portfolio(monkeypatch, count=4):
    service, index, chat, embedding = _service()
    index.retrieval_policy["fusion"]["max_records_per_repository"] = 6
    original = next(iter(index.records.values()))
    slugs = tuple(f"fiction/garden-{n}" for n in range(count))
    index.records = {
        slug: replace(original, evidence_id=slug, repository_slug=slug) for slug in slugs
    }
    searches = []

    def candidates(message, *, query_vector, filters=None):
        searches.append(filters)
        if filters:
            return [filters.repository_slug]
        return list(slugs[:2])

    monkeypatch.setattr(index, "hybrid_candidates", candidates)
    return service, index, chat, embedding, slugs, searches


@pytest.mark.parametrize(
    ("locale", "message"),
    [
        ("en", "Describe the shared design."),
        ("zh-TW", "介紹共同的設計。"),
        ("zh-CN", "介绍共同的设计。"),
    ],
)
def test_unnamed_request_covers_four_projects(monkeypatch, locale, message):
    service, index, _, embedding, slugs, searches = _portfolio(monkeypatch)
    answer = service.answer(message=message, locale=locale, history=(), client_ip=None)
    # Eight record slots guarantee one whole source for each of four fitting projects.
    assert answer.evidence_count == 4
    assert {citation.repository for citation in answer.citations} == set(slugs)
    assert len(searches) == 5
    assert embedding.calls == 1
    assert all(item.evidence_class == "REPOSITORY_FACT" for item in searches[1:])
    assert len(index.records) == 4


def test_named_request_keeps_its_original_single_project_search(monkeypatch):
    service, _, _, embedding, slugs, searches = _portfolio(monkeypatch)
    answer = service.answer(
        message=f"Describe {slugs[2]}.", locale="en", history=(), client_ip=None
    )
    assert {citation.repository for citation in answer.citations} == {slugs[2]}
    assert len(searches) == embedding.calls == 1
    assert searches[0].repository_slug == slugs[2]
    assert searches[0].evidence_class is None


def test_inherited_request_preserves_existing_global_supplement(monkeypatch):
    service, _, _, embedding, slugs, searches = _portfolio(monkeypatch)
    answer = service.answer(
        message="Describe the design.",
        locale="en",
        history=(ChatHistoryMessage("user", slugs[2]),),
        client_ip=None,
    )
    assert {citation.repository for citation in answer.citations} == set(slugs[:3])
    assert len(searches) == 2
    assert searches[0].repository_slug == slugs[2]
    assert searches[0].evidence_class is None
    assert searches[1] is None
    assert embedding.calls == 1


@pytest.mark.parametrize(("limit", "guaranteed"), [(1, 1), (4, 2), (8, 4), (20, 4)])
def test_many_projects_bound_searches_and_preserve_global_fill(monkeypatch, limit, guaranteed):
    service, index, _, _, slugs, searches = _portfolio(monkeypatch, count=12)
    index.retrieval_policy["fusion"]["final_context_records"] = limit
    answer = service.answer(message="Describe the design.", locale="en", history=(), client_ip=None)
    assert len(searches) == 1 + guaranteed
    assert {citation.repository for citation in answer.citations} >= set(slugs[:guaranteed])
    assert answer.evidence_count <= limit


def test_owner_assertion_does_not_satisfy_project_reservation(monkeypatch):
    _, index, _, _, slugs, _ = _portfolio(monkeypatch)
    index.records["owner"] = replace(
        index.records[slugs[0]], evidence_id="owner", evidence_class="OWNER_ASSERTION"
    )
    packed = index.pack_context(
        ["owner", *slugs],
        max_context_tokens=10000,
        token_counter=len,
        representative_repository_slugs=slugs,
        max_records=8,
    )
    assert packed.evidence_ids[:4] == slugs
    assert packed.evidence_ids[4:] == ("owner",)
    assert packed.token_count <= 10000
    # Named-project reservations keep their previous owner-assertion treatment.
    named = index.pack_context(
        ["owner", *slugs],
        max_context_tokens=10000,
        token_counter=len,
        required_repository_slugs=(slugs[0],),
    )
    assert named.evidence_ids[0] == "owner"


def test_reservations_select_shorter_complete_sources_within_token_budget(monkeypatch):
    _, index, _, _, slugs, _ = _portfolio(monkeypatch)
    for slug in slugs:
        index.records[f"large-{slug}"] = replace(
            index.records[slug], evidence_id=f"large-{slug}", content="x" * 10000
        )
    packed = index.pack_context(
        [*(f"large-{slug}" for slug in slugs), *slugs],
        max_context_tokens=2000,
        token_counter=len,
        representative_repository_slugs=slugs,
        max_records=8,
    )
    assert packed.evidence_ids == slugs
    assert packed.token_count <= 2000


def test_empty_and_owner_only_projects_never_invent_project_sources(monkeypatch):
    _, index, _, _, slugs, _ = _portfolio(monkeypatch)
    index.records[slugs[0]] = replace(index.records[slugs[0]], evidence_class="OWNER_ASSERTION")
    packed = index.pack_context(
        list(slugs),
        max_context_tokens=10000,
        token_counter=len,
        representative_repository_slugs=(*slugs, "fiction/empty"),
        max_records=8,
    )
    assert packed.evidence_ids[:3] == slugs[1:]
    assert packed.evidence_ids[3:] == slugs[:1]


def test_unnamed_single_topic_keeps_global_top_matches_in_remaining_slots(monkeypatch):
    service, index, _, _, slugs, _ = _portfolio(monkeypatch)
    global_ids = []
    for n in range(6):
        key = f"detail-{n}"
        index.records[key] = replace(index.records[slugs[0]], evidence_id=key)
        global_ids.append(key)
    monkeypatch.setattr(index, "repository_summaries", lambda locale: dict.fromkeys(slugs, ""))

    def candidates(message, *, query_vector, filters=None):
        return [filters.repository_slug] if filters else global_ids.copy()

    monkeypatch.setattr(index, "hybrid_candidates", candidates)
    answer = service.answer(
        message="Describe the input reader.", locale="en", history=(), client_ip=None
    )
    assert answer.evidence_count == 8
    assert {citation.repository for citation in answer.citations} == set(slugs)
    assert global_ids[:5] == [
        citation.evidence_id for citation in answer.citations if citation.evidence_id in global_ids
    ]


def test_unnamed_packing_preserves_repository_cap_when_adding_filtered_candidates(monkeypatch):
    _, index, _, _, slugs, _ = _portfolio(monkeypatch, count=1)
    keys = []
    for n in range(10):
        key = f"detail-{n}"
        index.records[key] = replace(index.records[slugs[0]], evidence_id=key)
        keys.append(key)
    packed = index.pack_context(
        keys,
        max_context_tokens=10000,
        token_counter=len,
        representative_repository_slugs=slugs,
        max_records=8,
    )
    assert packed.evidence_ids == tuple(keys[:6])
    assert packed.token_count <= 10000
