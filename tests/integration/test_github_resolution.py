"""P2 source resolver tests through its real ref/tree/blob assembly path."""

from __future__ import annotations

import base64
import io
import time
from datetime import UTC, datetime, timedelta
from types import MappingProxyType
from urllib.error import HTTPError

import pytest

from reponpc.admin.batch_resolver import DEFAULT_GITHUB_SAFETY_RESERVE, GitHubRateLimiter
from reponpc.indexing.exclusions import SourceEntryKind
from reponpc.indexing.github import GitHubSourceResolver, SourceResolutionError, _last_page

SHA = "b" * 40
BLOB_SHA = "c" * 40


@pytest.mark.parametrize(
    "topics", [["topic-original", "topic-original"], ["x"] * 21, [42], "topic"]
)
def test_resolver_retains_bounded_raw_topics_for_search(monkeypatch, topics):
    requests = []

    def get(_self, path):
        requests.append(path)
        if "/commits/" in path:
            return {"sha": SHA}
        if "/git/trees/" in path:
            return {"truncated": False, "tree": []}
        return {
            "default_branch": "main",
            "html_url": "https://github.com/fixture/demo",
            "topics": topics,
        }

    monkeypatch.setattr(GitHubSourceResolver, "_get_json", get)
    if topics == ["topic-original", "topic-original"]:
        assert GitHubSourceResolver().resolve(slug="fixture/demo", ref=None).topics == (
            "topic-original",
        )
    else:
        with pytest.raises(SourceResolutionError) as error:
            GitHubSourceResolver().resolve(slug="fixture/demo", ref=None)
        assert error.value.code == "github_repository_invalid"
        assert requests == ["/repos/fixture/demo"]


def _linked_commit(sha: str, month: str, login: str = "octocat") -> dict[str, object]:
    return {
        "sha": sha,
        "author": {"login": login},
        "commit": {"author": {"date": f"{month}-02T12:00:00Z"}},
    }


@pytest.mark.parametrize("slug", ["team/demo", "fork-owner/demo-fork"])
@pytest.mark.parametrize("numeric_path, page", [(False, 12), (True, 47)])
def test_participation_uses_pinned_sha_and_last_page_without_counts(
    monkeypatch, slug: str, numeric_path: bool, page: int
) -> None:
    paths: list[str] = []
    latest = _linked_commit("c" * 40, "2026-08")
    earliest = _linked_commit("d" * 40, "2024-02")

    def fetch_latest(_self, path: str, **_kwargs):
        paths.append(path)
        repository_path = "/repositories/1413275953" if numeric_path else f"/repos/{slug}"
        url = f"https://api.github.com{repository_path}/commits?author=octocat&sha={SHA}&per_page=1"
        link = f'<{url}&page={page}>; rel="last"'
        if numeric_path:
            link = f'<{url}&page=2>; rel="next", {link}'
        assert _last_page(link, "https://api.github.com", path) == page
        return [latest], {"Link": link}

    def fetch_other(_self, path: str, **_kwargs):
        paths.append(path)
        if path.endswith(f"&page={page}"):
            return [earliest]
        return [{"login": "octocat"}, {"login": "teammate"}]

    monkeypatch.setattr(GitHubSourceResolver, "_request_json_with_headers", fetch_latest)
    monkeypatch.setattr(GitHubSourceResolver, "_request_json", fetch_other)
    monkeypatch.setattr(GitHubSourceResolver, "_get_json_list", fetch_other)
    fact = GitHubSourceResolver().participation(slug=slug, pinned_sha=SHA, github_login="octocat")

    assert fact.is_repository_owner is False
    assert fact.has_visible_commits is True
    assert fact.first_commit is not None and fact.first_commit.month == "2024-02"
    assert fact.last_commit is not None and fact.last_commit.month == "2026-08"
    assert fact.first_commit.sha == earliest["sha"]
    assert fact.last_commit.sha == latest["sha"]
    assert fact.other_contributors_visible is True
    assert paths == [
        f"/repos/{slug}/commits?author=octocat&sha={SHA}&per_page=1",
        f"/repos/{slug}/commits?author=octocat&sha={SHA}&per_page=1&page={page}",
        f"/repos/{slug}/contributors?per_page=2",
    ]


