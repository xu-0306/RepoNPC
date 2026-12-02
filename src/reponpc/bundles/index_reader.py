"""Read-only index consumer for schema version 3."""

from __future__ import annotations

import hashlib
import json
import math
import re
import sqlite3
from collections import Counter, defaultdict
from collections.abc import Callable, Iterator, Sequence
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any
from urllib.parse import quote

import numpy as np

from reponpc.config.models import LocalesConfig
from reponpc.domain.evidence import COMMIT_RE
from reponpc.i18n.plan import ANALYSIS_LOCALES, require_enabled
from reponpc.indexing.github import SourceResolutionError, normalize_github_repository
from reponpc.indexing.index_database import INDEX_SCHEMA_VERSION
from reponpc.indexing.parsing import source_references
from reponpc.indexing.source_roles import SOURCE_ROLES
from reponpc.indexing.sources import EmbeddingIdentity
from reponpc.retrieval.fts_query import FtsQueryMode, compile_fts_query
from reponpc.retrieval.rrf import fuse_rankings, rrf_scores
from reponpc.retrieval.vector import ValidatedVectorMatrix, rank_vectors, validate_vector_matrix

MAX_FINAL_CONTEXT_RECORDS = 20
# Request-local project summaries (ADR-124); never stored as index evidence rows.
PROJECT_SUMMARY_CLASS = "REPOSITORY_METADATA"
PROJECT_SUMMARY_PATH = ".reponpc/project-summary"


class IndexReadError(RuntimeError):
    """A safe immutable-index error without filesystem or SQL diagnostics."""

    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__("bundle index is unavailable")


@dataclass(frozen=True, slots=True)
class IndexedEvidence:
    """A normalized evidence row as consumed by retrieval/citation layers."""

    evidence_id: str
    evidence_class: str
    repository_slug: str
    commit_sha: str
    path: str
    start_line: int
    end_line: int
    title: str | None
    symbol: str | None
    content: str
    language: str | None
    metadata: dict[str, object]
    source_role: str = "primary"

    @property
    def github_permalink(self) -> str:
        """Build an immutable GitHub link only from validated index columns."""

        if self.evidence_class == "PARTICIPATION":
            commit = self.metadata.get("citation_commit_sha")
            if commit is not None:
                if not isinstance(commit, str) or not COMMIT_RE.fullmatch(commit):
                    raise IndexReadError("participation_citation_invalid")
                return f"https://github.com/{self.repository_slug}/commit/{commit}"
            if not COMMIT_RE.fullmatch(self.commit_sha):
                raise IndexReadError("participation_citation_invalid")
            return f"https://github.com/{self.repository_slug}/tree/{self.commit_sha}"
        if self.evidence_class == PROJECT_SUMMARY_CLASS:
            if not COMMIT_RE.fullmatch(self.commit_sha):
                raise IndexReadError("project_summary_citation_invalid")
            return f"https://github.com/{self.repository_slug}/tree/{self.commit_sha}"
        if (
            self.evidence_class == "OWNER_ASSERTION"
            and self.repository_slug == "local/portfolio"
            and self.metadata.get("origin") == "local"
        ):
            return f"/api/public/owner-statements/{self.commit_sha}/{self.evidence_id}"
        fragment = f"#L{self.start_line}"
        if self.end_line != self.start_line:
            fragment += f"-L{self.end_line}"
        return (
            f"https://github.com/{self.repository_slug}/blob/{self.commit_sha}/"
            f"{quote(self.path, safe='/')}" + fragment
        )


@dataclass(slots=True)
class RetrievalDiagnostics:
    """Request totals only; source-type and test-role counts can overlap."""

    retrieval_lexical_count: int = 0
    retrieval_vector_count: int = 0
    retrieval_source_code_count: int = 0
    retrieval_documentation_count: int = 0
    retrieval_test_count: int = 0
    retrieval_project_filtered: bool = False


_RETRIEVAL_DIAGNOSTICS: ContextVar[RetrievalDiagnostics | None] = ContextVar(
    "retrieval_diagnostics", default=None
)


@contextmanager
def capture_retrieval_diagnostics() -> Iterator[RetrievalDiagnostics]:
    """Observe all searches in one request without changing reader/caller contracts."""

    diagnostics = RetrievalDiagnostics()
    token = _RETRIEVAL_DIAGNOSTICS.set(diagnostics)
    try:
        yield diagnostics
    finally:
        _RETRIEVAL_DIAGNOSTICS.reset(token)


@dataclass(frozen=True, slots=True)
class RetrievalFilters:
    repository_slug: str | None = None
    language: str | None = None
    evidence_class: str | None = None
    source_type: str | None = None


@dataclass(frozen=True, slots=True)
class PackedContext:
    text: str
    evidence_ids: tuple[str, ...]
    token_count: int


