from __future__ import annotations

import io
import json
import os
import tarfile
from urllib.parse import parse_qs, urlsplit

import pytest

from reponpc.admin.batch_resolver import (
    ArchiveSafetyLimits,
    BatchCapacity,
    BatchResolverError,
    GitHubArchiveSource,
    GitHubHttpResponse,
    GitHubRateLimiter,
    GitHubRESTMetadataResolver,
)
from reponpc.admin.batches import BatchStageGates
from reponpc.admin.local_publication import LocalArchiveResolver
from reponpc.indexing.github import GitHubSourceResolver, SourceResolutionError
from reponpc.indexing.github_publish_cache import (
    GitHubPublishCache,
    GitHubPublishCacheMiss,
    github_publish_cache_key,
)

SLUG = "fixture/demo"
SHA = "a" * 40
CHANGED_SHA = "b" * 40


def archive_bytes(path: str = "demo/README.md") -> bytes:
    archive = io.BytesIO()
    with tarfile.open(fileobj=archive, mode="w:gz") as tar:
        payload = b"# Fixture\n"
        entry = tarfile.TarInfo(path)
        entry.size = len(payload)
        tar.addfile(entry, io.BytesIO(payload))
    return archive.getvalue()


class GitHub:
    def __init__(self):
        self.calls = []
        self.sha = SHA
        self.stars = 1
        self.default_branch = "main"
        self.private = False
        self.archive = archive_bytes()
        self.commits_available = True
        self.contributors = [{"login": "fixture"}, {"login": "teammate"}]

    def request(self, *, url, **_kwargs):
        path = urlsplit(url).path
        self.calls.append(path)
        payload = (
            {"sha": self.sha}
            if "/commits/" in path
            else {
                "id": 1,
                "private": self.private,
                "archived": False,
                "default_branch": self.default_branch,
                "stargazers_count": self.stars,
            }
        )
        return GitHubHttpResponse(200, json.dumps(payload).encode(), {})

    def stream(self, *, archive_url, **_kwargs):
        self.calls.append(urlsplit(archive_url).path)
        yield self.archive

    def participation_transport(self, path, **_kwargs):
        self.calls.append(path)
        query = parse_qs(urlsplit(path).query)
        if "/contributors?" in path:
            return self.contributors, {}
        if not self.commits_available:
            raise SourceResolutionError("github_request_failed")
        if query["author"] != ["fixture"]:
            return [], {}
        sha = query["sha"][0]
        author = {"login": "fixture"}
        commit = {"author": {"date": "2026-01-01T00:00:00Z"}}
        if "page" in query:
            return [{"sha": "c" * 40, "author": author, "commit": commit}], {}
        url = f"https://api.github.com/repositories/1/commits?{urlsplit(path).query}"
        headers = {"Link": f'<{url}&page=2>; rel="next", <{url}&page=47>; rel="last"'}
        return [{"sha": sha, "author": author, "commit": commit}], headers


def resolvers(tmp_path, github, cache):
    limiter = GitHubRateLimiter()
    archives = GitHubArchiveSource(
        transport=github,
        limiter=limiter,
        staging_root=tmp_path / "stage",
        limits=ArchiveSafetyLimits(1024 * 1024, 1024 * 1024, 10, 1024),
    )
    return LocalArchiveResolver(
        GitHubRESTMetadataResolver(transport=github, limiter=limiter),
        archives,
        BatchStageGates(BatchCapacity(1, 1, 1, 1, 1)),
        cache=cache,
    )


def archive_key(sha=SHA):
    return github_publish_cache_key("archive-v1", SLUG, "1", sha)


