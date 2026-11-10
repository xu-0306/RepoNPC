"""REST/archive snapshots keep bounded topics consistent with index identity."""

import io
import json
import tarfile
from datetime import UTC, datetime

import pytest

from reponpc.admin.batch_resolver import (
    ArchiveSafetyLimits,
    GitHubArchiveSource,
    GitHubHttpResponse,
    GitHubRateLimiter,
    GitHubRESTMetadataResolver,
    RepositorySelection,
    ResolutionBlocker,
)
from reponpc.admin.batch_runtime import SQLiteGitHubResolutionCache
from reponpc.bundles.index_reader import ReadOnlyIndex
from reponpc.bundles.manifest import bundle_id_for
from reponpc.config.models import load_public_config
from reponpc.indexing.index_database import IndexDatabaseBuilder
from reponpc.indexing.pipeline import PARSER_CHUNKER_VERSION
from reponpc.runtime.database import RuntimeDatabase
from tests.integration.test_index_build import (
    FIXTURE_CONFIG,
    FIXTURE_SHA,
    DeterministicEmbeddingProvider,
    _configuration_source,
)

SLUG = "fixture-owner/reponpc-demo"
NOW = datetime(2026, 11, 10, tzinfo=UTC)


class MetadataTransport:
    def __init__(self, topics):
        self.topics = topics
        self.paths = []

    def request(self, **values):
        url = values["url"]
        self.paths.append(url)
        payload = (
            {"sha": FIXTURE_SHA}
            if "/commits/" in url
            else {
                "id": "R_fixture",
                "private": False,
                "archived": False,
                "default_branch": "main",
                "topics": self.topics,
            }
        )
        return GitHubHttpResponse(200, json.dumps(payload).encode(), {})


class ArchiveTransport:
    def stream(self, **_values):
        archive = io.BytesIO()
        with tarfile.open(fileobj=archive, mode="w:gz") as handle:
            content = b"# Demo\nA delivery service.\n"
            entry = tarfile.TarInfo("repo-sha/README.md")
            entry.size = len(content)
            handle.addfile(entry, io.BytesIO(content))
        yield archive.getvalue()


def test_rest_topics_accept_twenty_distinct_sixty_four_character_values():
    topics = [str(n).zfill(64) for n in range(20)]
    resolver = GitHubRESTMetadataResolver(
        transport=MetadataTransport(topics), limiter=GitHubRateLimiter(now=lambda: NOW)
    )
    result = resolver.resolve_all(selections=(RepositorySelection(SLUG),))
    assert result.blockers == ()
    assert result.repositories[0].topics == tuple(topics)


def test_rest_topics_reach_archive_index_and_identity_with_lossy_cache(tmp_path):
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    cache = SQLiteGitHubResolutionCache(database, now=lambda: NOW)
    transport = MetadataTransport(["delivery-routing-topic", "delivery-routing-topic"])
    limiter = GitHubRateLimiter(now=lambda: NOW)
    resolver = GitHubRESTMetadataResolver(transport=transport, limiter=limiter, cache=cache)
    selection = RepositorySelection(SLUG)
    cold = resolver.resolve_all(selections=(selection,)).repositories[0]
    assert cold.topics == ("delivery-routing-topic",)
    hint = cache.metadata(SLUG)
    assert hint is not None and hint.topics == ()
    # Both exact and partial cache hits omit optional GitHub metadata by design.
    warm = resolver.resolve_all(selections=(selection,)).repositories[0]
    partial = resolver.resolve_all(selections=(RepositorySelection(SLUG, ref="main"),))
    assert warm.topics == partial.repositories[0].topics == ()
    assert len(transport.paths) == 3

    source = GitHubArchiveSource(
        transport=ArchiveTransport(),
        limiter=limiter,
        staging_root=tmp_path / "archives",
        limits=ArchiveSafetyLimits(4096, 4096, 10, 4096),
    )
    provider = DeterministicEmbeddingProvider()
    identities = []
    for n, resolved in enumerate((cold, warm, warm)):
        snapshot = source.fetch(repository=resolved)
        assert snapshot.topics == resolved.topics
        identity = bundle_id_for(
            built_at=NOW,
            configuration_bytes=FIXTURE_CONFIG.read_bytes(),
            repositories=((snapshot.slug, snapshot.commit_sha),),
            embedding=provider.identity(),
            parser_chunker_version=PARSER_CHUNKER_VERSION,
            repository_topics=((snapshot.slug, snapshot.topics),),
        )
        identities.append(identity)
        built = IndexDatabaseBuilder(provider).build(
            config=load_public_config(FIXTURE_CONFIG),
            configuration_source=_configuration_source(),
            repositories=(snapshot,),
            output_path=tmp_path / str(n) / "index.sqlite",
        )
        reader = ReadOnlyIndex.open(built.database_path, expected_embedding=provider.identity())
        try:
            matches = reader.lexical_candidates("delivery-routing-topic", limit=30)
            topics = [reader.evidence(key).metadata.get("github_topics") for key in matches]
            if snapshot.topics:
                assert ["delivery-routing-topic"] in topics
            else:
                assert not any(topics)
        finally:
            reader.close()
    assert identities[0] != identities[1]
    assert identities[1] == identities[2]


@pytest.mark.parametrize("topics", [None, "topic", [42], [""], ["x" * 65], ["x"] * 21])
def test_invalid_rest_topics_are_rejected_before_commit_or_cache(tmp_path, topics):
    database = RuntimeDatabase(tmp_path / "runtime")
    database.initialize()
    cache = SQLiteGitHubResolutionCache(database, now=lambda: NOW)
    transport = MetadataTransport(topics)
    resolver = GitHubRESTMetadataResolver(
        transport=transport, limiter=GitHubRateLimiter(now=lambda: NOW), cache=cache
    )
    selection = RepositorySelection(SLUG)
    result = resolver.resolve_all(selections=(selection,))
    assert result.repositories == ()
    assert result.blockers == (ResolutionBlocker(SLUG, "NOT_FOUND"),)
    assert transport.paths == [f"https://api.github.com/repos/{SLUG}"]
    assert cache.metadata(SLUG) is None
    assert cache.resolved(selection) is None
