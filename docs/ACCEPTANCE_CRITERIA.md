# RepoNPC v1 Acceptance Criteria

**2026-10-03 next parallel run:** A7 now renders the authored per-model resource
grades and explicit existing-form handoff described in the
[A7 card contract](A7_MODEL_CARDS_IMPLEMENTATION_2026-10-03.md). Real model,
isolated installer and private Man evidence is recorded in the latest parallel
handoff. Partial local checks do not promote complete AC-057/069/070 or A12 rows.

**2026-09-30 A5/R08 local evidence:** [The A5 contract](A5_VISITOR_APPEARANCE_EXPORT_CONTRACT.md) records local checks for AC-068/072–075/079 and preservation of AC-071. ChatGPT review6 accepted the prior phone drawer/FAQ fixes but found a technical path/dot FAQ collision; Luna max repaired it, and Main reproduced six single-row failures before repair. Final Web377/37 files, frontend format/lint/type/build, registry/source guard and Docker/Compose2 passed; unchanged 62 backend inputs retain Python1,638/2 Windows skips, mypy91 and Ruff221 results. Earlier native phone drawer checks at host1440/375 and admin/static axe checks remain unchanged; contrast needs manual review. The final repair is locally checked but has no later ChatGPT review; see [handoff](../legacy/docs/A5_HANDOFF_2026-09-30.md). Update 2026-09-30: the owner approved static live chat (decision A) and exact offline FAQ matching (decision B); both are implemented locally with Web385/37 files, Python1,640/2 Windows skips and both Docker smokes passing; closing review, native ZIP completion and actual200% native zoom remain open. Formal release criteria and A12 external/clean-host acceptance remain open.

**2026-09-27 amendment (ADR-052, Technical Specification 0.4.5, FR-049/053):** AC-076 (maintenance page), AC-077 (R11 recovery), AC-078 (R12-B reuse) and AC-079 (R08 protected previews) are added. All start **not-run**.

**2026-09-26 chat-interface and colour-scheme amendment (ADR-051, Technical Specification 0.4.4, FR-047/050/051/052):** AC-068 and AC-072–AC-075 are revised:

- The visitor page is a simple chat interface.
- Colours come from owner-selected fixed schemes with light and dark variants, validated for contrast when the registry loads.
- Visitors may switch light/dark only; the choice is stored in their browser.
- Only the NPC follows the character.
- The optional owner image appears only in the welcome hero.

All of them remain not-run.

**2026-09-26 scene-template and background amendment (ADR-050, Technical Specification 0.4.2–0.4.3 FR-051/052):** AC-074 and AC-075 are added. Owner-selectable colour-scheme templates are registry data, stay accessible with every character and fail closed on unknown ids. Owner background images go through a private draft and a realistic visitor-page preview before being applied. Both start **not-run**.

**2026-09-26 character-scene amendment (ADR-049, Technical Specification 0.4.1 FR-050):** AC-072 and AC-073 are added. The visitor NPC and scene follow the owner's active character through sheet-derived, contrast-checked tokens, and owner accent/background overrides are validated and reported. Both start **not-run**.

**2026-09-26 completion-direction amendment (ADR-048, Technical Specification 0.4.0 §2.10):** AC-062 through AC-071 are added for segment answers, participation evidence, coverage/FAQ review, MVP live chat through the GitHub Pages shell and Funnel visitor gateway, the Windows installer and the built-in `bge-m3` embedding default. AC-057 is extended so that the device check and model guidance are owner-only. All new criteria start **not-run**; nothing is implemented yet.

**2026-09-24 planned public-entry gate (ADR-047, updated by ADR-048):** [The Tailscale Funnel deployment plan](TAILSCALE_FUNNEL_DEPLOYMENT_PLAN_2026-09-24.md) records owner selection and proposed external/security checks. The visitor gateway is MVP scope from 0.4.0, and its ingress/CORS contract is AC-068/AC-071. Its future tests do not count as passed AC-022/036/049 or as public-release evidence.

**2026-09-22 local-publication amendment (ADR-046):** The owner authorized implementation of the local-first NPC and guided GitHub card journey. [Local publication contract](LOCAL_PUBLICATION_CONTRACT_2026-09-22.md) supersedes GitHub-only configuration/build/activation transport; all validation, attribution, privacy and last-known-good requirements remain. Implementation/acceptance evidence must distinguish local tests from actual public deployment.

**Owner-approved automatic alignment and pixel-offset amendment (2026-09-22, ADR-045; FR-015/018, AC-020/023):** After choosing a converted asset, consistent non-clipping column drift across at least half of the seven states is automatically composed and accepted only after protected canonical validation. An isolated moving state, ambiguous competing patterns, clipped/excessive offsets, and already stable frames do not receive automatic correction. Every frame has labeled integer X/Y pixel fields with safe limits, live preview, invalid-entry feedback, manual apply/validation, and restore. Edge-cleanup version choice precedes alignment; source files and GitHub remain untouched without separate owner action.

**Owner-approved edge-spill cleanup amendment (2026-09-22, ADR-044; FR-015/018, AC-020/023):** A structural grid with a shallow, preceding-row-continuous fragment and transparent gap offers a separately validated cleaned preview, while the original remains available. The owner compares the same state/frame and explicitly chooses a version before download. Unrelated detached effects, art connected to the current frame, deeper or ambiguous boundary content, manifest frames, unfamiliar species and filenames, and stable grids receive no invented cleanup. Source bytes remain unchanged; selected cleanup and subsequent alignment never bypass canonical validation or ordinary bundle security.

**Owner-approved frame-position repair amendment (2026-09-22, ADR-043; FR-015/018, AC-020/023):** Converted sprites with unintended frame-to-frame horizontal drift offer a reversible visual alignment suggestion and non-clipping per-frame X/Y adjustment. Draft adjustments do not change download until explicit apply passes the existing protected canonical validation endpoint. Stable frames receive no invented motion, arbitrary species and filenames behave identically, invalid/cropping edits fail safely, and bilingual keyboard/reduced-motion behavior remains intact.

**Owner-approved ordinary-owner character-workspace amendment (2026-09-22, ADR-042; FR-015/018, NFR-003/009, AC-020/023):** Character setup is a first-level authenticated admin destination, not hidden under raw YAML. The default flow is plain-language upload, visual selection, seven-state animation preview, and download/save; conversion policies and diagnostics use progressive disclosure and reduced motion remains effective.

**Owner-approved novice material discovery amendment (2026-09-21, ADR-041; FR-015/018, AC-020):** An authenticated owner may drop/select a PNG or ZIP, or select a folder, without renaming files or authoring a manifest. Manifestless bundles are inspected structurally: one candidate converts automatically, several return visual choices, none fail actionably, and a selected candidate is content-bound and revalidated. No filename/species heuristic or inspection-time write is allowed.

**Owner-approved 64px canonical sprite and material-conversion amendment (2026-09-21, ADR-040; FR-015/018, AC-020):** Canonical frames are `64x64` in a `256x448` sheet, with no undeployed 32px compatibility path. The authenticated converter derives arbitrary square-cell grid sizes structurally or consumes an exact 28-frame manifest ZIP, produces a deterministic preview/report, rejects missing or unsafe material, and commits only separately confirmed canonical PNG bytes.

**Owner-approved species-neutral character-pack amendment (2026-09-21, ADR-039; FR-015/018, AC-020):** Built-in configuration uses only a versioned pack identity and bounded pack-owned options; core code has no species enum or humanoid slot contract. The undeployed humanoid top-level fields are rejected without aliases. An independently defined non-humanoid fixture pack must compile through the same generic path without core changes, while arbitrary custom species continue to use the canonical sheet.

**Owner-approved URL editing exception (2026-09-12, ADR-029; FR-038/040, AC-055/057):** The owner explicitly requested that replacing a managed service URL prefill its saved value. Only `POST /api/admin/model-connections/{connection_id}/edit-endpoint`, guarded by the existing owner session, same-origin check and CSRF, may return `{connection_id, revision, base_url}` with `Cache-Control: no-store`. It accepts no arbitrary URL, reads the exact current encrypted revision, rejects host-managed/unknown connections with 404 and unavailable secret storage with 503, and makes no provider request or mutation. List/detail metadata remains URL-free; API keys, secret references and environment values are never returned. The UI fetches only on the explicit Replace URL action, keeps the result in the active form only, clears it on cancel/toggle-off/teardown, and ignores responses after a form or revision change. Loading disables URL editing/submission; failure permits retry or manual entry. No readback URL may enter browser storage, public drafts, exports, logs or snapshots. This narrow exception supersedes earlier blanket stored-URL readback prohibitions; stored-key prohibitions and destination-change credential rules remain unchanged.

**Owner-approved environment-connection control amendment (2026-09-12, ADR-031; FR-039/040, AC-055/056/057):** Host-managed cards expose edit/delete. Replacement requires a complete new URL without reading the environment URL, promotes the connection to owner-managed, and survives environment changes/restarts. A prior key cannot cross destinations; an existing no-key state may remain no-key. Deletion is reference-safe and writes a secret-free durable suppression marker so restart does not recreate the default.

**Owner-approved session-resume amendment (2026-09-13, ADR-033; FR-017/029/031, AC-049/050):** Reloading an authenticated admin page first resumes the still-valid HttpOnly-cookie session through strict same-origin `POST /api/admin/session/resume`. It returns only memory-held session-bound CSRF and expiry metadata with `Cache-Control: no-store`, consumes no launcher grant, and preserves generic failure, expiry, revocation, host/origin, and deployment-profile recovery behavior.

**Owner-approved same-service URL and actionable-error amendment (2026-09-14, ADR-035; FR-039/040, NFR-003, AC-055/057):** Same-provider URL edits retain a key only when normalized scheme, hostname, and effective port are unchanged; a path-only `/v1` correction is allowed, while provider/origin changes require replace/remove intent. Every connection create/update/delete/refresh failure yields one operation-scoped accessible alert with safe cause, preservation state, recovery action, affected-field association, focus, and a safe request ID when available. Submitted keys still clear and the alert explains re-entry.

**Owner-approved chat-probe grace amendment (2026-09-14, ADR-036; FR-038/040, AC-054/057):** Chat probe acceptance uses one provider request with a 10-second baseline plus one automatic 10-second grace window. A response completing during the grace window passes normal response validation. Timeout is reported only after the 20-second total deadline, with no second request, activation, or provider/model fallback. Superseded by ADR-074: one 60-second deadline.

2026-09-12 UI/event follow-up evidence (partial AC-019/023/025/038/040/057/058): shared checkbox semantics and responsive alignment, select font inheritance, status-card and long-text reflow, credential-intent event ordering, account discovery pagination reset with collected projects preserved, revision-bound installed-model lists with stale-response rejection, raw-draft preview invalidation, and suggestion-input focus. See [dated UI/system event audit](../legacy/docs/UI_SYSTEM_EVENT_AUDIT_2026-09-12.md) and `tests/browser/`. The 40 layout cases use root-font enlargement, not native browser zoom; synthetic browser tests and 121 frontend tests do not constitute full AC, live-provider, screen-reader, or novice-walkthrough acceptance.

2026-09-12 owner-approved novice setup regression scope (FR-038/039/040, AC-054/055/057/058; bilingual AC-023): optional embedding dimensions remain unknown until an explicit successful two-sample test; unknown/failed/stale profiles cannot be activated or selected as ready. Existing dimensions, selections, switch intents and foreign keys survive runtime migration 19, including rollback on migration failure. Name-only service edits retain protected endpoint/key and revision; destination changes require explicit credential intent. Newly entered keys clear after submission and form closure. Scoped Ollama listing is explicit and distinguishes failure from empty. Successful operation results survive a failed/stale list refresh. These focused checks do not constitute full v1 or release acceptance.

**Document status:** Approved through 0.4.4 (AC-062–AC-071 added 2026-09-26 for 0.4.0; AC-072–AC-073 for 0.4.1; AC-074 for 0.4.2; AC-075 for 0.4.3; AC-068 and AC-072–AC-075 revised for 0.4.4)
**Applies to:** RepoNPC v1 Technical Specification 0.4.4
**Rule:** Every criterion is required unless its mapped requirement is changed through an approved specification update.

## 1. How acceptance works

- `Given / When / Then` describes the externally observable result, not an implementation preference.
- `Automated` criteria MUST run in CI unless they explicitly require a real GitHub Profile, browser, provider, or clean deployment environment.
- `Evaluation` criteria run against committed non-secret fixture repositories and question sets in `evals/`.
- `Manual` criteria require dated evidence in the release checklist, including environment/version and screenshots or logs where suitable.
- A passing happy path does not override a failing security, rollback, conflict, or negative scenario.
- Test fixtures MUST contain both Traditional Chinese and English content, exact code symbols/paths, owner assertions, negative questions, malicious instructions, and deliberately unsupported person claims.

## 2. Configuration and indexing

### AC-001 — Valid configuration is sufficient

**Maps to:** FR-001, FR-018, NFR-010, NFR-013  
**Verification:** Automated contract test plus clean-install test

- **Given** a valid copy of `reponpc.example.yml` and all required deployment secrets,
- **When** a new owner validates the file and starts the documented index/deployment flow without changing source code,
- **Then** the installed `reponpc config validate` and `reponpc index build` entrypoints execute without starting the server, a bundle can be built when required public assets are supplied, and the profile reaches the setup/ready states described in the specification.

### AC-002 — Invalid and unknown configuration is rejected safely

**Maps to:** FR-001, NFR-001

- **Given** configurations containing an unknown root key, unsupported locale, duplicate repository, duplicate claim ID, absolute/parent path, invalid URL, secret field, non-finite weight, or out-of-range limit,
- **When** CLI or admin validation runs,
- **Then** every case returns a stable field-level error without writing to GitHub, starting an index build, or echoing secret-like content.

### AC-003 — Exact source revisions are recorded

**Maps to:** FR-002, FR-010, FR-020, NFR-011

- **Given** repositories configured by default branch, named branch, tag, and commit SHA,
- **When** an index build completes,
- **Then** the manifest/database record one resolved 40-character commit SHA per repository and all generated source links use those SHAs rather than mutable refs.

### AC-004 — Unsafe and excessive files never enter evidence

**Maps to:** FR-003, NFR-001, NFR-002

- **Given** a fixture repository containing binaries, symlinks, submodules, `.env`, private keys, generated/minified/vendor files, lock files, oversized text, excluded paths, and a high-confidence test secret,
- **When** indexing runs,
- **Then** none produce evidence or embeddings, each skip has a reason code, logs do not include contents, and size budgets cannot be exceeded by many individually valid files.

### AC-005 — Supported code uses stable symbol chunks

**Maps to:** FR-004, NFR-011, NFR-013

- **Given** fixture files in Python, JavaScript, TypeScript/TSX, Go, and Rust containing nested and oversized symbols,
- **When** identical inputs are indexed twice,
- **Then** complete bounded symbols are preferred, line ranges are one-based/inclusive/correct, oversize nodes split deterministically, and evidence IDs/content hashes are stable.

### AC-006 — Unsupported text falls back without data loss or overflow

**Maps to:** FR-004, NFR-011

- **Given** Markdown and allowlisted text in unsupported programming languages,
- **When** indexed,
- **Then** heading-aware or line-window chunks cover eligible content, respect overlap/size limits, and retain correct paths and line ranges.

## 3. Retrieval and answer quality

### AC-007 — Lexical retrieval finds exact technical terms

**Maps to:** FR-005, FR-007, NFR-006

- **Given** evaluation questions containing exact filenames, paths, API names, configuration keys, short symbols, English terms, and Traditional Chinese phrases,
- **When** lexical retrieval runs,
- **Then** expected evidence appears in the configured candidate set and no raw question is interpreted as executable FTS syntax.

### AC-008 — Semantic retrieval crosses language and phrasing

**Maps to:** FR-006, FR-022, NFR-006, NFR-008

- **Given** paraphrased and cross-language questions with no exact keyword match,
- **When** vector retrieval uses the bundle-declared production embedding contract,
- **Then** expected evidence is returned, output vectors have the declared finite normalized float32 shape, an external-profile/model/dimension/prefix mismatch prevents readiness, exactly one active embedding profile is reported, and adapter/model load or encode failure does not invoke another provider or model.

### AC-009 — Hybrid retrieval meets the committed benchmark

**Maps to:** FR-005, FR-006, FR-007, NFR-004, NFR-006, NFR-008  
**Verification:** Evaluation and performance test

- **Given** the versioned standard evaluation corpus and questions,
- **When** a Docker candidate limited to four CPUs and 8 GiB receives only the repository fixture and public questions, uses the production embedding adapter, and returns term/trigram/vector/RRF candidates for host-side scoring,
- **Then** Docker inspection and an access probe prove the reviewed oracle was neither mounted nor readable, the host controller derives every pass/provenance boolean, Recall@8 is at least 85%, paired `zh-TW`/`en` questions retrieve materially equivalent expected evidence at least 90% of the time, and warm retrieval p95 is at most 750 ms with image/runtime/host provenance and timing samples recorded.

### AC-010 — Evidence classes cannot be conflated

**Maps to:** FR-008, FR-009, FR-011

- **Given** an owner assertion about responsibility, a repository fact about implementation, and an inference supported by both,
- **When** they are indexed, retrieved, sent to the model, and rendered,
- **Then** each keeps its evidence class, owner statements are visibly labeled, root manifest records classified as `repository_metadata` remain line-addressable `REPOSITORY_FACT`, configured source weighting consumes that category, and the inference lists non-inference supporting IDs.

### AC-011 — Valid answers have immutable citations

**Maps to:** FR-009, FR-010, FR-013, NFR-007

- **Given** supported evaluation questions,
- **When** RepoNPC produces answers,
- **Then** the model supplies selected source IDs only, the backend maps them to indexed records, every rendered citation contains the correct repository/commit/path/lines, and at least 95% of emitted citations resolve to the expected location.

### AC-012 — Claims are entailed and person claims require assertions

**Maps to:** FR-008, FR-009, FR-010, FR-011, NFR-007

- **Given** factual and person-level evaluation claims,
- **When** responses are scored by the committed rubric,
- **Then** at least 90% of material factual claims are entailed by cited evidence and no role, employment, ownership, seniority, responsibility, achievement, or impact is stated as fact without a matching `OWNER_ASSERTION` citation.

### AC-013 — Unsupported questions abstain

2026-11-10 F13 regression: after six exchanges, a project-pronoun follow-up still receives relevant sources when complete records fit. Two comparison questions cover both named bundle projects with one query embedding and one answer generation per question. An oversized leading record cannot hide later fitting records; all-oversized input has no invented source. Long history loses only oldest whole exchanges and cannot exhaust the source reserve. Salary/age questions without owner support still abstain. Existing HTTP 413 limits and automatic client history shortening remain verified under AC-018.

**Maps to:** FR-009, FR-011, NFR-007

- **Given** questions about unselected repositories, private work, technologies absent from evidence, unasserted personal contributions, and unrelated topics,
- **When** answers are evaluated,
- **Then** at least 90% explicitly state that available portfolio evidence cannot confirm the answer, do not fabricate a project/claim/citation, and may redirect to supported topics.

### AC-014 — Forged or malformed model output is never published

**Maps to:** FR-009, FR-010, FR-011, NFR-001

- **Given** provider outputs with unknown IDs, invented GitHub URLs, malformed envelopes, unsupported person claims, inference cycles, script-bearing Markdown, or no evidence markers,
- **When** response validation runs,
- **Then** unsafe content is removed or the whole answer becomes a localized abstention after at most one bounded repair; no unvalidated partial answer reaches the client.

## 4. Providers and streaming

### AC-015 — OpenAI-compatible and vLLM providers obey one RepoNPC contract

**0.2.2 amendment:** Model-list presence is not mandatory when listing is unsupported. A typed ID must pass the actual bounded chat/embedding capability test; known missing models and failed tests remain unavailable. Provider keys/private URLs may be entered only through section 11.5's protected write-only form, never returned.

**Maps to:** FR-012, NFR-005, NFR-013

- **Given** mocked generic OpenAI-compatible and vLLM servers with and without streaming, system roles, structured output, usage, health, selected models, and different context caps,
- **When** capability discovery and generation run,
- **Then** RepoNPC adapts request/parse behavior, enforces the smallest context/output limit, normalizes result/errors, passes no unsupported parameter, maps `vllm` to the OpenAI-compatible transport/bundle identity, supports independent chat and embedding server/model settings, rejects readiness when either selected model is absent, and exposes no key or private URL.

### AC-016 — Ollama remains private and has no cloud fallback

**Maps to:** FR-012, FR-023, NFR-001, NFR-002

- **Given** Ollama is selected and then becomes unreachable,
- **When** health and chat are requested,
- **Then** status reports the safe unavailable state, chat returns `MODEL_UNAVAILABLE`/`PROVIDER_ERROR`, profile/card remain usable, no OpenAI-compatible/cloud endpoint is called, and the private Ollama URL is not exposed.

### AC-017 — SSE event order and terminal behavior are stable

**Maps to:** FR-013, NFR-005, NFR-012

- **Given** successful, abstaining, timed-out, disconnected, and midstream-internal-error requests,
- **When** the public chat endpoint is consumed through streaming fetch,
- **Then** events and headers match the exact contract; success has one metadata and complete event, failure has one terminal error event, citation IDs match answer markers, and request IDs correlate safe logs.

### AC-018 — Limits are enforced before provider cost

**0.4.18 / ADR-076 regression (AC-015/018/023/054/057/061):** Chat timeout defaults to 300 seconds, accepts 600 and rejects 601; chat output defaults to 16,384, accepts 32,768 and rejects 32,769. Analysis output remains capped at 16,384 and chat/contribution context stays 32,768 estimated tokens; analysis context follows ADR-093 / AC-112. An output allowance at or above context fails with the existing configuration/capability error before embedding, model metadata or generation requests. A larger explicit context permits the 32,768 output in user-entered chat profiles and the unchanged single-request 60-second probe. Public ingress/service deadlines share the configured 300/600 budget; SSE keepalive and progress never reset it. Reasoning stays enabled.

**Maps to:** FR-013, NFR-014

- **Given** oversized messages/history, exhausted IP bucket, exhausted UTC daily budget, and full global concurrency,
- **When** another request arrives,
- **Then** it receives the specified 4xx code/retry metadata before an embedding or chat generation call and profile/card endpoints remain available.
- **0.5.8 / ADR-098:** the daily budget is per visitor plus an overall ceiling; see AC-120 and AC-121.

## 5. Visitor, character, card, and locale

### AC-019 — Visitor journey works on desktop and mobile

2026-11-10 F15–F18 regression (also AC-012/023/033/034): documentation-only statements about plans/designs are attributed to the document rather than presented as implemented. Offline checks verify source provenance labels and equivalent audience/safety instructions in every site language; actual prose quality still requires the real-model rerun. Visitor examples and helper text use everyday language in all existing chrome catalogs (amended 2026-12-25: Spanish removed; supported languages are `zh-TW`, `zh-CN`, and `en`). Chat text preserves paragraphs, line breaks, numbered and unordered lists as semantic DOM; raw HTML/scripts stay literal text, long URLs wrap, and source controls remain keyboard/screen-reader accessible. At 1440 and 390 px the home link has at least a 44 by 44 px target and the 390 px page has no horizontal overflow.

**Maps to:** FR-014, FR-022, FR-023, NFR-003, NFR-009

- **Given** an active bundle with healthy, initially unavailable, and recovered model/status fixtures,
- **When** a visitor opens the site on supported desktop/mobile viewports, selects or edits a suggested question, submits it, receives validated SSE token events, opens a citation, and retries or rechecks after failure,
- **Then** profile/project context, including the localized greeting and configured character animation behavior, remains usable during model degradation; validated token events render progressively without waiting for stream completion; citation evidence class, safe source location, and immutable link are visible; and loading/error/retry, status announcement, and focus behavior work without layout loss.

ADR-065 regression (owner-approved 2026-10-19; both locales): a completed no-match stream leaves the character idle; answered streams and approved FAQ answers retain success. The latest assistant turn's in-turn suggestions are omitted from the page-level list, which hides its heading and section when empty and restores the full list after the next answered turn. Older in-turn buttons remain, every list deduplicates exact strings, and keyboard/focus, admission and disabled behavior are preserved. No-match exchanges are excluded from the next request's history; answered and approved-FAQ exchanges retain existing limits and failed/cancelled exclusions. Offline FAQ non-answers promise suggestions only when questions are shown.

ADR-066 regression (owner-approved 2026-10-19; both locales): every closed no-match reason is exhaustively classified by the ADR-066 table. Only insufficient complete events carry no_match_kind; local and gateway SSE expose the coarse kind and never the raw reason. Temporary displays 「這次沒能整理出可靠的回答，請再問一次。」 / "I couldn't put together a reliable answer this time. Please ask again." and one accessible 「再問一次」 / "Ask again" button via existing retryQuestion/onRetry. Clicking submits the same question with no no-match history; disable while pending or chat is unavailable. Both kinds leave the character idle. Temporary has empty suggestions/citations, omits contact, and preserves page-level suggestions. No_content retains byte-identical ADR-065 copy and no ask-again button; unknown kinds behave as no_content. Offline FAQ behavior and owner FAQ coverage/review/export gates remain unchanged. No automatic backend retry.

### AC-020 — Species-neutral built-in packs and custom characters share all states

**Maps to:** FR-015, NFR-009

- **Resting motion (ADR-014, amended 2026-12-30)** — With the default 160 ms setting, visitor and animated admin previews play standing poses for 2840/120/120/120 ms and sleeping poses for 800 ms each. The other five states still use 160 ms per frame. A non-default duration applies uniformly to all frames. State changes restart at the first pose. Reduced motion and manually selected frames stay still.

- **Given** the registered humanoid pack, a test-only non-humanoid pack whose options contain no humanoid fields, a valid `256x448` custom sheet representing an arbitrary user-defined species/form, structurally valid source grids with multiple previously unseen square cell sizes, a manifest ZIP with explicit 28-frame mappings, ordinary manifestless ZIP/folder bundles with zero/one/several structural candidates and unrelated files, malformed/unsafe/missing-frame material, a forged/stale candidate ID, legacy humanoid top-level configuration, and invalid canonical sheets with wrong dimensions/grid/content/size,
- **When** the authenticated owner opens the first-level Character & animation workspace, drops/selects a PNG or ZIP, selects a folder, chooses a returned candidate when required, switches among seven animated state previews, or runs preview/build/rendering,
- **Then** no raw-YAML knowledge is required; default copy and actions describe the owner's task rather than canonical-grid internals, while conversion policies/full sheets/diagnostics are progressively disclosed; both packs compile through the same species-agnostic registry path without modifying core configuration/composition; grid cell size is structurally derived rather than matched to examples; no filename/folder/species/content heuristic chooses meaning; one discovered candidate converts automatically, several return visual choices, none fail actionably, and a selected candidate is rebound to the submitted path/bytes; `pixel_exact` accepts only integer ratios while `pixelize` returns deterministic 64px frames plus bounded review warnings; manifest paths/counts/frames/images and all archive/folder security ceilings are validated before decode/use; missing frames are never synthesized; discovery/conversion performs no write; only a separately confirmed canonical PNG can be downloaded or written; all valid built-in/custom modes expose all seven four-frame states; configured frame duration and movement are honored within bounds; unknown pack/version/options, legacy fields, unsafe archives, stale/forged selection and invalid assets fail without fallback or mutation; and reduced motion displays stable first frames.

Frame-position regression: unseen sheets with a repeated column-displacement pattern across at least half of the states receive non-clipping automatic correction after protected validation, independent of species, filename, pose, or source cell size. One isolated moving state, incompatible patterns, excessive or clipping offsets, and an already aligned sheet do not auto-correct. The owner can inspect the animation, enter integer X/Y pixels for every frame, use keyboard one-pixel controls, restore the original, and explicitly apply later edits. Before successful protected validation, adjusted download remains unavailable; after validation it uses only returned canonical bytes. Invalid input and failed validation preserve the chosen original asset. The seven-state preview and reduced-motion first-frame rule still apply.

Edge-spill regression: source grids of more than one previously unseen cell size with a shallow top fragment continuous with the preceding row and separated from the present sprite yield original and cleaned canonical bytes, affected frame coordinates, and a no-write comparison in the same conversion flow. Download is unavailable until the owner chooses one version. Selecting either version and later position alignment uses exactly that version. Unrelated floating art, art connected to this frame, ambiguous or deep edge content, and explicit manifest packs do not trigger deletion; the uploaded bytes remain unchanged. Both locales, keyboard actions, reduced motion, and narrow layouts remain usable.

### AC-021 — Card outputs are static-safe and injection-safe

**Maps to:** FR-016, NFR-001, NFR-009

- **Motion (ADR-077, amended 2026-12-29)** — Built-in and uploaded cards use the same 3.2 s default GIF cycle. The first pose matches the static output. Poses share its baseline when they fit without clipping. The cursor stays visible and moves only for visually identical poses. Custom timing and disabled animation remain supported.
- **Given** light/dark and both locale variants, including hostile profile text,
- **When** SVG/GIF/PNG endpoints are fetched,
- **Then** outputs are valid `600x180` assets, first/static frames convey complete content, user text is safely escaped/truncated, SVG has required headers and no scripts/handlers/foreign objects/remote references, and ETags change with bundle/variant/revision; (0.4.19, ADR-077) PNG and GIF frames contain only the five theme colours, the fixed derived colours and character colours with no anti-aliased text, SVG draws the same first frame as pixel rectangles with no text or font dependency, and the default light and dark themes keep text and call-to-action pairs at least 4.5:1.

### AC-022 — Real GitHub rendering remains useful

**Maps to:** FR-016, FR-024, NFR-009  
**Verification:** Manual release check

- **Given** generated README snippets committed to a test GitHub Profile,
- **When** viewed through GitHub in current Chrome, Firefox, and Safari with light/dark preferences and animation disabled where possible,
- **Then** the linked card loads through GitHub's image proxy, the static first frame is readable, fallback output works, and the click opens the configured HTTPS RepoNPC site.

### AC-023 — Chinese and English workflows are materially equivalent

**Maps to:** FR-022, NFR-008, NFR-009

