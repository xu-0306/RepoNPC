"""Transactional SQLite owner for mutable RepoNPC runtime state."""

from __future__ import annotations

import sqlite3
import threading
import uuid
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import ClassVar, Final

DEFAULT_BUSY_TIMEOUT_MS: Final = 5_000


class RuntimeDatabaseError(RuntimeError):
    """A safe runtime-storage failure without database internals in its text."""

    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__("runtime storage is unavailable")


@dataclass(frozen=True, slots=True)
class Migration:
    """One all-or-nothing runtime schema revision."""

    version: int
    name: str
    statements: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class BundleRuntimeState:
    """Safe mutable activation state; IDs and ETags are never secret values."""

    active_bundle_id: str | None
    previous_bundle_id: str | None
    pinned_bundle_id: str | None
    manifest_etag: str | None
    last_checked_at: str | None


MIGRATIONS: Final[tuple[Migration, ...]] = (
    Migration(
        version=1,
        name="runtime-foundation",
        statements=(
            """
            CREATE TABLE admin_sessions (
                session_hash TEXT PRIMARY KEY
                    CHECK(length(session_hash) = 64 AND session_hash NOT GLOB '*[^0-9a-f]*'),
                csrf_hash TEXT NOT NULL
                    CHECK(length(csrf_hash) = 64 AND csrf_hash NOT GLOB '*[^0-9a-f]*'),
                created_at TEXT NOT NULL,
                last_seen_at TEXT NOT NULL,
                idle_expires_at TEXT NOT NULL,
                absolute_expires_at TEXT NOT NULL,
                session_epoch INTEGER NOT NULL,
                revoked_at TEXT
            )
            """,
            """
            CREATE TABLE rate_buckets (
                ip_hmac TEXT NOT NULL
                    CHECK(length(ip_hmac) = 64 AND ip_hmac NOT GLOB '*[^0-9a-f]*'),
                bucket_started_at TEXT NOT NULL,
                capacity INTEGER NOT NULL,
                remaining_tokens REAL NOT NULL,
                expires_at TEXT NOT NULL,
                PRIMARY KEY (ip_hmac, bucket_started_at)
            )
            """,
            """
            CREATE TABLE daily_usage (
                usage_date TEXT PRIMARY KEY,
                accepted_count INTEGER NOT NULL,
                input_token_count INTEGER,
                output_token_count INTEGER,
                estimated_cost_micros INTEGER
            )
            """,
            """
            CREATE TABLE bundle_state (
                state_key TEXT PRIMARY KEY,
                active_bundle_id TEXT,
                previous_bundle_id TEXT,
                pinned_bundle_id TEXT,
                manifest_etag TEXT,
                last_checked_at TEXT,
                safe_update_error TEXT
            )
            """,
            """
            CREATE TABLE admin_audit (
                audit_id INTEGER PRIMARY KEY,
                occurred_at TEXT NOT NULL,
                action TEXT NOT NULL,
                target_path TEXT,
                result_commit_sha TEXT,
                request_id TEXT NOT NULL,
                outcome TEXT NOT NULL,
                session_hash TEXT REFERENCES admin_sessions(session_hash)
            )
            """,
            "CREATE INDEX admin_audit_occurred_at_idx ON admin_audit(occurred_at)",
            "CREATE INDEX rate_buckets_expiry_idx ON rate_buckets(expires_at)",
        ),
    ),
    Migration(
        version=2,
        name="admin-auth-state",
        statements=(
            """
            CREATE TABLE admin_state (
                state_key TEXT PRIMARY KEY,
                session_epoch INTEGER NOT NULL CHECK(session_epoch >= 0)
            )
            """,
            "INSERT INTO admin_state(state_key, session_epoch) VALUES ('current', 0)",
            """
            CREATE TABLE admin_login_backoff (
                identity_hmac TEXT PRIMARY KEY
                    CHECK(length(identity_hmac) = 64
                          AND identity_hmac NOT GLOB '*[^0-9a-f]*'),
                failure_count INTEGER NOT NULL CHECK(failure_count >= 0),
                next_allowed_at TEXT NOT NULL,
                expires_at TEXT NOT NULL
            )
            """,
            "CREATE INDEX admin_login_backoff_expiry_idx ON admin_login_backoff(expires_at)",
        ),
    ),
    Migration(
        version=3,
        name="first-owner-onboarding",
        statements=(
            """
            CREATE TABLE admin_owner (
                state_key TEXT PRIMARY KEY CHECK(state_key = 'current'),
                username TEXT NOT NULL CHECK(length(username) BETWEEN 1 AND 64),
                password_hash TEXT NOT NULL CHECK(password_hash LIKE '$argon2id$%'),
                created_at TEXT NOT NULL
            )
            """,
            """
            CREATE TABLE admin_setup (
                state_key TEXT PRIMARY KEY CHECK(state_key = 'current'),
                code_hash TEXT NOT NULL
                    CHECK(length(code_hash) = 64
                          AND code_hash NOT GLOB '*[^0-9a-f]*'),
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL
            )
            """,
        ),
    ),
    Migration(
        version=4,
        name="github-oauth-identity",
        statements=(
            "ALTER TABLE admin_sessions ADD COLUMN authenticated_at TEXT",
            (
                "UPDATE admin_sessions SET authenticated_at = created_at "
                "WHERE authenticated_at IS NULL"
            ),
            """
            CREATE TABLE admin_auth_methods (
                method TEXT PRIMARY KEY CHECK(method IN ('local_password', 'github')),
                github_user_id TEXT UNIQUE,
                github_login TEXT,
                created_at TEXT NOT NULL,
                CHECK(
                    (method = 'local_password' AND github_user_id IS NULL)
                    OR (method = 'github' AND github_user_id IS NOT NULL)
                )
            )
            """,
            """
            INSERT INTO admin_auth_methods(method, github_user_id, github_login, created_at)
            SELECT 'local_password', NULL, NULL, created_at FROM admin_owner
            WHERE state_key = 'current'
            """,
            """
            CREATE TABLE admin_oauth_transactions (
                state_hash TEXT PRIMARY KEY
                    CHECK(length(state_hash) = 64 AND state_hash NOT GLOB '*[^0-9a-f]*'),
                intent TEXT NOT NULL CHECK(intent IN ('login', 'setup', 'link')),
                verifier_nonce BLOB NOT NULL,
                verifier_ciphertext BLOB NOT NULL,
                setup_code_hash TEXT
                    CHECK(setup_code_hash IS NULL OR (
                        length(setup_code_hash) = 64
                        AND setup_code_hash NOT GLOB '*[^0-9a-f]*'
                    )),
                session_hash TEXT REFERENCES admin_sessions(session_hash),
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                consumed_at TEXT,
                return_path TEXT NOT NULL CHECK(return_path = '/admin')
            )
            """,
            (
                "CREATE INDEX admin_oauth_transactions_expiry_idx "
                "ON admin_oauth_transactions(expires_at)"
            ),
            """
            CREATE TABLE admin_github_credentials (
                credential_id INTEGER PRIMARY KEY,
                purpose TEXT NOT NULL CHECK(purpose IN ('identity_public_read', 'public_read')),
                token_nonce BLOB NOT NULL,
                token_ciphertext BLOB NOT NULL,
                key_version INTEGER NOT NULL CHECK(key_version >= 1),
                github_user_id TEXT,
                github_login TEXT,
                expires_at TEXT,
                last_validated_at TEXT,
                status TEXT NOT NULL CHECK(status IN ('ready', 'connection_required', 'invalid')),
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(purpose, github_user_id)
            )
            """,
        ),
    ),
    Migration(
        version=5,
        name="github-oauth-csrf-handoff",
        statements=(
            """
            CREATE TABLE admin_oauth_handoffs (
                handoff_hash TEXT PRIMARY KEY
                    CHECK(length(handoff_hash) = 64 AND handoff_hash NOT GLOB '*[^0-9a-f]*'),
                session_hash TEXT NOT NULL REFERENCES admin_sessions(session_hash),
                csrf_nonce BLOB NOT NULL,
                csrf_ciphertext BLOB NOT NULL,
                expires_at TEXT NOT NULL,
                consumed_at TEXT
            )
            """,
            "CREATE INDEX admin_oauth_handoffs_expiry_idx ON admin_oauth_handoffs(expires_at)",
        ),
    ),
    Migration(
        version=6,
        name="bounded-analysis-batch-runtime",
        statements=(
            """
            CREATE TABLE analysis_batches (
                batch_id TEXT PRIMARY KEY
                    CHECK(length(batch_id) BETWEEN 1 AND 64),
                owner_scope TEXT NOT NULL DEFAULT 'singleton'
                    CHECK(owner_scope = 'singleton'),
                plan_id TEXT NOT NULL CHECK(length(plan_id) BETWEEN 1 AND 128),
                selection_hash TEXT NOT NULL
                    CHECK(length(selection_hash) = 64
                          AND selection_hash NOT GLOB '*[^0-9a-f]*'),
                idempotency_key_hash TEXT NOT NULL UNIQUE
                    CHECK(length(idempotency_key_hash) = 64
                          AND idempotency_key_hash NOT GLOB '*[^0-9a-f]*'),
                state TEXT NOT NULL CHECK(state IN (
                    'queued', 'running', 'paused', 'cancelling', 'cancelled',
                    'completed', 'completed_with_errors', 'failed'
                )),
                maximum_generation_attempts INTEGER NOT NULL
                    CHECK(maximum_generation_attempts BETWEEN 1 AND 10),
                created_at TEXT NOT NULL,
                started_at TEXT,
                completed_at TEXT,
                expires_at TEXT,
                error_code TEXT,
                updated_at TEXT NOT NULL
            )
            """,
            """
            CREATE UNIQUE INDEX analysis_batches_one_active_idx
            ON analysis_batches(owner_scope)
            WHERE state IN ('queued', 'running', 'paused', 'cancelling')
            """,
            "CREATE INDEX analysis_batches_expiry_idx ON analysis_batches(expires_at)",
            """
            CREATE TABLE analysis_batch_items (
                item_id TEXT PRIMARY KEY
                    CHECK(length(item_id) BETWEEN 1 AND 64),
                batch_id TEXT NOT NULL REFERENCES analysis_batches(batch_id)
                    ON DELETE CASCADE,
                position INTEGER NOT NULL CHECK(position >= 0),
                repository_slug TEXT NOT NULL CHECK(length(repository_slug) BETWEEN 3 AND 200),
                requested_ref TEXT CHECK(requested_ref IS NULL OR length(requested_ref) <= 256),
                selection_hash TEXT NOT NULL
                    CHECK(length(selection_hash) = 64
                          AND selection_hash NOT GLOB '*[^0-9a-f]*'),
                resolved_commit_sha TEXT
                    CHECK(resolved_commit_sha IS NULL OR (
                        length(resolved_commit_sha) = 40
                        AND resolved_commit_sha NOT GLOB '*[^0-9a-f]*'
                    )),
                state TEXT NOT NULL CHECK(state IN (
                    'queued', 'resolving_commit', 'fetching_source', 'filtering',
                    'indexing', 'embedding', 'generating', 'validating', 'cleaning_up',
                    'complete', 'waiting_rate_limit', 'waiting_reconnection',
                    'needs_retry_confirmation', 'failed', 'cancelled'
                )),
                resume_state TEXT CHECK(resume_state IS NULL OR resume_state IN (
                    'resolving_commit', 'fetching_source', 'filtering', 'indexing',
                    'embedding', 'generating', 'validating', 'cleaning_up'
                )),
                lease_id TEXT,
                execution_started_at TEXT,
                execution_elapsed_seconds INTEGER NOT NULL DEFAULT 0
                    CHECK(execution_elapsed_seconds >= 0),
                execution_budget_seconds INTEGER NOT NULL DEFAULT 1800
                    CHECK(execution_budget_seconds BETWEEN 1 AND 7200),
                attempt_count INTEGER NOT NULL DEFAULT 0 CHECK(attempt_count >= 0),
                generation_attempt_count INTEGER NOT NULL DEFAULT 0
                    CHECK(generation_attempt_count >= 0),
                result_json TEXT,
                error_code TEXT,
                retry_at TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(batch_id, position),
                UNIQUE(batch_id, repository_slug)
            )
            """,
            """
            CREATE INDEX analysis_batch_items_schedule_idx
            ON analysis_batch_items(batch_id, state, retry_at, position)
            """,
            """
            CREATE TABLE analysis_batch_events (
                event_id INTEGER PRIMARY KEY AUTOINCREMENT,
                batch_id TEXT NOT NULL REFERENCES analysis_batches(batch_id)
                    ON DELETE CASCADE,
                item_id TEXT REFERENCES analysis_batch_items(item_id)
                    ON DELETE CASCADE,
                event_type TEXT NOT NULL CHECK(length(event_type) BETWEEN 1 AND 64),
                payload_json TEXT NOT NULL,
                occurred_at TEXT NOT NULL
            )
            """,
            """
            CREATE INDEX analysis_batch_events_replay_idx
            ON analysis_batch_events(batch_id, event_id)
            """,
            """
            CREATE TABLE analysis_cache_entries (
                cache_key TEXT PRIMARY KEY
                    CHECK(length(cache_key) = 64
                          AND cache_key NOT GLOB '*[^0-9a-f]*'),
                cache_kind TEXT NOT NULL CHECK(cache_kind IN (
                    'derived_index', 'validated_analysis'
                )),
                derived_index_key TEXT NOT NULL
                    CHECK(length(derived_index_key) = 64
                          AND derived_index_key NOT GLOB '*[^0-9a-f]*'),
                metadata_json TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                payload_sha256 TEXT NOT NULL
                    CHECK(length(payload_sha256) = 64
                          AND payload_sha256 NOT GLOB '*[^0-9a-f]*'),
                size_bytes INTEGER NOT NULL CHECK(size_bytes >= 0),
                created_at TEXT NOT NULL,
                last_accessed_at TEXT NOT NULL,
                expires_at TEXT NOT NULL
            )
            """,
            "CREATE INDEX analysis_cache_entries_expiry_idx ON analysis_cache_entries(expires_at)",
            """
            CREATE INDEX analysis_cache_entries_lru_idx
            ON analysis_cache_entries(last_accessed_at)
            """,
        ),
    ),
    Migration(
        version=7,
        name="analysis-batch-selection-policy",
        statements=(
            """
            ALTER TABLE analysis_batch_items
            ADD COLUMN selection_json TEXT NOT NULL DEFAULT '{}'
            """,
        ),
    ),
    Migration(
        version=8,
        name="analysis-batch-selected-credential",
        statements=("ALTER TABLE analysis_batches ADD COLUMN selected_credential_id INTEGER",),
    ),
    Migration(
        version=9,
        name="github-rate-state",
        statements=(
            """
            CREATE TABLE github_rate_state (
                resource TEXT PRIMARY KEY CHECK(resource IN ('graphql', 'core', 'secondary')),
                remaining INTEGER,
                limit_value INTEGER,
                reset_at TEXT,
                retry_at TEXT,
                updated_at TEXT NOT NULL
            )
            """,
        ),
    ),
    Migration(
        version=10,
        name="embedding-profile-registry",
        statements=(
            """
            CREATE TABLE embedding_profiles (
                profile_id TEXT PRIMARY KEY
                    CHECK(length(profile_id) BETWEEN 1 AND 64),
                provider TEXT NOT NULL
                    CHECK(provider IN ('ollama', 'openai_compatible', 'vllm')),
                model_id TEXT NOT NULL CHECK(length(model_id) BETWEEN 1 AND 256),
                dimension INTEGER NOT NULL CHECK(dimension BETWEEN 1 AND 65536),
                normalized INTEGER NOT NULL CHECK(normalized IN (0, 1)),
                query_prefix TEXT NOT NULL CHECK(length(query_prefix) <= 128),
                passage_prefix TEXT NOT NULL CHECK(length(passage_prefix) <= 128),
                connection_reference TEXT NOT NULL
                    CHECK(length(connection_reference) BETWEEN 1 AND 64),
                status TEXT NOT NULL CHECK(status IN (
                    'probe', 'reindex_required', 'reindexing', 'ready',
                    'last_known_good', 'probe_failed'
                )),
                active INTEGER NOT NULL CHECK(active IN (0, 1)),
                observed_adapter TEXT,
                observed_model_id TEXT,
                observed_dimension INTEGER,
                last_error_code TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                last_probed_at TEXT
            )
            """,
            """
            CREATE UNIQUE INDEX embedding_profiles_one_active_idx
            ON embedding_profiles(active) WHERE active = 1
            """,
        ),
    ),
    Migration(
        version=11,
        name="embedding-profile-reindex-lifecycle",
        statements=(
            (
                "ALTER TABLE embedding_profiles ADD COLUMN "
                "reindex_generation INTEGER NOT NULL DEFAULT 0"
            ),
            "ALTER TABLE embedding_profiles ADD COLUMN reindex_started_at TEXT",
            "ALTER TABLE embedding_profiles ADD COLUMN reindex_completed_at TEXT",
            "ALTER TABLE embedding_profiles ADD COLUMN bundle_id TEXT",
        ),
    ),
    Migration(
        version=12,
        name="embedding-switch-intent",
        statements=(
            """
            CREATE TABLE embedding_switch_intent (
                state_key TEXT PRIMARY KEY CHECK(state_key = 'current'),
                generation INTEGER NOT NULL CHECK(generation >= 1),
                from_profile_id TEXT REFERENCES embedding_profiles(profile_id),
                from_bundle_id TEXT,
                to_profile_id TEXT NOT NULL REFERENCES embedding_profiles(profile_id),
                to_bundle_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """,
        ),
    ),
    Migration(
        version=13,
        name="passwordless-loopback-and-connection-only-github",
        statements=(
            "ALTER TABLE admin_owner RENAME TO admin_owner_v12",
            """
            CREATE TABLE admin_owner (
                state_key TEXT PRIMARY KEY CHECK(state_key = 'current'),
                username TEXT NOT NULL CHECK(length(username) BETWEEN 1 AND 64),
                password_hash TEXT
                    CHECK(password_hash IS NULL OR password_hash LIKE '$argon2id$%'),
                created_at TEXT NOT NULL
            )
            """,
            """
            INSERT INTO admin_owner(state_key, username, password_hash, created_at)
            SELECT state_key, username, password_hash, created_at FROM admin_owner_v12
            """,
            "DROP TABLE admin_owner_v12",
            "ALTER TABLE admin_auth_methods RENAME TO admin_auth_methods_v12",
            """
            CREATE TABLE admin_auth_methods (
                method TEXT PRIMARY KEY CHECK(method = 'local_password'),
                created_at TEXT NOT NULL
            )
            """,
            """
            INSERT INTO admin_auth_methods(method, created_at)
            SELECT method, created_at FROM admin_auth_methods_v12
            WHERE method = 'local_password'
            """,
            "DROP TABLE admin_auth_methods_v12",
            "ALTER TABLE admin_oauth_transactions RENAME TO admin_oauth_transactions_v12",
            """
            CREATE TABLE admin_oauth_transactions (
                state_hash TEXT PRIMARY KEY
                    CHECK(length(state_hash) = 64 AND state_hash NOT GLOB '*[^0-9a-f]*'),
                intent TEXT NOT NULL CHECK(intent = 'connection'),
                verifier_nonce BLOB NOT NULL,
                verifier_ciphertext BLOB NOT NULL,
                session_hash TEXT NOT NULL REFERENCES admin_sessions(session_hash),
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                consumed_at TEXT,
                return_path TEXT NOT NULL CHECK(return_path = '/admin')
            )
            """,
            """
            INSERT INTO admin_oauth_transactions(
                state_hash, intent, verifier_nonce, verifier_ciphertext, session_hash,
                created_at, expires_at, consumed_at, return_path
            )
            SELECT
                state_hash, 'connection', verifier_nonce, verifier_ciphertext, session_hash,
                created_at, expires_at, consumed_at, return_path
            FROM admin_oauth_transactions_v12
            WHERE intent = 'link' AND session_hash IS NOT NULL
            """,
            "DROP TABLE admin_oauth_transactions_v12",
            (
                "CREATE INDEX admin_oauth_transactions_expiry_idx "
                "ON admin_oauth_transactions(expires_at)"
            ),
            "DROP TABLE admin_oauth_handoffs",
            """
            CREATE TABLE admin_local_launch_grants (
                state_key TEXT PRIMARY KEY CHECK(state_key = 'current'),
                grant_hash TEXT NOT NULL
                    CHECK(length(grant_hash) = 64
                          AND grant_hash NOT GLOB '*[^0-9a-f]*'),
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                consumed_at TEXT
            )
            """,
        ),
    ),
    Migration(
        version=14,
        name="retire-github-oauth-public-read-credentials",
        statements=(
            "DELETE FROM admin_oauth_transactions",
            (
                "DELETE FROM admin_github_credentials "
                "WHERE purpose IN ('identity_public_read', 'public_read')"
            ),
        ),
    ),
    Migration(
        version=15,
        name="anonymous-github-resolution-cache",
        statements=(
            """
            CREATE TABLE github_public_resolution_cache (
                cache_key TEXT PRIMARY KEY
                    CHECK(length(cache_key) = 64
                          AND cache_key NOT GLOB '*[^0-9a-f]*'),
                entry_kind TEXT NOT NULL CHECK(entry_kind IN ('metadata', 'resolved')),
                repository_slug TEXT NOT NULL,
                requested_ref TEXT,
                node_id TEXT NOT NULL,
                default_branch TEXT NOT NULL,
                commit_sha TEXT
                    CHECK(commit_sha IS NULL OR (length(commit_sha) = 40
                          AND commit_sha NOT GLOB '*[^0-9a-f]*')),
                is_archived INTEGER NOT NULL CHECK(is_archived IN (0, 1)),
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                CHECK((entry_kind = 'metadata' AND commit_sha IS NULL)
                   OR (entry_kind = 'resolved' AND commit_sha IS NOT NULL))
            )
            """,
            (
                "CREATE INDEX github_public_resolution_cache_expiry_idx "
                "ON github_public_resolution_cache(expires_at)"
            ),
        ),
    ),
    Migration(
        version=16,
        name="protected-model-connections",
        statements=(
            (
                "ALTER TABLE embedding_profiles ADD COLUMN connection_revision INTEGER "
                "NOT NULL DEFAULT 0 CHECK(connection_revision >= 0)"
            ),
            """
            CREATE TABLE model_connections (
                connection_id TEXT PRIMARY KEY
                    CHECK(length(connection_id) BETWEEN 1 AND 64),
                display_name TEXT NOT NULL
                    CHECK(length(display_name) BETWEEN 1 AND 120),
                provider TEXT NOT NULL
                    CHECK(provider IN ('ollama', 'openai_compatible', 'vllm')),
                source TEXT NOT NULL
                    CHECK(source IN ('host-managed', 'managed')),
                revision INTEGER NOT NULL CHECK(revision >= 1),
                secret_ref TEXT NOT NULL UNIQUE,
                endpoint_configured INTEGER NOT NULL CHECK(endpoint_configured IN (0, 1)),
                key_configured INTEGER NOT NULL CHECK(key_configured IN (0, 1)),
                status TEXT NOT NULL CHECK(status IN (
                    'configured', 'testing', 'available', 'failed', 'unavailable'
                )),
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """,
            """
            CREATE TABLE model_connection_secrets (
                secret_ref TEXT PRIMARY KEY
                    CHECK(length(secret_ref) BETWEEN 1 AND 128),
                connection_id TEXT NOT NULL
                    REFERENCES model_connections(connection_id) ON DELETE CASCADE,
                revision INTEGER NOT NULL CHECK(revision >= 1),
                ciphertext BLOB NOT NULL CHECK(length(ciphertext) > 0),
                created_at TEXT NOT NULL,
                UNIQUE(connection_id, revision),
                UNIQUE(connection_id, secret_ref)
            )
            """,
            (
                "CREATE INDEX model_connection_secrets_connection_idx "
                "ON model_connection_secrets(connection_id, revision)"
            ),
            """
            CREATE TABLE chat_profiles (
                profile_id TEXT PRIMARY KEY
                    CHECK(length(profile_id) BETWEEN 1 AND 64),
                connection_id TEXT NOT NULL
                    REFERENCES model_connections(connection_id) ON DELETE RESTRICT,
                connection_revision INTEGER NOT NULL CHECK(connection_revision >= 1),
                model_id TEXT NOT NULL CHECK(length(model_id) BETWEEN 1 AND 256),
                status TEXT NOT NULL CHECK(status IN (
                    'probe', 'ready', 'last_known_good', 'probe_failed'
                )),
                active INTEGER NOT NULL CHECK(active IN (0, 1)),
                observed_model_id TEXT,
                last_error_code TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                last_probed_at TEXT
            )
            """,
            (
                "CREATE UNIQUE INDEX chat_profiles_one_active_idx "
                "ON chat_profiles(active) WHERE active = 1"
            ),
            (
                "CREATE INDEX chat_profiles_connection_idx "
                "ON chat_profiles(connection_id, connection_revision)"
            ),
        ),
    ),
    Migration(
        version=17,
        name="analysis-model-selection",
        statements=(
            """
            CREATE TABLE analysis_model_selection (
                selection_key TEXT PRIMARY KEY CHECK(selection_key = 'current'),
                chat_profile_id TEXT REFERENCES chat_profiles(profile_id) ON DELETE SET NULL,
                chat_connection_revision INTEGER
                    CHECK(chat_connection_revision IS NULL OR chat_connection_revision >= 1),
                embedding_profile_id TEXT
                    REFERENCES embedding_profiles(profile_id) ON DELETE SET NULL,
                embedding_connection_revision INTEGER
                    CHECK(embedding_connection_revision IS NULL
                          OR embedding_connection_revision >= 0),
                selection_generation INTEGER NOT NULL DEFAULT 0 CHECK(selection_generation >= 0),
                updated_at TEXT NOT NULL
            )
            """,
            """
            INSERT INTO analysis_model_selection(selection_key, selection_generation, updated_at)
            VALUES ('current', 0, '1970-01-01T00:00:00Z')
            """,
        ),
    ),
    Migration(
        version=18,
        name="analysis-batch-model-pair",
        statements=("ALTER TABLE analysis_batches ADD COLUMN analysis_model_pair_json TEXT",),
    ),
    Migration(
        version=19,
        name="embedding-candidate-unknown-dimension",
        statements=(
            # Rebuild the parent and its two referencing tables in the same
            # migration transaction. Preserve references instead of allowing
            # ON DELETE SET NULL to erase the selected pair during the rebuild.
            "CREATE TABLE embedding_switch_intent_saved AS SELECT * FROM embedding_switch_intent",
            "CREATE TABLE analysis_model_selection_saved AS SELECT * FROM analysis_model_selection",
            "DROP TABLE embedding_switch_intent",
            "DROP TABLE analysis_model_selection",
            """
            CREATE TABLE embedding_profiles_new (
                profile_id TEXT PRIMARY KEY CHECK(length(profile_id) BETWEEN 1 AND 64),
                provider TEXT NOT NULL CHECK(provider IN ('ollama', 'openai_compatible', 'vllm')),
                model_id TEXT NOT NULL CHECK(length(model_id) BETWEEN 1 AND 256),
                dimension INTEGER CHECK(dimension IS NULL OR dimension BETWEEN 1 AND 65536),
                normalized INTEGER NOT NULL CHECK(normalized IN (0, 1)),
                query_prefix TEXT NOT NULL CHECK(length(query_prefix) <= 128),
                passage_prefix TEXT NOT NULL CHECK(length(passage_prefix) <= 128),
                connection_reference TEXT NOT NULL
                    CHECK(length(connection_reference) BETWEEN 1 AND 64),
                status TEXT NOT NULL CHECK(status IN (
                    'probe', 'reindex_required', 'reindexing', 'ready',
                    'last_known_good', 'probe_failed'
                )),
                active INTEGER NOT NULL CHECK(active IN (0, 1))
                    CHECK(active = 0 OR dimension IS NOT NULL),
                observed_adapter TEXT, observed_model_id TEXT, observed_dimension INTEGER,
                last_error_code TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
                last_probed_at TEXT,
                reindex_generation INTEGER NOT NULL DEFAULT 0,
                reindex_started_at TEXT, reindex_completed_at TEXT, bundle_id TEXT,
                connection_revision INTEGER NOT NULL DEFAULT 0 CHECK(connection_revision >= 0)
            )
            """,
            "INSERT INTO embedding_profiles_new SELECT * FROM embedding_profiles",
            "DROP TABLE embedding_profiles",
            "ALTER TABLE embedding_profiles_new RENAME TO embedding_profiles",
            "CREATE UNIQUE INDEX embedding_profiles_one_active_idx "
            "ON embedding_profiles(active) WHERE active = 1",
            """
            CREATE TABLE embedding_switch_intent (
                state_key TEXT PRIMARY KEY CHECK(state_key = 'current'),
                generation INTEGER NOT NULL CHECK(generation >= 1),
                from_profile_id TEXT REFERENCES embedding_profiles(profile_id),
                from_bundle_id TEXT,
                to_profile_id TEXT NOT NULL REFERENCES embedding_profiles(profile_id),
                to_bundle_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """,
            "INSERT INTO embedding_switch_intent SELECT * FROM embedding_switch_intent_saved",
            """
            CREATE TABLE analysis_model_selection (
                selection_key TEXT PRIMARY KEY CHECK(selection_key = 'current'),
                chat_profile_id TEXT REFERENCES chat_profiles(profile_id) ON DELETE SET NULL,
                chat_connection_revision INTEGER
                    CHECK(chat_connection_revision IS NULL OR chat_connection_revision >= 1),
                embedding_profile_id TEXT
                    REFERENCES embedding_profiles(profile_id) ON DELETE SET NULL,
                embedding_connection_revision INTEGER
                    CHECK(embedding_connection_revision IS NULL
                          OR embedding_connection_revision >= 0),
                selection_generation INTEGER NOT NULL DEFAULT 0 CHECK(selection_generation >= 0),
                updated_at TEXT NOT NULL
            )
            """,
            "INSERT INTO analysis_model_selection SELECT * FROM analysis_model_selection_saved",
            "DROP TABLE embedding_switch_intent_saved",
            "DROP TABLE analysis_model_selection_saved",
        ),
    ),
    Migration(
        version=20,
        name="admin_probe_provider_messages",
        statements=(
            "ALTER TABLE chat_profiles ADD COLUMN last_error_message TEXT "
            "CHECK(last_error_message IS NULL OR length(last_error_message) <= 2000)",
            "ALTER TABLE embedding_profiles ADD COLUMN last_error_message TEXT "
            "CHECK(last_error_message IS NULL OR length(last_error_message) <= 2000)",
        ),
    ),
    Migration(
        version=21,
        name="host_managed_connection_overrides",
        statements=(
            """
            CREATE TABLE host_managed_connection_overrides (
                connection_id TEXT PRIMARY KEY
                    CHECK(length(connection_id) BETWEEN 1 AND 64),
                state TEXT NOT NULL CHECK(state IN ('managed', 'disabled')),
                updated_at TEXT NOT NULL
            )
            """,
        ),
    ),
    Migration(
        version=22,
        name="model_connection_revision_rebinding",
        statements=(
            """
            ALTER TABLE model_connection_secrets ADD COLUMN provider TEXT
                CHECK(provider IS NULL OR provider IN ('ollama', 'openai_compatible', 'vllm'))
            """,
            """
            UPDATE model_connection_secrets SET provider = (
              SELECT model_connections.provider FROM model_connections
              WHERE model_connections.connection_id = model_connection_secrets.connection_id
            ) WHERE provider IS NULL
            """,
            """
            UPDATE chat_profiles SET
              connection_revision = (
                SELECT model_connections.revision FROM model_connections
                WHERE model_connections.connection_id = chat_profiles.connection_id
              ),
              status = 'probe', observed_model_id = NULL,
              last_error_code = NULL, last_error_message = NULL,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
              last_probed_at = NULL
            WHERE active = 0 AND status IN ('probe', 'ready', 'probe_failed')
              AND EXISTS (
                SELECT 1 FROM model_connections
                WHERE model_connections.connection_id = chat_profiles.connection_id
                  AND model_connections.revision <> chat_profiles.connection_revision
              )
            """,
            """
            UPDATE embedding_profiles SET
              provider = (
                SELECT model_connections.provider FROM model_connections
                WHERE model_connections.connection_id = embedding_profiles.connection_reference
              ),
              connection_revision = (
                SELECT model_connections.revision FROM model_connections
                WHERE model_connections.connection_id = embedding_profiles.connection_reference
              ),
              status = 'reindex_required', observed_adapter = NULL,
              observed_model_id = NULL, observed_dimension = NULL,
              last_error_code = NULL, last_error_message = NULL,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
              last_probed_at = NULL
            WHERE active = 0
              AND status IN ('probe', 'reindex_required', 'ready', 'probe_failed')
              AND EXISTS (
                SELECT 1 FROM model_connections
                WHERE model_connections.connection_id = embedding_profiles.connection_reference
                  AND (
                    model_connections.revision <> embedding_profiles.connection_revision
                    OR model_connections.provider <> embedding_profiles.provider
                  )
              )
            """,
            """
            UPDATE analysis_model_selection SET
              selection_generation = selection_generation + 1,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE selection_key = 'current' AND (
              EXISTS (
                SELECT 1 FROM chat_profiles
                JOIN model_connections
                  ON model_connections.connection_id = chat_profiles.connection_id
                WHERE chat_profiles.profile_id = analysis_model_selection.chat_profile_id
                  AND (
                    chat_profiles.connection_revision
                      <> analysis_model_selection.chat_connection_revision
                    OR model_connections.revision <> chat_profiles.connection_revision
                  )
              ) OR EXISTS (
                SELECT 1 FROM embedding_profiles
                JOIN model_connections
                  ON model_connections.connection_id = embedding_profiles.connection_reference
                WHERE embedding_profiles.profile_id
                    = analysis_model_selection.embedding_profile_id
                  AND (
                    embedding_profiles.connection_revision
                      <> analysis_model_selection.embedding_connection_revision
                    OR model_connections.revision <> embedding_profiles.connection_revision
                    OR model_connections.provider <> embedding_profiles.provider
                  )
              )
            )
            """,
        ),
    ),
    Migration(
        version=23,
        name="analysis_batch_safe_error_reasons",
        statements=(
            """
            ALTER TABLE analysis_batch_items ADD COLUMN error_reason TEXT
                CHECK(error_reason IS NULL OR error_reason IN (
                    'NO_ELIGIBLE_CONTENT',
                    'PROVIDER_OUTPUT_SCHEMA_INVALID',
                    'PROVIDER_EVIDENCE_ID_INVALID',
                    'PROVIDER_PERSONAL_INFERENCE_REJECTED'
                ))
            """,
        ),
    ),
    Migration(
        version=24,
        name="analysis_batch_output_limit_reason",
        statements=(
            # SQLite cannot alter a CHECK expression in place. Rebuild the
            # parent and its event child in one migration transaction while
            # preserving every row and keeping foreign-key enforcement on.
            """
            CREATE TEMP TABLE analysis_batch_events_sequence_v24 AS
            SELECT seq FROM sqlite_sequence WHERE name = 'analysis_batch_events'
            """,
            "ALTER TABLE analysis_batch_events RENAME TO analysis_batch_events_v24",
            "ALTER TABLE analysis_batch_items RENAME TO analysis_batch_items_v23",
            """
            CREATE TABLE analysis_batch_items_new (
                item_id TEXT PRIMARY KEY
                    CHECK(length(item_id) BETWEEN 1 AND 64),
                batch_id TEXT NOT NULL REFERENCES analysis_batches(batch_id)
                    ON DELETE CASCADE,
                position INTEGER NOT NULL CHECK(position >= 0),
                repository_slug TEXT NOT NULL CHECK(length(repository_slug) BETWEEN 3 AND 200),
                requested_ref TEXT CHECK(requested_ref IS NULL OR length(requested_ref) <= 256),
                selection_hash TEXT NOT NULL
                    CHECK(length(selection_hash) = 64
                          AND selection_hash NOT GLOB '*[^0-9a-f]*'),
                resolved_commit_sha TEXT
                    CHECK(resolved_commit_sha IS NULL OR (
                        length(resolved_commit_sha) = 40
                        AND resolved_commit_sha NOT GLOB '*[^0-9a-f]*'
                    )),
                state TEXT NOT NULL CHECK(state IN (
                    'queued', 'resolving_commit', 'fetching_source', 'filtering',
                    'indexing', 'embedding', 'generating', 'validating', 'cleaning_up',
                    'complete', 'waiting_rate_limit', 'waiting_reconnection',
                    'needs_retry_confirmation', 'failed', 'cancelled'
                )),
                resume_state TEXT CHECK(resume_state IS NULL OR resume_state IN (
                    'resolving_commit', 'fetching_source', 'filtering', 'indexing',
                    'embedding', 'generating', 'validating', 'cleaning_up'
                )),
                lease_id TEXT,
                execution_started_at TEXT,
                execution_elapsed_seconds INTEGER NOT NULL DEFAULT 0
                    CHECK(execution_elapsed_seconds >= 0),
                execution_budget_seconds INTEGER NOT NULL DEFAULT 1800
                    CHECK(execution_budget_seconds BETWEEN 1 AND 7200),
                attempt_count INTEGER NOT NULL DEFAULT 0 CHECK(attempt_count >= 0),
                generation_attempt_count INTEGER NOT NULL DEFAULT 0
                    CHECK(generation_attempt_count >= 0),
                result_json TEXT,
                error_code TEXT,
                retry_at TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                selection_json TEXT NOT NULL DEFAULT '{}',
                error_reason TEXT CHECK(error_reason IS NULL OR error_reason IN (
                    'NO_ELIGIBLE_CONTENT',
                    'PROVIDER_OUTPUT_SCHEMA_INVALID',
                    'PROVIDER_OUTPUT_LIMIT_REACHED',
                    'PROVIDER_EVIDENCE_ID_INVALID',
                    'PROVIDER_PERSONAL_INFERENCE_REJECTED'
                )),
                UNIQUE(batch_id, position),
                UNIQUE(batch_id, repository_slug)
            )
            """,
            """
            INSERT INTO analysis_batch_items_new(
              item_id, batch_id, position, repository_slug, requested_ref,
              selection_hash, resolved_commit_sha, state, resume_state, lease_id,
              execution_started_at, execution_elapsed_seconds, execution_budget_seconds,
              attempt_count, generation_attempt_count, result_json, error_code, retry_at,
              created_at, updated_at, selection_json, error_reason
            )
            SELECT
              item_id, batch_id, position, repository_slug, requested_ref,
              selection_hash, resolved_commit_sha, state, resume_state, lease_id,
              execution_started_at, execution_elapsed_seconds, execution_budget_seconds,
              attempt_count, generation_attempt_count, result_json, error_code, retry_at,
              created_at, updated_at, selection_json, error_reason
            FROM analysis_batch_items_v23
            """,
            "ALTER TABLE analysis_batch_items_new RENAME TO analysis_batch_items",
            """
            CREATE TABLE analysis_batch_events_new (
                event_id INTEGER PRIMARY KEY AUTOINCREMENT,
                batch_id TEXT NOT NULL REFERENCES analysis_batches(batch_id)
                    ON DELETE CASCADE,
                item_id TEXT REFERENCES analysis_batch_items(item_id)
                    ON DELETE CASCADE,
                event_type TEXT NOT NULL CHECK(length(event_type) BETWEEN 1 AND 64),
                payload_json TEXT NOT NULL,
                occurred_at TEXT NOT NULL
            )
            """,
            """
            INSERT INTO analysis_batch_events_new(
              event_id, batch_id, item_id, event_type, payload_json, occurred_at
            )
            SELECT event_id, batch_id, item_id, event_type, payload_json, occurred_at
            FROM analysis_batch_events_v24
            """,
            "DROP TABLE analysis_batch_events_v24",
            "DROP TABLE analysis_batch_items_v23",
            "ALTER TABLE analysis_batch_events_new RENAME TO analysis_batch_events",
            """
            CREATE INDEX analysis_batch_items_schedule_idx
            ON analysis_batch_items(batch_id, state, retry_at, position)
            """,
            """
            CREATE INDEX analysis_batch_events_replay_idx
            ON analysis_batch_events(batch_id, event_id)
            """,
            """
            UPDATE sqlite_sequence
            SET seq = max(
                seq,
                COALESCE(
                    (SELECT max(saved.seq) FROM analysis_batch_events_sequence_v24 AS saved),
                    seq
                )
            )
            WHERE name = 'analysis_batch_events'
            """,
            """
            INSERT INTO sqlite_sequence(name, seq)
            SELECT 'analysis_batch_events', seq
            FROM analysis_batch_events_sequence_v24
            WHERE NOT EXISTS (
                SELECT 1 FROM sqlite_sequence WHERE name = 'analysis_batch_events'
            )
            """,
            "DROP TABLE analysis_batch_events_sequence_v24",
        ),
    ),
    Migration(
        version=25,
        name="flexible_analysis_execution_budget",
        statements=(
            # SQLite cannot alter an existing CHECK constraint. Preserve the
            # previous value under an inert legacy name and add the widened
            # active column without rebuilding the event foreign-key graph.
            """
            ALTER TABLE analysis_batch_items
            RENAME COLUMN execution_budget_seconds TO legacy_execution_budget_seconds
            """,
            """
            ALTER TABLE analysis_batch_items
            ADD COLUMN execution_budget_seconds INTEGER NOT NULL DEFAULT 1800
                CHECK(execution_budget_seconds BETWEEN 1 AND 7200)
            """,
            """
            UPDATE analysis_batch_items
            SET execution_budget_seconds = legacy_execution_budget_seconds
            """,
        ),
    ),
    Migration(
        version=26,
        name="analysis_recovery_lineage",
        statements=(
            """
            ALTER TABLE analysis_batches
            ADD COLUMN source_batch_id TEXT
                CHECK(source_batch_id IS NULL OR length(source_batch_id) BETWEEN 1 AND 64)
            """,
            """
            ALTER TABLE analysis_batches
            ADD COLUMN analysis_round INTEGER NOT NULL DEFAULT 1
                CHECK(analysis_round >= 1)
            """,
            """
            ALTER TABLE analysis_batch_items
            ADD COLUMN source_item_id TEXT
                CHECK(source_item_id IS NULL OR length(source_item_id) BETWEEN 1 AND 64)
            """,
            """
            ALTER TABLE analysis_batch_items
            ADD COLUMN failure_stage TEXT CHECK(failure_stage IS NULL OR failure_stage IN (
                'queued', 'resolving_commit', 'fetching_source', 'filtering',
                'indexing', 'embedding', 'generating', 'validating', 'cleaning_up'
            ))
            """,
            """
            CREATE UNIQUE INDEX analysis_batches_source_idx
            ON analysis_batches(source_batch_id, analysis_round, selection_hash)
            WHERE source_batch_id IS NOT NULL
            """,
            """
            CREATE UNIQUE INDEX analysis_batch_items_source_idx
            ON analysis_batch_items(source_item_id)
            WHERE source_item_id IS NOT NULL
            """,
            """
            UPDATE analysis_batch_items
            SET execution_started_at = NULL
            WHERE state NOT IN (
                'resolving_commit', 'fetching_source', 'filtering', 'indexing',
                'embedding', 'generating', 'validating', 'cleaning_up'
            )
            """,
        ),
    ),
    Migration(
        version=27,
        name="analysis_recovery_receipts",
        statements=(
            """
            ALTER TABLE analysis_batch_items
            ADD COLUMN successor_batch_id TEXT
                CHECK(successor_batch_id IS NULL OR length(successor_batch_id) BETWEEN 1 AND 64)
            """,
            """
            UPDATE analysis_batch_items AS source
            SET successor_batch_id = (
                SELECT successor.batch_id
                FROM analysis_batch_items AS successor
                WHERE successor.source_item_id = source.item_id
                LIMIT 1
            )
            WHERE EXISTS (
                SELECT 1 FROM analysis_batch_items AS successor
                WHERE successor.source_item_id = source.item_id
            )
            """,
            """
            CREATE TABLE analysis_batch_idempotency_receipts (
                idempotency_key_hash TEXT PRIMARY KEY
                    CHECK(length(idempotency_key_hash) = 64
                          AND idempotency_key_hash NOT GLOB '*[^0-9a-f]*'),
                operation TEXT NOT NULL CHECK(operation = 'reanalyze'),
                request_hash TEXT NOT NULL
                    CHECK(length(request_hash) = 64
                          AND request_hash NOT GLOB '*[^0-9a-f]*'),
                batch_id TEXT NOT NULL CHECK(length(batch_id) BETWEEN 1 AND 64),
                created_at TEXT NOT NULL
            )
            """,
            """
            CREATE INDEX analysis_batch_idempotency_receipts_batch_idx
            ON analysis_batch_idempotency_receipts(batch_id)
            """,
        ),
    ),
    Migration(
        version=28,
        name="analysis_batch_recovery_dismissals",
        statements=(
            """
            CREATE TABLE analysis_batch_recovery_dismissals (
                owner_scope TEXT NOT NULL DEFAULT 'singleton'
                    CHECK(owner_scope = 'singleton'),
                batch_id TEXT NOT NULL REFERENCES analysis_batches(batch_id)
                    ON DELETE CASCADE,
                dismissed_at TEXT NOT NULL,
                PRIMARY KEY(owner_scope, batch_id)
            )
            """,
        ),
    ),
    Migration(
        version=29,
        name="bundle_bound_reviewed_faq",
        statements=(
            """
            CREATE TABLE faq_entries (
                entry_id TEXT PRIMARY KEY,
                question_key TEXT NOT NULL,
                bundle_id TEXT NOT NULL,
                locale TEXT NOT NULL CHECK(locale IN ('zh-TW', 'en')),
                question TEXT NOT NULL,
                topic TEXT,
                claim_kind TEXT NOT NULL CHECK(claim_kind IN
                    ('role', 'responsibility', 'achievement', 'context')),
                answer_markdown TEXT,
                citations_json TEXT NOT NULL DEFAULT '[]',
                diagnostics_json TEXT NOT NULL DEFAULT '[]',
                coverage_status TEXT NOT NULL DEFAULT 'unchecked' CHECK(coverage_status IN
                    ('unchecked', 'answered', 'partially_answered', 'no_relevant_content')),
                review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state IN
                    ('pending', 'approved', 'rejected')),
                rewrite_json TEXT,
                error_code TEXT,
                revision INTEGER NOT NULL DEFAULT 1 CHECK(revision > 0),
                UNIQUE(locale, question_key)
            )
            """,
        ),
    ),
    Migration(
        version=30,
        name="visitor_gateway_settings",
        statements=(
            """
            CREATE TABLE visitor_gateway_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
                enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
                gateway_origin TEXT CHECK (
                    gateway_origin IS NULL OR length(gateway_origin) BETWEEN 1 AND 2048
                ),
                pages_origin TEXT CHECK (
                    pages_origin IS NULL OR length(pages_origin) BETWEEN 1 AND 2048
                ),
                verification_gateway_origin TEXT CHECK (
                    verification_gateway_origin IS NULL OR
                    length(verification_gateway_origin) BETWEEN 1 AND 2048
                ),
                verification_pages_origin TEXT CHECK (
                    verification_pages_origin IS NULL OR
                    length(verification_pages_origin) BETWEEN 1 AND 2048
                ),
                verification_bundle_id TEXT CHECK (
                    verification_bundle_id IS NULL OR
                    length(verification_bundle_id) BETWEEN 1 AND 128
                ),
                verified_at TEXT CHECK (
                    verified_at IS NULL OR length(verified_at) BETWEEN 1 AND 32
                ),
                verification_method TEXT CHECK (
                    verification_method IS NULL OR verification_method = 'owner_reported'
                ),
                CHECK ((gateway_origin IS NULL) = (pages_origin IS NULL)),
                CHECK (
                    (verification_gateway_origin IS NULL AND
                     verification_pages_origin IS NULL AND
                     verification_bundle_id IS NULL AND verified_at IS NULL AND
                     verification_method IS NULL)
                    OR
                    (verification_gateway_origin IS NOT NULL AND
                     verification_pages_origin IS NOT NULL AND
                     verification_bundle_id IS NOT NULL AND verified_at IS NOT NULL AND
                     verification_method IS NOT NULL)
                )
            )
            """,
            """
            INSERT INTO visitor_gateway_settings(id, revision, enabled)
            VALUES (1, 1, 0)
            """,
        ),
    ),
    Migration(
        version=31,
        name="bound_scene_appearance",
        statements=(
            """
            CREATE TABLE scene_appearance_state (
                singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
                issued_revision INTEGER NOT NULL DEFAULT 0 CHECK (issued_revision >= 0),
                source_bundle_id TEXT CHECK (
                    source_bundle_id IS NULL OR length(source_bundle_id) BETWEEN 1 AND 128
                ),
                sprite_sha256 TEXT CHECK (
                    sprite_sha256 IS NULL OR
                    (length(sprite_sha256) = 64 AND sprite_sha256 NOT GLOB '*[^0-9a-f]*')
                ),
                character_revision INTEGER CHECK (
                    character_revision IS NULL OR character_revision >= 0
                ),
                appearance_revision INTEGER CHECK (
                    appearance_revision IS NULL OR
                    (appearance_revision > 0 AND appearance_revision <= issued_revision)
                ),
                scene_json TEXT CHECK (
                    scene_json IS NULL OR length(scene_json) BETWEEN 2 AND 65536
                ),
                background_sha256 TEXT CHECK (
                    background_sha256 IS NULL OR
                    (length(background_sha256) = 64 AND
                     background_sha256 NOT GLOB '*[^0-9a-f]*')
                ),
                background_extension TEXT CHECK (
                    background_extension IS NULL OR background_extension IN ('png', 'webp')
                ),
                journal_json TEXT CHECK (
                    journal_json IS NULL OR length(journal_json) BETWEEN 2 AND 65536
                ),
                CHECK ((background_sha256 IS NULL) = (background_extension IS NULL)),
                CHECK (
                    (source_bundle_id IS NULL AND sprite_sha256 IS NULL AND
                     character_revision IS NULL AND appearance_revision IS NULL AND
                     scene_json IS NULL AND background_sha256 IS NULL AND
                     background_extension IS NULL)
                    OR
                    (source_bundle_id IS NOT NULL AND sprite_sha256 IS NOT NULL AND
                     character_revision IS NOT NULL AND appearance_revision IS NOT NULL AND
                     scene_json IS NOT NULL)
                )
            )
            """,
            """
            INSERT INTO scene_appearance_state(singleton, issued_revision) VALUES (1, 0)
            """,
            """
            CREATE TABLE scene_background_drafts (
                draft_id_hash TEXT PRIMARY KEY CHECK (
                    length(draft_id_hash) = 64 AND draft_id_hash NOT GLOB '*[^0-9a-f]*'
                ),
                session_hash TEXT NOT NULL UNIQUE REFERENCES admin_sessions(session_hash)
                    ON DELETE CASCADE,
                content_sha256 TEXT NOT NULL CHECK (
                    length(content_sha256) = 64 AND content_sha256 NOT GLOB '*[^0-9a-f]*'
                ),
                extension TEXT NOT NULL CHECK (extension IN ('png', 'webp')),
                created_at TEXT NOT NULL CHECK (length(created_at) BETWEEN 1 AND 32),
                expires_at TEXT NOT NULL CHECK (length(expires_at) BETWEEN 1 AND 32)
            )
            """,
            """
            CREATE INDEX scene_background_drafts_expiry_idx
            ON scene_background_drafts(expires_at)
            """,
        ),
    ),
    Migration(
        version=32,
        name="reviewed_faq_question_variants",
        statements=(
            """
            ALTER TABLE faq_entries ADD COLUMN variants_json TEXT NOT NULL DEFAULT '[]'
                CHECK (
                    length(variants_json) BETWEEN 2 AND 8192
                    AND json_valid(variants_json)
                    AND json_type(variants_json) = 'array'
                    AND json_array_length(variants_json) <= 8
                )
            """,
        ),
    ),
    Migration(
        version=33,
        name="pages_sharing_state",
        statements=(
            """
            CREATE TABLE pages_sharing_state (
                singleton_id INTEGER PRIMARY KEY CHECK(singleton_id = 1),
                pages_url TEXT CHECK(pages_url IS NULL OR length(pages_url) BETWEEN 1 AND 2048),
                verified_pages_url TEXT CHECK(
                    verified_pages_url IS NULL OR length(verified_pages_url) BETWEEN 1 AND 2048
                ),
                verified_content_sha256 TEXT CHECK(
                    verified_content_sha256 IS NULL OR (
                        length(verified_content_sha256) = 64
                        AND verified_content_sha256 NOT GLOB '*[^0-9a-f]*'
                    )
                ),
                verified_at TEXT CHECK(verified_at IS NULL OR length(verified_at) BETWEEN 1 AND 64),
                CHECK(
                    (verified_pages_url IS NULL) = (verified_content_sha256 IS NULL)
                    AND (verified_pages_url IS NULL) = (verified_at IS NULL)
                )
            )
            """,
            "INSERT INTO pages_sharing_state(singleton_id) VALUES (1)",
        ),
    ),
    Migration(
        version=34,
        name="builtin-embedding-profile",
        statements=(
            # Rebuild the parent and its two referencing tables in the same
            # migration transaction. Preserve references instead of allowing
            # ON DELETE SET NULL to erase the selected pair during the rebuild.
            "CREATE TABLE embedding_switch_intent_saved AS SELECT * FROM embedding_switch_intent",
            "CREATE TABLE analysis_model_selection_saved AS SELECT * FROM analysis_model_selection",
            "DROP TABLE embedding_switch_intent",
            "DROP TABLE analysis_model_selection",
            """
            CREATE TABLE embedding_profiles_new (
                profile_id TEXT PRIMARY KEY CHECK(length(profile_id) BETWEEN 1 AND 64),
                provider TEXT NOT NULL CHECK(provider IN (
                    'ollama', 'openai_compatible', 'vllm', 'builtin_onnx'
                )),
                model_id TEXT NOT NULL CHECK(length(model_id) BETWEEN 1 AND 256),
                dimension INTEGER CHECK(dimension IS NULL OR dimension BETWEEN 1 AND 65536),
                normalized INTEGER NOT NULL CHECK(normalized IN (0, 1)),
                query_prefix TEXT NOT NULL CHECK(length(query_prefix) <= 128),
                passage_prefix TEXT NOT NULL CHECK(length(passage_prefix) <= 128),
                connection_reference TEXT CHECK(
                    (provider = 'builtin_onnx' AND connection_reference IS NULL)
                    OR (provider != 'builtin_onnx' AND connection_reference IS NOT NULL
                        AND length(connection_reference) BETWEEN 1 AND 64)
                ),
                status TEXT NOT NULL CHECK(status IN (
                    'probe', 'reindex_required', 'reindexing', 'ready',
                    'last_known_good', 'probe_failed'
                )),
                active INTEGER NOT NULL CHECK(active IN (0, 1))
                    CHECK(active = 0 OR dimension IS NOT NULL),
                observed_adapter TEXT, observed_model_id TEXT, observed_dimension INTEGER,
                last_error_code TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
                last_probed_at TEXT,
                reindex_generation INTEGER NOT NULL DEFAULT 0,
                reindex_started_at TEXT, reindex_completed_at TEXT, bundle_id TEXT,
                connection_revision INTEGER NOT NULL DEFAULT 0 CHECK(connection_revision >= 0)
                    CHECK(provider != 'builtin_onnx' OR connection_revision = 0),
                last_error_message TEXT
                    CHECK(last_error_message IS NULL OR length(last_error_message) <= 2000)
            )
            """,
            "INSERT INTO embedding_profiles_new SELECT * FROM embedding_profiles",
            "DROP TABLE embedding_profiles",
            "ALTER TABLE embedding_profiles_new RENAME TO embedding_profiles",
            "CREATE UNIQUE INDEX embedding_profiles_one_active_idx "
            "ON embedding_profiles(active) WHERE active = 1",
            """
            CREATE TABLE embedding_switch_intent (
                state_key TEXT PRIMARY KEY CHECK(state_key = 'current'),
                generation INTEGER NOT NULL CHECK(generation >= 1),
                from_profile_id TEXT REFERENCES embedding_profiles(profile_id),
                from_bundle_id TEXT,
                to_profile_id TEXT NOT NULL REFERENCES embedding_profiles(profile_id),
                to_bundle_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """,
            "INSERT INTO embedding_switch_intent SELECT * FROM embedding_switch_intent_saved",
            """
            CREATE TABLE analysis_model_selection (
                selection_key TEXT PRIMARY KEY CHECK(selection_key = 'current'),
                chat_profile_id TEXT REFERENCES chat_profiles(profile_id) ON DELETE SET NULL,
                chat_connection_revision INTEGER
                    CHECK(chat_connection_revision IS NULL OR chat_connection_revision >= 1),
                embedding_profile_id TEXT
                    REFERENCES embedding_profiles(profile_id) ON DELETE SET NULL,
                embedding_connection_revision INTEGER
                    CHECK(embedding_connection_revision IS NULL
                          OR embedding_connection_revision >= 0),
                selection_generation INTEGER NOT NULL DEFAULT 0 CHECK(selection_generation >= 0),
                updated_at TEXT NOT NULL
            )
            """,
            "INSERT INTO analysis_model_selection SELECT * FROM analysis_model_selection_saved",
            "DROP TABLE embedding_switch_intent_saved",
            "DROP TABLE analysis_model_selection_saved",
        ),
    ),
    Migration(
        version=35,
        name="explicit_chat_interface",
        statements=(
            "ALTER TABLE model_connections ADD COLUMN chat_api TEXT NOT NULL "
            "DEFAULT 'chat_completions' CHECK(chat_api IN ('chat_completions', 'responses'))",
        ),
    ),
    Migration(
        version=36,
        name="visitor_gateway_owner_port",
        statements=(
            "ALTER TABLE visitor_gateway_settings ADD COLUMN visitor_port INTEGER "
            "CHECK (visitor_port IS NULL OR visitor_port BETWEEN 1024 AND 65535)",
        ),
    ),
    Migration(
        version=37,
        name="faq_no_match_reason",
        statements=(
            "ALTER TABLE faq_entries ADD COLUMN no_match_reason TEXT CHECK ("
            "no_match_reason IS NULL OR no_match_reason IN ("
            "'MODEL_INSUFFICIENT_EVIDENCE', 'ENVELOPE_SCHEMA_INVALID', 'SOURCE_ID_UNKNOWN', "
            "'MODEL_AUTHORED_MARKUP', 'INFERENCE_CYCLE', 'SELECTED_MAP_INVALID', "
            "'ALL_SEGMENTS_DROPPED', 'VALIDATION_UNEXPECTED', 'NO_EVIDENCE_SELECTED'))",
        ),
    ),
    Migration(
        version=38,
        name="faq_site_languages",
        statements=(
            """
            CREATE TABLE faq_entries_v38 (
                entry_id TEXT PRIMARY KEY,
                question_key TEXT NOT NULL,
                bundle_id TEXT NOT NULL,
                locale TEXT NOT NULL,
                question TEXT NOT NULL,
                topic TEXT,
                claim_kind TEXT NOT NULL CHECK(claim_kind IN
                    ('role', 'responsibility', 'achievement', 'context')),
                answer_markdown TEXT,
                citations_json TEXT NOT NULL DEFAULT '[]',
                diagnostics_json TEXT NOT NULL DEFAULT '[]',
                coverage_status TEXT NOT NULL DEFAULT 'unchecked' CHECK(coverage_status IN
                    ('unchecked', 'answered', 'partially_answered', 'no_relevant_content')),
                review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state IN
                    ('pending', 'approved', 'rejected')),
                rewrite_json TEXT,
                error_code TEXT,
                revision INTEGER NOT NULL DEFAULT 1 CHECK(revision > 0),
                variants_json TEXT NOT NULL DEFAULT '[]' CHECK (
                    length(variants_json) BETWEEN 2 AND 8192
                    AND json_valid(variants_json)
                    AND json_type(variants_json) = 'array'
                    AND json_array_length(variants_json) <= 8
                ),
                no_match_reason TEXT CHECK (
                    no_match_reason IS NULL OR no_match_reason IN (
                        'MODEL_INSUFFICIENT_EVIDENCE', 'ENVELOPE_SCHEMA_INVALID',
                        'SOURCE_ID_UNKNOWN', 'MODEL_AUTHORED_MARKUP', 'INFERENCE_CYCLE',
                        'SELECTED_MAP_INVALID', 'ALL_SEGMENTS_DROPPED',
                        'VALIDATION_UNEXPECTED', 'NO_EVIDENCE_SELECTED')),
                UNIQUE(locale, question_key)
            )
            """,
            "INSERT INTO faq_entries_v38(rowid, entry_id, question_key, bundle_id, locale, "
            "question, topic, claim_kind, answer_markdown, citations_json, diagnostics_json, "
            "coverage_status, review_state, rewrite_json, error_code, revision, variants_json, "
            "no_match_reason) SELECT rowid, * FROM faq_entries ORDER BY rowid",
            "DROP TABLE faq_entries",
            "ALTER TABLE faq_entries_v38 RENAME TO faq_entries",
        ),
    ),
    Migration(
        version=39,
        name="builtin_compute_device",
        statements=(
            "ALTER TABLE embedding_profiles ADD COLUMN compute_device TEXT NOT NULL "
            "DEFAULT 'cpu' CHECK(compute_device IN ('cpu', 'gpu'))",
        ),
    ),
    Migration(
        version=40,
        name="analysis_context_overflow_reason",
        statements=(
            "ALTER TABLE analysis_batch_items RENAME COLUMN error_reason TO legacy_error_reason",
            "ALTER TABLE analysis_batch_items ADD COLUMN error_reason TEXT "
            "CHECK(error_reason IS NULL OR error_reason IN ("
            "'NO_ELIGIBLE_CONTENT', 'PROVIDER_OUTPUT_SCHEMA_INVALID', "
            "'PROVIDER_OUTPUT_LIMIT_REACHED', 'PROVIDER_EVIDENCE_ID_INVALID', "
            "'PROVIDER_PERSONAL_INFERENCE_REJECTED', 'PROVIDER_CONTEXT_OVERFLOW'))",
            "UPDATE analysis_batch_items SET error_reason = legacy_error_reason",
        ),
    ),
    Migration(
        version=41,
        name="chat_usage_settings",
        statements=(
            """
            CREATE TABLE chat_usage_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                visitor_daily_limit INTEGER NOT NULL DEFAULT 20
                    CHECK (visitor_daily_limit BETWEEN 1 AND 10000),
                global_daily_ceiling INTEGER
                    CHECK (global_daily_ceiling IS NULL
                           OR global_daily_ceiling BETWEEN 1 AND 1000000),
                input_price_per_million REAL
                    CHECK (input_price_per_million IS NULL OR input_price_per_million >= 0),
                output_price_per_million REAL
                    CHECK (output_price_per_million IS NULL OR output_price_per_million >= 0),
                price_currency TEXT NOT NULL DEFAULT 'USD'
                    CHECK (length(price_currency) BETWEEN 1 AND 8)
            )
            """,
            "INSERT INTO chat_usage_settings(id) VALUES (1)",
            """
            CREATE TABLE visitor_daily_usage (
                usage_date TEXT NOT NULL,
                ip_hmac TEXT NOT NULL
                    CHECK(length(ip_hmac) = 64 AND ip_hmac NOT GLOB '*[^0-9a-f]*'),
                accepted_count INTEGER NOT NULL CHECK (accepted_count >= 0),
                PRIMARY KEY (usage_date, ip_hmac)
            )
            """,
            "ALTER TABLE daily_usage ADD COLUMN usage_reported_count INTEGER NOT NULL "
            "DEFAULT 0 CHECK (usage_reported_count >= 0)",
        ),
    ),
    Migration(
        version=42,
        name="visitor_gateway_identity_source",
        statements=(
            "ALTER TABLE visitor_gateway_settings ADD COLUMN visitor_identity TEXT NOT NULL "
            "DEFAULT 'aggregate' CHECK (visitor_identity IN "
            "('aggregate', 'cloudflare', 'cloudflare_worker'))",
        ),
    ),
    Migration(
        version=43,
        name="chat_answer_settings",
        statements=(
            """
            CREATE TABLE chat_answer_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                chunk_count INTEGER NOT NULL DEFAULT 20
                    CHECK (chunk_count BETWEEN 1 AND 20),
                tools_enabled INTEGER NOT NULL DEFAULT 1
                    CHECK (tools_enabled IN (0, 1))
            )
            """,
            "INSERT INTO chat_answer_settings(id) VALUES (1)",
        ),
    ),
)