def test_republish_reuses_sha_reads_and_refreshes_mutable_data(tmp_path, monkeypatch):
    github = GitHub()
    monkeypatch.setattr(
        GitHubSourceResolver,
        "_request_json_with_headers",
        lambda _self, path, **kwargs: github.participation_transport(path, **kwargs),
    )
    root = tmp_path / "cache"

    def publish(login="fixture"):
        github.calls.clear()
        cache = GitHubPublishCache(root)
        snapshot = resolvers(tmp_path, github, cache).resolve(slug=SLUG, ref=None)
        participation = GitHubSourceResolver(participation_cache=cache).participation(
            slug=SLUG, pinned_sha=snapshot.commit_sha, github_login=login
        )
        return snapshot, participation

    base = f"/repos/{SLUG}"
    commits = f"{base}/commits?author=fixture&sha={SHA}&per_page=1"
    contributors = f"{base}/contributors?per_page=2"
    first, first_participation = publish()
    assert first.blobs[0].content == b"# Fixture\n"
    assert first_participation.first_commit.sha == "c" * 40
    assert first_participation.last_commit.sha == SHA
    assert first_participation.other_contributors_visible is True
    key = github_publish_cache_key(
        "participation-v1", "https://api.github.com", base, SHA, "fixture"
    )
    cache = GitHubPublishCache(root)
    assert json.loads(b"".join(cache.chunks(key, max_bytes=1024))) == [
        {"sha": "c" * 40, "month": "2026-01"},
        {"sha": SHA, "month": "2026-01"},
    ]
    assert github.calls == [
        base,
        f"{base}/commits/main",
        f"{base}/tarball/{SHA}",
        commits,
        commits + "&page=47",
        contributors,
    ]

    github.stars = 17
    github.default_branch = "next"
    github.contributors = [{"login": "fixture"}]
    second, second_participation = publish()
    assert second.blobs == first.blobs
    assert second.stars == 17
    assert second.default_branch == "next"
    assert second_participation.first_commit == first_participation.first_commit
    assert second_participation.last_commit == first_participation.last_commit
    assert second_participation.other_contributors_visible is False
    assert github.calls == [base, f"{base}/commits/next", contributors]

    _, other = publish("teammate")
    assert other.has_visible_commits is False
    assert other.first_commit is None and other.last_commit is None
    assert github.calls == [
        base,
        f"{base}/commits/next",
        f"{base}/commits?author=teammate&sha={SHA}&per_page=1",
        contributors,
    ]

    github.sha = CHANGED_SHA
    third, third_participation = publish()
    assert third.commit_sha == CHANGED_SHA
    assert third_participation.last_commit.sha == CHANGED_SHA
    assert len(github.calls) == 6
    assert f"{base}/tarball/{CHANGED_SHA}" in github.calls
    assert f"{base}/commits?author=fixture&sha={CHANGED_SHA}&per_page=1" in github.calls

    github.private = True
    with pytest.raises(BatchResolverError) as rejected:
        publish()
    assert rejected.value.code == "NOT_FOUND"
    assert github.calls == [base]


def test_failed_participation_is_retried(tmp_path, monkeypatch):
    github = GitHub()
    github.commits_available = False
    monkeypatch.setattr(
        GitHubSourceResolver,
        "_request_json_with_headers",
        lambda _self, path, **kwargs: github.participation_transport(path, **kwargs),
    )
    resolver = GitHubSourceResolver(participation_cache=GitHubPublishCache(tmp_path))
    arguments = {"slug": SLUG, "pinned_sha": SHA, "github_login": "fixture"}
    assert resolver.participation(**arguments).has_visible_commits is None
    github.commits_available = True
    assert resolver.participation(**arguments).has_visible_commits is True


def test_corrupt_cached_archive_downloads_again(tmp_path):
    github = GitHub()
    root = tmp_path / "cache"
    resolver = resolvers(tmp_path, github, GitHubPublishCache(root))
    fresh = resolver.resolve(slug=SLUG, ref=None)
    entry = root / f"{archive_key()}.entry"
    original = entry.read_bytes()
    entry.write_bytes(original[:-1] + bytes([original[-1] ^ 1]))
    github.calls.clear()
    assert resolver.resolve(slug=SLUG, ref=None) == fresh
    assert github.calls[-1] == f"/repos/{SLUG}/tarball/{SHA}"
    assert entry.read_bytes() == original
    assert list((tmp_path / "stage").iterdir()) == []


def test_archive_cache_evicts_the_oldest_entry_at_its_byte_cap(tmp_path):
    content = archive_bytes()
    entry_size = len(content) + 32
    cache = GitHubPublishCache(tmp_path, max_bytes=entry_size * 2)
    keys = [archive_key(sha) for sha in (SHA, CHANGED_SHA, "c" * 40)]
    for index, key in enumerate(keys):
        cache.store(key, io.BytesIO(content), size=len(content))
        os.utime(tmp_path / f"{key}.entry", (index + 1, index + 1))
    with pytest.raises(GitHubPublishCacheMiss):
        list(cache.chunks(keys[0], max_bytes=len(content)))
    assert sum(entry.stat().st_size for entry in tmp_path.iterdir()) == entry_size * 2
    for key in keys[1:]:
        assert b"".join(cache.chunks(key, max_bytes=len(content))) == content


@pytest.mark.parametrize("cached", [False, True])
def test_archive_safety_rejects_path_traversal_identically(tmp_path, cached):
    github = GitHub()
    github.archive = archive_bytes("demo/../escape.txt")
    root = tmp_path / "cache"
    cache = GitHubPublishCache(root)
    if cached:
        cache.store(archive_key(), io.BytesIO(github.archive), size=len(github.archive))
    resolver = resolvers(tmp_path, github, cache)
    with pytest.raises(BatchResolverError) as rejected:
        resolver.resolve(slug=SLUG, ref=None)
    assert rejected.value.code == "ARCHIVE_UNSAFE"
    assert (f"/repos/{SLUG}/tarball/{SHA}" in github.calls) is not cached
    assert list((tmp_path / "stage").iterdir()) == []
    assert not (tmp_path / "escape.txt").exists()