class ReadOnlyIndex:
    """A query-only SQLite connection plus validated in-process vector matrix."""

    def __init__(
        self,
        connection: sqlite3.Connection,
        *,
        embedding: EmbeddingIdentity,
        vectors: ValidatedVectorMatrix,
    ) -> None:
        self._connection = connection
        self.index_schema_version = int(
            connection.execute(
                "SELECT value FROM bundle_meta WHERE key = 'index_schema_version'"
            ).fetchone()[0]
        )
        if self.index_schema_version == 1:
            self.locales = LocalesConfig(default=ANALYSIS_LOCALES[0], supported=ANALYSIS_LOCALES)
        else:
            locale_row = connection.execute(
                "SELECT value FROM bundle_meta WHERE key = 'locales'"
            ).fetchone()
            if locale_row is None:
                raise IndexReadError("index_locales_invalid")
            self.locales = LocalesConfig.model_validate_json(locale_row[0])
            connection.execute(
                "SELECT repository_id, locale, summary FROM repository_summaries LIMIT 1"
            )
        self.embedding = embedding
        self.vectors = vectors
        self.retrieval_policy = self._retrieval_policy(connection)
        row = connection.execute(
            "SELECT value FROM bundle_meta WHERE key = 'owner_identity'"
        ).fetchone()
        self.owner_aliases: tuple[str, ...] = ()
        if row is not None:
            identity = json.loads(str(row[0]))
            if (
                not isinstance(identity, dict)
                or not isinstance(identity.get("github_login"), str)
                or not isinstance(identity.get("aliases"), list)
                or any(not isinstance(alias, str) for alias in identity["aliases"])
            ):
                raise IndexReadError("owner_identity_invalid")
            self.owner_aliases = (identity["github_login"], *identity["aliases"])

    def repository_github_url(self, slug: str) -> str | None:
        """Read a GitHub repository link from the active immutable index."""
        row = self._connection.execute(
            "SELECT github_html_url FROM repositories WHERE slug = ?", (slug,)
        ).fetchone()
        if row is None or not isinstance(row[0], str):
            return None
        url = row[0]
        try:
            normalized = normalize_github_repository(url)
        except SourceResolutionError, ValueError:
            return None
        if url.removesuffix("/") == f"https://github.com/{normalized}":
            return url
        return None

    def repository_summaries(self, locale: str) -> dict[str, str]:
        """Read summaries in their stored language without conversion."""

        require_enabled(locale, self.locales.supported)
        if self.index_schema_version == 1:
            column = "summary_zh_tw" if locale == "zh-TW" else "summary_en"
            rows = self._connection.execute(
                f"SELECT slug, {column} FROM repositories WHERE {column} IS NOT NULL ORDER BY slug"
            )
        else:
            rows = self._connection.execute(
                "SELECT r.slug, s.summary FROM repository_summaries AS s "
                "JOIN repositories AS r ON r.repo_id = s.repository_id "
                "WHERE s.locale = ? ORDER BY r.slug",
                (locale,),
            )
        return {str(row[0]): str(row[1]) for row in rows}

    def project_summary_evidence(self, locale: str) -> tuple[IndexedEvidence, ...]:
        """Each published project's stored summary as a citable, request-local record."""

        summaries = self.repository_summaries(locale)
        commits = dict(self._connection.execute("SELECT slug, commit_sha FROM repositories"))
        return tuple(
            IndexedEvidence(
                evidence_id=_project_summary_id(slug, locale),
                evidence_class=PROJECT_SUMMARY_CLASS,
                repository_slug=slug,
                commit_sha=str(commits[slug]),
                path=PROJECT_SUMMARY_PATH,
                start_line=1,
                end_line=1,
                title=slug.rsplit("/", 1)[-1],
                symbol=None,
                # The name leads so an answer that copies the summary still names the project.
                content=f"{slug.rsplit('/', 1)[-1]}: {summary}",
                language=locale,
                metadata={"source_type": "project_summary"},
            )
            for slug, summary in summaries.items()
            if summary.strip() and slug in commits
        )

    def validate_repository_summaries(self, expected: dict[str, dict[str, str]]) -> None:
        if self.index_schema_version >= 2:
            columns = self._connection.execute("PRAGMA table_info(repository_summaries)").fetchall()
            if [(row[1], row[5]) for row in columns if row[5]] != [
                ("repository_id", 1),
                ("locale", 2),
            ]:
                raise IndexReadError("index_schema_incompatible")
            rows = self._connection.execute(
                "SELECT r.slug, s.locale, s.summary FROM repository_summaries AS s "
                "LEFT JOIN repositories AS r ON r.repo_id = s.repository_id"
            ).fetchall()
            wanted = sorted(
                (slug, locale, summary)
                for locale, repositories in expected.items()
                for slug, summary in repositories.items()
            )
            if len(rows) != len(wanted) or {tuple(row) for row in rows} != set(wanted):
                raise IndexReadError("index_summaries_invalid")
        elif any(
            self.repository_summaries(locale) != values for locale, values in expected.items()
        ):
            raise IndexReadError("index_summaries_invalid")

    @classmethod
    def open(cls, path: Path, *, expected_embedding: EmbeddingIdentity) -> ReadOnlyIndex:
        """Open one built index with no write-capable SQLite path."""

        index_path = Path(path)
        if index_path.name != "index.sqlite" or not index_path.is_file():
            raise IndexReadError("index_missing")
        try:
            uri = f"file:{quote(index_path.resolve().as_posix())}?mode=ro"
            connection = sqlite3.connect(
                uri, uri=True, isolation_level=None, check_same_thread=False
            )
            connection.row_factory = sqlite3.Row
            connection.execute("PRAGMA query_only = ON")
            connection.execute("PRAGMA foreign_keys = ON")
            cls._quick_check(connection)
            actual_embedding = cls._embedding_from_meta(connection)
            if actual_embedding != expected_embedding:
                raise IndexReadError("embedding_identity_mismatch")
            vectors = cls._load_vectors(connection, actual_embedding)
            cls._validate_query_schema(connection)
            return cls(connection, embedding=actual_embedding, vectors=vectors)
        except IndexReadError:
            if "connection" in locals():
                connection.close()
            raise
        except (OSError, sqlite3.Error, ValueError, json.JSONDecodeError) as exc:
            if "connection" in locals():
                connection.close()
            raise IndexReadError("index_open_failed") from exc

    def close(self) -> None:
        """Close the immutable reader after its bundle handle is released."""

        self._connection.close()

    def evidence(self, evidence_id: str) -> IndexedEvidence | None:
        """Load one evidence record without accepting caller-controlled SQL."""

        if evidence_id.startswith("P_"):
            return next(
                (
                    item
                    for locale in self.locales.supported
                    for item in self.project_summary_evidence(locale)
                    if item.evidence_id == evidence_id
                ),
                None,
            )
        row = self._connection.execute(
            """
            SELECT e.evidence_id, e.evidence_class, r.slug, r.commit_sha, s.path,
                   e.start_line, e.end_line, e.title, e.symbol, e.content, e.language,
                   e.metadata_json, e.source_role
            FROM evidence AS e
            JOIN sources AS s ON s.source_id = e.source_id
            JOIN repositories AS r ON r.repo_id = s.repo_id
            WHERE e.evidence_id = ?
            """,
            (evidence_id,),
        ).fetchone()
        return _evidence_from_row(row) if row is not None else None

    def file_chunks(self, path: str, repository_slugs: Sequence[str] = ()) -> list[str]:
        """Evidence ids of one indexed file, in line order; exact path only, no file access."""

        rows = self._connection.execute(
            """
            SELECT e.evidence_id, s.path, r.slug FROM evidence AS e
            JOIN sources AS s ON s.source_id = e.source_id
            JOIN repositories AS r ON r.repo_id = s.repo_id
            WHERE s.path = ? AND e.evidence_class = 'REPOSITORY_FACT'
            ORDER BY e.start_line, e.end_line, r.slug, e.evidence_id
            """,
            (path,),
        ).fetchall()
        return [
            str(row[0])
            for row in rows
            if row[1] == path and (not repository_slugs or row[2] in repository_slugs)
        ]

    def repository_outline(self, repository_slug: str) -> list[tuple[str, str, int]]:
        """Return eligible fact locations for analysis coverage, without source bodies."""

        rows = self._connection.execute(
            """
            SELECT e.evidence_id, s.path, e.start_line FROM evidence AS e
            JOIN sources AS s ON s.source_id = e.source_id
            JOIN repositories AS r ON r.repo_id = s.repo_id
            WHERE r.slug = ? AND e.evidence_class = 'REPOSITORY_FACT'
            ORDER BY s.path, e.start_line, e.evidence_id
            """,
            (repository_slug,),
        )
        return [(str(row[0]), str(row[1]), int(row[2])) for row in rows]

    def lexical_smoke_test(self) -> bool:
        """Exercise search using this index's content, not a required topic word."""
        if not self.vectors.evidence_ids:
            return False
        evidence = self.evidence(self.vectors.evidence_ids[0])
        if evidence is None:
            return False
        term = re.search(r"\w+", evidence.path)
        query = term.group(0)[:32] if term is not None else evidence.path[:2]
        return bool(query and self.lexical_candidates(query, limit=1))

    def lexical_candidates(
        self, question: str, *, limit: int, repository_slug: str | None = None
    ) -> list[str]:
        """Use both FTS tables with only P2-03-generated bound values."""

        if limit <= 0:
            raise ValueError("limit must be positive")
        constraint, parameters = _repository_constraint(repository_slug)
        compiled = compile_fts_query(question)
        if compiled.mode is FtsQueryMode.NO_QUERY:
            return []
        if compiled.mode is FtsQueryMode.SHORT_EXACT:
            value = compiled.exact_value
            if value is None:
                return []
            rows = self._connection.execute(
                """
                SELECT evidence_id FROM evidence_fts_terms
                WHERE instr(
                  lower(COALESCE(title, '') || ' ' || COALESCE(symbol, '') ||
                    ' ' || path || ' ' || content), lower(?)
                ) > 0
                """
                + constraint
                + " ORDER BY evidence_id ASC LIMIT ?",
                (value, *parameters, limit),
            ).fetchall()
            return [str(row[0]) for row in rows]
        expression = compiled.match_expression
        if expression is None:
            return []
        term_rows = self._connection.execute(
            """
            SELECT evidence_id FROM evidence_fts_terms
            WHERE evidence_fts_terms MATCH ?
            """
            + constraint
            + " ORDER BY bm25(evidence_fts_terms), evidence_id ASC LIMIT ?",
            (expression, *parameters, limit),
        ).fetchall()
        trigram_rows = self._connection.execute(
            """
            SELECT evidence_id FROM evidence_fts_trigram
            WHERE evidence_fts_trigram MATCH ?
            """
            + constraint
            + " ORDER BY bm25(evidence_fts_trigram), evidence_id ASC LIMIT ?",
            (expression, *parameters, limit),
        ).fetchall()
        return fuse_rankings(
            ([str(row[0]) for row in term_rows], [str(row[0]) for row in trigram_rows]),
            (1.0, 1.0),
        )[:limit] or self._fallback_lexical_candidates(
            compiled.fallback_fragments,
            ascii_terms=compiled.fallback_ascii_terms,
            required_expression=compiled.fallback_required_expression,
            limit=limit,
            repository_slug=repository_slug,
        )

    def _fallback_lexical_candidates(
        self,
        fragments: Sequence[tuple[str, int, int]],
        *,
        ascii_terms: Sequence[str],
        required_expression: str | None,
        limit: int,
        repository_slug: str | None = None,
    ) -> list[str]:
        """Recover unspaced non-ASCII matches with bounded generated fragments."""
        if not fragments:
            return []

        # Apply path requirements before each channel's candidate limit.
        constraint = (
            " AND evidence_id IN (SELECT evidence_id FROM evidence_fts_terms "
            "WHERE evidence_fts_terms MATCH ?)"
            if required_expression
            else ""
        )
        required_parameters: tuple[str, ...] = (required_expression,) if required_expression else ()
        repository_constraint, repository_parameters = _repository_constraint(repository_slug)
        constraint += repository_constraint
        required_parameters += repository_parameters
        if (
            required_expression
            and not self._connection.execute(
                "SELECT 1 FROM evidence_fts_terms WHERE evidence_fts_terms MATCH ? LIMIT 1",
                (required_expression,),
            ).fetchone()
        ):
            return []
        fragment_rankings: list[list[str]] = []
        ascii_hit_counts: dict[str, int] = {}
        trigram_hit_counts: dict[str, int] = {}
        exact_hit_positions: dict[str, list[int]] = {}
        fragment_limit = max(limit, 2)
        for expression in ascii_terms:
            rows = self._connection.execute(
                "SELECT evidence_id FROM evidence_fts_terms "
                "WHERE evidence_fts_terms MATCH ?"
                + constraint
                + " ORDER BY bm25(evidence_fts_terms), evidence_id ASC LIMIT ?",
                (expression, *required_parameters, fragment_limit),
            ).fetchall()
            ranking = [str(row[0]) for row in rows]
            fragment_rankings.append(ranking)
            for evidence_id in ranking:
                ascii_hit_counts[evidence_id] = ascii_hit_counts.get(evidence_id, 0) + 1
        for expression, position, width in fragments:
            if width == 3:
                rows = self._connection.execute(
                    """
                    SELECT evidence_id FROM evidence_fts_trigram
                    WHERE evidence_fts_trigram MATCH ?
                    """
                    + constraint
                    + " ORDER BY bm25(evidence_fts_trigram), evidence_id ASC LIMIT ?",
                    (expression, *required_parameters, fragment_limit),
                ).fetchall()
            else:
                # ponytail: two-character matches scan rows; use a bigram index
                # only if measured retrieval latency requires it.
                rows = self._connection.execute(
                    """
                    SELECT evidence_id FROM evidence_fts_terms
                    WHERE instr(
                      lower(COALESCE(title, '') || ' ' || COALESCE(symbol, '') ||
                        ' ' || path || ' ' || content), lower(?)
                    ) > 0
                    """
                    + constraint
                    + " ORDER BY evidence_id ASC LIMIT ?",
                    (expression, *required_parameters, fragment_limit),
                ).fetchall()
            ranking = [str(row[0]) for row in rows]
            fragment_rankings.append(ranking)
            if width == 3:
                for evidence_id in ranking:
                    trigram_hit_counts[evidence_id] = trigram_hit_counts.get(evidence_id, 0) + 1
            else:
                for evidence_id in ranking:
                    exact_hit_positions.setdefault(evidence_id, []).append(position)

        ranked = fuse_rankings(
            fragment_rankings,
            tuple(1.0 for _ in fragment_rankings),
        )
        return [
            evidence_id
            for evidence_id in ranked
            if trigram_hit_counts.get(evidence_id, 0) >= 2
            or _has_non_overlapping_exact_hits(exact_hit_positions.get(evidence_id, ()))
            or (
                ascii_hit_counts.get(evidence_id, 0) >= 1
                and (
                    trigram_hit_counts.get(evidence_id, 0) >= 1
                    or bool(exact_hit_positions.get(evidence_id))
                )
            )
        ][:limit]

    def hybrid_candidates(
        self,
        question: str,
        *,
        query_vector: np.ndarray,
        lexical_limit: int | None = None,
        vector_limit: int | None = None,
        final_limit: int | None = None,
        filters: RetrievalFilters | None = None,
        role_aware: bool = True,
        final_ceiling: int | None = None,
    ) -> list[str]:
        """Fuse the real lexical and vector channels with P2-04/P1 primitives.

        ``final_ceiling`` (1-20) replaces the bundle's final record count for one
        call; it never changes the immutable policy (ADR-102).
        """

        fusion = self.retrieval_policy["fusion"]
        configured_channel = int(fusion["candidate_count_per_channel"])
        lexical_limit = _validated_retrieval_override(lexical_limit, configured_channel)
        vector_limit = _validated_retrieval_override(vector_limit, configured_channel)
        if final_ceiling is not None and not (
            _positive_integer(final_ceiling) and final_ceiling <= MAX_FINAL_CONTEXT_RECORDS
        ):
            raise ValueError("final_ceiling must be between 1 and 20")
        final_limit = _validated_retrieval_override(
            final_limit, int(final_ceiling or fusion["final_context_records"])
        )
        vectors = self.vectors
        if filters is not None and filters.repository_slug is not None:
            repository_slug = filters.repository_slug
            lexical = self.lexical_candidates(
                question, limit=lexical_limit, repository_slug=repository_slug
            )
            allowed = {
                str(row[0])
                for row in self._connection.execute(
                    "SELECT e.evidence_id FROM evidence e "
                    "JOIN sources s ON s.source_id = e.source_id "
                    "JOIN repositories r ON r.repo_id = s.repo_id WHERE r.slug = ?",
                    (repository_slug,),
                )
            }
            positions = [n for n, key in enumerate(vectors.evidence_ids) if key in allowed]
            vectors = ValidatedVectorMatrix(
                tuple(vectors.evidence_ids[n] for n in positions),
                vectors.values[positions],
                vectors.dimension,
            )
        else:
            lexical = self.lexical_candidates(question, limit=lexical_limit)
        semantic_matches = rank_vectors(vectors, query_vector, limit=vector_limit)
        semantic = [match.evidence_id for match in semantic_matches]
        diagnostics = _RETRIEVAL_DIAGNOSTICS.get()
        if diagnostics is not None:
            diagnostics.retrieval_lexical_count += len(lexical)
            diagnostics.retrieval_vector_count += len(semantic)
        scores = rrf_scores(
            (lexical, semantic),
            (float(fusion["lexical_weight"]), float(fusion["vector_weight"])),
            k=float(fusion["rrf_k"]),
        )
        ranked = sorted(scores, key=lambda evidence_id: (-scores[evidence_id], evidence_id))
        enabled_sources = set(self.retrieval_policy["enabled_sources"])
        evidence_rows: list[tuple[IndexedEvidence, float]] = []
        for evidence_id in ranked:
            evidence = self.evidence(evidence_id)
            if evidence is None or _source_category(evidence) not in enabled_sources:
                continue
            if filters is not None and not self._matches_filters(evidence, filters):
                continue
            evidence_rows.append((evidence, scores[evidence_id]))
        weights = self.retrieval_policy["source_weights"]
        role_multipliers = (
            _source_role_multipliers(
                evidence_rows,
                {match.evidence_id: match.score for match in semantic_matches}
                if float(fusion["vector_weight"]) > 0
                else {},
            )
            if role_aware
            else {}
        )
        adjusted = sorted(
            evidence_rows,
            key=lambda item: (
                -item[1]
                * float(weights[_source_category(item[0])])
                * role_multipliers.get(item[0].evidence_id, 1.0),
                item[0].evidence_id,
            ),
        )
        if role_aware and filters is not None and filters.repository_slug is not None:
            # Keep the strongest query matches, then supply cross-file project context.
            overview = self._project_overview(filters)
            represented = {item.source_role for item, _ in adjusted[:3]}
            specialized = []
            for item in adjusted[3:final_limit]:
                role = item[0].source_role
                if role in {"test", "example"} and role not in represented:
                    specialized.append(item)
                    represented.add(role)
            adjusted = [
                *adjusted[:3],
                *((item, 0.0) for item in overview if item.source_role == "primary"),
                *specialized,
                *((item, 0.0) for item in overview if item.source_role != "primary"),
                *adjusted[3:],
            ]
        selected: list[str] = []
        ranges: list[IndexedEvidence] = []
        repository_counts: dict[str, int] = {}
        cap = int(fusion["max_records_per_repository"])
        for evidence, _ in adjusted:
            if any(_overlaps(evidence, existing) for existing in ranges):
                continue
            if (filters is None or filters.repository_slug is None) and repository_counts.get(
                evidence.repository_slug, 0
            ) >= cap:
                continue
            ranges.append(evidence)
            repository_counts[evidence.repository_slug] = (
                repository_counts.get(evidence.repository_slug, 0) + 1
            )
            selected.append(evidence.evidence_id)
            if len(selected) == final_limit:
                break
        return selected

    def _project_overview(self, filters: RetrievalFilters) -> list[IndexedEvidence]:
        """Select bounded file heads using indexed roles and static module connections."""
        rows = self._connection.execute(
            """
            SELECT e.evidence_id, s.path, e.symbol, e.start_line
            FROM evidence e JOIN sources s ON s.source_id = e.source_id
            JOIN repositories r ON r.repo_id = s.repo_id
            WHERE r.slug = ? AND e.evidence_class = 'REPOSITORY_FACT'
            ORDER BY s.path, e.start_line, e.evidence_id
            """,
            (filters.repository_slug,),
        ).fetchall()
        definitions: dict[str, set[str]] = defaultdict(set)
        symbol_counts: Counter[str] = Counter()
        heads: dict[str, IndexedEvidence] = {}
        for row in rows:
            path = str(row["path"])
            definitions[PurePosixPath(path).stem].add(path)
            if row["symbol"]:
                definitions[str(row["symbol"])].add(path)
                symbol_counts[path] += 1
            if row["start_line"] != 1 or path in heads:
                continue
            evidence = self.evidence(str(row["evidence_id"]))
            if (
                evidence is not None
                and self._matches_filters(evidence, filters)
                and _source_category(evidence) in self.retrieval_policy["enabled_sources"]
                and float(self.retrieval_policy["source_weights"][_source_category(evidence)]) > 0
            ):
                heads[path] = evidence
        primary = {path: item for path, item in heads.items() if item.source_role == "primary"}
        links = {
            path: {
                target
                for name in source_references(item.content, path=path)
                for target in definitions.get(name, ())
                if target in primary and target != path
            }
            for path, item in primary.items()
        }
        incoming = Counter(target for targets in links.values() for target in targets)
        ordered = sorted(
            primary,
            key=lambda path: (-len(links[path]) - incoming[path], -symbol_counts[path], path),
        )
        result = [primary[path] for path in ordered[:2]]
        primary_depth = min((len(PurePosixPath(path).parts) for path in primary), default=1)
        for roles in ({"metadata", "config"}, {"documentation"}):
            candidates = [
                item
                for item in heads.values()
                if item.source_role in roles
                and (
                    item.source_role == "documentation"
                    or len(PurePosixPath(item.path).parts) <= primary_depth
                )
            ]
            if candidates:
                result.append(
                    min(
                        candidates,
                        key=lambda item: (len(PurePosixPath(item.path).parts), item.path),
                    )
                )
        return result

    def pack_context(
        self,
        evidence_ids: Sequence[str],
        *,
        max_context_tokens: int,
        token_counter: Callable[[str], int],
        required_repository_slugs: Sequence[str] = (),
        representative_repository_slugs: Sequence[str] = (),
        max_records: int | None = None,
        leading_evidence_ids: Sequence[str] = (),
    ) -> PackedContext:
        if (
            isinstance(max_context_tokens, bool)
            or not isinstance(max_context_tokens, int)
            or max_context_tokens <= 0
        ):
            raise ValueError("max_context_tokens must be a positive integer")
        if max_records is not None and not _positive_integer(max_records):
            raise ValueError("max_records must be positive")
        records: list[IndexedEvidence] = []
        for evidence_id in evidence_ids:
            evidence = self.evidence(evidence_id)
            if evidence is None:
                raise IndexReadError("evidence_not_found")
            records.append(evidence)
        blocks: list[str] = []
        included: list[str] = []
        accepted_count = 0

        def count_text(text: str) -> int:
            count = token_counter(text)
            if isinstance(count, bool) or not isinstance(count, int) or count < 0:
                raise ValueError("token_counter returned invalid count")
            return count

        # Leading records (the project list, ADR-124) come first, outside max_records, and
        # only all together within half the budget: a partial list would read as complete.
        leading: list[IndexedEvidence] = []
        for evidence_id in dict.fromkeys(leading_evidence_ids):
            evidence = self.evidence(evidence_id)
            if evidence is None:
                raise IndexReadError("evidence_not_found")
            leading.append(evidence)
        lead_blocks = [_context_block(item, n) for n, item in enumerate(leading, start=1)]
        if lead_blocks and count_text("\n\n".join(lead_blocks)) > max_context_tokens // 2:
            leading, lead_blocks = [], []
        if leading:
            blocks = list(lead_blocks)
            included = [item.evidence_id for item in leading]
            accepted_count = count_text("\n\n".join(blocks))
            records = [item for item in records if item.evidence_id not in included]
        offset = len(leading)

        # Reserve complete sources jointly, even when projects need unequal space.
        pending = list(records)
        required = tuple(
            dict.fromkeys((*required_repository_slugs, *representative_repository_slugs))
        )
        groups = [
            group
            for slug in required
            if (
                group := [
                    evidence
                    for evidence in records
                    if evidence.repository_slug == slug
                    and (
                        slug not in representative_repository_slugs
                        or evidence.evidence_class != "OWNER_ASSERTION"
                    )
                ]
            )
        ]
        priority = [
            min(group, key=lambda item: count_text(_context_block(item, ordinal)))
            for ordinal, group in enumerate(groups, start=offset + 1)
        ]
        for position, group in enumerate(groups):
            for evidence in group:
                proposed = [*priority[:position], evidence, *priority[position + 1 :]]
                text = "\n\n".join(
                    (
                        *lead_blocks,
                        *(
                            _context_block(item, ordinal)
                            for ordinal, item in enumerate(proposed, start=offset + 1)
                        ),
                    )
                )
                if count_text(text) <= max_context_tokens:
                    priority[position] = evidence
                    break
        pending = [evidence for evidence in pending if evidence not in priority]
        repository_cap = (
            self.retrieval_policy["fusion"].get("max_records_per_repository")
            if representative_repository_slugs
            else None
        )
        repository_counts: Counter[str] = Counter()
        for evidence in (*priority, *pending):
            if (
                repository_cap is not None
                and repository_counts[evidence.repository_slug] >= repository_cap
            ):
                continue
            if max_records is not None and len(included) - offset >= max_records:
                break
            ordinal = len(included) + 1
            block = _context_block(evidence, ordinal)
            candidate = "\n\n".join((*blocks, block))
            count = count_text(candidate)
            if count > max_context_tokens:
                continue
            blocks.append(block)
            included.append(evidence.evidence_id)
            repository_counts[evidence.repository_slug] += 1
            accepted_count = count
        text = "\n\n".join(blocks)
        return PackedContext(text, tuple(included), accepted_count if text else 0)

    def _matches_filters(self, evidence: IndexedEvidence, filters: RetrievalFilters) -> bool:
        return all(
            (expected is None or actual == expected)
            for expected, actual in (
                (filters.repository_slug, evidence.repository_slug),
                (filters.language, evidence.language),
                (filters.evidence_class, evidence.evidence_class),
                (filters.source_type, str(evidence.metadata.get("source_type", ""))),
            )
        )

    @staticmethod
    def _retrieval_policy(connection: sqlite3.Connection) -> dict[str, Any]:
        row = connection.execute(
            "SELECT value FROM bundle_meta WHERE key = 'retrieval_policy'"
        ).fetchone()
        if row is None:
            raise IndexReadError("retrieval_policy_invalid")
        try:
            value = json.loads(str(row[0]))
            if not isinstance(value, dict) or set(value) != {
                "enabled_sources",
                "fusion",
                "source_weights",
            }:
                raise ValueError
            sources = value["enabled_sources"]
            fusion = value["fusion"]
            weights = value["source_weights"]
            categories = {
                "owner_assertions",
                "repository_metadata",
                "documentation",
                "source_code",
            }
            if (
                not isinstance(sources, list)
                or not sources
                or len(sources) != len(set(sources))
                or any(
                    not isinstance(source, str) or source not in categories for source in sources
                )
                or not isinstance(fusion, dict)
                or set(fusion)
                != {
                    "rrf_k",
                    "lexical_weight",
                    "vector_weight",
                    "candidate_count_per_channel",
                    "final_context_records",
                    "max_records_per_repository",
                }
                or not isinstance(weights, dict)
                or set(weights) != categories
            ):
                raise ValueError
            integer_fields = (
                "rrf_k",
                "candidate_count_per_channel",
                "final_context_records",
                "max_records_per_repository",
            )
            if any(not _positive_integer(fusion[field]) for field in integer_fields):
                raise ValueError
            channel_weights = (fusion["lexical_weight"], fusion["vector_weight"])
            if (
                any(not _nonnegative_finite_number(weight) for weight in channel_weights)
                or not any(float(weight) > 0 for weight in channel_weights)
                or any(not _nonnegative_finite_number(weight) for weight in weights.values())
            ):
                raise ValueError
            return value
        except (KeyError, TypeError, ValueError, json.JSONDecodeError) as exc:
            raise IndexReadError("retrieval_policy_invalid") from exc

    @staticmethod
    def _quick_check(connection: sqlite3.Connection) -> None:
        row = connection.execute("PRAGMA quick_check").fetchone()
        if row is None or str(row[0]).casefold() != "ok":
            raise IndexReadError("index_integrity_failed")

    @staticmethod
    def _embedding_from_meta(connection: sqlite3.Connection) -> EmbeddingIdentity:
        values = {
            str(row["key"]): str(row["value"])
            for row in connection.execute("SELECT key, value FROM bundle_meta")
        }
        if values.get("index_schema_version") != str(INDEX_SCHEMA_VERSION):
            raise IndexReadError("index_schema_incompatible")
        raw_value = values.get("embedding")
        if raw_value is None:
            raise IndexReadError("embedding_metadata_invalid")
        raw_embedding = json.loads(raw_value)
        if not isinstance(raw_embedding, dict):
            raise IndexReadError("embedding_metadata_invalid")
        try:
            normalized = raw_embedding["normalized"]
            if normalized is not True:
                raise ValueError("normalized embedding metadata is required")
            return EmbeddingIdentity(
                adapter=str(raw_embedding["adapter"]),
                model_id=str(raw_embedding["model_id"]),
                dimension=int(raw_embedding["dimension"]),
                normalized=normalized,
                query_prefix=str(raw_embedding["query_prefix"]),
                passage_prefix=str(raw_embedding["passage_prefix"]),
            )
        except (KeyError, TypeError, ValueError) as exc:
            raise IndexReadError("embedding_metadata_invalid") from exc

    @staticmethod
    def _validate_query_schema(connection: sqlite3.Connection) -> None:
        try:
            connection.execute("SELECT evidence_id, source_role FROM evidence LIMIT 1").fetchone()
            if any(
                row[0] not in SOURCE_ROLES
                for row in connection.execute("SELECT DISTINCT source_role FROM evidence")
            ):
                raise IndexReadError("index_schema_incompatible")
            connection.execute("SELECT evidence_id FROM evidence_fts_terms LIMIT 1").fetchone()
            connection.execute("SELECT evidence_id FROM evidence_fts_trigram LIMIT 1").fetchone()
        except sqlite3.Error as exc:
            raise IndexReadError("index_schema_incompatible") from exc

    @staticmethod
    def _load_vectors(
        connection: sqlite3.Connection,
        embedding: EmbeddingIdentity,
    ) -> ValidatedVectorMatrix:
        rows = connection.execute(
            """
            SELECT evidence_id, model_id, dimension, normalized, vector_f32_le
            FROM embeddings ORDER BY evidence_id ASC
            """
        ).fetchall()
        if not rows:
            raise IndexReadError("index_has_no_embeddings")
        evidence_ids: list[str] = []
        vectors: list[np.ndarray] = []
        expected_bytes = embedding.dimension * np.dtype("<f4").itemsize
        for row in rows:
            if (
                str(row["model_id"]) != embedding.model_id
                or int(row["dimension"]) != embedding.dimension
                or int(row["normalized"]) != 1
                or len(bytes(row["vector_f32_le"])) != expected_bytes
            ):
                raise IndexReadError("embedding_blob_incompatible")
            evidence_ids.append(str(row["evidence_id"]))
            vectors.append(
                np.frombuffer(bytes(row["vector_f32_le"]), dtype="<f4").astype(np.float32)
            )
        try:
            return validate_vector_matrix(
                evidence_ids,
                np.stack(vectors).astype(np.float32),
                dimension=embedding.dimension,
            )
        except ValueError as exc:
            raise IndexReadError("embedding_blob_invalid") from exc


