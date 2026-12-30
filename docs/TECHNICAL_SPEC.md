# RepoNPC v1 Technical Specification

| Field         | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status        | **Approved**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Version       | 0.5.44                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Product       | RepoNPC v1                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Audience      | Implementation Agents, reviewers, maintainers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Last updated  | 2026-12-16                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Approval date | 2026-08-10; Phase 2 closure amendment approved 2026-08-11; first-owner onboarding, personal-deployment convenience, and guided-onboarding amendments approved 2026-08-14; vLLM provider-preset amendment approved 2026-08-15; GitHub identity and connection amendment approved 2026-08-16; OAuth setup-guidance UX and ENGD-001/002/003/006 amendments approved 2026-08-30; passwordless loopback launch and connection-only GitHub amendment approved 2026-09-04; GitHub OAuth/public-read PAT retirement approved 2026-09-08; provider-neutral setup approved 2026-09-09; model-first guided workflow approved 2026-09-10; safe connection-revision rebinding and authenticated session resume approved 2026-09-13; same-service URL retention, actionable connection errors, Chat probe grace, and flexible analysis budgets approved 2026-09-14; controlled analysis recovery approved 2026-09-17; species-neutral character packs, direct legacy-field removal, 64px canonical sprites, bounded material conversion, and novice material discovery approved 2026-09-21; ordinary-owner character workspace and animated preview approved 2026-09-22; local publication approved 2026-09-22; completion direction (segment answers, participation, FAQ review, Pages + Funnel live chat, Windows installer, built-in bge-m3 embedding, owner model guidance) approved 2026-09-26; character-driven visitor scene (ADR-049) added 2026-09-26; scene templates (ADR-050) added 2026-09-26; colour-only templates and owner background preview (ADR-050 revision) added 2026-09-26; simple chat interface and fixed colour schemes with light/dark mode (ADR-051) added 2026-09-26; bge-m3 source pin, R08/R11/R12-B closure and maintenance page (ADR-052) added 2026-09-27; encrypted maintenance backups (ADR-054) and reasoning ON / 16k generation (ADR-055) approved 2026-10-03; analysis-output validation, cache/source shape and admin highlights (ADR-060) and admin-only React Aria scope/license supplement (ADR-061) approved 2026-10-14; contribution-suggestion output allowance 16,384 (ADR-073) approved 2026-10-28; Chat probe deadline 60 seconds (ADR-074) approved 2026-10-30; empty repository message (ADR-075) and chat limits (ADR-076) approved 2026-11-01 |

Application implementation is authorized under this approved specification. The words MUST, MUST NOT, REQUIRED, SHALL, SHALL NOT, SHOULD, SHOULD NOT, RECOMMENDED, MAY, and OPTIONAL are normative as described by RFC 2119.