def test_participation_empty_commits_and_unlinked_email_stay_distinct(monkeypatch) -> None:
    monkeypatch.setattr(
        GitHubSourceResolver, "_request_json_with_headers", lambda *_args, **_kwargs: ([], {})
    )
    monkeypatch.setattr(GitHubSourceResolver, "_get_json_list", lambda *_args, **_kwargs: [])
    resolver = GitHubSourceResolver()
    empty = resolver.participation(slug="octocat/demo", pinned_sha=SHA, github_login="octocat")
    assert empty.is_repository_owner is True
    assert empty.has_visible_commits is False
    assert empty.first_commit is empty.last_commit is None
    assert empty.other_contributors_visible is False

    monkeypatch.setattr(
        GitHubSourceResolver, "_get_json_list", lambda *_args, **_kwargs: [{"login": None}]
    )
    malformed = resolver.participation(slug="octocat/demo", pinned_sha=SHA, github_login="octocat")
    assert malformed.other_contributors_visible is None

    monkeypatch.setattr(
        GitHubSourceResolver,
        "_request_json_with_headers",
        lambda *_args, **_kwargs: (
            [{"sha": SHA, "author": None, "commit": {"author": {"date": "2025-01-01T00:00:00Z"}}}],
            {},
        ),
    )
    unlinked = resolver.participation(slug="octocat/demo", pinned_sha=SHA, github_login="octocat")
    assert unlinked.has_visible_commits is None
    assert unlinked.first_commit is unlinked.last_commit is None


def test_participation_rejects_untrusted_pagination_link(monkeypatch) -> None:
    monkeypatch.setattr(
        GitHubSourceResolver,
        "_request_json_with_headers",
        lambda *_args, **_kwargs: (
            [_linked_commit("c" * 40, "2026-08")],
            {"Link": '<https://untrusted.example/commits?page=2>; rel="last"'},
        ),
    )
    monkeypatch.setattr(GitHubSourceResolver, "_get_json_list", lambda *_args, **_kwargs: [])
    fact = GitHubSourceResolver().participation(
        slug="octocat/demo", pinned_sha=SHA, github_login="octocat"
    )
    assert fact.has_visible_commits is None
    assert fact.first_commit is fact.last_commit is None


@pytest.mark.parametrize(
    ("origin", "path", "page_and_suffix"),
    [
        ("https://untrusted.example", "/repositories/1413275953/commits", "47"),
        ("http://api.github.com", "/repositories/1413275953/commits", "47"),
        ("https://api.github.com", "/repositories/1413275953/commits", "47&extra=1"),
        ("https://api.github.com", "/repositories/1413275953/commits", "47&extra="),
        ("https://api.github.com", "/repositories/not-a-number/commits", "47"),
        ("https://api.github.com", "/repositories/1413275953/contributors", "47"),
        ("https://api.github.com", "/repositories/1413275953/commits", "47#fragment"),
        ("https://api.github.com", "/repositories/1413275953/commits", "0"),
        ("https://api.github.com", "/repositories/1413275953/commits", "1000001"),
    ],
)
def test_last_page_rejects_invalid_numeric_links(origin, path, page_and_suffix) -> None:
    query = f"author=octocat&sha={SHA}&per_page=1"
    link = f'<{origin}{path}?{query}&page={page_and_suffix}>; rel="last"'
    with pytest.raises(SourceResolutionError) as error:
        _last_page(link, "https://api.github.com", f"/repos/octocat/demo/commits?{query}")
    assert error.value.code == "github_response_invalid"