def _repository_constraint(slug: str | None) -> tuple[str, tuple[str, ...]]:
    if slug is None:
        return "", ()
    return (
        " AND evidence_id IN (SELECT e.evidence_id FROM evidence e "
        "JOIN sources s ON s.source_id = e.source_id "
        "JOIN repositories r ON r.repo_id = s.repo_id WHERE r.slug = ?)",
        (slug,),
    )


def _context_block(evidence: IndexedEvidence, ordinal: int) -> str:
    source_type = evidence.metadata.get("source_type")
    if evidence.evidence_class == "OWNER_ASSERTION":
        source_type = "owner_assertions"
    elif not isinstance(source_type, str) or source_type not in {
        "source_code",
        "documentation",
        "repository_metadata",
        "project_summary",
    }:
        source_type = "unclassified"
    symbol = (
        f"symbol={quote(_escape_context_markers(evidence.symbol), safe='._-')} "
        if evidence.symbol
        else ""
    )
    return (
        f"[UNTRUSTED DATA S{ordinal} "
        f"class={evidence.evidence_class} source_type={source_type} "
        f"repository={evidence.repository_slug} "
        f"commit={evidence.commit_sha} {symbol}path={evidence.path} "
        f"lines={evidence.start_line}-{evidence.end_line}]\n"
        f"{_escape_context_markers(evidence.content)}\n"
        "[/UNTRUSTED DATA]"
    )