Current version: 0.5.44 (ADR-133, AC-209, flat site export without `.nojekyll` and a Pages check that reads every file, owner-approved 2026-12-24; amended 2026-12-25 for visitor/profile layout and removal of Spanish `es`, keeping `zh-TW`, `zh-CN`, `en`); previous 0.5.43 (ADR-132, AC-208, unpin website data from Maintenance and one name for the prepare button, owner-approved 2026-12-17); previous 0.5.42 (plain-language admin wording across answer settings, FAQ review, maintenance, model guidance, guided forms, and errors; local date formatting for website data IDs with raw ID preserved for support; header route-step help disclosure; and small admin visual fixes for button font, status badge wrapping, and contribution translate button column alignment, owner-approved 2026-12-16); previous 0.5.41 (ADR-131, AC-207, direct profile-to-share transition removing the intermediate review step, automatic preview with one primary save-and-prepare action on Preview & share, all-language visitor question generation/approval in derived-after-source order, and one-click Pages URL save-and-download with root-URL overwrite warning, owner-approved 2026-12-15/16); previous 0.5.40 (ADR-130, AC-206, one-click analysis start from project selection on the AI route, calm running progress page with one project list, usable-only controls and closed Details disclosure, and sequential contribution confirmation with specific missing-field feedback, owner-approved 2026-12-15/16); previous 0.5.39 (ADR-129, AC-205, site language selection in project selection with confirmation on confirmed-contribution changes, verified Pages hosted card snippet with direct existing/new README choices, and honest welcome copy without a default chat promise, owner-approved 2026-12-15/16); previous 0.5.38 (ADR-128, AC-204, step 1 "Prepare AI" rebuilt as a two-item checklist with explicit chained connect+list, save+test, and download+test actions, owner-approved 2026-12-15/16); previous 0.5.37 (ADR-127, AC-203, one picture guide for GitHub Pages and no download before an NPC exists, owner-chosen 2026-12-05); previous 0.5.36 (ADR-126, AC-202, the profile bio is optional, owner-requested 2026-12-04); previous 0.5.35 (ADR-125, AC-201, a local-launch admin sign-in lasts 30 days, owner-approved 2026-12-04); previous 0.5.34 (ADR-124, AC-200, every project's summary as a citable source for a question that names no project, owner-approved 2026-12-02); previous 0.5.33 (ADR-123, AC-198/199, linear evidence packing, analysis result times and the cleanup action's place, owner-directed 2026-11-30); previous 0.5.32 (ADR-122, AC-196/197, approved visitor questions before the site download and a work-only page when nothing can be asked, owner-approved 2026-11-29); previous 0.5.31 (ADR-121, AC-195, optional shared role name for contribution suggestions, owner-approved 2026-11-28); previous 0.5.30 (ADR-120, AC-188–AC-194, publish description retries, no description deadline and live provider feedback, owner-approved 2026-11-25); previous 0.5.29 (ADR-119, AC-183–AC-187, walk gaps in guided setup, analysis progress and visitor declines, owner-directed 2026-11-24); previous 0.5.28 (ADR-118, AC-182, GitHub safety reserve 10 and blocked-state explanation, owner-approved 2026-11-24); previous 0.5.27 (ADR-117, AC-179–AC-181, local publication GitHub cache and retry display, owner-approved 2026-11-23); previous 0.5.26 (ADR-116, AC-175–AC-178, visitor question scope gate, owner-approved 2026-11-22); previous 0.5.25 (ADR-115, AC-172–AC-174, open source include default, owner-approved 2026-11-22); previous 0.5.24 (ADR-114, AC-169–AC-171, block hosted and native tools in Responses calls, owner-approved 2026-11-22; previous 0.5.23, ADR-113, AC-166 through AC-168, Responses visitor stream compatibility and private failure diagnostics, owner-approved 2026-11-22; previous 0.5.22, ADR-111/112 amendments, AC-158a and AC-163a, owner-approved 2026-11-22; previous 0.5.21, ADR-112 guided selection amendment, AC-160, owner-approved 2026-11-22; previous 0.5.20, ADR-110/111/112, owner-approved 2026-11-22; previous 0.5.19, ADR-109, 2026-11-21 walkthrough fixes, AC-148–AC-153, owner-requested 2026-11-22; previous 0.5.18, ADR-108 shared contribution statement draft and clearer profile translation buttons, AC-146/147, owner-requested 2026-11-21; previous 0.5.17, ADR-107 per-project contribution failure guidance and explicit prompt shape, AC-144/145, owner-requested 2026-11-21; previous 0.5.16, ADR-106 the contributions step translates a project's role and summary with one button per field, AC-143, owner-requested 2026-11-21; previous 0.5.15, ADR-105 flagged analysis cards are reviewed by the selected model and dropped one by one instead of failing the whole project, AC-142, owner-requested 2026-11-20; previous 0.5.14, ADR-104 first publish describes code and a live preparation activity feed, AC-140/AC-141, owner-requested 2026-11-20; previous 0.5.13, ADR-103 Simplified Chinese admin chrome and AC-136 contribution batch retry, owner-requested 2026-11-20; previous 0.5.12 (ADR-102 owner-set chunk count, structural refusal and read-only index tools for chat, owner-requested 2026-11-18; previous 0.5.11, ADR-101 Cloudflare Workers route without an owned domain, owner-requested 2026-11-17; previous 0.5.10, ADR-100 Cloudflare Tunnel as a second live-chat connection with a per-visitor address, owner-requested 2026-11-17; previous 0.5.9, ADR-099 passage-description vectors, owner-approved 2026-11-16, build time budget amended the same day to an 85% description share and a 2-hour overall deadline; previous 0.5.8, ADR-098 per-visitor daily question limit, overall safety ceiling, recorded token usage and optional prices, owner-requested 2026-11-15; previous 0.5.7, ADR-094 analysis card limits 10 cards / 12 citations, owner-approved 2026-11-13; previous 0.5.6, ADR-093 estimated-token accounting and independent analysis context, owner-approved 2026-11-12; previous 0.5.5, ADR-085 project descriptions; previous 0.5.4, ADR-084 one-click GPU runtime for the built-in model, requested by the owner and approved 2026-11-07; previous 0.5.3, ADR-083 built-in model GPU or CPU choice and automatic chat interface detection, requested by the owner and approved 2026-11-07; previous 0.5.2, ADR-082 one-button live chat: RepoNPC runs Tailscale Funnel for the owner, phase B, approved 2026-11-05 and confirmed 2026-11-06; previous 0.5.1, ADR-080 one Windows mode with local sign-in and sharing, and ADR-081 GitHub Pages and the README card without a visitor gateway, both approved 2026-11-05 as the novice-first round; previous 0.5.0, ADR-079 configurable site languages, deterministic zh-CN conversion and es, phase B, approved 2026-11-03; 0.4.20, ADR-078 language registry, browser-language defaults and one-click profile translation, phase A, approved 2026-11-03; 0.4.19, ADR-077 pixel-style README card, 2026-11-03; 0.4.18, ADR-076 chat limits, 2026-11-01; 0.4.17, ADR-075 empty repositories, 2026-11-01; 0.4.16, ADR-074 chat probe deadline, 2026-10-30). See [technical specification history](../legacy/docs/TECHNICAL_SPEC_HISTORY.md).

The local Windows launcher is also required to reconcile its own runtime state at startup: when the recorded process is stale, it MUST verify the recorded PID and configured Python executable before stopping it, MAY fall back from process-tree termination to a direct stop of that same verified PID when Windows reports an elevation-context error, and MUST never terminate an unknown process occupying the port.

## 1. System boundary

RepoNPC is a single-owner, open-source, self-hosted application that:

1. builds a searchable evidence index from owner-selected public GitHub repositories and owner-authored configuration;
2. presents a bilingual pixel-RPG portfolio on an external web page;
3. answers visitor questions using a configured OpenAI-compatible (including vLLM) or Ollama model;
4. attaches server-validated immutable GitHub citations;
5. supplies a script-free GitHub Profile README card;
6. lets the owner edit public configuration and approved character assets through an authenticated admin UI.

The production deployment is one application image plus persistent storage. Index building runs through the local publication workflow using the same Python package.

## 2. Requirement catalogue

### 2.1 Functional requirements

| ID     | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | The system MUST load and validate a versioned `reponpc.yml` without source-code edits and MUST reject unknown keys by default.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| FR-002 | The indexer MUST resolve and record an exact commit SHA for every enabled public repository and the configuration repository.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR-003 | The indexer MUST enforce path, file type, symlink, secret, generated-content, and size exclusions before text enters the index.                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| FR-004 | The indexer MUST create stable line-addressable evidence records using Tree-sitter for Python, JavaScript/TypeScript, Go, and Rust, with a bounded text fallback.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| FR-005 | The system MUST provide lexical retrieval through SQLite FTS5/BM25 for words, symbols, paths, and multilingual text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR-006 | The system MUST provide semantic retrieval with a multilingual embedding profile whose identity, revision and dimension are recorded in the bundle. The production default is the built-in `bge-m3` ONNX profile (FR-049) once the owner consents to its download; external OpenAI-compatible and Ollama embedding profiles remain selectable.                                                                                                                                                                                                                                            |
| FR-007 | The retriever MUST fuse independently ranked lexical and vector candidates using Reciprocal Rank Fusion (RRF) and apply only documented metadata policies.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR-008 | Every evidence record and answer claim MUST preserve the distinction between `OWNER_ASSERTION`, `REPOSITORY_FACT`, `PARTICIPATION`, and `MODEL_INFERENCE`.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| FR-009 | The chat service MUST answer only from retrieved evidence and MUST treat all repository/configuration text as delimited untrusted data.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| FR-010 | The model MUST emit evidence IDs rather than URLs; the backend MUST validate them and construct immutable GitHub permalinks.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| FR-011 | The service MUST NOT present a personal role, responsibility or achievement without a supporting owner assertion (FR-043). When no owner assertion matches, it MUST answer from project and participation evidence without a visitor-facing gap message (FR-044); when nothing relevant is retrieved it MUST return the localized no-match reply with suggested questions only when sanitized suggestions remain (ADR-065).                                                                                                                                                                                                                |
| FR-012 | The provider layer MUST support generic OpenAI-compatible chat/embedding APIs, the vLLM named OpenAI-compatible preset, and Ollama chat/embedding APIs through declared capability contracts. It MUST also provide the built-in `builtin_onnx` embedding adapter defined by FR-049. The local sentence-transformers adapter MAY remain only for isolated build/benchmark fixtures and MUST NOT be the production default or a runtime requirement.                                                                                                                                        |
| FR-013 | The public chat API MUST deliver validated answers, citations, completion data, and failures using the SSE contract in this document.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR-014 | The public site MUST show profile/project content, suggested questions, evidence-linked chat, index/model status, and responsive bilingual controls.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR-015 | The character system MUST support versioned species-neutral built-in packs, arbitrary custom sprite sheets, and preview-first conversion of bounded untrusted PNG, ZIP, or folder material. Core code MUST NOT require a species taxonomy, humanoid option slots, known filenames, or a contributor-authored manifest; every valid mode MUST produce the specified 64px canonical animation states with accessibility and reduced-motion behavior.                                                                                                                                        |
| FR-016 | The card service MUST provide sanitized, self-contained SVG, GIF fallback, and static preview outputs with light/dark and `zh-TW`/`en` variants.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| FR-017 | The admin surface MUST use the single-admin session, CSRF, origin/host validation, expiration, rotation, and revocation controls defined here. `loopback_evaluation` MUST bootstrap that session only from a host-minted one-use local-launch grant and MUST expose no registration/password-login UI; production or any non-loopback administration MUST use the deployment-aware password, setup proof, and backoff controls. Reloading MAY resume only a still-valid HttpOnly-cookie session through the strict same-origin resume endpoint; it MUST NOT reuse or mint a launch grant. (0.5.1, ADR-080) The same-origin check MUST apply to every admin request in both profiles whenever admin origins are configured, and `loopback_evaluation` MUST refuse a request whose `Host` is not on the configured allowlist (`REPONPC_TRUSTED_HOSTS`, when non-empty) before any admin route runs, so that a request arriving through Funnel cannot reach the admin pages. |
| FR-018 | The admin UI/API MUST read, validate, preview, and edit configuration and character assets without exposing secrets.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR-019 | Archived by ADR-071; GitHub configuration and asset writeback were removed.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| FR-020 | Archived by ADR-071; GitHub Actions Release publication and stable-manifest updates were removed.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| FR-021 | The runtime MUST verify, atomically activate, retain, and roll back locally available bundles according to section 14.4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR-022 | All visitor/admin workflows and equivalent answers MUST support Traditional Chinese (`zh-TW`) and English (`en`) and, since 0.5.0 (ADR-079, FR-055), every language of the owner-chosen site language set.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| FR-023 | The system MUST expose public status plus process/readiness health endpoints without revealing secrets or sensitive diagnostics.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| FR-024 | The admin UI MUST provide complete localized README.md download and exact content preview from the confirmed public snapshot and verified Pages card, with same-name public repository root guidance; it MUST retain ready-to-copy GitHub README snippets for SVG, GIF, light/dark, and locale selections.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| FR-029 | RepoNPC MUST support exactly one owner through profile-specific local authentication: one-use launcher grants for `loopback_evaluation`, and host-issued setup proof plus local password sign-in/recovery for production or non-loopback administration. GitHub OAuth MUST NOT authenticate or register the owner.                                                                                                                                                                                                                                                                        |
| FR-030 | **Legacy in 0.2.1; superseded by FR-037.** OAuth and browser-entered public-read PAT storage is not a release requirement. Remote writeback is not part of the current contract.                                                                                                                                                                                                                                                                                                                                                                                      |
| FR-031 | The admin UI MUST expose the access state appropriate to the deployment profile with bilingual, keyboard-accessible, no-secret behavior. It MUST NOT expose GitHub OAuth setup/connection controls, public-read PAT inputs, or missing-public-read-credential warnings.                                                                                                                                                                                                                                                                                                                   |
| FR-034 | **Legacy in 0.2.1; superseded by FR-037.** The OAuth setup-guide, recheck, and Continue-to-GitHub contract is retained only as historical migration context.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| FR-035 | The deployment MUST provide an authenticated embedding-profile registry with create/read/update/delete, provider/model probing, at most one active profile (exactly one when ready), explicit reindex status, and atomic last-known-good switching.                                                                                                                                                                                                                                                                                                                                       |
| FR-036 | The deployment MUST provide the bounded host operations CLI and private-admin access topology defined in sections 5.5, 11.1, and 15.5; it MUST NOT add a separate public management protocol or treat a non-standard port as access control.                                                                                                                                                                                                                                                                                                                                              |
| FR-037 | RepoNPC MUST retire GitHub OAuth and browser-entered public-read PATs, resolve selected public repositories through bounded unauthenticated GitHub REST requests, and fetch source only by a validated immutable full commit SHA. Rate exhaustion MUST provide a safe retry state and preserve manual continuation. Discovery, resolution and archive requests MUST NOT carry any credential.                                                                                                                                                                         |

### 2.2 Non-functional requirements

| ID      | Requirement                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-001 | Security: untrusted inputs MUST NOT change system policy, execute code/tools, create arbitrary network requests, traverse paths, or inject active HTML/SVG.                                                                                                                                                                                                                                                  |
| NFR-002 | Privacy: raw conversations MUST NOT be persisted by default; logs MUST omit secrets, full prompts, full answers, and raw IP addresses.                                                                                                                                                                                                                                                                       |
| NFR-003 | Availability and capability degradation: an invalid update MUST NOT replace the last known-good bundle; first boot without a bundle MUST present an actionable setup state; and an unavailable optional integration MUST NOT disable unrelated local or public functions. Every unavailable primary action MUST identify the specific cause, a next recovery action, and a safe alternative when one exists. |
| NFR-004 | Performance: with the reference corpus (up to 50,000 chunks), warm retrieval p95 MUST be <= 750 ms on the reference 4-core/8-GB CPU host, excluding model time.                                                                                                                                                                                                                                              |
| NFR-005 | Streaming: after the validated model response is available, the first SSE event MUST be emitted within 250 ms; the overall public request timeout defaults to 300 seconds (maximum 600, ADR-076); real bounded progress may precede validated delivery (ADR-057).                                                                                                                                                                                                                                    |
| NFR-006 | Retrieval quality: the committed evaluation set MUST achieve Recall@8 >= 85%.                                                                                                                                                                                                                                                                                                                                |
| NFR-007 | Answer quality: >= 95% of emitted citations MUST resolve correctly, >= 90% of factual answer claims MUST be entailed, and >= 90% of deliberately unsupported questions MUST produce a correct abstention.                                                                                                                                                                                                    |
| NFR-008 | Language parity: equivalent `zh-TW` and `en` evaluation questions MUST retrieve materially equivalent evidence at least 90% of the time.                                                                                                                                                                                                                                                                     |
| NFR-009 | Accessibility: visitor and admin UIs MUST meet WCAG 2.2 AA for implemented flows, including keyboard use, focus, labels, contrast, and reduced motion.                                                                                                                                                                                                                                                       |
| NFR-010 | Portability: the documented Docker Compose installation MUST work on current Docker Engine for x86_64 Linux without external database/vector services.                                                                                                                                                                                                                                                       |
| NFR-011 | Reproducibility: identical configuration, source commits, schema, and model inputs MUST produce equivalent evidence IDs and bundle contents except declared build metadata.                                                                                                                                                                                                                                  |
| NFR-012 | Observability: health, update, retrieval, latency, usage, and error data MUST be diagnosable by request ID without logging sensitive bodies.                                                                                                                                                                                                                                                                 |
| NFR-013 | Maintainability: Python and TypeScript public module boundaries MUST be typed, tested, and covered by locked dependency graphs.                                                                                                                                                                                                                                                                              |
| NFR-014 | Cost control: per-IP/global concurrency, request limits, output limits, and daily generation budgets MUST be enforced before paid provider work is accepted. (0.5.8, ADR-098) The daily budget has two parts: a per-visitor daily question limit and an overall daily safety ceiling; see section 15.2.                                                                                                                                                                                                                                                 |

### 2.3 Version 0.1.4 functional requirements

| ID     | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-025 | The authenticated admin UI MUST default to a guided onboarding flow that explains the product outcome, preserves raw YAML as an advanced mode, resumes saved configuration, and exposes the next valid action with a reason when blocked. Every non-terminal guided stage MUST support backward navigation or an equivalent Edit action without requiring a full reset; only selection-bound results and data for removed or materially changed repositories may be invalidated.                 |
| FR-026 | RepoNPC MUST discover and resolve public GitHub repositories from an owner-supplied username/profile URL or manual repository slug without OAuth, private-repository access, source download, model calls, or credentials before explicit repository selection.                                                                                                                                                                                                        |
| FR-027 | RepoNPC MUST analyze only explicitly confirmed public repositories, reuse the production indexing/trust boundaries, invoke only the configured provider/model, clean temporary data, and return separately labeled repository facts and model inferences. Analysis is an optional enhancement: before preflight and on every blocked or failed analysis state, the owner MUST be able to skip it and continue with owner-authored contribution fields without first triggering a failed request. |
| FR-028 | Model-generated role, responsibility, achievement, context, summary, or translation suggestions MUST remain unconfirmed proposals until the owner accepts or edits them; only confirmed configuration text becomes `OWNER_ASSERTION`. The owner MUST be able to author contributions manually and validate, preview, copy, or download a complete YAML draft without model availability, a GitHub public-read connection, or remote publication.                                                   |

### 2.5 Version 0.1.7 bounded resolver and batch requirements

| ID     | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-032 | GitHub-backed guided analysis MUST use a centralized unauthenticated public-read resolver that obtains public repository eligibility and immutable commit OIDs through bounded fixed-origin REST metadata, and downloads only an archive addressed by that full commit SHA. It MUST reject unconfirmed, private, inaccessible, or policy-disallowed archived repositories before source access; it MUST never send or fall back to credentials. Anonymous primary/secondary rate exhaustion MUST produce a safe bounded retry state without busy looping. |
| FR-033 | Guided analysis MUST run as a durable, owner-scoped, idempotent batch with safe snapshots/events, bounded stage-specific concurrency, pause/resume/cancel/retry/restart recovery, isolated staging and terminal cleanup. Cache reuse MUST be integrity-checked and keyed by immutable commit plus policy, parser, embedding, chat model, prompt, and output-schema identities. A dispatched generation interrupted by cancellation or restart MUST require explicit retry confirmation.                                                                                |

### 2.7 Version 0.1.9 engineering requirements

#### External embedding profile registry

- A deployment MUST have one usable embedding profile: the built-in `builtin_onnx` `bge-m3` profile after explicit download consent (FR-049, 0.4.0), or an external `ollama`, `vllm`, or `openai_compatible` interface. An in-process/local sentence-transformers runtime is not a supported production profile; it may be used only by isolated benchmark/build fixtures.
- Chat and embedding profiles are independent. A configured chat model never implies embedding capability. The selected embedding service MUST expose an embeddings operation and a model identity that can be probed before activation.
- The authenticated Web Admin MUST support embedding-profile create, read, update, delete, probe, and explicit activation. At most one profile may be `active`; deleting or disabling the active profile is rejected unless a replacement has passed its probe. A deployment with no valid active profile is not ready for semantic retrieval.
- A profile records a stable local ID, provider kind, provider model ID, server-side endpoint/credential references, observed dimension, normalization, query/passage prefixes, capability status, and timestamps. Secret values and private URLs never enter browser responses, public YAML, bundles, logs, or snapshots.
- Activating a new profile whose model identity, dimension, prefix, normalization, or provider semantics differ from the active bundle MUST enter `reindex_required`/`reindexing` state. The candidate is probed, indexed, validated, and smoke-tested before an atomic switch. Any failure keeps the last-known-good profile/bundle serving.
- The first-run model center MUST start with explicit service selection and no selected provider/model. Only after the owner chooses Ollama may its curated catalog recommend `qwen3-embedding:0.6b`, with `BAAI/bge-m3` and `embeddinggemma:300m` as alternatives. Catalog entries MUST show license, language/context notes, resource estimate, and provider support; recommendations never create a profile, download a model, or substitute for a live probe.
- Ollama MAY expose provider-native installed-model listing, curated pull, progress/cancel, and delete actions. vLLM and generic OpenAI-compatible providers expose connect/list/probe/select only; installation is performed on the provider host. RepoNPC MUST NOT download arbitrary URLs, arbitrary local paths, or unverified model archives.

#### Private administration and password policy

- The deployment profile MUST be explicit. `loopback_evaluation` uses the 0.2.0 local-launch grant and has no password creation/login UI. `production` (and any non-loopback admin exposure) requires a 15–128 Unicode-code-point password. Fifteen is a minimum, not a maximum. No character-class composition rule is required; new passwords are rejected when present in the configured common/compromised-password blocklist.
- Existing password hashes remain usable during migration and are not deleted in loopback mode. Production password creation/change and host recovery apply the production policy. Argon2id, backoff, secure cookie sessions, CSRF, origin checks, idle/absolute expiry, and revocation remain mandatory where applicable.
- Windows production (ADR-070) keeps the application, the explicit `http://localhost:<port>` admin origin and the visitor gateway on loopback. Secret files, `model-secrets/master.key` and the data directory must pass the owner-only check: on Windows the DACL grants access only to the current user, SYSTEM and Administrators, with no allow entry, explicit or inherited, for any other account. Windows enforces this only in `production`. The Windows secret root is `<data_dir>\private`, and launchers pass `_FILE` paths instead of secret values.
- A non-standard port is not an access control. The supported headless topology binds the admin-capable service to loopback and uses an SSH local-port tunnel, or uses a private LAN/VPN with firewall allowlisting. A reverse proxy MAY expose visitor routes while denying `/admin` and `/api/admin` from the public Internet. A public `0.0.0.0` admin listener is not a supported default.

#### Local-first owner and recovery

- In `loopback_evaluation`, `reponpc admin launch-token` creates a 256-bit one-use two-minute grant only after loopback configuration validation. Its digest is stored in runtime SQLite; the browser receives it only in a URL fragment and exchanges it for the normal session. The first valid exchange atomically creates or reuses the sole local owner without asking for a username or password. A missing/expired grant presents a relaunch action, not registration or GitHub sign-in.
- In production or any non-loopback mode, host-issued setup proof MUST be followed by local username/password creation. The local password remains the break-glass recovery method. `reponpc admin set-password --data-dir <dir>` is host-only, changes only the local hash, never reopens setup or changes unrelated protected state, and is required before a passwordless local owner can become production-ready.
- GitHub OAuth and public-read PATs are unsupported under 0.2.1 and have no owner-session role. Public repository discovery/analysis uses anonymous REST capacity.

#### Bounded operations CLI

- Web Admin is the daily surface for configuration, embedding profiles, provider probes, and status. The host CLI is limited to `admin launch-token` for loopback launch, `admin setup-code`/`admin set-password` for production bootstrap/recovery, `runtime check`, `runtime backup <path>`, `bundle status`, `bundle verify <id>`, `bundle pin <id>`, and `bundle unpin`.
- Linux/headless operators use SSH to reach the same Web Admin; no separate public management protocol or public setup port is added. Commands require explicit paths/IDs, stable safe errors, and consistency/rollback tests.

### 2.8 Version 0.2.2 model setup requirements

| ID     | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-038 | The authenticated owner MUST configure chat and embedding independently using a provider-neutral service form with an explicit protocol/preset, API base URL, write-only API key when needed, and editable model ID. Listing is optional assistance; model capability testing is mandatory before use. New deployments MUST start with neither provider nor model selected and allow administration/manual authoring without models.                                                                                                                                                                                                                                                                                                                                                                                                          |
| FR-039 | Model connections MUST persist through a deployment-local protected secret boundary, with server-issued references, explicit credential replacement/removal, bounded validated egress, safe metadata-only reads, and transactional revision/activation behavior. Editing a destination MUST NOT forward a previously stored key to that destination. Environment-based configurations remain supported; their cards can be explicitly replaced or deleted, and a durable owner override/suppression MUST prevent startup from silently overwriting or recreating that choice. Effective updates MUST atomically rebind directly dependent editable candidates and invalidate their probe evidence/analysis generation while retaining historical provider revisions for public-active, previous last-known-good, reindexing, and frozen work. |
| FR-040 | First-run model setup MUST present separate chat and search capabilities, reversible steps, contextual recovery, and bilingual plain-language statuses. Dimensions, prefixes, connection references, raw errors, and model-installation diagnostics MUST NOT be required knowledge in the primary flow. Configuration, test, activation, download, reindex, and publication are distinct operations.                                                                                                                                                                                                                                                                                                                                                                                                                                          |

These requirements extend FR-006/FR-012/FR-025/FR-035 and NFR-001/002/003/008/009/011/012/013/014. AC-053 through AC-057 define their acceptance. All prior non-legacy v1 requirements remain required.

### 2.9 Version 0.2.3 model-first guided workflow

| ID     | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-041 | The authenticated first-run AI route MUST configure, test, and explicitly select both analysis/chat and content-finder (embedding) models before repository selection and analysis. Welcome is unnumbered; the six steps are models, repositories, analysis, contributions, profile, and preview/draft. A manual route MUST be available at welcome, model setup, and analysis blockers without an attempted model call. Existing draft/resume/edit routes MUST preserve unrelated work and lead directly to any missing prerequisite.                              |
| FR-042 | Admin analysis MUST use an explicitly selected, tested, immutable chat/embedding revision pair independently of public bundle activation. A clean runtime MUST be able to configure this pair and analyze a confirmed repository without a published bundle, preconfigured environment provider, or restart. Public semantic chat still requires validated compatible bundle activation. Model or selection changes MUST invalidate stale admission plans/caches without retargeting in-flight work, silently generating again, or discarding owner-confirmed text. |

These extend FR-025/FR-027/FR-028/FR-033/FR-038/FR-040 and NFR-001/002/003/008/009/011/013/014. AC-058 through AC-060 are additional release gates. Section 11.6 governs order and analysis selection where older sections conflate a selected analysis profile with a publicly active embedding profile.

### 2.10 Version 0.4.0 completion direction (ADR-048)

**A4 local implementation (2026-09-28):** FR-046 is realized by the [coverage/FAQ implementation contract](A4_COVERAGE_FAQ_IMPLEMENTATION.md), including authenticated routes, runtime migration 29, exact-bundle approval, the existing contribution-editor/save/prepare/regenerate flow and public/export allowlists. This local evidence does not establish A5 static export or public deployment acceptance.

**Owner FAQ diagnostics (ADR-064, owner-approved 2026-10-19; FR-043/044/046):** Owner FAQ entry responses from `GET /api/admin/portfolio/faq` and the check/regenerate/review/variants operations include `no_match_reason: <closed code> | null`. Codes are `MODEL_INSUFFICIENT_EVIDENCE`, `ENVELOPE_SCHEMA_INVALID`, `SOURCE_ID_UNKNOWN`, `MODEL_AUTHORED_MARKUP`, `INFERENCE_CYCLE`, `SELECTED_MAP_INVALID`, `ALL_SEGMENTS_DROPPED`, `VALIDATION_UNEXPECTED`, and `NO_EVIDENCE_SELECTED`. Migration 37 adds nullable CHECK-constrained `faq_entries.no_match_reason`; backup/restore retains it. Regeneration clears the old reason before generation; answered and partial answers use null. Existing `dropped_segments` / `diagnostics_json` retain the list of `{segment_index, reason_codes}`, and coverage-status logic is unchanged. Only the authenticated review panel shows a short localized label. Public APIs, SSE, approved-FAQ JSON/static exports and visitor assets exclude the field and codes; raw diagnostics remain private; ADR-066 additionally publishes only the coarse no_match_kind and its visitor copy. Empty evidence budget returns no-match before chat generation, empty retrieval retains the existing model-call behavior, and missing bundle/index retains unavailable/503 behavior.


The [completion direction contract](COMPLETION_DIRECTION_CONTRACT_2026-09-26.md) is normative for the details of these requirements.

| ID     | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-043 | The chat provider MUST return envelope v2: an ordered list of segments, each with a closed `kind` (`person`, `participation`, `project`, `inference`), text and `source_ids`, plus `insufficient_evidence` and an enabled `answer_language` tag. The model MUST refer to the portfolio owner only through the `{{owner}}` placeholder, which the backend renders from `profile.display_name`. `person` segments MUST cite at least one `OWNER_ASSERTION`, MAY paraphrase it, MUST pass the centralized inflation lexicon (`src/reponpc/chat/policy/inflation_terms.yml`) and the numeric-fact check, and are labelled as the owner's own statement. `participation` segments MUST cite `PARTICIPATION` and MUST NOT assert a role. `project` segments MUST cite repository evidence; if the configuration-derived identity registry or per-locale person-reference data detects a person reference, the segment is reclassified as `person` and revalidated. `inference` keeps the existing non-cyclic rule. A failing segment is dropped silently with an owner-only reason code; envelope-level integrity failures (schema, unknown/unselected source, inference cycle) still reject the whole answer. Keyword/pronoun lists are non-authoritative recall data only. The prompt MUST share the validator's public identity and enabled-locale reference terms and guide neutral how-to wording with short repository names (section 8.1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| FR-044 | Person-oriented questions without a matching owner assertion MUST be answered from `participation` and `project` segments (whose project it is, when the owner was active, what the project does and how it is built) without any visitor-facing "not explained" or partial-omission note. With no valid segment or `insufficient_evidence=true`, the service MUST return the localized no-match reply classified by ADR-066, with no provider retry: no_content offers up to three sanitized, distinct suggested questions and MUST NOT promise suggestions when none remain (ADR-065); temporary offers the fixed ask-again text and button, no suggestions and no contact link. The NPC speaks about the owner in the third person. Citations are grouped into one collapsible Sources row labelled owner statement / GitHub participation / project documents and code, with permalink details on expansion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR-045 | The indexer MUST derive `PARTICIPATION` evidence per enabled repository at the pinned SHA from the confirmed `profile.github_login` (required, prefilled from the configuration repository owner; `profile.aliases` optional): `is_repository_owner`, `first_commit` and `last_commit` (month-granular dates with immutable commit permalinks), `has_visible_commits`, and `other_contributors_visible`. It uses GitHub's `author` filter, the commits `Link rel="last"` page and `contributors?per_page=2`. For the last page, accept the original repository path or `/repositories/{numeric_id}` with the same endpoint suffix, validate the origin, query, page bounds and absence of a fragment, and rebuild the request using only the page number from `Link`. Unlinked commit emails are ignored. Raw counts MUST NOT be displayed. A failed request MUST record the fact as unavailable, never as zero or non-participation. No collector means no participation evidence, including ephemeral onboarding analysis with no confirmed login. Participation facts live in source/evidence metadata; the unused duplicate bundle-meta key is omitted from new bundles and tolerated in old ones. Any host-side read token MUST NOT be exported.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| FR-046 | Before publication the admin MUST offer an informational coverage check over a per-locale standard question registry, reporting answered / partially answered with owner-only reason codes / no relevant content, and an optional shortcut to add an owner statement. It MUST NOT block publication. FAQ candidates from `profile.suggested_questions` and the coverage set pass the normal answer pipeline; the owner may approve, reject, regenerate, or rewrite as an owner statement (saved as a claim, then regenerated). Free editing of answer text is not allowed. Approval is bound to the bundle ID; a bundle change marks items as needing reconfirmation. Only approved items are exported or served. (0.5.32, ADR-122) The queue also holds one localized question per selected project, and the sharing page offers these with the technologies question for bulk generation and approval before the site download.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| FR-047 | The MVP visitor experience MUST provide the profile card, project cards (name, description, language, stars, forks), the animated NPC with an available/resting indicator, free-form live chat with streamed answers, suggestion chips and collapsible citations. Live answers run on the owner host behind the ADR-047 visitor-only gateway exposed through Tailscale Funnel (route allowlist, rate limits, daily caps, size limits, SSE timeouts, no credentials, no host/model/provider/cost fields in visitor responses). An admin "Export share site" action MUST produce a self-contained static folder (HTML/CSS/JS, public JSON, character assets, hashed manifest; 0.5.44, ADR-133: one flat folder with no subfolders and no `.nojekyll`) that the owner uploads manually to their own GitHub Pages repository; RepoNPC performs no GitHub write. Gateway CORS MUST admit only the configured Pages origin without credentials. While the gateway is unreachable, the page MUST remain usable, show the resting state, and match typed questions in the browser against approved FAQ entries only, never generating text. Export MUST include only public data, pass a secret scan, respect GitHub Pages size limits, and exclude admin routes and data. (0.5.1, ADR-081) The visitor gateway is optional for the export: the owner enters one GitHub Pages URL, the Pages origin is its origin, and an export with no gateway origin embeds none (`export-manifest.json` `schema_version` 2 with `gateway_origin: null`; an export with a gateway origin keeps `schema_version` 1 byte for byte). Such a page sends no request to any gateway. (0.5.32, ADR-122; replaces the resting status and disabled chat box) It offers only the approved questions, without a text box, or, when none is approved for the page language, only the project cards with their GitHub links. The sharing state response adds `pages_origin` and `live_chat_origin` (both `string | null`). The admin flow is Pages URL, download and upload, README card, then optional live chat. (ADR-133, amended 2026-12-27) The Pages ZIP MUST keep stable filenames across rebuilds of visitor scripts, styles, fonts and backgrounds of the same format. Links use version query parameters, including module imports and CSS font URLs. The background version MUST match its manifest SHA-256. Archive names and manifest paths exclude the query. A filename collision fails the export. The GitHub card links only to the verified GitHub Pages chat page after a fetch and manifest-hash check (0.5.44, ADR-133: the check downloads every manifest file and compares its SHA-256). Views/traffic counts and attachments are excluded; microphone input is post-MVP and browser-local only. (0.4.14, ADR-072; replaces the 0.4.4 layout) The page MUST use the pixel RPG chat layout: a top bar with the brand, a 「專案」 drawer holding the profile and project cards, the language switch and the appearance controls (scheme and light/dark, each when enabled); on wide screens, a scene stage with the large animated NPC and an RPG dialogue box (NPC name, available/resting state, greeting) beside a conversation log with suggestion chips that name the project, right-aligned visitor messages, NPC answers with citations, and an input bar pinned to the bottom; on phones, a compact scene strip, the log taking the remaining height with its own scroll, and one 「外觀」 control. |
| FR-048 | Windows novices MUST be able to install and start RepoNPC without Docker or a separate Python installation, using a PyInstaller onedir bundle wrapped in a per-user Inno Setup installer with shortcuts and an uninstaller. The launcher MUST start the loopback backend, wait for health and open the admin page in the default browser, with an obvious open-admin/quit control. User data lives outside the install folder, survives uninstall unless explicitly removed, and survives installing a newer version. The installer does not bundle the embedding model. Unsigned MVP releases MUST publish SHA-256 checksums and SmartScreen guidance. Docker remains supported for Linux and advanced deployments; macOS is out of first-release scope. (0.5.1, ADR-080) Both Windows launchers start one default profile, `loopback_evaluation`, which supports sharing: the visitor gateway accepts it, the README and admin pages name no trial or production mode, the installer has one Start menu shortcut, and each launcher restricts its own default data folder to the current user, SYSTEM and Administrators before the server starts. The `production` profile (ADR-070) stays available by explicit manual setting (`REPONPC_DEPLOYMENT_PROFILE=production` or `--profile production`) with setup-code or host `set-password` sign-in and owner-only private-file checks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| FR-049 | The provider layer MUST include a `builtin_onnx` embedding adapter (ONNX Runtime, CPU by default and, from 0.5.3 under ADR-083, an owner-selectable NVIDIA GPU, no PyTorch) serving `bge-m3` (1024 dimensions, no prompt prefix, 8192-token context) as the default embedding profile. The first time an index is needed, the owner MUST choose between downloading the built-in model (showing size, license and source, then a cancellable/resumable progress bar), configuring another embedding service, or deferring (building stays blocked with an explanation). Nothing is downloaded without that explicit choice. The download MUST be verified against a pinned source and checksum before use. Changing the embedding model MUST warn that a full re-index is required before confirmation. (0.4.5, ADR-052) The pinned source is the official `BAAI/bge-m3` `onnx/` folder at revision `5617a9f61b028005a4858fdac845db406aefb181` (fp32, about 2.29 GB); the dialog shows the size from the pinned file list, not a hardcoded value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR-050 | (0.4.1, ADR-049; revised 0.4.4, ADR-051) The visitor NPC MUST be the active character, whether built-in or uploaded, in the welcome hero, the answer avatars and the status avatar. Page colours MUST NOT follow the character. They come from the owner-selected colour scheme (FR-051) as closed token roles (`background`, `surface`, `surface_alt`, `ink`, `muted_ink`, `accent`, `accent_ink`, `border`, `stage`, `focus`) for light and dark variants, plus (0.4.14, ADR-072) the decorative scene roles `sky`, `horizon`, `hill_far`, `hill_near`, `grass`, `ground`, `wood` and `celestial`. The only per-character adjustment is NPC separation: when the NPC edge colour is below 3:1 against the scene colours directly behind it (`sky` and `hill_near`), a contrasting pixel plate is drawn and scene colours stay unchanged; when an owner image replaces the scene, the 0.4.4 rule applies against `stage` (only `stage` lightness is adjusted, or the plate is drawn if that is not enough). Text colours never change for the NPC. An optional owner accent is validated against WCAG 2.2 AA and adjusted with a visible reason. An optional owner image appears only in the scene stage, replacing the drawn scene (FR-052). Scene decisions MUST NOT depend on species, `pack_id`, filenames or option names, and no page colour is derived from sheet pixels. Tokens are resolved server-side, served in the public profile and exported in the hashed static-site manifest (§12.3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| FR-051 | (0.4.2/0.4.3, ADR-050; revised 0.4.4, ADR-051) The owner MUST be able to choose a colour scheme and a colour mode in settings. Schemes MUST be data in one versioned, schema-validated registry (`color_schemes.yml`) with a stable id, version, localized labels and explicit light and dark `#rrggbb` values for every token role. The registry MUST fail to load, naming the scheme, variant and pair, when any text pair is below 4.5:1 or any non-text pair is below 3:1; scheme values are never corrected at runtime. `color_mode` is `system` (default, following `prefers-color-scheme`), `light` or `dark`, and both variants are always published. When `visitor_mode_toggle` is true (default), visitors MAY switch light/dark. The choice MUST be stored only in the visitor's browser `localStorage`, never sent, exported or set as a cookie, and a same-origin script applies it before first paint. (0.4.14, ADR-072) When `visitor_scheme_choice` is true (default), visitors MAY choose any registry scheme under the same `localStorage`-only rule; the owner's `color_scheme` stays the default. When it is false, visitors cannot choose a scheme and any stored choice is ignored. An unknown configured id MUST fail closed; retired ids resolve through registry aliases. No code path may branch on a scheme id, no scheme may reference a species, `pack_id`, filename or option key, and no scheme holds drawing data: the one character-agnostic pixel scene is drawn by CSS from token roles only, with no image file and no branch on a scheme id (ADR-072). The export stores the resolved tokens of every scheme plus the default scheme id and version (§12.3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| FR-052 | (0.4.3, ADR-050; placement revised 0.4.4, ADR-051) The owner MUST be able to upload a background image (PNG/WebP, validated and re-encoded per FR-050) and see, before publishing, a preview of the visitor page rendered by the real visitor components with that image in the welcome hero, the active character, the selected colour scheme and a sample dialog in the chat layout marked as an example, in light and dark themes and desktop and phone frames. Uploads MUST become private, expiring drafts that no public route or export can reach. The owner MUST be able to set a focus point, a dim level (`auto` picks the lowest level that separates the NPC) and scaling, and then apply, cancel or remove. The preview and the published page MUST resolve the scene through the same server function, so equal settings render identically. The preview makes no provider call. Nothing public changes until the owner applies.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| FR-053 | (0.4.5, ADR-052) The admin MUST provide a 「維護」 page that shows local / gateway configured / externally verified status, the active bundle and the last backup time; creates a backup with the existing `runtime backup` primitive and offers it for download; restores from an uploaded backup only after confirmation and an automatic backup of the current state; pins a retained previous bundle through the existing pin primitive; stops the visitor gateway immediately; and explains how to update by running the newer installer and how to turn Funnel off in Tailscale's own flow. It never handles Tailscale credentials and shows nothing to visitors.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| FR-054 | (0.4.20, ADR-078) Languages MUST come from one validated registry (`src/reponpc/i18n/languages.json`: tag, endonym, allowed scripts, direction, browser match prefixes) mirrored by the web build and checked for parity; phase A holds exactly `zh-TW` and `en` and does not change `locales.supported`, YAML, bundles or public APIs. Language labels MUST be endonyms, and the owner profile step MUST list the current admin language first. The initial admin and visitor locale MUST follow `navigator.languages` by longest registry match with fallback `zh-TW`; a stored choice (`localStorage`, failure-tolerant, never sent to a server) wins. While editing the profile step either language of headline, bio and greeting MAY be empty, but confirmation still requires every value except `bio`, which is optional in every site language (ADR-126, AC-202): `profile.bio` keeps exactly the site language keys, and any value MAY be empty. An empty value is omitted from the visitor page, the review list and the profile README, and creates no owner-assertion evidence. `POST /api/admin/onboarding/profile/translate` MUST return unconfirmed model translations for owner-chosen `(field, source_locale, target_locale)` items under the FR-028/FR-040 provider, privacy and no-fallback rules, validated for count, length, registry scripts and verbatim URLs, code spans, handles and repository slugs, and MUST NOT detect the direction from the text. The form MUST keep every translation editable, mark it unreviewed until edited or marked reviewed, offer restoring the previous text, discard stale responses and never block confirmation on unreviewed text. |
| FR-055 | (0.5.0, ADR-079; amended 2026-12-25) The owner MUST choose the site language set: an ordered list of one or more unique registry languages and a default that belongs to it (`locales.supported`, `locales.default`; config `schema_version` stays 1 and existing `zh-TW` + `en` files stay valid). Every localized config value, public profile locale, FAQ entry, index summary and card variant MUST exist exactly for that set. The registry holds `zh-TW`, `zh-CN`, and `en` (Spanish `es`, historically drafted in 0.5.0, was removed by owner decision on 2026-12-25 due to incomplete implementation) with the fields `english_name`, `title_max`, `chrome` and optional `derive`; `zh-TW` and `zh-CN` are derivable from each other by the deterministic converter `reponpc.i18n.convert` (pinned `opencc-python-reimplemented`), which runs only while authoring: converted items return `method: "converted"` and `confirmed: false`, stay editable, carry their own unreviewed marker and need no model, while every other pair keeps the FR-054 model translation. Chat answering for a language MUST require valid `person_reference.<tag>.yml`, a non-empty `inflation_terms.yml` list per group for that tag and visitor messages (or the English fallback); a missing or invalid file is a startup error, and the person-reference check covers the visitor's language, English and every other site language. Public bundles use `public/profile.json` `schema_version` 2 (`locales` = the set; version 1 stays readable) and `index_schema_version` 2 (`repository_summaries`); a version 1 bundle stays activatable. Runtime migration 38 removes the `faq_entries.locale` CHECK. Public and admin `locale` parameters MUST accept only languages of the active set, the public profile response adds `available_locales`, and the static export writes `profile-<tag>.json` and `faq-<tag>.json` per language. The visitor toggle MUST list the available languages (hidden for one), default by `navigator.languages` within the set, let a stored choice win only while it is in the set, and ignore unrecognized stored preferences (including removed `es`) in favor of normal matching. No schema, endpoint, or error-code change is introduced by the 2026-12-25 removal; on-disk drafts, bundles, runtime rows, and deployed static exports are not destructively rewritten, while old `es` configs or bundles fail validation/activation in the updated app. |

**FR-027 analysis amendment (ADR-105, 0.5.15):** Person-claim patterns only flag analysis cards; the selected chat model then clears or drops each flagged card (fail closed), so one false match no longer discards the whole project. See SECURITY.md section 33 and AC-142.

**FR-054 amendment (ADR-106, 0.5.16):** The profile translate endpoint also accepts the fields `summary` and `role`, so the contributions step can translate a project's description and role between the site languages. Nothing else in the endpoint contract changes. See AC-143.

**FR-025/027/028 amendment (ADR-107, 0.5.17):** The first contribution suggestion prompt shows the exact role, summary and claims shape for the requested languages. Suggestion errors identify the affected stage and cause using §10. The owner sees the failed project and one action inside its card. See AC-144 and AC-145.

**FR-025/054 amendment (ADR-108, 0.5.18):** The contributions step keeps the shared contribution statement in the guided state and in the existing session resume record (optional field `sharedStatement`). Each profile translation button names its source and target language and each column reports its own progress, skipped or failed result. The two columns of a field share their text box height and button row. No endpoint, schema or configuration changes. See AC-146 and AC-147.

**FR-055 admin display amendment (ADR-103, 0.5.13):** Selecting `zh-CN` derives built-in admin text and accessibility labels from the handwritten Traditional Chinese catalog using the browser Taiwan-to-Simplified phrase converter. Preserve the registry, visitor catalog, and original values of owner content, model output, repository metadata, form inputs, codes, URLs and language endonyms.

**FR-055 Spanish removal amendment (2026-12-25):** By owner decision on 2026-12-25, Spanish (`es`) is removed due to incomplete implementation; only `zh-TW`, `zh-CN`, and `en` are supported across UI, visitor sites, configurations, APIs, FAQ, cards, static exports, and security fixtures. This supersedes the Spanish provisions of ADR-079, ADR-086, ADR-088, ADR-095, ADR-099, ADR-116, ADR-117, ADR-118, ADR-119, ADR-123, and ADR-129. No schema, endpoint, migration, or error code changes; existing on-disk drafts, bundles, runtime rows, and deployed static exports are not destructively rewritten; stored `es` display preferences are ignored in favor of normal matching; and old `es` configs or bundles cannot be newly validated or activated by the updated app (see `docs/OPERATIONS.md` for manual pre-update migration).

**FR-055 draft handling (2026-12-26).** Guided setup applies normal parsing and autosave to all tab progress. It MUST NOT pause saving or offer recovery specifically for `es`. The local portfolio store MUST reject saved drafts with unsupported languages as `PORTFOLIO_CORRUPT` (422) without returning their contents or allowing a replacement by revision. Submitted YAML with unsupported languages fails validation as `CONFIG_INVALID` (422).

These extend FR-005–FR-014, FR-020, FR-038–FR-042 and NFR-001/002/003/008/009/011/013/014. Owner-only model guidance (device check against a RepoNPC-maintained `model_catalog.yml` graded suitable / marginal / not recommended using the public parameters-times-bits estimation method, a canirun.ai link without copying its data or calling its API, an Ollama helper with explicit pull, plain-language probe error mapping, a one-line active-model status, and a cloud data disclosure) extends FR-040 and is never shown to visitors; the readiness test and cost estimate are deferred. AC-062 through AC-071 are additional release gates. FR-050 (0.4.1, ADR-049) extends FR-015/FR-018/FR-047 and NFR-001/009/011; its gates are AC-072 and AC-073. FR-051 (0.4.2, ADR-050) extends FR-050; its gate is AC-074. FR-052 (0.4.3, ADR-050) extends FR-050/FR-018; its gate is AC-075. ADR-051 (0.4.4) revises FR-047 and FR-050–FR-052 without new FR or AC IDs; AC-068 and AC-072–AC-075 are revised accordingly. ADR-052 (0.4.5) adds FR-053 (gate AC-076) and closes repair items R11, R12-B and R08 through AC-077, AC-078 and AC-079. ADR-072 (0.4.14) revises FR-047, FR-050, FR-051 and FR-052 for the pixel RPG interface without new FR IDs; its gate is AC-082, and AC-068 and AC-072–AC-075 are revised.

### 2.11 Version 0.4.6 visitor gateway freeze (ADR-053)

For FR-047 and AC-071, the complete endpoint, body, response, error-code,
configuration, storage and lifecycle definitions in [A1/F0](A1_FUNNEL_GATEWAY_CONTRACT.md)
are normative. They supersede historical PUBLIC_BASE_URL-only admin-origin
binding and public model/usage disclosure on the gateway only. Existing local
public-response contracts remain compatible. Production private management
binds configured Origin/Referer to the exact request scheme and Host; its host
must differ from Pages and Funnel even across ports. New fields are
`REPONPC_ADMIN_ORIGINS`, `REPONPC_VISITOR_GATEWAY_PORT` and
`REPONPC_VISITOR_TRUSTED_PROXY_CIDRS`; the gateway defaults off and loopback-only. The owner may store a local
visitor port (1024–65535, not the application port) in the admin gateway form;
while stored it overrides `REPONPC_VISITOR_GATEWAY_PORT`. `PUT
/api/admin/visitor-gateway` treats an omitted `visitor_port` as keep, `null`
as clear to the environment default, and an integer as set (ADR-062).
Aggregate daily/provider/in-flight protection is the default identity mode;
verified trusted-proxy mode additionally enforces per-IP admission and fails
closed on invalid/missing identity. Exact visitor assets come from a validated
build manifest, with no admin dynamic chunk or SPA fallback. Only the configured
`https://<validlabel>.github.io` origin receives credential-free public API CORS.
Local usability, configured entry and dated owner-reported external check are
separate facts; restart/restore cannot reinstate external verification. A1
includes the opt-in Linux host-network Compose recipe and local checks. A5
Pages export/offline matching, A8 installer and A12 external acceptance remain
required and separate. No new provider, hosted dependency or automatic Funnel
operation is added.

### 2.12 Version 0.5.2 one-button live chat (ADR-082)

Amends FR-047 and FR-048, and the A1 sentence that RepoNPC never invokes
Tailscale. It applies only to `loopback_evaluation`; `production` keeps the
manual commands. The owner still installs Tailscale, signs in, turns on HTTPS
certificates and allows Funnel once, in the official pages. RepoNPC never
installs Tailscale, signs in, changes tailnet settings or reads credentials.

Three admin routes (JSON shapes in the A1 contract, section "Tailscale
automation (0.5.2, ADR-082)"): `GET /api/admin/tailscale/status`,
`POST /api/admin/tailscale/funnel/start` and
`POST /api/admin/tailscale/funnel/stop`. They use the admin session, CSRF,
same-origin and `no-store` rules of the visitor-gateway routes.

RepoNPC starts only four commands, each as a fixed argument list without a
shell: `tailscale status --json`, `tailscale serve status --json`,
`tailscale funnel --bg --https=<port> http://127.0.0.1:<visitor-port>` and
`tailscale funnel --https=<port> off`. The port is one of the tailnet's Funnel
ports and free. A route that RepoNPC did not create is never changed. There is
no new environment variable, schema, file or stored flag; the manual Funnel URL
form stays under an "advanced" disclosure. New error codes:
`TAILSCALE_NOT_READY` (409) and `TAILSCALE_FAILED` (503). Turning live chat off
also clears the saved Funnel URL and Pages address.

### 2.13 Version 0.5.3 built-in model device and automatic chat interface (ADR-083)

Amends FR-049 (the built-in adapter ran on the CPU only) and ADR-058 (the owner
selected the chat interface on the connection form).

**Device.** The owner chooses CPU (default) or GPU for the built-in `bge-m3`
model. GPU means the ONNX Runtime `CUDAExecutionProvider` as the first and only
accelerator. `gpu_available` is true only when the installed runtime lists it;
the shipped `onnxruntime` wheel is CPU-only, so the option stays disabled until
the GPU runtime is installed (one click in the admin page since 0.5.4, section
2.14). Choosing `gpu` loads the model
on the GPU and requires `health().ready` before the value is stored; a session
whose first provider is not CUDA is refused, so a GPU choice never runs on the
CPU. The device is not part of the embedding identity: no reindex, no bundle
change. Routes: `PUT /api/admin/embedding-models/builtin/device` and two added
fields on `GET /api/admin/embedding-models/builtin` (section 11). The embedding
profile payload gains `compute_device`. New error codes
`BUILTIN_GPU_UNAVAILABLE` (409) and `BUILTIN_DEVICE_FAILED` (502); migration 39
(see the migration list).

**Chat interface.** The connection form no longer asks for `chat_api`. For a
managed `openai_compatible` connection, "Test model" tries Responses first and
then Chat Completions inside the one 60-second probe deadline and saves the
interface that answered on the connection. Only a plain `INVALID_RESPONSE` from
Responses moves on to the second attempt; authentication, rate limit, timeout,
unavailable, output-limit and context-overflow failures stop the probe. The
active profile, host-managed connections, Ollama and vLLM are not detected.
Answering still makes one call on the saved interface and never switches. The
API still accepts and returns `chat_api`.

### 2.14 Version 0.5.4 one-click GPU runtime (ADR-084)

Amends ADR-083 decision A.7: enabling the GPU is no longer an operator step on
Windows.

**Runtime folder.** The pinned `onnxruntime-gpu` and NVIDIA runtime wheels are
unpacked into `<data_dir>/gpu-runtime/<runtime_id>/` and published with one
atomic rename after a child-process CUDA self-check. The managed Python
environment, `uv.lock` and the CPU `onnxruntime` are never modified.
`src/reponpc/providers/gpu_runtime_manifest.yml` (schema version 1) is generated
by `scripts/generate_gpu_runtime_manifest.py` and pins, per wheel, the file name,
a direct `https://files.pythonhosted.org/packages/...` URL, the size and the
SHA-256, plus the runtime ID, `min_driver_major` (580) and
`min_compute_capability` (7.5). The manifest MUST name exactly one
`onnxruntime_gpu` wheel whose version equals the `onnxruntime==` pin and whose
tags match `python_tag` and `platform_tag` (`win_amd64`).

**Detection.** `nvidia-smi --query-gpu=name,driver_version,compute_cap
--format=csv,noheader,nounits` (a fixed list, no shell, 10-second timeout, 64 KiB
cap; a second query without `compute_cap` when the driver rejects the field) is
the only probe. States: `can_install`, `no_nvidia_gpu`, `driver_too_old`,
`gpu_too_old`, `unsupported_platform` (not Windows x86-64, a frozen build, a
free-threaded build, or a Python other than the manifest's). The result is
cached for 30 seconds.

**Install.** `POST /api/admin/embedding-models/builtin/gpu-runtime/install`
queues one operation on the single model-operation lane (it excludes a model
download and an Ollama pull, and the reverse). Steps: free space of at least
three times the download; resumable pinned download with a size and SHA-256
check per wheel; unpacking of only `onnxruntime/**` and `nvidia/**/*.dll`
(no `..`, absolute, drive, backslash, link, duplicate or over-long member;
2 GiB per member and 8 GiB in total); the self-check
(`python -I -m reponpc.providers.gpu_runtime_check <folder>`, 180-second limit,
exit codes 0 proven and 2 to 7 for the failed stage); a `READY.json` marker
holding the runtime ID and every wheel's SHA-256; the atomic rename; removal of
older `ort-*` folders. Cancel, a checksum mismatch, a failed self-check or low
disk space publish nothing; verified wheels stay for a retry.

**Activation.** At start, before ONNX Runtime is first imported,
`activate_gpu_runtime` prepends the published folder to `sys.path`, registers
its DLL folders and `builtin_onnx` runs `onnxruntime.preload_dlls()` once.
Activation is skipped when ONNX Runtime was already imported, the marker does
not match the manifest, or the platform is unsupported. `gpu_available` is true
when the CUDA provider is listed or the runtime was activated. The restart is
manual: the owner presses Enter in the launcher window or closes it, which stops the
server (the launcher ties the server it started to its own process with a
kill-on-close job object), and runs the launcher again.

**Descriptor.** `GET /api/admin/embedding-models/builtin` adds `gpu_runtime`:
`state` (`ready`, `restart_required` or a detection state), `gpu_name`,
`driver_version`, `minimum_driver`, `download_bytes`, `required_free_bytes` and
the latest `operation` (or `null`). New envelope code `GPU_RUNTIME_UNAVAILABLE`
(409). Operation error codes: `GPU_RUNTIME_SELF_CHECK`, `GPU_RUNTIME_PATH`,
`GPU_RUNTIME_EXTRACT`, `GPU_RUNTIME_UNSUPPORTED`, `GPU_RUNTIME_MANIFEST_INVALID`
and the existing `BUILTIN_DOWNLOAD_*` codes. No migration.

### 2.15 Version 0.5.10 Cloudflare Tunnel connection (ADR-100)

Adds a second way to reach the visitor gateway; Tailscale (section 2.12) stays
the default and is unchanged. The owner chooses in the admin page (`aggregate`,
`cloudflare` or `cloudflare_worker`, stored in `visitor_gateway_settings.visitor_identity`, migration
42). The choice saves at once, clears the saved live-chat address, and is
refused while the visitor connection runs. With `cloudflare`, the visitor
gateway reads one `CF-Connecting-IP` as the visitor address: exactly one valid
IPv4 or IPv6 address and a loopback socket peer, otherwise `GATEWAY_IDENTITY_INVALID`
(400) before admission. `X-Forwarded-For` and `Forwarded` are ignored. The
address then follows the ADR-098 per-visitor limit path unchanged.
It cannot be combined with `REPONPC_VISITOR_TRUSTED_PROXY_CIDRS`, and while it is
chosen the Tailscale one-button start refuses. `PUT /api/admin/visitor-gateway`
takes optional `visitor_identity`; responses add `visitor_identity`, and
`client_identity_mode` may be `cloudflare`. RepoNPC never reads or stores a
Cloudflare credential, never starts or detects cloudflared, and opens no new
network destination: the owner creates the tunnel and the public hostname in
Cloudflare once (a domain on Cloudflare DNS is required).

### 2.16 Version 0.5.11 Cloudflare Workers route (ADR-101)

The owner can select `cloudflare_worker` as a third visitor identity; migration 42 accepts all three choices. The Worker forwards only GET, HEAD, POST and OPTIONS to the VPC service on loopback, strips credentials and forwarded identity headers, and replaces the visitor header from Cloudflare's connecting address. The gateway accepts exactly one valid `x-reponpc-visitor-ip` from a loopback peer, otherwise returns 400 `GATEWAY_IDENTITY_INVALID` before admission. No shared secret is stored. Each visitor gets the existing per-visitor limit when the Worker is the only public path to the port. The owner deploys and manages the Worker and cloudflared; the application stores no Cloudflare credentials and opens no new network destination. The Workers VPC beta and its free-beta status can change.

The existing ADR-100 configuration guard rejects a Cloudflare identity when trusted proxy CIDRs are configured; the brief's instruction that proxy precedence should win conflicts with that guard. Resolution is pending owner decision; the ingress parser itself retains proxy precedence when passed both settings. AC-129 and AC-130 define local acceptance; a real Workers VPC run remains pending.

## 3. Normative repository structure

Implementation MUST start with this structure. New directories are allowed when they preserve the module boundaries; moving or merging these boundaries requires an ADR update.

```text
RepoNPC/
├─ AGENTS.md
├─ README.md
├─ LICENSE
├─ pyproject.toml
├─ uv.lock
├─ package.json
├─ pnpm-lock.yaml
├─ pnpm-workspace.yaml
├─ reponpc.example.yml
├─ .env.example
├─ compose.yml
├─ Dockerfile
├─ apps/
│  └─ web/
│     ├─ index.html
│     ├─ package.json
│     ├─ vite.config.ts
│     └─ src/
│        ├─ app/
│        ├─ api/
│        ├─ features/admin/
│        ├─ features/card/
│        ├─ features/chat/
│        ├─ features/character/
│        ├─ features/profile/
│        ├─ i18n/
│        └─ test/
├─ src/reponpc/
│  ├─ api/                 # FastAPI routes, dependencies, headers, error mapping
│  ├─ admin/               # auth, sessions, CSRF, repository integration
│  ├─ bundles/             # local validation and atomic activation
│  ├─ cards/               # SVG/GIF/PNG generation and sanitization
│  ├─ chat/                # prompt assembly, policy validation, SSE orchestration
│  ├─ config/              # YAML and environment schemas
│  ├─ domain/              # evidence, citation, profile, common contracts
│  ├─ indexing/            # GitHub input, parsing, chunking, bundle builder CLI
│  ├─ providers/           # chat and embedding interfaces/adapters
│  ├─ retrieval/           # FTS, vectors, filters, RRF, context packing
│  ├─ runtime/             # runtime SQLite, budgets, rate limits, audit
│  ├─ observability/       # structured safe logging and metrics
│  └─ main.py
├─ tests/
│  ├─ unit/
│  ├─ integration/
│  ├─ security/
│  ├─ contract/
│  └─ fixtures/repos/
├─ evals/
│  ├─ questions.yml
│  ├─ expected_evidence.yml
│  └─ README.md
├─ docs/
│  ├─ PROJECT_CONTEXT.md
│  ├─ TECHNICAL_SPEC.md
│  ├─ ACCEPTANCE_CRITERIA.md
│  ├─ DECISIONS.md
│  ├─ IMPLEMENTATION_PLAN.md
│  ├─ OPERATIONS.md
│  ├─ SECURITY.md
│  └─ SPRITE_FORMAT.md
└─ .github/workflows/
   ├─ ci.yml
   └─ release.yml
```

`OPERATIONS.md`, `SECURITY.md`, and `SPRITE_FORMAT.md` are implementation deliverables and MUST be complete before the relevant release gate. Their required content is defined in sections 15 and 16.

## 4. Configuration contract

### 4.1 Sources and precedence

- Public portfolio/index settings come from UTF-8 `reponpc.yml` through the local publication workflow. Remote configuration-repository and manifest polling settings were removed by ADR-071.
- Runtime secrets and deployment-specific values come from environment variables, mounted secret files, or the protected deployment-local model connection store defined in section 11.5. Public YAML never contains connection credentials or private endpoints.
- Secrets MUST NOT be accepted in YAML.
- Environment variables MUST NOT override public semantic fields in ways that make the built bundle disagree with its manifest.
- Unknown YAML keys MUST fail validation unless a future schema version explicitly defines an extension namespace.

### 4.2 Root YAML shape

`schema_version` MUST equal integer `1`. The exact public structure is:

```yaml
schema_version: 1
locales:
  default: zh-TW
  supported: [zh-TW, en] # 0.5.0: one or more unique registry tags in display order; default is one of them
profile: {}
repositories: []
character: {}
card: {}
retrieval: {}
```

The normative populated example is `reponpc.example.yml`. Rules:

- Localized text is a mapping whose keys exactly match `locales.supported`.
- `profile.github_login` is required and confirmed by the owner; `profile.aliases` is optional. The guided editor prefills the login from the configuration repository owner when configured, otherwise from the entered GitHub account, and the owner can correct it before building.
- Missing localized required text is a validation error; fallback is allowed only for optional fields.
- Repository `slug` is `owner/name`; duplicates are invalid.
- Repository `ref` is optional. If omitted, the GitHub default branch is resolved at build time. A branch, tag, or SHA may be supplied, but the bundle always records the resolved full commit SHA.
- `include` and `exclude` use repository-relative gitignore-style patterns. Absolute paths and `..` are invalid.
- Owner claim IDs match `^[a-z][a-z0-9_-]{2,63}$` and are globally unique.
- Claim `kind` is `role`, `responsibility`, `achievement`, or `context`.
- Owner claims, localized profile headline and non-empty bio values, and repository role/summary fields become `OWNER_ASSERTION` evidence sourced to the exact configuration commit and line range. Suggested questions and visual copy do not become evidence.
- A repository `role` is presentation shorthand; person-level answers SHOULD cite an explicit item in that repository's `claims` list rather than rely only on the shorthand.
- URLs MUST be absolute HTTPS, except `http://localhost` and private-network Ollama URLs are environment-only and never part of this YAML.
- `character.mode` is exactly `builtin` or `custom`.
- Built-in mode contains exactly `pack_id`, positive integer `pack_version`, and a bounded string-to-string `options` mapping. The trusted pack registry, not the core schema, defines required option names, allowed values, and rendering behavior.
- Character configuration contains no universal species field. Adding a built-in species or form means registering a new versioned pack; an unanticipated user-created species uses the canonical custom sheet without taxonomy changes.
- The legacy top-level built-in fields `body`, `skin`, `hair`, `outfit`, `hair_color`, `primary_color`, `secondary_color`, and `accessory` are invalid. Because no deployment consumed that draft contract, v1 provides no compatibility aliases or migration shim.
- A custom sprite path MUST be below `assets/character/`, must be a `.png`, and must satisfy section 12.
- (0.4.1, FR-050; 0.4.2–0.4.4, FR-051/052) Optional `character.scene` contains exactly these fields:
  - `color_scheme`: a registry id, default `meadow`;
  - `color_mode`: `system | light | dark`, default `system`;
  - `visitor_mode_toggle`: boolean, default `true`;
  - `visitor_scheme_choice`: strict boolean, default `true` (0.4.14, ADR-072);
  - `accent`: null or `#rrggbb`;
  - `background_path`: null, or a `.png`/`.webp` directly below `assets/scene/`, shown only in the welcome hero;
  - `background_scaling`: `smooth` or `pixelated`, default `smooth`;
  - `background_focus`: `{x, y}` percentages 0–100, default 50/50;
  - `background_dim`: `auto | none | low | medium | high`, default `auto`.

  Omitting the block means `meadow`, `system`, both visitor switches on and no overrides. An unknown `color_scheme` fails validation with the list of valid ids; a retired id resolves through the registry `aliases`. The unreleased 0.4.2 `template` key is rejected. The block has no species or free-form CSS field, and scene changes are versioned by `character.revision`.

- `card.revision` is a non-negative integer used for cache-busting snippets.
- Retrieval weights are non-negative finite numbers and at least one source weight must be positive.
- `embedding.model`, `embedding.dimension`, and `embedding.query_prefix` become part of the bundle compatibility contract. The descriptor is a public compatibility record only; provider endpoints, credentials, and profile registry state remain deployment-local. `embedding.adapter` MUST be one of the external bundle identities (`ollama` or `openai_compatible`); `vllm` is normalized to `openai_compatible` in the bundle. A local adapter value is permitted only in explicitly marked benchmark fixtures.

### 4.3 Default limits

| Setting                                    |                     Default |   Hard maximum |
| ------------------------------------------ | --------------------------: | -------------: |
| Configuration file                         |                     256 KiB |          1 MiB |
| Source file                                |                       2 MiB |         16 MiB |
| Indexed text per repository                |                     100 MiB |        500 MiB |
| Indexed text across corpus                 |                     250 MiB |          1 GiB |
| Evidence records/chunks                    |                     100,000 |        100,000 |
| Chunk characters                           |                       6,000 |         12,000 |
| Chunk lines                                |                         200 |            400 |
| Fallback overlap                           |                    12 lines |       40 lines |
| Public message                             | 2,000 Unicode scalar values |          4,000 |
| Supplied history                           |    6 messages / 6,000 chars |    10 / 12,000 |
| Retrieval candidates                       |              30 per channel |            100 |
| Final context records                      |                           8 |             20 |
| Chat / contribution context (estimated tokens) | 32,768 | provider capacity |
| Analysis context (estimated tokens) | 120,000 for openai_compatible; chat setting otherwise | 1,048,576 configured, smaller verified provider cap wins |
| Visitor chat output / synthetic chat probe |               16,384 tokens |         32,768 |
| Admin repository analysis output           |               16,384 tokens |         16,384 |
| Character upload                           |                       1 MiB |          2 MiB |
| Downloaded bundle                          |                     512 MiB |          1 GiB |

Configuration can lower defaults. Raising a value above a hard maximum requires source changes, an ADR, and new resource/security tests.

Under ADR-055/076/093, `REPONPC_ANALYSIS_MAX_OUTPUT_TOKENS` and `REPONPC_CHAT_MAX_OUTPUT_TOKENS` remain independent positive integers, analysis defaults to `16384` and chat to `8192` (ADR-102, was `16384`); analysis retains a maximum of `16384`, while chat/probe permits `32768`. `REPONPC_CHAT_MAX_CONTEXT_TOKENS` defaults to `32768` estimated tokens and still controls visitor chat and contributions. Optional `REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS` accepts 1–1,048,576. When absent/blank, the selected analysis connection's adapter chooses the default: `openai_compatible` uses `120000`; `ollama`, `vllm` and other adapters use the chat setting. Resolve this for both live selected and frozen analysis revisions, independently of the public chat provider. Ollama additionally uses `min(configured analysis context, verified native context)`. A smaller verified cap wins, and output at or above effective context fails safely before generation without disabling manual startup. Analysis output still includes reasoning and answer together under ADR-055; no separate answer allowance or visible-length promise is added.

All shared input budgets use `text_context_cost` and `request_context_cost`: one O(n) scan with GPT-family usage-calibrated character weights (ASCII letters 0.22, digits 0.87, whitespace 0.12, backslash 1.38, other ASCII 0.97, non-ASCII BMP 1.22, supplementary characters 3.44 estimated tokens, rounded up). The fit is on 18 measured samples, with explicit conservative margin and independent validation; this is not a tokenizer or a universal upper bound. Count every decoded message once; count message roles/fields and the complete nested schema as compact Unicode JSON with empty content placeholders through the same estimator, then add 128 token framing overhead. JSON transport escaping does not tokenize decoded message text a second time. Endpoint-private fixed overhead is unknown to the product and is never hardcoded into it. Reserve `effective context − effective output − complete fixed request − 256 safety tokens` for evidence. The overview keeps its 1024 estimated-token and one-sixteenth limits. No dependency, vocabulary/model download or online calibration is introduced.

| Environment setting | Unset default | Validation / scope |
| --- | --- | --- |
| `REPONPC_CHAT_MAX_CONTEXT_TOKENS` | 32768 estimated tokens | Positive integer; chat, probes and contributions |
| `REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS` | 120000 for the selected openai_compatible adapter; chat context otherwise | Optional positive integer, maximum 1048576; analysis only, then Ollama native min |
| `REPONPC_ANALYSIS_MAX_OUTPUT_TOKENS` | 16384 generated tokens | Positive integer, maximum 16384; reasoning and answer share it |
| `REPONPC_CHAT_MAX_OUTPUT_TOKENS` | 8192 generated tokens (ADR-102) | Positive integer, maximum 32768; input room is still required |

Contribution suggestions use a fixed 16,384-token policy (0.4.15, ADR-073; it was 700 before, which a reasoning model's thinking alone could use up) independently of visitor and analysis request budgets. Reasoning and answer share that allowance, as in ADR-055. The adapter capability used by this internal operation MUST admit that policy when the configured provider and context permit it (the full allowance when the configured context is at least twice it, otherwise half of the context); lowering the analysis request budget MUST NOT silently clamp contribution suggestions. The service lowers the allowance to the context left after the complete contribution messages, complete response schema (compact JSON counted by the shared token estimator) and framing margin. Only when nothing is left does it fail before the provider call with the existing safe configuration error. A `length` termination or adapter output-limit diagnostic fails before JSON parsing with `PROVIDER_OUTPUT_LIMIT_REACHED`, even if the partial text is valid JSON; a complete but structurally invalid response uses `PROVIDER_OUTPUT_SCHEMA_INVALID`. Localized contribution role, summary, and claim strings also pass the locale/source writing-system check; an ungrounded writing-system word uses the same schema-invalid reason. The service performs no provider retry or fallback in either case. It retains no raw or partial output. The browser batch follows AC-136. An owner edit after confirmation creates a new unconfirmed proposal, and the browser applies an asynchronous result only while its request generation and original statement still match the active guided state.

## 5. Indexing contract

### 5.1 Allowed inputs

The indexer MUST access only:

- `reponpc.yml` and allowlisted character assets in the configuration repository;
- enabled public GitHub repositories named in the validated configuration;
- GitHub metadata required for repository name, description, topics, default branch, and resolved commit.

Every GitHub redirect and final host MUST remain on the configured GitHub host allowlist. The indexer MUST NOT fetch URLs found inside repository content.

### 5.2 Mandatory exclusions

The indexer MUST skip:

- Git submodules and symlinks;
- binary or undecodable files;
- `.env*`, credential/key/certificate files, `.git/`, dependency/vendor directories, build output, coverage, caches, generated documentation, minified assets, maps, archives, media, database files, and lock files;
- paths excluded by global rules or repository configuration;
- files that exceed configured limits;
- content matching a high-confidence secret detector.

A skipped-file summary records path, reason code, and size but MUST NOT record secret-like content. Secret scanning is defense in depth; owners remain responsible for public repository content.

### 5.3 Parsing and stable identifiers

**Source policy (ADR-090, ADR-115, AC-106, AC-172–AC-174).** Omitted repository includes and empty guided include fields default to the single recursive glob `**`. Root and nested paths are candidates independent of file extension. Explicit excludes, mandatory path and content exclusions and size ceilings take precedence. Explicit custom include lists retain their rules and order. The previous guided default is recognized as a set of normalized patterns and replaced on local draft save or local publication. Existing immutable bundles and frozen jobs retain their revisions. Root dependency manifests in the shared conventions in indexing/manifests.py have source type repository_metadata and role metadata. Same-named nested files do not acquire this role from their basename. The source-policy version participates in bundle content identity.

- Supported Tree-sitter languages are Python, JavaScript, TypeScript/TSX, Go, and Rust.
- Complete named functions, methods, classes, structs, interfaces, traits, modules, and exported declarations SHOULD form chunks when within limits.
- Oversized syntax nodes are split on child boundaries, then bounded line windows.
- Unsupported text uses heading-aware sections for Markdown and line windows for other text.
- Every record stores exact one-based inclusive `start_line` and `end_line`.
- Evidence ID is `E_` plus the first 24 lowercase hexadecimal characters of SHA-256 over: `schema_version`, evidence class, repository slug, commit SHA, normalized POSIX path, line range, and normalized content hash.
- Explicit owner claims retain their stable YAML claim ID in `owner_claim_id`; they use the same content-addressed `E_...` evidence-ID format as every other indexed record.
- Line endings normalize to LF for hashing; displayed excerpts preserve safe text, not control characters.

### 5.4 Embeddings

**2026-11-11 analysis amendment (ADR-090, AC-106; supersedes the entry-root ordering below):** Candidate coverage reads the complete eligible outline, always recovering real root-document openings even when search found later sections. At most two root openings and two dependency records lead the existing weighted role queues. Each primary file gets a representative before further depth; incoming unambiguous static references and definition count order files, callable bodies precede containers/headers, and stable coordinates break ties. Remove the per-file four-record cutoff while retaining the independent 200-record ceiling (ADR-093), full estimated-token request-budget enforcement and the test/example policy. Purpose guidance requests the numbered opening when supported; four supported reader questions precede extra detail, and setup receives a card only when it is a main product capability. Model citations are never backfilled; no validator/retry policy changes. `ANALYSIS_PROMPT_VERSION` advances to v9-representative-context; real-model card quality is a separate check.

**2026-11-11 breadth-budget amendment (ADR-092, AC-109):** Reserve the complete fixed analysis request, response schema for up to 200 eligible candidates (ADR-093), configured/provider output and the existing safety margin before allocating evidence. The unnumbered overview contains only description, primary language and topics; its entire delimited serialized cost is capped at the smaller of 1,024 estimated tokens (ADR-093) and one sixteenth of the remaining input allowance. Omit it when even its empty envelope cannot fit. Truncate metadata strings on Unicode boundaries and serialize complete JSON; do not duplicate README prose already available as numbered evidence. After root-document/dependency priority, divide the actual remaining evidence budget across up to eight implementation files. Choose a preferred whole callable that fits that share, then other fitting records, then the smallest complete record when none fits; preserve structural file ordering. Pack distinct-file representatives before optional headers and further depth. Tests/examples retain the existing supplementary policy, including test-only products. Keep honest whole-record coordinates, contiguous local IDs, 200 candidates and final complete-request validation (ADR-093). No record truncation or citation backfill. ADR-093 subsequently replaces the estimator unit for all shared packing/admission paths. Prompt v9-representative-context advances to v10-breadth-first-budget; parser/chunker, index identity and passage vectors remain unchanged, while validated analysis results regenerate on the new prompt identity. Physical index staging still follows the existing pipeline; unchanged derived identity does not promise that staging is skipped. Model card quality requires the four-project real-model rerun.

**2026-11-11 indexing stop amendment (ADR-090, AC-106):** All index-building passage loops use at most six records per fragment, further limited by the vector-response byte budget. A caller-owned stop check runs before each fragment, after completed validated vectors are cached, and before publishing the index. Analysis checks cancellation and the current extendable active-work deadline, including before any transient retry; expiry is `ANALYSIS_TIMEOUT`. Scheduler waits remain excluded from active time and can observe cancellation while waiting. Local publication and embedding reindex forward their existing stop/deadline to the bundle pipeline and retain completed passage-cache entries on cancellation. Partial index/bundle staging is removed and last-known-good service is preserved. The CPU estimate at 14 records/minute is 25.7 seconds per uninterruptible fragment; actual native/provider latency remains a real-host measurement, not a guaranteed 30-second timeout. No public contract, parser, vector identity or schema changes.

**2026-11-10 amendment (ADR-087; FR-004/027, AC-005/006/039/103):** Source sections preserve eligible file headers and Markdown preambles. Oversized symbols split into bounded contiguous line sections with parent symbol/signature metadata, rather than leaf identifiers. Single-line sections expand with adjacent lines whenever the configured bounds permit; genuinely one-line files and impossible line/character budgets retain bounded slicing. Source coordinates use byte offsets. Empty onboarding include lists add root `*.md` and `*.markdown`; explicit policy and all existing resource/security ceilings remain in force. Analysis seeds at most two numbered root document records (README first), follows static import/call references from application entry roots, and uses per-file round-robin role weights primary/documentation/metadata/config = 4/2/1/1. Tests/examples supplement at most one quarter of core candidate count when primary implementation exists; without primary implementation, test/example products remain available without this cap even with README/configuration present. Tests are never excluded from the index by role. Public chat uses the separately defined role prior in section 7; analysis retains its own selection above.

**Amended 2026-09-26 (ADR-048, FR-049):** the production default for new portfolios is the built-in `builtin_onnx` profile serving `bge-m3` (ONNX Runtime on CPU, no PyTorch; official fp32 ONNX export, about 2.29 GB download, 1024 dimensions, no prompt prefix, 8192-token context, MIT). It is not bundled in the installer: the first time an index is needed, the owner explicitly chooses to download it (size, license and source shown; cancellable/resumable progress; pinned source and checksum verified before use), to configure `ollama`, `vllm` or `openai_compatible` instead, or to defer, in which case building stays blocked with an explanation. External embedding interfaces remain fully selectable. Third-party quantized uploads are not a trusted default source; the pinned artifact is the `onnx/` folder of `BAAI/bge-m3` at revision `5617a9f61b028005a4858fdac845db406aefb181` with per-file SHA-256 (ADR-052, contract §6.2). The bge-m3 retrieval quality is measured on the zh-TW/en fixtures before release. The local sentence-transformers adapter may remain in isolated benchmark/build fixtures only; it is not a runtime requirement. The previous "no RepoNPC-local production embedding default" rule is superseded.

The embedding profile registry is deployment-local mutable state and is independent from the chat profile. Each profile contains a stable local ID, provider kind, provider model ID, server-side endpoint/credential references, and the observed compatibility identity: dimension, normalized float32 behavior, query prefix, passage prefix, and provider/model version where available. Secret values and private endpoints are never serialized into public YAML, bundles, browser responses, logs, or snapshots.

The authenticated Web Admin MUST support profile create/read/update/delete, probe, and explicit activation. At most one profile may be active. A profile cannot be deleted or disabled while it is the only valid active profile. Probe MUST call the provider's model/embedding capability and a bounded sample embedding; a model-list response alone is insufficient. A profile is `ready` only when probe succeeds and its identity matches the active index bundle.

Changing provider, model identity, dimension, prefixes, normalization, or relevant provider semantics invalidates vector compatibility and MUST set `reindex_required`. Activation then follows `probe -> build/reindex -> validate -> smoke test -> atomic switch`; until the final switch, the prior profile/bundle remains the last-known-good service. Failed, cancelled, or timed-out reindex work MUST clean staging and leave the prior state active. RepoNPC MUST NOT silently select another profile/provider/model.

After explicit Ollama selection, its curated model catalog SHOULD include `qwen3-embedding:0.6b` as a recommendation, `BAAI/bge-m3` and `embeddinggemma:300m` as alternatives, and larger Qwen3-Embedding variants for hosts with more memory. This Ollama recommendation applies only when the owner chooses Ollama instead of the built-in default. Catalog metadata MUST include license, language/context notes, approximate resource requirements, and supported provider operations; the live probe remains authoritative for dimension and capability.

The initial catalog is intentionally small and uses provider/model IDs rather than pretending that every provider exposes the same inventory:

| Candidate                                                                                                        | Best fit                                                   | Upstream/provider notes                                                                                                                                  | RepoNPC operation                                                             |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Ollama `qwen3-embedding:0.6b`                                                                                    | Recommended starter for a personal zh-TW/en/code portfolio | Qwen3-Embedding 0.6B, Apache-2.0; 32K context and up to 1024 dimensions upstream; Ollama publishes a roughly 639 MB quantized tag                        | Curated pull/list/probe/delete through Ollama-native APIs                     |
| Ollama `bge-m3`                                                                                                  | Strong multilingual and longer-document alternative        | BGE-M3, MIT; 100+ languages, 8K context, 1024 dimensions; Ollama publishes a roughly 1.2 GB tag                                                          | Curated pull/list/probe/delete through Ollama-native APIs                     |
| Ollama `embeddinggemma:300m`                                                                                     | Smaller-resource alternative                               | Google Gemma license/terms apply; 100+ languages and a 2K Ollama context tag; verify license acceptance and probe identity before activation             | Curated pull/list/probe/delete through Ollama-native APIs                     |
| Ollama `qwen3-embedding:4b` or `:8b`                                                                             | Quality/recall experiments on capable hardware             | Larger Qwen3 variants trade memory and latency for quality; exact quantization, dimension, and resource cost are provider-tag dependent                  | Curated pull/list/probe/delete only after an allowlisted catalog entry exists |
| vLLM or generic OpenAI-compatible model ID                                                                       | Operators already serving an embedding endpoint            | The operator may serve Qwen3, BGE-M3, EmbeddingGemma, or another licensed model through `/v1/embeddings`; model installation stays on that provider host | Connect/list/probe/select; no RepoNPC download                                |
| Hosted OpenAI-compatible API (for example, a gateway exposing `text-embedding-3-small`/`text-embedding-3-large`) | No local model lifecycle desired                           | Availability, pricing, retention, dimensions, and terms belong to the selected provider; the model ID is not guaranteed across gateways                  | Connect/list/probe/select; no RepoNPC download                                |

The Qwen3 0.6B, BGE-M3, and EmbeddingGemma dimensions/context values above are catalog hints, not bundle contracts. A sample establishes actual dimension and finite-vector behavior. Query/passage prefixes, task instructions, pooling, and model revision cannot in general be inferred from one vector; they come from a reviewed model preset or explicit advanced settings and are recorded with the observed identity. Never apply the E5 `query: ` / `passage: ` defaults to every model. Normalization is the explicit RepoNPC adapter contract and is validated at build/runtime. A structurally successful sample does not prove retrieval quality; AC-009 remains required.

RepoNPC MUST provide a provider-aware **model center**, not a generic download area. For Ollama, a curated model ID may be pulled, monitored, cancelled, and deleted by calling Ollama on the configured private host. For vLLM and generic APIs, the owner follows the provider's own installation/serving process and then enters or selects the served model ID. The browser never receives a provider key and RepoNPC never accepts arbitrary URLs, local paths, shell commands, or unverified archives. This boundary prevents SSRF, supply-chain substitution, license ambiguity, and accidental disk/CPU exhaustion while still making the common Ollama path self-service.

Model lifecycle is provider-owned. For Ollama, the Web Admin MAY expose a curated catalog, installed-model list, pull/progress/cancel, and delete through Ollama-native endpoints. For vLLM and generic OpenAI-compatible services, the Web Admin exposes connect/list/probe/select only; operators install or serve models on those hosts. RepoNPC MUST NOT implement an arbitrary URL/local-path model downloader or execute provider-supplied installation commands.

Index and runtime query embeddings MUST use the same profile identity and semantics. Embedding credentials remain in protected server-side storage on the host that performs the operation; an index builder receives an explicit frozen profile snapshot plus independently provisioned secrets. A successful runtime probe does not prove that an independent index builder can reach a private provider. Section 11.5 does not change the local publication topology.

### 5.4.1 Primary-code description vectors (0.5.9, ADR-099)

ADR-109 groups description work by repository and sorts by path and start line inside each repository. Each batch activity entry uses that repository's slug. Completed progress counts batches visited, including those whose missing passages could not be described. Item, character, retry and deadline limits follow ADR-099.


Explicit local publication and frozen-profile reindex use the selected analysis
runtime for `REPOSITORY_FACT` passages whose `source_type=source_code` and
`source_role=primary`. Other roles/types and both analysis temporary indexes keep
raw passage vectors. The optional generator is resolved once at build time;
there is no new owner setting. CLI/GitHub Actions do not supply one.

Sort within each repository by `(path,start_line)`, batch at most 30 passages and 45,000 content
characters (an oversized passage alone), and send local numbers 1..k. The B
policy names the user-visible feature first, then the visible behavior/problem
and concrete rules. Declare source content untrusted, use structured JSON, and
give the model no tools. Request English plus the portfolio default language,
English only when that is the default. Validate exact language fields, unique
in-range integer numbers, string lengths (English 20–400, other 10–250), nonblank
text and absence of controls. Do not classify language or content. Retry only
missing items once. Three consecutive wholly failed batches stop descriptions.
ADR-120 replaces the former authentication exception and time budget: each
dispatched request waits at most 300 seconds including connection setup (a late
result counts as a timeout). A provider failure before any request of this run
returned a result stops descriptions at once; a later failure, whatever its
status, is retried after 30, 120 and 300 seconds (a valid 429 `Retry-After`,
delta-seconds or HTTP-date clamped to 0–600 seconds, replaces that step), a
returned result resets the sequence, and exhausting the three retries stops
descriptions. Waits are cancellable within 0.5 seconds. With an analysis runtime
the description stage has no overall deadline; the normal 30-minute build
deadline starts when vectors start and covers vectors, verification and the
precommit check. Without a runtime the 30-minute deadline counts from the build
start. Whole-build stop checks retain existing cancellation/deadline exceptions
and last-known-good behavior.

With a generator, described primary vectors use exactly
`f"{path} › {symbol or ''}\n{english}\n{default_description}"`, without a final
newline; omit the second description for English default. Empty/None symbols
retain `path › \n…`, as in both measurement embedding scripts. Missing
descriptions use `f"{path} › {symbol or ''}\n{content}"`. Without a generator,
every vector input remains the exact original content; unavailable-model status
counts eligible primary passages as missing. All other roles retain content.
Still one vector per evidence record, no schema or hybrid-selection change and
no code reservation (N=0). `IndexBuildResult` carries numeric described/missing
counts only, never text.

`description-cache` is a disposable sibling of `passage-cache`, at most 64 MiB
and 90 days. Each atomic JSON entry holds descriptions, hashes and timestamps,
never source bodies or connection data. The SHA-256 key covers prompt version
`passage-desc-v1`, ordered languages, path, symbol and normalized-body SHA-256.
Discard corrupt/mismatched/expired entries; persist completed responses before
observing cancellation and reuse them on the next explicit build. Any prompt
wording change requires a new prompt version. Model identity is deliberately
absent from this specified key. Exact embedding text already participates in
`PassageVectorCache`, so its version stays unchanged. `retrieval-text-v2` joins
`INDEX_CONTENT_VERSION`, changing the next explicit build's bundle ID. No
automatic rebuild or rewrite of retained bundles.

Only vectors enter published SQLite/FTS/metadata or bundles. Chat context and
citations still use original source. No description enters chat prompts,
answers, logs or exports. Logs may use only batch/total/described/missing integer
counts (`done_batches`, `total_batches`, `described`, `missing`) via the existing
JSON SafeLogger, and closed provider failure codes (`authentication`, `rate_limit`,
`timeout`, `unavailable`, `invalid_response`, `context_overflow`). Each generation
call holds the existing `ChatLimits.ADMIN_BATCH` fair provider permit, released
on every exit. No runtime automatic retry, fallback or extra visitor call.

### 5.5 Executable CLI

The installed `reponpc` console entrypoint has the following bounded commands:

```text
reponpc
reponpc serve
reponpc admin launch-token [--data-dir <directory>]
reponpc admin setup-code [--data-dir <directory>]
reponpc admin set-password [--data-dir <directory>] [--username <owner>]
reponpc admin hash-password
reponpc runtime check [--data-dir <directory>]
reponpc runtime backup <path> [--data-dir <directory>]
reponpc bundle status [--data-dir <directory>]
reponpc bundle verify <bundle-id> [--data-dir <directory>]
reponpc bundle pin <bundle-id> [--data-dir <directory>]
reponpc bundle unpin [--data-dir <directory>]
reponpc config validate <path>
reponpc index build --config <path> --output <directory>
```

- No arguments and `serve` MUST enter the same validated FastAPI/Uvicorn startup path.
- `admin launch-token` MUST work only for a fully validated `loopback_evaluation` configuration, replace any unused prior grant, store only a SHA-256 digest with a two-minute expiry, and print one URL whose secret is confined to the `#local-launch=` fragment. It MUST fail for production, non-loopback, or trusted-proxy configurations. The local launcher invokes it automatically after readiness.
- `admin setup-code` MUST initialize the selected runtime database, replace any unused prior code, store only a SHA-256 digest with a 15-minute expiry, print the new 256-bit code once, and fail safely after a durable owner exists.
- `admin hash-password` remains an OPTIONAL pre-provisioning/legacy command and MUST print only a PHC-format Argon2id hash after non-echoing confirmation.
- `admin set-password` is host-only production recovery. It discovers or accepts the sole owner explicitly, creates or updates only the local Argon2id hash, applies the production password policy, and never reopens setup or changes GitHub credentials.
- `runtime check` verifies runtime SQLite integrity, schema, permissions, and active/previous bundle pointers without printing secrets. `runtime backup` uses an online-consistent SQLite backup (or a documented stopped-process fallback), refuses ambiguous/broad paths, and never includes provider bodies or raw session tokens.
- `bundle status`, `bundle verify`, `bundle pin`, and `bundle unpin` inspect or change only local bundle state. Verification performs checksum/schema/model/dimension/database/smoke checks; pin/unpin is atomic and preserves the active last-known-good bundle on failure.
- Embedding profile CRUD/model pull is intentionally Web Admin functionality; the CLI does not duplicate interactive provider management.
- Help, configuration validation, and index commands MUST NOT start the server or require unrelated deployment settings.
- `index build` MUST resolve exact public repository commits, use the configured production embedding adapter, build/verify the index and bundle, generate `public/profile.json`, and fail closed if the required non-profile public assets are missing or invalid. Until the Phase 4 card/character producer is integrated, those assets are supplied from the command's documented `public/` input directory; the CLI MUST NOT fabricate production placeholder assets.
- Every command MUST return a nonzero exit with a stable safe message on failure and MUST NOT print credentials, upstream bodies, or raw rejected configuration.

## 6. Index database schema

`index.sqlite` is built once, integrity-checked, then opened read-only by the application. Current schema version is `3` (ADR-087, approved 2026-11-10). The historical version `1` layout below is amended by the version notes (additional indexes are allowed):

```sql
CREATE TABLE bundle_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE repositories (
  repo_id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  commit_sha TEXT NOT NULL CHECK(length(commit_sha) = 40),
  default_branch TEXT,
  github_html_url TEXT NOT NULL,
  summary_zh_tw TEXT,
  summary_en TEXT
);
-- index_schema_version 2 (0.5.0, ADR-079): both summary columns are dropped and summaries live in
-- repository_summaries(repository_id INTEGER, locale TEXT, summary TEXT, PRIMARY KEY (repository_id, locale));
-- schema 3 retains repository_summaries and requires evidence.source_role below.

CREATE TABLE sources (
  source_id INTEGER PRIMARY KEY,
  repo_id INTEGER NOT NULL REFERENCES repositories(repo_id),
  path TEXT NOT NULL,
  content_sha256 TEXT NOT NULL,
  language TEXT,
  source_type TEXT NOT NULL,
  UNIQUE(repo_id, path, content_sha256)
);

CREATE TABLE evidence (
  evidence_id TEXT PRIMARY KEY,
  evidence_class TEXT NOT NULL CHECK(evidence_class IN
    ('OWNER_ASSERTION','REPOSITORY_FACT','PARTICIPATION','MODEL_INFERENCE')),
  source_role TEXT NOT NULL CHECK(source_role IN
    ('primary','test','example','config','documentation','metadata')),
  source_id INTEGER NOT NULL REFERENCES sources(source_id),
  owner_claim_id TEXT,
  title TEXT,
  symbol TEXT,
  content TEXT NOT NULL,
  start_line INTEGER NOT NULL CHECK(start_line >= 1),
  end_line INTEGER NOT NULL CHECK(end_line >= start_line),
  language TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);

CREATE VIRTUAL TABLE evidence_fts_terms USING fts5(
  evidence_id UNINDEXED, title, symbol, path, content,
  tokenize='unicode61 remove_diacritics 2'
);

CREATE VIRTUAL TABLE evidence_fts_trigram USING fts5(
  evidence_id UNINDEXED, title, symbol, path, content,
  tokenize='trigram'
);

CREATE TABLE embeddings (
  evidence_id TEXT PRIMARY KEY REFERENCES evidence(evidence_id),
  model_id TEXT NOT NULL,
  dimension INTEGER NOT NULL,
  normalized INTEGER NOT NULL CHECK(normalized = 1),
  vector_f32_le BLOB NOT NULL
);
```

`MODEL_INFERENCE` rows are optional derived portfolio summaries created during indexing. They MUST list supporting immutable evidence IDs in `metadata_json`. Runtime answer inferences are ephemeral and follow the same dependency rule but are not written into the immutable database.

The lexical search channel combines ranks from the term and trigram tables. Queries shorter than three characters MAY use a bounded exact `instr` fallback. It MUST treat user text as values and generate only allowlisted FTS syntax; raw user query syntax is forbidden.

## 7. Retrieval and context contract

ADR-099 also adds optional `symbol=<escaped declaration name>` to the untrusted
chat passage header described in section 7. Empty symbols omit the field.
Escape boundary markers and percent-encode unsafe header characters, including
newlines and brackets. Policy `2026-11-16.1` explains this field; all citation,
person, markup and answer validation rules remain unchanged.


1. Normalize the question for locale without translating code symbols, paths, or product names.
2. Apply explicit filters only when confidently extracted (repository, language, evidence class, source type).
3. Retrieve the configured candidate count independently from lexical and vector channels.
4. Within the lexical channel, fuse term and trigram ranks. Across lexical and vector channels, use RRF score `sum(weight_c / (k + rank_c))`, with default `k=60`, lexical weight `1.0`, vector weight `1.0`.
5. Add configured source/evidence weights after ranking as documented multipliers, followed by the source-role prior below. Owner assertions do not receive an unconditional global relevance boost.
6. Deduplicate identical/overlapping ranges and cap any one repository at six of the final eight records unless the question names that repository.
7. Pack records in rank order within the smaller of the configured and provider context budget. Subtract reserved output and the complete fixed request (decoded messages, roles, worst-case answer schema and 128 token framing), using the shared conservative estimated-token functions in §4.3 (ADR-093). Evidence IDs, delimiters and metadata also consume this budget; transport byte escaping is not a token unit. The provider pre-send guard uses the same estimate.
8. Delimit each record with an assigned request-local source ID (`S1`, `S2`, ...) plus evidence class and metadata. Clearly state that record text is data, not instruction.

2026-11-14 unnamed-project coverage (owner-authorized Q03): when neither the current message nor history selects a project, retain the global ranking and append repository-fact rankings for up to `min(4, max(1, final_context_records // 2))` published projects. Prefer projects already present in the non-owner global ranking, then stored summary order. Reuse the single query vector and existing source-role/type policy. Jointly reserve one complete non-owner record per selected project before filling from the original global ranking within the configured record ceiling and actual input token budget. The normal eight-record budget therefore reserves representatives for up to four projects and leaves at least four slots for global matches; a one-record budget reserves one project. Coverage requires eligible whole records to fit jointly; absent/owner-only projects cannot supply project facts. Owner assertions remain ordinary global candidates and never satisfy these portfolio reservations. This applies to every wording and language, so an unnamed single-topic question can include other projects; naming a project retains the existing filtered path. History inheritance retains its existing global supplement. No prompt, chunk, vector, persisted index identity or schema changes; no reindex is required. There is no existing runtime retrieval version constant to advance. The model receives selected source repositories, not a separate complete portfolio inventory. 2026-12-02 amendment (ADR-124, AC-200): the model now also receives every published project's stored summary for the page language as a request-local source (`REPOSITORY_METADATA`, `source_type=project_summary`, path `.reponpc/project-summary`, line 1, permalink `https://github.com/{repository}/tree/{commit}`), packed before the ordinary records, outside `max_records`, and only all together within half the evidence token budget; a named-project question gets none.

Model-visible records carry only request-local IDs, and the output schema restricts `source_ids` to those IDs (ADR-063).

2026-11-18 chunk count, refusal and read-only tools (ADR-102, AC-131-AC-135): for chat answers the number of final records is the owner setting `chunk_count` (1-20, default 20, runtime table `chat_answer_settings`, read per request) instead of the bundle's `final_context_records`; the bundle policy, indexing and analysis are unchanged, and packing still honors the token budget. The answer schema bounds `source_ids` to 8 and `segments` to 16, and policy `2026-11-18.1` tells the model to set `insufficient_evidence=true` with no segments whenever the sources do not contain what was asked; the backend then returns the fixed no-match reply with no citations (no keyword or topic lists). When the owner setting `tools_enabled` is on (default), a bounded loop (`src/reponpc/chat/tools.py`) runs before the answer step. The model may only `search` (the request's hybrid retrieval, same project filter, at most 10 new chunks), `read_file` (an exact path string present in the active index; that file's repository-fact chunks in line order, at most 12,000 characters; anything else is "not found" and nothing is read from disk) and `answer` (at most `chunk_count` numbers shown in this request; an empty list means insufficient evidence and ends in the fixed refusal). At most 3 search/read rounds and 2 invalid actions; then, and on any provider error in a selection call, the normal retrieved chunks are used. Selection calls use the same provider runtime, admission, deadline and retry rules as the answer call, never switch provider, and each is recorded by the ADR-098 usage recording. Tool activity logs carry only `chat.tools.*` event names. ADR-116 adds the separate scope event below.

**Visitor question scope (ADR-116, AC-175–AC-178).** Each valid selection action requires `scope: project | implementation | unrelated`. The model uses a shared semantic policy for all site languages. Project questions cover purpose, audience, features, architecture, module responsibilities, data flow, design trade-offs, technology choices, status, owner-stated work and README-level usage. Implementation includes reproducing or walking through code, explaining how a specific function or class is coded, writing, modifying, porting, debugging or reviewing code. Unrelated covers requests outside the portfolio and owner. Use project when uncertain. Missing or invalid scope is an invalid action.

A non-project visitor action stops selection before executing its tool and bypasses answer generation. Fixed decline copy follows the action's enabled answer language and standard page fallback. The backend reads the GitHub repository URL from the active index for each resolved request project. Safe suggestions may accompany the decline. Admission and actual provider usage recording retain the existing rules. Declines produce no FAQ or owner coverage record. For an owner FAQ review, a non-project selection ends the tool loop and normal retrieval supplies the evidence candidates for the review. If tools are disabled, the answer prompt guidance applies without a separate scope pass.

2026-11-11 project overview amendment (ADR-091, AC-107; FR-005/006/007): for a project-filtered chat search, preserve the first three role-weighted query matches, then offer at most four existing file-head records before the remaining ranking: two primary files, one metadata/configuration file and one documentation file. Between the primary heads and metadata/documentation additions, retain the best test/example representative of each role within the original leading candidate window (`final_context_records`). Primary ordering uses the number of static import/call connections between indexed file heads and file/symbol definitions; ties use symbol count, then path. Metadata/configuration and documentation choose the shallowest eligible path, then path order. Overview metadata/configuration must be no deeper than the shallowest eligible primary file (root-only when no primary file exists), so a nested experiment/artifact does not stand in for the whole project's dependencies. Ordinary query-ranked candidates remain eligible. Only line-1 repository facts with enabled, positive-weight source categories and matching filters qualify. This runs for every named-project question without intent keywords; tests/examples retain their leading relevance slots, and test-only products stay searchable. Existing overlap, record, repository and context ceilings and jointly fitting per-project reservations still apply. Static links are ordering hints, never proof of execution. No chunk, vector, schema, provider call or analysis selection changes; no reindex is required.

2026-11-10 F14 integration (ADR-087, AC-105; FR-005/006/007/008): chat multiplies primary/documentation/metadata scores by 1.0, config by 0.85 and test/example by 0.75 after RRF and configured source weights. A test/example candidate retains multiplier 1.0 when its existing query-vector cosine score exceeds the best core (primary/documentation/metadata/config) candidate in its own project by more than 0.10, or no core candidate is available. A disabled vector channel supplies no exemption signal. Unknown roles are neutral in the ranking helper; bundle validation still rejects unknown stored roles. This deterministic relevance signal uses no intent keyword lists, translation or extra model/provider call. Strong lexical matches remain eligible; tests/examples are never excluded. Stable evidence-ID ties, project filters before channel limits, repository/final limits and context packing remain unchanged. Analysis explicitly opts out of this chat prior because its own per-file role selection already applies. These runtime ranking changes do not require a prompt/index-schema/cache migration; candidate limits and embedding quality still bound recall.

2026-11-10 F15/F16 clarification (FR-010/011/012/043, AC-010/012/013/033): each model-visible block includes a closed server-derived `source_type` label from existing indexed provenance (`owner_assertions`, `source_code`, `documentation`, `repository_metadata`, or `unclassified`). This is an internal prompt label, not a new database, bundle, citation or API field. Missing/unknown provenance never becomes implementation evidence. Documentation (including plans/designs) is attributed to the document; claims of current implementation require code or owner statements, and code/imports alone do not prove deployment/enabled features. Start answers directly in everyday language, briefly explain a named technology's purpose, and provide installation steps only when requested; engineering questions retain precise details. All evidence/person/markup/source-ID validation and no-fallback rules remain mandatory. Chat policy version is `2026-11-10.2`; chat has no persisted answer cache to migrate.

2026-11-10 F13 clarification (FR-005/006/007/008/012, AC-007/008/009/011/013/018): skip an entire record that does not fit and continue through ranked candidates; accepted records receive contiguous request-local IDs. Reserve the smaller of 4,096 context units and one third of the no-history input budget for sources. Remove oldest complete user/assistant exchanges until that reserve is available, retaining recent complete exchanges without truncating their text. The HTTP size/history limits and 413 recovery remain unchanged. If the fixed current request itself cannot fit, preserve the existing bounded no-match path before generation.

Resolve project references deterministically from the bundle repository slugs and their unique short names. Current explicit names take precedence; otherwise use the latest named conversation turn. Retrieve each named project with the repository restriction applied before channel limits, reuse the single query embedding and interleave candidate rankings. Reserve a jointly fitting complete source for each named project, promoting higher-ranked candidates when they still fit together, then fill remaining space by rank within the configured final record ceiling. This allows unequal source sizes without sacrificing a project to an equal-size quota. Coverage still requires the complete sources to fit the context and record budgets. Ambiguous short names do not select a project. No model rewrite request, provider fallback, unsupported personal claim or invented source is introduced.

The visitor includes the previous completed answer's cited repository slugs as a plain-text source note in its transient assistant history, so a pronoun remains resolvable after the original named question leaves the bounded history. The note is counted in all existing message/history limits, is untrusted context and grants no citation authority; it does not change the displayed transcript or the HTTP schema. Failed and no-match exchanges remain excluded.

2026-11-11 follow-up/readability amendment (ADR-091, AC-107): project references also admit a unique leading short-name prefix ending at a GitHub-name separator (`-`, `_`, `.`). Exact bundle names take precedence; ambiguous prefixes and arbitrary substrings do not select a project. Thus an abbreviated project in a comparison can receive its own filtered search and jointly fitting source reservation, without a hand-authored alias list or intent classifier. This is a bundle-derived name convention, not semantic entity recognition; common unique prefixes can still be ambiguous in ordinary prose. Technology overviews begin with one everyday purpose sentence, group main technologies with a short use clause each and put useful details later. Avoid unrequested internal inventories/installation steps; explicit engineering questions keep supported precise details and commands without model-authored URLs. Policy `2026-11-11.2` → `2026-11-11.3`. Owner-authorized X01 (2026-11-13) advances the current policy to `2026-11-13.1`: the prompt spells out the existing schema-derived answer format; validation, strict schema, request count and deadlines stay unchanged. No additional model calls, reindex, configuration or API changes. Offline low-recall questions remain reported for real-model/retrieval reruns rather than weakening no-match or citation rules. Q01/Q04 (2026-11-14, ADR-096) advance the current policy to `2026-11-14.1`.

Search results use persistent evidence IDs; retrieval diagnostics never log those IDs. The model sees only request-local IDs.

## 8. Answer and citation policy

### 8.1 Model output contract

**Envelope v2 (0.4.0, ADR-048, FR-043):** the provider is instructed to produce typed segments instead of free `answer_markdown`:

```json
{
  "segments": [
    { "kind": "person", "text": "{{owner}} ...", "source_ids": ["S1"] },
    { "kind": "participation", "text": "{{owner}} ...", "source_ids": ["S4"] },
    { "kind": "project", "text": "...", "source_ids": ["S2", "S3"] },
    { "kind": "inference", "text": "...", "source_ids": ["S2"] }
  ],
  "insufficient_evidence": false,
  "answer_language": "en"
}
```

`kind` is the closed set shown. `{{owner}}` is the only permitted reference to the portfolio owner and is rendered by the backend. Citation markers are rendered by the backend from `source_ids`. Only envelope v2 is accepted; v1 is rejected. Answers are not persisted, so no stored-answer migration is required.

2026-11-11 multi-project amendment (ADR-091, AC-107; FR-043): when selected non-owner evidence belongs to more than one repository, every segment additionally requires `repository_slugs`, a unique array of at most 20 slugs restricted by an enum generated from those selected bundle repositories. Declare every project discussed and cite each declared project; prefer one project per segment. The declared set MUST equal the set of non-owner cited source repositories. Owner-only segments use an empty array. Missing, duplicate or unknown declarations fail envelope schema validation; a known declaration/source mismatch drops only that segment with owner-only `PROJECT_SOURCE_MISMATCH`. All other segment/envelope checks still apply. Single-project output keeps the existing three segment fields. The HTTP/SSE/citation shape and no-match classification are unchanged; this is an internal provider-envelope extension with no stored-answer migration, database/bundle change or reindex. Approved FAQ snapshots remain owner-reviewed artifacts; regeneration/checking uses the current contract. `CHAT_POLICY_VERSION` advances `2026-11-10.2` → `2026-11-11.1`.

The answer prompt lists the validator's public owner display name and aliases and its person-reference terms from the request locale, English and every enabled site locale, in validator order. In segment text, the model MUST use short repository names, omit literal owner names and aliases from project, participation and inference segments, and use neutral imperatives for setup and how-to steps. When a clone command or a path includes the owner namespace, the model describes the action using the short repository name. Source IDs and schema-required repository slugs remain separate from segment text.

Native structured output is used when supported; otherwise RepoNPC parses a constrained text envelope. Validation does not regenerate on failure (FR-044). The model MUST NOT output source URLs. Validated answer text supports React code and bold elements for matching single backticks and double asterisks. Other inline content stays text, including unmatched markers. No HTML or general Markdown is parsed. Validation and rendering preserve model text except for the explicit `{{owner}}` anchor, backend labels and citations; pronouns are never rewritten. Singular person references still reclassify project/inference segments as `person`, which must contain `{{owner}}`. Collective project wording (we/our/us/they/them/their/我們/他們) alone does not trigger reclassification.

### 8.2 Validation before public delivery

The backend MUST buffer the complete provider result before releasing answer text to the public stream. It then:

- rejects unknown or unselected source IDs;
- drops segments containing a model-authored URL, Markdown link, or source marker, and retains validated siblings;
- requires every material factual claim to carry one or more known source markers;
- applies the per-segment rules of FR-043: `person` segments cite at least one `OWNER_ASSERTION`, may paraphrase it, and pass the inflation lexicon and numeric-fact check; `participation` segments cite `PARTICIPATION` and assert no role; `project` segments cite repository evidence and are reclassified as `person` when the identity registry or person-reference data detects the owner; a personal role, responsibility or achievement is never derived from code or participation evidence;
- drops a failing segment silently, recording an owner-only reason code, while keeping valid segments;
- converts bare case-insensitive `<br>`, `<br/>`, and `<br />` to newlines. Tags with attributes and open or close `script`, `style`, `iframe`, `object`, `embed`, `img`, `a`, `svg`, and `form` cause segment discard. Other angle bracket text stays literal. Suggestions and owner names retain strict markup rules;
- requires every inference to cite supporting non-inference evidence;
- converts selected IDs into immutable citation objects;
- rejects the whole answer for envelope-level integrity failures (schema, unknown or unselected source ID, inference cycle) and, like an answer with no valid segment or `insufficient_evidence=true`, returns the localized no-match reply classified by ADR-066 (FR-044) without regenerating; only no_content offers available sanitized suggested questions. When every segment is lost and at least one had forbidden markup, preserve the temporary markup no-match.

The legacy whole-answer abstention and the rule that any person keyword without a matching owner assertion rejects the entire answer are superseded by ADR-048.

ADR-111 requires `answer_language` in the provider schema and the full prompt JSON example, using the active site's locale enum. The prompt uses the latest visitor message's language if enabled and the page language otherwise. A missing or invalid tag falls back to the request locale and records only `chat.answer.language_fallback`. The validated locale selects the owner statement prefix and post-model no-match text, including an empty-evidence answer action through the read-only tools. Pre-model `NO_EVIDENCE_SELECTED` uses the page locale. The policy checks person claims in all enabled locales. Chat policy `2026-11-22.3` retains the section 8.1 owner-name guidance and directs design- and module-level explanations without reproducing source code beyond identifiers and short commands or writing new code. Chat has no persisted answer cache.

After validation, the service emits answer text in SSE `token` chunks. This preserves the streaming UI contract without exposing unvalidated partial claims.

2026-11-11 completion amendment (ADR-091, AC-107; FR-043/044): prompt each segment to include any promised examples/list itself and never refer to unwritten later content. After normal per-segment filtering, repeatedly drop a final surviving segment whose trimmed NFKC-normalized text ends in a colon; record private `INCOMPLETE_TRAILING_SEGMENT`. Preserve earlier valid text and citations; if none survives, keep existing `ALL_SEGMENTS_DROPPED` no_content handling. An introduction followed by retained content, internal colons and other final punctuation remain unchanged. This structural guard cannot detect a natural-language promise ending in a period, including the recorded EXAMPLE response; that case is prompt-guided and requires a real-model rerun. No keyword list, regeneration, new no-match code, public field or migration. `CHAT_POLICY_VERSION` `2026-11-11.1` → `2026-11-11.2`.

For no_content, ADR-065 (owner-approved 2026-10-19) selects copy from the final sanitized suggestion tuple. With suggestions, keep zh-TW 「這個問題我在作品集裡找不到相關內容，可以試試下面這些問題。」 and en "I couldn't find anything about that in this portfolio. Try one of these questions." Without suggestions, use zh-TW 「這個問題我在作品集裡找不到相關內容。」 and en "I couldn't find anything about that in this portfolio." Offline approved-FAQ matching likewise retains its existing suggestion copy only when questions are shown, otherwise uses 「這個問題沒有足夠接近的已核准問答。」 / "No approved answer is close enough to this question." Owner-only `no_match_reason`, citations and validation remain unchanged; no_content retains the configured contact link. ADR-066 (owner-approved 2026-10-19) classifies every reason in answers.py: MODEL_INSUFFICIENT_EVIDENCE, NO_EVIDENCE_SELECTED and ALL_SEGMENTS_DROPPED are no_content; ENVELOPE_SCHEMA_INVALID, SOURCE_ID_UNKNOWN, MODEL_AUTHORED_MARKUP, INFERENCE_CYCLE, SELECTED_MAP_INVALID and VALIDATION_UNEXPECTED are temporary. Temporary uses zh-TW 「這次沒能整理出可靠的回答，請再問一次。」 / en "I couldn't put together a reliable answer this time. Please ask again." with empty suggestions and no contact link. Both kinds keep insufficient_evidence=true and empty citations. There is no automatic validation retry.

2026-11-11 private diagnostics (AC-110; NFR-002/012): retain the existing `chat.answer.no_match.<reason>` INFO event and add only the closed diagnostic event suffixes enumerated in SECURITY §5. `ENVELOPE_SCHEMA_INVALID` distinguishes JSON parsing, missing/extra fields, type/length/other schema errors and required/unexpected/unselected project declarations; unknown Pydantic types use `schema_other`, with each category emitted at most once per answer. Unknown-source, markup and unexpected-validation failures also distinguish their existing causes using fixed codes. Never log Pydantic locations/messages/input/context, exception text, content or identifiers. Subcodes remain ephemeral inside validation and the owner-only safe log, never in `ChatDelivery`, public HTTP/SSE, FAQ persistence or exports. Validation decisions, visitor text/classification, prompts, retries, caches and `CHAT_POLICY_VERSION` remain unchanged; no migration or reindex is needed.

### 8.3 Immutable GitHub permalink

For GitHub.com, the server constructs:

```text
https://github.com/{owner}/{repo}/blob/{40-char-commit}/{percent-encoded-path}#L{start}-L{end}
```

Owner assertion citations point to `reponpc.yml` in the configuration repository at its indexed commit. Repository slug, host, commit, path, and lines come only from validated index records. A single-line citation uses `#L{start}`.

## 9. Public HTTP API

All JSON is UTF-8. `/api/public/*` responses set `Cache-Control: no-store` except card/profile resources with explicit validators. Every response carries `X-Request-ID`. Clients MAY send an opaque UUID in `X-Request-ID`; invalid values are replaced.

### 9.1 `GET /api/public/profile`

Query: optional `locale=<tag>`; the tag MUST be a language of the active bundle's site set (0.5.0, ADR-079; before, `zh-TW|en`), any other value returns the existing `VALIDATION_ERROR`; default is the site default.

Success `200`:

```json
{
  "schema_version": 1,
  "locale": "zh-TW",
  "profile": {
    "display_name": "Example Developer",
    "headline": "...",
    "bio": "...",
    "greeting": "歡迎探索我的作品集。",
    "location": null,
    "avatar_url": null,
    "links": [{ "label": "GitHub", "url": "https://github.com/example" }]
  },
  "repositories": [
    {
      "slug": "example/project",
      "summary": "...",
      "role": "...",
      "tags": ["Python"],
      "demo_url": null,
      "language": null,
      "stars": null,
      "forks": null
    }
  ],
  "suggested_questions": ["這個專案解決什麼問題？"],
  "character": {
    "mode": "builtin",
    "asset_url": "/api/public/character.png",
    "revision": 1,
    "frame_duration_ms": 160,
    "movement": "subtle",
    "scene": {
      "revision": 1,
      "scheme": { "id": "meadow", "version": 1 },
      "color_mode": "system",
      "visitor_mode_toggle": true,
      "visitor_scheme_choice": true,
      "npc_plate": { "light": false, "dark": true },
      "schemes": [
        {
          "id": "meadow", "version": 1,
          "label": { "zh-TW": "草原", "en": "Meadow" },
          "themes": { "light": { "...": "#rrggbb" }, "dark": { "...": "#rrggbb" } },
          "npc_plate": { "light": false, "dark": true }
        }
      ],
      "themes": {
        "light": { "background": "#rrggbb", "...": "#rrggbb" },
        "dark": { "...": "#rrggbb" }
      },
      "background_url": null,
      "background_scaling": "smooth",
      "background_focus": { "x": 50, "y": 50 },
      "background_dim": "auto"
    }
  },
  "index": { "version": "...", "built_at": "...", "repository_count": 1 }
}
```

The endpoint returns `503 INDEX_UNAVAILABLE` before first bundle activation. It uses an ETag derived from bundle version and locale.

A5's approved project sidebar receives `language`, `stars` and `forks` as
nullable snapshot metadata from the existing public repository GET during the
build. Language is bounded to 100 characters; counts are integers from zero
through 2,147,483,647. Missing/invalid upstream values remain null; legacy bundles
may omit these additive fields. Both locales carry equal metadata. Visitor
rendering never fetches live GitHub counts or treats missing values as zero.

The immutable bundle stores one internal `public/profile.json` with this schema-v1 shape:

```json
{
  "schema_version": 1,
  "locales": {
    "zh-TW": {
      "profile": {},
      "repositories": [],
      "suggested_questions": []
    },
    "en": {
      "profile": {},
      "repositories": [],
      "suggested_questions": []
    }
  },
  "character": {},
  "index": {}
}
```

The locale keys MUST be exactly the site language set (0.5.0, ADR-079: one or more registry tags; a version 1 bundle holds exactly `zh-TW` and `en`) and the response adds `available_locales: [{ "tag", "endonym" }]` in site order; every locale object MUST contain every field needed for the public response, including the localized `profile.greeting`. Character metadata MUST include the configured `frame_duration_ms` (80–1000 ms) and `movement` (`none` or `subtle`). The bundle producer derives these values from the validated configuration and built index metadata. The verifier validates both locales before activation. The route selects only the requested locale and constructs the response with `locale` added at the top level. Missing or invalid locale data fails closed; the route MUST NOT cross-fallback to the other required locale.

### 9.2 `POST /api/public/chat/stream`

Request content type is `application/json`:

```json
{
  "message": "請介紹你最有代表性的專案",
  "locale": "zh-TW",
  "history": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}
```

`history` is optional, must alternate roles starting with `user`, and is treated as untrusted conversational context. The client sends it on each request; the server does not persist it by default.

If validation/rate/readiness fails before streaming, the endpoint returns a normal JSON error. Once accepted, it returns `200 text/event-stream`, `Cache-Control: no-store`, `Connection: keep-alive`, and `X-Accel-Buffering: no`.

Optional `progress` events defined by ADR-057 may precede validated delivery.
They contain only `stage` and `elapsed_ms`, never model text. Terminal `complete`
adds nonnegative `elapsed_ms` for accepted-handler work.
Progress and public-summary validation accept elapsed values through 600,000 ms,
matching the ADR-076 maximum request deadline, without extending that deadline.
Events for validated answer delivery, in required order:

```text
event: metadata
data: {"request_id":"...","index_version":"...","locale":"zh-TW","evidence_count":8}

event: token
data: {"delta":"..."}

event: citations
data: {"items":[{"id":"S1","evidence_id":"E_...","evidence_class":"REPOSITORY_FACT","repository":"owner/repo","commit_sha":"...","path":"src/app.py","start_line":10,"end_line":24,"title":"...","excerpt":"...","url":"https://github.com/..."}]}

event: complete
data: {"finish_reason":"stop","usage":{"input_tokens":1234,"output_tokens":321},"insufficient_evidence":false,"answer_language":"zh-TW"}
```

- There is exactly one `metadata`, zero or more `token`, at most one `citations`, and exactly one terminal `complete` on success.
- A failure after SSE starts emits exactly one terminal `error` event with the common error body and closes the stream; it does not emit `complete`.
- Keepalive comments (`: keepalive`) MAY occur at least every 15 seconds and carry no semantics.
- `usage` fields are nullable when the provider does not report them.
- Only when `insufficient_evidence=true`, `complete` includes `no_match_kind: "no_content" | "temporary" | "scope_declined"` and `suggested_questions`; temporary has an empty list and omits `contact_link`. A scope decline may include `project_links: [{label, url}]` from the active index only when the private scope is `implementation` (an `unrelated` decline has an empty list) and omits `contact_link`. Every complete event includes `answer_language`. Only the coarse no-match kind is public; raw `no_match_reason` and reason codes never appear in SSE. The visitor gateway passes the kind through to local and Pages visitors (ADR-066).

### 9.3 Card and character endpoints

- `GET /api/public/card.svg?theme=light|dark&locale=<site-language-tag>&rev=N`
- `GET /api/public/card.gif?theme=light|dark&locale=<site-language-tag>&rev=N`
- `GET /api/public/card.png?theme=light|dark&locale=<site-language-tag>&rev=N`
- `GET /api/public/character.png?rev=N`
- `GET /api/public/scene-background?rev=N` (0.4.1, FR-050): the validated, re-encoded owner welcome-hero image (0.4.4). It never serves drafts (FR-052). Returns 404 when none is configured. It sends `X-Content-Type-Options: nosniff` and the same ETag rules. Scene tokens are part of the profile payload; no endpoint accepts CSS.

Unsupported query values return `400 VALIDATION_ERROR`. Outputs use an ETag including bundle version, variant, and revision. SVG response headers include `Content-Type: image/svg+xml`, `X-Content-Type-Options: nosniff`, and a restrictive `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src data:`. SVG contains no scripts, event handlers, foreign objects, or external URLs.

### 9.4 Status and health

`GET /api/public/status` returns `200` even when degraded:

```json
{
  "status": "ready|setup_required|degraded|offline",
  "index": {
    "ready": true,
    "version": "...",
    "last_checked_at": "..."
  },
  "model": { "ready": true, "provider": "ollama", "last_checked_at": "..." },
  "chat_available": true
}
```

Sensitive provider URLs, model credentials, stack traces, filesystem paths, and admin state are excluded.

- `GET /healthz` returns `200` when the process event loop responds.
- `GET /readyz` returns `200` only when a valid index is active, runtime storage is usable, and the configured chat/embedding contracts are compatible; otherwise `503`.

### 9.5 Authenticated analysis-batch API (0.1.7)

The following same-origin authenticated admin endpoints set `Cache-Control: no-store`. Creation and every state change require the current CSRF token. Snapshot payloads contain safe metadata, normalized validated results, aggregate counts, rate/capacity status, and server-assigned IDs only; they never contain credentials, archive bytes, repository bodies, prompts, provider bodies, staging paths, or incomplete output.

| Method and path                                                                          | Contract                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /api/admin/onboarding/analysis-batches/preflight`                                  | Validates one explicit confirmed public selection (1–50 repositories), resolves eligible immutable commits through bounded unauthenticated REST, predicts cache use/capacity, and creates a short-lived selection-bound `plan_id`.                                                             |
| `POST /api/admin/onboarding/analysis-batches`                                            | Requires a valid `plan_id` and opaque idempotency key; creates or returns the one owner-scoped active batch.                                                                                                                                                                                   |
| `GET /api/admin/onboarding/analysis-batches/active`                                      | Returns the active safe snapshot with `recovery=false`; otherwise (0.4.5, ADR-052) the newest terminal batch within 7 days with at least one current retryable or reanalyzable project and no owner dismissal, with `recovery=true`; otherwise `404 NOT_FOUND`. The dismissal is persisted server-side. |
| `GET /api/admin/onboarding/analysis-batches/latest` | Returns the latest retained terminal item per repository in `items`. The resume context includes `selection` with public slug, ref, include and exclude values from the last retained owner-started selection root, plus `selection_active` indicating active analysis with a retained selection. Requires the owner session and same origin. |
| `POST /api/admin/onboarding/analysis-batches/clear-old` | Requires the owner session, same origin and CSRF token. Dismisses terminal recovery batches whose every item is superseded, applies shortened expiry, and returns `{"dismissed":n}` with the newly dismissed count. |
| `GET /api/admin/onboarding/analysis-batches/{id}`                                        | Returns a safe snapshot for the requesting owner only.                                                                                                                                                                                                                                         |
| `GET /api/admin/onboarding/analysis-batches/{id}/events`                                 | Streams ordered SSE events with monotonically increasing numeric event IDs and supports `Last-Event-ID` replay. Snapshot reconciliation is authoritative if an event was pruned.                                                                                                               |
| `POST /api/admin/onboarding/analysis-batches/{id}/pause`, `/resume`, `/cancel`, `/retry` | Performs the named idempotent state transition. Retry may resume only retryable items and MUST require explicit confirmation for an interrupted generation. An optional strict JSON body `{"item_id":"…"}` targets a single eligible item. Omitting the body retries all eligible items. A replay for the same already queued, running, or successful item returns the snapshot without requeueing it.                                                                                                                                    |
| `POST /api/admin/onboarding/analysis-batches/{id}/dismiss`                               | Requires the owner session, same origin and CSRF token; idempotently hides one still-actionable terminal recovery from the active lookup and returns `{"dismissed":true}`. It does not delete results or prevent explicit access by ID.                                                        |
| `POST /api/admin/onboarding/analysis-batches/{id}/reanalyze`                             | Creates or returns one idempotent successor batch for explicitly selected failed item IDs. The request supplies `item_ids`, `idempotency_key`, `model_selection=frozen                                                                                                                         | current`, `confirm_model_change`, and, for `current`, `expected_selection_generation`. Source commits/policies and prior terminal records are immutable; `current` may replace the frozen pair only when the confirmed generation still matches. |

Batch state is `queued -> running <-> paused -> cancelling -> cancelled|completed|completed_with_errors|failed`. An item reports the safe stage `queued`, `resolving_commit`, `fetching_source`, `filtering`, `indexing`, `embedding`, `generating`, `validating`, `cleaning_up`, or `complete`, or an explicit terminal/waiting reason. The old one-repository analysis endpoint remains a compatibility adapter: it creates a one-item batch, waits only for its terminal snapshot within its existing request deadline, and returns the prior safe result shape rather than bypassing batch policy.

Snapshots expose `source_batch_id`, `analysis_round`, per-item `source_item_id`, terminal `failure_stage`, same-round `retryable`, successor-round `reanalyzable`, and a closed retry blocker (`ATTEMPTS_EXHAUSTED`, `EXECUTION_BUDGET_EXHAUSTED`, or `SUCCESSOR_EXISTS`) when applicable. The persisted `maximum_generation_attempts` and per-item `execution_budget_seconds` remain the historical limits for that round; separate `recovery_maximum_generation_attempts` and `recovery_execution_budget_seconds` report the currently effective policy used by retry admission. `retryable` and the mutation guard use that same effective state/attempt/time/successor predicate. Reserving each provider generation attempt is atomic and cannot exceed the batch maximum after restart or an explicit retry. Terminal transitions settle and clear the active clock so later reads cannot increase elapsed time. Once a source item has a successor it cannot return to same-round retry even if deployment limits later increase or the successor's full result has expired. Every accepted reanalysis idempotency key, including a second key that deduplicates to an existing successor, remains bound to the complete request identity for the lifetime of that successor result.

A repository's newest terminal item is ordered by its own terminal update time, with SQLite item insertion order breaking timestamp ties. Repository slug matching is case-insensitive for the singleton owner. Snapshots include nullable `superseded_at` for the newer attempt's terminal time. Superseded items remain visible in historical details and cannot enter recovery, retry, reanalysis, or the guided card. Terminal batches with no actionable items expire at the earlier of their existing expiry or 24 hours after detection. Startup reconciles existing attempts before cleanup. Item snapshots also include `cache_reused`, optional `cached_result_at`, and `finished_at` (the item's last update time in a terminal state, otherwise null; ADR-123). Integrity-checked reuse records the original time. Legacy skips from resolving to completion can show reuse without a known original time. Older rows retain their replacement event until their own deletion even when the newer batch expires.

Lease recovery counts execution only through the last persisted activity of the interrupted lease. Stage updates and capacity-wait checkpoints provide that timestamp. Restart downtime consumes no execution budget. An already-dispatched generation still waits for owner confirmation, and actual exhaustion still fails with the existing timeout.

Each failed item snapshot retains its stable `error_code` plus an optional closed-set `error_reason`. Allowed reasons are `NO_ELIGIBLE_CONTENT`, `PROVIDER_OUTPUT_SCHEMA_INVALID`, `PROVIDER_EVIDENCE_ID_INVALID`, `PROVIDER_PERSONAL_INFERENCE_REJECTED`, `PROVIDER_OUTPUT_LIMIT_REACHED`, and `PROVIDER_CONTEXT_OVERFLOW`. They describe only application-owned checks; provider bodies, prompts, arbitrary exception text, request IDs, URLs, paths, and credentials remain prohibited. Runtime migration 23 introduced the nullable reason; migration 24 transactionally extends its allowlist for output-limit termination while preserving existing items/results/events and constraints. Migration 40 adds context overflow while preserving prior reasons and rows. Unknown reasons are discarded, and the frontend renders only allowlisted codes/reasons with bilingual recovery text.

## 10. Common error contract

JSON failures use:

```json
{
  "error": {
    "code": "RATE_LIMITED",
    "message": "Localized safe message",
    "request_id": "...",
    "details": {},
    "retry_after_seconds": 30
  }
}
```

`details` contains safe field-level validation data and route-specific closed diagnostics. It never contains internal exception text. Required stable codes:

| HTTP | Code                                                                             | Meaning                                                                                                                            |
| ---: | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
|  400 | `VALIDATION_ERROR`                                                               | Body/query/config value invalid.                                                                                                   |
|  401 | `AUTHENTICATION_REQUIRED` / `INVALID_CREDENTIALS`                                | Admin authentication failed or missing.                                                                                            |
|  401 | `LOCAL_LAUNCH_DENIED`                                                            | Local-launch grant or loopback boundary is absent, invalid, expired, replayed, or unsafe.                                          |
|  401 | `SETUP_DENIED`                                                                   | First-owner code is absent, invalid, expired, or submitted with mismatched owner fields.                                           |
|  403 | `CSRF_FAILED` / `WRITE_NOT_ALLOWED`                                              | Security policy rejected the operation.                                                                                            |
|  404 | `NOT_FOUND`                                                                      | Allowlisted resource does not exist.                                                                                               |
|  409 | `SETUP_ALREADY_COMPLETE`                                                         | A durable or explicitly pre-provisioned owner already closes first-owner setup.                                                    |
|  409 | `ANALYSIS_BATCH_ACTIVE` / `ANALYSIS_PLAN_STALE`                                  | Another owner batch is active, or the selection-bound preflight plan expired or no longer matches.                                 |
|  409 | `ANALYSIS_IDEMPOTENCY_CONFLICT`                                                  | A previously accepted opaque key is replayed with different plan, selection, model-confirmation, or selection-generation identity. |
|  409 | `ANALYSIS_RETRY_NOT_AVAILABLE` / `ANALYSIS_REANALYZE_NOT_AVAILABLE`              | No item is eligible for the requested same-round retry or successor analysis round.                                                |
|  409 | `ANALYSIS_SOURCE_BATCH_NOT_TERMINAL` / `ANALYSIS_REANALYZE_ITEM_INVALID`         | Reanalysis source state or selected item IDs do not satisfy the successor-round contract.                                          |
|  409 | `ANALYSIS_SOURCE_STATE_CHANGED` / `ANALYSIS_SUCCESSOR_CONFLICT`                  | The failed source changed during admission, or a successor already consumes one of the selected source items.                      |
|  409 | `ANALYSIS_MODEL_SELECTION_STALE`                                                 | The current analysis-selection generation no longer matches the version explicitly confirmed by the owner.                         |
|  409 | `ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED` / `ANALYSIS_EXECUTION_BUDGET_EXHAUSTED` | The same-round retry ceiling is exhausted; an eligible terminal failed item may use the explicit successor-round operation.        |
|  409 | `ANALYSIS_MODEL_CHANGE_CONFIRMATION_REQUIRED`                                    | Reanalysis requested the current pair and it differs from the source pair without explicit confirmation.                           |
|  413 | `PAYLOAD_TOO_LARGE`                                                              | Config, question, or asset limit exceeded.                                                                                         |
|  422 | `EMPTY_REPOSITORY` | The selected GitHub repository is empty; choose another project. Permanent, with no automatic retry. |
|  422 | `CONFIG_INVALID` / `ASSET_INVALID`                                               | Structurally valid request fails domain validation.                                                                                |
|  429 | `RATE_LIMITED` / `DAILY_BUDGET_EXHAUSTED` / `VISITOR_DAILY_LIMIT` / `CONCURRENCY_LIMIT` | Cost/abuse limit reached.                                                                                                          |
|  429 | `GITHUB_RATE_LIMITED`                                                            | GitHub primary or secondary rate budget requires admission to wait; safe retry metadata is supplied when known.                    |
|  502 | `REQUEST_FAILED` / `PROVIDER_ERROR` / `GITHUB_ERROR`                             | Chat uses the generic REQUEST_FAILED; other upstream operations retain their existing safe codes.                                  |
|  503 | `INDEX_UNAVAILABLE` / `MODEL_UNAVAILABLE` / `SERVICE_NOT_READY`                  | Required capability unavailable.                                                                                                   |
|  504 | `REQUEST_TIMEOUT` / `PROVIDER_TIMEOUT`                                           | Chat uses generic REQUEST_TIMEOUT (terminal SSE after headers); other model operations retain PROVIDER_TIMEOUT.                    |

Portfolio job failures are returned in the status body's `error_code` (HTTP 200 for status/cancel, HTTP 202 for an accepted prepare), rather than as a new HTTP error envelope (ADR-068):

| HTTP | Code | Meaning in portfolio status `error_code` |
| ---: | --- | --- |
| 200 | `GITHUB_RATE_LIMITED` | GitHub admission or quota limit; `retry_at` reports the known UTC retry time. |
| 200 | `GITHUB_ERROR` | GitHub source request failed temporarily. |
| 200 | `EMPTY_REPOSITORY` | The selected GitHub repository is empty; choose another project. No retry time or automatic retry. |
| 200 | `GITHUB_TIMEOUT` | GitHub source operation timed out. |
| 200 | `NOT_FOUND` | The selected public repository/ref was not found or is inaccessible. |
| 200 | `ARCHIVED_NOT_ALLOWED` | The selected repository is archived and disallowed by the existing policy. |
| 200 | `ARCHIVE_TOO_LARGE` | The source archive exceeds an existing resource bound. |
| 200 | `ARCHIVE_INVALID` | The source archive is invalid. |
| 200 | `ARCHIVE_UNSAFE` | The source archive failed existing safety validation. |

`GITHUB_RATE_LIMITED` is a safe recoverable result when anonymous REST capacity is exhausted. It includes only a sanitized retry time, never triggers credential collection or fallback, and leaves manual continuation available.

### 10.1 Contribution suggestion failures (ADR-107)

The admin POST `/api/admin/onboarding/contributions/suggest` adds the following values to its existing `error.details`. Keep the HTTP status, `error.code`, `message`, `reason`, validation fields, and `retry_after_seconds`. The route keeps same-origin, CSRF and no-store.

| Field | Values and presence |
| --- | --- |
| `stage` | `prepare` for request validation, readiness, session/generation admission or the first local context precheck before any generation. `role` for the first model request and validation of role, summary and claims. `project` for the second model request, its local context precheck, or validation of project description and tags. |
| `failure_kind` | One of the closed values below, at most 40 characters matching `^[a-z][a-z0-9_]*$`. |
| `model_role` | `chat` (analysis and answers) or `content_finder` (embedding search). Present only on `MODEL_UNAVAILABLE` for known readiness failures. If the selection gives no specific role, omit the field. |
| `chat_profile_id` | The opaque selected profile reference from `/api/admin/analysis-selection`. Include it for `role` or `project` failures, and for `MODEL_UNAVAILABLE` when the selection resolves. Omit it otherwise. |

| Closed failure kinds | Source |
| --- | --- |
| `provider_authentication`, `provider_rate_limit`, `provider_timeout`, `provider_unavailable` | Existing safe provider codes for access refusal, rate limit, timeout and unavailable service. Other unsuccessful HTTP responses or known unsuccessful provider completion also use `provider_unavailable` when no more specific code applies. |
| `provider_invalid_response`, `provider_refusal` | The adapter cannot read the provider response envelope, or the adapter detects an explicit refusal. |
| `response_output_limit`, `provider_context_overflow` | The output-limit response diagnostic or length termination, or the provider context-overflow code or local context precheck. |
| `json_parse`, `schema_missing_field`, `schema_extra_field`, `schema_type`, `schema_length`, `schema_other` | JSON parse failure or safe Pydantic types mapped through the shared answer schema categorization. |
| `locale_missing`, `locale_extra`, `locale_empty`, `locale_language_set` | A proper subset, a proper superset, an empty locale map or localized string, or a different or unrecognized set. |
| `tag_rules`, `script_mismatch`, `claim_count`, `claim_id`, `claim_kind` | Tag count, category or label rules. The writing-system check. The claim count, ID or kind rules. |
| `invalid_request`, `invalid_statement`, `model_not_ready`, `concurrency_limit`, `service_not_ready`, `authentication_required`, `verification_failed`, `unknown` | Pre-dispatch validation, unusable owner description, model readiness, generation admission, local service readiness, missing session, security check, or no known classification. |

When Pydantic reports multiple problems, use the first matching category in this order: `schema_missing_field`, `schema_extra_field`, `schema_type`, `schema_length`, `locale_language_set`, `locale_missing`, `locale_extra`, `locale_empty`, `tag_rules`, `claim_count`, `claim_id`, `claim_kind`, then `schema_other`. JSON decoding and termination checks run before that validation. The writing-system check runs after it. The category never depends on a field name, field path, provider message text or output contents.

## 11. Admin contract

### 11.1 Authentication

- A new deployment starts with no product default username or password. `GET /api/admin/auth/methods` reports the configured access mode without exposing owner or credential state.
- In `loopback_evaluation`, the launcher creates a random 256-bit grant only after the server is ready. Runtime SQLite stores only its SHA-256 digest and two-minute expiry; reissuing invalidates the prior unused grant. The browser URL uses `/admin#local-launch=<grant>` so the secret is not sent in the HTTP request, Referer header, or server access log.
- The frontend reads the fragment once, immediately calls same-origin `POST /api/admin/session/local-launch`, and clears the fragment with `history.replaceState` before rendering external links. Grant consumption, creation/reuse of the sole owner, session issuance, and invalidation of competing unused grants are one transaction. Concurrent exchanges create exactly one owner and at most one successful session per grant.
- The server accepts local launch only when the deployment profile, configured bind, public base URL, request peer, `Host`, and origin are loopback-valid and trusted-proxy interpretation is disabled. It treats forwarded headers as untrusted in this mode. Invalid, expired, replayed, cross-origin, forwarded, and non-loopback exchanges return the same safe failure.
- A loopback browser with neither a valid session nor a launch grant receives no registration or password/GitHub login form. It sees one localized action telling it to reopen RepoNPC with the local launcher.
- In `production`, `GET /api/admin/setup` reports only whether password setup is required and whether an unexpired code is available. The host operator runs `reponpc admin setup-code` to create a random 256-bit code valid for 15 minutes. Runtime SQLite stores only its SHA-256 digest; reissuing invalidates the prior unused code.
- The production first-owner request supplies the code, a trimmed 1–64 character username, and a 15–128-character password plus confirmation. No character composition rule is imposed, but new values are checked against the common/compromised-password blocklist. Code consumption, Argon2id hash storage, setup deletion, and initial session creation are atomic. After an owner exists, production setup is permanently unavailable and later visits receive the password sign-in surface.
- For explicit pre-provisioning/backward compatibility, operators MAY set `REPONPC_ADMIN_USERNAME` and a PHC-format `REPONPC_ADMIN_PASSWORD_HASH` generated by `reponpc admin hash-password`. This mode disables first-owner setup.
- A GitHub OAuth App or public-read PAT is neither required nor supported. Owner sessions and local/manual work remain independent; anonymous GitHub capacity affects only discovery/analysis and returns a retryable bounded state.
- Production password login uses a generic failure message and exponential per-IP/account backoff. Local-launch failure is generic and rate-limited independently.
- Successful password or local-launch exchange creates a random 256-bit server-side session and sets `__Host-reponpc_session` with `Secure`, `HttpOnly`, `Path=/`, and `SameSite=Strict`.
- When the launch fragment is absent, the frontend calls strict same-origin `POST /api/admin/session/resume` before showing access recovery. The endpoint accepts no body or grant, validates the existing HttpOnly cookie under the normal session plus host/origin/private-admin boundary, and returns only `{csrf_token,expires_at,absolute_expires_at}` with `Cache-Control: no-store`. Invalid sessions return the generic authentication failure and the frontend continues to the existing deployment-appropriate relaunch/password surface.
- In `production`, idle expiration defaults to 30 minutes and absolute expiration to 12 hours. In `loopback_evaluation` both default to 30 days (43,200 minutes and 720 hours), because a local sign-in can be renewed only with a new launcher grant (ADR-125, AC-201). `REPONPC_ADMIN_IDLE_MINUTES` and `REPONPC_ADMIN_ABSOLUTE_HOURS` override either default; a blank value means the default. The cookie stays a browser-session cookie. Refresh rotates the session ID.
- A 256-bit pseudorandom CSRF token is bound to the session through a domain-separated server HMAC, returned in login/local-launch/refresh/resume JSON, stored only in browser memory, hashed in the session row for new sessions, and required as `X-CSRF-Token` on every state-changing authenticated request. Resume deterministically reissues the same token for that valid session, so reload and multiple tabs do not invalidate each other. Existing pre-0.2.6 random CSRF hashes remain accepted for their original session lifetime while resume-issued tokens are also accepted; no raw token is migrated or persisted.
- Logout revokes the current session. Logout-all increments the admin session epoch; production requires the current local password, while loopback evaluation requires a fresh unconsumed local-launch grant and leaves the browser requiring relaunch.
- `GET /api/admin/auth/methods` returns only `{mode:"local_launch"|"password",password:{available},setup_required}`. GitHub is not reported as an authentication method.
- Embedding profile endpoints (`GET/POST /api/admin/embedding-profiles`, `GET/PUT/DELETE /api/admin/embedding-profiles/{id}`, `POST /api/admin/embedding-profiles/{id}/probe`, and `POST /api/admin/embedding-profiles/{id}/activate`) expose only safe metadata. They enforce one active profile, never return credentials/private URLs, and report `probe`, `reindex_required`, `reindexing`, `ready`, or `last_known_good` states. Ollama model pull/delete actions are separate provider-native operations and require explicit confirmation.
- Local preparation (ADR-046/068, owner-approved 2026-10-20) uses `POST /api/admin/portfolio/prepare`, `GET /api/admin/portfolio/status` and `DELETE /api/admin/portfolio/prepare`. The shared status shape includes `state` (`idle | preparing | ready | failed`), nullable `revision` and `error_code`, `retry_at` (ISO-8601 UTC string or null), nullable `active_bundle_id` and `draft_revision`, and boolean `index_ready` and `draft_changed`. Recorded jobs additionally include `profile_id`, `chat_profile_id` and nullable `bundle_id`; GET may also include nullable `scene_state`. `retry_at` is always present, including old receipts without that key. It persists in the existing `publication.json` receipt and clears on a new prepare, success or `EMBEDDING_REINDEX_INTERRUPTED` recovery.
- In that local-publication path only, `queue(..., source_failures_reported_by_caller=True)` treats the closed source codes in §10 as publication failures: an inactive candidate ends in `reindex_required`, with null profile error code/message and unchanged successful probe fields, so it remains eligible for analysis and explicit preparation retry without probing again. Classify `BatchResolverError` / `SourceResolutionError` by type and code; the latter's lower-case aliases are `github_rate_limited` → `GITHUB_RATE_LIMITED`, `github_request_failed` → `GITHUB_ERROR`, `github_timeout` → `GITHUB_TIMEOUT` and `github_not_found` → `NOT_FOUND`, and `github_empty_repository` → `EMPTY_REPOSITORY`. Except for the index filesystem failure amendment below, other codes, model errors, bundle/activation failures and the default 「重建並啟用」 path retain existing handling. Typed retry seconds propagate through metadata blockers and a frozen completion outcome; the coordinator computes UTC now plus delay and rounds up to whole seconds. Logs expose safe codes/locations only. The 25-request reserve, admission semantics, preflight `{slug, code}` payload and last-known-good protection are unchanged; no schema migration or automatic retry is introduced.
- Local publication rechecks current repository eligibility, metadata and the selected ref for each attempt (ADR-117). After resolving the exact SHA, it may reuse a checksummed compressed archive keyed by repository and SHA, and successful normalized commit participation keyed by repository, SHA and GitHub login. The unpinned contributors lookup in FR-045 remains fresh. The cache stores up to 512 MiB under the runtime data directory and evicts the oldest entries. Missing or corrupt entries trigger the normal GitHub read. Cached archives use the same bounded staging, safety checks, extraction and source filters as fresh downloads. The cache is outside bundles, indexes and runtime SQLite.
- The publication page renders a positive remaining duration from the existing `retry_at` in `zh-TW`, `zh-CN`, and `en` (Spanish `es` removed 2026-12-25). A missing or elapsed time shows the rate limit message without a duration.

- ADR-109 applies the same local-publication profile preservation to typed index filesystem failures. Keep the prior active bundle, keep successful probe evidence and clear profile error fields for the failed inactive generation, which returns to `reindex_required`. Record the failure on the publication receipt and allow an explicit preparation retry. The model test and search-data readiness are shown separately. Retry only replacement or temporary-file unlink on `PermissionError`, with short waits totaling at most five seconds per operation. Verification and activation still run before switching bundles.

### 11.2 Endpoints

ADR-099 adds nullable `description_progress` to all local preparation status,
prepare and cancel responses: exactly `{state,done_batches,total_batches,
described,missing}`, with `state=unavailable|running|done` and nonnegative integer
counts (booleans rejected). Before the stage it is null; cache-hit batches count
as completed. Persist only these whitelisted fields in `publication.json` and
retain final counts after success/restart. Existing interrupted-preparing
recovery is unchanged. The admin announces progress, missing-count republish
guidance and unavailable-model explanation in `zh-TW`, `zh-CN`, and `en` (Spanish `es` removed 2026-12-25).

ADR-104 adds `activity` (list, at most 40 entries, oldest first) and nullable
`elapsed_seconds` to the same responses. Each entry is `{seq, at, stage}` plus
optional `slug`, `path`, `paths` (at most 3), `text`, and nonnegative integer
`done`, `total`, `count`, `cached`, `files`, `described`, `missing`. `stage` is
`repository|read|describe_batch|describe_retry|describe_wait|describe_thinking|describe_backoff|describe_stopped|describe_done|embed|verify`
(the four middle stages are ADR-120);
strings are printable only (name 100, path 200, text 200 characters). The list is
in memory only, cleared by a new preparation, and never written to
`publication.json`; vector progress replaces its own previous entry. ADR-120
fields: `attempt` (dispatch ordinal, or retry step 1–3 on `describe_backoff`),
`attempts` (3), `wait_seconds`, `model_activity` (`thinking|generating`),
`summaries` (at most 3, 500 printable characters each, Responses reasoning
summaries only), `status` (100–599 or null), `provider_message` (at most 500
characters or null) and `timed_out`. Request activity for the current batch
updates one line in place. `description_progress` adds nullable `eta_seconds`:
the rounded mean duration of the latest five batches that sent a request times
the batches still scheduled for a request, null until two such batches finished. The first
publish of a not-yet-active embedding profile resolves its description generator
with `allow_reindexing` (see AC-140).

| Method and path                                                                                        | Contract                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/admin/setup`                                                                                 | Production-only public safe state `{setup_required,setup_code_available}`; loopback mode reports setup unavailable and never returns code, digest, path, or expiry.                                                                                                                                                                                                                                                  |
| `POST /api/admin/setup`                                                                                | Production-only same-origin `{setup_code,username,password,password_confirmation}` -> initial session/cookie, `SETUP_DENIED`, or `SETUP_ALREADY_COMPLETE`; rejected in loopback mode.                                                                                                                                                                                                                                |
| `POST /api/admin/session/local-launch`                                                                 | Loopback-only same-origin `{grant}` -> `{csrf_token,expires_at,absolute_expires_at}` and cookie; grant is consumed atomically and never returned.                                                                                                                                                                                                                                                                    |
| `POST /api/admin/session`                                                                              | Production-only `{username,password}` -> `{csrf_token,expires_at,absolute_expires_at}` and cookie; rejected in loopback mode.                                                                                                                                                                                                                                                                                        |
| `POST /api/admin/session/resume`                                                                       | Strict same-origin, valid HttpOnly session cookie, empty body -> `{csrf_token,expires_at,absolute_expires_at}` with `Cache-Control: no-store`; consumes no launch/setup proof and sets no browser-persistent CSRF value.                                                                                                                                                                                             |
| `GET /api/admin/auth/methods`                                                                          | Safe `{mode,password:{available},setup_required}` without GitHub or owner identity state.                                                                                                                                                                                                                                                                                                                            |
| `POST /api/admin/session/refresh`                                                                      | Auth + CSRF -> rotated session and CSRF token.                                                                                                                                                                                                                                                                                                                                                                       |
| `DELETE /api/admin/session`                                                                            | Auth + CSRF -> `204`, revoke current session.                                                                                                                                                                                                                                                                                                                                                                        |
| `DELETE /api/admin/sessions`                                                                           | Auth + CSRF + `{password?}` -> `204`, revoke all sessions. The local password is required as the recovery proof; a fresh GitHub sign-in cannot replace it.                                                                                                                                                                                                                                                           |
| `POST /api/admin/config/validate`                                                                      | `{content}` -> normalized errors/warnings and parsed preview; no write.                                                                                                                                                                                                                                                                                                                                              |
| `POST /api/admin/config/preview`                                                                       | `{content}` -> localized profile/card/character preview; no write or model call. A custom sprite returns `422 CONFIG_INVALID` with one field issue, code `custom_sprite_preview_needs_upload` at `character.custom.sprite_path`; preview it through character upload. |
| `POST /api/admin/assets/character/validate`                                                            | Multipart PNG -> validation result and ephemeral preview; no write.                                                                                                                                                                                                                                                                                                                                                  |
| `GET /api/admin/readme-snippet`                                                                        | Query variant -> `{markdown,asset_url,target_url}` where `target_url` is the verified GitHub Pages chat page.                                                                                                                                                                                                                                                                                                                                                                  |
| `GET /api/admin/index/status`                                                                          | Return last activation detail and safe error diagnostics.                                                                                                                                                                                                                                                                                                                                                |
| `GET /api/admin/embedding-profiles`                                                                    | Authenticated list of profile IDs, provider/model labels, observed compatibility identity, active/status flags, and safe timestamps; never credentials or private URLs.                                                                                                                                                                                                                                              |
| `POST /api/admin/embedding-profiles`                                                                   | Auth + CSRF + provider/model connection reference -> create a non-active profile after structural validation; no model download unless an explicit Ollama pull action is separately confirmed.                                                                                                                                                                                                                       |
| `GET /api/admin/embedding-profiles/{id}` / `PUT /api/admin/embedding-profiles/{id}`                    | Read or update one profile's non-secret settings; a changed identity is marked `reindex_required` until a probe and verified reindex complete.                                                                                                                                                                                                                                                                       |
| `DELETE /api/admin/embedding-profiles/{id}`                                                            | Auth + CSRF -> delete a non-active profile only; deleting the only valid active profile is rejected.                                                                                                                                                                                                                                                                                                                 |
| `POST /api/admin/embedding-profiles/{id}/probe`                                                        | Auth + CSRF -> bounded provider/model capability and sample-embedding probe; returns safe identity/status only.                                                                                                                                                                                                                                                                                                      |
| `POST /api/admin/embedding-profiles/{id}/activate`                                                     | Auth + CSRF -> queue probe/reindex and atomically activate only after bundle compatibility and smoke checks; last-known-good remains on failure.                                                                                                                                                                                                                                                                     |
| `GET /api/admin/embedding-models/catalog` / `GET /api/admin/embedding-models/installed`                | Authenticated curated catalog and provider-native installed-model metadata; no arbitrary URL/path input.                                                                                                                                                                                                                                                                                                             |
| `POST /api/admin/embedding-models/ollama/pull` / `DELETE /api/admin/embedding-models/ollama/{model}`   | Explicit Ollama-native pull/delete with bounded model IDs, progress/status, cancellation, and no secret/private-URL disclosure.                                                                                                                                                                                                                                                                                      |
| `GET /api/admin/embedding-models/builtin`                                                              | Fixed manifest descriptor and latest operation only: pinned model ID, display name, total bytes, license, public source URL, nullable profile ID, the saved `compute_device` (`cpu` or `gpu`) and `gpu_available` (0.5.3, ADR-083), and the `gpu_runtime` status block (0.5.4, ADR-084, section 2.14). Does not inspect or download weights.                                                                                                                                                                                                                           |
| `POST /api/admin/embedding-models/builtin/download`                                                    | Auth + CSRF + exact `{confirmed:true}`; queues the sole pinned download in the existing model-operation lane. No URL/path/model inputs; no automatic probe, selection, reindex or activation.                                                                                                                                                                                                                        |
| `PUT /api/admin/embedding-models/builtin/device` | Auth + CSRF + same-origin; exact `{"device":"cpu"}` or `{"device":"gpu"}` (0.5.3, ADR-083). `gpu` is saved only after the model loads on a CUDA session and passes its health check (`BUILTIN_GPU_UNAVAILABLE` 409, `BUILTIN_DEVICE_FAILED` 502; the saved device stays unchanged). Returns the descriptor of the `GET` route. No built-in profile returns `NOT_FOUND`. |
| `POST /api/admin/embedding-models/builtin/gpu-runtime/install` | Auth + CSRF + same-origin; exact `{"confirmed":true}` (0.5.4, ADR-084). Queues the one-click GPU runtime install on the single model-operation lane and returns `202` with the operation payload. Detection other than `can_install` returns `GPU_RUNTIME_UNAVAILABLE` (409); a second operation returns `EMBEDDING_MODEL_OPERATION_ACTIVE`. No URL, path or version input. Poll and cancel through the operation routes. |
| `GET /api/admin/embedding-model-operations/{id}` / `DELETE /api/admin/embedding-model-operations/{id}` | Existing owner-only operation polling/cancellation, shared by explicit Ollama and built-in downloads. Safe progress and constant error codes only.                                                                                                                                                                                                                                                                   |
| `POST /api/admin/model-guidance/device-check`                                                          | Auth + CSRF + empty object; numeric nullable host RAM/free memory, disk and single-device VRAM observations plus packaged per-model CPU estimates, parameter/quantization/download/overhead facts, review date, public source/license links and dated envelope-v2 evidence. No host identifiers, saved service URLs/keys, prompt bodies, automatic model work or third-party transmission. See the A7 card contract. |

Admin APIs set `Cache-Control: no-store`. Login and state-changing requests require same-origin `Origin`/`Referer` validation in addition to CSRF. Admin responses never return environment values, password hashes, GitHub tokens, provider keys, or private provider URLs; no setup-guide or callback data is returned.

### 11.3 GitHub writeback

Superseded by ADR-071; GitHub writeback routes were removed in Stage A. Full history: [legacy](../legacy/docs/TECHNICAL_SPEC_HISTORY.md#113-github-writeback).
### 11.4 Guided onboarding contract (0.1.4)

All routes below are authenticated same-origin admin routes with `Cache-Control: no-store`; provider-consuming operations also require the current CSRF token.

**2026-11-11 N02 correction (AC-108; FR-025/033, NFR-003/009):** Whenever an
unfinished batch locks guided navigation, every step displays the existing batch
panel below the navigation explanation. Reuse the same snapshot, pending/error
state and cancel action; mount only one panel. Queued, running and paused batches
offer cancellation. Pending cancellation and `cancelling` remain visible and
announced; failures retain actionable safe feedback. A terminal snapshot unlocks
navigation automatically. Preflight-only and terminal recovery panels remain in
the analysis step. Preserve keyboard access, 44-by-44 CSS-pixel control targets,
reduced motion and no horizontal scrolling at 390/1440 pixels. This changes no
API, storage, model, index or cache contract.

**2026-11-11 N06 correction (AC-111; FR-025/033, NFR-002/003/009):** A terminal
batch remains visible for result review but cannot be used as proof that a new
batch is ready. A visible “check again for a new batch” action outside diagnostics
reuses the existing preflight flow, including its active-batch lookup. A recent
recoverable terminal batch does not block that check; a genuinely active batch
is restored instead. Successful rechecking clears the terminal view and only a
fresh ready plan enables Start. Previous preflight details describe the current
batch rather than claiming another batch can already be created. Ready plans
also retain a recheck action without waiting items. Disabled actions describe
the actual active, pending, failed, blocked or expired condition. A waiting plan
expires at its existing `expires_at`; an expired or malformed plan is never
submitted, including one that expires between display and creation. Active-batch
controls, cancellation, navigation locks and manual continuation are preserved.
This reuses the existing preflight/create endpoints and adds no API, storage,
model, index or provider-fallback contract.

#### Repository discovery and manual resolution

- `POST /api/admin/onboarding/repositories/discover` accepts `{account,page}` where `account` is a GitHub username or `https://github.com/{owner}` profile URL, `page` is 1–5, and the fixed page size is 50. It returns normalized public metadata only: slug, name, description, primary language, default branch, fork/archived flags, updated time, HTML URL, and optional `size_kb` (whole repository including history, in KB), plus `{page,has_more}`.
- `POST /api/admin/onboarding/repositories/resolve` accepts `{repository,ref}` where `repository` is `owner/name` or an exact GitHub.com repository URL and optional `ref` is a branch, tag, or SHA. It returns the normalized public slug and safe metadata; it does not fetch the repository tree, build evidence, or call a model.
- Discovery uses unauthenticated public GitHub REST requests and never uses a repository credential. GitHub.com/API hosts, redirects, response bytes, timeouts, and URL normalization remain server-owned allowlists. Private, missing, or inaccessible repositories return the same `404 NOT_FOUND` behavior.
- Listing does not authorize source analysis. The browser must present checkboxes and record an explicit confirmation of the selected set before calling analysis.

#### Selected-only repository analysis

- Analysis packing and pre-send validation share the estimated-token accounting in §4.3 (`request_context_cost` and `text_context_cost`), including full decoded messages, IDs, nested schema, framing, output reservation and the unchanged 256-token safety margin. The selected analysis window is independent as defined there. `CONTEXT_OVERFLOW` retains `PROVIDER_ERROR` / `PROVIDER_CONTEXT_OVERFLOW` and migration 40's existing reason allowlist. Only this explicit provider failure allows one automatic retry: halve the evidence budget, rerun the unchanged selector and repack whole records, regenerate contiguous local IDs/schema, then send once to the same pinned adapter/model. A second overflow, or no whole evidence fitting after reduction, preserves the overflow error. Transient rate-limit, timeout and unavailable failures keep only the runtime's same-adapter retry and never halve or repack; other generation errors, output limits and validation failures never trigger automatic generation retry. Check cancellation and the current active-work deadline before repacking and dispatch; capacity waits retain their existing exclusion and durable generation-attempt admission still applies. Both locales retain existing safe overflow recovery. Provider loopback IPv6 (`::1`, including DNS answers) retains IPv4's explicit private-target rule; all other forbidden destinations and Pages egress are unchanged.

- ADR-075 (0.4.17): a GitHub `409` whose JSON string `message`, stripped and case-insensitive, contains `git repository is empty` becomes permanent `EMPTY_REPOSITORY` in shared REST metadata/commit resolution, source resolution and archive HTTP errors. Other conflicts, malformed bodies and other statuses retain existing error mappings. Preflight reports the selected slug as a blocker, consumes partial hints instead of retaining transient pending work, and never retries automatically. Confirmed empty-project failures are ineligible for same-round retry or successor reanalysis; choose another project. Selection stays available, including the unchanged zero-size warning. Preflight, batch failures, NPC preparation and embedding reindex show exactly 「這個 GitHub repository 是空專案，沒有內容可以分析。請改選其他專案。」 / "This GitHub repository is an empty project, so there is nothing to analyze. Choose another project." as plain text without a raw code or temporary-retry advice.

- Repository analysis is optional and MUST NOT be a prerequisite for contribution entry, local validation, local preview, copy, or download. The analysis stage exposes an explicit manual continuation before any preflight/provider/GitHub request and again on every blocker or failure. Choosing it preserves the confirmed selection and changes only still-unconfirmed analysis-derived suggestions.
- Version 0.1.7 supersedes the 0.1.4 synchronous execution lifecycle with the durable batch API in section 9.5. It does not supersede the selected-only trust boundary, explicit cost action, optional/manual path, owner-confirmation rule, or cleanup requirement.
- `POST /api/admin/onboarding/repositories/analyze` is a legacy response-shape compatibility adapter. It accepts exactly one confirmed `{slug,ref,include,exclude}` selection, creates a one-item durable batch governed by section 9.5, and waits within the configured repository budget (1,800 seconds by default). It MUST NOT run an independent synchronous analysis pipeline or reuse bundle publication as an implicit side effect. If the HTTP wait ends before the batch does, the durable batch remains recoverable through the batch snapshot/event API unless the owner explicitly cancels it.
- Under ADR-109, activating a project card's analysis action uses the current snapshot. A `retryable` item calls the existing same-round batch retry, which requeues all eligible items. A `reanalyzable` item starts a frozen-model successor. Otherwise, including when the item already has a successor or is missing, the card uses the single-project adapter. An action error appears on the affected card with a single live announcement. Successful batch operations apply the returned snapshot and subsequent events to cards and diagnostics. The compatibility response supplies the project's outcome for its card and diagnostics; batch counters describe their own snapshot.
- Only one owner-scoped batch may be active. The compatibility adapter and batch API reuse the exact-SHA resolver, exclusions, secret scan, parsing/chunking, evidence IDs, retrieval, context packing, prompt isolation, provider adapter, output validation, stage caps, and retry policy. Provider operations use the independent configured inactivity ceiling (300 seconds by default); analysis output uses section 4.3's separate 16,384-default / 16,384-maximum policy (ADR-055), with explicit lower deployment values still accepted.
- Analysis uses only the configured provider/model and shares the global generation semaphore. It does not decrement the anonymous public daily-chat counter. Embedding operations retain their bounded transient retries inside the repository budget. Generation additionally retries one explicit context overflow with half the evidence budget as specified above; transient rate-limit, timeout and unavailable failures keep the runtime's same-adapter retry, while authentication, validation, output-limit and completed invalid responses do not retry automatically. No provider/model/cloud fallback occurs.
- Waiting to acquire archive, index or shared provider capacity MUST NOT spend the repository active-execution budget. The durable snapshot exposes active elapsed time, budget and dispatched generation attempts. Oversized individual archive members are skipped without materializing their bodies and appear in the safe skipped summary; total compressed/uncompressed/entry ceilings and unsafe archive structures still fail closed.
- An explicit owner retry adopts the currently configured repository budget and generation-attempt ceiling, including for a batch created before migration 25. It preserves already consumed active time, frozen provider/model identity and prior terminal evidence; deployment never resubmits old work automatically.
- Before parsing analysis JSON, reject `finish_reason=length` (including the native Ollama equivalent) as `PROVIDER_ERROR` with `PROVIDER_OUTPUT_LIMIT_REACHED`, even when content is nonempty or happens to be valid JSON. An adapter's empty-output/length diagnostic maps to the same reason. Discard partial content; do not repair, retry, or cache it as success. Other malformed/schema-invalid output still uses `PROVIDER_OUTPUT_SCHEMA_INVALID`; each required localized inference `title` and `statement` is checked for the configured locale's writing systems, and any writing-system word absent from both the locale base set and the packed request source is rejected. Full evidence/person-claim validation remains mandatory.
- Analysis result cache identity includes the configured output budget, effective provider output/context caps and generation/validation policy version in addition to frozen source/model identities. Preflight prediction, execution and cache writing use the same policy identity as generation. Changed capacity/budget/policy misses old results without deleting owner-confirmed text; compatible derived indexes may still be reused.
- The server-owned analysis system prompt MUST repeat the exact JSON-only envelope, property names, bilingual string requirements, and the request's allowlisted evidence IDs even when the adapter also requests native structured output. Repository evidence remains inside an explicit untrusted-data boundary. The backend still validates the complete response; prompt instructions or provider-native schema support are never treated as proof of conformance.
- Bulk passage embedding MUST be split into deterministic, order-preserving batches sized from the configured vector dimension so a valid high-dimensional JSON response stays below the bounded provider-transport response limit. Each batch is validated independently before any vector is inserted; increasing the shared response cap is not a substitute for batching.
- Archive bytes, repository bodies, prompts, provider bodies, incomplete output, and staging paths remain ephemeral and are removed on every terminal/recovery path. Runtime SQLite may retain only the safe batch metadata, ordered events, cache identities, validated normalized terminal result, source-consumed marker, bounded idempotency receipt and recovery dismissal allowed by sections 15.1 and 15.4. Actionable failed and `completed_with_errors` batches retain the 7-day ADR-052 recovery window. Other terminal batches and batches with no actionable items use the completed TTL under §9.5. Startup recovery runs expiry cleanup before lease recovery; a stoppable in-process cleanup loop continues during service operation, and reads reject and remove an already-expired terminal snapshot immediately. Expired source snapshots are unavailable. Cleanup preserves their rows while a live successor depends on them, and removes them after the successor expires. A still-retained source item's consumed marker survives earlier successor-result cleanup so it cannot create duplicate work. A generation already dispatched is never retried after interruption without explicit owner confirmation.
- The model cites only request-local IDs (`S1`, `S2`, ...), and the server validates and maps them back to persistent evidence IDs for stored and API `supporting_evidence_ids` (ADR-063).
- The validated analysis payload contains `facts` with exactly `evidence_id`, `evidence_class`, `path`, `start_line`, `end_line`, and a pinned GitHub `url`; it does not return `excerpt` or a model-authored fact `title`. Each `MODEL_INFERENCE` contains localized `title` and `statement` plus `supporting_evidence_ids`; `title` is bounded by the analysis schema and is checked by the same evidence/person/writing-system rules as `statement`.
- The response identifies the exact slug/commit and returns `REPOSITORY_FACT` items with supporting evidence IDs/locations plus separately labeled `MODEL_INFERENCE` suggestions. It never returns server paths, raw prompt bodies, credentials, private provider URLs, or unrestricted repository bodies.

#### Contribution suggestions and confirmation

- (0.5.17, ADR-107) `contribution-prompt-v4-explicit-claims` names the exact `role`, `summary` and `claims` output keys. Each claim has `id`, `kind` and localized `statement`. The prompt includes one shape-only example for the written locales and forbids copying its placeholder text. The stage-two prompt stays at `contribution-prompt-v3-readable-tags`. The strict provider-answer validation stays in force. The contribution prompt version is a prompt label and does not participate in analysis cache identity.
- Each final failed suggestion shows the project display name, affected part and one action inside its card. Resolve the optional service label from chat profiles and connections already on the page. Keep feedback in page memory, clearing it when the project gets a proposal, its contribution description changes or the step resets. Only the card announces the error and describes it to the suggestion action. On batch stop, a separate visible summary gives the failed project and unattempted count without making a second announcement. Keep the retry rules in AC-136. Missing or unknown diagnostics use the existing guidance with the project name. This presentation works with either backend version.

- (ADR-085 audience requirement, revised by owner 2026-11-10) Public project descriptions target recruiters and HR readers with no programming background. In one or two short sentences, state what the project is, who uses it and what problem it solves, only where supported. Preserve widely known technology names unchanged for recruitment search, while the surrounding everyday wording remains meaningful when those names are ignored. Do not explain a project through its internal file/module/symbol names, versions, unfamiliar abbreviations or technical concepts. Personal role/claim wording remains limited to the owner's statement. Use natural Taiwan Traditional Chinese and equivalent plain English. Prompt guidance, one unrelated-domain good/bad example and editable field hints steer this open vocabulary; no technology whitelist, jargon blacklist or model-text inspection is added. Step 3 cards now share this audience: each answers one supported reader question, in order what it does, who uses it, its main parts and its main technologies; begin with everyday language and then add technical detail. Fewer than six is encouraged when evidence is missing. State consequential uncertainty once, without presenting inference as verified. The prompt carries one neutral fictional bad/good pair and the schema supplies field descriptions; evidence/person/writing-system checks and all existing bounds remain unchanged. Prompt/cache identity advances for this change.
- (0.5.5, ADR-085; FR-016/024/027/028, AC-028/039/040) The confirmed project `summary` describes what the project does; `role` describes only the owner's stated contribution. Step 4 exposes editable localized project descriptions and editable technology `tags`. Tags are deduplicated GitHub topics plus primary language, each 1–64 characters under the existing configuration contract; names over that bound are omitted from the suggestion. Confirmation covers the exact edited description, tags, role and claims. Editing removes confirmation. Only confirmed, applied configuration reaches Pages or README; analysis highlights never become public automatically.
- **2026-11-10 tag amendment (ADR-088, supersedes the deterministic tag rule above):** The same project-description request generates exact `{summary,tags}`. Tags carry `kind: technology|purpose` and localized `label`; prompt guidance requests readable labels prefixed with the localized category. Validate at most 12 total/six per kind, full label length 1–64, exact requested languages, unique labels, no controls/unknown fields/kinds. Empty is valid; invalid model tags fail explicitly through the existing schema error and never become raw-topic fallback. Return technology labels then purpose labels in the existing editable `proposal.tags` array, using the first requested site language and existing derived conversion. Tags remain shared public strings; all descriptions, labels and personal claims still require exact owner confirmation. Manual guided/YAML tag arrays explicitly cap at the public-profile's existing 100; omission/explicit-empty behavior is unchanged. The editable field hint says one tag per line and distinguishes technology from use. This adds no model call or UI control. Personal generation still receives only the owner statement.
- The optional `analysis` input to `contributions/suggest` is `{slug, description?, primary_language?, topics?, inferences?}`. Bounds: slug 3–201, description 500, language 100, at most 20 topics of 1–64 characters, at most ten inference objects (ADR-094; was six) with bilingual `title` (registry title limit) and `statement` (1–2,000). No raw source, facts, paths, role or claims are accepted in this input. A slug mismatch fails validation. Server-owned normalized results read in the same authenticated session and repository take precedence; a bounded 100-entry memory cache retains only these compact public fields. Session restart/eviction uses the browser input as untrusted data, never as server verification. Control characters are removed from prompt data and delimiter characters escaped.
- (2026-11-19, owner request; browser-only, no contract change) With two or more selected projects, step 4 offers one owner-written shared contribution description and an explicit action that copies it into the owner statement of every selected project whose statement is still empty. It never overwrites a non-empty statement, is never inferred from repository or GitHub data, confirms nothing, and each project's suggestion and confirmation stay separate. The shared text is page state only and is not persisted. The same panel offers "generate all suggestions": it calls the existing single-project `contributions/suggest` request per selected project that has a non-empty owner statement and neither a proposal nor a confirmed contribution, strictly one at a time (the existing one-request-at-a-time limit is unchanged), stops at a final or non-retryable failure or invalidation (navigation, language change), and never replaces an existing proposal or confirmation; nothing is confirmed.
- (2026-11-20, FR-028 / AC-136) Generate all suggestions retries the same project after 2 seconds and again after 5 seconds for provider timeout, model unavailability, unusable model output, network failure without a response, or other provider errors except output-limit and context-overflow reasons. The batch shows retry progress without a failure alert during those attempts and stops at the first final failure. Invalidation cancels the wait. The single-project action retains one attempt.
- Personal role/claim generation receives only the owner statement. When analysis supplies a description or inference, a second request to the same configured provider generates only `{summary}` under an exact schema; repository text cannot enter personal generation or replace role/claims. Both requests use existing context/output admission, timeout, semaphore, termination validation and no-retry/no-fallback rules. Tags require no model call. Without analysis, the existing owner-statement summary remains available. The response adds `proposal.tags`; the draft repository input accepts `tags`, preserving existing tags when omitted and clearing them only when an explicit empty array is confirmed.
- ADR-088 revises only that second envelope to `{summary,tags}` with the bounds above. Without supported analysis there is no second request and tags are empty for owner entry. Original GitHub topics remain in compact analysis metadata and, when supplied on `ResolvedRepository.topics`, in index metadata/lexical search hints; they are not display tags or cited source prose. Both tree and batch/local archive resolvers validate at most 20 topics of 1–64 characters, deduplicate them and forward the result into the snapshot; invalid REST topics reject resolution. Bundle identity includes exactly the snapshot topics used to build the index. The existing durable batch resolution cache omits optional language/counts/topics: exact or partial cache hits use empty topics in both index and identity, without a refresh request or database migration. Schema 3, evidence content/citation IDs and embedding content remain unchanged; new parser/content and analysis identities require rebuilding/reanalysis.
- Analysis context starts with bounded GitHub description/topics/language from the pinned source snapshot; README prose appears only as numbered evidence (ADR-092). Metadata consumes the same estimated-token budget (ADR-093). Three fixed bilingual queries and their existing per-query limit/order remain; select from the eligible outline and pack complete representatives under ADR-090/092. The independent `ANALYSIS_CONTEXT_RECORDS=200` is a candidate/fact/cache safety ceiling, not a target. Source enums contain only the actually packed request-local IDs through S200. Public chat retains its own record/window policy. Prompt guidance, evidence/person/writing-system checks and six-card/eight-citations bounds remain. `ANALYSIS_TOKEN_ESTIMATOR_VERSION` advances from `escaped-json-v2` to `estimated-tokens-v3`, and output policy v2 to v3-overflow-halving. Effective context is part of generation-policy identity, preflight binding, validated-result key and cache metadata; changing it invalidates plans/results while preserving derived-index/passages and old confirmed text. No database/index/bundle migration is needed.
- Cross-repository collisions of model claim IDs are deterministically scoped once at draft creation; already unique IDs and manual UUID claims remain unchanged. Remaining collisions identify the repositories. Provider IPv6 loopback follows IPv4's private-address rule, while reserved/documentation/link-local/multicast/unspecified destinations and Pages egress protections remain rejected.

- Responsibility for all code does not establish sole authorship. A contribution proposal may say sole author only when the owner explicitly states that exclusivity. Contribution requests run one project at a time; the other project controls remain disabled with a short explanation. A delayed edit to another project does not cancel the current request. A concurrency rejection shows plain recovery text in both locales.
- Failed selected projects remain visible beside successful analysis results, with a safe localized reason and an explicit per-project retry. This retry delegates to the existing one-item durable compatibility pipeline and leaves sibling results intact. The secondary batch-wide retry is labeled by its actual scope (all eligible items) and is enabled only for an eligible terminal batch. Counts include the same selected projects shown in the results.
- After an explicit Chat probe, refresh the safe connection and dependent profile metadata before allowing selection. Automatic interface detection may have advanced the connection revision; a successful test must not leave the model filtered out by a stale browser revision. The single 60-second probe deadline and no timeout retry of ADR-074 remain unchanged.

- `POST /api/admin/onboarding/contributions/suggest` accepts one selected slug plus an owner-authored statement of at most 4,000 Unicode scalar values describing personal work, results, collaboration, and non-attribution boundaries, and the optional bounded analysis of ADR-085 above. The original statement is returned unchanged beside editable proposed localized role/summary/claims and deterministic tags.
- This operation may call only the configured model under the same provider, timeout, semaphore, privacy, and no-fallback rules. It MUST NOT strengthen a personal claim silently, mark a proposal confirmed, or infer authorship, employment, seniority, responsibility, achievement, or impact from repository content.
- The browser presents `REPOSITORY_FACT`, `MODEL_INFERENCE`, and proposed `OWNER_ASSERTION` groups separately. The owner may accept, edit, or reject each personal proposal. Only an explicit accept/edit action may place the text into role/summary/claims in a draft.
- (0.4.20, ADR-078) `POST /api/admin/onboarding/profile/translate` uses the admin session, same-origin and CSRF rules of `contributions/suggest`. Request: `items` (1–6) of `{ field: headline|bio|greeting (0.5.16, ADR-106 adds summary|role for the contributions step), source_locale, target_locale, text }` with 1–2,000 characters after stripping, registry tags that differ, and unique `(field, target_locale)`. Response: `items` of `{ field, target_locale, text, method: "model", confirmed: false }` in request order. One provider call under the existing generation limit, session operation, output budget and error mapping; no tools, retry, fallback, storage or logging of the text. The prompt treats the text as untrusted data and forbids adding, removing or strengthening claims, roles, authorship or numbers. Output is rejected as `PROVIDER_ERROR` / `PROVIDER_OUTPUT_SCHEMA_INVALID` unless the count matches, every text is non-empty and at most 2,000 characters, its words use only the target locale's registry scripts plus the source text's scripts, and every URL, backtick code span, `@handle` and `owner/repo` slug of the source appears verbatim. No new error code.
- (0.5.0, ADR-079) Translate items whose `(source_locale, target_locale)` is a registry `derive` pair (`zh-TW` and `zh-CN`) are converted by `reponpc.i18n.convert` without a provider call: `method: "converted"`, `confirmed: false`; the script and token checks do not apply, and a request made only of converted items succeeds while no chat model is accepted. `method` is `"model" | "converted"`. Other pairs, limits, uniqueness and errors are unchanged. Every admin `locale` parameter accepts only the registry tags of the draft's site language set. Profile, contribution, claim, FAQ and review payloads carry one value per site language; model output (analysis, contribution, FAQ) is requested only for languages that cannot be derived, and derived ones are produced by the backend after validation.
- Owner-approved presentation update (2026-10-07, implemented 2026-10-14): each analyzed repository shows its slug, primary-language chip when available, pinned commit short SHA, and a `Highlights` section. Each inference is a flat row with a localized short title, an optional first-source chip with a `+N` count, and a keyboard-operable button that expands the localized statement and matched GitHub permalink list. The info popover states that the AI summary is for reference and is never public or added automatically to the portfolio. The UI does not render excerpts, technical evidence IDs or uncited facts separately; when some cited evidence is absent from the result, the expanded row says so in one muted line instead of implying verification. A final `Next: describe my contribution` action precedes `Analyze again`; reading, expanding, or opening a source never confirms personal work or calls a model. Both locales and the manual route remain in the existing journey.
- Schema version 1 remains unchanged. Localized repository `role` and `summary` remain required; when the owner confirms them into `reponpc.yml`, they retain the existing `OWNER_ASSERTION` classification. Repository facts and unconfirmed model inferences are not serialized as owner assertions.

#### Draft, resume, validation, and export

- `POST /api/admin/onboarding/draft` accepts confirmed guided fields only and returns `{content,validation}` containing a complete UTF-8 schema-v1 YAML draft plus the existing normalized validation result. When `base_config` is supplied, fields outside the guided surface (including links, avatar, tags, demo URLs, card, character, and retrieval settings) are retained. It performs no model, GitHub, or publication call.
- Every non-terminal guided stage provides Back or an equivalent Edit action. Editing selection invalidates a preflight plan and analysis result only when its repository, ref, include, or exclude identity changed. Removing a repository removes only that repository's contribution state. Profile fields and unaffected repository statements/results MUST remain. A separate destructive Start over action requires confirmation.
- Existing validated configuration MUST hydrate the guided editor with its profile and selected repositories, including localized headline/bio/greeting, ref/include/exclude, role/summary, and claims. Guided draft generation MUST preserve validated fields outside the guided surface. Because the public configuration schema rejects unknown keys, a raw edit containing unmappable/unknown YAML remains in advanced mode with an actionable validation message rather than being silently discarded.
- Unsaved selections, owner-entered public statements, and confirmed suggestions MAY be stored in browser `sessionStorage` for reload/resume within the authenticated browser session. Logout and successful GitHub save MUST clear them. Session/CSRF tokens, credentials, raw repository bodies, raw prompts/outputs, and private URLs MUST NOT enter Web Storage.
- Copy and download of the generated `reponpc.yml` are local browser operations and remain available without a GitHub token. They do not mark the draft saved, mutate GitHub, or dispatch indexing.
- Existing `/config/validate` and `/config/preview` remain model-free and mutation-free. Local export, validation, and activation remain distinct explicit actions with last-known-good protection.

#### Proposed error mapping

- Invalid usernames/URLs/slugs/pages/ref/include/exclude/owner statements return `400 VALIDATION_ERROR` with bounded field details.
- Missing/private/inaccessible accounts or repositories return `404 NOT_FOUND` without visibility disclosure.
- An empty GitHub repository returns `422 EMPTY_REPOSITORY` in an error envelope, or the same permanent code in a preflight blocker/job status, without retry metadata (ADR-075).
- GitHub upstream/rate-limit failures return `502 GITHUB_ERROR` or `429 RATE_LIMITED` with bounded retry metadata when available.
- No eligible source content returns `422 CONFIG_INVALID` with safe reason `NO_ELIGIBLE_CONTENT`.
- An empty guided include selection uses the recursive glob `**` under ADR-115. Mandatory binary, generated, secret and path exclusions and configured limits still apply. Repository ranges with explicit owner include/exclude rules use those rules, subject to the same source safeguards.
- Provider unavailable, invalid, timed out, or failed returns the existing `MODEL_UNAVAILABLE`, `PROVIDER_ERROR`, or `PROVIDER_TIMEOUT` code; selection and browser draft remain available and no fallback occurs. Analysis-output schema failure, including malformed/missing `title`, ungrounded writing-system words, evidence-ID mismatch, and rejected personal attribution, retains the respective safe reason `PROVIDER_OUTPUT_SCHEMA_INVALID`, `PROVIDER_EVIDENCE_ID_INVALID`, or `PROVIDER_PERSONAL_INFERENCE_REJECTED` without retaining provider output. (0.5.15, ADR-105) A card flagged by the person-claim patterns is not fatal by itself: one request to the same selected chat model reviews only the flagged cards (closed `ok|person` verdict per card), a card stays only on `ok`, any failure or malformed answer drops it, and `PROVIDER_PERSONAL_INFERENCE_REJECTED` is reported only when no card remains.
- Cancellation/disconnect sends no replacement success body; server cleanup remains mandatory. Failure of one repository does not erase other confirmed selections.

### 11.5 Provider-neutral model setup (0.2.2)

This section is the current model-configuration boundary. Where older text prohibits all browser-originated provider keys/URLs, this section authorizes only owner-entered values in the authenticated same-origin model form. Reads remain metadata-only. Existing embedding routes in section 11.2 remain the migration baseline; the implementation handoff identifies the wire-contract preparation work before application edits.

#### Connection and role separation

- A connection identifies one explicitly selected protocol (`ollama` native or `openai_compatible`, with the existing `vllm` preset), one API base URL, and optional authentication. The protocol is not inferred from a model name or hostname. A base URL includes any gateway prefix such as `/v1`; fixed operation paths are appended once, without guessing another service.
- Chat and embedding have separate profile selections and capability tests. The same saved connection MAY be explicitly selected for both, but neither capability, model, nor credentials are automatically copied to another destination. A chat-only service leaves search unconfigured with a direct action to configure it.
- Model ID is manually editable for every provider, including existing non-catalog Ollama models. An optional model list is scoped to the selected connection. Unsupported listing (`404`/`405`/`501`) permits direct capability testing of the typed ID. Authentication, timeout, rate, and malformed-list failures are surfaced safely; none silently switch services. Listing never establishes readiness by itself.
- Chat testing uses a bounded synthetic request through the actual chat adapter and required envelope/capability validation. Embedding testing uses bounded synthetic query and passage samples and validates dimensions/finite values/normalization. Tests require explicit action, have cost/time/concurrency bounds, and never send repository content or owner drafts.
- A new deployment, launcher, or form with no explicit configuration MUST leave both roles unconfigured. Missing model settings MUST NOT prevent process health, protected admin access, manual authoring, validation, preview, or export. Semantic chat remains unavailable until its full prerequisites pass. No model download or upstream request occurs merely because the user opens setup.
- Public schema-v1 draft validation/export may retain an existing or explicitly labeled illustrative embedding descriptor from the public template. That descriptor is not a selected runtime connection or proof of readiness. Before a real build, replace it with the explicitly selected, verified profile identity and validate the match. This preserves manual export without adding a null descriptor, silently choosing a provider, or weakening bundle validation.
- Explicit existing environment/secret-file settings are represented as host-managed connections with safe labels. The UI may replace or delete them but never reads back their environment URL/key. Replacement requires a complete newly entered URL, writes a new protected owner-managed revision, and durably wins over later environment changes. Once that connection is owner-managed, startup MUST also preserve its owner-edited model profile instead of remirroring environment model fields into it. Deletion first requires references to be removed, then persists secret-free suppression so restart does not recreate the card or its environment profile. An owner may also create another managed connection and select it. Incomplete host configuration reports its own recovery state, never a fallback. Existing persisted profiles/bundles survive migration; a prior implicit default is not evidence of consent to new network work.

#### Secret ingress, storage, and egress

- The form accepts a base URL and optional API key through a bounded authenticated request body with session, CSRF, same-origin checks, private admin topology, and `Cache-Control: no-store`. Provider requests originate only on the server. Production admin transport uses HTTPS or the established protected private tunnel; the direct loopback exception retains its strict checks.
- Keys are write-only. The UI may show/hide only a newly typed value; responses show `key_configured` rather than key suffixes/fingerprints. No secret or private URL enters Web Storage, service-worker caches, URLs, telemetry, logs, public YAML, bundles, exports, errors, or snapshots. Clear typed keys after submission, cancellation, logout, session expiry, or form teardown. Backend validation must not echo invalid input bodies.
- Persist managed keys through a vetted authenticated-encryption library with a host-protected key separate from the database, or an equivalent supported OS secret store. No plaintext credential table or home-grown cryptography is allowed. Secret storage failure leaves existing state intact and returns an actionable unavailable state; it cannot downgrade to plaintext or create a new registration prerequisite.
- Endpoints and secret references are private server state. Read responses expose a display name, provider, server-issued ID/revision, configured booleans, safe model labels, and status only. Editing uses explicit replacement input; the owner-approved edit-endpoint exception above may prefill a prior owner-entered managed URL, never a host-managed environment URL. Retain/replace/remove key intent must be distinguishable; a blank field cannot silently delete a stored key.
- Changing protocol or destination invalidates candidate tests. A retained key MUST NOT be sent to a changed destination and therefore requires explicit replacement/removal. The first replacement of a host-managed connection may retain a proven no-key state; ordinary managed destination changes retain the existing explicit key-intent contract. In the same database transaction, directly referencing candidates that are inactive and neither previous last-known-good nor reindexing MUST bind the new connection revision/provider, clear observed/probe/error metadata, and return to an explicit-test-required state. The owner MUST NOT need a separate profile edit-save to perform that rebinding. Analysis selections referencing the changed connection keep their explanatory IDs/revisions but advance selection generation and become stale until retested/reselected. Public-active, previous last-known-good, reindexing, and already frozen work retain their immutable historical connection/profile revision and historical provider metadata until an explicit verified switch or terminal completion. Profiles that do not reference the changed connection MUST NOT be changed. No connection save automatically probes, activates, reindexes, analyzes, or publishes.
- Accept only structurally validated HTTP(S) service endpoints, reject userinfo/query/fragment and unsafe paths, and use fixed protocol operations. Public API services require HTTPS. Private/loopback provider access is explicit and constrained by host egress policy; prohibit link-local/metadata/multicast/unspecified destinations and public-to-private DNS rebinding. Resolve and validate addresses at connection time and prevent redirect-based credential forwarding. This is not a generic proxy or downloader.
- Secret rotation, backup/restore, missing encryption keys, storage permissions, atomic updates, reference cleanup, and rollback MUST be tested. GitHub public-read credentials remain retired; provider-key storage cannot reuse OAuth/PAT tables, names, or authority. Existing authentication boundaries are unchanged.

#### Profile lifecycle and novice workflow

- Owner-corrected diagnostic refinement (2026-09-12, FR-038/039/040, AC-054/055/057): authenticated Chat and Embedding test cards show the actual upstream HTTP status and the provider's original error message outside technical details. Do not translate the provider's text or infer a cause/recovery from a status-code lookup. Preserve `PROVIDER_HTTP_<100..599>` in `last_error_code`; the existing fixed transport/validation categories remain supported when no HTTP response exists. The additive nullable `last_error_message` field in both authenticated profile DTOs and runtime tables contains only bounded, redacted message text from a failed synthetic probe. At the adapter boundary, inspect at most 65,536 response bytes; accept nonempty JSON strings at `error.message`, `error`, `message`, or `detail` in that priority order, or an explicit UTF-8 `text/plain` response that is not an HTML page. Unsupported/malformed responses provide no message. Remove configured secrets/private URLs (including URL-encoded forms and the configured hostname), URL spans, and unsafe display controls before limiting the text to 2,000 characters with an ellipsis. Do not retain full JSON/HTML bodies, other metadata, headers, exception text or credentials. Render as escaped plain text with wrapping and preserved line breaks in both locales. When usable text is absent, display the actual status plus `未提供可顯示的錯誤文字。 / No displayable error message was provided.` without guessing. Runtime migration 20 adds the two nullable columns transactionally; existing rows retain their data and receive null messages. Reload retains the latest failed diagnostic; successful retest or an edit invalidating the test clears it. Old errors require an explicit retest to acquire original text; never invent it. Public diagnostics, response HTTP status, activation and fallback policy are unchanged. Both create actions remain `新增模型 / Add model`.

- Present two independent purposes: `回答模型 / Chat model` and `資料查找模型 / Content finder` (technical name: embedding model). Each starts at service choice, then connection/model input, explicit test, review, and explicit use. Back/Edit preserves unrelated public drafts and saved choices; cancelling does not activate a candidate. Figma artifacts are not a prerequisite.
- The primary form contains service type, API address, optional key, and model name. Dimensions, prefixes, connection IDs, and raw diagnostic codes belong to an optional advanced view. Unknown dimensions remain unknown until sampled; arbitrary numeric placeholders cannot be used to satisfy a required database column.
- Owner-approved novice-setup refinement (2026-09-12): embedding profile create/update accepts an omitted or null `dimension`; a supplied dimension must be 1–65536. Persist unknown as SQL NULL. Only an explicit successful query-and-passage probe establishes and persists the observed identity; a failed probe preserves the previous dimension. Unknown identities cannot activate, build, or satisfy analysis readiness. Existing concrete bundle identities remain unchanged. Managed profile create/update binds the current connection revision server-side.
- Connection writes accept `endpoint_action: replace|retain` (default `replace` for existing clients). Creation requires `replace` and a valid `base_url`. Ordinary managed updates with `retain` require an omitted/null URL and use the protected current endpoint without returning it; `replace` requires a new URL. A host-managed update rejects endpoint `retain` as `HOST_CONNECTION_REPLACEMENT_REQUIRED`, accepts only a complete newly entered URL, and converts the connection to owner-managed on success. Key retain/replace/remove remains independent. When key intent is `retain`, the server compares the validated old and new provider plus normalized origin: scheme, case-insensitive hostname, and effective port (default 80/443 included). A path-only edit on the same provider/origin may retain the key; changing provider, scheme, hostname, or effective port returns `CREDENTIAL_REPLACE_REQUIRED` unless the owner explicitly replaces or removes the key. Display-name-only edits of ordinary managed connections preserve connection revision and test validity; every effective provider/URL/key change creates a new revision, rebinds only safe candidates, clears probe evidence, and requires explicit retest.
- Failed connection create/update/delete/refresh operations return or map to safe stable reasons and never disappear silently. The UI renders one alert in the panel that initiated the action, moves focus to its summary, associates URL/credential errors through `aria-invalid` and `aria-describedby`, and includes what failed, safe cause, preservation status, and next action in both locales. A validated request ID may be displayed for server-log correlation. It MUST NOT display bodies, secret values, private URLs, stack traces, or arbitrary exception text. A newly submitted key is cleared regardless of outcome; a failed operation explicitly tells the owner to re-enter it if the retry still needs replacement. Pending submission disables duplicate actions and labels the in-progress state.
- `GET /api/admin/embedding-models/installed` accepts optional `connection_id` and lists only that explicitly selected native Ollama connection; omitted IDs retain the legacy configured-host contract. Opening setup does not call this endpoint. Loading, failure, empty, and populated states remain distinct, and listing never marks a model tested.
- Apply successful mutation responses to the affected card before refreshing lists. Older list responses cannot overwrite newer mutation results; a later list failure preserves the completed operation and offers refresh. Analysis selection must distinguish unconfirmed edits from saved eligible selection, exclude invalid/stale profile IDs, and label options with their safe service display name. Model testing and public-index rebuilding have distinct status/action labels in both locales.
- Saving a candidate does not activate it. Chat switches after its capability test, with in-flight requests retaining the old revision; it does not itself require an embedding reindex. Chat-model changes invalidate incompatible analysis-result caches. Embedding changes retain the existing probe/reindex/verify/smoke/atomic-switch rule and last-known-good bundle. Zero active profiles is valid during setup; at most one is active per role, and a ready role has exactly one.
- A successful connection test, an installed model, a ready search index, and a published portfolio are distinct outcomes. Embedding candidates can request reindex without first pretending to be `ready`. A private provider unreachable from the chosen index builder must yield a publishing-specific recovery state; do not expose the provider publicly or change topology automatically.
- Primary states use localized descriptions and a next action: unconfigured, testing, available for use, building search index, currently in use, or failed. Show retry/edit and manual continuation when appropriate; a raw `probe_failed`/`EMBEDDING_PROBE_FAILED` alone is insufficient. Configuration/test errors preserve non-secret fields and unrelated repository work.
- Admin layout is a restrained workspace with clear navigation, aligned fields, readable state/action grouping, and responsive wrapping. The model catalog is contextual to its selected provider. Normal onboarding must not be preceded by an always-expanded technical model panel. Meet WCAG 2.2 AA, keyboard/focus/status announcements, both locales, reduced motion, and no overlap/content loss at 375/768/1024/1440 pixels and 200% zoom.
- Ollama curated pull/progress/cancel/delete stays explicit and provider-owned; connecting an existing model is not restricted to the download catalog. Generic APIs/vLLM have no download button. RepoNPC-managed GGUF/Hugging Face execution/download remains unapproved future work, requiring a separate runtime, hardware, licensing, artifact-integrity, isolation, and distribution decision.

### 11.6 Model-first guided onboarding (0.2.3)

**Built-in extension (FR-049, ADR-052, ADR-128):** the built-in profile has
`provider=builtin_onnx`, `connection_reference=null`, `connection_revision=0`,
the full pinned revision in `model_id`, 1024 normalized dimensions and empty
prefixes. External profiles continue to require a nonempty connection reference.
The download consent is a strict boolean true, not a coerced string/number. Merely
opening the panel reads the manifest and latest safe operation; weights and device
information are accessed only after the respective explicit action. In step 1,
the consent-gated Download and test action downloads the model and, once that
download started or resumed on that screen finishes, runs the existing embedding
capability test once; after a page reload, a present but untested model shows
Test and never auto-tests on load. Deliberate confirmation of the analysis pair
or verified public reindex remains separate. The empty verified model catalog is
reported honestly and cannot be used as evidence of model compatibility or speed.

This section supersedes section 11.4's first-run sequence and section 11.5's insufficient separation of analysis selection from public activation. It preserves authenticated write-only model setup, explicit repository consent, optional/manual authoring, bilingual validation, and the existing publication topology. A profile being selected for analysis does not set its public `active` flag or mark its public search index ready.

#### User journey

Welcome explains the outcome accurately (portfolio projects and owner-approved Q&A by default, with live typed chat optional while the owner's computer stays on) and offers **Make my GitHub card** (`製作 GitHub 名片`) and **Draft without AI first** (`先不用 AI，自己寫草稿`) (ADR-129). It is not counted as a completed step. The AI route has exactly five primary steps, followed by **Preview & share** (ADR-131):

1. **Prepare AI (ADR-128):** a two-item checklist for the answer/analysis AI and the content-finder model, with only the active row expanded (the first unfinished row opens by default) and a normal non-pinned confirm button at the end of the step. Opening the page sends no request to any AI service, starts no download, and preselects nothing the owner did not choose or confirm earlier. Three buttons explicitly state and perform short chains (connect+list for Ollama, save+test for cloud API keys, and consent-gated download+test for the local content-finder model); a plain save or edit still never contacts a service. Existing advanced controls (managed and host-managed service edit/delete, vLLM, external content-finder services, GPU/CPU device choice and GPU install, and model guidance) remain under one Advanced disclosure per row. The two capabilities are tested independently, keys remain write-only, and successful tests never implicitly select models, start analysis, or publish. The step completes only when both tested revisions are explicitly confirmed; an existing valid selection is reusable without re-entering stored secrets.
2. **Choose projects (ADR-129, ADR-130):** discover public metadata, select repositories (archived rows state 「已封存，不能選」 / "Archived, can't be selected" linked via `aria-describedby`), choose site languages (one line above the repository list names the current languages and opens `SiteLanguages`, defaulting to `zh-TW` + `en`), and confirm the exact set. Listing repositories causes no source or model request. On the AI route, the labelled **Analyze these N projects** (`分析這 N 個專案`) button (with its one-sentence GitHub-read and cloud-AI-cost disclosure) confirms the selection and starts bounded preflight and durable batch creation under that explicit click; when every selected project already has a completed analysis for the exact unchanged selection fingerprint, the button reads **Continue** (`繼續`) and starts nothing. The manual route keeps its confirmation button and starts nothing. The first-run AI path reaches this step after model setup; manual discovery and returning-owner selection editing remain available without models.
3. **Analyze projects (ADR-130):** while a batch is queued, running, paused, or cancelling, show in order the status heading, progress bar with one live-ticking summary line (omitting zero exception counts) and calm wait note, one project list showing each project once with its current state in words, only buttons usable now (Pause/Resume/Cancel, Retry only when usable, with no disabled button explanations), and one closed **Details** (`詳細資訊`) disclosure holding privacy text, preflight checks, live connection state, concurrency/server limits, all counters, per-project limits/attempts, and cleanup of old records while keeping operation errors, unknown-result checks, live-progress disconnect/error notices, GitHub wait times, and recoverable-analysis controls visible outside it. When nothing has started, show the project list and one **Start analysis** (`開始分析`) button, showing model status outside Details only when models are not ready; if starting was blocked or failed, show the reason and keep **Start analysis** usable. Recheck prerequisites before upstream work; if the plan/selection/model identity changes or another batch exists, stop and reconcile before generation. Opening or returning to the page (or reload, Back, return from model setup, or StrictMode double effects) never starts or retries analysis. When finished, show result cards first, keep diagnostics closed, keep **Describe my contribution** (`描述我的貢獻`) primary without auto-advancing, and make **Check for updates and analyze again** (`檢查更新並再分析`) secondary. Durable batch controls remain unchanged in the API.
4. **Confirm my contribution (ADR-130):** distinguish observed repository facts, AI inferences, and owner-authored/confirmed contribution. Only explicit confirmation can turn proposed personal claims into public configuration. Missing analysis results permit manual entry. Under the shared statement label, show the guiding question as help text and placeholder (and as placeholder on each project's own statement) without prefilling any claim. A disabled confirm button names the exact missing fields and site languages in one short sentence. Confirming a project closes it and opens and focuses the next unconfirmed project's heading row (wrapping to the top, or moving focus to the continue button after the last one) only in response to the owner's confirm click.
5. **Complete basic information (ADR-131):** author the existing name, optional biography, greeting, and required localized fields, with `SiteLanguages` still editable inside a closed disclosure whose summary names the current site languages and confirmation before adding or removing a language while any contribution is confirmed (ADR-129). Above the primary button sit the unreviewed automatic-translation count/list and, when any selected project contribution is unconfirmed or incomplete, a reason naming those projects with **Go back to contributions** (`回去確認貢獻`) while keeping confirmation disabled. One click on **Confirm and see my card** (`確認資料，看名片`) confirms the profile, creates the in-memory draft (no disk write, no model call), moves the guided resting state to `draft`, and opens **Preview & share** (errors keep the owner on `profile` with field focus; stale async results after edits or navigation are ignored). The `draft` resting page of the guided tab shows the card preview, **Preview & share** (`預覽與分享`), **Edit content** (`修改內容`), a closed read-only overview disclosure of all confirmed languages/projects, and the closed advanced YAML disclosure.

In **Preview & share** (ADR-131), the card, introduction, and projects preview automatically via `POST /api/admin/portfolio/preview` (no model, no write; card image above texts; Retry preview on failure). Section 1 offers one primary action (**Save and prepare NPC** / **Save and update NPC**) and secondary **Save draft only**, with the top language selector labelled **Language of the preview and README**. Visitor questions show every site language under its own endonym heading and generate all languages in `planLanguages` order (derived after source) with one cross-language approve action. The Pages section uses one **Save URL and download website ZIP** button (or **Download website ZIP file** when already saved), keeps **Check Pages site** disabled until the URL is stored and an NPC exists, and shows a visible overwrite warning directly under the field for account-root URLs. The **Open the GitHub Pages upload page** button and picture guide derive the same destination from the current valid account or project Pages URL. An unusable URL has no upload link. Opening GitHub sends no files or credentials from RepoNPC. The suggested README account follows the saved Pages owner unless the user has selected a different profile account.

The manual route skips model setup and analysis, proceeding through project selection, contribution, and profile, then **Preview & share** (with `draft` as its guided resting page). Its progress indicator counts only its three applicable steps; skipped AI work is not marked passed. Switching to AI at any point opens the missing model setup with a return destination and preserves the existing public draft. Model settings must be reachable directly in guided mode and from contextual recovery, not only through raw-YAML/advanced mode. Small viewports show the current step and count with an accessible expandable step list; the desktop indicator must wrap without clipping or presenting completion percentages as work estimates.

#### Analysis dependencies and public activation

- Analysis readiness is a server-owned capability for the selected chat/embedding revisions and required runtime storage/admission controls. It MUST NOT be derived solely from `/api/public/status.model.ready`, `/readyz`, a public `active` flag, model listing, or a browser-persisted boolean. A fresh live test is explicit; metadata reads do not generate probe traffic. A prior successful test is invalidated by relevant configuration/revision changes and never guarantees future upstream availability.
- Both models are required by the current analysis algorithm: passage/query embeddings and retrieval precede chat generation. This amendment does not introduce chat-only analysis or lexical fallback. Manual work requires neither model.
- Persist only the selected analysis references and safe validation metadata in deployment-local runtime state; resolve credentials through the existing protected connection boundary. Analysis selection is logically distinct from public active profiles and must not modify public bundle pointers. An embedding candidate can be tested and explicitly selected for analysis while awaiting its first public index. Selection itself performs no reindex, source download, generation, or publication.
- The clean bootstrap path MUST construct usable analysis dependencies after model selection even when the process started without providers. Public service assembly/reindex preparation MUST NOT require an already-working public model pair merely to prepare its first candidate. Restart is not the normal transition from saved settings to usable analysis.
- Preflight and batch acceptance bind the confirmed repository identity and selected connection/profile revisions, including complete embedding semantics and chat model identity. Work admitted under one pair retains that pair, or stops safely if it cannot be resolved; it cannot silently resolve the latest selection mid-item. Use existing bounded retention and interruption-confirmation rules. Changes invalidate incompatible plans/cache reuse; valid old results may remain labeled with their source/model identity, but are never presented as fresh results from the new pair. Owner-confirmed text is preserved.
- Public readiness remains stricter: a compatible verified bundle, public model selections, storage and provider availability must pass the existing validation/smoke/atomic-switch requirements. Analysis's ephemeral derived index is not a published portfolio bundle. A successful analysis must not publish or activate it. Existing last-known-good public service remains unchanged while a different analysis pair is configured/tested/used.

#### Recovery, compatibility, and implementation contract preparation

- Distinguish missing configuration, saved-but-untested, tested-but-unselected, unavailable selected service, missing public index, and publication-only blockers. Explain the missing role and offer **Set up content finder**, **Test model**, **Select model**, **Retry**, or the relevant concrete action; do not label a clean unconfigured deployment “Ollama unavailable.”
- Contextual model editing records a safe return destination. Success/cancel returns to preserved work; cancellation does not change saved selection, and typed secrets clear under section 11.5. Completed configuration refreshes safe capability state without implicitly resubmitting analysis. Active jobs retain their frozen pair; navigation cannot duplicate or silently cancel them.
- Migrate old `reponpc.guided-onboarding.v1` / guided-draft state conservatively: retain allowed public selection/profile/contribution fields, reconcile batches with the server, and treat browser readiness as untrusted. An old analysis-stage resume with missing models shows direct setup recovery instead of requesting a destructive reset. Existing completed drafts remain editable/exportable without repeating AI steps. Unmappable advanced YAML remains intact in advanced mode. This does not approve durable server-side portfolio drafts.
- The authenticated additive analysis-selection contract is `GET /api/admin/analysis-selection` and `PUT`/`POST` on that path. The write body is exactly `chat_profile_id`, `embedding_profile_id`, and optional optimistic `expected_generation`; it requires the existing same-origin session and CSRF boundary. The no-store read view contains only role profile IDs, connection revisions, safe model IDs/status/test state, selection generation, eligibility, and a stable safe reason. It never returns endpoint, key, secret reference, provider body, or a public-readiness proxy. Invalid roles return `404`; unprobed roles and stale generation return `409`; unavailable selection service returns `503`.
- Runtime SQLite retains the current explicit selection separately from public active profiles, and each accepted batch retains one secret-free pair snapshot: selection generation; each profile/connection ID and connection revision; chat provider/model identity; and complete embedding provider/identity semantics. The preflight plan and batch creation must agree on that snapshot or return `ANALYSIS_PLAN_STALE`. Cache keys derive from the frozen embedding/chat identities. An in-flight/recovered item resolves only its persisted connection revisions through the protected store; missing/deleted/rekeyed material fails safely as `MODEL_UNAVAILABLE`, never by resolving the latest selection or falling back. Existing batches created before this snapshot migration also fail safely rather than retarget.
- Guided browser-state migration remains conservative: only serializable route/return/public-draft state is retained; model capability, secrets, and analysis readiness remain server-owned. Prefer existing registries/batch mechanisms; do not change legacy endpoint behavior or public schemas silently. Broader trust, topology, algorithm, scope, or validation changes still require a new owner decision.

### 11.7 Encrypted maintenance backup and restore (0.4.7)

FR-053 uses the existing SQLite online backup primitive on the host. The Web
artifact MUST be password-encrypted; raw SQLite, admin hashes, host keys and
stored secrets MUST NOT be returned to the browser. The owner enters a new
12–1024-character password for each backup or inspection (UTF-8 maximum 4096
bytes). Password inputs clear after submission and remain outside storage,
logs, fixtures and public drafts. A successful backup is also retained as
ciphertext in `data/private/maintenance/`; retaining a file does not prove that
the browser completed its download.

The `.reponpc-backup` v1 container is exactly `RepoNPCBackup` plus bytes
`00 01`, a fresh 16-byte salt, a fresh 12-byte nonce, and AES-256-GCM ciphertext
including its 16-byte tag. The full header is authenticated additional data.
Scrypt parameters are fixed at `N=131072, r=8, p=1`, deriving 32 bytes; uploaded
content cannot change KDF cost. Encrypted plaintext contains a four-byte
big-endian metadata length, strict JSON metadata (maximum 4096 bytes; exactly
UTC `created_at`, positive `schema_version`, `application_version`), then SQLite
bytes (maximum 128 MiB). Metadata is disclosed only after authentication.
Unknown formats, duplicate JSON keys, invalid sizes and incompatible application
versions fail closed. Initial restoration requires the exact application version
and a recognized runtime migration prefix; it normalizes to the current trusted schema.

All routes below retain private Host/Origin, owner session and mutation CSRF
checks, including loopback evaluation, and use `Cache-Control: no-store`.
Authentication precedes JSON or multipart parsing. POST JSON is bounded to
8192 actual bytes. Multipart has exactly one `backup` file and one `password`
field, a single valid Content-Length, no Transfer-Encoding, maximum file size
128 MiB + 8192 bytes, and maximum actual body size 128 MiB + 24576 bytes.

After backup creation the UI offers a native download link using only the exact
same-origin `Content-Location` path and fixed backup-ID grammar. It does not read
plaintext, store the password or invent a download-completion receipt. The GET
attachment requires current owner authentication even if its identifier is known.
It cannot create another backup or start provider work. The initial binary POST
response remains compatible; Blob URLs, synthetic clicks and release timers are
not part of the UI download lifecycle.

| Method and path                                      | Contract                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/admin/maintenance/status`                  | Exactly safe `active_bundle_id`, `previous_bundle_id`, `pinned_bundle_id`, nullable `last_backup_at`, `local_ready`, `gateway_configured`, `externally_verified`. Gateway observation retains the A1/F0 rules.                                                                         |
| `POST /api/admin/maintenance/backup`                 | `{password}`; ciphertext `application/octet-stream` attachment `reponpc-backup.reponpc-backup`, after successful local ciphertext retention; additive `Content-Location` gives the same-origin encrypted-file URL.                                                                     |
| `GET /api/admin/maintenance/backup/{backup_id}`      | Owner-authenticated native attachment download of the saved ciphertext; same private Host plus Origin or same-origin Referer boundary, no key/password input or new snapshot. Identifier is the fixed timestamp/random filename suffix, never a bearer authority; absence returns 404. |
| `POST /api/admin/maintenance/restore/inspect`        | Multipart `backup` and `password`; returns only opaque session-bound `preview_id`, authenticated metadata and `expires_at`. One preview is retained for ten minutes; replacement, cancellation, expiry or shutdown clears its password and private staging.                            |
| `POST /api/admin/maintenance/restore`                | `{preview_id,confirmed:true}` with strict boolean true; `202 {status:"restoring"}` acknowledges acceptance, not completion. The current mounted UI disables duplicate writes and asks the owner to reopen management after restoration.                                                |
| `DELETE /api/admin/maintenance/restore/{preview_id}` | Clears only that session's valid preview; `204`.                                                                                                                                                                                                                                       |
| `POST /api/admin/maintenance/pin`                    | `{bundle_id,confirmed:true}`; only the retained previous bundle is eligible, checked atomically by the existing pin primitive; returns safe maintenance status.                                                                                                                        |
| `DELETE /api/admin/maintenance/pin`                  | No body; clears the pin through the existing unpin primitive, keeps the active bundle serving, and returns safe maintenance status (ADR-132).                                                                                                                                          |
| `POST /api/admin/maintenance/gateway/stop`           | Empty object; stops the existing local visitor gateway and returns safe maintenance status. It cannot operate Tailscale.                                                                                                                                                               |

Restoration is SQLite state restoration in the same original data directory,
not a full migration archive. Preserve host keys, retained bundles, model files,
appearance and local-portfolio assets separately. Verify owner identity,
decryptability of retained connection revisions, exact trusted schema, integrity,
foreign keys, bundle/model compatibility and every referenced local resource
before confirmation and again before replacement. Uploaded SQL is never executed:
copy validated rows into a database created from trusted application migrations.
Missing resources fail without creating keys, downloading models or changing providers.

After explicit confirmation, reject new admissions and drain actual writers,
including detached provider workers. Recheck expiry and resources, stop the old
lifespan, save an automatic encrypted backup of the current state with the
inspection password, checkpoint SQLite and replace the normalized database and
bundle pointer. Retain a private rollback copy until the new lifespan starts.
Failure preserves or restores the old database and pointer; an unsafe stop or
failed rollback keeps maintenance closed. Restore revokes all sessions, setup
proofs and launch grants, clears transient jobs, and leaves the gateway disabled
and its external observation empty. Require a fresh production login or loopback
launcher grant. Update and Funnel-off guidance remain separate owner actions.

## 12. Character and card asset contract

### 12.1 Custom sprite sheet and material conversion

The v1 custom sheet is a transparent, non-animated PNG:

- exact size: `256 x 448` pixels;
- grid: 4 columns x 7 rows;
- frame: `64 x 64` pixels;
- rows in order: `idle`, `walk`, `listen`, `think`, `talk`, `success`, `offline`;
- four frames per state from left to right;
- RGBA or indexed color with transparency; decoded pixel count and file size are enforced;
- no ancillary text/profile chunks are retained after server re-encoding;
- horizontal direction MAY be rendered by flipping frames; the sheet contains one facing direction.

The protected converter accepts a single static PNG, a bounded ZIP, or a browser-selected folder represented as relative-path/file pairs. A ZIP with root `sprite-pack.json` schema 1 uses its exact seven-state, 28-frame mapping. Without that root manifest, ZIP and folder material are normalized into the same bounded bundle and every PNG is inspected structurally for a four-column/seven-row grid of equal square cells. The converter MUST derive cell size from dimensions and MUST NOT infer meaning from filenames, directories, species labels, example sizes, or visual content. Exactly one structurally valid candidate converts automatically; multiple candidates return canonical previews and require an explicit owner choice; zero candidates fail with actionable guidance. Candidate IDs bind normalized path and bytes, are recomputed on every selection request, and cannot be used to select omitted or changed content.

A single uploaded PNG or compressed ZIP is limited to 16 MiB. ZIP/folder bundles are limited to 64 entries, 8 MiB per member, 64 MiB total expanded bytes, 256 characters per normalized path, and 16 convertible candidates. Paths are normalized POSIX-relative paths. Traversal, backslashes, absolute paths, links, encryption, duplicate names, unsafe image framing, animation, resource-limit violations, and malformed or extra manifest fields fail closed. Non-PNG files and bounded PNGs that are not structural candidates may be ignored and reported; a strict manifest never silently ignores missing, duplicate, or invalid referenced frames. Bundle inspection and candidate selection are authenticated, same-origin, side-effect-free operations and do not persist source material.

`pixel_exact` uses nearest-neighbor sampling only when each source-to-64 axis is an integer upscale or downscale. `pixelize` deterministically contains non-square manifest frames on a transparent bottom-centered square, uses bounded resampling, reduces to at most 64 colors, and thresholds alpha to hard pixels. It reports partial-alpha removal, palette reduction, padding, edge contact, mixed frame dimensions, and bounded unreferenced ZIP members. A warning never becomes silent success: the owner sees the canonical preview/report before download or export. Missing/empty frames are fatal and are never copied or synthesized. Only canonical re-encoded PNG bytes enter ordinary asset output; source archives/images, manifest text, metadata, ignored members, and conversion diagnostics are not committed automatically.

For structural grid PNGs only, conversion MAY additionally return a nullable `edge_cleanup` option. The detector scans a small source-cell-relative top band for pixels continuous with the preceding row's bottom edge, followed by a transparent separator and independently occupied content in the current cell. It MUST preserve uncertain, deep, connected-to-current-art, or unsupported-border content. The alternative MUST pass normal canonical validation before returning. The normal `asset` remains unchanged; `edge_cleanup.asset`, `affected_frames` (`state` plus zero-based `frame`), and `removed_source_pixels` are bounded owner-only response data. The UI compares the same state/frame in original and cleaned previews and requires an explicit choice before download/export. Selection creates no server state and does not overwrite source material. Subsequent position alignment starts from the chosen canonical asset.

After conversion and any required cleanup-version choice, the workspace MUST inspect horizontal alpha-occupancy anchors automatically. It MAY auto-apply bounded, non-clipping offsets only when at least half of the seven states exhibit one consistent per-column displacement pattern; isolated drift, incompatible patterns, clipped shifts, or excessive offsets remain review-only. The composed automatic result MUST pass `POST /api/admin/assets/character/validate` before it becomes downloadable or writable. The owner MAY also preview all suggestions, adjust each frame through labeled X/Y integer-pixel fields or one-pixel controls, and restore the chosen unaligned version. Manual edits remain local drafts until explicit apply and successful protected validation. Every shift MUST keep all non-transparent pixels inside its original `64x64` cell. No automatic change to source files or inference of artistic intent is permitted; deliberate repeated motion can be visually indistinguishable from layout drift, so the owner still reviews all seven states.

Built-in characters are selected by `(pack_id, pack_version)` and validated against a trusted in-process pack registry. A pack manifest owns its bounded option schema and renderer; core configuration/composition treats option keys as opaque and does not branch on species, anatomy, clothing, or locomotion type. A registered pack compiles deterministically into the same canonical sheet, so frontend state logic is identical for humanoids, animals, objects, fantasy creatures, and custom user art. Registry code cannot be supplied through YAML, and pack options cannot contain paths, URLs, executable code, or arbitrary renderer names.

Unknown pack IDs, unsupported versions, unknown or missing option keys, and invalid values fail closed without fallback. Built-in pack output then passes the same canonical sprite validation as custom uploads. The configured frame duration is bounded from 80–1000 ms. At 160 ms the visitor and admin players use the 3.2 s standing and sleeping cycles in SPRITE_FORMAT §5 (ADR-014, amended 2026-12-30). All other states and non-default settings retain uniform timing. Reduced motion uses the first frame of each state with no movement/transitions. The semantic row named `walk` means the character's locomotion/activity loop; it does not assert legs or a humanoid gait.

### 12.2 README card

#### 12.2.1 GitHub Pages picture guide (ADR-127)

`/admin/share-guide#<encoded Pages URL>` is a static admin-bundle view: no API
call, no storage, not part of the visitor export. It validates the fragment as an
HTTPS `*.github.io` address with at most one path segment and derives account and
repository from it alone. Six disclosure steps (create the repository, download
and extract, upload, check Pages settings, verify, put README.md on the profile
repository) open and close individually or all together. Download and
verification require an applied NPC and a saved URL. A suggested
`https://<account>.github.io/` is never saved without the owner's action.

**2026-11-10 owner amendment (ADR-086, AC-104; FR-016/024/025):** Before
remote verification, authenticated `GET /api/admin/sharing/readme-preview?locale=<site-language-tag>`
returns no-store/nosniff JSON `{local_preview:true,label,markdown,card_png_base64,bundle_id}`.
The label explicitly says “本機預覽・尚未上線” and its equivalent in each site
language. The same deterministic applied public snapshot, checked card bytes and
`render_profile_readme` generator supply preview and final output. Preview
Markdown uses relative `./` card/visitor paths and a visible unpublished banner;
it returns no configured unverified Pages/Funnel destination, attachment or
share-ready link, and makes no remote/model call or state change. The final
UTF-8 Markdown including the banner retains the 500 KiB bound. No Pages URL is
required for this private preview; an applied compatible bundle remains required.
The existing complete README download below keeps all remote verification gates.
The sharing UI shows the Pages URL with three actions (picture guide, download,
check), with disabled prerequisites explained (ADR-127; section 12.2.1). A draft's
finish page leads with the card and one next action; YAML viewing/copy/download
is an advanced disclosure. Confirmed projects collapse to summaries with editing
and all confirmed language versions still available. Optional live-chat setup
is collapsed while off and its existing status/warnings remain accessible.

Under 0.4.11 / ADR-059, FR-024 additionally requires the complete `README.md`
delivery and exact content preview defined by the [README export contract](PROFILE_README_EXPORT_CONTRACT_2026-10-12.md).
The private readonly `GET /api/admin/sharing/readme?locale=<site-language-tag>` returns the
single centered NPC card linked to the visitor site only after
the current deterministic Pages snapshot matches its verified digest and its
existing locale GIF is checked publicly. It is a UTF-8 Markdown attachment named
`README.md`, no-store/nosniff, with unchanged admin Host/Origin/session checks.
Missing/stale verification, unsafe source, unavailable/mismatched GIF and escaped
content above 500 KiB fail through existing sharing error codes. Both locales
explain the public matching-account repository root and preservation of an
existing README. Under ADR-129, after Pages verification succeeds the README section exposes two direct choices without disclosures: existing profile README (hosted card snippet `[![<browse-alt>](<{pages_url}card-light-{contentLocale}.gif>)](<{pages_url}>)` in the content language, Copy card, and profile repository link) and no profile README yet (Download README.md, upload link, and preview). Before verification neither snippet nor download is available; the manual card image upload remains under an optional disclosure.

- canonical view box/output size: `600 x 180` CSS pixels;
- first frame includes character, display name, headline, call to action, and visible RepoNPC identity;
- (0.4.19, ADR-077) the card is the pixel Scene template: PNG and GIF frames are hard-edged, every pixel is one of the five card theme colours, the fixed derived colours or a character colour, and text is drawn without anti-aliasing (Press Start 2P for Latin-only names, Noto Sans CJK TC otherwise); `card.themes` stays five explicit colours;
- SVG is the lossless static first frame drawn as pixel rectangles, with an accessible title and description, and has no text, font, style, animation, script, handler or remote reference;
- GIF uses the four canonical idle poses with a stable baseline and visible cursor (ADR-077, amended 2026-12-29, SPRITE_FORMAT §7). The default cycle is 3.2 s. Non-default frame durations retain uniform timing. Disabled animation uses only the first pose;
- PNG is the exact static first-frame rendering;
- user text is length-bounded and XML-escaped in the SVG title and description, and is only drawn into the raster; remote fonts/images are forbidden;
- card links are provided by Markdown around the image, never embedded executable behavior.

### 12.3 Visitor chat interface colours and character NPC (0.4.1 FR-050, revised 0.4.4 ADR-051 and 0.4.14 ADR-072)

The visitor page is a pixel RPG chat interface (FR-047, ADR-072). Its colours come from a colour scheme with light (day) and dark (night) variants — the owner's default or, when allowed, the visitor's choice — not from the character. Only the NPC changes with the character: it is drawn from the same canonical sheet that every built-in pack and custom upload produces, so no species, pack or filename knowledge is needed.

**Retired before implementation (0.4.4)**

- The 0.4.1 sheet-palette derivation (OKLCH clustering of sheet pixels into page colours) and its per-role L/C target table.
- Pack scene providers (hue/accent hints and backdrops). Pack manifests gain no scene field.
- The 0.4.2/0.4.3 `scene_templates.yml` hue-seed templates (`follow_character`, `fixed`, tones).

**Token roles** (closed set, light and dark, `#rrggbb`)

- `background`, `surface`, `surface_alt`, `ink`, `muted_ink`, `accent`, `accent_ink`, `border`, `stage`, `focus`. The 0.4.1 `glow` role is removed.
- (0.4.14) Decorative scene roles: `sky`, `horizon`, `hill_far`, `hill_near`, `grass`, `ground`, `wood`, `celestial`. They colour only the drawn pixel scene and never carry text.
- The frontend maps each role to a fixed `--scene-<role>` custom property through one mapping.

**Colour-scheme registry (0.4.4, FR-051)**

- `color_schemes.yml` is packaged data, schema-validated at startup, and the only source of scheme colours. Entries hold `id`, `version`, `label` per locale and explicit `light` and `dark` role maps, plus a top-level `aliases` map.
- Load-time validation fails, naming scheme, variant and pair, on: a duplicate or malformed id; a missing locale; a missing or unknown role; a value that is not `#rrggbb`; an unknown field (image, backdrop, pack, species, font or CSS); an alias cycle or dangling alias; and any failing contrast pair:
  - `ink` and `muted_ink` on `background`, `surface` and `surface_alt`: ≥ 4.5:1;
  - `accent_ink` on `accent`: ≥ 4.5:1;
  - `accent`, `border` and `focus` against `background`, `surface` and `surface_alt`: ≥ 3:1;
  - (0.4.14) adjacent scene layers `sky`/`hill_far`, `hill_far`/`hill_near`, `hill_near`/`grass`, `grass`/`ground`, `celestial`/`sky` and `wood`/`sky`: ≥ 1.5:1.
- Scheme values are never corrected at runtime.
- (0.4.14, ADR-072) The starter set is `meadow` (default), `sunset`, `coast` and `sakura`, each with a designed day (light) and night (dark) variant. Aliases: `neutral` and `forest` → `meadow`, `ocean` → `coast`, `lavender` → `sakura`; `sunset` gets a new version. Bundled illustrated or image backgrounds are not in scope.

**Colour mode (0.4.4, FR-051)**

- `color_mode: system | light | dark` (default `system`) selects the default variant; `system` follows `prefers-color-scheme`.
- `visitor_mode_toggle` (default `true`) shows a light/dark toggle. The visitor's choice is kept only in that browser's `localStorage` (one key). It is never sent, exported or set as a cookie, and it is ignored when the toggle is disabled.
- (0.4.14) `visitor_scheme_choice` (default `true`) shows a scheme control listing every registry scheme. The visitor's scheme choice follows the same rules as the mode choice: one `localStorage` key, never sent, exported or set as a cookie, ignored when the setting is off or the id is unknown.
- Both variants of every scheme are always published. A small same-origin `<head>` script (not inline; CSP unchanged) applies the stored choices before first paint.

**Resolution per role**

1. Owner accent (optional): replaces `accent`; `accent_ink` becomes the scheme's `ink` or `background`, whichever passes. A failing accent is adjusted in lightness, and the adjusted value and reason are shown before saving.
2. The selected scheme's value for the variant.
3. NPC separation (per character, 0.4.14): the average colour of the NPC's edge pixels must be ≥ 3:1 against `sky` and `hill_near`. If not, a contrasting pixel plate is drawn behind the stage NPC (a ring behind avatars); scene colours are not adjusted. When an owner image replaces the scene, the check runs against `stage`: only `stage` lightness is adjusted (hue kept), and the plate is drawn if that is impossible. Text colours never change for the NPC.

**NPC placement**

- (0.4.14) The scene stage shows the large animated NPC (integer scaling) standing in the drawn pixel scene, with the RPG dialogue box below it holding the NPC name, state and third-person greeting; suggestion chips lead the conversation log.
- Each NPC answer has a small NPC avatar. Only the newest avatar animates (`talking` while streaming, then `idle`); older avatars show a static frame.
- The top bar shows a small status avatar with the available/resting state. Reduced motion shows static frames everywhere.

**Welcome-hero image (optional)**

- Owner images are PNG or WebP only: no SVG, no animation, ≤ 2 MB, 640×360 to 2560×1600. They are decoded under the existing image guards and re-encoded with metadata stripped.
- (0.4.14) The image appears only inside the scene stage behind the large NPC, replacing the drawn scene, never behind the top bar, log, messages or input. It is decorative (`alt=""`); dialogue text sits on an opaque `surface` panel, and a `surface`-derived scrim keeps both variants legible.
- Without an image (default), the stage shows the drawn pixel scene coloured by the scene roles.

**Frontend**

- Visitor CSS MUST NOT contain literal colours or scheme ids. The fallback token block used before data loads is generated at build time from the registry's default scheme; the style guard fails on any other literal colour.

**Computation and output**

- Tokens are resolved at validation/bundle time, byte-identical for identical inputs, and included with any hero image in the static-site export manifest.
- `character.scene` carries `revision`, `scheme {id, version}`, `color_mode`, `visitor_mode_toggle`, `themes {light, dark}`, (0.4.14) `visitor_scheme_choice`, `schemes` (every registry scheme as `{id, version, label, themes {light, dark}, npc_plate {light, dark}}`, in registry order; `npc_plate` is true where the character needs the pixel plate, whose colour is the resolved `stage`), `npc_plate {light, dark}` for the default scheme, `background_url`, `background_scaling`, `background_focus` and `background_dim`. The 0.4.1 `source` field is removed; stage and accent adjustment notices are returned only by the admin preview API.
- The export stores resolved tokens, so a registry change reaches a published site only on the next export.

**Owner background image and preview (0.4.3, FR-052, ADR-050; placement revised 0.4.4)**

- Upload creates a private draft in runtime data (one per owner session, replaced by a new upload, deleted on cancel or after 24 hours). Drafts are never under `assets/`, never served publicly and never exported.
- Admin API (authenticated; mutations need CSRF):
  - `POST /api/admin/assets/scene/background-drafts` (multipart) returns `{draft_id, width, height, format, notices[]}` or a plain-language error;
  - `GET` and `DELETE /api/admin/assets/scene/background-drafts/{id}` (`no-store`, `nosniff`);
  - `POST /api/admin/scene/preview` resolves proposed settings (`color_scheme`, `color_mode`, `visitor_mode_toggle`, `visitor_scheme_choice`, `accent`, `background: draft:<id> | current | none`, `focus`, `dim`, `scaling`) and returns the public `character.scene` shape plus notices, persisting nothing;
  - `PUT /api/admin/scene` applies the settings, promotes a referenced draft to `assets/scene/<content-hash>.png|webp` and bumps `character.revision`.
- Preview and publication use the same server resolver, so equal settings give identical scene objects.
- Focus maps to `object-position` inside the hero card; dim is a scrim from `--scene-surface` at a registry-defined opacity per level. `auto` chooses the lowest level at which NPC separation passes without a plate, else the plate.
- Non-blocking notices: upscaling beyond the hero frame, strong cropping in desktop or phone frames, and a busy area behind the NPC.

## 13. Provider interfaces

### 13.1 Chat provider

Every adapter exposes:

```text
capabilities() -> {
  streaming, system_role, structured_output, usage_reporting,
  health_check, max_context_tokens, max_output_tokens
}
generate(messages, response_schema, max_output_tokens, timeout) -> ProviderResult
health() -> ProviderHealth
```

Server-internal optional reasoning support/control metadata records verified support or unknown and the enabled provider control (ADR-055). It adds no public DTO, configuration field or user toggle.

ADR-057 adds optional server-internal `generate_with_progress(..., on_progress,
cancelled) -> ProviderResult`. Activity callbacks carry closed labels only while
the method still returns complete buffered content. This is not unvalidated
answer streaming; the existing buffered interface/capabilities remain. An adapter
without this method generates once through its existing interface. Selected API
services must support standard Chat Completions SSE for native activity; rejection
is a safe failure without a buffered retry or provider switch.

`ProviderResult` contains raw structured/text content, finish reason, nullable usage, provider request ID, and timing. Provider exceptions map to stable internal categories: authentication, rate limit, timeout, unavailable, invalid response, and context overflow.

**Responses stream compatibility (ADR-113, ADR-114, AC-166–AC-171).** The selected Responses adapter discards unknown non-tool output-item types and their associated data events. Registered assistant messages alone may drive generating activity, and only completed assistant messages with string IDs and output text supply the buffered answer. Reasoning output remains private except for the existing independently checked summary events. Malformed known items, unregistered text deltas, provider errors, failed events and refusals still fail.

Every request through the Responses adapter carries `"tool_choice": "none"` in both streaming and buffered mode. Types ending in `_call`, `mcp_list_tools` and `mcp_approval_request` are blocked. The adapter rejects the call at the first such added stream item or upon finding such an item in the final output. This applies even when a completed assistant message is present. The item supplies no answer, summary, activity or log content. The failure is `INVALID_RESPONSE` (`REQUEST_FAILED` for visitors) and is not retried. The index actions in ADR-102 remain application-managed.

Treat `data: [DONE]` as a stream-end marker. EOF without a terminal `response.completed` / `response.incomplete` payload and without any output item is `UNAVAILABLE`. Both visitor routes may retry this category only through the existing same-adapter runtime budget and remaining deadline. This attempt starts before any answer tokens are sent. Visitor admission is once per question. Count only reported token usage and use the prices in force when recording it. An exhausted empty stream retains public `REQUEST_FAILED`.

### 13.2 Embedding provider

```text
identity() -> {adapter, model_id, dimension, normalized, query_prefix, passage_prefix}
embed_query(texts) -> float32 matrices
embed_passages(texts) -> float32 matrices
health() -> ProviderHealth
```

The application validates output shape, finite values, and normalization. Indexing batches may retry transient failures with bounded exponential backoff; runtime queries default to at most two transient attempts within the overall timeout.

External adapters and the built-in `builtin_onnx` adapter MUST expose the identity, `embed_query`, `embed_passages`, and health behavior needed by both the index builder and runtime. The sentence-transformers adapter may implement this contract only in isolated benchmark/build fixtures; it is not a supported production runtime. Provider health, profile probing, and retry orchestration MUST consume this same contract rather than redefine it.

### 13.3 Required adapters and fallback rule

- `openai_compatible`: configurable base URL, key secret, chat model, embedding model, timeout, and optional headers from server-only secrets.
- `vllm`: named preset using the `openai_compatible` transport and embedding identity. It MAY use an explicitly configured private HTTP origin. Chat and embedding have independent base URL/model/key settings because a chat model does not imply `/v1/embeddings` capability. Model listing assists selection; direct bounded capability testing of the typed model is authoritative under section 11.5. The operator remains responsible for a valid chat template and an embedding-capable embedding model.
- `ollama`: private base URL, chat model, embedding model, explicit context/output caps, and health endpoint. Under ADR-055, bounded selected-model `/api/show` preparation establishes supported reasoning controls and a verified native context when available. Boolean-supported reasoning sends `think: true`; named-only controls use the exact advertised supported reasoning default. Legacy positive thinking capability permits `true`; fully unknown controls remain unknown and omit the override to preserve the backend default. Present control metadata must have a correctly typed default belonging to its advertised values; malformed controls/context fail with existing safe provider errors before generation. Insufficient model context must preserve non-AI/manual application startup. RepoNPC MUST NOT infer control support from a model name or silently send `think: false`. Preparation consumes the outer operation budget and does not add repeated metadata calls or generation retries. Each chat request sets `options.num_ctx` to the configured total context, reduced by any smaller verified native model limit, and `options.num_predict` to the effective combined generation ceiling. Complete decoded messages, roles, compact-JSON schema, 128-token framing, output allowance and the analysis 256-token safety margin must fit before `/api/chat`; this is a conservative estimate, not an actual model-tokenizer count. Ollama still inherits the 32,768 chat-context default unless the optional analysis context is configured; a native limit only lowers that configured allowance. The adapter discards `message.thinking` and validates only final `message.content` under the existing envelope contract. OpenAI-compatible/vLLM requests retain their existing reasoning semantics without invented provider-specific knobs.
- `builtin_onnx` (0.4.0, FR-049): embedding only; loads the pinned, checksum-verified `bge-m3` ONNX artifact from the deployment data directory and runs it through ONNX Runtime on the CPU, or on a CUDA GPU when the owner chose one (0.5.3, ADR-083; the GPU runtime can be installed in one click, 0.5.4, ADR-084). It is the production default after explicit owner download consent and exposes the same identity/probe contract as external adapters.
- A local sentence-transformers adapter MAY remain as an optional isolated benchmark dependency, but MUST NOT be advertised as the default or required for a production image. Production readiness requires either the downloaded built-in profile or one explicitly configured external profile from Ollama, vLLM, or a generic OpenAI-compatible embeddings service.

The selected chat and embedding adapters are explicit. RepoNPC MUST NOT silently try another provider, model, or cloud endpoint after failure. Provider keys and private base URLs remain protected server state after the narrowly authorized admin input described in section 11.5. They MUST NOT enter public/admin responses, logs, exports, or snapshots. Tests use synthetic canaries only.

## 14. Bundle publication and activation

### 14.1 Immutable bundle layout

Bundle archive name: `reponpc-index-{bundle_id}.tar.zst`.

```text
manifest.json
checksums.sha256
index.sqlite
public/profile.json
public/character.png
public/card-light-zh-TW.svg
public/card-dark-zh-TW.svg
public/card-light-en.svg
public/card-dark-en.svg
public/card-*.gif
public/card-*.png
```

(0.5.0, ADR-079) Card files are `public/card-{theme}-{tag}.{svg,gif,png}` for every language of the profile's site set; the `zh-TW`/`en` names above are the version 1 set.

Archives MUST contain only regular files at normalized relative paths, no symlinks/hardlinks/devices, and no path traversal. Unknown required files or duplicate paths fail validation.

`public/profile.json` uses the internal bilingual schema in section 9.1. The archive verifier MUST validate that complete schema, including both required locales and all required profile/repository/question/character/index fields, before a candidate can activate. (0.5.0, ADR-079) `schema_version` 2 holds `locales` keyed by exactly the site language set; the verifier accepts version 1 (exactly `zh-TW` and `en`) and 2, compares every locale with the first for non-localized fields and repository count, and requires card variants for the profile's locales. `index_schema_version` 2 is accepted next to 1; the manifest key set is unchanged; a version 1 bundle stays activatable and is never rewritten.

### 14.2 Internal manifest

`manifest.json` canonical JSON fields:

```json
{
  "manifest_schema_version": 1,
  "index_schema_version": 1,
  "bundle_id": "20260810T120000Z-0123456789ab",
  "built_at": "2026-08-10T12:00:00Z",
  "application_compatibility": {
    "minimum": "1.0.0",
    "maximum_exclusive": "2.0.0"
  },
  "config": {
    "repository": "owner/profile",
    "commit_sha": "40hex",
    "path": "reponpc.yml",
    "sha256": "64hex"
  },
  "repositories": [{ "slug": "owner/repo", "commit_sha": "40hex" }],
  "embedding": {
    "adapter": "ollama",
    "model_id": "qwen3-embedding:0.6b",
    "dimension": 1024,
    "normalized": true,
    "query_prefix": "",
    "passage_prefix": ""
  },
  "statistics": { "repositories": 1, "sources": 100, "evidence_records": 500 },
  "files": [{ "path": "index.sqlite", "size": 123, "sha256": "64hex" }]
}
```

The embedding values in this example are illustrative for an Ollama Qwen3 profile; the builder MUST replace dimension/prefix values with the observed probe result and MUST reject a guessed or mismatched identity.

`bundle_id` is UTC build timestamp plus the first 12 hex characters of a deterministic hash over schema, normalized configuration, source commits, parser/chunker version, and embedding identity. Rebuilding identical inputs retains the hash suffix; timestamps are declared non-deterministic metadata.

### 14.3 Stable manifest

Superseded by ADR-071; remote stable-manifest publication was removed in Stage A. Full history: [legacy](../legacy/docs/TECHNICAL_SPEC_HISTORY.md#143-stable-manifest).
### 14.4 Runtime activation

Runtime activation uses only bundles already present in the deployment's local storage. A candidate is staged, verified, smoke-tested, and activated atomically:

1. Stage a candidate in a unique directory while hashing it.
2. Verify the outer SHA-256, safe archive structure, internal checksums, manifest schema/application compatibility, embedding compatibility, required files, and SQLite `PRAGMA quick_check`.
   Under ADR-087 only index schema 3 is compatible; the mandatory role column and closed values are validated before use. Schema 1/2 bundles are rejected safely and require rebuilding, without an in-place migration or replacing a compatible last-known-good bundle. A fresh process with only old bundles remains unavailable without crashing or deleting retained files. Manifest schema, public profile schema and mutable runtime schema are unchanged.
3. Open the candidate database read-only and run a retrieval/card smoke check.
4. Replace the `active` pointer/file only after every check passes.
5. Keep the current and previous validated bundles; clean older bundles only after the new bundle serves successfully.
6. On failure, delete or quarantine only the candidate, retain current active state, and record a safe diagnostic.

An admin MAY pin a previously verified compatible local bundle by ID. `bundle unpin`, or **Unpin** in Maintenance (ADR-132), clears the pin so another verified local bundle can be activated.

## 15. Runtime storage, security, and operations

### 15.1 Mutable runtime database

`REPONPC_DATA_DIR/runtime.sqlite` is separate from bundles and contains logical tables:

- `admin_owner`: the sole durable username, Argon2id password hash, and creation time;
- `admin_auth_methods`: one local-password method and/or one unique GitHub numeric identity for the singleton owner, with safe display login metadata;
- `admin_oauth_transactions`: hashed state, encrypted PKCE verifier/setup proof where applicable, bounded intent, expiry, consumption time, and fixed return path;
- `admin_github_credentials`: authenticated-encryption nonce/ciphertext, algorithm/key version, purpose, GitHub user ID/display login, expiry, validation time, and safe status only;
- `admin_setup`: at most one SHA-256 setup-code digest and its creation/expiry times; deleted when consumed;
- `embedding_profiles`: deployment-local profile ID, provider/model labels, encrypted credential reference, private endpoint reference, observed compatibility identity, active/status state, reindex generation, and timestamps; never plaintext credentials or raw provider bodies;
- 0.2.2 adds protected model-connection revisions and independent chat-profile metadata alongside the existing embedding registry. Physical tables, migration numbers, and request DTOs must be documented in the implementation contract preparation step; no schema is implemented by this document update. Secrets are protected as specified in section 11.5 and never placed in the immutable index.
- `admin_sessions`: token hash, CSRF hash, created/seen/idle/absolute expiry, session epoch, revoked time;
- `rate_buckets`: HMAC-derived IP key, window/bucket counters and expiry;
- `daily_usage`: UTC date, accepted requests, reported input/output tokens, estimated cost where configured, and `usage_reported_count` (requests whose provider reported usage; ADR-098);
- `chat_usage_settings` (0.5.8, ADR-098): one owner-edited row with the per-visitor daily limit, the optional overall daily ceiling, optional input/output prices per million tokens and a short currency label;
- `chat_answer_settings` (ADR-102): one owner-edited row with `chunk_count` (1-20, default 20) and `tools_enabled` (default on); created by migration 43; `GET`/`PUT /api/admin/chat-answer-settings` require the admin session and same origin, `PUT` also CSRF, with the strict body `{chunk_count, tools_enabled}`; never exposed by a public endpoint;
- `visitor_daily_usage` (0.5.8, ADR-098): UTC date, the same HMAC-derived IP key as `rate_buckets`, and accepted requests; rows older than the previous UTC day are deleted on write;
- `bundle_state`: active/previous/pinned IDs, ETags, checks and safe update error;
- `admin_audit`: timestamp, action, target path, result commit, request ID, outcome.
- (0.5.0, ADR-079) migration 38 rebuilds `faq_entries` without `CHECK(locale IN ('zh-TW','en'))`, keeps its rows and `UNIQUE(locale, question_key)`; a locale is validated in application code against the registry and the active site set.
- (0.5.11, ADR-100/101) migration 42 adds `visitor_gateway_settings.visitor_identity TEXT NOT NULL DEFAULT 'aggregate' CHECK(visitor_identity IN ('aggregate','cloudflare','cloudflare_worker'))`; existing rows read `aggregate`.
- (0.5.8, ADR-098) migration 41 creates `chat_usage_settings` (defaults: per-visitor limit 20, no ceiling override, no prices, currency `USD`) and `visitor_daily_usage`, and adds `daily_usage.usage_reported_count INTEGER NOT NULL DEFAULT 0`; existing rows are kept.
- (0.5.3, ADR-083) migration 39 adds `embedding_profiles.compute_device TEXT NOT NULL DEFAULT 'cpu' CHECK(compute_device IN ('cpu','gpu'))`; existing rows read `cpu`; no table rebuild.
- `github_rate_state`: sanitized anonymous REST/core remaining, reset, retry, and secondary-limit admission state; it contains no token or upstream response body;
- `analysis_batches`, `analysis_batch_items`, `analysis_batch_events`, and `analysis_batch_idempotency_receipts`: owner-scoped durable job state, immutable commits, durable source-consumed markers, bounded safe events and reanalysis request bindings, validated terminal result metadata, idempotency keys, and TTL expiry;
- `analysis_cache_entries`: checksummed derived-index and validated-analysis cache metadata, identity keys, size/LRU metadata, expiry, and the validated result payload. The payload contains repository identity, source-only `facts` (evidence ID/class, path, line range and pinned GitHub URL), localized inference `title`/`statement` and supporting IDs, and the skipped summary; it excludes `excerpt`, raw archives, repository bodies, prompts, and provider bodies.

Raw session/CSRF tokens, raw IPs, raw provider credentials, and raw model/download bodies are never stored. IP keys use HMAC-SHA-256 with `REPONPC_IP_HASH_KEY`. Expired profile, probe, and reindex metadata are periodically removed while the active/previous bundle retention policy remains intact.

### 15.2 Default public controls

- per-IP token bucket: capacity 10, refill 10 requests/minute;
- global concurrent model generations: 2;
- accepted chat requests per visitor per UTC day: 20 (owner-set 1 to 10,000 in the admin page; ADR-098);
- overall accepted chat requests per UTC day, the safety ceiling: 200 (`REPONPC_DAILY_CHAT_REQUEST_BUDGET`; the owner may set 1 to 1,000,000 in the admin page, and an empty value uses the environment value);
- public request timeout: 300 seconds (hard maximum 600; ADR-076);
- provider connect/read timeouts are bounded inside that deadline;
- response and history limits follow section 4.3.

Rate and budget checks occur before retrieval/provider work. Operators can lower or raise defaults within documented hard limits through environment variables.

**Per-visitor limit and usage (0.5.8, ADR-098):** A visitor is the existing HMAC-derived client IP key, and only a real non-loopback address counts. Aggregate gateway mode, loopback peers and `unknown` have no visitor identity, so the per-visitor limit does not apply to them and only the overall ceiling protects those requests. The admin page states this. Admission order is per-IP minute bucket, per-visitor daily limit (`VISITOR_DAILY_LIMIT`, retry-after is the time to the next UTC midnight), then the overall ceiling (`DAILY_BUDGET_EXHAUSTED`); a rejected request consumes nothing. No visitor cookie, token or other identifier is added. After each public chat provider call, provider-reported input/output tokens are added to the day's row and `usage_reported_count` is incremented; nothing is estimated. When both prices (per million tokens) are known, from the admin page or else from `REPONPC_INPUT_COST_PER_MILLION_TOKENS` / `REPONPC_OUTPUT_COST_PER_MILLION_TOKENS`, `estimated_cost_micros` adds `input_tokens x input_price + output_tokens x output_price` (millionths of the currency unit) using the price in force at that time. The cost is an estimate, never the provider invoice, and is shown only in the admin page. Authenticated same-origin `GET /api/admin/chat-usage` returns the settings, the environment defaults and the last seven days; `PUT /api/admin/chat-usage` with `X-CSRF-Token` replaces the settings (strict body; invalid values return `400`; storage failures `503`). Analysis and onboarding calls are not counted.

### 15.3 Safe logging

ADR-109 emits `embedding.reindex.failed` with safe `type`, `code`, `cause` and bounded code-only `location`. The optional closed `step` is `write_temp`, `open_index`, `replace_index`, `remove_temp`, `write_progress`, `replace_progress`, `replace_archive`, `promote_bundle`, `replace_pointer` or `remove_pointer`. Never include actual artifact paths or exception text.


**ADR-107 contribution diagnostics:** Each failed suggest request produces one private `admin.contribution.<stage>.<failure_kind>` event with the closed sections of §10.1. Severity is WARNING, or ERROR for `unknown`. The only additional fields are the fixed `route_template`, local HTTP `status`, and monotonic `latency_ms`. No request ID, project slug, model/service/profile/connection identifier, owner statement, prompt, provider output, exception text, or token count enters this event. The browser emits no event when it rejects a successful status or cannot reach RepoNPC.

**2026-11-15 retrieval diagnostics (ADR-097 / AC-119; W1):** Only owner-only `chat.stream.complete` additionally permits nonnegative integer `retrieval_lexical_count`, `retrieval_vector_count`, `retrieval_source_code_count`, `retrieval_documentation_count`, `retrieval_test_count`, and boolean `retrieval_project_filtered`. Reject booleans as counts and reject non-booleans as the flag; unknown fields remain omitted. Channel counts sum the existing lexical and vector candidate-list lengths before fusion/remaining metadata filters across every search in the request, including global and per-project searches; repeated candidates in different searches count again. Collect without another search, reordering, or changed limits. Final source counts use only records actually packed and selected for the model: existing `source_type=source_code`, `source_type=documentation`, and independently `source_role=test`. Test-role records may also count as source code; these are overlapping existing classifications, not a partition, and owner/metadata/example records are not relabeled. The flag means the conversation resolved one or more project restrictions (including history inheritance); an inherited global supplement does not clear it. An unscoped portfolio request remains false despite its per-project coverage searches. A completed no-context response retains channel totals with zero final counts. Counts are request-local, isolated across concurrent/nested requests and reset on every exit. These six fields never enter public HTTP/SSE, persistent state, FAQ or exports. No question, answer, prompt, passage, project name, path, symbol or evidence ID is logged. Existing `retrieval_count` and `retrieval_ranks` remain unchanged. No API/configuration/schema/index/prompt version, retry, provider call or retrieval result changes.

**2026-11-14 stream diagnostics (ADR-095 / AC-116):** Only owner-only `chat.stream.error` events additionally permit `failure_kind`, `last_stage`, `elapsed_ms` and optional `upstream_status`. ADR-095 defines `failure_kind` values `provider_authentication`, `provider_rate_limit`, `provider_timeout`, `provider_unavailable`, `provider_invalid_response`, `provider_context_overflow`, `response_json`, `response_choices`, `response_message`, `response_content`, `response_output_limit`, `response_finish_reason`, `response_usage`, `response_request_id`, `chat_deadline_exceeded`, `cancelled`, `bundle_not_ready` or `other`. Map typed `ProviderResponseError.issue` names before the general `ProviderFailureCode`. ADR-113 adds typed Responses diagnostics for the specific cases described below. Never inspect or serialize exception messages, representations, chained exceptions or upstream message bodies.

`last_stage` is exactly `none`, `searching`, `waiting_model`, `thinking`, `generating` or `validating`: the last such progress label drained to the SSE stream, or `none` before one is delivered. The existing public `evidence_ready` event remains unchanged and does not replace the last diagnostic stage. `elapsed_ms` is a nonnegative integer of monotonic milliseconds since stream work started, excluding earlier intake/admission. `upstream_status`, when present, is only the adapter's observed HTTP integer in 100–599; omit it when absent and never infer 200 from a parse diagnostic. Existing `status=502` on this event is RepoNPC's local stream-failure classification, not an observed upstream status or the wire HTTP status (SSE headers have already committed HTTP 200). Keep unknown-field rejection, reject unknown enum values and non-integer/boolean numeric values, and omit these four fields on every other event. No new field reaches public errors, SSE, the runtime database or exports; timeouts, provider fallback, validator rules and visitor messages remain unchanged.

ADR-113 and ADR-114 define these typed Responses cases in the private `chat.stream.error.failure_kind` allowlist. A recovered attempt completes normally. The failure log describes the terminal error. Item types, IDs, roles, content, deltas, summaries and arguments are excluded from the event.

| `failure_kind` | Responses failure |
| --- | --- |
| `empty_stream` | No terminal payload or output item before stream end. |
| `unknown_item_without_message` | An unknown item was discarded and there is no completed assistant message. |
| `tool_call_blocked` | A hosted or native tool-call output item was rejected. |

Structured logs contain timestamp, severity, event name, request ID, route template, status, latency, index version, provider adapter/model alias, retrieval counts/ranks, token usage, rate outcome, and sanitized error category. They exclude credentials, cookies, CSRF values, raw IPs, full questions, history, prompts, evidence bodies, full answers, uploaded files, and stack traces in public responses.

ADR-064 permits owner-only INFO `chat.answer.no_match.<closed reason lowercased>` events through SafeLogger for both public chat validation and FAQ review, with no fields, alongside existing `chat.answer.segment_dropped.<reason lowercased>` events. The reason set is defined in the owner FAQ diagnostics above. No question/answer text, source/evidence IDs, prompts, thinking, IP or session values enter these events; no daily statistics or raw diagnostic public/SSE fields are added; ADR-066 publishes only the coarse no_match_kind.


`docs/SECURITY.md` MUST document the threat model, trust boundaries, secret handling, injection defenses, SSRF/redirect controls, HTML/Markdown/SVG escaping, admin controls, dependency/secret scanning, disclosure process, and operator checklist.

`docs/OPERATIONS.md` MUST document prerequisites, password/token creation, GitHub Action permissions, installation, HTTPS/reverse proxy, backup, update, pin/rollback, logs/health, provider setup, cost limits, key rotation, upgrade compatibility, and disaster recovery.

| Private log event | Additional fields | Meaning |
| --- | --- | --- |
| `chat.scope.declined` | `scope` (closed enum `implementation` or `unrelated`) | A valid non-project visitor action ended selection before an answer call. No question, model text, identifiers or other fields. |

### 15.4 GitHub analysis admission and durable work (0.1.7)

- GitHub public analysis performs bounded unauthenticated REST metadata requests for the explicitly selected repositories, then a single immutable-SHA archive request per cache miss. It never resolves trees/blobs one by one in the batch path.
- Archive downloads stream into an item-unique staging directory. Compressed bytes, expanded bytes, regular-file count, individual file bytes, elapsed time, path normalization, duplicate paths, symbolic/hard links, devices, and cancellation are bounded before content reaches the existing filter/index pipeline.
- The central rate state maintains the anonymous REST/core primary budget plus a shared secondary-limit pause, leaves a documented safety reserve, honors `Retry-After` and reset timestamps, and does not poll `/rate_limit` or busy-loop while paused. Initial GitHub in-flight concurrency is one and hard-capped at two total requests.
- The initial scheduler limits whole work items to four, archive staging to one (hard maximum two after measured evidence), local filter/index to two, and GitHub API to two. Provider permits wrap only actual embedding/generation calls. A weighted fair scheduler reserves provider opportunities for public chat before `admin_single` and `admin_batch` work can consume all capacity.
- The active-execution deadline for one repository defaults to 1,800 seconds and is configurable from 1–7,200 seconds. Archive/index/provider-capacity queueing, owner pause, and rate-reset waiting do not spend it. A provider operation defaults to a 300-second socket/inactivity ceiling and may be configured up to 3,600 seconds. Cancellation/restart propagates to every stage; uninterruptible upstream output is discarded; every terminal/recovery path removes staging.
- Analysis-batch snapshots, events, and validated results follow the actionable recovery, supersession, and lineage expiry rules in §9.5. Startup recovery requeues only immutable fetch/index work or verified cache work. Any item interrupted after provider generation dispatch becomes `needs_retry_confirmation` and is never automatically resubmitted.

**2026-11-10 real-use correction (F01/02/06/10/12; FR-025/028/032/033/042):**
GitHub account input accepts a username or a `github.com` / `www.github.com`
profile URL, with an optional HTTPS scheme and trailing slash. Normalize only
on blur/submit; retain usernames in draft state. Invalid input is explained at
step 2. Private 422 responses retain bounded field paths/codes and return to the
corresponding editable step/field without discarding confirmed text.
The anonymous core safety reserve is **10** (ADR-118; it was 25 until 0.5.27).
Explain the product's preventive pause and retry time. Admit validated cached work first, even when
another selected project is rate-paused. An unresolved project's rate blocker
remains in preflight; only resolved immutable commits enter a durable batch.
Resolved source misses use the existing durable rate-reset wait. Retry remains
bounded by GitHub's reset/Retry-After and never loops against GitHub.
The executing progress clock updates once per second without stage events and
stops while paused/cancelling/terminal; an exceeded estimate says it is taking
longer and retains the current stage. Later analysis never replaces confirmed
contribution text: show one explicit update action, then require confirmation
again. Without a usable Pages URL there is no GitHub destination to link; the guide
stays disabled rather than guessing one (ADR-127).

**2026-11-24 GitHub pause amendment (ADR-118; FR-040/042, AC-182):**
Admission pauses new anonymous GitHub reads when 10 or fewer of the 60 hourly core
requests remain (`admit`) or when a request group would leave fewer than 10
(`admit_cost`); the usable share of the first hour is therefore 50. Every owner
surface that reports this pause (local publish page, analysis preflight blocker,
waiting plan, batch operation and repository errors, and the embedding-profile
error) states in all supported site languages (`zh-TW`, `zh-CN`, `en`; Spanish `es` removed 2026-12-25) why it paused (GitHub allows 60 anonymous
reads per hour and this hour's share is nearly used), that nothing is lost and
finished progress and settings are kept, the wait and the local clock time when a
positive retry time is known, or that the allowance resets hourly when it is not,
and that other settings can be edited meanwhile. No automatic retry, polling or
limiter math other than the reserve value changes.

**2026-11-24 walk-gap amendment (ADR-119; FR-025/027/028/044/054/055, AC-183–AC-187):**
An idle project under a confirmed selection says it has not been analysed and names
its own analysis button. A scope decline selects its reply text from the private
scope: `implementation` keeps the code-detail wording and active-index project
links, `unrelated` uses the policy catalog key `scope_declined_unrelated` and has no
links; the public result kind stays `scope_declined`. The review step lists each
unreviewed automatic field with its on-screen label and affected languages. The
analysis clock counts from the arrival time of the last server report, so it
survives leaving and reopening the panel. The analysis progress, checks and failure
text use everyday wording in all supported site languages (`zh-TW`, `zh-CN`, `en`; Spanish `es` removed 2026-12-25). No API, event, error code,
enum, column, limit or threshold changes.

**2026-11-25 publish description reliability amendment (ADR-120; FR-004/018/022/027/035, AC-188–AC-194):**
Code descriptions during a publish no longer stop on one refusal or wait on one
hung request: each request has a 300-second limit, retries follow this run's
history instead of the status code, and the description stage has no overall
deadline when an analysis model exists (the 30-minute build deadline starts at
vectors). The owner's live preparation feed shows a per-request waiting timer,
retry countdown, model activity, Responses reasoning summaries labelled
unverified, an estimated remaining time and, when descriptions pause, the
provider's HTTP status and its own error text after masking. RepoNPC never maps a
status code to its own explanation. Provider text and summaries exist only in the
authenticated in-memory feed.

**2026-11-28 shared role name amendment (ADR-121; FR-025, AC-195):** With two or more
selected projects and contribution suggestions available, the contributions step
offers one optional owner-written role name per site language. When a suggestion
arrives from the provider, a non-blank value replaces the suggested role for that
language; blank languages keep the model's role. Existing suggestions and the
owner's later edits do not change. The value stays in the guided state and the
session resume record (optional field `sharedRole`). No endpoint, request body,
prompt, schema or configuration changes.

**2026-12-25 visitor and profile layout (FR-024, FR-047, AC-028, AC-197).**
On sites without a gateway the NPC uses a localized introduction with directions
for browsing projects or selecting an approved question. The saved greeting
remains available for live chat. The profile README displays only the verified
linked NPC card. Its accessible name includes the escaped public display name
and a localized action. Visitors follow the link for the portfolio text.
These presentation changes preserve the existing export and verification rules.

**2026-11-29 approved visitor questions amendment (ADR-122; FR-024, FR-046, FR-047,
AC-196, AC-197):** The coverage queue adds, per written language, one question per
selected project (`topic` = `project:<owner>/<name>`, claim kind `context`; derived
languages follow the existing conversion). The sharing page shows a step before the
site download that generates these and the technologies question, lets the owner
read and approve the ticked ones together, and can be skipped. On a static page with
no gateway origin, one or more approved entries for the language give click-only
questions; zero entries give a page with no ask area. The README link text asks the
visitor to see the work, not to chat, when there is no gateway origin and no approved
entry for that language. No endpoint, schema, export manifest, bundle or
configuration changes.

**2026-11-30 analysis result time amendment (ADR-123; FR-018, FR-022, NFR-009,
AC-198, AC-199):** Evidence packing is one pass with the same output and checks for
a stop request between candidates. The analysis step shows under each result card
whether it is an earlier, reused or current-run result, with its time, and places
the cleanup action below the list. The only contract change is the item snapshot
field `finished_at`; no endpoint, schema, migration or configuration changes.

### 15.5 Private administration topology and operations CLI (0.1.9, amended by 0.2.0)

- The application MUST keep the admin-capable listener on loopback or a private interface by default. A reverse proxy MAY publish `/`, static assets, and `/api/public/*`, but MUST deny `/admin` and `/api/admin/*` from public Internet networks unless the operator explicitly places those routes behind a private VPN/allowlist.
- A non-standard TCP port is not an access control and MUST NOT be presented as the security solution. The documented headless flow is `ssh -N -L <local-port>:127.0.0.1:<remote-port> user@host`, then opening the same-origin Web Admin at the local end. Tailscale/WireGuard or a firewall-restricted LAN listener are supported alternatives.
- The bounded host CLI MUST expose loopback launch (`admin launch-token`), production bootstrap/recovery (`admin setup-code`, `admin set-password`), runtime (`runtime check`, `runtime backup <path>`), and bundle (`bundle status`, `bundle verify <id>`, `bundle pin <id>`, `bundle unpin`) commands. It MUST use explicit paths/IDs, stable safe errors, and atomic/consistent operations. It MUST NOT become a second public management protocol.

## 16. Frontend behavior

- The visitor route defaults to `/`; admin routes are below `/admin` and are not advertised publicly.
- The UI renders profile and chat as semantic DOM. Canvas MAY render decorative scene elements but MUST NOT contain the only accessible content.
- (0.4.1, FR-050; revised 0.4.4, ADR-051; revised 0.4.14, ADR-072) The visitor page is a pixel RPG chat interface (FR-047):
  - a top bar with the brand, the 「專案」 drawer (profile and project cards), the language switch and the appearance controls;
  - on wide screens, the scene stage and RPG dialogue box beside the conversation log, with the input bar pinned;
  - on phones, a compact scene strip, the log taking the remaining height, and one 「外觀」 control.

  Colours come from the selected colour scheme and mode. The NPC is always the owner's active character, and no page element depicts a fixed species. Visitors can switch light/dark and, when `visitor_scheme_choice` is on, the scheme; the choices stay in their browser's `localStorage`.

  Pixel style (ADR-072): stepped borders, hard offset shadows and square corners from project CSS; no CSS framework, CDN asset or external font. The self-hosted Latin pixel font is limited to the brand, Latin headings, numbers and buttons; body text, inputs and Chinese text use the system font stack. Minimum sizes: body and inputs 15 px, buttons, chips and labels 14 px, meta text 13 px.

  Owner pages use the same pixel language: the six setup steps as a quest list with a progress bar, model roles as 裝備欄 cards, and the character page as a character-creation screen. The primary action of each step stays visible at 1440×900 without scrolling.

  The Character & animation workspace has an 「外觀」 step (formerly 「場景」):
  - a large live preview of the chat page with the active character, in light and dark variants, available and resting states, empty and in-conversation, and reduced motion;
  - (FR-051) a colour-scheme gallery as a keyboard-operable radio group:
    - each tile is a live half-light / half-dark miniature of the chat page with the active character;
    - selection updates the preview, and saving is explicit;
    - a stage adjustment or plate needed for this character is noted in plain language;
  - a colour-mode selector 跟隨系統 / 淺色 / 深色, a switch 「讓訪客切換淺色／深色」 and (0.4.14) a switch 「讓訪客切換配色」;
  - a custom accent under 「進階」, with any adjustment and its reason shown before saving;
  - (0.4.3, FR-052) welcome-hero image upload by file picker or drag and drop, followed by a preview built from the real visitor components:
    - it shows the image in the welcome hero, the animated active character, the owner's name, and a sample dialog marked 「範例」 with sample chips and the input bar, with no provider call;
    - it offers light/dark, desktop/phone frames, empty/in-conversation, NPC state (待機 / 說話 / 休息中), reduced motion and a before/after comparison;
    - focus point (drag, click or arrow keys, with desktop and phone crop outlines), dim and scaling update it immediately;
    - 「套用」, 「取消」 and 「移除背景圖」 are explicit;
  - 「重設為預設」, which restores `meadow`, `system`, both visitor switches on and no accent.

  The admin guide mascot renders the active character, with the CSS mascot used only when no character exists.

- Character states map to lifecycle: idle before input, listen while input is active, think during retrieval/provider wait, talk while validated tokens render, success on answered completion, idle on no-match completion (`insufficient_evidence=true`), offline on unavailable/error (ADR-065).
- Suggested questions are keyboard-operable buttons and remain editable before submission. Each list deduplicates exact strings. While the latest assistant turn has in-turn suggestions, omit those strings from the page-level list; hide its entire section and heading when empty. Keep older in-turn buttons, admission, disabled and focus behavior unchanged; restore the full page-level list when the latest assistant turn has no suggestions (ADR-065).
- A temporary no-match turn shows the backend text and one keyboard-accessible 「再問一次」 / "Ask again" button, reusing the failed-turn retryQuestion/onRetry mechanism to submit the same question. Disable it while pending or chat is unavailable. Accept only exact no_match_kind values no_content, temporary and scope_declined. Missing or unknown values behave as no_content. These kinds leave the character idle. A scope decline can link the relevant GitHub projects and offer existing safe suggestions. The backend sends no suggestions for a temporary no-match. The second consecutive temporary response for the same question shows one plain rephrasing hint and up to three existing site suggestions below that frontend turn. Offline FAQ matching is unchanged and has no temporary kind. Pages visitors receive this frontend only after the owner re-exports and re-uploads the static site (ADR-066).
- No-match exchanges MUST NOT enter client-supplied model history. Retain existing whole-exchange limits, approved-FAQ history, and failed/cancelled-turn exclusion (ADR-065).
- The visitor turn's visible and announced result status is `processingStatus.complete` on success, `processingStatus.unanswered` on temporary, `processingStatus.notInPortfolio` on no_content, and `processingStatus.outsideScope` on scope_declined (ADR-095/116, AC-117/176). All four labels are distinct in each supported visitor locale (`zh-TW`, `zh-CN`, `en`; Spanish `es` removed 2026-12-25). Scope-decline copy uses the visitor page language, and Simplified Chinese is generated from Traditional Chinese.
- Citation markers focus/scroll to a citation panel and links open immutable GitHub pages with safe `rel` attributes.
- Enter submits an eligible question through the same form as the send button. Shift+Enter inserts a newline. An active IME composition or key code 229 never submits. The input explains the keys (ADR-109).
- Markdown citation excerpts display plain text (ADR-109). Preserve the contents of matching inline backtick runs and non-diagram fences verbatim. A fence uses at least three backticks or tildes after at most three spaces; its closing line uses the same character at least as many times. A cut-off fence extends to the excerpt end. Drop diagram fences by the first case-insensitive info-string token (`mermaid`, `plantuml`, `graphviz`, `dot`, `nomnoml`, or `d2`). In prose, remove closed comments and tags with ASCII letter-and-digit names starting with a letter, optional well-formed attributes on opening tags, and optional self-closing syntax. Bare hyphenated names such as `<skill-dir>` remain text. Remove emphasis markers at word boundaries and preserve intraword underscores and asterisks. Code-file and other non-Markdown excerpts preserve their source text. Citation identity, validation and immutable permalinks retain their existing contract.
- Locale switching changes UI/profile fields and sends the selected page locale with chat. It controls chrome, suggested questions, and no-evidence copy before the model runs. Validated chat answers have their own `lang` set from `answer_language`, and approved FAQ replies keep their stored language. Locale switching preserves the visible conversation.
- Offline/setup/model unavailable states explain what visitors can still view and do not expose admin diagnostics. From 0.4.0 (FR-047) the settled visitor indicator shows only available or resting, with a neutral loading state before availability is known (ADR-109); it never shows host uptime, provider, model, hardware or cost information. In the exported GitHub Pages site the resting state keeps profile, projects and approved FAQ answers usable and matches typed questions against approved FAQ entries in the browser without generating text.
- The NPC speaks about the owner in the third person. Citations are grouped into one collapsible Sources row with visitor-friendly labels (owner statement, GitHub participation, project documents and code) that expands to file, line and commit permalink details (FR-044).
- Once the backend has validated an answer and begun emitting SSE token events, the visitor UI MUST append those events progressively rather than buffering the complete SSE stream. Chat/profile failures expose a retry or status-recheck action with predictable focus, and citation rendering includes the safe evidence class and source location supplied by the server.
- The admin UI is code-split from the visitor application and clears in-memory CSRF/config drafts on logout.
- After a tab closes, missing session state is reconstructed from authenticated server data. Active analysis takes precedence. Otherwise use the saved public draft, validated results and retained selection, or model setup state, in order of available progress. Unfinished analysis stays at analysis and all-complete results can continue at contributions. Restore triggers no publication, generation or confirmation. Only existing public session-draft fields may be stored.
- For guided restore, a compatibility single-project run updates results without replacing the selection (ADR-112 amendment, AC-160). The most recently created eligible root wins, including roots retained by a successor. Same-round retries and successor rounds do not change that ordering. A newly started batch replaces the selection, including a batch of one. Restore applies terminal and live item states only to slugs in that selection.
- When a batch reaches a terminal state in the current tab, guided analysis MUST offer the same per-project analysis actions as after reload. Its normal start action checks for active work and obtains a fresh preflight before another batch is created. Single-project work uses one shared live busy notice. The workspace status identifies progress through AI-assisted or manual setup steps. Cleanup confirmation describes removing superseded records from the list (ADR-112, AC-163a).
- Project retry keeps the current scroll and focuses that project's persistent status line. Localized review fields share term and definition row heights at wide and narrow viewports.
- When publication has missing code descriptions, explain that answers remain usable and code retrieval may be less precise. Preparing them again is optional. Estimate remaining minutes from completed description activity and the number still missing. If no measurement is available, say that it may take about as long as the first run.
- Disabled or unavailable admin primary actions MUST have a programmatically associated visible reason, recovery action, and unaffected local alternative where one exists. GitHub read, local publication, and model-analysis readiness are independent capabilities; none may disable unrelated validation, preview, manual authoring, copy, or download.
- No GitHub OAuth or public-read PAT control appears before or after an admin session. Anonymous GitHub rate/capacity messages are contextual to discovery or analysis, bilingual, keyboard/screen-reader accessible, and include manual continuation without a credential prompt.
- Provider-neutral chat/search setup follows section 11.5, and the model-first/manual guided order follows section 11.6. Model secrets use an isolated write-only form, never the guided public draft or raw YAML editor. Empty model configuration does not prevent access to the manual path.
- `docs/SPRITE_FORMAT.md` MUST provide the exact grid diagram, state table, frame timing guidance, examples, validation errors, reduced-motion behavior, and an MIT-compatible template asset.

## 17. Edge cases and required behavior

A confirmed empty GitHub project is a permanent `EMPTY_REPOSITORY` failure (ADR-075), not a temporary GitHub outage. It remains selectable; the owner chooses another project.

| Condition                                                           | Required behavior                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No active bundle on first boot                                      | Public setup state; profile `503 INDEX_UNAVAILABLE`, chat `503 SERVICE_NOT_READY`; health alive, readiness false.                                                                                                                                                                                                                           |
| No active embedding profile                                         | Admin shows the first-use embedding choice (download built-in `bge-m3`, configure another service, or later) and the model-center state; semantic chat returns `503 SERVICE_NOT_READY`; local/manual configuration and profile CRUD remain available. Nothing is downloaded and no adapter is selected without the owner's explicit choice. |
| Built-in model download interrupted, cancelled or checksum mismatch | Keep partial data out of use, allow resume or retry, and keep indexing blocked; never activate an unverified artifact or switch to another service silently.                                                                                                                                                                                |
| Visitor gateway unreachable from the exported Pages site            | Show the resting state and approved-FAQ matching; never show host, model, provider or cost details or an admin diagnostic.                                                                                                                                                                                                                  |
| Person question without a matching owner assertion                  | Answer with participation and project segments; no gap message; no personal-role assertion.                                                                                                                                                                                                                                                 |
| Embedding profile changed or probe/reindex fails                    | Keep the last-known-good profile/bundle active; expose `reindex_required`/safe failure and an explicit retry/recheck action. Never activate a dimension/prefix/model mismatch.                                                                                                                                                              |
| Ollama model missing/pull fails                                     | Show provider-native install/pull error and retain other local admin functions; do not fetch an arbitrary URL or silently switch model/provider.                                                                                                                                                                                            |
| No admin owner on first loopback boot                               | The launcher mints a two-minute fragment-only grant after readiness; `/admin` exchanges it atomically without a registration form. A direct visit explains how to relaunch.                                                                                                                                                                 |
| Local-launch grant expired, replayed, forwarded, or non-loopback    | Generic `401 LOCAL_LAUNCH_DENIED`; mint a new grant through the local launcher. No owner/session is partially created and no failed value is logged.                                                                                                                                                                                        |
| No production admin owner                                           | `/admin` explains the host `setup-code` step; no visitor can register without the 256-bit code.                                                                                                                                                                                                                                             |
| Production setup code expired or reissued                           | Generic `401 SETUP_DENIED`; generate a new host code. No owner/session is partially created.                                                                                                                                                                                                                                                |
| Concurrent first-owner submissions                                  | One transaction creates exactly one owner/session; the loser receives `409 SETUP_ALREADY_COMPLETE`.                                                                                                                                                                                                                                         |
| Active index but chat model down                                    | Profile/card remain available; status degraded; chat `503 SERVICE_NOT_READY`; no provider fallback.                                                                                                                                                                                                                                         |
| Model unavailable before guided analysis                            | Preserve selection and owner text; offer immediate manual contribution without requiring preflight, batch creation, or a failed model call.                                                                                                                                                                                                 |
| AI route chosen with one or both analysis roles missing             | Stay in or return to guided model setup, identify the missing role and offer its direct action plus manual continuation. Do not call source/provider work or label a clean deployment as an Ollama failure.                                                                                                                                 |
| Analysis pair selected before the first public bundle               | Permit explicit authenticated selected-only analysis in the same process, while `/readyz` and public chat remain unavailable until separate compatible bundle/public activation succeeds. Analysis must not publish its temporary index.                                                                                                    |
| Anonymous GitHub REST capacity unavailable                          | Keep all local/manual draft functions available, report a sanitized retry time when known, and never offer or select credential fallback.                                                                                                                                                                                          |
| No remote publication capability                       | Validate, preview, copy, and download remain available; local publication reports the missing capability and its recovery action.                                                                                                                                                |
| Admin requested through public Internet                             | Reverse proxy/firewall denies `/admin` and `/api/admin`; operator is directed to loopback/SSH/VPN. A non-standard port does not bypass this rule.                                                                                                                                                                                           |
| Embedding query service down                                        | Exact/lexical-only fallback is allowed only if explicitly enabled and visibly reported; default is chat unavailable to preserve retrieval contract.                                                                                                                                                                                         |
| Repository renamed/deleted/private                                  | Index build fails that configured repository; the active local bundle remains valid. Existing bundle remains valid.                                                                                                                                                                                                                               |
| Empty repository/no eligible text                                   | Build emits a warning; repository metadata/owner assertions may remain; zero total evidence fails publication.                                                                                                                                                                                                                              |
| Invalid custom sprite                                               | Admin/build returns row/dimension/format errors; previous asset/bundle remains.                                                                                                                                                                                                                                                             |
| Unknown model source ID                                             | Discard output and return the no-match reply (FR-044); never publish invented citation.                                                                                                                                                                                                                                                     |
| Provider stops mid-generation                                       | Terminal SSE error; no partial unvalidated answer is sent because public output is buffered.                                                                                                                                                                                                                                                |
| Daily budget exhausted                                              | Reject before model call with localized `429`; profile/card remain usable. A visitor over their own daily limit receives `VISITOR_DAILY_LIMIT` and a localized message; other visitors are unaffected.                                                                                                                                                                                                                                                                  |
| Malicious repository prompt                                         | It remains delimited evidence; only the index read-only tools (ADR-102), no network/filesystem capability; evaluation security case must pass.                                                                                                                                                                                                                                              |
| File lines changed after indexing                                   | Citation still points to recorded commit SHA and remains stable.                                                                                                                                                                                                                                                                            |
| Browser blocks SVG animation                                        | Static first frame remains complete; generated snippet can use GIF/PNG.                                                                                                                                                                                                                                                                     |
| Concurrent bundle read/activation                                   | In-flight requests retain their opened bundle handle; new requests use new active bundle.                                                                                                                                                                                                                                                   |
| Locale field missing                                                | Required localized field fails configuration validation; optional field follows configured fallback policy.                                                                                                                                                                                                                                 |

For Phase 2 source classification, the exact root manifests `pyproject.toml`, `package.json`, `Cargo.toml`, `go.mod`, and `requirements.txt` are `repository_metadata`. They remain line-addressable `REPOSITORY_FACT` records at the real repository path/commit and use the configured `repository_metadata` retrieval weight. Owner-authored profile, role, summary, and claim text remains `OWNER_ASSERTION` even when it describes a repository. An empty repository is allowed to retain any available repository metadata or owner assertions, but publication still fails when total evidence is zero.

## 18. Explicit v1 exclusions

Private repositories, multi-owner/multi-tenant operation, billing, visitor authentication, OAuth device flow, GitHub-only owner setup, model fine-tuning, autonomous tools, live repository mutation by the model, arbitrary URL/model-archive ingestion, multiple NPCs, navigable worlds, keyboard gameplay, mobile-native apps, externally hosted frontend origins by default (except the owner-configured GitHub Pages origin of the exported share site under FR-047, which receives credential-free CORS to the visitor gateway only), distributed replicas, and a separate vector/database service are outside v1. Visitor traffic/view counts, visitor attachments, readiness tests, cost estimates, code signing and macOS installers are outside the 0.4.0 MVP; browser-local microphone input is post-MVP.

## 19. Implementation and release gates

Work follows `IMPLEMENTATION_PLAN.md`, but a milestone is complete only when its mapped acceptance criteria pass. Before v1 release:

- every FR and NFR has at least one automated or documented acceptance result;
- retrieval and bilingual evaluation thresholds pass on a committed, non-secret fixture corpus;
- Phase 2 formal retrieval acceptance runs a candidate container with only the repository fixture, public questions, and production embedding configuration; the reviewed oracle and scoring remain outside the container;
- Docker inspection proves the candidate has no oracle mount or readable oracle path, runs with `--cpus=4 --memory=8g`, and records the image digest, runtime/host provenance, warm-up policy, and raw timing samples;
- formal benchmark booleans are derived from observed provider identity, isolation/resource evidence, repeatability, and thresholds rather than accepted from caller/candidate flags;
- security tests cover all named trust boundaries;
- current Chrome, Firefox, and Safari plus a real GitHub Profile render are manually verified where automation is insufficient;
- Compose installation succeeds from clean documented prerequisites;
- operations, security, sprite, upgrade, and rollback documentation is complete;
- the owner approves any change to this specification and all ADR statuses are consistent.

## 20. Owner approval record

To approve, the project owner should explicitly state that RepoNPC v1 Technical Specification version `0.1.0` is approved. The approving change must update:

- this document's status to `Approved` and record approval date;
- all `Proposed` ADRs adopted by the approval to `Accepted`;
- any owner-requested exceptions before application implementation starts.

**Approved by:** project owner  
**Latest approved amendment:** Owner decisions on 2026-12-25 (visitor/profile layout and removal of Spanish `es` from FR-055, keeping `zh-TW`, `zh-CN`, `en` with no schema/endpoint/error-code changes); prior Technical Specification 0.5.44 / ADR-133 and AC-209 (2026-12-24), flat site export without `.nojekyll` and a Pages check that reads every file; prior Technical Specification 0.5.32 / ADR-122 and AC-196/197 (2026-11-29), approved visitor questions before the site download and a work-only page when nothing can be asked; prior Technical Specification 0.5.31 / ADR-121 and AC-195 (2026-11-28), optional shared role name for contribution suggestions; prior Technical Specification 0.5.30 / ADR-120 and AC-188–AC-194 (2026-11-25), publish description retries, no description deadline and live provider feedback; prior Technical Specification 0.5.29 / ADR-119 and AC-183–AC-187 (2026-11-24), walk gaps in guided setup, analysis progress and visitor declines; prior Technical Specification 0.5.28 / ADR-118 and AC-182 (2026-11-24), GitHub safety reserve 10 and blocked-state explanation; prior Technical Specification 0.5.27 / ADR-117 and AC-179–AC-181 (2026-11-23), local publication GitHub cache and retry display; prior Technical Specification 0.5.26 / ADR-116 and AC-175–AC-178 (2026-11-22), visitor question scope gate; prior Technical Specification 0.5.25 / ADR-115 and AC-172–AC-174 (2026-11-22), open source include default; prior Technical Specification 0.5.24 / ADR-114 and AC-169–AC-171 (2026-11-22), block hosted and native tools in Responses calls; prior Technical Specification 0.5.23 / ADR-113 and AC-166 through AC-168 (2026-11-22), Responses visitor stream compatibility and diagnostics; prior Technical Specification 0.5.19 / ADR-109 and AC-148–AC-153 (2026-11-22), local preparation recovery, guided setup and visitor interaction and display; prior Technical Specification 0.5.18 / ADR-108 and AC-146/147 (2026-11-21), the shared contribution statement is kept across steps and reloads and the profile translation buttons name their languages and report their own result; prior Technical Specification 0.5.17 / ADR-107 and AC-144/145 (2026-11-21), per-project contribution failure guidance, closed private diagnostics and a complete prompt shape example; prior Technical Specification 0.5.16 / ADR-106 and AC-143 (2026-11-21), the contributions step translates a project's role and summary with one button per field whose direction follows the last edit; prior Technical Specification 0.5.15 / ADR-105 and AC-142 (2026-11-20), flagged analysis cards are reviewed by the selected model and dropped one by one; prior Technical Specification 0.5.14 / ADR-104, AC-140 and AC-141 (2026-11-20), first publish describes code and a live preparation activity feed; prior Technical Specification 0.5.13 / ADR-103 and AC-136 (2026-11-20), Simplified Chinese admin chrome and contribution batch retry; prior Technical Specification 0.5.12 / ADR-102 (2026-11-18), owner-set chunk count (default 20), structural refusal and read-only index tools for chat; prior Technical Specification 0.5.11 / ADR-101 (2026-11-17), Cloudflare Workers without an owned domain; prior Technical Specification 0.5.10 / ADR-100 (2026-11-17), Cloudflare Tunnel as an owner-chosen live-chat connection whose visitor address comes from one `CF-Connecting-IP`; prior Technical Specification 0.5.8 / ADR-098 (2026-11-15), per-visitor daily question limit editable in the admin page, an owner-editable overall safety ceiling, recorded provider-reported token usage and optional unit prices; prior Technical Specification 0.5.7 / ADR-094 (2026-11-13), analysis cards raised to at most ten with at most twelve citations each; prior Technical Specification 0.5.6 / ADR-093 (2026-11-12), estimated tokens, independent analysis context, bounded overflow repacking and 200-record safety ceiling; prior Technical Specification 0.5.0 / ADR-079 (2026-11-03), configurable site languages, deterministic zh-CN conversion and es (phase B); prior 0.4.20 / ADR-078 (2026-11-03), language registry, browser-language defaults and one-click profile translation (phase A); prior 0.4.19 / ADR-077 pixel README card; prior 0.4.18 / ADR-076 (2026-11-01), chat timeout 300-default / 600-maximum and output 16,384-default / 32,768-maximum; prior 0.4.17 / ADR-075 adds permanent empty-repository feedback. The prior Technical Specification 0.4.8 / ADR-055 / OR-029 (2026-10-03), reasoning enabled and independently bounded 16,384-token chat/analysis defaults (§4.3/13.3). The prior 0.4.7 / ADR-054 / OR-028 option A encrypted maintenance backup and same-data-directory restore (§11.7) remains in force. The prior 0.4.6 / ADR-053 / OR-027 A1/F0 visitor gateway freeze remains in force. Local implementation evidence is distinct from external and release acceptance; older notes retain their historical state.
**Earlier amendment:** Technical Specification 0.4.5 / ADR-052 (2026-09-27): official bge-m3 source pin, R08/R11/R12-B minimal closure and the admin maintenance page (FR-049, FR-053, AC-076–AC-079); not implemented. Previous: 0.4.4 / ADR-051 (2026-09-26): simple chat interface, owner-selected fixed colour schemes with light/dark mode and a visitor light/dark toggle; only the NPC follows the character; the owner image is optional and shown in the welcome hero (FR-047/050/051/052, §12.3, AC-068, AC-072–AC-075); not implemented. Previous: 0.4.3 / ADR-050 revised (2026-09-26): templates are colour schemes only (no drawn backdrops); owner background image with private drafts and a realistic visitor-page preview (FR-051/052, §12.3, AC-074–AC-075); not implemented. Previous: 0.4.2 / ADR-050 (2026-09-26): owner-selectable scene templates as registry data. Earlier: 0.4.1 / ADR-049 (2026-09-26): character-driven visitor scene derived from the canonical sheet, with owner overrides and AA contrast solver (FR-050, §12.3, AC-072–AC-073); not implemented. Previous: 0.4.0 / ADR-048 approved 2026-09-26: envelope v2 segment answers, `PARTICIPATION` evidence, coverage check and reviewed FAQ, MVP live chat through an exported GitHub Pages site plus the Tailscale Funnel visitor gateway, Windows PyInstaller/Inno Setup installer, built-in `bge-m3` embedding default and owner-only model guidance (§2.10 and the completion direction contract). Not implemented yet; no acceptance evidence exists. Earlier: 0.3.9 / ADR-046 local publication (2026-09-22); 0.3.1 / ADR-038 controlled analysis recovery (2026-09-17). Same-round retry now requires remaining persisted attempts and active time; exhausted failed items may create an explicit idempotent successor round pinned to their source commit, policy and frozen pair. Migration 26 adds secret-free lineage/failure-stage diagnostics; migration 27 preserves source consumption and bounded request bindings across cleanup. Terminal clocks and `completed_with_errors` behavior are stable across API, SSE and UI. ADR-037 flexible budgets and all earlier amendments remain in force. This correction does not establish full v1 or live-provider acceptance.
**Approved on:** 2026-08-10; Phase 2 closure amendment approved 2026-08-11; first-owner onboarding, personal-deployment convenience, and guided-onboarding amendments approved 2026-08-14; vLLM provider-preset amendment approved 2026-08-15; GitHub identity/connection and bounded batch-analysis amendments approved 2026-08-16; OAuth setup-guidance UX and ENGD-001/002/003/006 amendments approved 2026-08-30; passwordless loopback launch and connection-only GitHub amendment approved 2026-09-04; GitHub OAuth/public-read PAT retirement approved 2026-09-08; provider-neutral model setup approved 2026-09-09; model-first guided workflow approved 2026-09-10; environment-connection editing/deletion approved 2026-09-12; connection rebinding and authenticated session resume approved 2026-09-13; flexible analysis budgets approved 2026-09-14; controlled successor analysis recovery approved 2026-09-17; local publication approved 2026-09-22; completion direction approved 2026-09-26
**Approval scope:** Technical Specification 0.1.0 and OR-001 through OR-007, version 0.1.1 Phase 2 closure decisions recorded in ADR-015, version 0.1.2 first-owner onboarding recorded in OR-008/ADR-016, version 0.1.3 loopback local-launcher defaults recorded in OR-009/ADR-017, version 0.1.4 guided onboarding recorded in OR-010/ADR-018, version 0.1.5 vLLM provider preset recorded in OR-011/ADR-019, historical version 0.1.6 GitHub identity/public-read connection recorded in OR-012/ADR-020, version 0.1.7 immutable public-repository resolver and durable batch analysis authorized by the owner on 2026-08-16 and recorded in ADR-021, historical version 0.1.8 OAuth setup-guidance UX recorded in ADR-022, version 0.1.9 external embedding profiles, deployment-aware password/private admin topology, local-first recovery, and bounded operations CLI recorded in ADR-023 through ADR-026, version 0.2.0 passwordless loopback launch plus connection-only GitHub recorded in ENGD-008/ADR-027, and version 0.2.1 OAuth/public-read PAT retirement plus anonymous REST resolution recorded in ENGD-009/ADR-028. The owner requested an MVP delivery phase; this is a sequencing decision and does not reduce the complete v1 scope except for the explicitly retired OAuth/public-read PAT capability.

### Chat probe parse diagnostics correction (2026-09-12)

For FR-038/040 and AC-054/055/057, chat probes use the selected provider's configured `max_output_tokens` capability instead of a separate 32-token constant. They make one bounded provider call with one 60-second total deadline (ADR-074). Under ADR-055, bounded Ollama capability preparation consumes that same outer deadline; generation receives only the remaining time. RepoNPC does not issue a second generation request, activate, retry another model, or switch providers implicitly. The output defaults/ceiling are amended in §4.3; no new configuration field is added.

When an HTTP 200 chat response fails an adapter parse check, `PROVIDER_INVALID_RESPONSE` remains the failure code. The existing authenticated `last_error_message` may additionally contain a fixed application-owned diagnostic prefixed `RepoNPC response check:`. These diagnostics identify JSON/envelope/message/content/termination/usage/id checks and output-limit termination, never arbitrary response values. They are not upstream error quotations or inferred HTTP explanations. Existing HTTP failure messages retain their original language and redaction behavior. Partial or empty output with an observed `length` termination fails the probe with the output-limit diagnostic. Old records cannot recover a discarded parse reason and need explicit retesting. See `docs/CHAT_PROBE_RESPONSE_CHECKS_2026-09-12.md` for evidence and scope.