def test_participation_without_calculable_last_page_is_unavailable(monkeypatch) -> None:
    monkeypatch.setattr(
        GitHubSourceResolver,
        "_request_json_with_headers",
        lambda *_args, **_kwargs: (
            [_linked_commit("c" * 40, "2026-08")],
            {"Link": '<https://api.github.com/repos/octocat/demo/commits?page=2>; rel="next"'},
        ),
    )
    monkeypatch.setattr(GitHubSourceResolver, "_get_json_list", lambda *_args, **_kwargs: [])
    fact = GitHubSourceResolver().participation(
        slug="octocat/demo", pinned_sha=SHA, github_login="octocat"
    )
    assert fact.has_visible_commits is None
    assert fact.first_commit is fact.last_commit is None


@pytest.mark.parametrize("code", ["github_rate_limited", "github_request_failed"])
def test_participation_failed_requests_are_unavailable(monkeypatch, code: str) -> None:
    def unavailable(*_args, **_kwargs):
        raise SourceResolutionError(code)

    monkeypatch.setattr(GitHubSourceResolver, "_request_json_with_headers", unavailable)
    monkeypatch.setattr(GitHubSourceResolver, "_get_json_list", unavailable)
    fact = GitHubSourceResolver().participation(
        slug="octocat/demo", pinned_sha=SHA, github_login="octocat"
    )
    assert fact.has_visible_commits is None
    assert fact.other_contributors_visible is None
    assert fact.first_commit is fact.last_commit is None


@pytest.mark.parametrize("status", [403, 429, 500])
def test_participation_http_failures_do_not_become_zero(monkeypatch, status: int) -> None:
    class Opener:
        def open(self, request, **_kwargs):
            raise HTTPError(request.full_url, status, "failure", {}, io.BytesIO(b"{}"))

    monkeypatch.setattr("reponpc.indexing.github.build_opener", lambda *_args: Opener())
    fact = GitHubSourceResolver().participation(
        slug="octocat/demo", pinned_sha=SHA, github_login="octocat"
    )
    assert fact.has_visible_commits is None
    assert fact.other_contributors_visible is None


def test_participation_bounds_each_request_and_does_not_swallow_cancellation(monkeypatch):
    calls = []
    cancelled = [False]
    deadline = time.monotonic() + 10

    def bounded(_self, path, **kwargs):
        assert kwargs["deadline"] == deadline
        assert kwargs["cancel_requested"]() is False
        calls.append(path)
        cancelled[0] = True
        raise SourceResolutionError("github_cancelled")

    monkeypatch.setattr(GitHubSourceResolver, "_request_json_with_headers", bounded)
    with pytest.raises(SourceResolutionError) as error:
        GitHubSourceResolver().participation(
            slug="octocat/demo",
            pinned_sha=SHA,
            github_login="octocat",
            cancel_requested=lambda: cancelled[0],
            deadline=deadline,
        )
    assert error.value.code == "github_cancelled"
    assert len(calls) == 1