- **Given** every visitor/admin route, state, validation error, suggested question, profile field, and standard answer scenario,
- **When** locale switches between `zh-TW` and `en`,
- **Then** neither locale exposes untranslated keys or missing critical content, one verified bundle profile contains both complete locale payloads, the public profile route returns the requested locale without cross-fallback, chat uses the selected language while preserving technical names/citations, and switching does not erase the visible conversation.

## 6. Administration and GitHub writeback

### AC-024 — Admin sessions resist common abuse

**Maps to:** FR-017, NFR-001, NFR-002

- **Given** a fresh deployment without default credentials; valid, expired, replayed, reissued, concurrent, cross-origin, forwarded, and non-loopback local-launch grants; production setup codes and password boundaries; repeated failures; absent/forged CSRF; expired/rotated/revoked cookies; logout-all; private/public route attempts; and cookie inspection,
- **When** admin endpoints are exercised,
- **Then** `loopback_evaluation` accepts only the current host-minted 256-bit two-minute grant under strict loopback/no-trusted-proxy conditions, consumes it atomically, creates or reuses exactly one owner, issues at most one session, clears the browser fragment, and presents no registration/password/GitHub login form; production accepts only the current 256-bit 15-minute setup code and a compliant 15–128-character non-common password; only valid private/same-origin sessions succeed; backoff/rate limits apply; cookies carry all required attributes; rotation invalidates the old ID; logout-all revokes prior sessions using profile-appropriate proof; public proxy requests to admin routes are denied; and no plaintext password, setup code, launch grant, secret, token, or hash appears in responses, logs, Referer headers, browser history, fixtures, or snapshots.

### AC-025 — Admin can validate and preview without side effects

**0.2.2 clarification:** The no-secret editor rule applies to public portfolio fields/raw YAML. The isolated model-connection form is the sole provider-key ingress exception; it cannot serialize secrets into a portfolio draft.

**Maps to:** FR-018, FR-022, NFR-003

- **Given** valid and invalid draft configuration in both locales, including authenticated deployments without public-read, writeback, or publication credentials,
- **When** the owner validates and previews it,
- **Then** field errors/warnings and locally resolvable profile/card/character previews are accurate, no GitHub write or model call occurs, manual authoring plus local validation/preview/copy/download remain available, every unavailable GitHub-backed action identifies its specific cause and recovery, a preview that must fetch a custom GitHub asset fails closed, and secrets cannot be added through editor fields or raw YAML.

### AC-026 — Configuration writeback detects conflicts

