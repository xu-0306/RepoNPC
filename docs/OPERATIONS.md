# RepoNPC v1 Operations Guide

**2026-10-12 sharing amendment (FR-024 / AC-028):** Follow the [README export contract](PROFILE_README_EXPORT_CONTRACT_2026-10-12.md) and bilingual [Pages guide](PAGES_SHARING_GUIDE.md). Preview/download uses the applied public snapshot and verified existing Pages image. Place README.md at the root of the public repository matching the account name; preserve existing README content and the manual copy-card path. Failed or stale verification requires export/upload/verify recovery, not a new hosting service.

**2026-10-03 built-in setup:** migration 34 adds `builtin_onnx` with a null
connection reference/revision zero while preserving external profile rows, active
uniqueness, analysis selections and switch intent. Back up the private data
directory before upgrading a real runtime; use matching frontend/backend. No real
owner runtime was migrated in this development run. In AI setup, explicitly choose
the built-in download, an external service or manual continuation. The manifest
shows 2,289,765,790 bytes and MIT/source information. Downloading uses the private
`models/bge-m3-<full-revision>` directory; cancellation retains verified partial
work in its sibling `.download` directory for explicit resume. Do not delete or
edit these files while an operation runs. Each complete file is verified before
publication; downloaded files alone do not select/activate a model. Test it and
confirm the analysis role, or explicitly rebuild and activate through the existing
model card. Invalid final artifacts fail closed and require operator review;
RepoNPC never overwrites a preexisting invalid final directory automatically.

Device checks run only when requested. Unknown RAM/GPU values stay unknown. The
verified chat catalog currently has no entries, and speed estimates are unavailable;
no hardware guarantees or live model compatibility are claimed. The canirun.ai link
does not automatically transmit device information.

Individual catalog cards show the existing resource grade, reasons, unknown
readings, source/license and dated bilingual answer-format evidence. Choose a
card to open the Chat form, then explicitly fill its model name, confirm the
service, add, test and select. An in-progress edit must be completed or cancelled
before filling a new catalog model. No download, service choice or activation is
automatic; the CPU estimate does not imply GPU offload. See the
[A7 card contract](A7_MODEL_CARDS_IMPLEMENTATION_2026-10-03.md).

**2026-09-29 A5 runtime upgrade (implementation in progress):** Migration 31 adds
bound appearance state and session-owned background drafts to runtime SQLite.
It preserves existing migrations, bundles, model selections and saved portfolio
content. Use the matching rebuilt frontend/backend and the normal stopped-service
private data-directory backup before an actual upgrade. Appearance artifacts and
private source receipts live under `scene-appearance`; draft images live under
`scene-background-drafts`, beside the retained bundles. Back up these directories
together with runtime SQLite and `local-portfolio`, so applied settings and image
identities remain consistent. A portable public YAML backup needs its configured
canonical character and applied `assets/scene/<hash>.png|webp` file. Session draft
URLs and transient preview IDs are not portable. This development run uses fresh
synthetic runtimes only; it has not migrated or restarted the owner's service.
Expired background URLs stop serving immediately; draft-file collection runs at
startup and in the existing runtime cleanup cycle (60 seconds by default). A
stopped host performs collection on its next startup.
Migration 32 preserves existing reviewed FAQ and adds approval-bound question
variants. Migration 33 adds the private Pages settings and verification row;
normal runtime backup includes it. Rebuilt frontend and backend must agree on
all three migrations. The read-only export GET rebuilds the public ZIP without
changing state. Upload the public ZIP manually, then use the owner-triggered
check against the exact configured Pages entrance and manifest. Verification
for README preview/download additionally checks only the fixed locale GIF under
that verified base path against the current export bytes, without changing state.
Pages entrance/manifest verification
rebuilds the expected manifest locally and stores only the URL, digest and time
of a successful match; changing local bundle, appearance, FAQ or gateway
origins does not automatically clear that state. This is distinct from A1's
owner-reported gateway external check. No upload or public activation has been
performed. Follow the [A5 contract](A5_VISITOR_APPEARANCE_EXPORT_CONTRACT.md)
and [bilingual Pages guide](PAGES_SHARING_GUIDE.md); final local gates remain open.

**2026-09-28 approved A1 operations (OR-027 / ADR-053):** Follow [the frozen gateway contract](A1_FUNNEL_GATEWAY_CONTRACT.md) for `REPONPC_ADMIN_ORIGINS`, visitor port/proxy settings, migration 30, private configure/start/stop/check endpoints and backup/restore. Production uses a separate visitor loopback listener (8001 by default, or the port stored in the admin gateway form); the full application/evaluation launcher must never be a Funnel target. Local gateway stop is distinct from official Funnel off. Tailscale login/authorization/commands remain owner-operated; RepoNPC stores no Tailscale credentials. A dated owner report from a non-tailnet network is separate from local readiness and configuration. Restart/restore requires new external confirmation. The opt-in Linux `compose.funnel.yml` uses host networking, removes inherited published ports and binds both application and gateway to host loopback; Compose baseline is 2.24.4+. Implementation and local verification are in progress; no real Funnel or external acceptance is claimed.

Before the opt-in Linux recipe, run `python scripts/funnel_compose_preflight.py`; an unavailable, prerelease, malformed or older Compose version stops this preflight. Then resolve `docker compose -f compose.yml -f compose.funnel.yml config --quiet` and use the same files for `up`. Preserve existing `.env` and runtime backups; RepoNPC does not enable Funnel through this recipe.

**2026-09-28 A4 runtime upgrade:** Migration 29 adds reviewed FAQ state and saved rewrite associations to `runtime.sqlite`; ordinary runtime backup/reopen includes them. Back up the existing private data directory before upgrade. Approval is exact-bundle-bound and never changes bundle bytes; after a new bundle, regenerate/review stale FAQ candidates. Regeneration replaces the latest candidate and does not preserve older approvals for automatic rollback restoration. The explicit check uses models but never blocks preparation/sharing. JSON download contains approved-current public answer/citations only. See [A4 routes and continuation](A4_COVERAGE_FAQ_IMPLEMENTATION.md); Pages/offline export remains A5.