def test_resolver_pins_default_branch_and_preserves_non_regular_tree_entries(monkeypatch) -> None:
    calls: list[str] = []
    responses = {
        "/repos/fixture-owner/demo": {
            "default_branch": "main",
            "html_url": "https://github.com/fixture-owner/demo",
        },
        "/repos/fixture-owner/demo/commits/main": {"sha": SHA},
        f"/repos/fixture-owner/demo/git/trees/{SHA}?recursive=1": {
            "truncated": False,
            "tree": [
                {"path": "src/link", "mode": "120000", "type": "blob", "size": 4},
                {
                    "path": "src/main.py",
                    "mode": "100644",
                    "type": "blob",
                    "size": 12,
                    "sha": BLOB_SHA,
                },
                {"path": "vendor/sub", "mode": "160000", "type": "commit", "size": 0},
            ],
        },
        f"/repos/fixture-owner/demo/git/blobs/{BLOB_SHA}": {
            "encoding": "base64",
            "content": base64.b64encode(b"print('ok')\n").decode("ascii"),
        },
    }

    def fake_get_json(_self, path: str):
        calls.append(path)
        return responses[path]

    monkeypatch.setattr(GitHubSourceResolver, "_get_json", fake_get_json)
    resolver = GitHubSourceResolver()
    resolved = resolver.resolve(slug="fixture-owner/demo", ref=None)

    assert resolved.commit_sha == SHA
    assert resolved.default_branch == "main"
    assert [blob.path for blob in resolved.blobs] == ["src/link", "src/main.py", "vendor/sub"]
    assert [blob.entry_kind for blob in resolved.blobs] == [
        SourceEntryKind.SYMLINK,
        SourceEntryKind.REGULAR_FILE,
        SourceEntryKind.SUBMODULE,
    ]
    assert resolved.blobs[1].content == b"print('ok')\n"
    assert calls[1].endswith("/commits/main")


@pytest.mark.parametrize(
    ("api_base_url", "code"),
    [
        ("http://api.github.com", "value_error"),
        ("https://untrusted.example", "value_error"),
    ],
)
def test_resolver_rejects_non_allowlisted_or_non_https_api_base(
    api_base_url: str, code: str
) -> None:
    assert code == "value_error"
    with pytest.raises(ValueError):
        GitHubSourceResolver(api_base_url=api_base_url)


def test_resolver_rejects_bad_blob_size_without_leaking_blob_content(monkeypatch) -> None:
    def fake_get_json(_self, path: str):
        if path.endswith("/commits/main"):
            return {"sha": SHA}
        if "/git/trees/" in path:
            return {
                "truncated": False,
                "tree": [
                    {
                        "path": "src/main.py",
                        "mode": "100644",
                        "type": "blob",
                        "size": 2,
                        "sha": BLOB_SHA,
                    }
                ],
            }
        if path.endswith(f"/git/blobs/{BLOB_SHA}"):
            return {"encoding": "base64", "content": base64.b64encode(b"wrong").decode("ascii")}
        return {"default_branch": "main", "html_url": "https://github.com/fixture-owner/demo"}

    monkeypatch.setattr(GitHubSourceResolver, "_get_json", fake_get_json)
    with pytest.raises(SourceResolutionError) as error:
        GitHubSourceResolver().resolve(slug="fixture-owner/demo", ref="main")
    assert error.value.code == "github_blob_size_mismatch"
    assert "wrong" not in str(error.value)


def test_resolver_applies_a_hard_response_byte_limit_before_json_parsing(monkeypatch) -> None:
    class Response:
        status = 200
        headers = MappingProxyType({})

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def geturl(self) -> str:
            return "https://api.github.com/oversized"

        def read(self, amount: int) -> bytes:
            assert amount == 17
            return b"x" * amount

    class Opener:
        def open(self, *_args, **_kwargs):
            return Response()

    monkeypatch.setattr("reponpc.indexing.github.build_opener", lambda *_args: Opener())
    resolver = GitHubSourceResolver(max_response_bytes=16)

    with pytest.raises(SourceResolutionError) as error:
        resolver._get_json("/oversized")
    assert error.value.code == "github_response_too_large"


def test_production_discovery_request_is_anonymous_and_versioned(monkeypatch) -> None:
    requests = []

    class Response:
        status = 200

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def geturl(self) -> str:
            return "https://api.github.com/repos/owner/repository"

        def read(self, _amount: int) -> bytes:
            return b"{}"

    class Opener:
        def open(self, request, **_kwargs):
            requests.append(request)
            return Response()

    monkeypatch.setattr("reponpc.indexing.github.build_opener", lambda *_args: Opener())

    GitHubSourceResolver()._get_json("/repos/owner/repository")

    headers = {key.casefold(): value for key, value in requests[0].header_items()}
    assert headers["accept"] == "application/vnd.github+json"
    assert headers["user-agent"] == "RepoNPC/0.2.1"
    assert headers["x-github-api-version"] == "2022-11-28"
    assert "authorization" not in headers