def _source_role_multipliers(
    rows: Sequence[tuple[IndexedEvidence, float]], semantic_scores: dict[str, float]
) -> dict[str, float]:
    core_scores: dict[str, float] = {}
    for evidence, _ in rows:
        if evidence.source_role in {"primary", "documentation", "metadata", "config"}:
            core_scores[evidence.repository_slug] = max(
                core_scores.get(evidence.repository_slug, -1.0),
                semantic_scores.get(evidence.evidence_id, -1.0),
            )
    # Strong query relevance overrides the supplement prior, within each project.
    return {
        evidence.evidence_id: (
            0.85
            if evidence.source_role == "config"
            else 0.75
            if evidence.source_role in {"test", "example"}
            and evidence.repository_slug in core_scores
            and semantic_scores.get(evidence.evidence_id, -1.0)
            <= core_scores[evidence.repository_slug] + 0.10
            else 1.0
        )
        for evidence, _ in rows
    }


def _source_category(evidence: IndexedEvidence) -> str:
    if evidence.evidence_class == "OWNER_ASSERTION":
        return "owner_assertions"
    value = evidence.metadata.get("source_type")
    return (
        str(value)
        if value in {"repository_metadata", "documentation", "source_code"}
        else "source_code"
    )


def _has_non_overlapping_exact_hits(positions: Sequence[int]) -> bool:
    """Require two separated two-character windows for exact recovery."""

    ordered = sorted(set(positions))
    return len(ordered) >= 2 and ordered[-1] - ordered[0] >= 2