class RuntimeDatabase:
    """Create and migrate only ``REPONPC_DATA_DIR/runtime.sqlite``."""

    # A WAL transition takes an exclusive SQLite lock.  SQLite's WAL negotiation
    # can race with another startup connection before either owner has applied
    # migrations, so process-wide startup negotiation is serialized alongside
    # the per-database migration lock. Normal connections remain concurrent.
    _initialization_locks: ClassVar[dict[Path, threading.RLock]] = {}
    _initialization_locks_guard: ClassVar[threading.Lock] = threading.Lock()
    _journal_mode_lock: ClassVar[threading.RLock] = threading.RLock()

    def __init__(self, data_dir: Path, *, busy_timeout_ms: int = DEFAULT_BUSY_TIMEOUT_MS) -> None:
        if data_dir.name.casefold() == "index.sqlite":
            raise RuntimeDatabaseError("runtime_data_dir_invalid")
        if busy_timeout_ms <= 0:
            raise ValueError("busy_timeout_ms must be positive")
        self._data_dir = data_dir
        self._busy_timeout_ms = busy_timeout_ms

    @property
    def database_path(self) -> Path:
        """Return the sole mutable database location without opening it."""

        return self._data_dir / "runtime.sqlite"

    def initialize(self, *, migrations: Sequence[Migration] = MIGRATIONS) -> None:
        """Apply schema revisions and validate integrity before runtime use."""

        with (
            self._journal_mode_lock,
            self._initialization_lock(),
            self._configured_initialization_connection() as connection,
        ):
            self._apply_migrations(connection, migrations)
            self._check_integrity(connection)

    @contextmanager
    def connection(self) -> Iterator[sqlite3.Connection]:
        """Open a configured connection and reliably close it after use."""

        connection = self._open()
        try:
            yield connection
        finally:
            connection.close()

    @contextmanager
    def _configured_initialization_connection(self) -> Iterator[sqlite3.Connection]:
        """Open the one connection allowed to change the persistent WAL mode."""

        connection = self._open(configure_journal_mode=True)
        try:
            yield connection
        finally:
            connection.close()

    def schema_version(self) -> int:
        """Return the most recently committed migration version, or zero."""

        with self.connection() as connection:
            if not self._has_migration_table(connection):
                return 0
            row = connection.execute(
                "SELECT COALESCE(MAX(version), 0) FROM runtime_schema_migrations"
            ).fetchone()
            return int(row[0])

    def check_integrity(self) -> None:
        """Run the same bounded SQLite integrity check used at startup."""

        if not self.database_path.is_file():
            raise RuntimeDatabaseError("runtime_database_missing")
        with self.connection() as connection:
            self._check_integrity(connection)

    def backup_to(self, destination: Path) -> Path:
        """Create and verify one online SQLite backup without overwriting files."""

        target = destination.resolve()
        source = self.database_path.resolve()
        if not source.is_file():
            raise RuntimeDatabaseError("runtime_database_missing")
        if target == source or target.exists() or not target.parent.is_dir():
            raise RuntimeDatabaseError("runtime_backup_target_invalid")
        temporary = target.with_name(f".{target.name}.{uuid.uuid4().hex}.tmp")
        try:
            with self.connection() as connection:
                backup = sqlite3.connect(temporary)
                try:
                    connection.backup(backup)
                    self._check_integrity(backup)
                finally:
                    backup.close()
            temporary.replace(target)
        except RuntimeDatabaseError:
            temporary.unlink(missing_ok=True)
            raise
        except (OSError, sqlite3.Error) as exc:
            temporary.unlink(missing_ok=True)
            raise RuntimeDatabaseError("runtime_backup_failed") from exc
        return target

    def bundle_state(self) -> BundleRuntimeState:
        """Return the one safe runtime bundle-state row, creating no index data."""

        with self.connection() as connection:
            row = connection.execute(
                """
                SELECT active_bundle_id, previous_bundle_id, pinned_bundle_id,
                       manifest_etag, last_checked_at
                FROM bundle_state WHERE state_key = 'current'
                """
            ).fetchone()
        if row is None:
            return BundleRuntimeState(None, None, None, None, None)
        return BundleRuntimeState(
            active_bundle_id=str(row["active_bundle_id"]) if row["active_bundle_id"] else None,
            previous_bundle_id=str(row["previous_bundle_id"])
            if row["previous_bundle_id"]
            else None,
            pinned_bundle_id=str(row["pinned_bundle_id"]) if row["pinned_bundle_id"] else None,
            manifest_etag=str(row["manifest_etag"]) if row["manifest_etag"] else None,
            last_checked_at=str(row["last_checked_at"]) if row["last_checked_at"] else None,
        )

    def save_bundle_state(self, state: BundleRuntimeState) -> None:
        """Atomically persist safe activation metadata in mutable runtime.sqlite."""

        with self.connection() as connection:
            try:
                connection.execute("BEGIN IMMEDIATE")
                connection.execute(
                    """
                    INSERT INTO bundle_state(
                      state_key, active_bundle_id, previous_bundle_id, pinned_bundle_id,
                      manifest_etag, last_checked_at
                    ) VALUES ('current', ?, ?, ?, ?, ?)
                    ON CONFLICT(state_key) DO UPDATE SET
                      active_bundle_id = excluded.active_bundle_id,
                      previous_bundle_id = excluded.previous_bundle_id,
                      pinned_bundle_id = excluded.pinned_bundle_id,
                      manifest_etag = excluded.manifest_etag,
                      last_checked_at = excluded.last_checked_at
                    """,
                    (
                        state.active_bundle_id,
                        state.previous_bundle_id,
                        state.pinned_bundle_id,
                        state.manifest_etag,
                        state.last_checked_at,
                    ),
                )
                connection.execute("COMMIT")
            except sqlite3.Error as exc:
                self._rollback(connection)
                raise RuntimeDatabaseError("runtime_bundle_state_failed") from exc

    def _initialization_lock(self) -> threading.RLock:
        """Return the process-local startup lock for this exact runtime database."""

        key = self.database_path.resolve(strict=False)
        with self._initialization_locks_guard:
            return self._initialization_locks.setdefault(key, threading.RLock())

    def _open(self, *, configure_journal_mode: bool = False) -> sqlite3.Connection:
        try:
            self._data_dir.mkdir(parents=True, exist_ok=True)
            connection = sqlite3.connect(
                self.database_path,
                timeout=self._busy_timeout_ms / 1_000,
                isolation_level=None,
            )
        except (OSError, sqlite3.Error) as exc:
            raise RuntimeDatabaseError("runtime_open_failed") from exc
        try:
            connection.row_factory = sqlite3.Row
            connection.execute("PRAGMA foreign_keys = ON")
            connection.execute(f"PRAGMA busy_timeout = {self._busy_timeout_ms}")
            if configure_journal_mode:
                connection.execute("PRAGMA journal_mode = WAL")
        except sqlite3.Error as exc:
            connection.close()
            raise RuntimeDatabaseError("runtime_configuration_failed") from exc
        return connection

    @staticmethod
    def _has_migration_table(connection: sqlite3.Connection) -> bool:
        row = connection.execute(
            "SELECT 1 FROM sqlite_master "
            "WHERE type = 'table' AND name = 'runtime_schema_migrations'"
        ).fetchone()
        return row is not None

    @staticmethod
    def _validate_migrations(migrations: Sequence[Migration]) -> tuple[Migration, ...]:
        ordered = tuple(sorted(migrations, key=lambda migration: migration.version))
        versions = [migration.version for migration in ordered]
        if (
            not ordered
            or any(version <= 0 for version in versions)
            or len(versions) != len(set(versions))
        ):
            raise ValueError("migrations must have unique positive versions")
        return ordered

    def _apply_migrations(
        self,
        connection: sqlite3.Connection,
        migrations: Sequence[Migration],
    ) -> None:
        ordered = self._validate_migrations(migrations)
        try:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS runtime_schema_migrations (
                    version INTEGER PRIMARY KEY,
                    name TEXT NOT NULL,
                    applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            applied = {
                int(row["version"]): str(row["name"])
                for row in connection.execute(
                    "SELECT version, name FROM runtime_schema_migrations"
                ).fetchall()
            }
            for migration in ordered:
                applied_name = applied.get(migration.version)
                if applied_name is not None:
                    if applied_name != migration.name:
                        raise RuntimeDatabaseError("runtime_migration_mismatch")
                    continue
                for statement in migration.statements:
                    connection.execute(statement)
                connection.execute(
                    "INSERT INTO runtime_schema_migrations(version, name) VALUES (?, ?)",
                    (migration.version, migration.name),
                )
            connection.execute("COMMIT")
        except RuntimeDatabaseError:
            self._rollback(connection)
            raise
        except sqlite3.Error as exc:
            self._rollback(connection)
            raise RuntimeDatabaseError("runtime_migration_failed") from exc

    @staticmethod
    def _rollback(connection: sqlite3.Connection) -> None:
        if connection.in_transaction:
            connection.execute("ROLLBACK")

    @staticmethod
    def _check_integrity(connection: sqlite3.Connection) -> None:
        try:
            row = connection.execute("PRAGMA quick_check").fetchone()
        except sqlite3.Error as exc:
            raise RuntimeDatabaseError("runtime_integrity_failed") from exc
        if row is None or str(row[0]).casefold() != "ok":
            raise RuntimeDatabaseError("runtime_integrity_failed")