def test_production_discovery_updates_and_honors_the_shared_rate_budget(monkeypatch) -> None:
    now = datetime(2026, 9, 9, tzinfo=UTC)
    reset = now + timedelta(hours=1)
    requests = []

    class Response:
        status = 200
        headers = MappingProxyType(
            {
                "X-RateLimit-Resource": "core",
                "X-RateLimit-Limit": "60",
                "X-RateLimit-Remaining": str(DEFAULT_GITHUB_SAFETY_RESERVE - 1),
                "X-RateLimit-Reset": str(int(reset.timestamp())),
            }
        )

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def geturl(self) -> str:
            return "https://api.github.com/repos/owner/repository"

        def read(self, _amount: int) -> bytes:
            return b"{}"

    class Opener:
        def open(self, request, **_kwargs):
            requests.append(request)
            return Response()

    monkeypatch.setattr("reponpc.indexing.github.build_opener", lambda *_args: Opener())
    limiter = GitHubRateLimiter(now=lambda: now)
    resolver = GitHubSourceResolver(rate_limiter=limiter)

    resolver._get_json("/repos/owner/repository")
    budget, _secondary = limiter.snapshot()
    assert budget.remaining == DEFAULT_GITHUB_SAFETY_RESERVE - 1

    with pytest.raises(SourceResolutionError) as blocked:
        resolver._get_json("/repos/owner/another")
    assert blocked.value.code == "github_rate_limited"
    assert blocked.value.retry_after_seconds == 3600
    assert len(requests) == 1


@pytest.mark.parametrize(
    "readme_error,image_error,profile_status,image_status",
    [
        (None, None, "ready", "ready"),
        ("github_not_found", None, "missing_readme", "ready"),
        (None, "github_not_found", "ready", "missing"),
        ("github_request_failed", "github_request_failed", "unavailable", "unavailable"),
    ],
)
def test_profile_card_uses_real_branch_and_distinguishes_failures(
    monkeypatch, readme_error, image_error, profile_status, image_status
):
    calls = []

    def get_json(_self, path):
        calls.append(path)
        if path == "/repos/visitor/visitor":
            return {
                "full_name": "visitor/visitor",
                "name": "visitor",
                "default_branch": "profile/v2",
                "html_url": "https://github.com/visitor/visitor",
                "private": False,
                "fork": False,
                "archived": False,
            }
        name = "README.md" if "README.md" in path else "reponpc-card.gif"
        error = readme_error if name == "README.md" else image_error
        if error:
            raise SourceResolutionError(error)
        return {"type": "file", "path": name}

    monkeypatch.setattr(GitHubSourceResolver, "_get_json", get_json)
    result = GitHubSourceResolver().profile_card_metadata(
        account="visitor", filename="reponpc-card.gif"
    )
    assert result["profile_status"] == profile_status
    assert result["image_status"] == image_status
    assert all("ref=profile%2Fv2" in path for path in calls[1:])
    if not readme_error:
        assert (
            result["readme_url"] == "https://github.com/visitor/visitor/edit/profile%2Fv2/README.md"
        )


@pytest.mark.parametrize(
    "error,status", [("github_not_found", "missing"), ("github_rate_limited", "unavailable")]
)
def test_profile_card_does_not_call_read_failure_missing(monkeypatch, error, status):
    def fail(*args):
        raise SourceResolutionError(error)

    monkeypatch.setattr(GitHubSourceResolver, "_get_json", fail)
    result = GitHubSourceResolver().profile_card_metadata(
        account="visitor", filename="reponpc-card.gif"
    )
    assert result["profile_status"] == status
    assert result["image_status"] == "unchecked"