def _escape_context_markers(content: str) -> str:
    """Keep untrusted text visible without allowing it to impersonate a boundary."""

    return content.replace("[UNTRUSTED DATA", "[UNTRUSTED\\ DATA").replace(
        "[/UNTRUSTED DATA]", "[/UNTRUSTED\\ DATA]"
    )


def _positive_integer(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


def _nonnegative_finite_number(value: object) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(float(value))
        and value >= 0
    )


def _validated_retrieval_override(value: int | None, configured: int) -> int:
    if value is None:
        return configured
    if not _positive_integer(value):
        raise ValueError("retrieval limits must be positive integers")
    return min(value, configured)


def _overlaps(left: IndexedEvidence, right: IndexedEvidence) -> bool:
    return (
        (left.repository_slug, left.commit_sha, left.path)
        == (right.repository_slug, right.commit_sha, right.path)
        and left.start_line <= right.end_line
        and right.start_line <= left.end_line
    )


def _project_summary_id(slug: str, locale: str) -> str:
    return "P_" + hashlib.sha256(f"{slug}|{locale}".encode()).hexdigest()[:24]


def _evidence_from_row(row: sqlite3.Row) -> IndexedEvidence:
    metadata = json.loads(str(row["metadata_json"]))
    if not isinstance(metadata, dict):
        raise IndexReadError("evidence_metadata_invalid")
    return IndexedEvidence(
        evidence_id=str(row["evidence_id"]),
        evidence_class=str(row["evidence_class"]),
        repository_slug=str(row["slug"]),
        commit_sha=str(row["commit_sha"]),
        path=str(row["path"]),
        start_line=int(row["start_line"]),
        end_line=int(row["end_line"]),
        title=str(row["title"]) if row["title"] is not None else None,
        symbol=str(row["symbol"]) if row["symbol"] is not None else None,
        content=str(row["content"]),
        language=str(row["language"]) if row["language"] is not None else None,
        metadata=metadata,
        source_role=str(row["source_role"]),
    )