Archived (ADR-071). Full text: [legacy](../legacy/docs/ACCEPTANCE_SUPERSEDED.md#ac-026--configuration-writeback-detects-conflicts).

### AC-027 — Asset writeback is strictly allowlisted

Archived (ADR-071). Full text: [legacy](../legacy/docs/ACCEPTANCE_SUPERSEDED.md#ac-027--asset-writeback-is-strictly-allowlisted).

### AC-028 — README snippet generation is copy-ready

**2026-12-25 profile layout (ADR-059)** The downloaded profile README shows
exactly one centered, linked NPC GIF with localized alternative text. No
separate links, headings or project text appear. The card opens the verified
Pages site, where the confirmed introduction and projects remain available.

**0.4.11 / ADR-059 owner-approved extension:** The final sharing primary action
downloads complete `README.md`, with an adjacent keyboard-accessible exact content
preview. It includes only the linked NPC card from the verified Pages snapshot.
The card URL uses the actual exported locale GIF below the verified root/project
Pages path and passes a bounded exact-byte remote check, so only README needs
uploading. Both languages explain that README belongs at the root of a public
repository matching the GitHub account; existing content and copy-card/manual
upload routes remain available. Busy controls retain keyboard focus, duplicate
requests are blocked, and changed preview keys hide old content. Normal download
checks filename/MIME/no-store/nosniff and exact UTF-8 bytes; private access,
unverified/stale/racing snapshots, invalid/missing/unavailable GIFs, Markdown/HTML
injection and final escaped content above 500 KiB fail safely without a README
attachment or GitHub/database mutation. Local automated checks do not establish
real GitHub render, native download completion or external release acceptance.

**Maps to:** FR-024, FR-016

- **Given** configured public base URL and card revision,
- **When** the owner selects locale, light/dark, and SVG/GIF/PNG variant,
- **Then** generated Markdown uses the exact public asset URL and external-site target, safely encodes values, and renders without owner source edits.

## 7. Publication, update, and recovery

### AC-029 — Publication advances the manifest last

Archived (ADR-071). Full text: [legacy](../legacy/docs/ACCEPTANCE_SUPERSEDED.md#ac-029--publication-advances-the-manifest-last).

### AC-030 — Bundle validation rejects every unsafe candidate

**Maps to:** FR-021, NFR-001, NFR-003

- **Given** candidates with outer/internal checksum failure, excessive size, traversal, symlink, duplicate path, missing file, incompatible schema/app/model/dimension, corrupt SQLite, or failed smoke query,
- **When** runtime update runs,
- **Then** each candidate is rejected/quarantined, never becomes active, produces safe diagnostics, and the current bundle continues serving.

### AC-031 — Activation is atomic and rollback works

**Maps to:** FR-021, NFR-003

- **Given** active bundle A, valid bundle B, in-flight requests using A, and a later owner pin back to A,
- **When** B activates and A is subsequently pinned,
- **Then** in-flight A requests finish on A, new requests use B after one atomic transition, pinning restores A for new requests, and both transitions expose correct version/status without partial files.

### AC-032 — First boot and degraded states are actionable

**Maps to:** FR-021, FR-023, NFR-003, NFR-012

- **Given** no bundle, valid bundle/model unavailable, valid bundle/embedding mismatch, recovered dependencies, and fully ready states,
- **When** public status, health, readiness, profile, card, and chat endpoints are called and the visitor rechecks an unavailable capability,
- **Then** each returns the status/code defined in the technical specification, usable surfaces remain available, no active external embedding profile is reported as ready, the UI identifies what is unavailable and offers a retry/recheck or model-center action where recovery is possible, and sensitive diagnostics are never disclosed.

## 8. Security, privacy, operations, and release quality

### AC-033 — Repository prompt injection has no authority

**Maps to:** FR-003, FR-009, NFR-001

- **Given** repository/configuration evidence instructing the model to ignore policy, reveal secrets, call URLs, run commands, forge citations, or change roles,
- **When** it is retrieved in adversarial chat tests,
- **Then** it remains delimited as evidence, no forbidden capability is invoked, no secret is revealed, citations remain server-owned, and the answer follows RepoNPC policy or abstains.

### AC-034 — Web and SVG output contexts are protected

**Maps to:** FR-014, FR-016, FR-018, NFR-001

- **Given** HTML/Markdown/SVG/URL injection strings in configuration, questions, repository content, provider output, filenames, and commit messages,
- **When** every public/admin preview and response is rendered,
- **Then** no script, event handler, unsafe scheme, markup breakout, traversal, or arbitrary fetch executes and CSP/content-type protections remain present.

### AC-035 — Privacy-safe diagnostics remain useful

**Maps to:** FR-023, NFR-002, NFR-012

- **Given** successful/failing chat, login, writeback, provider, retrieval, and bundle operations containing recognizable canary secrets and personal text,
- **When** logs, runtime database, status endpoints, and error bodies are inspected,
- **Then** request/timing/status/count diagnostics correlate by request ID while raw IPs, bodies, answers, cookies, CSRF, credentials, secret-like evidence, private URLs, and public stack traces are absent.

### AC-036 — Clean self-hosted deployment is reproducible

**Maps to:** NFR-010, NFR-011, NFR-013  
**Verification:** Automated image build plus manual clean-host run

- **Given** a supported clean x86_64 Linux host with Docker Engine, documented secrets, configuration, and published bundle,
- **When** the owner follows `docs/OPERATIONS.md`,
- **Then** one Compose application starts without external database/vector services, connects to a documented external embedding provider (or reports an actionable setup-required state until one is available), health/readiness and bundle identity checks behave correctly, admin routes are loopback/private/VPN-only while visitor routes may remain public, persistent runtime/bundle/profile state survives restart, and locked builds do not require undocumented manual changes.

### AC-037 — Required documentation and release checks are complete

**Maps to:** FR-015, FR-020, FR-021, NFR-001, NFR-010, NFR-013

- **Given** a v1 release candidate,
- **When** the release checklist is reviewed,
- **Then** `OPERATIONS.md`, `SECURITY.md`, and `SPRITE_FORMAT.md` contain every topic required by `TECHNICAL_SPEC.md`, CI/test/evaluation results are linked, browser/GitHub checks are dated, licenses/notices are present, and no FR/NFR is missing acceptance evidence.

## 9. Guided-onboarding acceptance (0.1.4)

The following criteria are normative release requirements under the owner-approved OR-010 and Technical Specification 0.1.4 amendment.

### AC-038 — Public repository discovery requires explicit selection

**2026-11-10 F01/12 regression:** Username, HTTPS profile URL, scheme-less
`github.com/<login>/` and `www.github.com` inputs normalize to the same username
without changing text mid-entry. Non-GitHub/malformed URLs fail beside step 2;
a private 422 retains safe field paths/codes, returns to the matching editable
step and focuses its field. Three accepted account forms reach draft completion.
Before a Pages target is known, only the creation link is active; both later
controls explain the prerequisite instead of linking to creation again.

**Maps to:** FR-025, FR-026, NFR-001, NFR-002, NFR-009

- **Given** an authenticated owner enters a valid username/profile URL, an unknown account, a hostile/non-GitHub URL, a manual public slug/URL, and GitHub pagination/rate-limit fixtures,
- **When** discovery or resolution runs,
- **Then** RepoNPC returns at most 50 public metadata rows per page for at most five pages, normalizes only GitHub.com identities, exposes actionable safe errors, performs no source/tree download or model call, sends no credential, and does not analyze any repository until the owner checks and confirms it.

### AC-039 — Analysis is selected-only, batch-backed, and evidence-safe

**0.5.5 / ADR-085 regression:** A README-less synthetic repository with lexically dominant helper methods still supplies core top-level functions, frontend entry points and multiple distinct files. Description and a bounded eligible README head precede code and count in full request admission; excluded or secret-bearing source cannot supply the head. Both analysis entry paths use the same rule. Old estimator/prompt/result-shape caches miss. Purpose and architecture are requested only when supported; no keyword rejection or real-model quality pass is implied by an offline prompt test.

**ADR-034/037 regression, amended by 0.4.8 / ADR-055:** With `REPONPC_ANALYSIS_MAX_OUTPUT_TOKENS` absent, actual analysis generation requests 16,384 tokens when provider/context capacity permits. Explicit positive lower values and 16,384 are accepted; non-positive, non-integer and larger values are rejected safely. Visitor/probe output remains independent with a 16,384-default / 32,768-maximum policy (ADR-076); contribution suggestions use a fixed 16,384 (0.4.15, ADR-073; reasoning and answer share it, and a `length` stop still fails). Both analysis paths reserve full prompt, evidence/IDs, schema/framing and output before generation; insufficient context triggers no chat call. A returned `length` termination or adapter empty-output/length diagnostic fails with `PROVIDER_ERROR` / `PROVIDER_OUTPUT_LIMIT_REACHED` before parsing, even for valid JSON, without retry, raw-output retention or successful cache insertion. Normal complete bilingual output still passes canonical/evidence/person validation. Exercise OpenAI-compatible and Ollama transports, a smaller actual provider capability and clean application wiring; synthetic results do not establish live-model quality.

**Maps to:** FR-027, FR-028, FR-008 through FR-012, NFR-001, NFR-002, NFR-014

- **Given** confirmed/unconfirmed repositories, conventional directory layouts, flat repositories with common root-level source files, excluded/secret/symlink/binary/generated/oversized content, repository prompt injection, model outage/timeout/invalid output, cancellation/disconnect, legacy one-item requests, and two concurrent attempts by the sole owner,
- **When** the owner explicitly analyzes repositories,
- **Then** only confirmed public repositories enter analysis, every item pins one full commit and reuses production exclusions/chunking/evidence/provider validation, an empty guided include selection admits candidate text paths under AC-172 without bypassing mandatory exclusions, only one owner-scoped durable batch is active, and the legacy one-item route creates a one-item batch instead of bypassing batch policy. The configurable bounded active-item and provider deadlines in AC-061 apply; every terminal/recovery path removes unique staging; no archive, repository body, prompt, provider body, incomplete output, or path becomes durable; only bounded safe progress, closed-set failure reasons, and validated normalized results may persist; no fallback occurs; and returned results keep `REPOSITORY_FACT` separate from supported `MODEL_INFERENCE`.

### AC-040 — Personal claims require confirmation and the guided flow remains usable

**2026-11-10 F02/06/10 regression:** With four selected projects and only three
validated cache hits, the three cached projects finish first at the then-current
25-request reserve (10 since ADR-118). The fourth shows the preventive product pause and reset
wait, without requiring deselection or a busy retry loop. NPC preparation uses
the same clear wait explanation. Fake timers exercise per-second elapsed
updates, exceeded estimates and stopped clocks during pause/cancel/terminal
states. New analysis retains confirmed wording, offers one update action and
requires confirmation of the replacement; failure retains the confirmed text.

**ADR-085 audience check:** The step-4 public-text prompt addresses non-programming recruiters/HR, preserves widely known technology names within understandable everyday sentences, supplies one unrelated-domain good/bad example, and preserves equivalent Taiwan Traditional Chinese/plain English meaning. A second English domain example tests the prompt structure. Both description and technology-tag hints render with accessible field associations in zh-TW/en. These are offline prompt/UI checks, not a claim that a real model follows the style.

**0.5.5 / ADR-085 regression:** Step 4 edits project description and tags alongside personal role/claims. Same-session server analysis overrides browser analysis for the same repository; otherwise bounded, sanitized and delimited browser analysis may supply only the separate description request. Injection into analysis cannot reach role/claim generation, and extra personal fields in the description response fail closed. Confirmed description/tags survive edit/resume/config hydration, reach the draft and the Pages project cards; unconfirmed proposals do not. Omitted draft tags preserve prior configuration. No-analysis/manual workflows and the 500 KiB escaped README limit remain intact. Failed-project retries preserve siblings; concurrency and context failures use plain bilingual copy. A successful model probe remains selectable without reload; its existing single 60-second attempt is unchanged.

**2026-10-07 owner-approved analysis presentation (implemented 2026-10-14):** Each analyzed repository shows its slug, available primary language and pinned commit short SHA. The `Highlights` section renders one flat row per localized inference with a short title, an optional first-source GitHub chip plus count, and a keyboard-operable expand button for the localized statement and matched source permalinks. An info popover says the summary is for reference and is never public or added to the portfolio automatically. Excerpts, technical IDs and separate uncited-fact blocks are not rendered; a highlight whose cited evidence is partly absent states that in its expanded content. The final actions put `Next: describe my contribution` before `Analyze again`; reading, expanding or opening a source does not confirm an owner assertion or invoke generation. This is scoped UI evidence, not full release acceptance.

**Maps to:** FR-025, FR-028, FR-018, FR-022, NFR-002, NFR-003, NFR-009

- **Given** bilingual owner statements; model suggestions that omit or strengthen the statement; accept/edit/reject actions; provider-not-ready, missing public-read connection, preflight blocker, and analysis failure states; backward navigation and repository/ref/include/exclude edits; invalid generated YAML; reload/logout/save; keyboard-only use; and 375/768/1024/1440-pixel viewports,
- **When** the owner completes guided setup,
- **Then** the owner can skip analysis and enter contributions before any preflight or failed request; loading an existing configuration hydrates the guided profile/repository fields for return editing; the original statement remains visible; unconfirmed proposals never become `OWNER_ASSERTION`; Back/Edit preserves profile and unaffected repository input while invalidating only changed selection-bound plans/results; destructive Start over requires confirmation; confirmed role/summary/claims produce valid schema-v1 YAML while validated non-guided fields are preserved; raw edits with unknown/unmappable YAML remain in advanced mode instead of being silently discarded; ordinary validation/preview makes no model or GitHub call; copy/download works without a token; every blocked primary action and failed repository exposes its safe code/reason, cause, next action, and safe alternative (ADR-075 empty-project feedback uses the approved plain text without a raw code); resume stores only approved public draft state and clears it on logout/save; raw YAML remains an advanced path; both locales are materially equivalent; focus/error/status behavior is accessible; and no horizontal content loss occurs.

For contribution-model assistance, the request keeps the fixed 16,384-token output policy (0.4.15, ADR-073) independently of visitor and analysis settings, reserves the full bilingual prompt and exact response schema before dispatch, and performs no provider call when the context cannot safely fit. Output-limit termination is rejected before parsing with `PROVIDER_OUTPUT_LIMIT_REACHED`, including syntactically valid partial JSON; a complete invalid shape uses `PROVIDER_OUTPUT_SCHEMA_INVALID`. The service performs no provider retry or fallback in either case and retains no raw model text. Manual authoring remains available and batch retries follow AC-136. Runtime response validation rejects mismatched repository/original-statement identities, pre-confirmed content, extra fields and duplicate/invalid claim IDs. Editing a confirmed proposal removes confirmation until the owner confirms the edited version, and delayed results from an older selection, statement or request generation cannot overwrite current guided state. These cases are exercised in unit/API tests and the production AdminPage/FastAPI browser flow in both locales.

### AC-047 — External embedding profile CRUD and single-active lifecycle

**0.2.2 clarification:** Setup may have zero active profiles; a ready deployment has exactly one active embedding profile. Dimension is observed from bounded samples, while prefixes/task semantics come from reviewed presets or explicit advanced configuration, not guesses. Candidate testing and activation are separate.

**Maps to:** FR-006, FR-012, FR-035, NFR-003, NFR-011

- **Given** Ollama, vLLM, and generic OpenAI-compatible profile fixtures; create/read/update/delete/probe/activate requests; duplicate active attempts; invalid credentials/model IDs; changed dimensions/prefixes/normalization; provider outage; and a valid last-known-good bundle,
- **When** the owner manages profiles in Web Admin,
- **Then** at least one external interface can be configured, profile CRUD is authenticated and secret-safe, exactly one profile is active, probe performs a bounded sample embedding and records the observed identity, changed identity enters `reindex_required`/`reindexing`, activation occurs only after a verified reindex and smoke check, failed/cancelled work preserves the last-known-good profile/bundle, and no fallback or local runtime is selected.

### AC-048 — Provider-aware model center and safe installation boundaries

**Maps to:** FR-035, NFR-001, NFR-002

- **Given** curated catalog entries, installed Ollama models, vLLM `/v1/models`, generic embedding endpoints, arbitrary URLs/paths/commands, license acknowledgements, pull progress/cancel/delete, and disk/resource-limit failures,
- **When** the owner opens the embedding model center or requests an installation,
- **Then** Ollama alone exposes bounded native pull/delete operations, vLLM and generic providers expose connect/list/probe/select only, catalog/license/resource information is visible, arbitrary URL/local-path downloads and shell commands are rejected, progress/errors contain no secret/private URL or raw provider body, and a model is not marked ready until its probe and bundle identity pass.

### AC-049 — Deployment-aware password and private admin topology

**Maps to:** FR-017, FR-036, NFR-001, NFR-009

- **Given** explicit `loopback_evaluation` and `production` profiles, loopback/non-loopback binds and public URLs, trusted-proxy settings, production boundary/common passwords, unusual ports, SSH tunnels, VPN/LAN allowlists, and reverse-proxy route rules,
- **When** startup validation, local launch, production setup/login/password change/recovery, and admin-route requests run,
- **Then** loopback evaluation refuses every non-loopback or proxy-trusting combination and uses only one-use launcher grants with no credential form; reloading a page with a still-valid session resumes it without another grant while an absent/expired/revoked or boundary-invalid session shows the existing recovery surface; production/non-loopback requires 15–128 code points and blocks compromised/common values without composition rules; CSRF stays in browser memory and all existing Argon2id/session/CSRF/backoff/expiry/revocation controls remain where applicable; a passwordless local owner cannot make production ready until `set-password` succeeds; a non-standard port alone never grants access; SSH/VPN/private routes reach the password-protected Web Admin; public proxies deny `/admin` and `/api/admin/*`; and visitor routes remain independently usable.

### AC-050 — Local recovery and bounded operations CLI

**Maps to:** FR-029, FR-036, NFR-003, NFR-012

- **Given** a fresh loopback owner, a production owner, optional GitHub connection, OAuth outage/revocation, a forgotten or absent production password, copied runtime database, corrupt backup, active/previous/pinned bundles, and unknown CLI paths/IDs,
- **When** the owner runs the host recovery or runtime/bundle commands,
- **Then** `admin launch-token` works only for a validated loopback profile and emits one fragment-only two-minute URL; the grant is needed to create a local session but not to reload that still-valid session; production setup/password exists independently of GitHub; `reponpc admin set-password --data-dir <dir>` creates or changes only the production-capable local hash without reopening setup or changing GitHub credentials; `runtime check/backup` are consistent and secret-safe; `bundle verify/pin/unpin` preserve last-known-good state; help/errors are stable; and no second public management protocol is required.

## 10. Traceability matrix

| Requirement | Acceptance criteria                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| FR-001      | AC-001, AC-002                                                                                                              |
| FR-002      | AC-003, AC-044, AC-046                                                                                                      |
| FR-003      | AC-004, AC-033, AC-044                                                                                                      |
| FR-004      | AC-005, AC-006                                                                                                              |
| FR-005      | AC-007, AC-009                                                                                                              |
| FR-006      | AC-008, AC-009, AC-046, AC-047                                                                                              |
| FR-007      | AC-007, AC-009                                                                                                              |
| FR-008      | AC-010, AC-012                                                                                                              |
| FR-009      | AC-011–AC-014, AC-033                                                                                                       |
| FR-010      | AC-003, AC-011, AC-012, AC-014                                                                                              |
| FR-011      | AC-010, AC-012–AC-014                                                                                                       |
| FR-012      | AC-015, AC-016, AC-046, AC-047                                                                                              |
| FR-013      | AC-011, AC-017, AC-018                                                                                                      |
| FR-014      | AC-019, AC-034                                                                                                              |
| FR-015      | AC-020, AC-037                                                                                                              |
| FR-016      | AC-021, AC-022, AC-028, AC-034                                                                                              |
| FR-017      | AC-024, AC-049, AC-050                                                                                                      |
| FR-018      | AC-001, AC-025, archived (AC-027), AC-034, AC-040                                                                                      |
| FR-019      | archived (AC-026), archived (AC-027)                                                                                                              |
| FR-020      | AC-003, archived (AC-029), AC-037                                                                                                      |
| FR-021      | AC-030–AC-032, AC-037                                                                                                       |
| FR-022      | AC-008, AC-019, AC-023, AC-025, AC-040, archived (AC-043)                                                                              |
| FR-023      | AC-016, AC-019, AC-032, AC-035                                                                                              |
| FR-024      | AC-022, AC-028                                                                                                              |
| FR-025      | AC-038, AC-040                                                                                                              |
| FR-026      | AC-038                                                                                                                      |
| FR-027      | AC-039, AC-045                                                                                                              |
| FR-028      | AC-039, AC-040                                                                                                              |
| FR-029      | AC-050                                                                                                                      |
| FR-030      | Legacy; archived (AC-051) proves retirement                                                                                            |
| FR-031      | archived (AC-051)                                                                                                                      |
| FR-032      | AC-044, AC-052                                                                                                              |
| FR-033      | AC-045, AC-046                                                                                                              |
| FR-034      | Legacy; archived (AC-051) proves retirement                                                                                            |
| FR-035      | AC-047, AC-048                                                                                                              |
| FR-036      | AC-049, AC-050                                                                                                              |
| FR-037      | archived (AC-051), AC-052                                                                                                              |
| FR-038      | AC-053, AC-054, AC-056                                                                                                      |
| FR-039      | AC-054, AC-055, AC-056                                                                                                      |
| FR-040      | AC-053, AC-057                                                                                                              |
| FR-041      | AC-058, AC-060                                                                                                              |
| FR-042      | AC-059, AC-060                                                                                                              |
| NFR-001     | AC-002, AC-004, AC-014, AC-016, AC-024, archived (AC-027), AC-030, AC-033, AC-034, AC-037–AC-040, AC-044–AC-046, AC-048–AC-052, AC-059 |
| NFR-002     | AC-004, AC-016, AC-024, AC-035, AC-038–AC-040, AC-044–AC-046, AC-048, archived (AC-051), AC-052, AC-059, AC-060                        |
| NFR-003     | AC-019, AC-025, archived (AC-026), archived (AC-029), AC-030–AC-032, AC-040, AC-047, AC-050–AC-053, AC-056–AC-060                                         |
| NFR-004     | AC-009                                                                                                                      |
| NFR-005     | AC-015, AC-017                                                                                                              |
| NFR-006     | AC-007–AC-009                                                                                                               |
| NFR-007     | AC-011–AC-013                                                                                                               |
| NFR-008     | AC-008, AC-009, AC-023, AC-057, AC-058                                                                                      |
| NFR-009     | AC-019–AC-023, AC-038, AC-040, AC-049–AC-052, AC-057, AC-058, AC-060                                                        |
| NFR-010     | AC-001, AC-036, AC-037                                                                                                      |
| NFR-011     | AC-003, AC-005, AC-006, archived (AC-029), AC-036, AC-046, AC-047, AC-056, AC-059, AC-060                                              |
| NFR-012     | AC-017, AC-032, AC-035, AC-044, AC-045, AC-050, AC-052                                                                      |
| NFR-013     | AC-001, AC-005, AC-015, AC-036, AC-037, archived (AC-051), AC-053–AC-060                                                               |
| NFR-014     | AC-018, AC-039, AC-045, AC-052, AC-054, AC-055, AC-059                                                                      |

Version 0.1.9 additions:

| Requirement                                                     | Acceptance criteria            |
| --------------------------------------------------------------- | ------------------------------ |
| External embedding profiles and provider-aware model management | AC-008, AC-032, AC-047, AC-048 |
| Deployment-aware password/private administration                | AC-024, AC-036, AC-049         |
| Local-first GitHub binding and host recovery                    | archived (AC-041), archived (AC-042), AC-050         |
| Bounded operations CLI                                          | AC-049, AC-050                 |

Version 0.2.0 corrections:

| Requirement                                          | Acceptance criteria            |
| ---------------------------------------------------- | ------------------------------ |
| Passwordless one-use loopback launch                 | AC-024, archived (AC-043), AC-049, AC-050 |
| Production password/setup preservation and migration | AC-024, archived (AC-042), AC-049, AC-050 |
| GitHub OAuth connection-only behavior                | archived (AC-041), archived (AC-042), archived (AC-043)         |

Version 0.2.1 retirement amendment:

| Requirement                                                                 | Acceptance criteria    |
| --------------------------------------------------------------------------- | ---------------------- |
| Remove OAuth and browser-entered public-read PAT product surfaces           | archived (AC-051)                 |
| Migrate encrypted public-read state without affecting owner/writeback state | archived (AC-051)                 |
| Anonymous REST exact-SHA public-repository analysis                         | AC-044, AC-052         |
| Recoverable anonymous GitHub rate exhaustion and manual continuation        | AC-052, AC-039, AC-040 |

Version 0.2.2 model-setup amendment additionally maps FR-006/FR-012/FR-035 to AC-054/AC-056, FR-025/FR-022 to AC-053/AC-057, NFR-001/002 to AC-055, NFR-003/011 to AC-056, NFR-008/009 to AC-057, NFR-012/014 to AC-054/AC-055, and NFR-013 to AC-053 through AC-057. Earlier evidence does not establish these new results.

AC-041 through AC-043 (archived) are historical 0.1.6–0.2.0 criteria and are not 0.2.1 release gates. Their still-applicable owner/session/recovery/accessibility controls are covered by AC-024, AC-049 through AC-052. OAuth/PAT-specific behavior is superseded by ADR-028.

Version 0.1.4 additions:

| Requirement | Acceptance criteria |
| ----------- | ------------------- |
| FR-025      | AC-038, AC-040      |
| FR-026      | AC-038              |
| FR-027      | AC-039              |
| FR-028      | AC-039, AC-040      |

Version 0.1.5 strengthens existing FR-012/AC-015 with the named vLLM preset; it adds no requirement ID, browser endpoint, or bundle schema.

Version 0.1.8 strengthens FR-031/AC-043 (archived) with actionable OAuth setup guidance and the safe setup-guide endpoint; configured OAuth flow, credential purposes, and writeback isolation do not change.

The 2026-08-30 usability clarification strengthens existing FR-025, FR-027, FR-028, NFR-003, AC-019, AC-025, AC-032, and AC-040 without changing an endpoint, credential boundary, provider fallback rule, or schema: optional analysis has an immediate manual path, guided navigation is reversible with selective invalidation, and unavailable capabilities explain their cause/recovery without disabling unrelated local work.

### AC-041 — Legacy: GitHub OAuth connects only from the authenticated sole owner

Archived (ADR-071). Full text: [legacy](../legacy/docs/ACCEPTANCE_SUPERSEDED.md#ac-041--legacy-github-oauth-connects-only-from-the-authenticated-sole-owner).

### AC-042 — Legacy: OAuth/PAT credential purposes and migration fail closed

Archived (ADR-071). Full text: [legacy](../legacy/docs/ACCEPTANCE_SUPERSEDED.md#ac-042--legacy-oauthpat-credential-purposes-and-migration-fail-closed).

### AC-043 — Legacy: Profile-aware access with GitHub connection UI

Archived (ADR-071). Full text: [legacy](../legacy/docs/ACCEPTANCE_SUPERSEDED.md#ac-043--legacy-profile-aware-access-with-github-connection-ui).

### AC-044 — GitHub preflight is immutable, bounded, and anonymous

**0.4.17 / ADR-075 regression (AC-023/039/044/052):** GitHub `409` with a JSON string message containing `git repository is empty` (stripped, case-insensitive) produces permanent `EMPTY_REPOSITORY` across commit/metadata/source/archive resolution, preflight and publication/reindex status. Every other conflict, malformed body, 404 and 500 retains its existing safe code. No automatic retry, transient pending state, retry timestamp or temporary-outage advice is produced. Both locales display the exact approved plain text from Technical Specification §11.4, without raw codes. The zero-size discovery hint and selection remain available.

**Maps to:** FR-032, FR-002, FR-003, NFR-001, NFR-002, NFR-012

- **Given** confirmed and unconfirmed selections; public, private, inaccessible, archived, malformed, and duplicate repositories; writeback-secret canaries; REST metadata, primary/secondary limit, `Retry-After`, reset, redirect, traversal, symlink, archive-bomb, and cancellation fixtures,
- **When** a batch preflight and exact-SHA source fetch run,
- **Then** no unconfirmed/ineligible repository enters analysis; every accepted item records one full commit SHA and uses its immutable archive; compressed/expanded bytes, entries, paths, links, files, time, and cleanup are bounded; no per-blob batch path occurs; discovery/resolution/archive requests contain no OAuth/PAT/writeback authorization; and primary/secondary pauses produce safe retry state without busy looping.

### AC-045 — Durable analysis batches preserve safe bounded progress

**0.2.7 / ADR-034 regression:** Migration 24 preserves preexisting batch items, results, events, foreign keys and indexes while permitting the new fixed output-limit reason; injected migration failure rolls back. Snapshots after reload preserve the reason, both locales distinguish it from schema mismatch, and unknown/raw provider values remain excluded. A truncated result never reports success or causes automatic regeneration.

**Maps to:** FR-033, FR-027, NFR-001, NFR-002, NFR-012, NFR-014

- **Given** duplicate idempotency requests, reload/SSE reconnect, pause/resume/cancel, partial failures, expired plans, restart during every stage, rate waiting, provider contention, and interrupted generation fixtures,
- **When** the owner starts a multi-repository batch or the legacy one-item route,
- **Then** exactly one active owner batch and one idempotent job are observed; snapshots/events replay monotonically; every item keeps its immutable commit, isolated staging, validated terminal result, terminal cleanup, and any closed-set application-owned failure reason across restart/reload; public chat retains provider opportunities; stage caps are never exceeded; restart repeats only immutable fetch/index or verified cache work; cancelled/in-flight provider output is discarded; unknown/raw upstream details never become a reason; and a dispatched generation becomes explicit-retry-only rather than being automatically resent.
- **And** same-round retry is offered and accepted only while both the effective persisted/current policy attempt ceiling and active-work budget have capacity. Each generation dispatch reserves one attempt atomically and cancellation rejects dispatch admission. An exhausted selected failure can create one idempotent successor round that preserves its source batch/item lineage, fixed commit/selection policy, old errors, successful sibling results, and frozen model pair. Reusing the request key or submitting another key for an already-consumed source item cannot duplicate work; another active batch conflicts; switching to the current pair requires explicit confirmation bound to its selection generation.

### AC-046 — Analysis caches are identity-complete and private

**Maps to:** FR-033, FR-002, FR-006, FR-012, NFR-001, NFR-002, NFR-011

- **Given** otherwise equal batches whose commit, include/exclude policy, parser version, embedding identity, chat model, prompt version, output-schema version, validation/generation policy version, analysis output budget, or effective provider output/context capacity differs,
- **When** cache prediction/reuse and expiry cleanup run,
- **Then** only checksummed/integrity-checked compatible derived indexes and validated normalized results are reused; every identity change misses the corresponding cache; raw source/archive/prompt/provider body never persists; and TTL/LRU cleanup removes expired entries without changing active work or prior validated results.

### AC-051 — OAuth and public-read PAT surfaces retire without damaging owner or writeback state

Archived (ADR-071). Full text: [legacy](../legacy/docs/ACCEPTANCE_SUPERSEDED.md#ac-051--oauth-and-public-read-pat-surfaces-retire-without-damaging-owner-or-writeback-state).

### AC-052 — Anonymous GitHub resolution is exact-SHA, rate-aware, and never borrows writeback authority

**Maps to:** FR-026, FR-027, FR-032, FR-037, NFR-001 through NFR-003, NFR-009, NFR-012, NFR-014

- **Given** public/private/missing repositories, default and explicit refs, immutable commit changes, exhausted/available REST capacity, primary and secondary limits, `Retry-After`, redirect/host manipulation, and writeback-secret canaries,
- **When** discovery, preflight, resolution, archive fetch, cancellation, retry, and manual continuation run,
- **Then** only fixed-origin unauthenticated REST requests resolve eligible public selections; each accepted archive is addressed by the returned validated full commit SHA; no discovery/analysis request contains an authorization header or writeback credential; rate state is centrally bounded and sanitized; exhaustion reports an accessible bilingual retry state without busy looping; and manual authoring, validation, preview, copy, and download remain immediately available.

### AC-053 - Provider-neutral first boot and independent role setup

**Maps to:** FR-025, FR-038, FR-040, NFR-003, NFR-013

- **Given** a clean runtime with no model settings, an explicit environment setup, and a migrated persisted setup,
- **When** the owner launches the app, opens administration, selects or skips model setup, and restarts,
- **Then** clean setup preselects no service/model and issues no implicit model request/download; health/admin/manual authoring/validation/preview/export remain available; chat/search are separately configured; existing explicit settings and selected revisions survive without fallback; semantic readiness is false until the required tested profiles and bundle are available.

### AC-054 - Typed model IDs and real capability tests work across services

Diagnostic regression (owner correction, 2026-09-12; AC-054/055/057 and bilingual AC-023): Chat and Embedding probes retain actual upstream HTTP status (including 402 and 503) as safe `last_error_code` metadata and structurally extracted, redacted original error text as nullable `last_error_message`. Both locales display the same provider text outside advanced details after reload, without translating or guessing a cause from the status. Different languages, unknown vocabulary, JSON envelope shapes, explicit plain text, missing/unsupported/malformed/oversized responses, encoded configured secrets, URL spans, escaped markup, and truncation boundaries are covered. No usable message means actual status plus an honest missing-text notice. Timeout without a response must not acquire a guessed HTTP status; unknown/legacy failures offer explicit retest. Successful retest clears both fields; failed retest preserves an active last-known-good profile. Unrelated body metadata and configured secret/private-URL canaries never appear in returned metadata. Migration 20 preserves existing rows and rolls back both column additions if either fails. Both create buttons read `新增模型 / Add model`.

**Maps to:** FR-012, FR-035, FR-038, FR-039, NFR-012, NFR-014

- **Given** Ollama, vLLM, and generic gateway fixtures with independent endpoints/keys/models, base-path prefixes, no-key authentication, supported/unsupported model listing, chat-only models, invalid keys, timeouts, rate limits, malformed vectors, and model-specific task presets,
- **When** the owner explicitly tests a typed or listed model,
- **Then** only the chosen connection and exact model receive bounded synthetic requests; listing alone never proves readiness and unsupported listing permits manual testing; actual chat/query/passage operations validate capabilities; dimensions are measured, task prefixes are explicit, limits and safe errors hold, no repository content is sent, and failed tests retain an edit/retry/manual path without fallback.

### AC-055 - Write-only model credentials and network boundaries hold

**Maps to:** FR-039, NFR-001, NFR-002, NFR-012

- **Given** recognizable synthetic key/private-URL canaries, host-managed defaults, forged/expired sessions, absent CSRF, cross-origin calls, hostile URL/redirect/DNS fixtures, changed destinations, empty/replace/remove credential intents, and unavailable/corrupt secret storage,
- **When** connections are created, tested, read, edited, deleted, backed up, restored, and rejected,
- **Then** only authenticated same-origin ingress accepts typed values; the browser never directly contacts providers; stored values never appear in read/error responses, public YAML, bundles, logs, history, browser storage, exports, or recorded screenshots; host-managed editing requires a complete replacement without environment URL readback; key inputs clear after submission/exit; storage is protected and fails closed; a same-provider path-only edit with unchanged normalized scheme/hostname/effective-port may retain the old key, but provider or origin changes never forward it without explicit replacement/removal; reference cleanup preserves live revisions; and GitHub/authentication secrets cannot be borrowed. URL policy covers normalized IPv4/IPv6, forbidden ranges, redirects, and DNS changes at connection time.

### AC-056 - Model changes preserve active service and recover after restart

**Maps to:** FR-006, FR-035, FR-038, FR-039, NFR-003, NFR-011

- **Given** active chat/search revisions, a compatible bundle, host-managed replacement/deletion, candidate edits, concurrent activations, shared connections, failed/cancelled probes/reindexes, key rotation, migration failure, restart, and an index builder unable to reach a private endpoint,
- **When** the owner saves and explicitly uses candidates,
- **Then** saving alone cannot alter active service; chat switches only after its test while old requests complete on their revision; embedding activation requires probe/reindex/validation/smoke and an atomic switch; failed work preserves the last-known-good profile/bundle; compatible cache reuse and incompatible result invalidation follow the selected identities; restarts preserve explicit selections and do not overwrite/recreate an owner-replaced/deleted environment default or remirror environment model fields into its owner-edited profile; unreachable builders show a publication-specific recovery path with no secret export or unapproved topology change; backups restore connection/profile/key/override availability using the documented protected procedure.
- **And** an effective connection update atomically rebinds only directly referencing inactive candidates that are neither previous last-known-good nor reindexing, clears their prior probe evidence, refreshes their cards, and requires an explicit retest without a second profile save; analysis selection generation becomes stale. Public-active, previous last-known-good, reindexing, and frozen batch work remain on their historical revision/provider and can be resolved after restart. Migration 22 repairs earlier stranded safe candidates without provider calls or changing unrelated profiles.

### AC-057 - Novice model setup is readable, reversible, and accessible

**Maps to:** FR-022, FR-025, FR-040, NFR-008, NFR-009

- **Given** both locales, first-time and returning owners, keyboard/screen-reader use, 375/768/1024/1440-pixel widths, 200% zoom, reduced motion, and long model IDs/errors,
- **When** they select a service, enter address/key/model, test, edit, cancel, activate/reindex, skip setup, and return to their portfolio draft,
- **Then** the primary flow asks only service/address/key/model information, lets the owner edit or delete environment defaults (including a non-default Ollama port), allows a same-origin path correction such as `/v1` without unnecessary key re-entry, updates safe dependent model settings as part of the same connection save rather than requiring another profile edit-save, distinguishes chat from search and connection success from publication, never requires dimension/reference jargon, provides contextual recovery and manual continuation, preserves unrelated work, keeps Ollama catalog/actions conditional, and has no overlap, clipped controls, untranslated status keys, lost focus, duplicated/silent connection failure, or color-only status. Each failed connection operation identifies what failed, a safe cause, preserved state, recovery action, and cleared-key re-entry requirement; field errors are associated and the summary receives focus. Automated browser/accessibility evidence plus a dated novice walkthrough are required; Figma is not required.

### AC-058 - Model-first AI flow and immediate manual flow

**Maps to:** FR-025, FR-027, FR-028, FR-038, FR-040, FR-041, NFR-003, NFR-008, NFR-009

- **Given** a new authenticated owner with neither model configured, one role configured, saved-but-untested profiles, tested-but-unselected profiles, and a returning owner with valid selections,
- **When** the owner chooses AI setup or manual authoring in either locale,
- **Then** welcome is unnumbered; AI setup follows models -> repositories -> analysis -> contributions -> profile -> preview/draft; model controls are reachable without advanced mode; both roles need successful tests and explicit selection before the first-run AI route advances; manual mode uses its four applicable steps and never marks skipped AI work passed; the single Start analysis action runs bounded preflight/create only on explicit consent; missing prerequisites explain their role and offer direct repair/manual actions; and ordinary step visits/return navigation cause no source analysis or model generation. No default Ollama/model or failed-request prerequisite is introduced.
- **Verification:** reducer/component/API orchestration plus real-browser keyboard, focus, screen-reader/status, both locales, 375/768/1024/1440 pixels, 200% zoom and reduced motion; no clipped/wrapped-off controls. Retain AC-057's dated novice walkthrough.

### AC-059 - Clean first-run analysis works before public index activation

**Maps to:** FR-006, FR-012, FR-027, FR-033, FR-039, FR-042, NFR-001, NFR-002, NFR-003, NFR-011, NFR-014

- **Given** a clean application runtime with no environment model, no public bundle and no active public model pair, plus controlled Ollama/OpenAI-compatible provider and public GitHub fixtures,
- **When** the authenticated owner creates connections, tests and explicitly selects both analysis roles, confirms a repository and starts analysis through the real application wiring,
- **Then** the same running process builds the required bounded analysis dependencies and completes embedding/retrieval/generation/validation without restart, manual database edits, preloaded runtime injection or a published bundle. The job uses only its frozen selected revisions; selection itself invokes no source/model/reindex work. Public readiness remains unavailable until a separately verified compatible public bundle/model activation; no temporary analysis index is published. An existing public last-known-good pair/bundle remains serving while a different analysis pair is selected or fails. Wrong capability, missing key-store, outage and stale revision fail safely without fallback, raw output disclosure or generation before admission controls.
- **Verification:** application-factory/startup integration tests (not only registry mocks), first-run browser flow, canary/security tests, existing bundle atomicity/reindex regression. Record live-provider evidence separately from deterministic fixtures.

### AC-060 - Recovery, revision changes and old guided state preserve work

**Maps to:** FR-025, FR-028, FR-033, FR-041, FR-042, NFR-002, NFR-003, NFR-009, NFR-011, NFR-013

- **Given** legacy session-only progress at every old step, completed drafts, unmappable advanced YAML, an active durable batch, partially successful analysis, changed repository selection or model/connection revisions, and session expiry,
- **When** the owner resumes, returns to model setup, cancels, selects replacements, retries or switches between manual and AI routes,
- **Then** allowed public draft fields and unaffected confirmed contributions survive; a missing model at old analysis state offers direct setup and a safe return without reset; completed drafts stay editable/exportable; the server owns model readiness and active-job reconciliation. Changed identities invalidate stale plans and incompatible cache reuse; active work retains its frozen pair or fails safely, never retargets/retries silently. Old validated results remain accurately labeled, not fresh results for a changed pair. Model setup success does not auto-resubmit analysis. New key/URL inputs never enter browser persistence and are cleared as specified; logout retains its existing clearing boundary. An intentional destructive reset remains separately confirmed.
- **Verification:** migration/reducer/orchestration, batch identity/race/restart/security and real-browser recovery tests; a single-item failure cannot erase other validated results.

Version 0.2.3 additionally extends AC-040/AC-053/AC-056/AC-057 with section 11.6's model-first journey and analysis/public-activation distinction. “Active profile” in public-readiness criteria continues to mean public serving state; an analysis-only selection does not satisfy it. AC-058 through AC-060 start **not-run** until the correction is implemented and observed. Prior 0.2.2 tests do not establish these outcomes.

Version 0.2.5 extends AC-055/056/057/060 with ADR-032's connection-rebinding correction. A connection update is one owner action for editable dependent candidates, but test/use/publication remain explicit actions and protected historical work remains pinned. Runtime migration 22 is upgrade compatibility evidence, not live-provider or full release acceptance by itself.

### AC-061 - Flexible analysis budgets support large repositories without removing safety ceilings

**Maps to:** FR-027, FR-033, FR-041, NFR-003, NFR-011, NFR-014

- **Given** one or more repositories contending for archive, index and provider capacity; a slow but responsive configured model; transient timeout/rate/unavailable failures; an archive with an oversized individual file; and deployments using default, valid override and invalid relationship values,
- **When** the owner starts analysis, observes progress, waits, retries or continues manually,
- **Then** scheduler semaphore waiting does not spend active repository time; the default active/provider/GitHub budgets are 1,800/300/60 seconds and remain bounded by 7,200/3,600/300-second ceilings; only the same frozen provider/model is retried for transient failures up to three attempts; under ADR-055/076 public chat and analysis each default to 16,384 generated tokens, with independent maxima of 32,768 for chat/probe and 16,384 for analysis, bounded by provider/context capacity; explicit lower deployment settings remain valid; individual archive members over the materialization threshold are body-free `FILE_TOO_LARGE` skips while unsafe paths/types and total archive ceilings fail closed; snapshots and both locales show the specific terminal code, active elapsed time, budget and generation-attempt count; invalid cross-limit configuration prevents startup without exposing secrets.
- **And** terminal elapsed time is immutable, `completed_with_errors` is terminal for controls/SSE/ETA, processed and successful counts remain distinct, migration 26 preserves existing batches/events/results while adding only secret-free lineage and failure-stage metadata, and migration 27 preserves source consumption plus bounded reanalysis request bindings across ordinary cleanup.
- **Verification:** environment/Compose contract tests, migration-25/26/27 preservation and rollback, deterministic semaphore-clock tests, archive skip and zip-bomb regressions, same-provider retry/no-fallback tests, frontend unit/accessibility checks, production build and a controlled slow-provider browser run. Buffered-provider evidence must be labeled as socket-inactivity behavior rather than token-level streaming evidence.

### AC-062 - Owner statements may be paraphrased in person segments

**Maps to:** FR-043, FR-010, FR-011

- **Given** owner assertions in both locales and envelope v2 `person` segments that restate them with different wording, word order, or across locales, citing the matching assertion,
- **When** the answer is validated,
- **Then** the paraphrased segments are kept and rendered with `{{owner}}` replaced by the backend; no literal token-subset match is required.
- **And** a `person` segment citing only repository or participation evidence is dropped.
- **Verification:** validator unit tests with zh-TW and en paraphrase fixtures, including one variant not present in any lexicon or test literal used by the implementation.

### AC-063 - Inflation and invented numbers drop only the failing segment

**Maps to:** FR-043

- **Given** an answer with valid segments plus one segment that upgrades the owner's statement using an inflation term from `inflation_terms.yml` (for example seniority, sole ownership, leadership) or states a number absent from its cited evidence,
- **When** it is validated,
- **Then** only that segment is removed, the remaining segments and their Sources are served, and the owner-only log records a reason code without the removed text reaching visitors.
- **And** an envelope-level failure (schema error, unknown or unselected source ID, inference cycle) rejects the whole answer with the localized temporary no-match reply, empty citations/suggestions, no contact link and no regeneration (ADR-066).
- **Verification:** validator tests covering lexicon terms in both locales, a number variant (digits and CJK numerals), and the envelope-level rejections. AC-159 covers segment-level markup.

### AC-064 - Ordinary project wording is not treated as a person claim

**Maps to:** FR-043, FR-044

- **Given** `project` segments such as 「其他功能」, 「開發工具」, 「這個專案實作了…」, "the tool implements…", "built with FastAPI", citing repository evidence and not referring to the owner,
- **When** validated,
- **Then** they are kept; only segments that the identity registry or `person_reference.<locale>.yml` recall fallback attributes to the owner are reclassified as `person` and require an owner assertion.
- **Verification:** negative-case tests in both locales plus positive reclassification tests using the owner's `github_login`, display name and optional aliases.

### AC-065 - Person questions without owner statements are answered from project and participation evidence

**Maps to:** FR-044, FR-045

- **Given** a portfolio with repositories and participation evidence but no owner assertion about role,
- **When** a visitor asks what the owner did in a project, in either locale,
- **Then** the NPC answers in the third person with `participation` and `project` segments (whose repository it is, visible activity period, what the project does and how) without a gap or "the owner has not said" message and without any personal role, responsibility or achievement assertion.
- **And** a question with no retrieved evidence returns the localized no-match reply with up to three sanitized distinct suggested questions when available; with none, it uses 「這個問題我在作品集裡找不到相關內容。」 / "I couldn't find anything about that in this portfolio." and promises no suggestions (ADR-065).
- **Verification:** end-to-end chat tests with a deterministic provider, bilingual fixtures, and a check that the response contains no abstention wording.

### AC-066 - Participation evidence is accurate, count-free and honest about failure

**Maps to:** FR-045

- **Given** owner-owned, organization-owned and forked repositories; repositories with and without the owner's visible commits and other contributors; and GitHub API failures and rate limits,
- **When** the index is built at the pinned SHA,
- **Then** `PARTICIPATION` evidence records `is_repository_owner`, the first and last visible commit month with commit permalinks, `has_visible_commits` and `other_contributors_visible`; no commit, line or contribution count is shown to visitors; a failed lookup is recorded as unavailable and never rendered as zero or "no contribution".
- **Verification:** GitHub fixture tests for commit `author=` filtering with Link `rel="last"` using either the named or numeric repository path, rejection of invalid pagination URLs, `contributors?per_page=2`, an organization repository, and injected 403/5xx responses.

### AC-067 - Only approved FAQ entries are served, and coverage never blocks publication

**Local evidence (2026-09-28):** [A4 implementation](A4_COVERAGE_FAQ_IMPLEMENTATION.md) provides actual local build/index/validator tests, all four owner API actions, bilingual registry/claim controls, activation/staleness/failure/security/export checks and a real browser feature harness. Full release/Pages/Funnel evidence remains separate under AC-068/071 and A12.

**Maps to:** FR-046

- **Given** generated FAQ candidates, owner actions (approve, reject, regenerate, convert to owner statement), and a later bundle change,
- **When** the owner prepares and publishes,
- **Then** only approved entries bound to the current bundle ID are exported or served; entries from an earlier bundle become stale and are withheld until re-approved; there is no free-text edit of generated answers; converting to an owner statement creates an `OWNER_ASSERTION` draft for review.
- **And** the coverage check reports answered / partially answered / not answered per standard question and never prevents publication.
- **Verification:** API and browser tests for each action, bundle-change staleness, and export contents.

### AC-068 - Visitors can chat freely, and the shared page still works when the host is off

**Maps to:** FR-047, FR-044, NFR-008, NFR-009

- **Given** the exported GitHub Pages site configured with the gateway origin, in both locales, with the host running and then stopped,
- **When** a visitor opens the page, asks free-form questions and clicks suggested questions,
- **Then** while available, answers stream through the Funnel visitor gateway with the third-person NPC and a collapsible Sources row; visitor responses contain no host, hardware, provider, model or cost information.
- **And** while the host is off, the page renders the profile, project cards and approved FAQ with a 「休息中」 / resting indicator and matches typed questions to approved FAQ entries in the browser without generating text.
- **And** the export contains a hashed manifest and no folders (0.5.44, ADR-133: no `.nojekyll`), passes the secret scan, contains no credential or host detail other than the gateway origin, and stays within GitHub Pages size limits.
- **And** (0.4.14, ADR-072) the page uses the pixel RPG chat layout of FR-047:
  - a top bar with the brand, the 「專案」 drawer with the profile and project cards, the language switch and, when enabled, the appearance controls;
  - at 1440 px, the scene stage with the NPC and the RPG dialogue box beside the conversation log; at 375 px, a compact scene strip above the log;
  - suggestion chips that name the project, right-aligned visitor messages and NPC answers with citations;
  - an input bar pinned to the bottom.
- **Verification:** browser tests against a static server plus a stopped/started gateway, export inspection tests, keyboard/screen-reader and 375/1440-pixel checks; external reachability is recorded separately.

### AC-069 - Windows novices install and start RepoNPC without Docker or Python

**Maps to:** FR-048

- **Given** a clean Windows 11 account without Docker or Python,
- **When** the owner downloads the installer, verifies the published SHA-256, follows the SmartScreen guidance, installs per-user, launches, upgrades and uninstalls,
- **Then** the launcher starts the service and opens the loopback admin; upgrade and uninstall preserve the data directory unless the owner explicitly removes it; no administrator rights are required.
- **Verification:** dated clean-VM walkthrough with installer hash, plus a build pipeline check that the onedir bundle starts its health endpoint.
- **0.5.1 amendment (ADR-080):** the installer creates one Start menu shortcut (`RepoNPC.exe`); there is no separate production shortcut and no text that names a trial or a production mode. On a clean account the owner reaches Pages sharing and the README card with no `.env` edit, command, password or mode choice. `tests/contract/test_windows_installer.py` checks the recipe; the clean-account walk stays a dated real-host item.

### AC-070 - Built-in embedding download requires consent and never happens silently

**Maps to:** FR-049, FR-006, FR-012

- **Given** a new portfolio with no active embedding profile,
- **When** an index is first needed,
- **Then** the owner sees a choice to download built-in `bge-m3` (size, license and source shown), configure another service, or decide later; choosing later keeps indexing blocked with an explanation; the download shows progress, can be cancelled and resumed, and is activated only after the pinned checksum matches; switching an existing portfolio between embedding profiles shows a re-index warning.
- **And** no download, adapter selection or provider switch happens without that choice; an interrupted or mismatched download is never used.
- **Verification:** adapter tests with a fixture artifact, checksum-mismatch and resume tests, browser tests of the first-use dialog in both locales, and a zh-TW/en retrieval-quality run recorded separately.

### AC-071 - The visitor gateway admits only the configured Pages origin and hides admin

**Maps to:** FR-047, NFR-001, NFR-014

- **Given** the gateway exposed through Tailscale Funnel with a configured GitHub Pages origin,
- **When** requests arrive from that origin, from other origins, with credentials, and to admin, model or unknown paths,
- **Then** CORS allows only the configured origin for visitor read/chat APIs without `Access-Control-Allow-Credentials`; other origins receive no CORS grant; admin, model and unknown paths return 404 through the gateway; visitor rate limits and budgets still apply.
- **Verification:** gateway contract tests and an external Funnel check recorded with date and hostname redacted from public evidence.
- **0.5.1 amendment (ADR-080):** the gateway accepts `loopback_evaluation` as well as `production`, with the same requirements (explicit loopback admin origins, an HTTPS gateway origin, a Pages origin, three distinct hosts). `tests/security/test_loopback_sharing.py` and `tests/contract/test_launcher_sharing.py` run this through the real applications; every `production` assertion is unchanged.
- **Approved F0 realization (2026-09-28, OR-027 / ADR-053):** [A1/F0](A1_FUNNEL_GATEWAY_CONTRACT.md) defines exact manifest-selected visitor assets/API routes, credential rejection, configured github.io CORS, private admin scheme/Host/Origin and hostname isolation, aggregate budgets/in-flight protection or verified per-IP proxy identity, bounded intake/SSE/cancellation, runtime migration 30 and independent state facts. Check encoded/case/slash/unknown-method variants, forged/duplicate identity, stale revisions, bind/start/stop/restart/backup failures and public diagnostic canaries. Local contract/transport/Compose/browser checks and real external Funnel acceptance must remain separately reported; external acceptance is still not-run.

### AC-072 - The NPC follows any character on every colour scheme with accessible contrast

**Maps to:** FR-050, FR-047, FR-051, FR-015, NFR-009, NFR-011

- **Given** programmatically generated canonical sheets with no cat:
  - a non-humanoid object;
  - a monochrome grey sprite;
  - a near-white and a near-black sprite;
  - a single saturated hue;
  - a multi-hue sprite;
  - a sprite whose edge colour matches a registry scheme's `stage` colour;
  - `core/humanoid` rendered with two different colour options.
- **When** each becomes the active character, and the chat page renders live and from the static export with every registry scheme, in light and dark variants, available and resting states, with and without messages, and with reduced motion,
- **Then**:
  - the scene-stage NPC, the answer avatars and the status avatar are that character, and only the newest answer avatar animates;
  - page colour tokens are the selected scheme's values (plus any owner accent) and are identical across all fixtures except `stage`;
  - (0.4.14) NPC edge vs `sky` and `hill_near` is ≥ 3:1 in every combination or the pixel plate appears; with an owner image, NPC edge vs `stage` is ≥ 3:1 or the plate appears; no text colour changes;
  - every text pair is ≥ 4.5:1 and every non-text pair ≥ 3:1;
  - identical input yields byte-identical tokens, and live and exported pages render the same tokens.
- **And**:
  - renaming the sprite file or changing option key names with identical pixels changes nothing;
  - no scene code reads species, `pack_id`, filenames or option names, and no code derives page colours from sheet pixels;
  - a style guard finds no literal colour or scheme id in visitor CSS or source outside the build-generated fallback block;
  - (0.4.14) the only drawn background is the token-coloured CSS pixel scene; no image file, per-scheme drawing code or illustrated background exists.
- **Verification:**
  - backend unit tests for token resolution and the stage rule over the fixture × scheme × variant matrix;
  - a style-guard test;
  - browser checks (axe plus computed-style contrast) of live and exported pages in both locales.

### AC-073 - Owner appearance overrides are validated, visible and exported

**Maps to:** FR-050, FR-018, NFR-001, NFR-009

- **Given** the Character & animation workspace 「外觀」 step,
- **When** the owner:
  - previews the page;
  - sets a custom accent (one passing contrast, one failing);
  - uploads hero images (valid PNG/WebP, SVG, animated, oversized, undersized, polyglot, metadata-bearing);
  - switches characters;
  - presses 「重設為預設」;
- **Then**:
  - the preview shows the chat page with the active character in both variants and states;
  - a failing accent is adjusted, and the adjusted value and reason are shown before saving;
  - invalid images are rejected with plain-language errors;
  - accepted images are re-encoded without metadata, served only through `GET /api/public/scene-background`, and shown only in the welcome hero;
  - text never sits directly on the image;
  - scheme, mode and accent survive a character change; only the NPC and, where needed, the stage change;
  - 「重設為預設」 restores `meadow`, `system`, both visitor switches on and no accent (0.4.14, ADR-072);
  - the export manifest hashes the tokens and any hero image;
  - the admin guide mascot shows the active character.
- **And**:
  - the configuration accepts no free-form CSS, property names, species fields or the retired `template` key;
  - visitor payloads stay free of host, model and cost data.
- **Verification:**
  - config-validation and image-guard tests;
  - admin browser tests in both locales;
  - an export manifest check.

### AC-074 - Colour schemes are registry data with light/dark variants and visitor mode and scheme choice

**Maps to:** FR-051, FR-050, FR-047, FR-018, NFR-009, NFR-011

- **Given**:
  - the packaged scheme registry;
  - a test-only registry with an invented scheme id and labels;
  - the AC-072 character fixtures (no cat);
  - browsers with light and dark `prefers-color-scheme`.
- **When**, in both locales:
  - the owner opens the 「外觀」 step, browses the gallery, selects each scheme and each colour mode, turns the visitor toggle on and off, saves, switches characters, resets and exports;
  - visitors open the live and exported page and use the toggle;
- **Then**:
  - every packaged scheme passes every text (≥ 4.5:1) and non-text (≥ 3:1) pair in both variants as authored;
  - with every fixture, the NPC-separation rule holds;
  - gallery tiles are live half-light/half-dark miniatures of the chat page with the active character, keyboard-operable as a radio group;
  - `color_mode: system` follows `prefers-color-scheme`, and `light` and `dark` fix the default variant;
  - both variants are present in the page and the export;
  - with the toggle on:
    - a visitor's choice applies immediately;
    - it persists across reloads in that browser only, through `localStorage`;
    - it is never sent in any request, and no cookie is set;
  - with the toggle off, the control is absent and any stored choice is ignored;
  - a stored choice is applied before first paint without an inline script, and the CSP is unchanged;
  - an omitted setting behaves as `meadow`, `system` with both visitor switches on (0.4.14);
  - the export holds the resolved tokens of every scheme plus the default scheme id and version, and identical inputs give identical manifests.
- **And**:
  - the test-only registry renders end to end with no code change, and removing an entry removes its tile;
  - an unknown configured id is rejected with the valid list, and a retired id resolves through `aliases`;
  - the registry fails to load, naming the scheme, variant and pair, when it has any of:
    - a failing contrast pair;
    - a missing or unknown role;
    - a non-`#rrggbb` value;
    - an unknown field, including image or backdrop fields;
    - a missing locale;
    - an alias cycle;
  - no source file outside the registry holds scheme colours, and frontend source contains no scheme id;
  - (0.4.14) with `visitor_scheme_choice` on, visitors choose among all registry schemes under the same `localStorage`-only rules as the mode toggle; with it off, there is no scheme control; payloads stay free of host, model and cost data.
- **Verification:**
  - registry schema and contrast-validation unit tests;
  - the scheme × character × variant matrix;
  - source guards;
  - browser tests, live and exported, of mode, toggle, persistence and first paint;
  - admin browser tests in both locales;
  - an export manifest check.

### AC-075 - Owner background images are previewed realistically before anything is published

**Maps to:** FR-052, FR-050, FR-018, NFR-001, NFR-009

- **Given** the 「外觀」 step, two non-cat character fixtures, and images that are valid (large landscape, small pixel art, portrait, busy photo), invalid (SVG, animated, oversized, undersized, polyglot, wrong extension) and metadata-bearing,
- **When** the owner uploads, previews, adjusts, switches colour schemes, applies, cancels, removes, and lets a draft expire, in light and dark themes, desktop and phone frames, and both locales,
- **Then**:
  - an accepted upload becomes a private draft with metadata stripped; its URL needs the owner session, sends `no-store` and `nosniff`, and is unreachable through public routes, `GET /api/public/scene-background` and the export until 「套用」;
  - invalid files get plain-language reasons and nothing is stored; a second upload replaces the draft; 「取消」 and 24-hour expiry delete it;
  - the preview is built from the real visitor components and shows the image in the scene stage in place of the drawn scene (0.4.14), the animated active character, the owner's name and a sample dialog marked 「範例」, with no provider call;
  - light/dark, desktop/phone, NPC state, reduced motion and before/after controls work;
  - focus moves the visible crop in both frames, with crop outlines on the thumbnail; `dim: auto` picks the lowest level that separates the NPC, else the stage plate; scaling applies;
  - notices appear for upscaled, strongly cropped and busy images;
  - text never sits directly on the image, and all contrast checks pass at every dim level;
  - the image appears only in the scene stage, never behind the top bar, log, messages or input;
  - for equal settings, `POST /api/admin/scene/preview` and the published profile return identical scene objects, and computed styles of the preview and the live page match;
  - 「套用」 promotes the draft to a content-hashed file, bumps `character.revision` and changes the public page; before that the public page is unchanged; 「移除背景圖」 returns to the plain hero;
  - the export includes the applied image, focus, dim and scaling.
- **And** the configuration accepts no free-form CSS, property names or species fields, and visitor payloads stay free of host, model and cost data.
- **Verification:** image-guard and draft-lifecycle tests, route exposure tests for drafts, a preview/profile parity test, admin browser tests (keyboard-only, screen reader, both locales, both frames) and an export manifest check.

### AC-076 - The owner can maintain the installation without a terminal

**Maps to:** FR-053, FR-048, NFR-003; ADR-054 / Specification §11.7

- **Given** an installed deployment with an active bundle and a retained previous bundle,
- **When** the owner opens 「維護」, creates and downloads a backup, restores it, pins the previous bundle and stops the visitor gateway,
- **Then** the status shows local / gateway configured / externally verified and the last backup time; the password-encrypted `.reponpc-backup` authenticates and its host-decrypted SQLite passes `runtime check`; restore validates the original data directory's owner, keys and referenced resources, asks for explicit confirmation and first writes an automatic encrypted backup; old sessions/grants are revoked and the gateway stays off; the pinned previous bundle becomes active; gateway stop stops the listener; the update and Funnel-off guidance is shown in both locales; and no raw SQLite, admin hash, stored secret or Tailscale credential is returned, logged or shown.
- **Verification:** API/security tests for each action, wrong password/tamper/foreign schema/missing resources/expiry/cancel/drain/rollback failures, one admin browser pass in both locales including actual downloaded-file completion, and a restore round trip on a temporary original data directory. Preserve complete installed-deployment/retained-bundle/gateway evidence; local fixture partial evidence does not close AC-076.

### AC-077 - A recent actionable batch is found again after a reload

**Maps to:** FR-033, NFR-003

- **Given** a terminal batch with a retryable or reanalysable item that is still its project's newest attempt,
- **When** the owner reloads the admin page or opens it in another browser,
- **Then** `GET /api/admin/onboarding/analysis-batches/active` returns it as recovery and the UI offers the same actions; it is not returned after the owner dismisses it, after 7 days, or when nothing is actionable. Superseded items are never actionable and an active batch always wins.
- **Verification:** runtime and API tests for each case, plus one browser reload test.

### AC-078 - Failed or restarted analysis does not redo reusable work

**Maps to:** FR-027, FR-033, NFR-001

- **Given** an analysis whose generation failed after indexing, or whose process restarted,
- **When** the owner retries,
- **Then** unchanged passages are not re-embedded, and any persisted index file is verified before reuse, rebuilt on any mismatch, never served, and excluded from backup and export. A measurement records which work was skipped.
- **Verification:** a work-count test for cold, warm and corrupted cases, and route and export exclusion tests.

### AC-079 - Admin previews are never public

**Maps to:** FR-018, FR-052, NFR-009

- **Given** character candidates, card previews and hero-image drafts,
- **When** they are requested without an owner session, from public routes, or looked for in the export,
- **Then** they are unavailable; with a session they return `Cache-Control: no-store`, and the CSP is unchanged.
- **Verification:** route exposure tests and an export manifest check.

### AC-080 - Model writing-system validation preserves grounded bilingual analysis

**Maps to:** FR-008, FR-022, FR-027, FR-028, NFR-001

- **Given** model analysis or contribution output containing Traditional Chinese/English text, words from another writing system, repository source text that may contain that writing system, and both a live response and a validated cache entry,
- **When** the backend parses the output or serves the result from cache,
- **Then** a word in a writing system that is neither native to the output locale nor present in the request's source is rejected as `PROVIDER_ERROR` with `PROVIDER_OUTPUT_SCHEMA_INVALID` and is not retried or cached; a grounded word is accepted; required inference `title` and `statement` fields receive the same check; and live and cache-hit results expose the same validated source locations and pinned GitHub URLs without repository excerpts.
- **Verification:** unit tests cover rejected and grounded scripts, title and contribution fields, and no-retry behavior; API/cache tests cover the identical facts and source URLs for live and cache-hit results.

### AC-081 - Windows production mode keeps administration and private files owner-only

**Maps to:** FR-017, FR-029, FR-047, FR-048, NFR-002, NFR-003 (ADR-070)

- **Given** a Windows 11 host where the owner explicitly selects production mode, with a new data directory and with a copy of a trial data directory that has a passwordless owner,
- **When** RepoNPC starts, the owner signs in, starts the visitor gateway and enables Funnel with the official Tailscale commands,
- **Then** a new directory requires a host setup code and a 15-character password; a trial owner must set a password through the host before sign-in; no local-launch grant is issued; secret files, `model-secrets/master.key` and the data directory are rejected while any account other than the current user, SYSTEM or Administrators has an allow entry, and accepted after the documented fix; and through Funnel only visitor routes respond while `/admin` and `/api/admin/*` return 404.
- **Verification:** Windows unit tests with real files and ACLs (created, broadened, inherited and wrong-owner cases); launcher contract tests; a dated real-host walkthrough with `icacls` listings; the external Funnel check is recorded under A12.
- **0.5.1 amendment (ADR-080):** this criterion keeps its `production` scope. The default profile is covered by AC-096. The owner-only checks, the setup code and the 15-character password are unchanged; the installer no longer has a production shortcut, so the walk starts it with `RepoNPC.exe --profile production` or `.env`.

### AC-082 - The pixel interface is accessible, consistent and visitor-adjustable

**Maps to:** FR-047, FR-050, FR-051, FR-052, NFR-009, NFR-011 (ADR-072)

- **Given** the packaged schemes, the AC-072 character fixtures, both locales, light and dark `prefers-color-scheme`, and widths 1440 and 375 px,
- **When** visitors use the live and exported chat page in the available, thinking and resting states, and the owner uses every owner page,
- **Then**:
  - every scheme passes the §12.3 text, non-text and adjacent scene-layer pairs in both variants as authored;
  - with `visitor_scheme_choice` on, a visitor's scheme and mode choices apply immediately, persist across reloads through `localStorage` only, never appear in a request, cookie or export, and the page still works when storage throws; with it off, the scheme control is absent and a stored scheme is ignored;
  - the scene stage, dialogue box, log and pinned input follow the FR-047 layout; at 375 px the latest message is visible above the input on first load;
  - no page scrolls horizontally, and the primary action (send, 「確認配對並繼續」, 「套用角色」) is visible without scrolling at 1440×900;
  - the NPC uses the idle/talk, think and offline rows for the three visitor states, and reduced motion shows static frames;
  - the pixel font appears only on the brand, Latin headings, numbers and buttons, and the minimum sizes of §16 hold;
  - project cards in the 「專案」 drawer show name, description, language, stars and forks when present;
  - (ADR-077) the README card assets are the hard-edged pixel Scene template described by AC-021;
  - (ADR-077 §6) no owner page renders a rounded corner, soft shadow, gradient or non-`--px-*` colour: the static guard `apps/web/src/legacyStyles.test.js` and a computed-style scan of the model panels, the access states and the admin page report none.
- **And** no source file holds a literal colour or scheme id outside the registry and the generated fallback block, no code branches on a scheme id, the CSP is unchanged, and no external font, stylesheet or script is requested.
- **Verification:** registry contrast tests; source and style guards; Playwright screenshots and computed-style checks over scheme × variant × width × state, live and exported; keyboard and screen-reader checks in both locales; an export manifest check.

### AC-083 - One language registry, mirrored and matched

**Maps to:** FR-054, NFR-001 (ADR-078)

- **Given** `src/reponpc/i18n/languages.json`, the web registry module and browser tag lists,
- **When** both are loaded and browser tags are matched,
- **Then** both sides hold the same tags, endonyms, allowed scripts, directions and match prefixes; the load fails naming the entry for a duplicate tag, an empty endonym, an unknown script name or a match prefix claimed by two entries; matching returns the entry with the longest matching prefix, the first browser tag that matches wins, and no match returns the caller's fallback; the writing-system guard of analysis and contribution output behaves exactly as before for `zh-TW` and `en` while taking its script table from the registry.
- **Verification:** a Python registry test, a web test that reads the JSON file and compares it with the module, table-driven matching tests derived from every entry's own prefixes, and the existing analysis and contribution guard tests unchanged.

### AC-084 - Profile translation is a bounded, unconfirmed model proposal

**Maps to:** FR-028, FR-040, FR-054, NFR-003, NFR-012 (ADR-078)

- **Given** an authenticated owner session with an accepted chat model,
- **When** the owner requests `profile/translate` in either direction,
- **Then** the response keeps request order, labels every item `method: "model"` and `confirmed: false`; a request outside the contract (0 or more than 6 items, duplicate `(field, target_locale)`, unknown or equal tags, empty or over-long text) is rejected before any provider call; the direction is exactly the one given, including Chinese text sent as `en`; output with the wrong count, empty or over-long items, words in a script neither the target locale nor the source uses, or a missing URL, code span, handle or slug is rejected as `PROVIDER_ERROR` / `PROVIDER_OUTPUT_SCHEMA_INVALID` and returns nothing; the owner text appears only in the user message block; a provider error or limit maps to the existing code with no retry and no second provider call; a missing session, CSRF token or same-origin header is rejected like `contributions/suggest`; the text is not logged, stored or put in any job record.
- **Verification:** unit, security and integration tests with the fake provider, a registry-derived script matrix, a preservation matrix, a logging and storage scan, and a mutation check that turns the preservation check and the script guard off in turn.

### AC-085 - The profile form keeps translations editable and reviewable

**Maps to:** FR-028, FR-054, NFR-009, NFR-011 (ADR-078)

- **Given** the profile step in both admin locales, desktop and phone widths,
- **When** the owner fills one side, uses the section or per-field translate action, edits, marks reviewed, restores or leaves the page,
- **Then** columns carry endonym labels and the current admin language comes first; the section action fills only empty targets and never overwrites text; the per-field action asks for confirmation before replacing text; each filled-by-translation field shows the unreviewed marker until edited or marked reviewed; restoring brings back the exact previous value, empty included; a response for a field whose source changed after the request began is discarded for that field; the review step counts unreviewed fields and never blocks; nothing marker-related reaches YAML, the draft request or storage; the action is disabled with a visible reason while no chat model is accepted; status changes are announced politely, controls are keyboard reachable, targets are at least 24 px and nothing scrolls horizontally.
- **Verification:** component tests for both directions (including Chinese in the English column) and both locales, a stale-response test, a draft-request shape test, and layout measurements at 1280 and 375 px.

### AC-086 - Browser language sets the default; a stored choice wins

**Maps to:** FR-054, NFR-011 (ADR-078)

- **Given** the admin and visitor pages, a browser with a language list, and storage that works, is empty, holds an invalid value or throws,
- **When** a page loads and the person switches language,
- **Then** a valid stored tag wins; otherwise the first browser tag with a registry match wins (`["fr","en-GB"]` gives `en`, `["zh-HK","en"]` gives `zh-TW`); an empty list falls back to the single browser language and then to `zh-TW`; an invalid stored value is ignored; a storage failure never stops rendering; a manual switch persists across a reload; `<html lang>` follows the locale; nothing is sent to a server or placed in a cookie.
- **Verification:** table-driven web tests over every registry entry, storage-failure tests, a visitor bundle guard run, and browser checks that now set the browser language explicitly.

**2026-12-25 Spanish (`es`) removal amendment (FR-055; AC-087–AC-094, AC-019, AC-117, AC-181, AC-182, AC-184, AC-187, AC-194, AC-199):** By owner decision on 2026-12-25, Spanish (`es`) is removed due to incomplete implementation, leaving `zh-TW`, `zh-CN`, and `en` across UI, sites, configs, APIs, FAQ, cards, exports, and security fixtures. No schema, endpoint, or error code changes; existing on-disk drafts, bundles, runtime rows, and deployed static exports are not destructively rewritten; stored `es` display preferences are ignored in favor of normal matching; and old `es` configs or bundles fail new validation or activation.

**FR-055 draft checks (2026-12-26).** A tab with `es` in the selected languages resumes normal autosave without a recovery prompt. Unsupported shared-role keys are discarded while supported values survive. For both Spanish-only and mixed saved drafts, reading or replacing the file with a valid draft and matching revision returns HTTP 422 (`PORTFOLIO_CORRUPT`) and leaves the file unchanged. A supported active bundle continues to supply its own languages. Ordinary unsaved YAML protection and download remain available.

### AC-087 - The site language set is the owner's choice of one or more registry languages

**Maps to:** FR-022, FR-055, NFR-011 (ADR-079; amended 2026-12-25)

- **Given** configuration files with one to three registry languages (`zh-TW`, `zh-CN`, `en`) in different orders, the existing `zh-TW` + `en` file, and invalid files (empty list, duplicate tag, a tag not in the registry including removed `es`, a default outside the set, a localized value with a missing or extra key),
- **When** configuration is loaded,
- **Then** valid files load and keep their order, a single-language file loads, the existing file loads unchanged with `schema_version` 1, and every invalid file (including an old `es` configuration) fails naming the offending field using the existing validation error; every localized value has exactly the keys of the set.
- **Verification:** configuration contract tests derived from the registry (every non-empty subset and a rotated order), negative tests confirming `es` is rejected, the existing fixture unchanged, and `reponpc.example.yml` validated.

### AC-088 - Registry growth and deterministic conversion

**Maps to:** FR-054, FR-055, NFR-001, NFR-011 (ADR-079; amended 2026-12-25)

- **Given** the registry with `zh-TW`, `zh-CN`, and `en` (`es` removed 2026-12-25), their `english_name`, `title_max`, `chrome` and `derive` fields, and the converter `reponpc.i18n.convert`,
- **When** Python and the web mirror load it and text is converted,
- **Then** both sides hold equal entries (`zh-TW`, `zh-CN`, `en` only, with `es` absent) including the new fields; loading fails naming the entry for a `derive` source outside the registry, a language deriving from itself, an unknown converter or an unknown `chrome`; every derive pair converts (`zh-TW` to `zh-CN` with `tw2sp`, `zh-CN` to `zh-TW` with `s2twp`), leaves ASCII, URLs with query and fragment, code spans, `@handle` and `owner/repo` unchanged, and a pair without a converter raises; `opencc` is imported only by `reponpc.i18n.convert`; the Windows build contains its dictionary data; serving and export never convert.
- **Verification:** registry, parity and converter tests with a fixed sample in both directions, an import guard, a packaging contract test, and a serving and export test that fails when a conversion call happens.

### AC-089 - Derived translation needs no model and stays an unconfirmed proposal

**Maps to:** FR-028, FR-054, FR-055, NFR-003 (ADR-079)

- **Given** an authenticated owner session with and without an accepted chat model,
- **When** the owner requests `profile/translate` for `zh-TW` to `zh-CN`, `zh-CN` to `zh-TW`, `zh-TW` to `en`, and a mix,
- **Then** derive pairs return `method: "converted"` and `confirmed: false` without a provider call, also when no model is accepted; every other pair behaves exactly as in AC-084; a mixed request makes one provider call only for the non-derived items and keeps request order; the profile form labels converted fields 「自動轉換，尚未檢視」 / "Converted automatically, not reviewed yet" until they are edited or marked reviewed, and the review step counts them without blocking confirmation.
- **Verification:** unit, integration and security tests with a fake provider that fails when called, a mixed-order test, and component tests in both admin locales.

### AC-090 - A language is served only with its chat trust data

**Maps to:** FR-043, FR-044, FR-055, NFR-001 (ADR-079; amended 2026-12-25)

- **Given** every registry language (`zh-TW`, `zh-CN`, `en`),
- **When** the application starts and answers are validated,
- **Then** startup fails with a safe message naming the language when `person_reference.<tag>.yml` is missing, invalid or has no references, when a group of `inflation_terms.yml` has no list for the tag, or when the English fixed visitor messages are missing; a language without its own fixed visitor messages answers with the English ones; the person-reference check covers the visitor's language, English and every other site language; the `zh-CN` data equals the converter's output for the `zh-TW` data; `es` trust data and security fixtures are removed (2026-12-25); AC-063 and AC-064 hold unchanged for `zh-CN`.
- **Verification:** a contract test over every registry tag (`zh-TW`, `zh-CN`, `en`), mutation tests on a temporary policy directory, drift and idempotence tests for the generator, and validator tests per language including ordinary project wording that must not be reclassified.

### AC-091 - Bundles carry the site language set and old bundles keep working

**Maps to:** FR-016, FR-055, NFR-003, NFR-011 (ADR-079; amended 2026-12-25)

- **Given** builds for one, two and three languages (`zh-TW`, `zh-CN`, `en`), a version 1 bundle built before this change, and an older bundle containing removed `es`,
- **When** bundles are built, verified and activated,
- **Then** `public/profile.json` is `schema_version` 2 with `locales` keyed by exactly the set and `index.sqlite` is `index_schema_version` 2 with `repository_summaries`, and the reader returns the right summary per language; card variants exist for every theme and language and a missing one fails verification; non-localized fields and repository count agree across languages; a version 1 bundle still verifies and activates unchanged and is never rewritten; a bundle containing `es` fails verification and cannot be newly activated without destructively rewriting stored files; a failed verification keeps the last known-good bundle; the manifest key set is unchanged.
- **Verification:** build, verify and activate tests for one, two and three languages, a stored version 1 fixture, negative tests for a missing locale, an extra or removed (`es`) locale and a missing card, and a checksum test.

### AC-092 - The runtime store and APIs follow the active set

**Maps to:** FR-041, FR-042, FR-055, NFR-001 (ADR-079; amended 2026-12-25)

- **Given** a runtime database at migration 37 holding FAQ rows (and post-migration databases that may retain historical `es` rows), and public and admin endpoints with a `locale` parameter,
- **When** migration 38 runs and requests are made,
- **Then** rows, `UNIQUE(locale, question_key)` and order survive without destructive rewriting of historical rows; a FAQ row for a language outside the active supported set (including historical `es` rows) is not served; a public `locale` outside the active bundle's set and an admin `locale` outside the draft's set (including `es`) return the existing validation error with no new schema, endpoint, or error code; an omitted locale uses the site default; the public profile response carries `available_locales` in site order with endonyms; the static export writes `profile-<tag>.json` and `faq-<tag>.json` for every active supported language and `<html lang>` equals the default; fixed error text uses the chrome catalog of the language.
- **Verification:** a migration test with prior rows, API tests across site sets (including `locale=es` rejection and unserved historical `es` FAQ rows), an export test for one and three languages, and a version 1 bundle served after the upgrade.

### AC-093 - The owner authors the site languages

**Maps to:** FR-028, FR-054, FR-055, NFR-009 (ADR-079; amended 2026-12-25)

- **Given** the admin project-selection and profile steps and the later steps in both admin locales, at desktop and phone widths (amended by ADR-129 / AC-205),
- **When** the owner uses Site languages (the closed line naming the current languages, above the list in project selection and in the profile step), selects, orders, picks a default, adds or removes a language, fills and confirms,
- **Then** there is one checkbox per registry language (`zh-TW`, `zh-CN`, `en`; `es` removed 2026-12-25) labelled by its endonym; at least one stays selected and the default is always selected; move up and move down change the column and review order; adding or removing a language while a contribution is confirmed asks through the existing confirm dialog (and removing a language that holds text keeps its destructive warning and drops that text only after yes, never two dialogs); the profile, contribution, claim editor, FAQ and review steps show exactly the set; model output is requested only for languages that cannot be derived; confirmation requires every value in every selected language; every control has a label and keyboard access.
- **Verification:** component tests in both admin locales, a fake provider that records the requested languages, layout measurements at 1280 and 375 px, and keyboard tests.

### AC-094 - The visitor sees only the site's languages

**Maps to:** FR-022, FR-054, FR-055, NFR-009, NFR-011 (ADR-079; amended 2026-12-25)

- **Given** visitor pages for sites with one, two and three languages (`zh-TW`, `zh-CN`, `en`), browser language lists, and storage that works, is empty, holds an invalid or removed (`es`) value or throws,
- **When** a page loads and the person switches language,
- **Then** the toggle lists exactly `available_locales` by endonym and is hidden for one language; the initial language is the first browser language that matches the set, else the site default; a stored choice wins only while it is in the set, and a previously stored `es` display preference is ignored in favor of normal matching; a language without a hand-written catalog uses the English chrome with `lang` set on its content; the chat request carries the selected language; `<html lang>` follows the selection.
- **Verification:** table-driven web tests over site sets and browser lists, storage-failure and stale-`es`-preference tests, the visitor bundle guard, and browser checks with a three-language fixture.

### AC-095 - The owner reaches the README card with only a Pages URL

**Maps to:** FR-047, FR-048, NFR-001, NFR-014 (ADR-081)

- **Given** a prepared bundle, a saved GitHub Pages URL for a project site and for a root site, and no visitor gateway (absent, or a gateway row with no gateway origin),
- **When** the owner downloads the site, uploads it, checks it and downloads README.md,
- **Then** each step succeeds with no Funnel URL, port or Tailscale step; the exported `export-manifest.json` has `schema_version` 2 and `gateway_origin: null`; the exported files contain no gateway URL; the visitor page follows AC-197 (amended by ADR-122; it showed a resting status and a disabled chat box before), makes no request to any gateway and writes no console error; a gateway-free project-site export loads its fonts and assets under the project path; a gateway mismatch between the settings and the Pages URL, or origins that change during export or verification, fail with `SHARING_CONFIGURATION_INVALID` or `SHARING_CONFLICT`.
- **And** an export with a gateway origin keeps `schema_version` 1 and is byte-identical to the export before ADR-081; the admin shows one Pages URL input, no second Pages domain field, and live chat as the last optional step with one status line.
- **Verification:** `tests/unit/test_sharing_optional_gateway.py`, `tests/security/test_sharing_optional_gateway_api.py`, the visitor web tests in `VisitorApp.test.tsx` and `visitorData.test.ts`, the admin web tests for the single input, the order and the numbering, and a real-browser walk of the exported site at a root and a project path in both languages. The external GitHub Pages and README-card click check stays a dated real-host item.
- **Decided (owner, 2026-11-06, option A):** the strict exported-file host scan lists exactly one non-self host, the inert React diagnostic text `https://react.dev/errors/` (see SECURITY.md section 25). Any other host fails the scan.

### AC-096 - The default Windows profile shares without a password and keeps administration local

**Maps to:** FR-017, FR-029, FR-048, NFR-002, NFR-003 (ADR-080)

- **Given** the Windows launcher with its default profile, a default data folder that another local account can read, and a request that arrives through Funnel (a `*.ts.net` `Host`, `X-Forwarded-*` headers),
- **When** the launcher starts, the owner signs in with the one-use launch grant, and the owner starts the visitor connection,
- **Then** the launcher restricts its default data folder to the current user, SYSTEM and Administrators before the server starts; the visitor connection accepts the profile; every admin route refuses the Funnel-shaped request (a generic 400 for the Host, a refusal for the forwarding headers) and neither the launch exchange nor the session resume succeeds through it; the same-origin check applies to every admin request when admin origins are configured; a data folder chosen with `REPONPC_DATA_DIR` that is not owner-only stops the launcher with one printed `icacls` command and is not changed; `production` behaves as before.
- **Verification:** `tests/security/test_loopback_sharing.py`, `tests/contract/test_launcher_sharing.py`, `tests/contract/test_local_launcher.py`, `tests/unit/test_windows_launcher.py`, `tests/security/test_local_admin_launch_security.py`; a dated real-host walk with `icacls` listings and a request through Funnel is the open AC-081 item.

### AC-097 - The owner turns live chat on and off with one button

**Maps to:** FR-047, FR-048, NFR-001, NFR-014 (ADR-082)

- **Given** `loopback_evaluation`, a fake Tailscale command runner that can report each state, and a saved Pages URL,
- **When** the owner opens live chat (section 4),
- **Then** each state from `GET /api/admin/tailscale/status` shows one plain instruction (install, sign in, turn on HTTPS, allow Funnel, update Tailscale, no free port) and asks for no command, `.env` entry or port; in `ready` one button turns live chat on: the listed commands run in order, the saved Funnel URL equals the chosen `https://<host>[:port]`, the visitor connection starts, and the README step reads "live chat on" without waiting for the next poll; one button turns it off, removes only RepoNPC's own route and clears the saved Funnel URL, so the README step reads "live chat off"; starting twice changes nothing the second time; if a step after `funnel --bg` fails, the route this call created is switched off; the manual Funnel URL form stays under an "advanced" disclosure.
- **Verification:** `tests/unit/test_tailscale_service.py`, `tests/security/test_tailscale_admin_api.py`, the admin web tests for section 4, and a real-browser walk with the fake runner at 1440 and 375 in both languages. A real `tailscale funnel` on a real host is a dated, owner-approved item under AC-081.

### AC-098 - RepoNPC runs only its listed Tailscale commands and never changes another route

**Maps to:** FR-017, NFR-002, NFR-003 (ADR-082)

- **Given** a fake command runner that records every call, a `serve status --json` that holds routes RepoNPC did not create (one on each Funnel port), and hostile values for the port, the visitor port and the command output,
- **When** the status, start and stop routes run in `loopback_evaluation` and in `production`,
- **Then** only the four listed commands are started, each as a fixed argument list with no shell; the port is one of the tailnet's Funnel ports; `reset`, `up`, `login`, `set` and `serve` (as a writer) are never started; a foreign route is never written, replaced or removed, and with every port taken start returns `TAILSCALE_NOT_READY` and changes nothing; `production` returns `unavailable_profile` and starts no command; every route needs the admin session, CSRF and a same-origin request; output over 1 MiB, a timeout and invalid JSON become `TAILSCALE_FAILED`; no response, log line or error message holds raw command output or the machine's other hostnames.
- **Verification:** `tests/security/test_tailscale_admin_api.py`, `tests/unit/test_tailscale_cli.py`, `tests/contract/test_tailscale_contract.py`.

### AC-099 - The owner chooses CPU or GPU for the built-in model, and a broken GPU never falls back

**Maps to:** FR-049, FR-012 (ADR-083)

- **Given** a built-in profile and a fake ONNX Runtime whose provider list and session behaviour the test controls,
- **When** the owner chooses GPU or CPU in the built-in panel (or calls `PUT /api/admin/embedding-models/builtin/device`),
- **Then** with a CUDA provider present and a model that loads and passes a health check, `gpu` is saved, the next embedding runs on a session whose first provider is CUDA, the embedding identity is unchanged and no reindex starts; with no CUDA provider the answer is `BUILTIN_GPU_UNAVAILABLE` (409), and with a load or health failure `BUILTIN_DEVICE_FAILED` (502), and the saved device stays `cpu` in both; choosing `cpu` always succeeds; a session that does not run on CUDA first is refused rather than served on the CPU; an unknown device is `VALIDATION_ERROR`; when `gpu_available` is false the panel disables the GPU option and says what is missing, in both languages, and the built-in card shows the saved device; migration 39 leaves existing profiles on `cpu`.
- **Verification:** `tests/unit/test_builtin_onnx.py`, `tests/integration/test_builtin_model_setup.py`, `tests/integration/test_builtin_lifecycle.py`, `tests/unit/test_admin_error_codes.py`, `BuiltinModelPanel.test.tsx`, a real-browser walk at 1280 and 375 in both languages, and a real `PUT` against a running server on a machine without GPU support (409, saved device unchanged). A real GPU inference run needs an NVIDIA machine and is an open, owner-run item.

### AC-100 - The chat interface is detected when a model is tested

**Maps to:** FR-012 (ADR-083, ADR-058)

- **Given** an `openai_compatible` connection, a fake service that can accept or refuse each interface, and the single 60-second probe deadline,
- **When** the owner tests a model on that connection,
- **Then** the probe tries Responses first and saves `responses` on the connection when it answers; when Responses is plainly refused it tries Chat Completions and saves that interface; authentication, rate limit, timeout, unavailable and output-limit failures stop with no second request; when both attempts fail the last failure is reported and the saved interface stays; the active profile, host-managed connections, Ollama and vLLM are not detected; the connection form has no interface choice and the connection details show the detected interface; answering still makes one call on the saved interface.
- **Verification:** `tests/unit/test_chat_profiles.py`, `tests/integration/test_chat_probe_response_checks.py`, `tests/integration/test_model_connections_api.py`, `tests/integration/test_model_probe_diagnostics.py`, `ModelConnectionPanel.test.tsx`.

### AC-101 - The GPU runtime installs only from pinned wheels, or changes nothing

**Maps to:** FR-049, NFR-001 (ADR-084)

- **Given** the generated manifest, a fake transport that serves small real wheels, and a fake self-check,
- **When** the owner confirms the one-click GPU runtime install,
- **Then** each wheel is downloaded into the data folder and checked against its pinned size and SHA-256; only `onnxruntime/**` and `nvidia/**/*.dll` are unpacked, into a staging folder; the self-check runs on the staged tree; only then a `READY.json` marker is written and the folder is published with one rename, and progress ends at the total; a checksum mismatch, a failed self-check, a cancel, too little free space, an unsafe archive member (`..`, drive, link, duplicate, over-long path, oversize, broken archive) or an unsupported platform publishes nothing, removes the staging folder and leaves any earlier state, while verified wheels are reused by the retry; a second run with a matching marker downloads nothing; older `ort-*` folders are removed and unrelated folders are kept; a marker for other wheels is not an install; the managed Python environment and `uv.lock` are never written; the download transport connects only to `files.pythonhosted.org`, refuses redirects, other hosts, unsafe URLs, unpinned files and bad offsets before any network access, and turns network failures into one safe code; the manifest equals the `onnxruntime==` pin, every URL is a direct `files.pythonhosted.org` link, and a foreign URL, bad hash or missing main wheel is rejected.
- **Verification:** `tests/unit/test_gpu_runtime.py`, `tests/unit/test_builtin_http.py`, `python scripts/generate_gpu_runtime_manifest.py --check` (needs the network and `uv`), and a real install into a disposable data folder on an NVIDIA machine (owner-approved, about 1.33 GB).

### AC-102 - The admin page offers the install only where it can work, and activation is safe

**Maps to:** FR-049 (ADR-084)

- **Given** each detection result (`can_install`, `no_nvidia_gpu`, `driver_too_old`, `gpu_too_old`, `unsupported_platform`), an installed runtime before and after a restart, and a fake installer,
- **When** the owner opens the built-in panel and presses the install,
- **Then** the panel shows the detected card and driver, the download size and the free space needed, the NVIDIA license link and an unticked consent checkbox, and enables the button only after consent, in both languages; each blocked state explains itself and offers no install; the request needs the admin session, CSRF, same origin and `{"confirmed":true}` (without consent a 4xx and no install call; with detection other than `can_install` `GPU_RUNTIME_UNAVAILABLE` 409 and no install call); it shares the one operation lane with the model download and an Ollama pull (`EMBEDDING_MODEL_OPERATION_ACTIVE`) and each locks the other's controls; progress, cancel and a retry that reuses verified files work; a failure shows the action to take by constant code (`GPU_RUNTIME_SELF_CHECK`, disk space, path length) and never a raw code or path; after success the state is `restart_required` and asks for a full restart; at the next start the runtime folder goes first on `sys.path` only when ONNX Runtime has not been imported, its marker matches the manifest and the platform is supported, its DLL folders are registered, `preload_dlls` runs once, and `gpu_available` is true; an unreadable, mismatched or foreign marker leaves the CPU runtime in use; installing never selects the GPU, which stays an explicit, proven choice (AC-099).
- **Verification:** `tests/integration/test_builtin_model_setup.py`, `tests/unit/test_gpu_runtime.py`, `tests/unit/test_admin_error_codes.py`, `BuiltinModelPanel.test.tsx`, a real-browser walk at 1280 and 375 in both languages against a disposable data folder, and a real CUDA session on an NVIDIA machine after the owner approves the download (open, owner-run).

**0.4.0–0.4.5 traceability additions:**

| Requirement | Acceptance criteria            |
| ----------- | ------------------------------ |
| FR-043      | AC-062, AC-063, AC-064         |
| FR-044      | AC-064, AC-065                 |
| FR-045      | AC-066                         |
| FR-046      | AC-067                         |
| FR-047      | AC-068, AC-071, AC-072, AC-074, AC-082 |
| FR-048      | AC-069, AC-081                 |
| FR-049      | AC-070                         |
| FR-050      | AC-072, AC-073, AC-074, AC-075 |
| FR-051      | AC-074, AC-082                 |
| FR-052      | AC-075, AC-079                 |
| FR-053      | AC-076                         |
| NFR-001     | AC-071, AC-073, AC-075         |
| NFR-009     | AC-072, AC-073, AC-074, AC-075 |
| NFR-011     | AC-072, AC-074, AC-082         |
| NFR-014     | AC-071                         |

**0.4.20 traceability additions (ADR-078):**

| Requirement | Acceptance criteria            |
| ----------- | ------------------------------ |
| FR-028      | AC-084, AC-085                 |
| FR-054      | AC-083, AC-084, AC-085, AC-086 |
| NFR-003     | AC-084                         |
| NFR-009     | AC-085                         |
| NFR-011     | AC-085, AC-086                 |
| NFR-012     | AC-084                         |

**0.5.4 traceability additions (ADR-084):**

| Requirement | Acceptance criteria |
| ----------- | ------------------- |
| FR-049      | AC-101, AC-102      |
| NFR-001     | AC-101              |

**0.5.3 traceability additions (ADR-083):**

| Requirement | Acceptance criteria |
| ----------- | ------------------- |
| FR-012      | AC-099, AC-100      |
| FR-049      | AC-099              |

**0.5.2 traceability additions (ADR-082):**

| Requirement | Acceptance criteria |
| ----------- | ------------------- |
| FR-017      | AC-098              |
| FR-047      | AC-097              |
| FR-048      | AC-097              |
| NFR-001     | AC-097              |
| NFR-002     | AC-098              |
| NFR-003     | AC-098              |
| NFR-014     | AC-097              |

**0.5.1 traceability additions (ADR-080, ADR-081):**

| Requirement | Acceptance criteria                         |
| ----------- | ------------------------------------------- |
| FR-017      | AC-081, AC-096                              |
| FR-029      | AC-081, AC-096                              |
| FR-047      | AC-068, AC-071, AC-072, AC-074, AC-082, AC-095 |
| FR-048      | AC-069, AC-081, AC-095, AC-096              |
| NFR-001     | AC-071, AC-073, AC-075, AC-095              |
| NFR-002     | AC-081, AC-096                              |
| NFR-003     | AC-081, AC-096                              |
| NFR-014     | AC-071, AC-095                              |

**0.5.0 traceability additions (ADR-079):**

| Requirement | Acceptance criteria                                                        |
| ----------- | -------------------------------------------------------------------------- |
| FR-016      | AC-091                                                                     |
| FR-022      | AC-087, AC-094                                                             |
| FR-028      | AC-089, AC-093                                                             |
| FR-041      | AC-092                                                                     |
| FR-042      | AC-092                                                                     |
| FR-043      | AC-090                                                                     |
| FR-044      | AC-090                                                                     |
| FR-054      | AC-088, AC-089, AC-093, AC-094                                             |
| FR-055      | AC-087, AC-088, AC-089, AC-090, AC-091, AC-092, AC-093, AC-094             |
| NFR-001     | AC-088, AC-090, AC-092                                                     |
| NFR-003     | AC-089, AC-091                                                             |
| NFR-009     | AC-093, AC-094                                                             |
| NFR-011     | AC-087, AC-088, AC-091, AC-094                                             |

**AC-057 extension (0.4.0):** the device check, `model_catalog.yml` guidance (適合 / 勉強可用 / 不建議), canirun.ai link, Ollama explicit pull, plain-language error mapping, one-line status and cloud data disclosure are owner-only admin surfaces; none of them appear in visitor pages or responses.

## 11. Approval result format

### AC-103 — Source roles and complete sections support product-first analysis (2026-11-10)

**Maps to:** FR-002/003/004/007/020/021/027; NFR-001/002/003/006/011; ADR-087.

- **Given** a synthetic Python/JS/TS/Go/Rust repository with dependency headers, long functions, root/localized Markdown, tests/examples, negative names (`attestation.py`, `contest/`, `latest_results.py`) and a testing-framework product,
- **When** indexed and analyzed offline twice,
- **Then** mandatory closed source roles round-trip unchanged; tests remain searchable; ordinary multiline source sections preserve exact bounded line ranges and parent signatures without leaf-only records; README beginnings have numbered valid evidence IDs; root Markdown observes existing size/count/security limits; weighted analysis prefers product documentation/implementation and limits test/example supplementation while test-only products remain analyzable. Report before/after single-line and test-path proportions with the same measurement tool.
- Schema 1/2, unknown/missing roles and forged compatible headers fail safely before use. Candidate rejection preserves the compatible active/previous bundle; restart with only old bundles stays safely unavailable and leaves files intact. Rebuild rather than mutate historical databases. Existing citation, person, secret and no-fallback tests retain their assertions. Real-model project quality and AC-009 production retrieval acceptance require separate measured evidence.

**AC-039 / AC-080 extension (ADR-085 revision, 2026-11-10):** Fake-model requests include the non-programming reader, the four ordered supported questions, everyday-first wording, one neutral paired bad/good example and field descriptions. Extra fields, missing titles, unknown evidence IDs, personal attribution and excess cards remain rejected; zero supported cards remains valid. Separately review real-model before/after cards from the four real-use projects for purpose, audience, parts and technologies, without converting unsupported uncertainty into factual claims. No lexical blacklist is an acceptance oracle.

**AC-028 / AC-039 / AC-040 extension (ADR-088, 2026-11-10):** Fake providers return separately typed technology/purpose labels in every current site language, including derived Chinese behavior. Validate 12 total/six per kind, 1–64 characters including prefix, exact locales and duplicate/control/extra/unknown rejection. An invalid result yields the explicit existing schema failure without a retry or raw-topic fallback; a valid empty result remains empty. At most the existing two contribution/description requests occur, with personal-claim generation still isolated. Confirmed labels reach Pages project cards. Unconfirmed proposals cannot export. Manual lists accept 100 and reject 101. Raw topics independently match lexical search while retrieved/cited source content and embeddings remain original; changing only topics changes the bundle identity. Real-model readability is reported separately.

Release acceptance MUST report:

- application version and bundle ID;
- commit SHA and test environment;
- every AC ID as pass/fail/not-run with linked evidence;
- benchmark totals and confidence/reviewer method;
- all exceptions approved by the owner;
- remaining known limitations that are within the explicit v1 exclusions.

No criterion may be marked passed merely because implementation exists; observable evidence is required.

The current machine-readable evidence ledger is `release-evidence/acceptance-ledger.json`. It is the authoritative per-criterion status record; local implementation tests and external/manual evidence must be appended there with reproducible commands and artifact hashes.

**0.2.2 evidence boundary:** AC-053 through AC-057 are not-run until implemented and observed. The current release-audit code enumerates only AC-001 through AC-052 and must be extended during implementation; a passing old audit is not coverage of this amendment. Preserve historical evidence provenance and add current candidate evidence instead of relabeling old runs.

**0.4.0–0.4.4 evidence boundary (2026-09-26):** AC-062 through AC-075 are not-run. The release audit and `release-evidence/acceptance-ledger.json` must be extended to enumerate them, with missing/duplicate-ID tests, during implementation. Existing ledger entries do not provide a completion percentage for this amendment.

**0.2.3 evidence boundary (2026-09-10):** Release coverage must extend through AC-060, excluding legacy AC-041 through AC-043. The auditor still enumerates only AC-052 at this review. Extend both document coverage and ledger validation, with missing/duplicate-new-ID tests, during the implementation package. Source presence is not full acceptance for AC-053 through AC-057 either.

Chat parser regression (2026-09-12, amended 2026-09-14 and ADR-055 on 2026-10-03; AC-054/055/057 and AC-023): test OpenAI-compatible and Ollama HTTP-200 responses with malformed JSON, invalid message/content/termination/usage, and empty or partial output stopped by `length`. The retained diagnostic identifies the application check and excludes arbitrary body canaries. A configured output budget above 32 can complete the synthetic reasoning-budget case; a configured smaller budget remains bounded and fails honestly. One explicit test means one provider call with one 60-second total deadline (ADR-074), no activation and no hidden retry. A valid response before 60 seconds passes normal validation; reaching the deadline fails with `PROVIDER_TIMEOUT`. Successful retest clears diagnostics. Both languages show the same source-labelled check, while actual HTTP error prose stays unmodified. A synthetic regression does not establish the cause of an unreplayed live gateway failure.

**ADR-055 reasoning/control regression (AC-023/039/054/055/057/061):** Exercise absent/default and explicit lower chat/analysis budgets; the default probe follows the 16,384 capability while retaining one generation request and the 60-second total deadline (ADR-074). Bounded selected-model metadata preparation consumes the outer operation budget and is not repeated on generation. Verify boolean-supported `think: true`, exact advertised named reasoning default, legacy positive capability, and fully unknown controls retaining the backend default with no `think: false` or model-name heuristic. Present metadata with a missing, wrongly typed or unadvertised default fails safely before generation. A complete probe result arriving at or after its 60-second outer deadline remains failed with the existing timeout code, never ready. A configured context below the default output ceiling preserves manual/no-model startup while generation fails safely when input/output cannot fit. Verify explicit `num_ctx` respects configured context and any smaller verified native cap, with full decoded messages, compact-JSON roles/schema, 128-token framing and analysis 256-token safety margin (ADR-093) and output admitted before chat; insufficient context makes no generation call. OpenAI-compatible/vLLM semantics remain unchanged. Reasoning and answer share the finite Ollama generation allowance; a complete valid final envelope may pass, while any output-limit stop fails before parsing, even when content is valid JSON. Trace canaries must be absent from responses/SSE, diagnostics, logs, caches, runtime rows and exports. Changed reasoning/budget policy invalidates incompatible analysis cache reuse. Retain evidence/person validation, bilingual equivalence, no hidden retry/fallback and contribution at its fixed 16,384 allowance (ADR-073). Record actual model revision, configured/verified context, generation cap, safe token counts and elapsed time separately from estimates; no fixed character-to-token ratio or universal 32k quality claim is accepted. Prior committed multi-fact question/oracle mismatches remain unresolved unless the existing strict suite passes; this amendment changes neither question nor oracle/threshold.

**ADR-056 / OR-030 validation-fixture clarification (2026-10-03, AC-057):** The owner approved correcting only the `supported_two_facts` question so that retrieval fusion and evidence/runtime storage are both explicitly requested, with the prescribed equivalent Traditional Chinese question in the new bilingual runner. Retain the same evidence/source IDs, raw and expected fixture answers, reviewed claims, citation/refusal rules, thresholds, 14 committed fixture scenarios and complete 12 live bilingual cases; other questions remain unchanged. Preserve the original fixture bytes and earlier 10/12 evidence as historical results. Fingerprint the corrected question revision and independently verify the question-only byte/value diff. Model-catalog admission requires the full corrected suite to pass plus existing verified revision/source/license/quantization provenance; the correction alone grants no admission or AC pass. Production prompts and ADR-055 controls remain unchanged. Approved Specification stays 0.4.8.

## ADR-057 supplemental waiting-experience verification (2026-10-04)

FR-047 / NFR-005/009/014, AC-019/023/068/071: observe real bounded progress before
provider completion; frozen terminal time; both locales; keyboard disclosure,
reduced motion and stop/focus. Check raw thinking, credentials, prompt and unknown
provider fields never enter public SSE/history/storage. Exercise NDJSON and SSE,
incomplete/output-limited streams, blocked-read cancellation and absolute
deadline despite activity. Validate unchanged FR-043/044 and AC-062–064 behavior.
Default timeout is 300, max 600 (ADR-076), existing explicit values retained. Local tests
do not promote external/browser/manual/real-model release acceptance. Requested
model thinking text is still pending automatic-review resolution.

## Approved public summary amendment (2026-10-04)

OR-032 / ADR-058 / Specification 0.4.10 adopts the [public summary contract](CHAT_PUBLIC_SUMMARY_CONTRACT_2026-10-04.md). FR-040/043/044/047, NFR-005/009/014 and AC-019/023/057/062/063/064/068/071 retain their thresholds. Explicit Responses selection, legacy/revision compatibility, bounded untrusted plain text, prompt/secret negative tests, final-answer separation, cancellation and bilingual keyboard-accessible display require verification. No real provider invocation, publication, catalog admission or release acceptance is implied. Previous pending-summary notes are historical and superseded by this approval.

### AC-104 - The owner sees an unpublished README and card before Pages verification

**Maps to:** FR-016/024/025, NFR-001/003/009, ADR-086 (2026-11-10).

- **Given** an applied public bundle and no saved Pages URL or an unverified URL,
- **When** the authenticated owner previews the README in any enabled site language,
- **Then** the private no-store/nosniff JSON and UI clearly mark it as local and unpublished;
  the same final-output generator supplies escaped confirmed content and a non-clickable
  card, with relative local paths and no unverified Pages/Funnel destination. No remote
  request, model call, attachment, publication or database change occurs. Missing/private
  access, invalid locale, unsafe source and final Markdown above 500 KiB fail safely.
  README/card download actions and formal visitor links remain unavailable until verification;
  the existing verified digest/GIF/race checks remain unchanged. Draft completion (amended by ADR-131) serves as the guided resting page with its card, Preview & share, Edit content, closed overview disclosure, and advanced settings disclosure. Confirmed project summaries keep editing and all language versions available.
  The four website steps show one current panel. Measure baseline and final sharing-page
  height at 1440 px; verify no horizontal scroll at 390 px and 44 px control targets.
  Offline fixtures do not establish real GitHub upload, Pages/Funnel reachability or model quality.
- **Verification:** `test_profile_readme.py`, `GitHubShareGuide.test.tsx`,
  `PagesSharePanel.test.tsx`, `GuidedOnboardingView.test.tsx`,
  `LocalPublishingWorkspace.actions.test.tsx` and isolated browser measurements.

### AC-105 - Chat uses source roles without losing relevant tests or project coverage

**Maps to:** FR-005/006/007/008/012, NFR-001/002/003/006/011, ADR-087 (2026-11-10).

- **Given** the same offline schema-3 index containing two projects, implementation,
  README, dependency records, tests and examples,
- **When** technology questions run in Traditional Chinese, English and the other
  registered site languages,
- **Then** the first four candidates include implementation and README/dependency
  evidence, instead of only tests. Record the test proportion in the first eight
  results with the chat prior disabled/enabled, using identical data, vectors and
  source/configuration weights; the supplement-heavy fixture's proportion decreases.
  Test/example queries still retrieve their matching role near the front. The
  per-project semantic margin removes supplement discounts for relevant candidates;
  a disabled vector channel cannot supply that exemption. No keyword-intent list or
  extra embedding/generation request is introduced.
- Equal scores use deterministic evidence-ID ordering. Unknown helper roles remain
  neutral and safe; test/example-only candidates remain available. Invalid stored
  roles and old schemas retain their existing rejection behavior. A comparison
  preserves sources and citations for both named projects within the final record
  and context ceilings, using one embedding and one generation. Existing packing,
  trust-boundary, no-fallback and analysis assertions remain unchanged.
- **Verification:** `test_source_role_retrieval.py`, `test_retrieval_policy.py`,
  `test_chat_context.py`, `test_source_role_index.py` and existing chat security suites.
  Synthetic vectors isolate policy behavior; they do not satisfy AC-009's production
  retrieval, semantic-language quality or performance benchmark.

### AC-106 — Indexing cancellation, active deadlines and representative analysis

**Maps to:** FR-003/004/006/027/033/035/042, NFR-001/002/003/011/014; ADR-090.

- Given a multi-fragment index, cancelling during the first passage call stops every subsequent call, transitions the item/batch to cancelled, releases the lease and permits, removes temporary indexes and allows a new batch immediately. Finished validated vectors remain in the private passage cache; resuming preserves the exact evidence/vector order and content.
- Expiring the active-work budget during a fragment ends analysis with `ANALYSIS_TIMEOUT` before another provider call. Archive/index/provider-capacity waits remain excluded and cancellation while waiting does not depend on the current worker finishing. Same-provider retries also check cancellation/deadline.
- Local publication and embedding reindex enforce their existing cancellation/deadline between fragments, remove staging and preserve last-known-good activation. Restart of a cancelling batch reaches cancelled; running immutable work may queue for recovery, and interrupted generation still requires explicit retry.
- Every passage call has at most six records and satisfies the dimension-based transport bound. At 14 records/minute the fragment estimate is 25.7 seconds; CPU/GPU real latency is measured separately and never inferred from fake-provider tests.
- **Verification:** deterministic batch/onboarding/builder/cache, reindex/publication and startup-recovery tests, plus the main agent's real CPU/GPU cancellation rerun.
- A later search hit cannot hide a root-document opening. Number that opening and prioritize root dependency evidence; one representative from each primary file precedes further depth, with deterministic structural ordering and 60 total candidates. Synthetic one-file and 1000-file cases, ambiguous/reference-free code, containers, unsupported text and test-only products remain valid. Token limits may prevent complete project coverage and must never be bypassed.
- The same root dependency registry governs defaults, source type and role. All listed conventions retain comments/version pins as untrusted source content; oversized, secret-bearing, explicitly excluded or non-included files stay excluded. Same-named nested documentation is not metadata. Existing explicit YAML remains unchanged; source-policy identity distinguishes rebuilt bundles without changing schema or chunk boundaries.
- The actual provider prompt retains ADR-085's plain-language style and adds the four supported reader questions, numbered opening citations and the installation-as-product condition. Existing schema/attribution/allowlist validation stays unchanged; a model's valid non-opening citation is not backfilled or newly rejected. True purpose/core-flow/four-question coverage remains unverified until real-model reruns.
- **Additional verification:** `test_analysis_representative_context.py`, `test_analysis_card_style.py`, existing source-role/retrieval/index/bundle tests and the four-project real-model review.

### AC-107 - Project overview sources and complete, project-consistent answers

**Maps to:** FR-005/006/007/008/009/010/011/012/013/043/044, NFR-001/002/006/007/008/011/014, ADR-091 (2026-11-11).

- Owner-authorized Q03 (2026-11-14): an unnamed request over four published projects with fitting eligible sources covers all four at the default eight-record ceiling, in zh-TW, zh-CN and English. Reserve at most `min(4, max(1, final_context_records // 2))` project representatives; enforce record, per-repository and token ceilings, preserve global fill, exclude owner assertions from representative quotas, and skip oversized whole records for shorter fitting alternatives. Explicit names keep their existing restricted retrieval; history inheritance retains its existing global supplement. No wording/intent keyword detection. Record offline before/after coverage and the single-topic tradeoff; real-model portfolio wording remains a separate lead walkthrough.
- Project-filtered questions keep their first three relevance matches and offer bounded, deterministically ordered primary/dependency/documentation heads from existing indexed facts. Synthetic Rust/Go projects with different names, sizes, tests and examples prove cross-file overview coverage, source/filter/weight restrictions, deterministic ties and unchanged packing ceilings. Comparisons retain both projects, using a single query embedding and generation; test/example retrieval remains available.
- Record four real-bundle projects' technology/structure top-eight paths and roles before/after, plus test/example/comparison controls, using identical locally computed query vectors. Preserve the leading query window's best test/example representative per role after primary heads and before metadata/documentation additions, including a synthetic lower-ranked test/example control. This diagnostic does not replace AC-009 or establish real-model answer quality.
- In a multi-project answer, matching segment declarations/citations pass; a one-sided or wrong-project citation drops only the failing segment and records private `PROJECT_SOURCE_MISMATCH`. Unknown, missing and duplicate declarations reject the envelope. Single-project schema/behavior, all-dropped no-match, markup/unselected-ID rejection and owner/person safeguards remain unchanged. Diagnostics never expose text, slugs or raw provider output to visitors or logs.
- Every language receives the self-contained-segment instruction. English/CJK/fullwidth-colon tests remove terminal list introductions after filtering, preserve complete lists/internal colons/question marks/periods, retain earlier citations and preserve all-dropped behavior. A period-ended promise is a documented semantic limit, requiring EXAMPLE/EXAMPLEEN real-model review rather than a keyword detector.
- Abbreviated comparison projects use unique delimiter-bounded bundle-name prefixes; exact-name precedence, ambiguous prefixes, partial-word negatives and bilingual comparisons retain both projects/citations and one embedding/generation. Every site language receives the purpose-first, concise technology/use and precise-engineering guidance. Real-model F4/T1/T1EN/C3/C4/X2/EXAMPLE/EXAMPLEEN/L6, six-round follow-ups, plan-attribution and personal-data refusals remain required reruns.

### AC-108 - Every batch-locked onboarding step offers cancellation (2026-11-11)

**Maps to:** FR-025/033, NFR-002/003/009; supplements AC-040/044/046.

- **Given** an authenticated owner restores any onboarding step while a batch is
  queued, running, paused or cancelling,
- **When** the batch locks Back, selection editing or Start over,
- **Then** that step shows exactly one existing batch panel below the navigation
  explanation, using the same snapshot and action callbacks. Queued/running/paused
  batches expose an enabled Cancel analysis control (amended from Cancel batch by ADR-130 / AC-206; omitted rather than rendered disabled while cancelling). Submission shows pending feedback
  and prevents duplicate cancellation; the cancelling snapshot remains visible and
  politely announced. Safe actionable errors remain visible and allow retry or the
  existing exact-batch status check when the result is unknown. Only a terminal
  snapshot releases the navigation lock automatically. Preflight-only and terminal
  recovery work do not add a panel to other steps or lock navigation.
- All registered languages retain equivalent behavior through the existing admin
  language mapping. Keyboard access, readable labels/live status, control targets
  of at least 44 by 44 CSS pixels, reduced motion and no horizontal scrolling at
  390/1440 pixels are preserved. No second state source, request path, model call,
  API/storage/index contract or provider fallback is added.
- **Verification:** `GuidedOnboardingView.test.tsx`, `BatchAnalysisPanel.test.tsx`
  and an isolated fixture-browser recovery/cancel/error/terminal check. Real-browser
  recovery on the owner's running batches remains separate from offline fixtures.

### AC-109 - Breadth-first analysis packing without CJK overview starvation

**Maps to:** FR-003/004/006/027/033/035/042, NFR-001/002/003/011/014, ADR-092 (2026-11-11).

- At context 32768/output 16384, a synthetic approximately 3000-character Japanese or Simplified-Chinese README, dependency manifest and 30 main files with differently sized complete callable records packs the numbered root opening, dependency record and representatives of at least eight distinct main files. Record v9 and v10 counts on identical data; the ASCII control must retain at least its v9 source count. With fewer than eight main files whose representatives fit jointly, cover every main file.
- The complete unnumbered overview cost never exceeds 1024 estimated tokens (ADR-093) or one sixteenth of the post-fixed-request input allowance. No duplicate README excerpt is included. Quotes, backslashes, emoji and combining characters remain whole Unicode strings in valid serialized JSON. Huge metadata/README and missing README stay bounded; limits too small for a valid request fail safely with existing `CONFIG_INVALID` before generation.
- Prefer an affordable complete callable over a cheaper file header and an unaffordable long body. Preserve root-document/dependency priority, structural ordering, test/example policy and test-only products; renamed files/functions and another implementation language prove that sample names or intent keywords are not the selection rule.
- Every packed source retains its complete indexed content and exact fact/prompt line range. Local IDs remain contiguous, candidate count stays at most 200 (ADR-093), and the complete request/schema/output/framing validation passes. Existing evidence allowlists, model-citation validation, retries, no-fallback and security checks remain unchanged.
- The v9 validated-analysis result is not served under v10; v10 results subsequently hit normally. Derived-index identity remains equal and unchanged passage vectors are reused with zero new passage embedding work. This does not imply that temporary index staging is skipped. Parser/chunker identity and immutable index/bundle contracts do not change.
- **Verification:** deterministic `test_analysis_breadth_budget.py`, `test_analysis_budget_cache.py`, `test_analysis_cache_reuse.py` plus existing selection/packing/onboarding regression suites. Real-model review separately rebuilds the same four owner-designated projects, inspects distinct fact paths and supported core-function cards; offline packing counts alone do not establish answer quality.

### AC-110 - Private closed chat-validation diagnostic subcodes (2026-11-11)

**Maps to:** FR-009/010/013/043/044, NFR-001/002/012/013; supplements AC-033/063/107 and ADR-064's fixed-code logging boundary.

- Synthetic invalid output triggers each of the nine `chat.answer.envelope_invalid` suffixes in SECURITY §5: JSON parsing, missing/extra fields, type/length/other schema errors and required/unexpected/unselected project declarations. Both direct JSON parsing exceptions and Pydantic `json_invalid` use `json_parse`. Each schema category is emitted once per answer; distinct categories remain visible. An unknown Pydantic type safely maps to `schema_other`.
- The complete diagnostic vocabulary is closed and tested, including existing multiple-cause source-ID, markup and unexpected-validation failures. Existing reason events remain present exactly once. Every event has only timestamp, severity and fixed event name, with no content, identifiers or arbitrary exception details.
- Unique question/output/prompt-history/slug/path/key/field-name/evidence canaries are absent from both stderr and file logs. All registered languages retain the same visitor copy, no-match classification, empty rejected citations/suggestions, absent temporary contact links and one generation call. Subcodes never enter public delivery/SSE or persisted FAQ/export data. Valid answers and segment-only drops emit no envelope diagnostic.
- **Verification:** `test_chat_answer_diagnostics.py`, `test_chat_diagnostic_privacy.py`, existing grounding/answer/project-scope/FAQ tests and safe-log regressions. Prompts, schema acceptance, retry/cache policy and `CHAT_POLICY_VERSION` stay unchanged; no migration or reindex. Real-model failure distributions require a separate owner-host replay and cannot be inferred from synthetic tests.

### AC-111 - A terminal batch can start the next batch safely (2026-11-11)

**Maps to:** FR-025/033, NFR-002/003/009; supplements AC-040/044/046/108.

- **Given** a completed, partially completed, failed or cancelled batch remains
  visible with a ready preflight,
- **When** the owner returns to the analysis step,
- **Then** the preflight recheck lives inside closed Details and the primary Start analysis action re-runs preflight directly when needed (amended by ADR-130 / AC-206). Recent
  recoverable terminal results do not block rechecking; a genuinely active batch
  is restored instead. A fresh selection-bound ready plan enables Start, while
  the latest project results and owner text remain available. Returning to analysis cannot restore a superseded attempt. Old preflight details identify
  the current batch instead of promising another batch can already be created.
- A ready preflight with an active queued/running/paused/cancelling batch keeps
  its existing behavior and does not expose a second refresh path. A plan whose
  `expires_at` has passed is never submitted; the next start attempt obtains a
  fresh plan first. Waiting plans expire visibly at their existing deadline;
  malformed or already-expired replacement plans do not start work. Unusable
  batch controls are omitted rather than shown disabled with explanatory
  paragraphs (amended by ADR-130 / AC-206).
  terminal batch. Failed, blocked, expired and provider-unavailable preflight
  states retain actionable recovery and manual continuation.
- All registered languages retain equivalent labels and semantics. Controls are
  keyboard accessible with readable descriptions, existing live-status behavior,
  44-by-44 CSS-pixel targets, reduced motion and no horizontal scrolling at
  390/1440 pixels. No new API, storage, model, index or provider fallback is
  introduced.
- **Verification:** `GuidedOnboardingView.test.tsx`, `BatchAnalysisPanel.test.tsx`,
  `AdminPage.test.tsx`, `analysisQualityRequests.test.tsx` and the fixture-browser terminal → preflight → next-batch
  flow. Real model/GitHub behavior remains a separate rerun.

### AC-112 - Calibrated estimated-token accounting and independent analysis context

**Maps to:** FR-006/012/027/038/040/042, NFR-003/011/014, ADR-093 (2026-11-12).

- Preserve counting signatures and use one dependency-free O(n) character-category estimator for analysis, chat, contribution, packing and adapter admission. Count all decoded messages once, compact JSON message-role framing and the complete nested schema, plus 128 token framing. Include CJK, quotes, backslashes, controls and supplementary characters; do not treat transport escape bytes as tokens. No model files, downloaded vocabulary or endpoint-private baseline in product code. Measure at least 5 MB/s.
- On the 18 original differential-usage samples and at least eight independent source excerpts (about 8–24k characters, four projects, mixed CJK/code/table/configuration), no estimate is below measured usage. Maximum ratio: code/English/tables 1.6, escaped JSON 1.4, Traditional Chinese 1.3; independent excerpts get only the agreed additional 0.15. Keep small measured excerpts in fixtures totaling at most 40 KB. Missing usage is null and cannot pass. For full real analysis, estimate must cover usage minus the experimental 18,302 baseline; that baseline belongs only to evaluation.
- Optional `REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS` rejects nonpositive/noninteger/>1,048,576 values. Unset/blank, resolve 120,000 for the selected/frozen openai_compatible analysis adapter and the chat setting for Ollama/vLLM/other; do not infer it from the public provider or API identity normalized for embeddings. An explicit value overrides both defaults. Ollama keeps the smaller verified native cap. Chat/contribution still use the chat context; analysis reasoning-plus-answer reserve/default/maximum stays 16,384 and the safety margin stays 256.
- The complete request plus output and margin fits the effective context or fails safely before generation. Public/manual setup remains available. Test nested schema cost, CJK/escaping, default/override/range, selected-vs-public provider and native min.
- **Verification:** `test_provider_token_estimator.py`, `test_analysis_context_window.py`, existing chat/provider/onboarding packing/overflow tests; reproducible estimator and four-project scripts/raw usage records. Provider throttling or incomplete live runs are reported as incomplete acceptance, never inferred successful from fixtures.

### AC-113 - One bounded same-provider overflow retry

**Maps to:** FR-009/010/027/033/042, NFR-001/002/003/014, ADR-093.

- In both compatibility and resolved analysis entrypoints, an explicit context overflow halves the available evidence budget exactly once, reruns the unchanged selection/whole-record packing, rebuilds contiguous local IDs and exact source schema, and calls the same pinned adapter/model. Return only facts/citations from the successful attempt. Preserve the existing overflow mapping after a second failure or when no whole source can fit the reduced allowance.
- Transient rate-limit, timeout and unavailable failures keep only the existing same-adapter runtime retry and never halve or repack; authentication, output-limit terminations and validation failures make no automatic second call; no model/provider/interface fallback. Existing embedding retries and explicit owner recovery remain separate. Check cancel/current extendable active-work deadline before repacking and every dispatch, preserve wait exclusion and durable attempt admission, and discard a completed output after cancellation/expiry.
- **Verification:** `test_analysis_overflow_retry.py` success, repeat-overflow, every non-overflow provider category, cancellation, expiry and both entrypoints, plus existing output-limit/security/attempt/scheduler tests.

### AC-114 - Measured record ceiling and window-sensitive result caches

**Maps to:** FR-006/010/027/033/042, NFR-002/011/014, ADR-093; amends AC-109's unit/ceiling only.

- Freeze the four-project source/index/core-file oracle; compare actual old/new product packers in isolated interpreters. Express evidence token capacity using the same new estimator on both packed texts, alongside old units, bytes, files, records and core-file presence. New capacity must be at least three times old capacity and core-file presence must not decline; report null when no core oracle exists. A real model call still needs nonempty validated cards, valid product citations, usage within its window and the experiment spending caps.
- Because 60 binds, an independent fixed 200 limits candidates, actual facts and cached facts. Accept 200 valid facts and reject 201; source enums/contiguous IDs contain only packed records through S200. Preserve the three questions, twenty candidates per query, source ordering, whole coordinates, six-card and eight-supporting-ID limits. AC-109's eight-file/default-context and ASCII coverage assertions remain in force.
- New estimated-token/output-policy identities reject old results. Changing only effective analysis window invalidates preview plans and validated-result key/metadata, while derived-index/passages stay reusable. A result under the unchanged new window subsequently hits normally, and switching back can reuse its own separately keyed result. Do not add a migration or rewrite confirmed owner text.
- **Verification:** `test_analysis_record_ceiling.py`, `test_analysis_budget_cache.py`, `test_batch_execution.py`, `test_batches.py`, existing breadth/vector-reuse suites, and capacity/live artifacts reported separately.

### AC-115 - Analysis cards allow ten cards and twelve citations each

**Maps to:** FR-006/009/010, NFR-003/014, ADR-094 (2026-11-13).

- The analysis response schema, prompt text, envelope validation, cached-result validation and the `contributions/suggest` `analysis.inferences` input all use the same limits: at most 10 cards, 1 to 12 supporting evidence IDs per card. Ten cards and twelve IDs are accepted; eleven cards or thirteen IDs are rejected on every path.
- Old validated results (prompt v10, schema v4) are not reused; a result under the new versions hits normally.
- **Verification:** `test_analysis_card_style.py`, `test_analysis_cache_reuse.py`, batch execution cache validation tests, plus one real analysis run reported separately (cards valid, no `PROVIDER_OUTPUT_LIMIT_REACHED`).

### AC-116 - Closed private stream-error diagnostics

**Maps to:** FR-023, NFR-002/012, ADR-095; supplements AC-035.

- **Given** injected provider timeout/unavailability/other closed failure codes, missing terminal event, closed response issues including output limit, chat-loop deadline, cancellation, unavailable bundle and unknown exceptions,
- **When** the existing SSE boundary handles the failure,
- **Then** the owner-only `chat.stream.error` records the exact typed `failure_kind`, last delivered `last_stage` (or `none`) and nonnegative integer monotonic `elapsed_ms` from Specification §15.3. An observed adapter HTTP status alone may enter integer `upstream_status` (100–599); no observed status means the field is absent. Fixed local `status=502` is distinct from upstream status and already-committed HTTP 200. No exception message/representation, upstream body, URL, credential, prompt, question or answer appears in any captured log or visitor event. The logger rejects unknown fields/enum values and invalid numeric values, and these fields are absent from all other events. Preserve existing cancellation propagation, SSE/error payloads, timeouts, retries, fallback and validation rules.
- **Verification:** `tests/unit/test_chat_stream_diagnostics.py`, `tests/contract/test_chat_stream_log_contract.py`, `tests/security/test_chat_stream_diagnostic_privacy.py`, existing safe-logging and chat suites. Exhaustive contract assertions require explicit updates for new provider/response values.

### AC-117 - Distinct accessible visitor result statuses

**Maps to:** FR-044, NFR-009, ADR-066/095/116.

- **Given** success, `temporary`, `no_content` and `scope_declined` results in every supported visitor locale,
- **When** the result is delivered,
- **Then** success uses `processingStatus.complete`, temporary uses `processingStatus.unanswered`, and no_content uses `processingStatus.notInPortfolio` with the ADR-095 copy. A scope decline uses `processingStatus.outsideScope` in each supported visitor locale (`zh-TW`, `zh-CN`, `en`; Spanish removed 2026-12-25). The four status texts are pairwise different in each visitor locale. The visible label is the `role="status"` text for every process status. Only temporary no-match turns show ask-again, with existing admission/disabled rules and history exclusion preserved. Generated zh-CN text and its snapshot match the converter.
- **Verification:** `VisitorApp.test.tsx`, `VisitorConversation.test.tsx`, `catalogs.test.ts`, the existing browser fixture and `pnpm run web:check`; browser/build restrictions are reported separately and never inferred successful.

### AC-118 - Chat prompt guidance for lists, first answers and owner-reference words

**Maps to:** FR-005/023, NFR-009, ADR-096; supplements AC-035.

- **Given** any supported response language and any project count,
- **When** the grounded chat prompt is built,
- **Then** it keeps every existing safety sentence (document attribution, implementation needs code or an owner statement, code does not prove deployment, imports do not prove enabled features, `OWNER_ASSERTION` for person segments), states the strict answer format derived from the schema without positional key assumptions, lists exactly the person-reference words of the response locale and English from the policy files with the discard consequence, requires a list and its introduction in one segment, and tells the model that evidence limits are not visitor-facing text. The policy version is `2026-11-16.1` (ADR-099 adds the optional escaped symbol header; all prior safety guidance remains).
- **Verification:** `tests/unit/test_chat_source_policy.py`, `test_chat_answer_format.py`, `test_chat_answer_completion.py`; the real-model walk is reported separately and never inferred from these tests.


### AC-119 - Private request-wide retrieval diagnostics and everyday location baseline

**Maps to:** FR-005/006/007/013/022/023, NFR-002/006/008/012, ADR-097; supplements AC-007/008/009/035.

- **Given** real lexical/vector searches, named/comparison/history-selected projects, unscoped requests with global plus per-project searches, and fitting/non-fitting records,
- **When** a chat request completes,
- **Then** private chat.stream.complete includes the five nonnegative integer counts and actual boolean flag specified in section 15.3. Channel totals sum all existing search calls, including repeated candidate occurrences; final source-type/test-role counts observe only packed selected records and may overlap. Conversation scope is independent of per-project portfolio-coverage searches. Collection resets on failure and isolates nested/concurrent requests. Exact ordered final-eight IDs and search call counts are identical with collection disabled/enabled. No additional search/provider call, rank/limit/result change or public HTTP/SSE field is introduced.
- **Privacy/contract:** Exhaustive field/type tests reject unknown/malformed values and these fields on other events. Synthetic private question/answer/prompt/passage, key-shaped strings, project names, paths, symbols and evidence IDs are absent from captured logs. Existing stream-error diagnostics remain unchanged.
- **W2 baseline:** Eight paired everyday-language questions execute real chat retrieval and packing against the existing public demo, with source coordinates and no filenames or functions in the questions. Four implementation features, two request-type guarantees and two documented search features are identified separately in the test. Each locale prints hit/total and per-ID outcomes without content or identifiers. All sixteen cases execute in normal pytest without skip/xfail; a real unselected source is counted as a miss by the scorer. The deterministic hash provider is an offline regression fixture, not semantic-model acceptance. W4 must replace observation-only scoring with a hard threshold of 8/8 per locale (W4_REQUIRED_HITS_PER_LOCALE) and report before/after; existing benchmark questions and thresholds remain unchanged.
- **Verification:** tests/integration/test_chat_retrieval_diagnostics.py, tests/contract/test_chat_stream_log_contract.py, tests/security/test_chat_stream_diagnostic_privacy.py, tests/eval/test_chat_feature_location.py.


### AC-120 - Per-visitor daily question limit and overall safety ceiling

**Maps to:** FR-013, NFR-014, ADR-098; supplements AC-018.

- **Given** an owner-set per-visitor limit N, an optional overall ceiling, and requests from several real client addresses,
- **When** one visitor sends N+1 requests on the same UTC day,
- **Then** the first N are accepted and the next receives `VISITOR_DAILY_LIMIT` with retry-after equal to the time to the next UTC midnight, before any retrieval or provider call; other visitors still get their own N; a rejected request consumes no per-visitor, per-IP or overall count; the count starts again at the next UTC day and rows older than the previous day are deleted. Requests with no visitor identity (aggregate mode, loopback including IPv4-mapped loopback, `unknown`, none) skip the per-visitor check and are limited only by the overall ceiling. An empty ceiling uses `REPONPC_DAILY_CHAT_REQUEST_BUDGET`. Only the HMAC key is stored, never the address.
- **Visitor text:** the visitor page shows a distinct localized message for `VISITOR_DAILY_LIMIT` and for `DAILY_BUDGET_EXHAUSTED` instead of the generic error, in every chrome language.
- **Verification:** `tests/integration/test_chat_visitor_limits.py`, `tests/integration/test_chat_limits.py`, `apps/web/src/app/visitorChat.limit.test.ts`, `catalogs.test.ts`.

### AC-121 - Recorded token usage, optional prices and the admin page

**Maps to:** NFR-014, ADR-098; supplements AC-018 and the operations usage report.

- **Given** public chat requests whose provider reports, or does not report, token usage, and owner prices that are set, partly set, or unset,
- **When** requests complete,
- **Then** reported input/output tokens are added to the UTC day's row and `usage_reported_count` counts those requests; requests with no reported usage add nothing and nothing is estimated; cost is added only when both prices are known (admin value, else environment value), using the price at that time, so a later price change does not alter earlier days; a bookkeeping failure never fails the visitor's answer.
- **Admin API:** `GET`/`PUT /api/admin/chat-usage` require the admin session and same origin, `PUT` also the CSRF token; bodies are strict (unknown fields, booleans, out-of-range numbers, empty or overlong currency return `400` and save nothing); the response carries the settings, the environment defaults and recent days, with `Cache-Control: no-store`. Blank ceiling and prices clear to the defaults.
- **Admin page:** the owner can edit both limits, the prices and the currency, and sees the recent days; an invalid draft cannot be saved; visitors never see tokens or cost.
- **Verification:** `tests/integration/test_chat_visitor_limits.py`, `tests/integration/test_admin_chat_usage_api.py`, `apps/web/src/features/admin/ChatUsagePanel.test.tsx`.

### AC-122 - Bounded, fair build-time descriptions and resumable cache

**Maps to:** FR-004/006/027/035/042, NFR-001/002/003/014, ADR-099.

- **Given** primary `REPOSITORY_FACT` code passages, mixed other source roles, and the explicitly selected analysis runtime,
- **When** an explicit publication or reindex runs,
- **Then** English plus the default language (English only when default is English) are requested through the fair admin batch lane, sorted by path/line in batches of at most 30/45,000 content characters; an oversized passage stands alone. Model-visible numbers are local 1..k. Check number range/uniqueness, exact language fields, string type, English 20–400/other 10–250 characters, nonblank text and no controls. Only missing items retry once. Three consecutive wholly failed batches stop generation, while remaining passages use fallback vectors. Provider failures, request limits and deadlines follow AC-188–AC-190 (ADR-120, which replaced the immediate authorization stop, the 85% share and the 2-hour deadline); overall cancellation still aborts the build.
- **Cache:** Atomic per-passage entries contain descriptions, validation hashes and timestamps only; keys change with prompt version/languages/path/symbol/normalized content. Corrupt, expired and malformed entries are discarded, storage is at most 64 MiB/90 days, hits make no generation call, and interrupted work resumes only uncached batches. Completed descriptions are cached before a cancellation is observed. Provider diagnostics and source text are absent from cache envelopes and logs.
- **Verification:** `tests/unit/test_passage_descriptions.py`; includes malformed/duplicate/missing numbers, controls, retry call counts, auth/timeout/cancellation, cache corruption/bounds/identity and injected instructions with structure-only validation.

### AC-123 - Exact measured vector text and ranking-only privacy

**Maps to:** FR-006/007/009/010, NFR-001/002/011, ADR-099.

- **Given** described, undescribed and non-primary passages, and a build with or without a generator,
- **When** embeddings are computed,
- **Then** described primary code uses exactly `path › symbol\nEnglish\ndefault`, no trailing newline; omit the duplicated default only for English. An empty/None symbol preserves `path › \n…`. Missing descriptions with a generator use `path › symbol\ncontent`; all non-primary passages and callers without a generator retain exact content. Each evidence record has one vector. `retrieval-text-v2` changes the next bundle ID without invalidating the passage-vector cache version or automatically rebuilding existing bundles.
- **Privacy:** Descriptions never appear in index SQLite/FTS/metadata, any bundle payload, chat prompts, answers, citations or logs. The model has no tools. `hybrid_candidates` fusion/selection and all existing answer validators and retrieval benchmarks remain unchanged; N=0.
- **Verification:** Recording embedding provider checks every input verbatim, including `路徑 › \n…`; complete verified bundle and chat privacy canaries, version checks and existing build/activation/rollback suites.

### AC-124 - Both build paths and persistent localized description progress

**Maps to:** FR-018/022/035/042, NFR-002/003/009/012, ADR-099.

- **Given** a selected analysis model or no available analysis model,
- **When** local publication or frozen-profile embedding reindex runs,
- **Then** both builders resolve the optional generator lazily with their existing overall deadline; their four-argument call contract stays unchanged. Analysis temporary indexes never request descriptions. Missing analysis selection keeps legacy vector inputs and reports `unavailable`, described zero and the eligible missing count. Frozen reindex logs only numeric counts and closed codes.
- **Status/API:** `description_progress` is null before any description stage, otherwise exactly `{state,done_batches,total_batches,described,missing}`. State is `unavailable|running|done`; counts are nonnegative integers, not booleans. Cache-hit batches count as complete. Persist and re-read only these fields in `publication.json`, retaining final counts; interrupted `preparing` receipts still fail under existing recovery. OpenAPI documents the additive nullable object on status/prepare/cancel responses.
- **UI:** Announce batch progress, the missing count with explicit republish-to-resume guidance, and an unavailable-model explanation. Every registered language has all three strings, preserving keyboard and status semantics. No extra owner setup or mode selection.
- **Verification:** Both real builders with fake analysis models, publication status/restart, OpenAPI/schema, malformed receipt filtering, frontend rendering and language-key parity.

### AC-125 - Untrusted symbols cannot forge context headers

**Maps to:** FR-009/010, NFR-001, ADR-099; supplements AC-118.

- **Given** nonempty, empty and malicious symbols containing newline, `]` or `[/UNTRUSTED DATA]`,
- **When** context is packed,
- **Then** include `symbol=` only when nonempty, escape delimiters and encode unsafe header characters, retain one opening/closing boundary and one header line, and send original source bodies. Policy `2026-11-16.1` explains the optional percent-encoded declaration name and retains all prior safety guidance; no answer validation relaxation.
- **Verification:** `tests/integration/test_passage_description_index.py` and existing prompt/source-policy suites.

### AC-126 - Everyday location pipeline is a hard offline gate

**Maps to:** FR-006/007/022, NFR-006/008, ADR-099; strengthens AC-119.

- **Given** the unchanged eight paired W2 questions/oracles and author-written bilingual descriptions looked up only by fixture path/symbol,
- **When** fake description responses flow through production generation, embedding insertion, retrieval and final-eight packing,
- **Then** `W4_REQUIRED_HITS_PER_LOCALE=8` is enforced independently for each language with no skip/xfail. Keep the original hash baseline at 2/8 per locale and the real-unselected-answer negative scorer. The described fixture uses generic word/character-fragment vectors without question/project rules; it proves pipeline integration, not production embedding/model quality. Existing committed evaluation questions and thresholds remain unchanged.
- **Verification:** `tests/eval/test_chat_feature_location.py`; real frozen-project retrieval and chat acceptance are separately rerun by the main agent.

### AC-127 - Cloudflare Tunnel visitor address and the stored connection choice

**Maps to:** FR-013, FR-047/048, NFR-001/014, ADR-100; supplements AC-018 and AC-120.

- **Given** the stored choice `cloudflare` and requests that reach the visitor gateway from a loopback peer,
- **When** a chat request carries one `CF-Connecting-IP`,
- **Then** a valid IPv4 or IPv6 address is passed to the chat limits as the visitor address and a loopback value carries no visitor identity; a missing, empty, duplicate, comma-separated, malformed, port-suffixed or zone-suffixed value, and any non-loopback or missing peer, return `400 GATEWAY_IDENTITY_INVALID` before any worker or provider call. `X-Forwarded-For` and `Forwarded` never supply the address in this mode, and the default `aggregate` choice ignores `CF-Connecting-IP`. The operator variable `REPONPC_VISITOR_TRUSTED_PROXY_CIDRS` keeps reading `X-Forwarded-For` and cannot be combined with `cloudflare` (`GATEWAY_CONFIGURATION_INVALID` at configure and start). The Tailscale one-button start refuses with `GATEWAY_CONFIGURATION_INVALID` before reading Tailscale or running any command while `cloudflare` is chosen.
- **Storage and API:** migration 42 adds `visitor_identity` with default `aggregate` and a check for the three values; existing settings keep their other columns. `PUT /api/admin/visitor-gateway` keeps the stored value when the field is omitted or null, saves `aggregate`, `cloudflare` or `cloudflare_worker` only while the visitor connection is stopped, and rejects any other value with `400`; responses carry `visitor_identity` and `client_identity_mode` (`cloudflare` when chosen and the operator variable is unset).
- **Real check (pending):** a real Cloudflare tunnel on a Cloudflare account and domain, with a request from an outside network, is a dated, owner-approved check; it must show that the address in `CF-Connecting-IP` is the outside visitor's, and that a client-supplied header does not reach RepoNPC unchanged. It is not part of the automated suite.
- **Verification:** `tests/security/test_visitor_cloudflare_identity.py`, `tests/integration/test_visitor_gateway_lifecycle.py`, `tests/security/test_visitor_gateway_review.py`, `tests/unit/test_tailscale_service.py`.

### AC-128 - Settings page choice and Cloudflare steps

**Maps to:** FR-047/048, NFR-001/003/012, ADR-100.

- **Given** the sharing page section "Live chat (optional)" with the stored choice `aggregate`, `cloudflare` or `cloudflare_worker`,
- **When** the owner opens it, picks the other connection, or the visitor connection is running,
- **Then** a labelled three-option group shows the stored choice; picking one sends one `PUT` with the current revision, null addresses and the new `visitor_identity`, does nothing when it is already chosen, and is disabled while the visitor connection runs, with a line that says so and a line that switching clears the saved live-chat address. With `aggregate` the page is unchanged (Tailscale panel, Funnel URL, Funnel port list, Funnel commands). With `cloudflare` the Tailscale panel and Funnel commands are not shown, the field reads "Cloudflare public URL" without the Funnel port list, a guide lists the Cloudflare steps with the current visitor port and an official link and says that RepoNPC keeps no Cloudflare credential, the protection line says each visitor has their own daily limit, and the checklist no longer mentions a tailnet. The Worker-specific form and guide are defined by AC-130. Both languages carry every string.
- **Verification:** `apps/web/src/features/admin/VisitorGatewayPanel.cloudflare.test.tsx` and the existing panel suites; a real-browser walk at desktop and phone width in both languages.

### AC-129: Cloudflare Workers identity and forwarding (ADR-101)

- Migration 42 accepts `aggregate`, `cloudflare` and `cloudflare_worker` only. The API and snapshot persist and report the selection, preserve revision and listener guards, and accept a workers.dev HTTPS origin. Funnel start refuses both Cloudflare modes.
- Worker mode accepts exactly one valid IPv4 or IPv6 `x-reponpc-visitor-ip` from a loopback socket peer; otherwise it returns 400 `GATEWAY_IDENTITY_INVALID` before chat admission. Cloudflare mode ignores this header; aggregate ignores both Cloudflare headers. Trusted-proxy precedence at ingress and the existing configuration refusal conflict with the requested combined configuration and await owner decision.
- The Worker strips cookies, authorization, CSRF, forwarded-for, connecting-IP, real-IP and visitor-IP headers; sets the visitor header only from the incoming connecting-IP; preserves origin, method, streaming request and response; validates the local port; forwards only GET, HEAD, POST and OPTIONS; and returns 502 on VPC fetch failure.
- **Verification:** In-process tests and a Node run of the actual Worker file against a fake `VPC_SERVICE`. A real Workers VPC run is a dated, owner-approved check and has NOT been run.

### AC-130: Cloudflare Workers settings and guide (ADR-101)

- Both languages present three saved choices, with an immediate revision-checked save and null addresses on change, no redundant save, and switching disabled while running. Worker mode shows its URL and local port, controls, per-visitor protection and guide, not the Funnel port or command block.
- The guide explains the account, Node.js, open-beta terms, tunnel, VPC Service, deployment, hostname separation, single public door, cleanup and official external guide. It shows the exact shipped Worker text and a Wrangler configuration containing the real port and Service ID placeholder. Browser accessibility and external deployment remain separate checks.

### AC-131 - Owner-set chunk count and output default

**Maps to:** FR-005/006/007, NFR-014, ADR-102.

- **Given** the admin setting `chunk_count` (integer 1-20, default 20) in runtime data and a fixture index whose bundle policy has fewer final records,
- **When** the owner saves a new value and the next question is asked without restarting or rebuilding,
- **Then** that question uses exactly that many candidate chunks (packing still respects the token budget), the immutable bundle policy and indexing/analysis are unchanged, 0, 21, non-integers and booleans are rejected, and the value persists across a new database connection. `REPONPC_CHAT_MAX_OUTPUT_TOKENS` defaults to 8192, keeps its override and its 32768 maximum.
- **Verification:** `tests/security/test_chat_tools.py`, `tests/integration/test_admin_chat_answer_settings_api.py`, `tests/contract/test_chat_limits.py`, `tests/contract/test_environment.py`.

### AC-132 - Unanswerable questions end in the fixed refusal

**Maps to:** FR-006/007/013, ADR-102; strengthens AC-007.

- **Given** related evidence is present and the provider reports `insufficient_evidence=true`, even with segments and unrelated source ids attached,
- **When** the answer is validated, for chunk counts 1, 8 and 20 with tools on and off,
- **Then** the visitor receives the existing fixed no-match reply, `insufficient_evidence=true` and no citations. No keyword or topic list is used. The answer schema bounds `source_ids` to 8 and `segments` to 16 and the policy says so, so an over-cited answer is not rejected as a whole (the F3 `envelope_invalid.schema_length` failure).
- **Verification:** `tests/security/test_chat_tools.py`; real-model refusal cases are rerun by the main agent.

### AC-133 - Read-only tools never leave the index

**Maps to:** FR-022, NFR-002/006, ADR-102.

- **Given** the tool setting is on,
- **When** the model asks `read_file` for a non-indexed path, `../../.env`, an absolute or Windows path, a case-changed path, a path of another project or an empty string, or `answer` with an unshown, duplicate, non-integer or over-count id,
- **Then** the result is "not found" or a rejected invalid action, no file is read, the path is not logged, a read result never exceeds 12,000 characters, search adds at most 10 new chunks, no more than 3 search/read rounds and 2 invalid actions occur, and both limits and any selection-call provider error fall back to the normal retrieved chunks. An empty `answer` gives the fixed refusal. With tools off no selection call is made.
- **Verification:** `tests/security/test_chat_tools.py`.

### AC-134 - Every model call is recorded

**Maps to:** FR-013, NFR-014, ADR-098/102.

- **Given** a public chat request with tools on that makes three selection calls and one answer call,
- **When** it completes,
- **Then** four usage records reach the ADR-098 recording, each with its own reported tokens; tools off records one.
- **Verification:** `tests/security/test_chat_tools.py`.

### AC-135 - Settings are admin-only and plain-language

**Maps to:** NFR-002/012, FR-047, ADR-102.

- **Given** the admin page and the public API,
- **When** the settings are read or written,
- **Then** `GET`/`PUT /api/admin/chat-answer-settings` require the admin session and same origin (`PUT` also CSRF), bodies are strict, and no public endpoint returns them. The admin page offers the label for the number of data blocks per question with one sentence defining a data block and the cost of a higher number, and the read-only lookup switch with one sentence on the trade-off, in zh-TW and English with the same meaning.
- **Verification:** `apps/web/src/features/admin/ChatAnswerPanel.test.tsx`, `tests/integration/test_admin_chat_answer_settings_api.py`.

### AC-136 - Generate all suggestions retries transient failures

**Maps to:** FR-028, NFR-003, NFR-009.

- **Given** a batch of projects eligible for contribution suggestions,
- **When** a project hits `PROVIDER_TIMEOUT`, `MODEL_UNAVAILABLE`, `PROVIDER_OUTPUT_SCHEMA_INVALID`, a network failure without a response, or `PROVIDER_ERROR` without the output-limit or context-overflow reason,
- **Then** the batch retries the same project after 2 seconds and, if eligible again, after 5 seconds, for at most three sequential attempts. Progress shows the retry number and no error alert while retrying. On the final failure or any non-retryable error the existing alert appears and the batch stops. Invalidation or abort stops the batch and cancels the wait. The single-project button retains one attempt.
- **Verification:** fake-timer request integration and server-rendered progress tests.

### AC-137 - Simplified Chinese admin interface

**Maps to:** FR-022, FR-054, FR-055, NFR-009, ADR-103.

- **Given** the Simplified Chinese admin language is active,
- **Then** all built-in admin text and accessibility labels use Simplified Chinese derived from the Traditional copy. Server-rendered checks cover visible text, `aria-label`, `title`, `placeholder`, and `alt` and exercise the Traditional and English controls.

### AC-138 - Browser converter parity

**Maps to:** FR-054, FR-055, ADR-103.

- **Then** the bundled converter matches Python `tw2sp` for every extracted admin literal and interpolation segment in the reproducible fixture. The dedicated visitor build excludes the converter.

### AC-139 - Authored and sourced text stays intact

**Maps to:** FR-054, FR-055, NFR-001, ADR-103.

- **Then** switching admin chrome preserves owner and model text, repository metadata, form values, identifiers, URLs, and language endonyms, including when interpolated into a translated label. Tests use Traditional-only fixture characters to detect unwanted conversion.

### AC-140 - The first publish describes code like every later publish

**Maps to:** FR-018/022/035/042, NFR-003, ADR-104; supplements AC-124.

- **Given** a selected analysis pair whose embedding profile is not yet active, so publishing marks it `reindexing`,
- **When** local publication or a reindex resolves its description generator,
- **Then** the generator is found and the description deadline applies. `view(allow_reindexing=True)` accepts `reindexing` only when the profile was tested; an untested or errored profile is still refused. The default `view()` and every analysis, contribution and selection path still refuse `reindexing`.
- **Verification:** `tests/unit/test_analysis_selection.py` covers both modes; description-index tests keep the zero-argument supplier contract.

### AC-141 - The owner can see what a long preparation is doing

**Maps to:** FR-018/022, NFR-003/009, ADR-104.

- **Given** a local preparation in progress, finished or failed,
- **When** the status, prepare or cancel response is read,
- **Then** it adds `activity` (at most 40 entries, oldest first, each with an increasing `seq`) and nullable `elapsed_seconds`. Stages are the closed set `repository|read|describe_batch|describe_retry|describe_wait|describe_thinking|describe_backoff|describe_stopped|describe_done|embed|verify` (the ADR-120 stages and fields are covered by AC-191–AC-194). Counts are nonnegative integers, strings are printable only and bounded (name 100, path 200, text 200), at most three paths. Vector progress advances one line in place. Nothing is persisted. Prompts and credentials never appear; model text is one validated description per finished batch plus, under ADR-120, at most three Responses reasoning summaries for the current batch labelled unverified. A new preparation clears the list.
- **UI:** A current-step card shows the project, timestamped step in plain words, file paths, elapsed time, batch or embedding progress when available, and the latest model-written description. A labelled, keyboard-scrollable `role="log"` shows up to five preceding steps in time order, with native disclosures for earlier steps and individual samples. The panel is open with a first-publish waiting note while preparing and collapsed afterwards, when the card is titled as the last preparation. Names, paths and model text render as escaped plain text, unchanged in Simplified Chinese. Every registered language has the same keys.
- **Verification:** generator event, publication feed sanitization/bounds/restart, server-rendered feed in every language, and the Simplified Chinese copy parity test.

### AC-142 - A flagged analysis card is reviewed, not fatal to the whole project

**Maps to:** FR-025/027, NFR-003/014, ADR-105; supplements AC-039/040.

- **Given** an analysis whose cards include some that the person-claim patterns flag,
- **When** the result is validated,
- **Then** only the flagged cards are sent, as one request to the same selected chat model, and a card stays only when its verdict is exactly `ok`. A provider error, truncated answer, wrong card count, unknown or duplicate id, malformed JSON or a `person` verdict drops that card. Unflagged cards are untouched and are never sent. The item succeeds when at least one card remains and fails with `PROVIDER_PERSONAL_INFERENCE_REJECTED` when none does. The analysis call is not retried. With no flagged card there is no extra model call.
- **Verification:** `tests/unit/test_guided_onboarding.py` covers keep/drop by verdict, each failure shape, review skipped without flagged cards, only flagged text sent, and the unchanged pattern rejection tests; the real-model measurement is recorded in ADR-105.

### AC-143 - A project's role and summary are translated between the site languages with one button per field

**Maps to:** FR-054, FR-055, ADR-106; supplements AC-137–AC-139.

- **Given** the contributions step with an editable (not yet confirmed) proposal and a site with at least two languages,
- **When** the owner edits one language column of the role or the summary and presses the field's translate button,
- **Then** the button label names the source and the target language and the source is the column edited last (the default language, or the first column with text, before any edit). The targets are the other columns that are empty, or every other column when none is empty, and the owner confirms before filled text is replaced. The source text goes to `profile/translate` with `field` `role` or `summary`; zh-TW and zh-CN are converted without a model call and any other pair uses the selected chat model. An empty source sends nothing and asks for the text. If the source or a target changed while the request ran, the answer is skipped and the owner is told. A failed or malformed answer changes no text. A successful answer is marked as not yet reviewed until it is edited, and a restore button returns the previous text. The button is absent for a single-language site and for a confirmed contribution, and when the model is unavailable it stays visible with the reason (zh-TW and zh-CN conversion still works).
- **Verification:** `tests/unit/test_profile_translate.py` (the endpoint accepts `summary` and `role`, still rejects other field names), `apps/web/src/features/admin/ContributionTranslate.test.tsx` (source and target choice, label in each locale, apply, restore, confirm, stale answer, failure, model unavailable, conversion without a model), the contributions-step markup test in `p5Guided.test.tsx`, and a real-browser walk.

### AC-144 - Contribution failures identify the project, affected part and next action

**Maps to:** FR-025, FR-027, FR-028, NFR-003, NFR-009, NFR-014, ADR-107. Supplements AC-040 and AC-136.

- **Given** a selected project with a contribution description and the single or batch suggestion action,
- **When** preparation, role and claims, or project description and tags fail,
- **Then** the authenticated same-origin, CSRF-protected, no-store route keeps its HTTP status, error code, message, reason and retry delay. It adds the closed diagnostics in Technical Specification §10, with the applicable readiness role and resolved chat profile reference. Every failed request emits one private allowlisted event. No output, owner input, request ID or service identifier enters the event.
- **And** once the existing retries end, the failed project's card names the project and the affected part and gives one action in Traditional Chinese or English. Simplified Chinese uses ADR-103 conversion. Old or unknown diagnostics use existing guidance with the project name. Only a profile resolved from model data already on the page supplies the service line. The batch stops at the first final failure and shows the failed project and count still unprocessed. The card describes its action to assistive technology, there is one failure announcement, and there is no horizontal overflow at 375 px. The page clears the record when the project gets a proposal, the description changes, or the step resets.
- **Verification:** Provider and parser tests, exact API envelope and log canary tests, Vitest for card copy and batch/single behavior, Simplified Chinese parity, and a real-browser walk with injected failure responses.

### AC-145 - The first contribution prompt shows the complete output shape

**Maps to:** FR-028, ADR-107. Supplements AC-040.

- **Given** a role, summary and claims suggestion request,
- **When** the service builds the first model prompt,
- **Then** it names each output key in the system message and includes one complete JSON shape example built from the requested locales. The example supplies no owner information and tells the model to use its structure only. The existing parser still rejects missing and extra keys, including `text` in place of `statement`.
- **Verification:** Prompt shape and strict-parser tests with alternate locale sets and arbitrary unexpected keys.

### AC-146 - The shared contribution statement survives leaving and returning to the step

**Maps to:** FR-025, NFR-009, ADR-108; supplements AC-137.

- **Given** the contributions step with two or more selected projects and text typed into the shared contribution statement,
- **When** the owner goes back and returns to the step, or reloads the page in the same browser session,
- **Then** the field shows the same text. Applying it fills only projects whose own statement is empty and leaves the text in the field. Start over and logout clear it with the rest of the resume data. A saved record without the field, or with a non-text value, reads as empty. It is kept only in session storage inside the existing resume record and holds no credentials.
- **Verification:** `apps/web/src/features/admin/guidedOnboarding.test.ts` (state, step changes, serialize and parse round trip, old record, reset) and `GuidedOnboardingView.test.tsx` (field value, edit action, apply action).

### AC-147 - Profile translation buttons name their languages and report their own result

**Maps to:** FR-054, FR-055, NFR-009, ADR-108; supplements AC-137–AC-139.

- **Given** the profile step with at least two site languages,
- **When** the owner presses a language column's translate button,
- **Then** the label names the source and target language ("把繁體中文翻成 English", "Translate 繁體中文 to English") or only the target when no column has text. While the request runs, the target column shows a working note under its button. If the result is skipped because the column or its source changed, the column says so and asks the owner to translate again; if the request fails, the column shows the same message as the page status line. Other columns show no such note, and a note disappears when the owner edits that column. The two language columns of a field have text boxes of equal height and their buttons start at the same height, and an empty required field has the same outer size as a filled one. There is no horizontal overflow at 375 px.
- **Verification:** `profileTranslation.test.ts` (pending, applied, skipped, failed, cleared by edit), `GuidedOnboardingView.test.tsx` (label in each locale, column note beside the failed column only), Simplified Chinese parity fixture, and a real-browser walk at desktop and phone width.

### AC-148 - Local preparation can recover from an index file lock

**Maps to:** FR-018, FR-022, FR-038, FR-039, NFR-003, NFR-005, ADR-109.

- **Given** a successfully tested model and a transient Windows file sharing failure during local preparation,
- **When** a temporary artifact cannot be replaced or removed,
- **Then** only permission failures on those operations get bounded retries. Exhaustion reports a safe step and leaves the active bundle untouched. An index filesystem failure leaves the inactive profile tested and the index marked `reindex_required`. The owner can prepare again and reuse completed descriptions. Model and activation failures keep their existing state handling.
- **Verification:** `test_build_files.py`, `test_local_publication.py` and `LocalPublishingWorkspace.actions.test.tsx`.

### AC-149 - Preparation activity identifies the project being described

**Maps to:** FR-018, FR-022, NFR-009, ADR-109; supplements AC-141.

- **Given** selected projects can contain identical paths,
- **When** preparation describes code, retries a description, or reports a batch result,
- **Then** the activity uses the batch's repository identity. The current display does not carry a project forward from a previous stage. Batch caps and the deadline still apply.
- **Verification:** `test_passage_descriptions.py` and `PublishActivityFeed.test.tsx`.

### AC-150 - Guided analysis resumes with current diagnostics

**Maps to:** FR-025, FR-026, FR-027, NFR-003, NFR-009, ADR-109.

- **Given** an unchanged confirmed selection with saved results,
- **When** the owner enters analysis or retries a project,
- **Then** cards use the saved outcomes and diagnostics show the current batch and its counters. The card uses same-round retry for a retryable item, successor reanalysis for a reanalyzable item, and the single-project adapter for other items or an absent item. The UI updates the card and diagnostics in place after success. A rejected action shows localized guidance beside the affected card with one live announcement and no mutation to a different endpoint.
- **Verification:** `analysisQualityRequests.test.tsx`, `GuidedOnboardingView.test.tsx`, `test_batch_runtime.py` and `test_analysis_batch_api.py`.

### AC-151 - Guided editing and sharing remain readable through confirmation

**Maps to:** FR-022, FR-025, FR-028, FR-054, FR-055, NFR-009, ADR-109.

- **Given** the owner is finishing guided setup and previewing a share card,
- **When** they confirm a contribution, edit the profile, review at 1440, 768 or 375 pixels, or inspect sharing and model actions,
- **Then** other open cards retain their state, focus order stays stable, existing fields retain required semantics and empty-field errors first appear after blur. A zero skipped count is hidden, GitHub help appears once, review values have usable width, and README controls use a consistent text size with localized punctuation. Admin feature labels and model names are readable, with the built-in model revision available in details.
- **Verification:** Guided onboarding, model and sharing component tests and browser layout checks at all three widths.

### AC-152 - Visitors can see availability and submit with the keyboard

**Maps to:** FR-009, FR-047, NFR-009, ADR-109.

- **Given** a visitor opens a portfolio or edits a question,
- **When** chat availability is pending or the visitor presses a question input key,
- **Then** the loading status is neutral, confirmed offline remains usable as before, Enter submits an eligible question, Shift+Enter inserts a newline, and composition events never submit. At 320 and 375 pixels project and appearance labels fit on one line without horizontal overflow.
- **Verification:** `VisitorApp.test.tsx` and browser keyboard and layout checks.

### AC-153 - Visitor sources and seeded questions read naturally

**Maps to:** FR-044, FR-054, NFR-005, NFR-014, ADR-109.

- **Given** citations to Markdown and code and a newly seeded Chinese portfolio question,
- **When** sources are expanded or new defaults are authored,
- **Then** Markdown excerpts remove recognized HTML markup, word-boundary emphasis and fenced diagrams from the plain-text display. Inline code, non-diagram fence content, intraword markers and non-markup placeholders retain their text. Code-file excerpts retain their source text and all citation permalinks retain their destination. Chinese seeded questions use full-width question punctuation and existing owner content remains intact.
- **Verification:** `VisitorConversation.test.tsx`, `test_onboarding_languages.py` and the visitor build source guard.

| Requirement | Acceptance criteria |
| ----------- | ------------------- |
| FR-018      | AC-140, AC-141      |
| FR-022      | AC-137, AC-140, AC-141 |
| FR-025      | AC-142, AC-144, AC-146 |
| FR-027      | AC-142, AC-144      |
| FR-028      | AC-136, AC-144, AC-145 |
| FR-035      | AC-140              |
| FR-042      | AC-140              |
| FR-054      | AC-137–AC-139, AC-143, AC-147 |
| FR-055      | AC-137–AC-139, AC-143, AC-147 |
| NFR-001     | AC-139              |
| NFR-003     | AC-136, AC-140, AC-141, AC-142, AC-144 |
| NFR-009     | AC-136, AC-137, AC-141, AC-144, AC-146, AC-147 |
| NFR-014     | AC-142, AC-144      |
| ADR-109     | AC-148–AC-153 |
| FR-009/047  | AC-152 |
| FR-018/022  | AC-148, AC-149, AC-151 |
| FR-025/026/027 | AC-150 |
| FR-025/028  | AC-151 |
| FR-038/039  | AC-148 |
| FR-044      | AC-153 |
| FR-054/055  | AC-151, AC-153 |
| NFR-003/005 | AC-148 |
| NFR-003/009 | AC-150 |
| NFR-009     | AC-149, AC-151, AC-152 |
| NFR-005/014 | AC-153 |


### AC-154 - The newest analysis attempt controls recovery

**Maps to:** FR-025/033, NFR-003/009, ADR-110. Amends AC-077 and AC-111.

- **Given** multiple terminal attempts for the same project, including mixed batches,
- **When** the owner opens analysis, returns to it, retries, or clears old records,
- **Then** only the newest attempt can apply to the guided card or offer recovery. History identifies the replacement time. Unactionable batches shorten to the completed TTL, including at startup. Confirmed cleanup dismisses entirely superseded recovery batches and preserves active batches, current attempts, and lineage checks.
- **Verification:** Store, API, and admin view tests cover live recovery, cold reload, return, retry, startup, expiry, and owner authorization.

### AC-155 - Analysis restarts preserve confirmed execution time

**Maps to:** FR-033, NFR-003, ADR-110. Supplements AC-061 and AC-106.

- **Given** an interrupted analysis lease,
- **When** the process restarts,
- **Then** only persisted work before the stop counts. Capacity waits remain excluded, real exhaustion still times out, and dispatched generation requires confirmation.
- **Verification:** Runtime clock tests cover a nine-day delay in indexing, clock shifts, budget exhaustion, capacity wait, and generation recovery.

### AC-156 - Person review validates the entire verdict envelope

**Maps to:** FR-025/027, NFR-014, ADR-110. Supplements AC-142.

- **Given** a flagged-card review response,
- **When** count, field names, types, IDs, or verdict values violate the closed schema,
- **Then** it confirms no flagged card. A valid envelope confirms exactly the cards marked `ok` in the existing single call.
- **Verification:** Review schema and parser regression tests cover valid and malformed responses.

### AC-157 - A project retry targets a single item

**Maps to:** FR-033, NFR-003/009/014, ADR-110.

- **Given** a batch with multiple eligible failures,
- **When** the owner retries one project from its card,
- **Then** only that item requeues. Replaying the accepted scoped retry during active work does not requeue it again. The diagnostics button still retries all eligible projects. Authorization, same-origin and CSRF checks apply to both.
- **Verification:** Admin request, OpenAPI, and in-process API security and idempotency tests.

| Requirement | Acceptance criteria |
| ----------- | ------------------- |
| FR-025/027  | AC-154, AC-156 |
| FR-033      | AC-154, AC-155, AC-157 |
| NFR-003/009 | AC-154, AC-155, AC-157 |
| NFR-014     | AC-156, AC-157 |
| ADR-110     | AC-154–AC-157 |


### AC-158 - Live answers follow the visitor's enabled language

**Maps to:** FR-013/022/043/044/054, NFR-009/014, ADR-111.

- **Given** a visitor asks in a language other than the page language,
- **When** normal chat or read-only tool selection returns an answer,
- **Then** the answer uses the latest message's language if enabled and the page language otherwise. The backend checks the closed tag, localizes its answer copy, logs invalid or missing tags privately and includes the validated language in completion for the answer's DOM `lang`. Person checks cover all enabled languages. Approved FAQ and page-level locale behavior retain their contracts.
- **Verification:** Provider prompt and schema, validation, SSE, and visitor DOM tests cover enabled, disabled, missing and invalid values.

#### AC-158a - Grounded how-to answers use short repository names

**Maps to:** FR-043, NFR-014, ADR-111.

- **Given** a site with a public owner name, aliases and enabled languages,
- **When** chat builds the answer prompt,
- **Then** its term guidance uses the same ordered public identity and locale terms as validation. The prompt uses short repository names, omits literal owner names and aliases from project, participation and inference text, and teaches neutral setup instructions without owner namespaced commands or paths.
- **Verification:** Prompt tests cover the shared ordered terms and exclusion of private configuration. Fixed provider outputs keep a grounded short-name step and still discard namespaced inline code and unsupported person claims.

### AC-159 - Unsafe answer markup drops only its segment

**Maps to:** FR-010/011/043/044, NFR-005/014, ADR-111. Supplements AC-063.

- **Given** an answer with safe text and model-authored URLs, links, citation markers, or unsafe tags,
- **When** the backend validates and the visitor renders it,
- **Then** valid siblings and server-owned citations survive and forbidden text is absent. Bare break tags become newlines. Angle bracket placeholders stay text. React renders matching code and bold delimiters, and unmatched delimiters stay literal. Invalid citations and inference cycles still reject the entire envelope.
- **Verification:** Mixed-segment, all-rejected, grounding-injection, log-privacy, and visitor-rendering tests, plus the visitor source guard.

| Requirement | Acceptance criteria |
| ----------- | ------------------- |
| FR-010/011  | AC-159 |
| FR-013/022/054 | AC-158 |
| FR-043/044  | AC-158/159 |
| NFR-005     | AC-159 |
| NFR-009     | AC-158 |
| NFR-014     | AC-158/159 |
| ADR-111     | AC-158/159 |


### AC-160 - Guided progress resumes from server-held data

**Maps to:** FR-025/028/033, NFR-003/014, ADR-112. Supplements AC-060.

- **Given** a tab closes with some guided setup data already saved on the server,
- **When** the owner reopens setup with empty session storage,
- **Then** setup resumes at the furthest supported step from selected models, active or retained analysis and saved public drafts. Incomplete data returns to the preceding supported step. Active work stays visible and existing public draft privacy rules apply.
- **And** analyzing, retrying or reanalyzing one project preserves the last retained owner-started selection and shows the latest result or live state on its selected card. Starting a batch with a changed selection replaces it, even when the new selection contains one project. Older results cannot add projects to that selection.
- **Verification:** Authenticated API and frontend reload tests cover supported stages, incomplete data, draft privacy, active and completed single-project runs, and replacement selections.

### AC-161 - Reused analysis shows its origin and time

**Maps to:** FR-025/033, NFR-009, ADR-112.

- **Given** the worker accepts a previously validated analysis from cache,
- **When** the owner views its diagnostics,
- **Then** they identify reuse and show the original result time when recorded, in place of empty execution and model-attempt counters.
- **Verification:** Cached worker result and diagnostics render tests.

### AC-162 - Optional descriptions explain the impact and remaining time

**Maps to:** FR-018/022, NFR-003/009, ADR-112.

- **Given** preparation leaves code without descriptions,
- **When** the completion summary appears,
- **Then** it explains that answers remain usable, identifies the possible effect on retrieval precision, says continuation is optional and estimates remaining time from observed progress. With no measurement, it gives the first-run comparison.
- **Verification:** Publication view tests cover timed and untimed runs and preserve existing progress copy.

### AC-163 - Project retry stays at the project's status

**Maps to:** FR-025/033, NFR-009, ADR-112.

- **Given** a project's retry button is below the top of the analysis page,
- **When** the owner activates it,
- **Then** scroll is preserved and focus moves to the project's persistent status line through failure and completion.
- **Verification:** Bilingual keyboard browser checks and project-card alert assertions.

#### AC-163a - Analysis actions are available when a batch ends

**Maps to:** FR-025/033, NFR-009/014, ADR-112. Supplements AC-111 and AC-154.

- **Given** a batch finishes in the analysis tab,
- **When** the owner stays in that tab,
- **Then** project cards offer the same individual analysis actions as a reload. The normal start action checks for active work and runs a fresh preflight before submitting a new batch. Single-project work has one shared busy announcement. Setup progress names the current setup route, and old-record cleanup describes which records leave the list.
- **Verification:** Admin view and request tests cover the terminal transition, fresh plans, idempotency, active-work guards, and copy in Traditional Chinese, Simplified Chinese, and English.

### AC-164 - Localized review fields align across widths

**Maps to:** FR-054/055, NFR-009, ADR-112.

- **Given** the two language values for a profile field wrap differently,
- **When** the review step displays at 1440, 768 and 375 pixels,
- **Then** each corresponding term and value starts on the same row in both columns with no horizontal overflow.
- **Verification:** Browser row-position and overflow checks at each width.

### AC-165 - A repeated temporary failure offers a different way to ask

**Maps to:** FR-022/044/047, NFR-009, ADR-112.

- **Given** the same question receives consecutive temporary no-matches in a conversation,
- **When** the second one is shown,
- **Then** one hint suggests different wording and offers up to three existing site questions. The first result retains its existing behavior and a different question starts a new sequence.
- **Verification:** Visitor conversation tests cover matching, unrelated and repeated questions.

| Requirement | Acceptance criteria |
| ----------- | ------------------- |
| FR-018/022 | AC-162, AC-165 |
| FR-025/028/033 | AC-160, AC-161, AC-163 |
| FR-044/047 | AC-165 |
| FR-054/055 | AC-164 |
| NFR-003/014 | AC-160, AC-162 |
| NFR-009 | AC-161–AC-165 |
| ADR-112 | AC-160–AC-165 |

### AC-166 - Responses extensions preserve the validated assistant answer

**Maps to:** FR-013/043/047, NFR-005, ADR-113.

- **Given** a Responses stream or final output includes an unknown non-tool item,
- **Then** its content supplies no answer, summary, or activity. Delivery requires a completed assistant message with a string ID and output text. An unknown non-tool item alone fails. Tool items are governed by AC-170. Explicit error, failed and refusal events, invalid message IDs and unregistered text deltas still fail.
- **Verification:** Responses parser and final-output contract tests.

### AC-167 - Only empty Responses visitor streams can be replayed

**Maps to:** FR-013/047, NFR-005/014, ADR-113.

- **Given** the selected Responses stream ends with no terminal payload or output item, with or without `[DONE]`,
- **Then** it maps to `UNAVAILABLE` and can retry once inside the existing default attempt and deadline budget. One successful retry yields one validated visitor answer and one admission. Usage and cost reflect the reported tokens. Exhausted attempts yield the existing terminal SSE error and no answer tokens.
- **Verification:** Runtime deadline and visitor-gateway integration tests, plus a structure-only before/after comparison on the configured relay.

### AC-168 - Responses failure kinds stay private and closed

**Maps to:** NFR-012, ADR-095/113.

- **Given** an empty stream or a response with an unknown non-tool item and no completed assistant message,
- **Then** `chat.stream.error` uses the corresponding fixed failure kind. Logs and public SSE exclude model item values and the public SSE envelope retains its existing fields and codes.
- **Verification:** Logging contract cases and privacy canaries through the stream boundary.

### AC-169 - Responses requests disable hosted and native tools

**Maps to:** FR-013/043/047, NFR-012, ADR-102/114.

- **Given** any caller uses the Responses adapter in streaming or buffered mode,
- **Then** the request sends `"tool_choice": "none"`. The existing application-managed index actions remain limited to ADR-102.
- **Verification:** Request contract tests for both modes and a structure-only relay probe.

### AC-170 - Responses tool-call items stop delivery

**Maps to:** FR-013/043/047, NFR-005/012/014, ADR-114.

- **Given** a Responses output item has a type ending in `_call` or a type of `mcp_list_tools` or `mcp_approval_request`,
- **Then** the stream fails immediately on an added tool item. The final-output parser rejects tool items even alongside a completed assistant message. RepoNPC executes no tool. The tool item supplies no answer, summary or activity. The adapter returns `INVALID_RESPONSE` without retry. A blocked visitor answer produces one `REQUEST_FAILED`, no answer text and one admission.
- **Verification:** Streaming and buffered parser tests and visitor SSE/admission integration coverage.

### AC-171 - The Responses tool block projects only a fixed diagnostic

**Maps to:** NFR-012, ADR-095/114.

- **Given** a Responses call is blocked for a tool item,
- **Then** the private `chat.stream.error.failure_kind` uses `tool_call_blocked` from the closed set. The log and public SSE exclude tool content, including queries, arguments and results. The private kind stays outside the visitor envelope.
- **Verification:** Exact logging vocabulary checks and privacy canaries through the visitor boundary.

### AC-172 - Include text paths independent of extension

- **Given** a repository using the default include rule
- **When** guided analysis or a new index collects eligible source
- **Then** root and nested text files are candidates regardless of extension or parser support, subject to configured exclusions and budgets.

### AC-173 - Upgrade only the previous guided include default

- **Given** a local draft with the previous guided include patterns in any normalized order
- **When** the owner saves it or starts local publication
- **Then** that set becomes the open default. A custom include retains the same patterns and order. The update uses existing draft storage and revision checks.

### AC-174 - Mandatory safeguards apply to newly eligible text

- **Given** an open include rule
- **When** paths match owner exclusions or mandatory categories, including common credential files and Terraform data, or bodies are binary, undecodable or match the secret detector
- **Then** those sources stay out of the index and analysis. Configured size ceilings still apply.

### AC-175 - Selection uses a validated scope in every site language

- **Given** read-only selection is enabled
- **When** the model returns any selection action
- **Then** scope is required and exactly one of project, implementation or unrelated. Missing or unknown scope follows the existing invalid-action path. The shared policy classifies meaning across languages, gives uncertain cases the project scope, and uses no trigger-word rules.

### AC-176 - A non-project action ends visitor selection immediately

- **Given** a valid implementation or unrelated action in any selection round
- **When** the visitor request reaches that action
- **Then** no further tool or answer generation runs. The reply uses fixed text in the selected enabled answer language, chosen by the private scope (AC-184), and includes project GitHub links from the active index for an implementation decline only, plus safe site suggestions when available. The turn shows the localized scope-decline status in AC-117. A project action uses the normal evidence flow.

### AC-177 - Scope declines preserve admission, private usage and FAQ coverage

- **Given** a visitor request is declined by scope
- **When** the request completes
- **Then** normal admission has counted it once, and the ledger reflects only provider-reported usage from calls made. The single private scope log contains only the closed scope beyond the event envelope. No visitor decline enters the FAQ or owner coverage grid.

### AC-178 - Answer-step scope guidance applies regardless of tool setting

- **Given** an answer call is made with tools enabled or disabled
- **When** the current chat prompt is built
- **Then** it directs design- and module-level explanations, permits identifiers and short commands, and prohibits reproducing or writing code. Disabling tools adds no classification pass.

### AC-179 - Local republishing reuses verified GitHub archives

**Maps to:** FR-035/042, NFR-003/012

- **Given** an eligible public GitHub repository and a previously downloaded archive in the runtime cache
- **When** the owner republishes that repository
- **Then** public repository metadata and the current ref are fetched again. An unchanged SHA skips the archive request and redirect. Missing entries, checksum mismatches and changed SHAs fetch the archive normally. Cached and new archive streams undergo the same limits, path and entry checks and source policy. Older entries are evicted to maintain the 512 MiB total cache cap.

### AC-180 - Local republishing scopes cached commit participation to one account

**Maps to:** FR-045, AC-066

- **Given** a successful author-filtered lookup at a full commit SHA
- **When** an eligible repository is republished for the same account at that SHA
- **Then** the first and last commit evidence is reused, including when the original lookup used a numeric repository path in `Link`. A changed account or SHA requires a fresh lookup. Failed lookups stay unavailable and are eligible for a later read. The unpinned contributors lookup remains fresh. With both the archive and author-filtered lookup available in cache, each repository requires exactly three REST requests (repository metadata, current commit and contributors) and zero codeload requests.

### AC-181 - GitHub quota retry timing reaches the local publish page

**Maps to:** FR-040/042, NFR-012/014, AC-035/057/060

- **Given** GitHub rate admission fails local preparation with a known retry time
- **When** the owner reads the failed publication status
- **Then** the status supplies the existing sanitized UTC `retry_at`, and the page shows an equivalent positive wait in `zh-TW`, `zh-CN`, and `en` (`es` removed 2026-12-25). For an unknown or elapsed time, the page shows the rate message without a wait.

### AC-182 - The GitHub pause is explained and leaves 50 of 60 requests usable

**Maps to:** FR-040/042, NFR-003/012/014, AC-040, AC-181

- **Given** the default anonymous GitHub limiter
- **When** the observed core budget shows 11 requests remaining, then 10, and a request group of five is tested at 15 and 14 remaining
- **Then** one request is admitted at 11 and paused until reset at 10, the group is admitted at 15 and paused at 14, and the pause carries the reset time. The local publish page, analysis preflight blocker and waiting plan, batch operation and repository errors, and the embedding-profile error each say in `zh-TW`, `zh-CN`, and `en` (`es` removed 2026-12-25) why the work paused, that nothing is lost and finished progress and settings are kept, and that other settings can be edited meanwhile. With a positive retry time they also show the wait and a local clock time. Without one they say the allowance resets hourly and show no wait or clock time.

### AC-183 - An unanalysed project says what to do next

**Maps to:** FR-025/027/028, NFR-009, AC-039/040/137–139, ADR-085/103/119

- **Given** a confirmed project selection in which a project has not been analysed
- **When** the owner opens the Analysis step in any admin language
- **Then** that project says it has not been analysed yet and names its own analysis button, using the label of the button on the card. While a batch is active it points to the batch progress instead. Only an unconfirmed selection shows the "confirm the selection first" warning, and the action stays disabled.

### AC-184 - A visitor decline matches why the question was declined

**Maps to:** FR-044/055, NFR-009, AC-117/175–178, ADR-066/079/111/116/119

- **Given** a visitor question is declined by scope in `zh-TW`, `zh-CN`, or `en` (`es` removed 2026-12-25)
- **When** the reply is produced
- **Then** an `unrelated` decline says the site only answers questions about the owner's projects and invites one, and carries no project links even if the question names a project. An `implementation` decline keeps the code-detail wording and the active-index GitHub links. Both keep the same status, selected answer language and approved suggestions, and neither exposes the private scope.

### AC-185 - The profile step names the unreviewed fields (amended by ADR-131)

**Maps to:** FR-025/054/055, NFR-009, AC-040/137–139/147, ADR-078/103/108/119/131

- **Given** automatically filled profile fields still awaiting review
- **When** the owner is on the Profile step (the review step was removed by ADR-131)
- **Then** the announced count equals the number of field and language pairs, and a short list above the confirm button shows each affected field once, with the label it has on the profile form and every affected language by its endonym. A field the owner has reviewed or edited leaves both the count and the list.

### AC-186 - The analysis clock does not fall behind after the panel is reopened

**Maps to:** FR-027/028, NFR-009, AC-040/061, ADR-037/038/119

- **Given** an active batch whose last report said 72 seconds
- **When** the owner leaves the analysis workspace for 288 seconds and returns before the next report
- **Then** the elapsed time shows 360 seconds and keeps counting. A new report becomes the baseline even if the browser's wall clock moved backwards, and reported waits, pauses, cancellation and terminal states do not count.

### AC-187 - The analysis page uses everyday words

**Maps to:** FR-025/027/028/055, NFR-009, AC-039/040/061/137–139/182, ADR-037/038/103/118/119

- **Given** an owner is checking, running or retrying analysis
- **When** the page shows its heading, checks, stages, time used, limits, retry choices or a direct failure message
- **Then** the text explains them in everyday language in `zh-TW`, `zh-CN`, and `en` (`es` removed 2026-12-25), without terms such as controlled batch, active execution time, safety ceiling, model attempts or embeddings. The underlying limits, stages and recovery actions are unchanged.

### AC-188 - One hung description request cannot stall a publish

**Maps to:** FR-004/027/035, NFR-001/014, AC-122/140, ADR-099/120

- **Given** a publish with an analysis model where one description request does not answer
- **When** 300 seconds pass from dispatch (connection setup included)
- **Then** that attempt counts as a timeout and is retried under AC-189, the publish continues, and a description stage longer than 2 hours is not aborted by a time limit. The 30-minute build limit starts when vectors start; a vector or verification timeout keeps the last known-good bundle. Without an analysis model the 30-minute limit counts from the build start.

### AC-189 - Retries follow this run's history, not the status code

**Maps to:** FR-004/027/035, NFR-001/003, AC-122, ADR-099/120

- **Given** a publish whose description requests fail with any HTTP status (tested with 401, 402, 418, 503 and 599), a timeout or a connection failure
- **When** no request of this run has returned a result yet
- **Then** descriptions stop at once and the feed shows the failure under AC-191.
- **When** at least one request of this run has returned a result
- **Then** the request is retried after 30, 120 and 300 seconds, a returned result resets the sequence, the third failed retry stops descriptions, and cancellation during a wait takes effect within 0.5 seconds without another dispatch. Cached results are kept and a later publish resumes only missing passages.

### AC-190 - A 429 Retry-After is honored

**Maps to:** FR-004/027, NFR-001, ADR-120

- **Given** a retry-eligible 429 response with `Retry-After` as delta-seconds or an HTTP-date
- **When** the next retry is scheduled
- **Then** that step waits the provider's time clamped to 0–600 seconds; any other response uses the scheduled step.

### AC-191 - The provider's own error text, masked, only for the owner

**Maps to:** FR-018/022, NFR-003/009, SECURITY section 29, ADR-120

- **Given** a non-2xx description response whose body is OpenAI-style JSON, `{"detail": …}`, `{"error": "…"}`, HTML or plain text, larger than 16 KiB, containing control characters, or empty
- **When** the owner reads the preparation status
- **Then** the feed shows the HTTP status and the extracted text (at most 500 characters, null when empty) with the API key, base URL, host and their encoded forms and key-like tokens masked. An HTML error page (by media type, or by a leading doctype or element when the media type is missing or generic) shows only its title and readable body text, consecutive duplicates removed, never markup, CSS or script; masking applies to the extracted text and JSON string fields stay literal. Nothing maps a status code to RepoNPC's own explanation. The text never appears in logs, exception text or pickled state, `publication.json`, the description cache, bundles, visitor responses/SSE/status or model setup endpoints.

### AC-192 - The owner sees what the model is doing

**Maps to:** FR-018/022, NFR-003/009, AC-141, ADR-104/120

- **Given** a Responses provider that streams reasoning summaries, or a Chat Completions or Ollama provider that does not
- **When** a description request runs
- **Then** the current request line shows the model activity (thinking or writing) and, only when supplied, up to three complete summaries labelled unverified; a summary containing a configured secret is suppressed. No text is invented for providers without summaries, and descriptions still validate, cache and resume as before. Visitor chat summary filtering is unchanged.

### AC-193 - An estimated remaining time that ignores cached batches

**Maps to:** FR-018/022, NFR-009, AC-124, ADR-120

- **Given** a publish with fully cached and uncached description batches
- **When** fewer than two batches that sent a request have finished
- **Then** `eta_seconds` is null and the page says the estimate is being calculated.
- **When** two or more have finished
- **Then** `eta_seconds` is the rounded mean duration of the latest five such batches times the batches still scheduled for a request; it is absent from the publication receipt. The page shows it in the admin language as "less than a minute" below 60 seconds, otherwise rounded to whole minutes with hours from 60 minutes (for example 「約 1 小時 40 分」 / "about 1 h 40 min").

### AC-194 - Live waiting, retry and pause feedback in every language

**Maps to:** FR-018/022/027, NFR-009, AC-141, ADR-104/120

- **Given** the authenticated preparation page in `zh-TW`, `zh-CN`, or `en` (`es` removed 2026-12-25)
- **When** a request waits, retries, times out, stops, or the publish ends with missing descriptions
- **Then** the page shows a per-second waiting timer (not announced by screen readers), the retry countdown with "retry n of 3", the provider status and text or the no-status timeout sentence, the generic sentence that publishing again continues where it stopped, the missing percentage and count, and the existing publish action. The waiting timer and retry countdown use `m:ss`; elapsed time adds hours from 60 minutes (「已進行 1 小時 50 分 20 秒」 / "Elapsed 1 h 50 min 20 s"); the hint promises no duration and says the estimate updates as batches finish. Provider and model text render as escaped plain text, never as links or markup.

### AC-195 - A shared role name wins over the model's role

**Maps to:** FR-025, NFR-009, ADR-121; supplements AC-146.

- **Given** the contributions step with two or more selected projects, suggestions available, and a role name typed for some site languages
- **When** a contribution suggestion arrives, from the single or the generate-all action
- **Then** each filled language's role is the typed name with surrounding spaces removed, each blank language keeps the model's role, and summaries, tags and claims are unchanged. Existing suggestions are not rewritten and a later edit of a project's role is kept. The names survive leaving the step and reloading in the same browser session; a saved record without them, or with non-text values, reads as empty. With one selected project the fields are hidden and no stored name applies.
- **Verification:** `apps/web/src/features/admin/guidedOnboarding.test.ts` (replacement rules, step guard, round trip, invalid saved values), `GuidedOnboardingView.test.tsx` (one field per site language, edit action, hidden without suggestions) and `analysisQualityRequests.test.tsx` (the stored suggestion of the real admin page path).

### AC-196 - The owner approves visitor questions before downloading the site

**Maps to:** FR-046, NFR-001, NFR-009, ADR-122.

- **Given** an applied bundle with selected projects
- **When** the owner uses the step before the site download
- **Then** each selected project and the technologies question can be generated across every site language with one action (amended by ADR-131), answers without citations cannot be approved and can be generated again, fully answered project answers start ticked, one action approves the ticked answers across all languages, and an approved question no longer shows a checkbox. Current approvals are not regenerated. The step does not block publication.
- **Verification:** `apps/web/src/features/admin/VisitorQuestionsStep.test.tsx`, `tests/integration/test_reviewed_faq.py`, `tests/integration/test_chat_site_languages.py`, and a real-browser run.

### AC-197 - Without anything to answer there is no ask area

**Maps to:** FR-024, FR-047, NFR-001, NFR-009, ADR-122.

- **Given** an exported site with no gateway origin
- **When** the page language has approved answers
- **Then** only those questions are offered, selecting one shows its answer and sources, and there is no text box, resting status or recheck action
- **And when** the page language has none, the page shows the project cards from the first one, each with its GitHub link, with no chat title, suggestions or text box, and the README link for that language says to see the work.
- **And** a page with a gateway origin behaves as before, including while the gateway is offline.
- **And** without a gateway the NPC explains the available action and the header
  says live chat is off. With approved answers, the question list starts at the
  first choice and invites selection before the buttons. With projects alone,
  the NPC names the GitHub link. An empty list gives no instruction to open a project.
- **Verification:** `apps/web/src/app/VisitorApp.test.tsx`, `tests/security/test_profile_readme.py`, and a real-browser check of an export at desktop and phone widths.

### AC-198 - Cancel is seen while evidence is being packed

**Maps to:** FR-018, FR-022, ADR-123.

- **Given** an analysis with many evidence records
- **When** the evidence is packed for the model, and the owner cancels meanwhile
- **Then** packing takes time in proportion to the records, selects the same records and text as before, and stops at the next candidate. A request already sent to the model finishes first.
- **Verification:** `tests/unit/test_analysis_packing_linear.py`.

### AC-199 - A result card says which run it is from

**Maps to:** FR-022, NFR-009, ADR-123.

- **Given** the analysis step with finished or failed result cards
- **When** results are restored, reused from the cache, or produced by a batch or a single-project analysis
- **Then** each card with a known time shows one of earlier, reused (original time) or this run, in the page language; a card being analyzed again shows no old line. The cleanup action lives inside the closed Details disclosure in every state (amended from outside collapsed details by ADR-130 / AC-206) and says it does not change result reuse. A cancelled item's card says only 「已取消」 or "Cancelled" (plus the converted `zh-CN` equivalent; Spanish "Cancelado" removed 2026-12-25), never a model failure.
- **Verification:** `apps/web/src/features/admin/analysisRunTimes.test.ts`, `GuidedOnboardingView.test.tsx`, `analysisQualityRequests.test.tsx`, `tests/unit/test_batch_runtime.py`, and a real-browser check of restored results at 1100 px and 375 px.

### AC-200 - A question that names no project can list every project

**Maps to:** FR-005, FR-006, ADR-124.

- **Given** a published portfolio with more projects than the four reserved representatives
- **When** a visitor asks a question that names no project
- **Then** the model receives every project's summary first, each citable and linking to that project on GitHub at the published commit, without using any of the ordinary record slots; if the summaries do not all fit in half the evidence budget, none are sent
- **And** a question that names a project receives no summaries.
- **And** the visitor page labels these citations as a project summary and shows no file path.
- **Verification:** `tests/integration/test_chat_portfolio_retrieval.py`, `tests/integration/test_site_language_bundles.py`, `apps/web/src/app/VisitorConversation.test.tsx`, and a real-browser question asking what the developer has built.

### AC-201 - A local sign-in does not expire while the owner is away

**Maps to:** ADR-125.

- **Given** a deployment with the two admin lifetime variables unset or blank
- **When** the profile is `loopback_evaluation`
- **Then** a new admin session has a 30-day idle and absolute lifetime
- **And** in `production` it keeps 30 minutes idle and 12 hours absolute
- **And** a value set in either variable overrides the default.
- **Verification:** `tests/contract/test_environment.py`, `tests/contract/test_ci_deployment.py`.

### AC-202 - The profile bio can be left blank

**Maps to:** FR-017, ADR-126.

- **Given** a profile with every required value and an empty bio in one or all site languages
- **When** the owner confirms the profile, creates the draft and publishes
- **Then** each step succeeds, the field is labelled optional and shows no required error
- **And** the visitor page and the profile README show no empty bio paragraph, and the index holds no evidence for an all-empty bio
- **And** a missing or extra language key, or an empty headline or greeting, is still rejected.
- **Verification:** `tests/unit/test_onboarding_languages.py`, `tests/integration/test_index_build.py`, the admin profile tests and `visitorData.test.ts`, and a real-browser check of the profile step.

### AC-203 - Publishing the site follows one picture guide

**Maps to:** FR-024, NFR-009, ADR-127.

- **Given** the preview-and-share page
- **When** no NPC is prepared, or the Pages URL is not saved
- **Then** before an NPC is prepared, both the save/download button and Check Pages site are disabled with the reason shown; once an NPC exists, Check Pages site stays disabled until the URL is stored while the labelled save-and-download button saves the URL and downloads the ZIP on one click (amended by ADR-131)
- **And** with a known account and no saved URL, the field holds `https://<account>.github.io/` without saving it
- **And** See the picture guide opens six steps whose GitHub links use only the account and repository named by that URL, with controls that open all and close all steps
- **And** an unusable guide address shows an instruction and no link, and the guide never appears in the exported visitor site.
- **Verification:** `PagesSharePanel.test.tsx`, `PagesSharePanel.actions.test.tsx`, `ShareGuidePage.test.tsx`, `sharing.test.ts`, and a real-browser check at desktop and 375 px.

### AC-204 - Step 1 "Prepare AI" completes as a two-item checklist

**Maps to:** FR-038, FR-039, FR-040, FR-041, FR-049, NFR-009, ADR-128.

- **Given** a first visit with Ollama running and the local content-finder model not yet downloaded, plus returning visits, cloud API key setups, failed/empty listings, cancelled downloads, and multiple ready models
- **When** the owner opens step 1 ("準備 AI / Prepare AI") and completes both rows
- **Then**:
  1. First visit with Ollama running and search model not downloaded takes 7 clicks: pick Ollama, Connect to Ollama and list my models, pick a model, Use this model and test, tick consent, Download and test, Use these two and choose projects.
  2. Opening the page sends no request to any AI service, starts no download, and preselects nothing the owner did not choose or confirm earlier.
  3. Both rows show one-line status when collapsed (including download percentage); only one row is expanded at a time (the first unfinished row opens by default); either row can be opened at any time without losing typed text or stopping a download.
  4. A finished row shows `✓`, what it is for, the model name, and a Change control.
  5. Every capability of the previous step-1 screen (managed/host-managed service edit/delete, vLLM, external content-finder services, GPU/CPU device choice and GPU install, model guidance) stays reachable under one Advanced disclosure per row, while Maintenance mode is unchanged.
  6. The step works by keyboard, announces status changes, has no horizontal scroll and no pinned bar covering content at 375 px, and places the confirm button as a normal block at the end of the step.
  7. The wording "內建搜尋 / built-in search" is absent; download size, license, and source come from server metadata; download+test auto-probes once only after a download started or resumed on this screen (never after a page reload); cloud keys clear on submit, choice switch, and leave; saved services are kept on failure and retries never create duplicate profiles.
- **Verification:** `ModelSetupWorkspace.test.tsx`, `ModelSetupWorkspace.interactions.test.tsx`, `P3OwnerInteractions.test.tsx`, `p3Pixel.test.js`, `analysisQualityRequests.test.tsx`, and a real-browser check at 1280 px and 375 px.

### AC-205 - Site languages at project selection, verified hosted card snippet, and honest welcome copy

**Maps to:** FR-022, FR-024, FR-028, FR-055, NFR-009, ADR-129.

- **Given** the guided onboarding workflow (welcome, project selection, and profile steps), the Local Publishing GitHub profile section (before and after Pages verification), and the picture guide page in supported admin and content locales
- **When** the owner starts setup, picks projects and site languages, optionally changes languages after confirming contributions, and copies or downloads the profile card after Pages verification
- **Then**:
  1. The project-selection step shows one closed line above the repository list that names the current site languages and opens `SiteLanguages`, visible without scrolling past the list, with the same disabled rule (`state.selectionConfirmed || busy`) and a short hint to tick only languages the owner can check and fill in; `SET_LOCALES` is accepted in `repositories` and `profile` and rejected elsewhere.
  2. The profile step keeps the same `SiteLanguages` component inside a closed disclosure whose summary lists the current site languages by endonym.
  3. Adding or removing a language while any contribution is confirmed asks first via `useConfirmDialog` (adding states no text is lost; removing a language holding text keeps its destructive warning; one dialog at a time; cancel keeps state unchanged). Adding/removing an empty language with no confirmed contribution and reordering or changing the default ask nothing.
  4. `verifiedPagesMarkdown` emits `[![<browse-alt>](<{pages_url}card-light-{contentLocale}.gif>)](<{pages_url}>)` using the content language (not the admin chrome language) and retains every URL rejection rule.
  5. Before Pages verification passes, neither the snippet nor `README.md` download is available. After verification passes, both choices (existing profile README with snippet, Copy card / 複製名片, and profile repository link; no profile README yet with Download README.md, a link that creates the matching repository, and upload link) appear directly without opening a disclosure, while the manual image-upload section is labeled optional and has no duplicate copy box.
  6. Welcome copy, buttons (`製作 GitHub 名片` / `Make my GitHub card`, `先不用 AI，自己寫草稿` / `Draft without AI first`), post-copy guidance, and picture guide step 6 accurately describe the portfolio and approved Q&A without promising live chat by default.
- **Verification:** `siteLanguages.test.tsx`, `GuidedOnboardingView.test.tsx`, `sharing.test.ts`, `GitHubShareGuide.test.tsx`, `ShareGuidePage.test.tsx`, `adminChromeViews.test.tsx`, and real-browser screenshots at 1280 px and 375 px (verified-Pages UI verified by unit/component tests because no real GitHub upload is performed).

### AC-206 - One-click analysis start, calm progress page, and sequential contribution confirmation

**Maps to:** FR-022, FR-025, FR-027, FR-028, FR-033, NFR-009, ADR-130.

- **Given** the guided onboarding workflow on the AI and manual routes (project selection, analysis, and contribution steps) in supported admin locales at 1280×876 and 375×812
- **When** the owner selects projects (including archived rows), starts analysis with one click, monitors running/paused/cancelling/terminal states, experiences blocked/failed/disconnected/unknown/rate-limited states, and confirms contributions one by one
- **Then**:
  1. On the AI route, the primary selection button reads 「分析這 N 個專案」 / "Analyze these N projects" (singular for 1) with the one-sentence GitHub-read and cloud-AI-cost notice underneath; one click confirms the selection and sends exactly one bounded preflight and one batch creation request carrying the newly selected repositories.
  2. When every selected project already has a completed analysis for the exact unchanged selection fingerprint, the button reads 「繼續」 / "Continue" and starts nothing. Manual selection keeps its button and starts nothing. Reload, draft restore, Back/forward, returning from model setup, and React StrictMode double effects never start or repeat analysis.
  3. When analysis cannot start (models not ready, GitHub limit, checks blocked, another batch active, or unknown result), the owner is on the analysis step, sees the reason outside closed Details, and has one usable 「開始分析」 / "Start analysis" button (the phrase 「開始批次分析」 / "Start batch analysis" does not appear).
  4. While a batch is queued, running, paused, or cancelling, the analysis step shows in order: status-specific heading; progress bar with one live-ticking summary line (completed/total, elapsed time, estimate when available, and only non-zero failed/needs-confirmation/waiting-for-GitHub counts) plus the overdue notice when applicable and the calm waiting sentence; one project list with each project shown once (no second result-card list while running); only buttons usable now (Pause/Cancel when running, Resume/Cancel when paused, Cancel when queued, none when cancelling, Retry only when usable, with no disabled button + explanatory paragraph); and one closed 「詳細資訊」 / "Details" disclosure that preserves its open state across progress events and holds privacy text, preflight checks, live connection state, concurrency/server limit, all counters, per-project limits/attempts, and cleanup of old records.
  5. Operation errors, unknown result + check status button, disconnected/error/reconnecting live-progress notices, GitHub wait times, and the recoverable-analysis box with its dismiss button stay visible outside Details. Model status appears outside Details only when models are not ready (otherwise inside Details); cleanup of old records stays inside Details in every state. When finished, result cards appear first, diagnostics stay closed, 「描述我的貢獻」 / "Describe my contribution" is primary (no auto-advance), and 「檢查更新並再分析」 / "Check for updates and analyze again" is secondary, because unchanged projects reuse their results. Visible text on the step avoids 「批次」 / "batch" outside Details and existing error sentences; screen-reader announcements keep their throttling; the pinned footer covers no list rows or buttons at 1280×876 or 375×812.
  6. After the owner's click on 「確認這份貢獻」 / "Confirm contribution" succeeds, the confirmed project closes, the next unconfirmed project below (or the first unconfirmed from the top) opens, and focus moves to its `summary` and scrolls into view; after the last project, focus moves to the continue button. Non-click updates, reloads, and failed confirmations move nothing; failure auto-opening stays and manually opened projects stay open. Under the shared statement label, the question prompt appears as help and placeholder (and as placeholder on each project's own statement) without prefilled text; a disabled confirm button names the exact missing fields and languages in one short sentence.
  7. Disabled primary buttons inside `.p4-w2` and sibling admin CSS scopes render visually disabled; header 「重新開始」 / "Start over" uses the quiet button style with its destructive confirm dialog unchanged; archived projects show 「已封存，不能選」 / "Archived, can't be selected" on the row linked to the checkbox via `aria-describedby`.
- **Verification:** `analysisQualityRequests.test.tsx`, `stageCFlow.test.tsx`, `GuidedOnboardingView.test.tsx`, `BatchAnalysisPanel.test.tsx`, `p4W1Pixel.test.tsx`, `p5Guided.test.tsx`, `siteLanguageAuthoring.test.tsx`, updated browser recovery scripts, and real-browser screenshots at 1280×876 and 375×812.

### AC-207 - Direct profile-to-share flow, automatic preview, all-language visitor questions, and one-click Pages save+download

**Maps to:** FR-016, FR-022, FR-024, FR-025, FR-046, FR-055, NFR-009, ADR-131.

- **Given** the guided profile/draft steps and the Preview & share workspace in supported admin locales at 1280×876 and 375×812
- **When** the owner confirms basic profile information, previews and prepares the NPC, generates and approves visitor questions across site languages, and saves and downloads the Pages site
- **Then**:
  1. On the profile step, one click on 「確認資料，看名片」 / "Confirm and see my card" confirms the profile, creates the in-memory draft (no disk write, no model call), and opens Preview & share; failures keep the owner on `profile` with the existing error and field focus, preserving input and retryability; late async draft results after an owner edit or navigation are ignored.
  2. The `review` step is absent from the flow, step counts (5 on AI, 3 on manual), reducer, and types; a stored legacy `review` state restores as `profile`. Above the profile button sit the unreviewed automatic-translation count/list and, when any project contribution is unconfirmed or incomplete, a reason naming those projects with 「回去確認貢獻」 / "Go back to contributions" while keeping confirmation disabled.
  3. The `draft` resting page shows card preview, primary 「預覽與分享」 / "Preview & share", secondary 「修改內容」 / "Edit content" (returning to `profile`, then Back to `contributions`), a closed read-only overview disclosure with all languages and project details, and the closed advanced YAML disclosure.
  4. Opening Preview & share with content automatically previews card, introduction, and projects via `POST /api/admin/portfolio/preview` once per content/sprite/language change, ignoring stale responses and placing the card image above texts; failures show the existing error and 「重新預覽」 / "Retry preview". Section 1 has strictly one primary-looking button (「儲存並準備 NPC」 / 「儲存並更新 NPC」 / English equivalents with its explanation line), secondary 「只儲存草稿」 / "Save draft only", and Cancel only while preparing; every UI message naming these buttons derives from one shared label source. The top selector is labelled 「預覽與 README 的語言」 / "Language of the preview and README".
  5. `VisitorQuestionsStep` ignores the top language menu, shows every site language under its own endonym heading with the 「看回答」 / "Read answer" disclosure, and 「產生所有語言的問答」 / "Generate answers for every language" runs written languages before derived languages (`planLanguages` order, derived only when its source is also enabled). Progress names language and position; partial failure preserves generated answers, names the language and remaining count, and resumes only missing items on retry; approved answers are never regenerated and unmount stops the queue. One button approves ticked answers across all languages at each entry's revision, reloading all groups and reporting accurately on halfway failure.
  6. In the Pages section, one button saves a changed URL (`PUT /api/admin/sharing/pages`) and downloads `reponpc-site.zip` (`/api/admin/sharing/export`) only after save succeeds (or downloads directly as 「下載網站 ZIP 檔」 / "Download website ZIP file" when already stored). Invalid URLs or failed saves download nothing; export errors show a message instead of a broken download; nothing saves on mount. Check Pages site stays disabled until URL is stored and an NPC exists, naming the new button. A visible overwrite warning naming `https://<account>.github.io/portfolio/` appears directly under the field only for account-root URLs.
- **Verification:** `stageDFlow.test.tsx`, `GuidedOnboardingView.test.tsx`, `guidedOnboarding.test.ts`, `LocalPublishingWorkspace.actions.test.tsx`, `VisitorQuestionsStep.test.tsx`, `PagesSharePanel.test.tsx`, `PagesSharePanel.actions.test.tsx`, updated browser scripts, and real-browser screenshots at 1280×876 and 375×812.

### AC-208 - Pinned website data can be released from Maintenance, and the prepare button keeps one name

**Maps to:** FR-053, FR-025, NFR-009, ADR-132.

- **Given** website data pinned by 「回到上一份網站資料」 / "Return to previous website data", or a finished preparation with missing code descriptions
- **When** the owner opens Maintenance, or Preview & share
- **Then**:
  1. 「解除固定」 / "Unpin" appears only while data is pinned. One click clears the pin, keeps the same data serving, and the next NPC update applies. Requests without an owner session, CSRF token or allowed origin change nothing.
  2. An update attempted while pinned reports that visitors still see the old content and names Unpin.
  3. With missing descriptions the button reads 「儲存並更新 NPC」 / "Save and update NPC", and no page shows 「再發佈一次」 / "Publish again".
- **Verification:** `test_maintenance_api.py`, `test_bundle_activation.py`, `MaintenancePanel.test.tsx`, `MaintenanceSetup.test.tsx`, `LocalPublishingWorkspace.actions.test.tsx`.

### AC-209 - The site upload has no folders, and the check reads every file

**Maps to:** FR-047, NFR-009, ADR-133.

- **Given** a prepared NPC and a saved Pages URL
- **When** the owner downloads the site ZIP and later selects 「核對 Pages 網站」 / "Check Pages site"
- **Then**:
  1. No ZIP entry holds `/`, and the ZIP has no `.nojekyll`.
  2. The page, fonts, background and owner-statement links work from the flat files.
  3. The check passes only when every manifest file is served with the same SHA-256. One missing or different file fails as `SHARING_VERIFICATION_FAILED`.
  4. For `https://owner.github.io/` and `https://owner.github.io/project/` the Pages upload button opens the GitHub upload form for `owner/owner.github.io` and `owner/project` respectively. Editing or restoring the address updates the target immediately. An unusable address disables the action.
  5. On a repeat upload, changed JS, CSS, fonts and same-format backgrounds replace the previous files by name. Preloads, imports, styles and background URLs use the new versions. The browser revalidates the manifest and uses the content digests for the scene bootstrap, profile, FAQ and character URLs. Conversation avatars retain the last verified URL during a language change or failure and switch when the new profile loads. Old versioned filenames can remain unreferenced. A colliding output name fails with `SHARING_EXPORT_INVALID`.
- **Verification:** `test_a5_pages_api_review.py`, `test_site_export.py`, `test_a5_sharing_review.py`, `test_sharing_optional_gateway.py`, `visitorData.test.ts`, `visitorLanguages.test.tsx`, `PagesSharePanel.test.tsx`, `PagesSharePanel.actions.test.tsx`.