**Completion-direction status (2026-10-20, ADR-048):** The Windows installer, explicit built-in bge-m3 download, Pages export and A1 visitor gateway are implemented locally; release acceptance remains pending. See [the completion direction contract](COMPLETION_DIRECTION_CONTRACT_2026-09-26.md), [Windows packaging](../packaging/windows/README.md) and the [Linux Funnel recipe](../README.md#linux訪客-gateway-與主機-tailscale).

**2026-09-22 local-publication amendment (ADR-046):** The owner authorized implementation of the local-first NPC and guided GitHub card journey. [Local publication contract](LOCAL_PUBLICATION_CONTRACT_2026-09-22.md) supersedes GitHub-only configuration/build/activation transport; all validation, attribution, privacy and last-known-good requirements remain. Implementation/acceptance evidence must distinguish local tests from actual public deployment.

**Owner-approved URL editing exception (2026-09-12, ADR-029; FR-038/040, AC-055/057):** The owner explicitly requested that replacing a managed service URL prefill its saved value. Only `POST /api/admin/model-connections/{connection_id}/edit-endpoint`, guarded by the existing owner session, same-origin check and CSRF, may return `{connection_id, revision, base_url}` with `Cache-Control: no-store`. It accepts no arbitrary URL, reads the exact current encrypted revision, rejects host-managed/unknown connections with 404 and unavailable secret storage with 503, and makes no provider request or mutation. List/detail metadata remains URL-free; API keys, secret references and environment values are never returned. The UI fetches only on the explicit Replace URL action, keeps the result in the active form only, clears it on cancel/toggle-off/teardown, and ignores responses after a form or revision change. Loading disables URL editing/submission; failure permits retry or manual entry. No readback URL may enter browser storage, public drafts, exports, logs or snapshots. This narrow exception supersedes earlier blanket stored-URL readback prohibitions; stored-key prohibitions and destination-change credential rules remain unchanged.

**Environment-connection control amendment (2026-09-12, ADR-031):** The authenticated model-service panels can replace or delete startup-environment defaults. Replacement asks for the complete new URL because the environment value is never displayed; the resulting owner-managed revision takes precedence on later starts. If the old connection has a key, explicitly replace or remove it; a no-key Ollama connection may remain no-key. Delete dependent model profiles first. Successful connection deletion persists a secret-free suppression marker, so leaving the environment variable unchanged does not recreate the card. Back up and restore runtime SQLite together with the model-secret key; the override table is part of runtime migration 21.

**Connection-rebinding amendment (2026-09-13, ADR-032):** Changing an effective service setting now updates directly referencing editable model candidates in the same transaction, clears their prior test evidence, refreshes their cards, and asks for one explicit retest; do not edit-save each model again. Public-active, previous last-known-good, reindexing, and frozen batch work stay on their historical provider revision. Migration 22 repairs safe candidates stranded by earlier updates and adds no endpoint/key readback or automatic model call.

**Session-resume amendment (2026-09-13, ADR-033):** Reloading `/admin` now resumes a still-valid HttpOnly-cookie session through strict same-origin `POST /api/admin/session/resume`; it does not require another launcher grant. CSRF remains in browser memory and is reissued only for the valid session. Expired, revoked, or boundary-invalid sessions continue to show the launcher/password recovery surface.

**Status:** Draft operational contract through approved Technical Specification 0.3.1; connection/profile implementation is present, model-first guided integration and release evidence remain pending
**Audience:** a single owner self-hosting RepoNPC

Technical Specification 0.2.1 and ADR-015 through ADR-028 freeze the index CLI, external embedding profiles, deployment-aware private administration, profile-specific owner access, guided owner-onboarding, vLLM provider preset, anonymous public GitHub resolution, and bounded GitHub batch-analysis contracts. The 0.2.0 local-launch implementation and 0.2.1 OAuth/public-read PAT removal are integrated. Phase 5 still owns the final clean-host, live-provider, real GitHub Profile/browser, Compose, CLI, backup/restore, and release-document checks.

This guide defines the operating experience the implementation must provide. Implemented commands are exercised at their delivery-phase gates; prospective commands must still be exercised and corrected against the release candidate before this document is marked complete.

The 0.1.9 amendment makes external embedding profiles mandatory and keeps administration private through SSH/VPN or route allowlisting. The 0.2.0 amendment separates access by deployment profile: `loopback_evaluation` uses a passwordless one-use launcher grant, while `production` and every non-loopback administration path retain local password setup/recovery. The 0.2.1 amendment removes GitHub OAuth and browser-entered public-read PATs; public discovery/analysis uses anonymous REST capacity. A non-standard port is not a security control.

The 2026-08-30 audit and ordered release fixes are tracked in `SPEC_AND_ENGINEERING_REMEDIATION_PLAN.md`. In particular, a command shown as a planned release contract below is not an assertion that the current CLI implements it.

## 1. Deployment topology

The supported production shape is:

- one RepoNPC application container serving built React assets and FastAPI under one origin;
- one persistent data volume containing runtime SQLite, downloaded bundles, active/previous pointers, and safe update state;
- a public HTTPS reverse proxy/load balancer supplied by the operator;
- an explicitly configured external OpenAI-compatible service, private vLLM service, or private Ollama service;
- a manually uploaded GitHub Pages static shell containing the verified visitor chat page;

The application listener is private to the host/container network. The reverse proxy may publish visitor routes, but `/admin` and `/api/admin/*` MUST be denied to public Internet networks and exposed only through loopback, a private LAN/VPN, or an allowlisted management network. For a headless host, the preferred path is an SSH tunnel to the same Web Admin; do not publish a second management port.

No PostgreSQL, Redis, vector database, or indexer process is required in the public deployment. Multiple application replicas are outside v1.

## 2. Prerequisites

- A public GitHub account/profile and same-name repository for the README card.
- Owner-selected public GitHub repositories.
- Docker Engine with Compose v2 on x86_64 Linux (reference host: 4 CPU cores, 8 GB RAM plus chat-model needs).
- A public domain and HTTPS termination.
- A supported chat model plus at least one external embedding provider (`ollama`, `vllm`, or generic `openai_compatible`) compatible with the built index. The local sentence-transformers runtime is not a production prerequisite.
- A GitHub Pages repository where the owner can upload the exported static shell. No GitHub token is required by the local admin flow.

## 3. Prepare public configuration

An empty GitHub project reports permanent `EMPTY_REPOSITORY` (ADR-075): 「這個 GitHub repository 是空專案，沒有內容可以分析。請改選其他專案。」 / "This GitHub repository is an empty project, so there is nothing to analyze. Choose another project." Choose another project; waiting or automatic retries will not populate it. The zero-size discovery warning and selection remain available.

1. Copy `reponpc.example.yml` to `reponpc.yml` in the configured repository.
2. Replace placeholder profile, including the required confirmed `github_login` and optional `aliases`, repository slugs, owner claims, links, and character/card values.
3. Keep only public information. Never add tokens, password hashes, API keys, internal URLs, or private-repository names.
4. Validate the same file through the local CLI before preparation.
5. Review every owner claim as a public statement that may be cited verbatim by visitors.

The default configuration repository may be the GitHub Profile repository (`owner/owner`) or a separate public deployment repository.

Existing `reponpc.yml` files created before FR-045 need a confirmed `profile.github_login` before the next validation or index build. An old active bundle remains in place if the updated configuration fails validation.

### Guided setup (0.1.4)

An authenticated new owner normally uses the guided flow instead of authoring YAML first:

1. Enter a GitHub username/profile URL or manually add a public repository slug/URL. The profile step prefills `github_login` from the configured repository owner when available, otherwise from the entered account; confirm or correct it before generating the draft.
2. Select from public metadata. Discovery uses unauthenticated GitHub API capacity and may ask the owner to retry after GitHub rate limiting.
3. Confirm the exact selected repositories before any source is downloaded or model capacity is consumed.
4. Choose either `Analyze for suggestions` or `Continue manually`. Analysis is optional and consumes GitHub/provider capacity; the manual action is available before preflight and on every blocker/failure, without requiring a failed request. The current 0.1.7 implementation may analyze the confirmed set as one durable bounded batch.
5. Explain personal contribution and review facts, model inferences, and proposed owner assertions separately. Confirm or edit role/summary/claims before draft generation. Model unavailability never blocks manual contribution entry.
   Contribution suggestions use a fixed 16,384-token output allowance that reasoning and answer share; visitor and repository-analysis budget settings do not tune it. A local reasoning model can take about a minute (about 50 seconds measured with Qwen3.5-9B on Ollama). A smaller configured context lowers the allowance to half of the context at most, and to what the request leaves free; only when nothing is left does the request fail safely before any provider call. If the provider reports an output limit, returns an invalid structure, or cannot safely fit the request in context, the UI shows a bounded bilingual error and keeps manual entry available. Do not treat partial output as a draft. Editing an already confirmed proposal requires confirming the edited version again.
6. Use Back/Edit selection when needed. Changing a repository/ref/include/exclude identity invalidates only its selection-bound plan/result; removed repositories lose only their own contribution data, while profile and unaffected repository input remain. `Start over` is a separate confirmed destructive action.
7. Validate and preview with the existing model-free local operations, then copy or download `reponpc.yml` for the local preparation flow.

Existing saved configuration is loaded into the guided editor for return editing. Unsaved guided state is limited to the current authenticated browser session and clears on logout or successful save. Saving or downloading does not make private data safe: the resulting configuration is intended to become public. Raw repository bodies, provider prompts/outputs, credentials, tokens, and private provider URLs are never saved in browser storage; guided draft generation preserves configuration fields outside the guided surface.

Version 0.3.0 supersedes the earlier fixed analysis envelope with configurable active-work and inactivity budgets. Each repository defaults to 1,800 active seconds and each provider operation to a 300-second socket/inactivity ceiling; archive, index, shared-provider capacity, owner pause and GitHub rate waiting do not spend active time. Analysis uses only the selected frozen provider/model plus anonymous REST capacity, has no credential/provider fallback, shares generation capacity fairly, and does not consume the anonymous public daily-chat counter. These constraints do not make analysis mandatory: manual authoring, validation, preview, copy, and download remain available.

Version 0.3.1 separates two recovery operations. `Retry` continues the same analysis round only while its effective persisted/current-policy generation-attempt and active-time budgets both have capacity and the failed item has no successor. Snapshots retain the round's historical limits and report the current recovery limits separately. When either budget is exhausted, the authenticated owner may explicitly reanalyze selected failed items in a successor round. The successor keeps the original commit, include/exclude policy and frozen model pair by default, retains the source batch and successful sibling results until their ordinary TTL, and resets counters only for the new round. A source item can feed only one direct successor and cannot later return to same-round retry. Choosing the current model pair requires explicit confirmation of the displayed selection generation; a later selection change returns a conflict for renewed review. Runtime migration 26 adds only secret-free source batch/item IDs, round number and failure stage and clears stale active-clock starts on already stopped v25 items. Migration 27 backfills a durable source-consumed marker and adds bounded request receipts. Startup recovery removes expired terminal data and orphaned receipts before recovering leases; a separate stoppable cleanup task continues while the app runs, and an expired snapshot read fails closed and triggers cleanup. Back up and restore the runtime database as one unit as before.

Treat connections as independent capabilities rather than one global ready flag:

- **Sign in:** local-launch or production password access is independent of GitHub.
- **Read public repositories for analysis:** anonymous REST capacity affects discovery/analysis; no OAuth or public-read PAT is requested.
- **AI analysis:** provider readiness affects suggestions, not owner-entered contribution text.
- **Prepare locally:** local validation and bundle readiness affect activation, not draft authoring or copy/download.

Every unavailable primary action must state which capability is missing, how to configure/recheck it, and which unaffected local action remains available. Cache hits, semaphore counts, rate-budget internals, and predictive estimates belong in Advanced diagnostics rather than the first-run critical path.

## 4. Create deployment secrets and the owner session

Generate a unique IP pseudonymization key (example operator command):

```bash
openssl rand -base64 48
```

Store GitHub/provider/IP-HMAC values in separate files in the repository-local `secrets/` directory
(which is excluded from the image build context), mounted read-only below `/run/secrets/` by
`compose.yml`. Point the corresponding `_FILE` variables at `/run/secrets/<name>` in `.env`; do not
set both direct and file forms. Create the directory and files before starting Compose, and restrict
their permissions to the deployment operator.

Windows Docker Desktop bind mounts from a Windows filesystem appear group/world-readable inside the Linux container and fail with `unsafe_secret_permissions`. Linux is the supported production host. For local Docker Desktop evaluation only, the direct `REPONPC_CHAT_API_KEY`, `REPONPC_EMBEDDING_API_KEY` and `REPONPC_IP_HASH_KEY` forms are accepted; clear each corresponding `_FILE` and never set both forms.

Startup environment errors list only sorted, deduplicated variable names and codes, for example `deployment environment is invalid: REPONPC_IP_HASH_KEY_FILE (unsafe_secret_permissions)` (ADR-069). No issue message, value or path is printed.

For `production`, start the application after configuring the IP-HMAC key, then issue a setup code against the persistent runtime volume:

```bash
docker compose exec app reponpc admin setup-code
```

The command prints one random 256-bit code. It expires after 15 minutes, a new invocation invalidates the prior unused code, and runtime SQLite stores only its SHA-256 digest. Open `/admin` through loopback/SSH/VPN and enter that code with your chosen local username/password. Production passwords must contain 15–128 Unicode code points; no uppercase, number, or symbol composition rule applies, but common/compromised passwords are rejected. Owner creation, Argon2id hashing, code consumption, and the initial session commit atomically; after success, setup cannot be reopened.

For the local Windows `loopback_evaluation` launcher, do not run setup-code and do not create an account. After readiness the launcher runs the equivalent of `reponpc admin launch-token`, stores only a two-minute one-use grant digest, and opens `/admin#local-launch=<grant>`. The browser exchanges it for the normal protected session and removes the fragment immediately. Refreshing or reopening `/admin` in that browser resumes the still-valid session without another grant; a direct visit with no valid session shows the relaunch instruction. If any bind/base URL/host setting is non-loopback or trusted-proxy handling is enabled, environment validation must reject this profile before startup.

There is no RepoNPC default username or password. For automated/pre-provisioned legacy deployments only, the non-echoing `docker compose run --rm app reponpc admin hash-password` command may be used to set both `REPONPC_ADMIN_USERNAME` and `REPONPC_ADMIN_PASSWORD_HASH`. Providing that pair disables the Web first-owner flow.

Restarting preserves the durable owner plus only hashed session and CSRF values in runtime SQLite. Refresh rotates the session and CSRF token, logout revokes the current session, and logout-all verifies the local password before incrementing the durable session epoch.

### GitHub public-read credential removal (0.2.1)

GitHub OAuth and browser-entered public-read PATs are retired. Do not create OAuth Apps; the retired client, callback and encryption-key variables are now rejected as unknown (ADR-071). Existing runtimes apply migration 14, which removes OAuth/public-read rows without decrypting them; protected backups may still contain encrypted legacy bytes. Migration 15 adds only bounded anonymous metadata/exact-SHA resolution cache rows and contains no token, archive, repository body, prompt, or provider body.

Public repository discovery and analysis use anonymous, fixed-origin REST requests and exact full commit SHA archives. Completed immutable resolution is reused after a rate reset, so a large 1–50 selection makes durable forward progress instead of restarting at repository one. Anonymous GitHub allows 60 core requests per hour. RepoNPC pauses new reads once 10 or fewer remain (ADR-118), so about 50 requests are usable in an hour; about 7 per project for analysis plus a first publish, then 3 per unchanged project once ADR-117 cached its data. When that pause blocks the publish page or the analysis step, the UI explains why, that nothing is lost and progress and settings are kept, and gives the wait and the local clock time; start the step again after that time. No GitHub token is used.

### Headless/private administration

Do not publish an admin listener to `0.0.0.0` on the public Internet, and do not treat a high or unusual port as protection. Bind the host port to loopback when possible. For a remote Linux host, forward the existing Web Admin through SSH and open it locally:

```bash
ssh -N -L 8090:127.0.0.1:8000 user@host
```

Then browse to `http://127.0.0.1:8090/admin`. Headless/SSH/VPN operation uses the `production` profile and its password even though the browser-facing end of an SSH tunnel is localhost; the passwordless launcher grant is reserved for a directly loopback-bound evaluation process with no trusted proxy. SSH is only the transport and does not create another authentication protocol. For a persistent GUI, use Tailscale/WireGuard or a LAN interface restricted by a firewall. If a public visitor site is required, configure the reverse proxy to allow only `/`, static assets, and `/api/public/*`; deny `/admin` and `/api/admin/*` except from the private management network.

### Local password recovery

If the owner forgets the password while the runtime volume is intact, run the host-only recovery command from the same release image:

```bash
docker compose exec app reponpc admin set-password --data-dir /var/lib/reponpc
```

The command creates or updates only the local Argon2id hash and applies the production policy. It does not reopen first-owner setup or print the password. Use it before moving a passwordless loopback runtime to production, or when a production password is forgotten. If the runtime database is lost, restore the protected backup first.

## 5. Configure the provider

### Provider-neutral setup and guided order (0.2.3 target)

The owner chooses chat and content-finder (embedding) models independently in Web Admin. No provider/model is preselected on a clean deployment. Enter the service protocol, API base URL, optional write-only API key and model name, explicitly test, then explicitly use the profile. Model lists are optional assistance; an unsupported list endpoint does not prevent testing a typed model ID. Tests use small synthetic inputs and may consume provider capacity.

The first-run AI path must complete both role selections before repository analysis: models -> repositories -> analysis -> contributions -> profile -> preview/draft. Welcome is not counted. The alternative manual path is available immediately and omits model setup/analysis rather than presenting them as completed. Model controls must be available from guided mode and contextual recovery, not only the advanced/raw-YAML surface.

Public gateways use HTTPS and a base path such as `https://api.example.com/v1`; append no operation path manually. Ollama native URLs use the private service base such as `http://127.0.0.1:11434`. Addresses are resolved from the RepoNPC host/container, not the visitor browser: container loopback points at the container, not the owner's desktop. Existing private-network validation still applies. Never expose a local model publicly to make an index runner reach it.

Host-managed environment/secret-file settings remain supported. Managed connections store keys through protected server storage and return only configured status, never their stored value or private address. Changing a destination requires an explicit credential choice. Preserve and test the secret store plus its separate host protection material during backup/restore; losing it must not silently create an empty store over existing encrypted data. Exact packaging/key-store setup is an implementation contract-preparation deliverable in `MODEL_SETUP_IMPLEMENTATION_HANDOFF.md`.

In Web Admin, a host-managed card may be edited or deleted. Editing requires the full replacement API address (for example `http://127.0.0.1:22434` when Ollama is not listening on 11434); RepoNPC does not reveal or prefill the environment URL. After saving, the card is owner-managed and later environment changes do not overwrite either the connection or its owner-edited model profile. Deletion fails safely while a Chat/Embedding profile still refers to the connection; move or delete those model settings first. Once deletion succeeds, restart does not recreate the environment card until runtime state is deliberately reset/restored by the operator.

When a saved connection's provider, URL, or key changes, RepoNPC automatically moves only its editable, inactive candidate model settings to the new revision and marks them as requiring a fresh model test. The model cards refresh after the save, so a second model edit-save is not part of recovery. Retest remains explicit because it sends synthetic provider requests. Public-active, previous last-known-good, currently reindexing, and already running analysis work keep the old protected revision; unrelated model settings do not change.

No-model startup must still reach health and protected administration. Manual drafting/preview/export remains usable. A tested chat service does not imply embeddings. Admin project analysis requires an explicitly selected tested chat/embedding pair but does not require a published bundle; it uses bounded temporary derived-index work and must not publish or activate that index. Public visitor chat remains unavailable until the separately validated compatible bundle and public model lifecycle are ready. A runtime connection does not imply the index runner can reach it. Index-builder credentials are provisioned independently; no UI export contains them. Figma and a managed GGUF/Hugging Face runtime are outside this implementation package.

**Historical checkpoint:** The 2026-09-10 model-flow defects and correction plan are recorded in `ONBOARDING_FLOW_IMPLEMENTATION_HANDOFF.md`; they are not the current-source status or a release-acceptance result.

### Private Ollama

Set `REPONPC_CHAT_PROVIDER=ollama`, its private base URL, model name, and honest context/output limits. Do not publish Ollama's port to the Internet. If Ollama runs on the Docker host, use the platform's documented private host gateway rather than a public address.

RepoNPC uses Ollama's native `GET /api/tags`, bounded selected-model `POST /api/show`, `POST /api/chat`, and `POST /api/embed` routes. Buffered admin/probe chat sets `stream: false`; ADR-057 public chat uses `stream: true`. Structured requests use `format`, and generation limits use `options.num_predict`. ADR-055 preserves reasoning ON for supported controls: boolean `think: true`, an exact advertised named reasoning default, or the backend default when support is unknown. It never silently disables reasoning or infers support from a model name. Each request sends bounded `options.num_ctx`, reduced by a smaller verified native context; metadata preparation consumes the outer operation budget rather than adding repeated calls or retries. Trace content is discarded; only the final answer is validated and returned.

Official references: [Ollama API introduction](https://docs.ollama.com/api/introduction), [chat](https://docs.ollama.com/api/chat), [embeddings](https://docs.ollama.com/api/embed), [structured outputs](https://docs.ollama.com/capabilities/structured-outputs), [thinking](https://docs.ollama.com/capabilities/thinking), [context](https://docs.ollama.com/context-length) and [parameter meanings](https://docs.ollama.com/modelfile).

The embedding profile/model used to build the bundle must exactly match runtime. After choosing Ollama, an optional recommendation is `qwen3-embedding:0.6b`; other curated choices include `bge-m3` and `embeddinggemma:300m`. None is a product default under 0.2.2. The local sentence-transformers adapter is benchmark/build-fixture-only. Model load or encode failure is explicit and never falls back to another provider/model.

#### Embedding model center

The Web Admin model center is provider-aware and keeps the primary path small:

- Ollama: show the curated catalog and models already installed on the configured Ollama host; an owner may explicitly pull or delete a bounded model ID, watch progress, and cancel. Pulls run on Ollama, not in the RepoNPC web process.
- vLLM: show models returned by the private `/v1/models` endpoint and let the owner probe/select one. The operator installs and serves the model on the vLLM host.
- Generic OpenAI-compatible: accept an explicit provider model ID and probe `/v1/embeddings`; there is no RepoNPC download action.

The catalog must show language coverage, context notes, license, approximate memory, and whether the provider supports pull/delete. RepoNPC never accepts arbitrary model URLs, local filesystem paths, shell commands, or unverified archives. After selecting a model, the UI shows probe result and reindex progress; it does not claim the profile is ready until a sample embedding and bundle identity check pass.

### OpenAI-compatible service

Set provider to `openai_compatible`, HTTPS base URL, model, and secret file. Confirm actual support for system role, structured output, usage, context, and timeout; RepoNPC capability configuration must not claim features the server lacks.

RepoNPC uses `GET /v1/models`, `POST /v1/chat/completions`, and `POST /v1/embeddings`. A successful model-list check verifies connection, authentication, response shape, and selected-model presence only; it does not prove model-specific chat, embedding, or structured-output behavior.

RepoNPC never silently moves between local and cloud providers. Operators should test health/status before sharing the public page.

Official references: [OpenAI API overview](https://developers.openai.com/api/reference/overview), [Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [embeddings](https://developers.openai.com/api/reference/resources/embeddings/methods/create), and [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs).

### Private vLLM service

Set `REPONPC_CHAT_PROVIDER=vllm`, use the server's `/v1` base URL, and configure the exact served chat model. The model must support chat and have a valid chat template. The preset reuses RepoNPC's OpenAI-compatible transport but permits an explicitly configured private HTTP address; it does not create a third protocol or fallback path.

For embeddings, run an embedding/pooling model with the OpenAI-compatible `/v1/embeddings` endpoint and set `REPONPC_EMBEDDING_PROVIDER=vllm`. A generative chat model does not imply embedding support, so chat and embedding may use different vLLM instances, base URLs, models, and server-only API-key files. The embedding bundle identity remains `openai_compatible` and must exactly match at build/runtime.

Do not expose vLLM directly to the Internet. vLLM API-key enforcement does not protect every operational endpoint. Put it on a private network and, when a reverse proxy is required, allowlist only `GET /v1/models`, `POST /v1/chat/completions`, and `POST /v1/embeddings`; deny all other paths. Readiness fails safely when the selected capability test fails. Never place provider keys or private URLs in `reponpc.yml` or browser storage; only the protected write-only model form may accept newly entered values under 0.2.2.

The model-list readiness check cannot prove that the chat model has a valid template, that the embedding model was served with the correct task, or that the selected model supports structured output. Validate those capabilities explicitly before production traffic.

Official references: [vLLM OpenAI-compatible server](https://docs.vllm.ai/en/stable/serving/online_serving/openai_compatible_server/), [structured outputs](https://docs.vllm.ai/en/stable/features/structured_outputs/), [embedding/pooling models](https://docs.vllm.ai/en/stable/models/pooling_models/embed/), and [API server security](https://docs.vllm.ai/en/stable/usage/security/).

### Built-in model on a GPU (0.5.3, ADR-083; one-click install 0.5.4, ADR-084)

The built-in `bge-m3` model runs on the CPU by default. In the admin page, under
the content finder model, the **Compute device** select offers GPU as well.
The GPU option is disabled until the ONNX Runtime in use can run on an NVIDIA GPU.

**One-click install (Windows, started from the launcher).** Download the built-in
model first. The same panel then shows the detected NVIDIA card and driver. With an
RTX 20 or GTX 16 series (or newer) card and driver 580 or newer, tick the consent
and press **Download and install GPU support**. RepoNPC downloads the pinned
`onnxruntime-gpu` and NVIDIA runtime wheels from PyPI (`files.pythonhosted.org`;
8 files, about 1.33 GB; about 4 GB of free disk space is needed while installing),
unpacks them into `<data_dir>\gpu-runtime\<runtime id>\`, proves a CUDA session in
a separate process and only then publishes the folder. Press Enter in the launcher
window or close it, which stops RepoNPC (see the launcher paragraph below), then run
`start-reponpc.cmd` again so the new server activates the runtime. Then choose GPU in
the select; the model loads on the GPU first and the choice is stored only when that
works.

The install changes nothing else: not Windows, not `.venv`, not `uv.lock`, not the
CPU `onnxruntime`. `uv sync` and a RepoNPC upgrade leave the folder alone. An
upgrade that pins a different runtime ignores the old folder (the page offers the
install again) and the next install removes older `ort-*` folders. To go back to the
CPU runtime, stop RepoNPC and delete `<data_dir>\gpu-runtime`.

When the page says it cannot install, the reason is shown: no NVIDIA card was
detected, the driver is older than 580, the card is older than Turing, or this is
not 64-bit Windows started from the launcher (a packaged installer build, Linux and
macOS are not covered). An Ollama embedding service uses a GPU without any of this.

| The install stops with | What to do |
| ---------------------- | ---------- |
| the GPU test did not pass (`GPU_RUNTIME_SELF_CHECK`) | Update the NVIDIA driver, then retry; the verified downloads are reused. |
| not enough disk space (`BUILTIN_DOWNLOAD_DISK_SPACE`) | Free space on the drive that holds the data folder, then retry. |
| the path is too long (`GPU_RUNTIME_PATH`) | Move RepoNPC to a shorter path (the data folder moves with it), then retry. |
| any other code | Check the network, then retry; a cancelled or failed run keeps the verified files. |

Real-hardware check (2026-11-08, Windows 11, RTX 3090, driver 610.88, Python 3.14,
`onnxruntime-gpu` 1.30.0): the production install fetched and verified all 8 wheels
(1,330,778,450 bytes) and passed the child-process CUDA test. The 1.9 GB folder it
published was activated by the next app start (`gpu_available` true, state `ready`).
The real bge-m3 model then ran on `CUDAExecutionProvider`: a warm 4-text batch took
12 ms against 261 ms on the CPU, and the GPU and CPU vectors matched (smallest cosine
0.9999998). The download took 51 minutes on a slow link (about 430 KB/s); unpacking
and the CUDA test together took seconds. On a slow connection the progress bar is the
only sign of life, so do not close RepoNPC while it moves.

Maintainers: when the `onnxruntime==` pin in `pyproject.toml` changes, regenerate
`src/reponpc/providers/gpu_runtime_manifest.yml` with
`python scripts/generate_gpu_runtime_manifest.py` (needs the network and `uv`),
review the diff, and confirm with `--check`. `tests/unit/test_gpu_runtime.py` fails
when the pin and the manifest disagree. Where the one-click install does not apply,
an operator may still provide a GPU-capable ONNX Runtime and its CUDA libraries in
the Python environment themselves; RepoNPC then only checks that the CUDA provider is
listed. That path is the operator's responsibility.

Choosing GPU loads the model on the GPU first. If that fails, the model stays on the
CPU and the page shows a fixed message; RepoNPC never switches between devices by
itself. Changing the device does not rebuild the index. If you only want a GPU
without installing these packages, use an Ollama embedding service instead; that is
a different model identity and needs a reindex. Upgrading runs migration 39 (one
added column); back up first as for any schema change (section 12).

**Chat interface.** You no longer choose Chat Completions or Responses. "Test model"
detects it for managed OpenAI-compatible services and saves it on the connection
(the details show it). Re-test after the service changes. The active model keeps its
interface; Ollama and vLLM are not detected.

## 6. Prepare the first local bundle

The installed entrypoint is intentionally dual-purpose:

```bash
reponpc                         # start the application
reponpc serve                   # explicit equivalent
reponpc config validate reponpc.yml
reponpc index build --config reponpc.yml --output dist
```

Help and index/config commands do not load unrelated deployment startup settings. `index build` generates `public/profile.json`, the canonical character PNG, and all twelve locale/theme/format card variants from validated configuration. Built-in character composition and custom uploads both pass the same canonical `256x448` sprite validator before the exact bytes reach preview, card rendering, or bundle production. The authenticated material converter may preview arbitrary square-cell 4x7 PNG grids, strict 28-frame manifest ZIPs, ordinary manifestless ZIPs, or browser-selected folders. Manifestless material is discovered structurally: one candidate converts automatically, several require an explicit visual choice, and none fail with guidance. Conversion alone performs no write; only separately confirmed, revalidated canonical PNG bytes may enter a local bundle. Missing or invalid inputs fail the build; production placeholders are never fabricated.

The live bundle is prepared in the running application through authenticated Preview & share, which verifies it before activation and keeps the last-known-good bundle on failure (section 10). The `dist` output of `index build` is for local checks; the runtime does not read it.

### Phase 2 formal benchmark

The formal gate builds a dedicated candidate image, then runs it with four CPUs, 8 GiB memory, and only the repository fixture/public questions mounted. The reviewed expected-evidence oracle remains on the host controller and is not copied into the candidate image. The controller records Docker inspect data, an oracle access probe, image digest, Docker/host/Python/library provenance, warm-up rounds, raw timing samples, Recall@8, bilingual parity, and warm p95. It derives acceptance from those observations; there is no supported flag for callers or the candidate to assert a pass.

## 7. Start the application

### Local Windows evaluation launcher

For a repository checkout on Windows, double-click `start-reponpc.cmd`, or run:

```powershell
.\scripts\start-reponpc.ps1
```

The launcher requires Python 3.14 or newer and runs `uv sync --frozen` when its Python or RepoNPC executable is missing, or when `pyvenv.cfg` is unreadable, unparseable, or reports an older Python version.

The launcher reads existing `REPONPC_*` overrides from `.env` and uses `REPONPC_DEPLOYMENT_PROFILE` from there (empty means `loopback_evaluation`; only `loopback_evaluation` and `production` are accepted). The default profile adapts container secret-file paths to ignored files below `secrets/`, validates `loopback_evaluation`, binds only `127.0.0.1`, uses same-origin `http://localhost:8090`, builds stale Web assets, starts the server without a window, and waits for `/healthz`. In an interactive run (no `-NoPause`, no `-SmokeTest`) it ties that server and its children to the launcher process with a kill-on-close job object: closing the launcher window, Ctrl+C, Enter at the prompt or killing the launcher stops RepoNPC, so keep the window open while using it. Scripted runs (`-NoPause`) leave the server detached, and a server that was already running is not tied to the new window. It then creates a fresh two-minute one-use launch grant and opens `/admin#local-launch=<grant>`; re-running replaces any prior unused grant. It never prints or creates a username/password and never requires GitHub configuration to enter settings. On startup it compares the managed process state with the latest backend/frontend inputs; a stale process is stopped through its recorded process tree and replaced. Before stopping, it verifies the recorded PID and configured RepoNPC Python executable. If Windows rejects tree termination because of an elevation-context mismatch, the launcher falls back to directly stopping that same verified PID. An unknown process occupying the port is never terminated automatically.

The launcher selects no chat model unless configured in `.env` or passed with `-ChatModel`. There is no silent model download: built-in bge-m3 downloads only after an explicit owner choice; external services remain available. It never fabricates a bundle or silently switches providers. Logs and mutable state are below ignored `runtime-data/local/`; terminal options include `-Port`, `-DataDir`, `-ChatModel`, `-SkipBuild`, `-NoBrowser` and `-NoPause`.

ADR-080: both Windows launchers start the same default profile (`loopback_evaluation`) and that profile supports sharing. There is no mode to choose and no `.env` edit. Linux Compose below uses `production`.

### Windows local sharing

ADR-080 and ADR-081. This is the default Windows path: one Start menu entry (or `start-reponpc.cmd`), sign-in without a password, and sharing enabled.

What each step needs:

| Step | Needs | Does not need |
| --- | --- | --- |
| Download the site and upload it to GitHub Pages | A GitHub account and a Pages URL (for example `https://account.github.io/project/`) | Tailscale, a Funnel URL, a port, a mode switch |
| Download README.md with the NPC card | The verified Pages site | Any live chat setup |
| Live chat (optional, last step) | Tailscale installed and signed in on this computer, once | Anything before this step, a Funnel URL, a port, a command |

Without live chat the published chat page shows the FAQ approved at export time and a resting message. Adding live chat later is one more export: select Turn on live chat (below), download the site again, upload it and check it.

What protects the owner (the password is not the control here):

- The application binds only `127.0.0.1`, uses the same-origin admin address `http://localhost:<port>`, and refuses any `Forwarded` or `X-Forwarded-*` header on the admin port.
- A `Host` allowlist (`REPONPC_TRUSTED_HOSTS`, set by the launchers to `localhost` and `127.0.0.1`) refuses other host names on the admin port with a generic 400. A Funnel request arrives with a `*.ts.net` host and forwarding headers, so it cannot reach the admin pages; Funnel points only at the visitor port.
- Sign-in uses the one-use launch grant (two minutes, shown only to the launcher).
- On every start each launcher restricts its own default data folder to the current user, SYSTEM and Administrators (`icacls`, inheritance removed). If a folder you set with `REPONPC_DATA_DIR` is not owner-only, the launcher stops and prints one `icacls` command; it does not change that folder. If its own default data folder contains a symbolic link, a junction or a file with more than one name, the launcher stops before changing any permission, prints the path of that entry and one `cmd /c rmdir` or `cmd /c del` command that removes only that entry, never what it points to.

Accepted limits: the visitor connection and the passwordless admin run in one process, and another program running as the same Windows user can read the data. If that is not acceptable, use the password-based mode in the next section.

### One-button live chat (ADR-082, default profile only)

Live chat is optional and the last step. In the default profile RepoNPC sets up Tailscale Funnel for you; there is no Funnel URL, port or command to enter.

What you do once, in the official Tailscale pages: install Tailscale for Windows and sign in; turn on HTTPS certificates for your tailnet; allow Funnel for this device. RepoNPC never installs Tailscale, signs in, changes tailnet settings, or reads or stores Tailscale credentials.

What the button does. In the sharing page section "Live chat (optional)" RepoNPC shows one plain instruction for the current Tailscale state. When Tailscale is ready, **Turn on live chat** (needs the Pages URL saved in the Pages section) runs, in order: read the Tailscale status, pick the first free Funnel port (443, then 8443, then 10000, then any other port your tailnet lists), run `tailscale funnel --bg --https=<port> http://127.0.0.1:<visitor-port>`, confirm the route, save the Funnel URL, and start the visitor connection. If a step after the route was created fails, RepoNPC switches off only that route. **Turn off live chat** stops the visitor connection, removes only the route RepoNPC itself created, and clears the saved Funnel URL, so the next export carries no live chat. After either button, download the site again, upload it and check it, because the exported pages carry the live chat address.

RepoNPC starts exactly four Tailscale commands, as fixed argument lists without a shell: `tailscale status --json`, `tailscale serve status --json`, `tailscale funnel --bg --https=<port> http://127.0.0.1:<visitor-port>` and `tailscale funnel --https=<port> off`. It never runs `up`, `login`, `set`, `reset` or `serve` as a writer, and never changes a Funnel or tailnet route it did not create: a port that already has a route is skipped, and with every port taken nothing changes.

| State shown | What it means | What to do |
| --- | --- | --- |
| not installed / too old | No Tailscale found, or older than 1.52 | Install or update from tailscale.com/download, then select Check again |
| not signed in / turned off / offline | Tailscale needs sign-in, is off, or has no network | Sign in, turn it on or reconnect, then Check again |
| HTTPS not on / Funnel not allowed | The tailnet has no HTTPS certificates, or this device may not use Funnel | Follow the linked official guide once, then Check again |
| no free port | Every Funnel port already serves something else | RepoNPC does not touch those routes; turn one off yourself, then Check again |
| could not read the status | A Tailscale command failed, timed out or answered unexpectedly | Make sure Tailscale is running, then Check again |
| ready / on | Live chat can be turned on / is on | Use the button |

Troubleshooting: RepoNPC looks for `tailscale` on `PATH` (absolute entries only), then `%ProgramFiles%\Tailscale\tailscale.exe`; it never searches the working folder. The status is read when the page opens, when the window regains focus and on Check again; it is not polled. The advanced disclosure still holds the manual Funnel URL form and commands. `production` keeps the manual steps in the section below, and the buttons do nothing there. A real `tailscale funnel` run on a real host is a dated, owner-approved check under AC-081 and is still pending.

### Live chat through Cloudflare Tunnel (ADR-100)

Use this instead of Tailscale when you own a domain and want each visitor to have their own daily limit. Tailscale stays the default and is unchanged.

What you do, in Cloudflare and on this computer: create a Cloudflare account and put your domain's DNS on Cloudflare; create a tunnel; install cloudflared on this computer as Cloudflare's screen instructs and keep it running (as a Windows service it starts with the computer); add a public hostname such as `chat.your-domain` with service type HTTP and the URL `http://127.0.0.1:<visitor-port>` (the page shows the real port). RepoNPC never signs in to Cloudflare, calls its API, reads or stores the tunnel token, or starts or stops cloudflared. A Cloudflare Quick Tunnel does not work for chat: its hostname changes on restart and it does not support Server-Sent Events.

In the sharing page section "Live chat (optional)" choose **Cloudflare Tunnel** (this saves at once and clears any saved live-chat address; it is disabled while live chat runs), paste the `https://` hostname into **Cloudflare public URL**, **Save**, then **Start**. The hostname must differ from the admin and GitHub Pages hostnames. After saving or changing it, download the site again, upload it and check it again, as for Funnel.

What changes for visitors: each visitor's address comes from the one `CF-Connecting-IP` that the tunnel adds, so the per-visitor daily limit of the Usage section applies to each visitor, with the overall ceiling on top. A request without exactly one valid address from this computer gets `GATEWAY_IDENTITY_INVALID` (400). Keep the tunnel the only public route to the visitor port: do not also run `tailscale funnel` to it. RepoNPC refuses to turn Funnel on while Cloudflare is chosen, but cannot see a route you made by hand.

Turning it off: **Stop** ends the local visitor connection only. To close the tunnel, delete the public hostname in Cloudflare or stop cloudflared. To go back, choose **Tailscale Funnel**. A real tunnel on a real Cloudflare account is a dated, owner-approved check under AC-127 and is still pending.

### Live chat through Cloudflare Workers (ADR-101)

This alternative needs no owned domain. Create a free Cloudflare account and install Node.js; Workers VPC is in open beta and Cloudflare documents it as free for all Workers plans during the beta, subject to change. In the Cloudflare dashboard, create a Workers VPC tunnel and run its cloudflared installation command on this computer; keep it running. Create a VPC Service for that tunnel, host `127.0.0.1` and the local visitor HTTP port. Copy its Service ID. In a new folder save the two files displayed in RepoNPC, replace the Service ID, and run `npx wrangler deploy`; Wrangler may request browser sign-in and prints a workers.dev address. Cloudflare may rename screens; follow its current official Workers VPC guide.

Choose Cloudflare Workers, paste the address, Save and Start; use a hostname distinct from the admin and Pages hostnames. Keep the Worker as the only public door to the port. Stopping local live chat does not remove the Worker; delete it in Cloudflare to close it. RepoNPC stores no Cloudflare credential or shared secret and does not run the tools. A real Workers VPC run has not been performed.

### Windows production mode

ADR-070. This is the optional password-based `production` profile on the owner's own Windows 11 computer. Nothing switches automatically, and there is no Start menu shortcut for it:

- source launcher: set `REPONPC_DEPLOYMENT_PROFILE=production` in `.env`, then run `start-reponpc.cmd`;
- installed program: run `RepoNPC.exe --profile production` from PowerShell. Both profiles use the same data directory, `%LOCALAPPDATA%\RepoNPC\data`.

What changes compared with the default profile:

- The application still binds only `127.0.0.1`. The admin origin is set explicitly to `http://localhost:<port>`, and no local-launch grant is issued. The launcher opens `/admin`, where the owner signs in with a password.
- The visitor gateway listens on `127.0.0.1:<visitor-port>` (`REPONPC_VISITOR_GATEWAY_PORT`, default `8001`) once the owner starts it from the sharing page.
- Direct secret values (`REPONPC_CHAT_API_KEY`, `REPONPC_EMBEDDING_API_KEY`, `REPONPC_IP_HASH_KEY`) are rejected. Put a value in a file under `<data directory>\private` and set the matching `_FILE` variable. The launcher creates the IP-HMAC key there itself. Model keys entered in the admin page are stored encrypted as usual.

First sign-in happens in the launcher console before the server starts:

- **New data directory:** the console prints a one-time setup code, valid for 15 minutes and shown only there. Enter it in `/admin` with a username and a password of 15–128 characters; common passwords are rejected.
- **Existing data with a passwordless owner (default profile):** the console asks for a new password (15–128 characters) and its confirmation, up to three attempts. RepoNPC does not start until a password is set.

Private files and the data directory must be owner-only: only the current user, SYSTEM (`S-1-5-18`) and Administrators (`S-1-5-32-544`) may have allow entries, explicit or inherited. Directories the launcher creates, and the launcher's own default data folder, are protected that way in either profile (ADR-080). When an existing path outside that default folder allows any other account, production startup stops, prints the path and one `icacls` command, and changes nothing. Run that command in PowerShell yourself, then start again:

```powershell
# data directory root (the printed command contains your own SID)
icacls "<data directory>" /inheritance:r /grant:r "*<your SID>:(OI)(CI)F" "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F"
# a path below an owner-only root, such as private\ip-hash-key
icacls "<path>" /reset /T
```

When the root also has explicit entries for other accounts, the printed command ends with `/remove:g "*<SID>"` for each of them. Check the result with `icacls "<data directory>"`. The source launcher's default `runtime-data\local` sits inside the checkout and usually inherits `Authenticated Users` from the drive; since ADR-080 the launcher restricts that default folder itself before the first start, so this stop appears only for a folder you chose with `REPONPC_DATA_DIR`. Back up the data directory first. Administrators on the computer can always read the data.

Funnel in `production` (RepoNPC does not run these commands here; the default profile has the one-button flow above):

1. Install Tailscale for Windows from the official site and sign in.
2. In the tailnet admin console, enable HTTPS certificates and allow Funnel for this machine.
3. On the RepoNPC sharing page, set the visitor origin `https://<machine>.<tailnet>.example` and start the gateway.
4. In PowerShell: `tailscale funnel --bg --https=443 http://127.0.0.1:<visitor-port>`.
5. To stop sharing: `tailscale funnel --https=443 off`.

No inbound Windows Firewall rule is needed, because traffic reaches loopback through tailscaled. While the computer sleeps or RepoNPC is stopped, the published Pages site shows the resting state and the approved FAQ; turn off sleep in the power settings while sharing. Through Funnel only visitor routes respond; `/admin` and `/api/admin/*` return 404.

Not supported on Windows: Docker Desktop production, running as a Windows service or at sign-in, non-loopback administration (for example on the LAN), multi-user hosts with untrusted administrators, and Tailscale automation in `production` (the one-button live chat is limited to the default profile). Real-host and external Funnel acceptance (AC-081, A12) is still pending.

### Production Compose startup

Prepare `.env` from `.env.example`, mount secrets, and verify the exact public base URL, then:

```bash
docker compose build --pull
docker compose up -d
docker compose ps
```

Compose fixes the container listener at `8000`; `REPONPC_HOST_PORT` selects the host-side published port (default `8000`), while `REPONPC_PORT` does not override the Compose listener.

The release implementation must document image name/tag pinning. Avoid `latest` in production. The container starts as non-root, owns only its data directory, and reports setup-required until a valid compatible bundle activates.

Check:

```bash
curl --fail https://portfolio.example.com/healthz
curl --fail https://portfolio.example.com/readyz
curl --fail https://portfolio.example.com/api/public/status
```

`healthz` proves only process response. `readyz` requires active index/runtime/model compatibility. Status explains safe setup/degraded/offline states without secrets.

## 8. HTTPS reverse proxy

**No-purchase visitor entry (ADR-047/053):** The A1 visitor-only gateway and [Linux host-network Compose recipe](../README.md#linux訪客-gateway-與主機-tailscale) are implemented locally. Configure explicit private `REPONPC_ADMIN_ORIGINS`; keep management private and point Funnel only at the visitor gateway. On Windows, use [Windows local sharing](#windows-local-sharing). Real external and release acceptance remain pending.

- Forward the original HTTPS host/proto and client address only from a trusted proxy included in `REPONPC_TRUSTED_PROXY_CIDRS`.
- Reject unknown hosts; redirect HTTP to HTTPS.
- Do not buffer `text/event-stream`; allow request duration beyond `REPONPC_CHAT_TIMEOUT_SECONDS` plus a small margin: at least 330 seconds for the 300-second default, or 630 seconds when configured to the 600-second maximum (ADR-076). Set proxy read/response/absolute request limits accordingly; forward the 15-second SSE keepalive without buffering. Uvicorn keep-alive applies between requests, not to the active stream. The gateway and service use the same configured total deadline; no in-repository Caddy/nginx timeout override exists. Verify the actual Funnel/proxy path externally at the selected limit; RepoNPC does not configure Tailscale.
- Preserve application CSP, `nosniff`, referrer, and cookie headers.
- Set HSTS only after confirming the domain/subdomains are permanently HTTPS.
- Do not add wildcard CORS or expose admin through a different unapproved origin.

## 9. Publish the README card

After readiness:

1. sign in at `/admin`;
2. preview both locales/themes and character states;
3. select SVG, GIF, or PNG fallback in README snippet generation;
4. copy the Markdown into the GitHub Profile README;
5. test through the actual GitHub image proxy and click target;
6. increment `card.revision` after visible asset changes when cache invalidation is needed.

The image is not interactive. It links only to the verified GitHub Pages chat page.

The raster card renderer uses the bundled Noto Sans CJK TC font to keep Traditional Chinese output deterministic. Its SIL Open Font License and source notes ship beside the font under `src/reponpc/cards/fonts/`; preserve both files when redistributing a source or wheel build.

## 10. Updates, pinning, and rollback

The application activates only a verified local bundle. It stages candidates, validates checksums/schema/model compatibility and SQLite integrity, smoke-tests, and switches the active pointer atomically. It retains the active and previous valid bundle.

Admin index status must show active/previous/pinned/candidate version and a safe failure reason. An owner can pin a locally retained compatible bundle by ID. Unpinning, with **Unpin** in Maintenance or the command below, clears the pin so another verified local bundle can be activated.

Required v1 CLI equivalents for recovery:

```bash
docker compose exec app reponpc bundle status
docker compose exec app reponpc bundle verify <bundle-id>
docker compose exec app reponpc bundle pin <bundle-id>
docker compose exec app reponpc bundle unpin
```

Implementation must require explicit bundle IDs and refuse unknown/incompatible targets. Never repair a release asset in place; publish a new bundle.

## 11. Backup and recovery

### Web maintenance: encrypted SQLite restoration in the original data directory

Under ADR-054, authenticated 「維護 / Maintenance」 provides **Create backup**,
**Restore from backup**, retained-bundle rollback and gateway stop. Enter and
confirm a backup password of 12–1024 characters. The download is a
`.reponpc-backup` encrypted file; passwords are cleared after submission and are
not saved. Keep the password separately from the file. RepoNPC retains an
additional ciphertext copy under `data/private/maintenance/`. After creating it,
press **Download the encrypted backup** to save the already-created file using
your current owner session. Verify the file in your downloads; the creation
message does not itself prove that the browser saved it.

This file restores SQLite settings to the **same original data directory and exact application version**, not across hosts.
It does not include model weights, host keys, retained bundle files, appearance
or local-portfolio assets. Keep these resources and their permissions separately.
For full disaster recovery or moving hosts, use the protected stopped-service
data-directory procedure below. Initial Web restoration requires the exact
application version shown in the backup and a recognized runtime schema.

To restore, choose the encrypted file and enter its password, then **Inspect
backup**. Inspecting changes no current runtime state. A successful inspection
shows creation time, application/schema version and a ten-minute expiry. Verify
the original keys/resources remain, stop outstanding analysis/model work, and
check the explicit restore confirmation. Cancellation/expiry clears the preview;
repeat inspection if it expires or the session changes.

Restore first drains writers and stops the old service, then automatically saves
the current state as another encrypted backup using the uploaded backup's
password. It normalizes trusted SQLite rows, replaces the database/pointer and
starts fresh services. Failures preserve or restore the previous database and
bundle pointer; unsafe stop/rollback leaves management temporarily unavailable
instead of admitting writes. `202` means accepted, not finished. Reopen management
after completion: all old sessions and launch grants are revoked, so sign in
again or reopen with the loopback launcher. The visitor gateway stays off and
requires deliberate restart and a new external check. Gateway stop does not
turn Tailscale Funnel off; follow the linked official Tailscale flow separately.

After a crash, stop RepoNPC and all its owned workers before examining
`data/private/maintenance/preview-*`. These are protected decrypted staging, not
downloadable backups. Remove only identified abandoned RepoNPC preview directories
after saving the required encrypted recovery copies; never remove host keys,
bundles or unrelated data. Review retained encrypted backups manually under your
normal storage/retention policy. RepoNPC does not silently delete recovery copies.

### Host-only full backup and recovery

Back up:

- `reponpc.yml` and character assets through Git (already versioned);
- the protected secret source/vault, outside RepoNPC data backups;
- persistent data directory or at minimum `runtime.sqlite` plus active/previous bundles/pointers.

`runtime.sqlite` contains the sole owner record, optional production Argon2id hash, hashed session/proof state, and profile metadata. Older protected backups may contain historical encrypted credential bytes under the normal retention policy; current runtime paths do not read them. Losing the database removes local authentication and embedding-profile continuity. The product intentionally has no unauthenticated Web password reset or setup reopening path. Protect and test this backup.

Before copying SQLite, use the verified online backup command or stop the application cleanly and back up the protected persistent data directory as one unit. The backup command refuses to overwrite an existing target and runs SQLite integrity verification before publishing the copy.

```bash
docker compose exec app reponpc runtime backup /var/lib/reponpc/backups/runtime.sqlite
docker compose exec app reponpc runtime check
```

Recovery order: restore secrets with correct permissions, restore/verify runtime database, start the pinned application version, validate local bundles, check health/readiness/admin access/card/chat plus the active embedding profile. Runtime conversation data remains separate from local bundle recovery. Loopback evaluation restores access by minting a new launcher grant. Production uses host-only `reponpc admin set-password --data-dir <dir> [--username <owner>]`; it does not reopen setup or alter GitHub connections. Recovery readiness is established by clean-host tests for both profile paths.

## 12. Upgrades

**2026-11-10 index migration (ADR-087):** Index schema 3 adds mandatory per-record source roles and new complete-section chunking. Rebuild selected repositories and prepare/verify a new local bundle before activation. Schema 1/2 bundles and old analysis-result identities are incompatible; never edit an immutable SQLite file to relabel it as version 3. A failed candidate retains the compatible current/previous bundle. If startup has only old bundles, setup remains unavailable until rebuilding; retained historical files are not deleted. Runtime SQLite and public YAML/profile schemas do not change. Unchanged passage vectors may still be reused by their exact content/embedding key.

**2026-11-10 H integration (ADR-087/088):** The completed archive-topics path uses index-content identity `p2-02-v4-batch-topics`; rebuild publication bundles to include topics supplied by fresh REST metadata. Durable resolution cache hits continue to omit optional topics, consistently from both index content and bundle identity; wait for the existing two-hour cache expiry if a fresh metadata snapshot is needed. Do not relabel or mutate retained bundles. Chat role ordering uses existing schema-3 records immediately; it adds no runtime database migration, provider call or persisted answer cache. Analysis keeps its existing v8 prompt and independent role selection.

If your `.env` still contains `REPONPC_CONFIG_REPOSITORY` or `REPONPC_INDEX_MANIFEST_URL`, delete those lines (ADR-071). The other removed names are listed in [legacy/README.md](../legacy/README.md#existing-env-migration).

The Windows onedir build and Inno Setup recipe are documented in
[the Windows packaging guide](../packaging/windows/README.md). Run the newer
installer explicitly; normal upgrade/uninstall preserves the data directory
outside the installation. This is a recipe contract, not completed clean-Windows
acceptance. Actual installer compilation, upgrade/uninstall, SmartScreen and
data-preservation checks remain release gates. No in-app installer download occurs.

1. Read release notes for application/index/runtime schema compatibility.
2. Back up runtime state and record current image/bundle IDs.
3. Pull a specific immutable image tag/digest.
4. Run the documented preflight/config/bundle checks.
5. Start the new image and verify health, readiness, status, admin, card, bilingual chat, and citations.
6. Keep the old image and prior compatible bundle until observation succeeds.

If the application fails before a migration commits, restore the old image. Runtime migrations must be transactional and have an explicitly documented downgrade/restore path. An incompatible index stays inactive until rebuilt; it must never be auto-mutated by the web process.

## 13. Credential rotation

- GitHub/provider key: create replacement, update secret file atomically, restart/reload as documented, verify provider health, then revoke old key.
- Pre-provisioned admin password: generate a new hash, update the paired username/hash secret, restart, use logout-all/session epoch revocation, verify login.
- An unauthenticated Web password reset or setup reopening path is not exposed. The host-only `reponpc admin set-password --data-dir <dir> [--username <owner>]` command is the approved break-glass procedure; it must be run on the host and tested against a production-like backup. Do not delete `admin_owner` or reopen `admin_setup` manually.
- IP-HMAC key: rotate during a maintenance window; existing pseudonymous rate rows no longer match and may be cleared safely without touching audit/bundle data.
- Suspected compromise: follow `SECURITY.md`, disable chat if needed, rotate all affected secrets, inspect Git/release/audit history, restore known-good image/bundle.

## 14. Capacity and cost controls

RepoNPC's own sanitized JSON event lines go to stderr: the source launcher saves them in `logs/server-<stamp>.err.log` under its data directory (default `runtime-data/local/`), and Docker exposes them through `docker logs`. The Windows installer also writes `logs/reponpc.log` under its data directory, rotating at 1 MB (1,048,576 bytes) with three backups (one active file plus three rotated files). `REPONPC_LOG_LEVEL` controls these RepoNPC events; the installer uses INFO. Uvicorn logging is separate and installer access logs remain disabled.

| Private service event | Level | Meaning and fields |
| --- | --- | --- |
| `embedding.reindex.failed` (ADR-109, formerly `Reindex failed`) | WARNING | Safe failure `type`, `code`, `cause` and up to four code basenames with line numbers in `location`. File operations add a closed `step`: `write_temp`, `open_index`, `replace_index`, `remove_temp`, `write_progress`, `replace_progress`, `replace_archive`, `promote_bundle`, `replace_pointer`, or `remove_pointer`. Other failures omit `step`. No filesystem path or exception message. |
| `admin.contribution.<stage>.<failure_kind>` (ADR-107) | WARNING, or ERROR for `unknown` | One event per failed suggest request, including individual batch attempts. For example, `admin.contribution.role.schema_missing_field` means the first model answer lacked a required field. The suffixes are closed in Technical Specification §10. Fields are the fixed route template, local HTTP status, and latency in milliseconds. The project and recovery action appear in the owner's card. This event carries no project, request ID, model name, exception, or model text. |

Start with `.env.example` public-chat defaults: 10 requests/minute/IP, two concurrent generations, 200 accepted chats/UTC day, 2,000-character questions, six history messages, and a 16,384-token generation ceiling (maximum 32,768 for chat/probes, ADR-076). Lower them for expensive providers or small hardware.

Admin repository analysis retains `REPONPC_ANALYSIS_MAX_OUTPUT_TOKENS=16384` (positive integer, maximum 16384), covering reasoning and final answer together. ADR-093 adds optional `REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS`, positive up to 1048576. Leave it blank for the selected analysis adapter's default: openai_compatible 120000 estimated tokens; Ollama/vLLM/other inherit `REPONPC_CHAT_MAX_CONTEXT_TOKENS=32768`. Ollama additionally uses the smaller verified native context. Chat, probes and contribution suggestions keep the chat window. This is environment-only; restart the backend after changing it. The Windows launcher and Compose already forward `REPONPC_*` settings. No public YAML field, frontend change or database migration is needed.

The common estimate is calibrated to eighteen GPT-family differential-usage samples, with conservative character weights and safety factor; it is neither escaped bytes nor a tokenizer guarantee. It counts decoded messages once, message roles and the full compact-JSON schema plus 128 token framing. Analysis reserves output and another 256 safety tokens before allocating numbered evidence; overview is limited to 1024 estimated tokens / one sixteenth of available input. No endpoint-private overhead, online correction, model file or vocabulary download enters the estimator. Provider `prompt_eval_count`/`eval_count`/usage remains actual provider-reported tokens, distinct from estimates and visible characters. A verified native cap only lowers a configured allowance; it never selects the model's full advertised context.

`REPONPC_ANALYSIS_REPOSITORY_TIMEOUT_SECONDS=1800`, provider inactivity `=300`, generation-attempt admission `=3` and GitHub I/O `=60` retain their ranges; archive/source byte limits remain in `.env.example`. Shared capacity waits exclude active execution time. Besides the existing same-adapter transient retry (rate limit, timeout, unavailable), generation retries once on explicit `PROVIDER_CONTEXT_OVERFLOW`, on the same pinned provider/model after halving the evidence budget and repacking whole sources; other errors and output-limit stops do not auto-retry. Durable attempts, cancellation and the current extendable deadline still apply. Embedding transient retries and explicit owner recovery retain their existing policies. No fallback is added. Selected evidence/facts have an independent 200-record ceiling; unchanged sorting and source trust controls remain.

Upgrade note: estimator identity `escaped-json-v2` → `estimated-tokens-v3`, output policy v2 → v3-overflow-halving. Effective context already belongs to preview/result policy identity, so changing it stales a plan and misses its old validated result. Restart then reanalyze as needed; confirmed contribution text, derived-index identity and passage vectors are preserved, and temporary index staging can still run. More admitted evidence can increase provider cost. A small or non-GPT endpoint can reject the conservative estimate: configure an honest smaller analysis window and retain safe overflow recovery.

| Environment setting | Default | Maximum |
| --- | ---: | ---: |
| `REPONPC_CHAT_TIMEOUT_SECONDS` | 300 seconds | 600 seconds |
| `REPONPC_CHAT_MAX_OUTPUT_TOKENS` | 8192 | 32768 |
| `REPONPC_CHAT_MAX_CONTEXT_TOKENS` | 32768 | provider capacity |
| `REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS` | openai_compatible 120000; otherwise chat context | 1048576 |
| `REPONPC_ANALYSIS_MAX_OUTPUT_TOKENS` | 16384 | 16384 |

Output at or above context leaves no space for input: the existing capability/configuration error rejects it before any provider request, including probes. For a 32768 output, explicitly configure a larger context with evidence/input room. The default chat/Ollama context is unchanged because Ollama sends it as `num_ctx`, which affects VRAM on every install. Reasoning remains ON. Contribution output stays fixed at 16384 (ADR-073); probe total deadline stays 60 seconds (ADR-074); embedding probes and analysis timeouts are unchanged.

After changing the deployment value, load the new backend through the normal restart procedure; it is not a hot setting or a public YAML field. The existing stage-specific deadlines remain, so slower reasoning models may still time out even with a larger generation ceiling. `PROVIDER_OUTPUT_LIMIT_REACHED` identifies an observed output-limit stop and is distinct from malformed/schema-invalid output. Incomplete content is discarded and no automatic repair/retry/model fallback occurs. Review the setting/model and explicitly retry or continue manually. Changed analysis budget/policy misses incompatible result caches without deleting confirmed contribution text.

ADR-034 includes runtime migration 24 to extend the closed reason constraint while preserving existing batch data/events/indexes. Follow the stopped-service backup procedure, deploy matching frontend/backend, then start once to migrate. On migration failure the transaction rolls back; use the prior matching application and protected runtime backup if a downgrade is needed. Older stored schema-error rows do not acquire a guessed truncation reason.

Monitor safe aggregate accepted/rejected counts, retrieval/model latency, provider status, nullable token usage, and configured cost estimates. RepoNPC does not guarantee the provider's invoice; provider-side quotas/billing alerts remain recommended defense in depth.

## 15. Troubleshooting matrix

| Symptom                       | Check                                                                                                      | Safe action                                                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setup_required`              | local bundle state                                                                                         | prepare/fix a new local bundle; do not bypass validation                                                                                                                            |
| `readyz` 503, profile works   | model/embedding status and compatibility                                                                   | fix configured provider/model; no cloud fallback                                                                                                                                   |
| Update failed                 | checksum/schema/model/SQLite/smoke safe error                                                              | keep active bundle, republish corrected immutable bundle                                                                                                                           |
| GitHub save 409               | current blob SHA and recent Git change                                                                     | reload/reapply manually; never force overwrite                                                                                                                                     |
| Card seems stale              | bundle/card revision, GitHub image proxy                                                                   | confirm new asset, increment revision, use fallback                                                                                                                                |
| Chat 429                      | IP bucket/concurrency/daily budget/`VISITOR_DAILY_LIMIT`                                                                         | wait or deliberately adjust operator limit                                                                                                                                         |
| Citation opens old code       | inspect commit in URL                                                                                      | expected: citations are immutable; publish new index for new code                                                                                                                  |
| Ollama unreachable            | private network/DNS/model availability                                                                     | restore private route; do not expose it publicly                                                                                                                                   |
| vLLM unavailable/model absent | private route, `/v1/models`, served model, chat template or embedding model                                | restore the selected instance/model; do not switch providers silently                                                                                                              |
| Model service URL save fails  | read the focused Web Admin alert and safe diagnostic ID; compare provider, scheme, host and effective port | same-origin path edits such as `/v1` may retain the key; for a changed provider/origin, re-enter the new key or explicitly remove it; existing settings remain until save succeeds |

## 16. Release completion items

Before this guide changes from Draft to complete, the release owner must run every shown RepoNPC/Compose command against a clean release candidate, replace assumptions with actual output, document image/version support and backup consistency behavior, and attach AC-036/AC-037 evidence.

The Phase 5 gate also requires every P0 item in `SPEC_AND_ENGINEERING_REMEDIATION_PLAN.md` to close, including provider-neutral model setup with an explicitly selected working embedding profile, deployment-aware password/recovery behavior, batch compatibility-route conformance, and no-dead-end owner journeys. AC-053 through AC-060 are unverified model-setup/model-first gates.

### 16.1 Current Milestone D–F verification record (2026-08-16)

| Check                                                                                                     | Result                                                                                                         | Release meaning                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Python format, lint, type, contract, integration, security, migration, cache, batch, and retrieval suites | Pass — `607 passed, 2 skipped` with Compose smoke excluded                                                     | D–E local automated evidence is complete; two skips remain part of the suite result.                                                                                                                                                                |
| Web format, lint, type, unit, and production build                                                        | Pass — Prettier/typecheck/build and `53` Vitest tests; ESLint exits zero with 8 existing Fast Refresh warnings | D–E frontend implementation has local build/test evidence.                                                                                                                                                                                          |
| Current-source browser smoke                                                                              | Historical pass for the superseded 0.1.9 first-owner/login/admin flow                                          | Must be rerun for the 0.2.0 local-launch, production-password, authenticated GitHub-connection, full viewport, and assistive-technology paths.                                                                                                      |
| Docker image, Compose smoke, runtime-volume restart, and clean host                                       | Blocked                                                                                                        | Docker configuration and engine named-pipe access were denied on this host.                                                                                                                                                                         |
| Windows launcher smoke                                                                                    | Partial / blocked                                                                                              | Launcher contract passed 5 tests; the stale `reponpc.exe` lock was cleared and frozen dependency sync plus environment validation completed. Full health smoke remains blocked by host-denied Hugging Face network access during embedding startup. |
| Ollama, vLLM, and generic OpenAI-compatible live capacity/timeout matrix                                  | Not run                                                                                                        | No owner-authorized live provider endpoints/models were available.                                                                                                                                                                                  |
| Real anonymous GitHub public-repository resolution, rate exhaustion, and exact-SHA archive run            | Not run                                                                                                        | Required by 0.2.1 after the anonymous REST resolver lands; OAuth/reconnect evidence is no longer a release gate.                                                                                                                                    |

These results deliberately do **not** complete Milestone F. Keep the operations status Draft until every blocked or not-run release item has dated, safe evidence. AC-036's clean x86_64 Linux host gate is explicitly owner-directed deferred/not-run in this Windows worktree; the Windows launcher smoke and local test suite are not substitutes for that evidence and must remain a release blocker until a clean Linux run is attached.

**Latest rerun correction:** the non-Docker total is `607 passed, 2 skipped`; release-audit coverage is `13 passed` after adding the release-input gate test.

**Repair addendum (2026-08-16):** The non-Docker suite was rerun after the D-E repairs with `606 passed, 2 skipped`. The launcher contract passed 5 tests. A real launcher smoke cleared the stale `reponpc.exe` lock, completed frozen `uv sync`, and validated the environment, but startup health could not complete because this host denies outbound Hugging Face socket access while loading the local embedding model. Docker/Compose remains unavailable, live providers and real GitHub credentials remain unconfigured, and AC-036 remains deferred/not-run.

**0.2.1 correction addendum (2026-09-09):** The current Docker Desktop x86_64 Linux engine passed `tests/smoke/test_container.py` (`1 passed in 25.84s`), including image build, health/public-status checks, runtime-volume restart persistence, and isolated teardown; `docker compose config --quiet` also passed. This local Docker smoke does not replace AC-036 clean-host evidence.

## Novice model setup migration 19 (2026-09-12)

Latest follow-up: migration 20 adds nullable, at-most-2,000-character `last_error_message` columns to chat and embedding profiles in one transaction. Existing rows, selections and identities remain intact; historical records have no original message until an explicit retest. The new backend runs this migration during normal initialization, following the stopped-service runtime backup procedure. Use the matching frontend/backend together. Provider messages are structurally extracted and redacted under Technical Specification 11.5, not translated or inferred from HTTP codes. Failure rolls back both column additions. This correction did not restart the owner's service, call real providers, or modify its runtime database.

Migration 21 adds `host_managed_connection_overrides`, containing only a bounded connection ID, `managed|disabled` state, and timestamp. It preserves all existing connections/profiles/secrets. Back up stopped-service runtime SQLite and the separate model-secret key before upgrade; start the matching backend once to apply the migration. A migration failure rolls back the table creation. Restoring runtime SQLite without its matching secret key remains unsupported, and restoring an older runtime backup also restores the prior override/deletion choices.

Migration 22 records the non-secret provider label on each protected connection revision and transactionally rebinds safe inactive candidates that still point at an older revision. It clears their old probe observations/errors, increments an affected analysis selection generation, and preserves public-active, previous last-known-good, reindexing, frozen batch, and unrelated state. After upgrade, explicitly retest the affected model once; no migration or startup action calls Ollama/gateway automatically. Restore the pre-upgrade runtime SQLite and matching model-secret key together if migration fails.

Migration 23 adds nullable `analysis_batch_items.error_reason` with a database-enforced closed set of application validation outcomes. Existing batch rows receive null and remain readable. New failed items retain a safe reason across restart/reload; no upstream body, repository content, prompt, URL, key, or arbitrary exception text is stored. Start the matching backend and frontend together after the normal stopped-service backup. A failed migration rolls back the column addition; restore the pre-upgrade runtime SQLite if startup cannot complete.

Owner approved the twelve findings in UI_UX_REVIEW_2026-09-12.md for implementation with Luna max and Main integration. This supersedes the earlier pending-approval notes for those findings only.

Runtime migration 19 makes embedding_profiles.dimension nullable for untested settings and retains the 1–65536 bound for known dimensions. Active profiles require a concrete dimension. The migration transaction copies and restores analysis_model_selection and embedding_switch_intent with their original rows and foreign keys; it preserves the single-active index and rolls back all DDL/data changes on failure. Bundle schema and concrete embedding identities are unchanged. Follow the normal stopped-service runtime backup procedure before upgrading; start the new backend to load the code and run initialize. This development task did not restart the owner's running service or migrate its real runtime.

Compatibility: embedding create/update may omit dimension; old clients supplying valid dimensions still work. Connection writes default endpoint_action to replace; update clients may explicitly retain with an omitted/null base_url. Keys remain write-only with independent retain/replace/remove intent; renamed display labels do not rotate the connection revision. The installed Ollama list accepts an optional selected connection ID, with omitted-ID legacy behavior preserved. No configuration environment variables, dependencies or public bundle format were added.

Independent novice-setup fault evaluation additionally repaired model-key rotation error recovery: rollback runs while the database connection is live; failed BEGIN/UPDATE/COMMIT restores the old master key and preserves decryptable historical revisions. Tests use only synthetic keys in temporary stores. Process-kill atomicity across the key file and database remains outside this fault-path verification.

Chat probe parser follow-up (2026-09-12, amended 2026-09-14): load the matching rebuilt frontend/backend and explicitly retest old failures to obtain parser evidence. Tests use the configured chat output cap (current default 16,384 and configuration maximum 32,768 under ADR-076) rather than 32; actual billed generation depends on the provider. A probe uses one 60-second total deadline for the same bounded request (ADR-074). Capability preparation consumes the same 60-second outer deadline; generation receives only its remaining time. No second generation request, activation or fallback occurs. Runtime migration 25 belongs to the separate ADR-037 analysis-budget amendment, not probe behavior.

## Local portfolio operation (ADR-046)

Use authenticated Preview & share to save a draft, prepare/apply, and try the local visitor page. Preparation anonymously resolves fresh project commits and downloads bounded exact-SHA archives through the shared archive lane; it reuses valid passage vectors. No remote publication credential is required. The selected tested chat and embedding profiles are frozen for activation; there is no provider fallback.

`local-portfolio/draft.json` contains public YAML and canonical PNG; `local-portfolio/publication.json` records safe job status. Explicit preparation writes `local-portfolio/source-local` before queueing. Failed or cancelled work retains the previously activated bundle. After a crash, an unfinished receipt becomes interrupted and may be retried. A missing provider requires testing the configured model before retrying. The `passage-cache` folder is disposable (30-day TTL, 256 MiB cap); it contains vectors and digests, not raw passages. New question embeddings are still computed during chat.

Local publish uses the disposable `<data_dir>/github-publish-cache/` under ADR-117. Its 512 MiB cap covers compressed public GitHub archives and normalized commit participation together. The oldest entries are evicted as more are added. Stop RepoNPC and delete just that directory to clear it. The next publication downloads and collects the missing data. The directory can be omitted from data backups and must stay private if included. Repository eligibility, metadata, current ref and contributor visibility are refreshed on each publish. If the publish page shows a GitHub quota wait, try again when the reported wait has passed.

ADR-052 R12-B work-count tests show that a failed analysis and a restarted service reuse unchanged passage vectors; a corrupted entry is discarded and only that passage is embedded again. Source resolution, transient index construction, query embedding and generation still run on retry. The cache is under the data directory, outside the runtime SQLite backup and the verified bundle/public export payloads. R11 keeps actionable recent failures for at most seven days. ADR-110 limits recovery to each project's newest attempt and shortens batches with no actionable items to the 24-hour completed lifetime. The owner can dismiss a recovery or confirm cleanup of fully superseded recoveries from analysis diagnostics.

Stop the service before a full data-directory backup, which includes runtime database, secret encryption material and retained immutable bundles. Keep this backup private. A portable YAML backup must include the canonical custom PNG at its configured relative path. Do not run two writers against the same data directory.

Both Windows launchers bind only loopback; Windows live chat goes through the visitor connection and Funnel ([Windows local sharing](#windows-local-sharing)); Pages and the README card need neither. On 2026-09-23 the owner had no public HTTPS destination; retain the sharing setup and complete local tests first. Public deployment later requires the existing visitor-only HTTPS reverse-proxy recipe; the admin API and direct model ports remain private. Creating or updating Profile README files is a separate explicit GitHub action by the owner.

## Visitor waiting experience — ADR-057 (2026-10-04), limits amended by ADR-076

REPONPC_CHAT_TIMEOUT_SECONDS now defaults to 300 seconds, accepts 1–600 (ADR-076); existing
explicit settings (including 45) remain valid. Restart/re-export normal artifacts
to load updated code; no real owner runtime was changed by local verification.
Do not buffer SSE; proxy timeouts must exceed configured total plus margin.
Public chat uses native Ollama NDJSON or Chat Completions SSE with closed phase
events; final text remains buffered until validation. Admin/probe generation
stays buffered. Thinking text is private. New streamed public generation is one
request without retries or provider fallback. Read cancellation and total deadline
close blocked sockets; keepalive is not model activity and never resets time.
The thinking-text request remains unfinished; see the processing contract.

## Approved public summary amendment (2026-10-04)

To enable public summaries, test the model through the existing workflow. Since 0.5.3 (ADR-083) the test tries Responses first, then Chat Completions, and saves the interface that answered on the connection; the service form has no interface choice. Existing active/frozen profiles retain their previous connection revision. No startup variable changes are required. The provider/model must accept the summary option; no automatic parameter or protocol retry occurs. [Local verification](../release-evidence/a7/waiting-ux-20261004/PUBLIC_SUMMARY_RESULT.zh-TW.md) used a synthetic upstream, not a real service. Back up through the existing protected workflow before upgrading runtime schema 35; old encrypted payloads retain Chat Completions semantics.

OR-032 / ADR-058 / Specification 0.4.10 adopts the [public summary contract](CHAT_PUBLIC_SUMMARY_CONTRACT_2026-10-04.md). FR-040/043/044/047, NFR-005/009/014 and AC-019/023/057/062/063/064/068/071 retain their thresholds. Explicit Responses selection, legacy/revision compatibility, bounded untrusted plain text, prompt/secret negative tests, final-answer separation, cancellation and bilingual keyboard-accessible display require verification. No real provider invocation, publication, catalog admission or release acceptance is implied. Previous pending-summary notes are historical and superseded by this approval.

## Site languages upgrade (0.5.0, ADR-079)

- ADR-103 / 0.5.13: rebuild the web bundle to include the pinned browser converter and its dictionaries. Admin display conversion uses bundled data and needs no network at runtime.

- The runtime database moves from migration 37 to 38 (the `faq_entries.locale` CHECK is removed; rows and `UNIQUE(locale, question_key)` are kept). Back up through the protected workflow first. The migration and the new bundle versions (`public/profile.json` schema 2, `index.sqlite` index schema 2) are forward-only: an older application rejects version 2 bundles, so downgrading after building one is unsupported. Existing version 1 bundles stay activatable and are never rewritten; the last known-good bundle rule is unchanged.
- New pinned dependency `opencc-python-reimplemented==0.1.7` (in `uv.lock`; the Windows build includes its dictionary data and notice). Rebuild the environment or image after pulling; no network access is needed at run time.
- The site language set is chosen in the owner flow (one to three registry languages: `zh-TW`, `zh-CN`, `en`; Spanish `es` was removed by owner decision on 2026-12-25, see below and `SECURITY.md` section 24). Changing it later regenerates profile text for added languages and asks before dropping text of removed ones; build and export again afterwards.

### Removing Spanish (`es`) before updating (2026-12-25)

By owner decision on 2026-12-25, Spanish (`es`) was removed due to incomplete implementation. Updated RepoNPC builds support only `zh-TW`, `zh-CN`, and `en` across UI, visitor sites, configurations, APIs, FAQ, cards, exports, and security fixtures. No schema version, endpoint, database migration, or error code changes.

**Compatibility boundaries (what updating does and does not do):**

- Updating does **not** destructively rewrite existing saved drafts, immutable bundles, runtime SQLite rows (including historical `es` `faq_entries`), or already-deployed static GitHub Pages exports.
- Old browser `es` display preferences stored in `localStorage` are ignored in favor of normal browser-language and default matching.
- If guided setup finds older progress with `es` in the current tab, it pauses automatic saving. Use **Download previous progress (JSON)** before signing out or closing the tab. Copy the text you need into supported languages, then choose **Save current progress instead** and confirm to resume saving. Canceling preserves the old progress.
- An existing intact server draft (`local-portfolio/draft.json`) whose only incompatibility is retired `es` stays readable in Web Admin (`GET /api/admin/portfolio` returns its original YAML and revision without modifying the file on disk) so the owner can review or copy their text and save a replacement draft using supported languages (`zh-TW`, `zh-CN`, `en`) with the matching revision (`PUT /api/admin/portfolio`).
- Old configurations (`reponpc.yml` / saved drafts) or immutable bundles that contain `es` **cannot be newly validated, saved, previewed, or activated** by the updated application; they fail with the existing `CONFIG_INVALID` (422) error (wrong draft revisions still return `PORTFOLIO_CONFLICT` (409), and other draft corruption returns `PORTFOLIO_CORRUPT` (422)). Without an active bundle, admin endpoints that derive site languages from the saved draft (FAQ, README preview/export, README snippet) also return `CONFIG_INVALID` (422) until a valid supported-language draft is saved.
- RepoNPC does **not** provide automatic conversion of `es` text, full rollback/downgrade support across releases, or ongoing live Spanish serving.

**Migration steps for installations that previously used `es`:**

1. **Save a copy.** Back up `reponpc.yml`, custom character and scene PNGs, and the private data directory with the service stopped. If you already updated, open the advanced editor in Web Admin and download the YAML before editing. The download contains the current editor text. If the tab has unsaved changes, keep that copy and open Web Admin in a fresh tab without restored progress to retrieve the saved server draft. The server file stays intact until you save a replacement.
2. **Choose supported defaults and keep exact localized keys:** Update `locales.supported` to one or more supported tags from `zh-TW`, `zh-CN`, `en`, set `locales.default` to one of those supported tags, and remove `es` from every localized mapping (`profile.headline`, `profile.bio`, `profile.links[].label`, `profile.greeting`, `profile.suggested_questions`, `repositories[].role`, `repositories[].summary`, `repositories[].claims[].statement`, `card.call_to_action`) so every localized map has exact keys matching `locales.supported`.
3. **Review translations manually (including `es`-only portfolios):** Using your saved copy or the readable draft in Web Admin as reference, manually write or translate and review every profile field, project description, role, and personal claim in your chosen supported language(s). This is required especially when content existed only in `es`; do not expect automatic translation or conversion.
4. **Check and save the replacement.** In the advanced editor, select **Check configuration**. If a field still has an extra language, correct that field and check again. After validation succeeds, open **Preview & share** and select **Save draft only**. Then prepare a new local NPC bundle and verify that it activates cleanly. For a local file, you can check it with `reponpc config validate reponpc.yml` before saving.
5. **Reapprove FAQ:** Regenerate, review, and approve visitor FAQ entries for the new bundle in your active supported languages (approvals are bound to the bundle ID; historical `es` rows left in `runtime.sqlite` are neither rewritten nor served).
6. **Re-export and re-verify Pages / README:** Download a fresh `reponpc-site.zip`, upload it to your GitHub Pages repository, run **Check Pages site**, and update your profile README card/snippet if its language changed.

### Anonymous repository resolution

## Passage description builds and resume (ADR-099)

The existing explicit local publish/prepare and embedding-model rebuild actions
now ask the selected analysis model to describe primary code before computing
its vectors. Expect a longer build and possible provider charges. There is no
new setup step, environment setting or mode. The admin shows description batch
progress and missing counts in every supported UI language. No available
analysis model shows an explicit explanation and retains legacy raw-content
vectors; it does not silently select another model.

Since ADR-120 the description stage has no overall time limit when an analysis
model is available; the 30-minute build limit starts when vectors start. Each
request waits at most 5 minutes. If the very first request fails, descriptions
pause at once; a later failure is retried after 30 seconds, 2 minutes and 5
minutes (or the provider's `Retry-After` for 429), and three failed retries pause
the stage. The preparation feed shows how long the current request has waited,
the retry countdown, what the model is doing (with its reasoning summary when
the provider sends one), the estimated time left and, on a pause, the provider's
HTTP status and its own error text with secrets masked. Fix what the provider
says, then prepare the NPC again: the cache supplies the finished part. Bad responses
retry only missing passages once; three completely failed batches stop the
stage. Restarting the server clears the feed but keeps cached descriptions. Missing descriptions do not prevent
publication. Cancellation or the overall reindex deadline still aborts the
build and preserves the last known-good bundle.

`<data_dir>/description-cache/` is a disposable sibling of `passage-cache`,
bounded to 64 MiB and 90 days. It contains validated descriptions, hashes and
timestamps, not raw source or connection settings. Completed batches are saved
before cancellation is observed. Publish again with the existing button to
reuse valid entries and generate only missing descriptions. No source, index
or cache file needs manual editing. A damaged entry is discarded and generated
again; removing the cache loses this reuse only. The key includes prompt
version, language list, path, symbol and normalized content, but not model
identity, so selecting a different analysis model alone reuses descriptions.

`local-portfolio/publication.json` preserves only safe description counts and
closed status alongside its existing receipt. Restart still turns interrupted
preparing work into failure; the next explicit publish resumes from cache.
The new retrieval-text version affects only the next explicit build. Existing
published bundles do not gain descriptions automatically. CLI/GitHub Actions
builds have no description generator and retain raw-content vectors. Actual
description quality and build time depend on the chosen model and host.

## Chat answer settings (ADR-102)

The admin page, in the optional 回答設定 / Answer settings section, stores two runtime settings in `runtime.sqlite` (never in the bundle). They apply to the next visitor question with no restart and no index rebuild, and they are never returned by a public endpoint.

| Setting | Default | Range | Effect |
| --- | --- | --- | --- |
| Data blocks per question (`chunk_count`) | 20 | 1-20 | Candidate chunks given to the model; replaces the bundle's `final_context_records` for chat answers only. Packing still honors the token budget. More blocks find more answers but send more text. |
| Read-only lookup (`tools_enabled`) | on | on/off | Before answering, the model may search the active index, read a file that is in the index and pick the chunks to use. It cannot read the host, run commands or use the network. Measured: more correct answers, about 4 more seconds at the median, up to five more model calls per question; every call is counted in the daily token and cost recording. |

`REPONPC_CHAT_MAX_OUTPUT_TOKENS` now defaults to 8192 (the override and the 32768 maximum are unchanged). Rollback: set the chunk count to 8 and switch lookup off. Migration 43 creates the `chat_answer_settings` table.


### Analysis timeline changes (ADR-110)

- `item_superseded` records an older item's replacement. Its only payload field is `superseded_at`, the newer terminal item's UTC timestamp.
- `batch_retry` retains the requeued item count and batch state. A scoped retry also identifies the item through the existing event item ID. Restart recovery records the same `item_recovered` event after settling through the last persisted lease activity.


### Chat answer validation diagnostics (ADR-111)

- `chat.answer.language_fallback` means an answer or an index-tool refusal used the page language because the model did not supply an enabled locale. The event carries only timestamp, severity and the fixed event name.
- The existing `chat.answer.model_authored_markup.{url,html,link,source_marker}` events can occur on a successful partial answer. The matching `chat.answer.segment_dropped.model_authored_markup.*` event reports removal of a segment. When no segment survives and forbidden markup was present, the existing `chat.answer.no_match.model_authored_markup` records the temporary outcome.


### Guided setup and preparation after reload (ADR-112)

- Reopening guided setup uses retained server evidence and the existing owner session. If a batch is active, resume analysis. When saved data supports only an earlier step, continue from the step shown.
- The `item_cache_reused` event carries only `cached_result_at`, the original result timestamp. Legacy cached completion inferred from stages can display reuse without a date.
- The description estimate uses existing completed description activity and the remaining passage count. Activity is in memory. After restart or when no usable duration was observed, the page gives the first-run comparison. Republishing for missing descriptions is optional.

### Visitor question scope (ADR-116)

With read-only index tools enabled, visitors can ask about projects and their design, including brief README usage. The selection step can decline implementation or unrelated requests before answer generation. These requests still count toward the visitor limit. The usage ledger tracks reported tokens from actual chat calls. With tools disabled, the answer prompt still directs project-level explanations and no selection call runs. Owner FAQ coverage continues to reflect the evidence available to the review.
