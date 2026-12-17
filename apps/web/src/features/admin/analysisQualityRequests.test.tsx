import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminPage, restoreBatchResults } from "./AdminPage";
import { ChatProfilePanel, type ChatProfileView } from "./ChatProfilePanel";
import { GuidedOnboardingView } from "./GuidedOnboardingView";
import {
  CONTRIBUTION_RETRY_DELAYS_MS,
  serializeGuidedOnboarding,
  initialGuidedOnboardingState,
  type GuidedOnboardingViewProps,
} from "./guidedOnboarding";
import type {
  BatchAnalysisPanelProps,
  BatchJobStatus,
} from "./BatchAnalysisPanel";
import type { LanguageTag } from "../../i18n/languages";
import type { BatchPreflightBody } from "./batchPreflight";
import type { ModelConnectionView } from "./ModelConnectionPanel";
import type {
  ContributionFeedback,
  ContributionFailure,
} from "./contributionFailures";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as Array<() => void>,
  dirty: false,
  confirm: vi.fn(async () => true),
  // When set, functional state updates wait here, as React may run them late.
  deferred: null as Array<() => void> | null,
}));
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  function state(initial: unknown) {
    const index = hooks.cursor++;
    if (!(index in hooks.values))
      hooks.values[index] = typeof initial === "function" ? initial() : initial;
    return [
      hooks.values[index],
      (next: unknown) => {
        const apply = () => {
          hooks.values[index] =
            typeof next === "function" ? next(hooks.values[index]) : next;
          hooks.dirty = true;
        };
        if (hooks.deferred && typeof next === "function")
          hooks.deferred.push(apply);
        else apply();
      },
    ];
  }
  function memo(factory: () => unknown, deps: unknown[]) {
    const index = hooks.cursor++;
    const prior = hooks.values[index] as
      | { deps: unknown[]; value: unknown }
      | undefined;
    if (!prior || deps.some((dep, n) => !Object.is(dep, prior.deps[n])))
      hooks.values[index] = { deps, value: factory() };
    return (hooks.values[index] as { value: unknown }).value;
  }
  return {
    ...react,
    useState: state,
    useReducer: (
      reducer: (current: unknown, action: unknown) => unknown,
      initial: unknown,
    ) => {
      const [value, set] = state(initial) as [
        unknown,
        (value: unknown) => void,
      ];
      return [
        value,
        (action: unknown) =>
          set((current: unknown) => reducer(current, action)),
      ];
    },
    useRef: (initial: unknown) => {
      const index = hooks.cursor++;
      return (hooks.values[index] ??= { current: initial });
    },
    useCallback: (callback: unknown, deps: unknown[]) =>
      memo(() => callback, deps),
    useMemo: memo,
    useEffect: (effect: () => void, deps: unknown[] = []) => {
      memo(() => {
        hooks.effects.push(effect);
        return null;
      }, deps);
    },
  };
});
vi.mock("./ConfirmDialog", async (original) => ({
  ...(await original<typeof import("./ConfirmDialog")>()),
  useConfirmDialog: () => [null, hooks.confirm],
}));

type Node = ReactElement<Record<string, unknown>>;
function elements(node: ReactNode): Node[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function batchFixture(
  status: BatchJobStatus = "completed",
  restoreBeforeAnalysis: boolean | "analysis" = false,
  recovery:
    | "reanalyze"
    | "retry"
    | "successor"
    | "missing"
    | "superseded" = "reanalyze",
  recoveryFailure: "http" | "network" | null = null,
  persistedStep?: GuidedOnboardingViewProps["state"]["step"],
  activeProjectRun = false,
) {
  hooks.values = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const slug = "aurora/harbor-metrics";
  const otherProjects = [
    "aurora/coral-index",
    "aurora/inlet-maps",
    "aurora/tidal-records",
    "aurora/wave-reader",
  ];
  const saved = initialGuidedOnboardingState(false, "en");
  saved.step = restoreBeforeAnalysis === true ? "repositories" : "analysis";
  saved.selectionConfirmed = restoreBeforeAnalysis !== true;
  saved.modelsConfigured = true;
  saved.repositories = [
    {
      metadata: {
        slug,
        name: "harbor-metrics",
        description: null,
        primary_language: "Rust",
        default_branch: "trunk",
        is_fork: false,
        is_archived: false,
        updated_at: null,
        html_url: `https://github.com/${slug}`,
      },
      ref: null,
      include: [],
      exclude: [],
      selected: true,
      confirmedSelectionFingerprint: null,
      analysisStatus: "idle",
      analysis: null,
      ownerStatement: "I maintain the public data reader.",
      proposal: null,
      previousContribution: null,
      confirmedContribution: null,
    },
  ];
  const storage = new Map(
    persistedStep === undefined
      ? [["reponpc.guided-onboarding.v1", serializeGuidedOnboarding(saved)]]
      : [],
  );
  vi.stubGlobal("window", {
    location: { hash: "", pathname: "/admin", search: "" },
    history: { replaceState: vi.fn() },
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
    setTimeout: (callback: () => void, delay: number) => {
      const timer = setTimeout(callback, delay);
      timers.add(timer);
      return timer;
    },
    clearTimeout,
  });
  let planCount = 0;
  let responseMode: "ready" | "failed" | "blocked" | "expired" = "ready";
  let lastPlan: BatchPreflightBody | null = null;
  const creates: Array<{
    plan_id: string;
    selections: Array<{ slug: string }>;
    idempotency_key: string;
  }> = [];
  const snapshot = (state: BatchJobStatus) => ({
    batch_id: `synthetic-round-${creates.length}`,
    state,
    recovery: true,
    plan_id: lastPlan?.plan_id ?? "restored-plan",
    selection_hash: "b".repeat(64),
    maximum_generation_attempts: 1,
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
    items: [
      {
        item_id: "river-item",
        slug,
        stage: "complete",
        state: "complete",
        retryable: false,
        reanalyzable: false,
        result: null as typeof analysis | null,
      },
    ],
    progress: {
      total: 1,
      complete: 1,
      active: 0,
      queued: 0,
      failed: 0,
      cancelled: 0,
      needs_retry_confirmation: 0,
    },
  });
  const old = snapshot("completed_with_errors");
  const previous = {
    ...old,
    recovery_maximum_generation_attempts: recovery === "retry" ? 3 : 2,
    items: [
      {
        ...old.items[0],
        state: "failed",
        finished_at: "2026-11-29T15:49:00Z",
        retryable: recovery === "retry",
        reanalyzable: recovery === "reanalyze",
        superseded_at:
          recovery === "superseded" ? "2026-11-22T00:00:00Z" : null,
        retry_blocker:
          recovery === "successor"
            ? "SUCCESSOR_EXISTS"
            : recovery === "reanalyze"
              ? "ATTEMPTS_EXHAUSTED"
              : null,
        execution_elapsed_seconds: 45,
        generation_attempt_count: 2,
        error_code: "PROVIDER_ERROR",
        error_reason: "PROVIDER_PERSONAL_INFERENCE_REJECTED",
      },
    ],
    progress: { ...old.progress, complete: 0, failed: 1 },
  };
  let reportedBatch: ReturnType<typeof snapshot> | null =
    (restoreBeforeAnalysis && recovery !== "missing") ||
    recovery === "superseded"
      ? previous
      : null;
  const response = (body: unknown, code = 200) =>
    new Response(JSON.stringify(body), { status: code });
  const analysis = {
    repository: {
      slug,
      commit_sha: "a".repeat(40),
      default_branch: "trunk",
      html_url: `https://github.com/${slug}`,
    },
    facts: [],
    inferences: [],
    skipped_summary: { count: 0, reasons: [] },
  };
  const next = {
    ...snapshot("completed"),
    items: [
      {
        ...old.items[0],
        execution_elapsed_seconds: 5,
        generation_attempt_count: 0,
        result: analysis,
      },
    ],
  };
  if (activeProjectRun) {
    const active = snapshot("running");
    reportedBatch = {
      ...active,
      recovery: false,
      items: [{ ...active.items[0], state: "generating" }],
      progress: { ...active.progress, complete: 0, active: 1 },
    };
  }
  const retried = {
    ...next,
    items: [
      {
        ...next.items[0],
        execution_elapsed_seconds: 50,
        generation_attempt_count: 3,
      },
    ],
  };
  const batchEvents = new EventTarget();
  vi.stubGlobal(
    "EventSource",
    class {
      addEventListener = batchEvents.addEventListener.bind(batchEvents);
      removeEventListener = batchEvents.removeEventListener.bind(batchEvents);
      close = vi.fn();
    },
  );
  let singleDone = false;
  let afterSingle: Record<string, unknown> | null = null;
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    const single = path.endsWith("/repositories/analyze");
    if (recoveryFailure && (single || /\/(retry|reanalyze)$/.test(path))) {
      if (recoveryFailure === "network") throw new TypeError("fetch failed");
      return response(
        {
          error: {
            code: single
              ? "MODEL_UNAVAILABLE"
              : path.endsWith("/reanalyze")
                ? "ANALYSIS_REANALYZE_NOT_AVAILABLE"
                : "ANALYSIS_BATCH_ACTIVE",
          },
        },
        409,
      );
    }
    if (single) {
      singleDone = true;
      return response(analysis);
    }
    if (path.endsWith("/retry")) {
      return response({
        ...next,
        state: "running",
        items: [
          {
            ...previous.items[0],
            state: "queued",
            retryable: false,
            error_code: null,
            error_reason: null,
          },
        ],
        progress: { ...next.progress, complete: 0, queued: 1 },
      });
    }
    if (path === `/api/admin/onboarding/analysis-batches/${old.batch_id}`) {
      return response(recoveryFailure === "network" ? previous : retried);
    }
    if (
      path ===
      `/api/admin/onboarding/analysis-batches/${reportedBatch?.batch_id}`
    ) {
      return response(reportedBatch);
    }
    if (path.endsWith("/analysis-batches/clear-old"))
      return response({ dismissed: 1 });
    if (path.endsWith("/reanalyze")) {
      return response({
        batch: {
          ...next,
          batch_id: "retry-round",
          source_batch_id: old.batch_id,
        },
        created: true,
      });
    }
    if (path === "/api/admin/onboarding/analysis-batches/latest") {
      if (singleDone && afterSingle) return response({ items: [afterSingle] });
      if (activeProjectRun) {
        return response({
          selection: [slug, ...otherProjects].map((project) => ({
            slug: project,
            ref: "trunk",
            include: [],
            exclude: [],
          })),
          selection_active: true,
          items: [slug, ...otherProjects, "aurora/removed-project"].map(
            (project) => ({
              ...next.items[0],
              item_id: project,
              slug: project,
              result: {
                ...analysis,
                repository: { ...analysis.repository, slug: project },
              },
            }),
          ),
        });
      }
      if (persistedStep === "analysis" || persistedStep === "contributions") {
        return response({
          selection: [
            { slug, ref: "trunk", include: ["src/**"], exclude: ["dist/**"] },
          ],
          selection_active: persistedStep === "analysis",
          items: next.items,
        });
      }
      return response({
        items:
          recovery === "superseded" ? next.items : (reportedBatch?.items ?? []),
      });
    }
    if (path === "/api/admin/onboarding/analysis-batches/active")
      return reportedBatch
        ? response(reportedBatch)
        : response({ error: { code: "NOT_FOUND" } }, 404);
    if (path === "/api/admin/onboarding/analysis-batches/preflight") {
      planCount++;
      if (responseMode === "failed")
        return response(
          {
            error: { code: "GITHUB_ERROR", message: "private-upstream-canary" },
          },
          503,
        );
      lastPlan = {
        plan_id: `fresh-plan-${planCount}`,
        expires_at: new Date(
          Date.now() + (responseMode === "expired" ? -1 : 60_000),
        ).toISOString(),
        selection_hash: "b".repeat(64),
        repositories: [
          {
            slug,
            commit_sha: "c".repeat(40),
            default_branch: "trunk",
            is_archived: false,
          },
        ],
        cache_predictions: {},
        core_budget: { remaining: 58, limit: 60 },
        provider_ready: true,
        capacity: {
          github_requests: 1,
          archive_staging: 1,
          index_work: 1,
          generation: 1,
          whole_job_items: 1,
        },
        maximum_generation_attempts: 1,
        duration: null,
        blockers:
          responseMode === "blocked"
            ? [{ slug: "provider", code: "MODEL_UNAVAILABLE" }]
            : [],
        warnings: [],
      };
      return response(lastPlan);
    }
    if (path === "/api/admin/onboarding/analysis-batches") {
      creates.push(JSON.parse(init!.body as string));
      reportedBatch = snapshot(status);
      return response({ batch: reportedBatch, created: true });
    }
    const storedProfile =
      persistedStep === "profile" || persistedStep === "draft";
    const localized = (value: string) => ({ en: value });
    const publicConfig = {
      locales: { default: "en", supported: ["en"] },
      repositories: [
        {
          slug,
          role: localized("Maintainer"),
          summary: localized("Maintained the reader."),
          claims: [],
          ref: "trunk",
          include: ["src/**"],
          exclude: ["dist/**"],
        },
      ],
      profile: {
        display_name: "Fixture owner",
        github_login: "fixture",
        headline: localized("Fixture portfolio"),
        bio: localized("Public data reader."),
        greeting: localized(persistedStep === "profile" ? "" : "Welcome"),
      },
    };
    switch (path) {
      case "/api/admin/auth/methods":
        return response({ mode: "password", password: { available: true } });
      case "/api/admin/session/resume":
        return response({ csrf_token: "fixture-csrf" });
      case "/api/admin/portfolio":
        return response({
          content: storedProfile ? JSON.stringify(publicConfig) : "",
          sprite_base64: null,
          revision: "1",
        });
      case "/api/admin/config/validate":
        return response({ parsed: publicConfig, errors: [], warnings: [] });
      case "/api/admin/index/status":
        return response({});
      case "/api/admin/model-connections":
        return response({ connections: [] });
      case "/api/admin/chat-profiles":
        return response({
          profiles: persistedStep === "models" ? [{ profile_id: "chat" }] : [],
        });
      case "/api/admin/embedding-profiles":
        return response({ profiles: [] });
      case "/api/admin/analysis-selection":
        return response({
          eligible: persistedStep !== "intro" && persistedStep !== "models",
          reason: "READY",
          selection: {
            generation: 1,
            chat_profile_id:
              persistedStep === "intro" || persistedStep === "models"
                ? null
                : "chat",
            embedding_profile_id:
              persistedStep === "models" || persistedStep === "intro"
                ? null
                : "finder",
          },
          chat: {},
          embedding: {},
        });
      default:
        throw new Error(`Unexpected fixture path: ${path}`);
    }
  });
  vi.stubGlobal("fetch", fetchMock);
  let root: ReactNode;
  async function draw(locale: LanguageTag = "en") {
    for (let frame = 0; frame < 20; frame++) {
      hooks.cursor = 0;
      hooks.effects = [];
      hooks.dirty = false;
      root = AdminPage({ locale });
      for (const effect of hooks.effects) effect();
      for (let task = 0; task < 20; task++) await Promise.resolve();
      if (!hooks.dirty) return;
    }
    throw new Error("Batch fixture did not settle");
  }
  function guided() {
    const workspace = elements(root).find(
      (node) => "guidedView" in node.props,
    )!;
    return (
      workspace.props.guidedView as ReactElement<GuidedOnboardingViewProps>
    ).props;
  }
  await draw();
  return {
    draw,
    guided,
    creates,
    fetchMock,
    retryPreflight: () => {
      const panel = guided()
        .batchAnalysisView as ReactElement<BatchAnalysisPanelProps>;
      panel.props.onRetryPreflight?.();
    },
    finishBatch: () => {
      if (!reportedBatch) throw new Error("No running batch");
      reportedBatch = {
        ...reportedBatch,
        state: "completed",
        items: next.items,
      };
      batchEvents.dispatchEvent(new Event("batch_terminal"));
    },
    finishRetry: () => batchEvents.dispatchEvent(new Event("batch_terminal")),
    latestAfterSingle: (overrides: Record<string, unknown>) => {
      afterSingle = { ...next.items[0], slug, ...overrides };
    },
    planCount: () => planCount,
    mode: (next: typeof responseMode) => {
      responseMode = next;
    },
    reportActive: () => {
      reportedBatch = snapshot("running");
    },
    cleanup: () => {
      for (const timer of timers) clearTimeout(timer);
    },
  };
}

describe("guided onboarding reopens with only server evidence (AC-160)", () => {
  it("restores five selected projects with the single-project rerun in progress", async () => {
    const fixture = await batchFixture(
      "running",
      false,
      "missing",
      null,
      "analysis",
      true,
    );
    try {
      const { state } = fixture.guided();
      expect(state.step).toBe("analysis");
      expect(
        state.repositories.map((repo) => [
          repo.metadata.slug,
          repo.analysisStatus,
        ]),
      ).toEqual([
        ["aurora/harbor-metrics", "running"],
        ["aurora/coral-index", "complete"],
        ["aurora/inlet-maps", "complete"],
        ["aurora/tidal-records", "complete"],
        ["aurora/wave-reader", "complete"],
      ]);
    } finally {
      fixture.cleanup();
    }
  });

  it.each([
    "intro",
    "models",
    "repositories",
    "analysis",
    "contributions",
    "profile",
    "draft",
  ] as const)(
    "recovers the available progress after closing at %s",
    async (step) => {
      const fixture = await batchFixture(
        "completed",
        false,
        "reanalyze",
        null,
        step,
      );
      try {
        const { state } = fixture.guided();
        expect(state.step).toBe(step);
        if (["analysis", "contributions", "profile", "draft"].includes(step)) {
          expect(state.selectionConfirmed).toBe(true);
          expect(state.repositories[0]).toMatchObject({
            ref: "trunk",
            include: ["src/**"],
            exclude: ["dist/**"],
          });
        }
        if (step === "contributions" || step === "analysis") {
          expect(state.repositories[0].analysisStatus).toBe("complete");
          expect(state.repositories[0].ownerStatement).toBe("");
        }
        expect(state.profileConfirmed).toBe(step === "draft");
        expect(
          fixture.fetchMock.mock.calls.some(
            ([path, options]) =>
              options?.method === "POST" && path.includes("analysis-batches"),
          ),
        ).toBe(false);
      } finally {
        fixture.cleanup();
      }
    },
  );
});

describe("next batch preflight integration (AC-111)", () => {
  it("starts a fresh batch from the normal action after a terminal event in the same session", async () => {
    const fixture = await batchFixture("running");
    try {
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      expect(fixture.guided().batchAnalysisActive).toBe(true);
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      expect(fixture.creates).toHaveLength(1);
      fixture.finishBatch();
      await fixture.draw();
      expect(fixture.guided().batchAnalysisTerminal).toBe(true);
      expect(fixture.guided().state.repositories[0].analysisStatus).toBe(
        "complete",
      );
      fixture.guided().onCreateBatch!();
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      expect(fixture.planCount()).toBe(2);
      expect(fixture.creates.map(({ plan_id }) => plan_id)).toEqual([
        "fresh-plan-1",
        "fresh-plan-2",
      ]);
      expect(fixture.creates[1].idempotency_key).not.toBe(
        fixture.creates[0].idempotency_key,
      );
    } finally {
      fixture.cleanup();
    }
  });

  it.each([
    [
      "zh-TW",
      "保留進行中的分析和每個專案最新的結果，從清單移除已被新結果取代的舊紀錄。",
    ],
    [
      "zh-CN",
      "保留进行中的分析和每个项目最新的结果，从清单移除已被新结果取代的旧纪录。",
    ],
    [
      "en",
      "Keep analysis in progress and each project's latest result. Remove old records from the list once newer results have replaced them.",
    ],
  ] as const)(
    "confirms cleanup in plain language in %s",
    async (locale, description) => {
      const fixture = await batchFixture();
      try {
        await fixture.draw(locale);
        const cleanup = fixture.guided().analysisCleanup as ReactElement<{
          onClearOld: () => void;
        }>;
        cleanup.props.onClearOld();
        await fixture.draw(locale);
        expect(hooks.confirm).toHaveBeenLastCalledWith(
          expect.objectContaining({ description }),
        );
        expect(fixture.fetchMock).toHaveBeenCalledWith(
          "/api/admin/onboarding/analysis-batches/clear-old",
          expect.objectContaining({ method: "POST" }),
        );
      } finally {
        fixture.cleanup();
      }
    },
  );

  it("uses the latest success even when recovery includes an older failure on analysis revisit", async () => {
    const fixture = await batchFixture("completed", false, "superseded");
    try {
      expect(fixture.guided().state.repositories[0]).toMatchObject({
        analysisStatus: "complete",
        analysisErrorCode: undefined,
      });
      expect(
        (
          fixture.guided().batchAnalysisView as ReactElement<{
            job: { items: unknown[] };
          }>
        ).props.job.items[0],
      ).toMatchObject({
        state: "failed",
        supersededAt: "2026-11-22T00:00:00Z",
        retryable: false,
        reanalyzable: false,
      });
    } finally {
      fixture.cleanup();
    }
  });
  it("restores an unchanged batch on visit and shows diagnostics from the successor retry", async () => {
    const fixture = await batchFixture("completed", "analysis");
    try {
      expect(fixture.guided().state.repositories[0].analysisErrorCode).toBe(
        "PROVIDER_PERSONAL_INFERENCE_REJECTED",
      );
      const diagnostics = () =>
        (
          fixture.guided().batchAnalysisView as ReactElement<{
            job: { items: unknown[] };
            progress: unknown;
          }>
        ).props;
      expect(diagnostics().progress).toMatchObject({
        elapsedSeconds: 45,
        failedItems: 1,
      });
      expect(diagnostics().job.items[0]).toMatchObject({
        generationAttemptCount: 2,
      });
      fixture
        .guided()
        .onAnalyze(fixture.guided().state.repositories[0].metadata.slug);
      await fixture.draw();
      expect(fixture.fetchMock).toHaveBeenCalledWith(
        "/api/admin/onboarding/analysis-batches/synthetic-round-0/reanalyze",
        expect.objectContaining({ method: "POST" }),
      );
      expect(fixture.guided().state.repositories[0]).toMatchObject({
        analysisStatus: "complete",
        analysisErrorCode: undefined,
      });
      expect(diagnostics().progress).toMatchObject({
        elapsedSeconds: 5,
        failedItems: 0,
      });
      expect(diagnostics().job.items[0]).toMatchObject({
        generationAttemptCount: 0,
        error: null,
      });
      expect(
        fixture.fetchMock.mock.calls.some(([path]) =>
          path.endsWith("/repositories/analyze"),
        ),
      ).toBe(false);
    } finally {
      fixture.cleanup();
    }
  });
  it("retries the existing round and updates the card and diagnostics through its event stream", async () => {
    const fixture = await batchFixture("completed", "analysis", "retry");
    try {
      const { metadata } = fixture.guided().state.repositories[0];
      fixture.guided().onAnalyze(metadata.slug);
      await fixture.draw();
      expect(fixture.fetchMock).toHaveBeenCalledWith(
        "/api/admin/onboarding/analysis-batches/synthetic-round-0/retry",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ item_id: "river-item" }),
        }),
      );
      expect(fixture.guided().state.repositories[0]).toMatchObject({
        analysisStatus: "running",
        analysisErrorCode: undefined,
      });
      fixture.finishRetry();
      await fixture.draw();
      expect(fixture.guided().state.repositories[0].analysisStatus).toBe(
        "complete",
      );
      expect(
        (fixture.guided().batchAnalysisView as ReactElement).props,
      ).toMatchObject({
        job: {
          status: "completed",
          items: [
            { state: "complete", error: null, generationAttemptCount: 3 },
          ],
        },
        progress: { elapsedSeconds: 50, failedItems: 0 },
      });
    } finally {
      fixture.cleanup();
    }
  });

  it("carries the earlier result time until a single-project analysis starts", async () => {
    const fixture = await batchFixture("completed", "analysis", "successor");
    try {
      const { slug } = fixture.guided().state.repositories[0].metadata;
      await fixture.draw("zh-TW");
      expect(fixture.guided().analysisRunTimes?.get(slug)).toEqual({
        kind: "earlier",
        at: "2026-11-29T15:49:00Z",
      });
      fixture.guided().onAnalyze(slug);
      await fixture.draw("zh-TW");
      expect(fixture.guided().analysisRunTimes?.has(slug)).toBe(false);
    } finally {
      fixture.cleanup();
    }
  });

  it.each([
    [
      "a reused result",
      {
        cache_reused: true,
        cached_result_at: "2026-11-20T01:00:00Z",
        finished_at: "2026-11-30T10:00:00Z",
      },
      { kind: "reused", at: "2026-11-20T01:00:00Z" },
    ],
    [
      "a fresh result",
      { cache_reused: false, finished_at: "2026-11-30T10:00:00Z" },
      { kind: "this_run", at: "2026-11-30T10:00:00Z" },
    ],
  ])(
    "labels %s after a single-project analysis",
    async (_name, item, expected) => {
      const fixture = await batchFixture("completed", true, "successor");
      try {
        const { slug } = fixture.guided().state.repositories[0].metadata;
        fixture.guided().onAction({ type: "CONFIRM_SELECTION" });
        await fixture.draw("zh-TW");
        fixture.latestAfterSingle({ item_id: "new-item", ...item });
        fixture.guided().onAnalyze(slug);
        await fixture.draw("zh-TW");
        await fixture.draw("zh-TW");
        expect(fixture.guided().analysisRunTimes?.get(slug)).toEqual(expected);
      } finally {
        fixture.cleanup();
      }
    },
  );

  it.each(["successor", "missing"] as const)(
    "uses single-project analysis when the snapshot has %s",
    async (recovery) => {
      const fixture = await batchFixture("completed", true, recovery);
      try {
        const { slug } = fixture.guided().state.repositories[0].metadata;
        fixture.guided().onAction({ type: "CONFIRM_SELECTION" });
        await fixture.draw();
        fixture.guided().onAnalyze(slug);
        await fixture.draw();
        expect(
          fixture.fetchMock.mock.calls
            .filter(([path]) =>
              /\/(retry|reanalyze|repositories\/analyze)$/.test(path),
            )
            .map(([path, init]) => [path, JSON.parse(String(init?.body)).slug]),
        ).toEqual([["/api/admin/onboarding/repositories/analyze", slug]]);
        expect(fixture.guided().state.repositories[0].analysisStatus).toBe(
          "complete",
        );
        expect(fixture.guided().completedSingleAnalysisSlug).toBe(slug);
      } finally {
        fixture.cleanup();
      }
    },
  );

  it.each(["retry", "reanalyze", "successor"] as const)(
    "keeps a failed %s request on the affected card",
    async (recovery) => {
      const fixture = await batchFixture(
        "completed",
        "analysis",
        recovery,
        "http",
      );
      try {
        const { slug } = fixture.guided().state.repositories[0].metadata;
        fixture.guided().onAnalyze(slug);
        await fixture.draw();
        expect(
          fixture.fetchMock.mock.calls.filter(([path]) =>
            /\/(retry|reanalyze|repositories\/analyze)$/.test(path),
          ),
        ).toHaveLength(1);
        expect(fixture.guided().errorCode).toBe("");
        expect(fixture.guided().state.repositories[0].analysisStatus).toBe(
          "unavailable",
        );
        if (recovery === "successor") {
          expect(fixture.guided().state.repositories[0].analysisErrorCode).toBe(
            "MODEL_UNAVAILABLE",
          );
          expect(fixture.guided().batchActions?.error).toMatchObject({
            slug,
            code: "MODEL_UNAVAILABLE",
          });
        } else {
          expect(fixture.guided().batchActions?.error).toMatchObject({
            slug,
            code:
              recovery === "reanalyze"
                ? "ANALYSIS_REANALYZE_NOT_AVAILABLE"
                : "ANALYSIS_BATCH_ACTIVE",
          });
        }
      } finally {
        fixture.cleanup();
      }
    },
  );
  it("keeps a retry transport error on the card when refreshing still shows the failed item", async () => {
    const fixture = await batchFixture(
      "completed",
      "analysis",
      "retry",
      "network",
    );
    try {
      const { slug } = fixture.guided().state.repositories[0].metadata;
      fixture.guided().onAnalyze(slug);
      await fixture.draw();
      expect(fixture.guided().state.repositories[0].analysisStatus).toBe(
        "unavailable",
      );
      expect(fixture.guided().batchActions?.error).toMatchObject({
        scope: "batch_action",
        slug,
      });
    } finally {
      fixture.cleanup();
    }
  });
  it("rejects an already expired replacement without submitting or retrying it", async () => {
    const fixture = await batchFixture();
    try {
      fixture.mode("expired");
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      expect(fixture.planCount()).toBe(1);
      expect(fixture.creates).toHaveLength(0);
      expect(fixture.guided().batchPreflight).toMatchObject({
        status: "failed",
        error: { code: "ANALYSIS_PLAN_STALE" },
      });
      expect(fixture.guided().batchCanCreate).toBe(false);
    } finally {
      fixture.cleanup();
    }
  });
  it.each([
    "completed",
    "completed_with_errors",
    "failed",
    "cancelled",
  ] as const)(
    "checks again after a %s batch, including recoverable terminal lookup",
    async (status) => {
      const fixture = await batchFixture(status);
      try {
        fixture.guided().onCreateBatch!();
        await fixture.draw();
        expect(fixture.guided().batchAnalysisTerminal).toBe(true);
        expect(fixture.guided().batchPreflight?.status).toBe("ready");
        expect(fixture.guided().batchCanCreate).toBe(false);
        fixture.retryPreflight();
        await fixture.draw();
        expect(fixture.planCount()).toBe(2);
        expect(fixture.guided().batchAnalysisTerminal).toBe(false);
        expect(fixture.guided().batchCanCreate).toBe(true);
        expect(fixture.guided().state.repositories[0].ownerStatement).toBe(
          "I maintain the public data reader.",
        );
        fixture.guided().onCreateBatch!();
        await fixture.draw();
        expect(fixture.creates.map(({ plan_id }) => plan_id)).toEqual([
          "fresh-plan-1",
          "fresh-plan-2",
        ]);
        expect(
          new Set(fixture.creates.map(({ idempotency_key }) => idempotency_key))
            .size,
        ).toBe(2);
        expect(fixture.creates[1].selections.map(({ slug }) => slug)).toEqual([
          "aurora/harbor-metrics",
        ]);
      } finally {
        fixture.cleanup();
      }
    },
  );

  it.each(["failed", "blocked", "expired"] as const)(
    "preserves the %s preflight result without creating a new batch",
    async (mode) => {
      const fixture = await batchFixture();
      try {
        fixture.guided().onCreateBatch!();
        await fixture.draw();
        fixture.mode(mode);
        fixture.retryPreflight();
        await fixture.draw();
        expect(fixture.guided().batchPreflight?.status).toBe(
          mode === "blocked" ? "blocked" : "failed",
        );
        expect(fixture.guided().batchCanCreate).toBe(false);
        expect(fixture.creates).toHaveLength(1);
        fixture.mode("ready");
        fixture.retryPreflight();
        await fixture.draw();
        expect(fixture.guided().batchCanCreate).toBe(true);
      } finally {
        fixture.cleanup();
      }
    },
  );

  it("expires a waiting plan and only submits its fresh replacement", async () => {
    vi.useFakeTimers();
    const fixture = await batchFixture();
    try {
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      fixture.retryPreflight();
      await fixture.draw();
      expect(fixture.guided().batchCanCreate).toBe(true);
      await vi.advanceTimersByTimeAsync(60_000);
      await fixture.draw();
      expect(fixture.guided().batchPreflight).toEqual({
        status: "failed",
        error: { scope: "preflight", code: "ANALYSIS_PLAN_STALE" },
      });
      expect(fixture.guided().batchCanCreate).toBe(false);
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      expect(fixture.creates.map(({ plan_id }) => plan_id)).toEqual([
        "fresh-plan-1",
        "fresh-plan-3",
      ]);
    } finally {
      fixture.cleanup();
      vi.useRealTimers();
    }
  });

  it("recovers a newly active batch instead of replacing it with a preflight", async () => {
    const fixture = await batchFixture();
    try {
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      fixture.reportActive();
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      expect(fixture.guided().batchAnalysisActive).toBe(true);
      expect(fixture.guided().batchCanCreate).toBe(false);
      fixture.retryPreflight();
      await fixture.draw();
      expect(fixture.planCount()).toBe(1);
      expect(fixture.creates).toHaveLength(1);
    } finally {
      fixture.cleanup();
    }
  });

  it("starts analysis on one click with the NEW selection and exactly one preflight and one create", async () => {
    const fixture = await batchFixture("completed", false);
    try {
      // Run an initial batch for the old selection so a terminal snapshot exists.
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      expect(fixture.planCount()).toBe(1);
      expect(fixture.creates).toHaveLength(1);
      expect(fixture.creates[0].selections.map(({ slug }) => slug)).toEqual([
        "aurora/harbor-metrics",
      ]);

      // Go back, add a new repository, unselect the old one, and click Analyze.
      fixture.guided().onAction({ type: "GO_BACK" });
      await fixture.draw();
      fixture.guided().onAction({
        type: "ADD_REPOSITORY",
        repository: {
          slug: "aurora/new-project",
          name: "new-project",
          description: null,
          primary_language: "TypeScript",
          default_branch: "main",
          is_fork: false,
          is_archived: false,
          updated_at: null,
          html_url: "https://github.com/aurora/new-project",
        },
      });
      await fixture.draw();
      fixture.guided().onAction({
        type: "TOGGLE_REPOSITORY",
        slug: "aurora/harbor-metrics",
      });
      await fixture.draw();
      fixture.guided().onAction({
        type: "TOGGLE_REPOSITORY",
        slug: "aurora/new-project",
      });
      await fixture.draw();

      const preflightCallsBefore = fixture.fetchMock.mock.calls.filter(
        ([path]) => path === "/api/admin/onboarding/analysis-batches/preflight",
      ).length;
      const createCallsBefore = fixture.creates.length;

      fixture.guided().onAction({ type: "CONFIRM_SELECTION" });
      await fixture.draw();

      const preflightCalls = fixture.fetchMock.mock.calls.filter(
        ([path]) => path === "/api/admin/onboarding/analysis-batches/preflight",
      );
      expect(preflightCalls.length - preflightCallsBefore).toBe(1);
      expect(
        JSON.parse(String(preflightCalls[preflightCalls.length - 1][1]?.body))
          .selections,
      ).toEqual([
        {
          slug: "aurora/new-project",
          ref: null,
          include: [],
          exclude: [],
          confirmed: true,
        },
      ]);
      expect(fixture.creates.length - createCallsBefore).toBe(1);
      expect(
        fixture.creates[fixture.creates.length - 1].selections.map(
          ({ slug }) => slug,
        ),
      ).toEqual(["aurora/new-project"]);
    } finally {
      fixture.cleanup();
    }
  });

  it("never starts analysis on mount, Back, return from model setup, or unchanged finished selection", async () => {
    const fixture = await batchFixture("completed", false);
    try {
      // Mount/reload on analysis starts nothing.
      expect(fixture.planCount()).toBe(0);
      expect(fixture.creates).toHaveLength(0);

      // Complete analysis for the current selection with a real analysis result.
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      fixture.guided().onAction({
        type: "ANALYSIS_COMPLETED",
        slug: "aurora/harbor-metrics",
        analysis: {
          repository: {
            slug: "aurora/harbor-metrics",
            commit_sha: "a".repeat(40),
            default_branch: "trunk",
            html_url: "https://github.com/aurora/harbor-metrics",
          },
          facts: [],
          inferences: [],
          skipped_summary: { count: 0, reasons: [] },
        },
      });
      await fixture.draw();
      expect(fixture.planCount()).toBe(1);
      expect(fixture.creates).toHaveLength(1);

      // Back to repositories starts nothing.
      fixture.guided().onAction({ type: "GO_BACK" });
      await fixture.draw();
      expect(fixture.planCount()).toBe(1);
      expect(fixture.creates).toHaveLength(1);

      // Unchanged finished selection: Continue starts nothing.
      fixture.guided().onAction({ type: "CONFIRM_SELECTION" });
      await fixture.draw();
      expect(fixture.guided().state.step).toBe("analysis");
      expect(fixture.planCount()).toBe(1);
      expect(fixture.creates).toHaveLength(1);

      // Returning from model setup starts nothing.
      fixture.guided().onAction({ type: "OPEN_PUBLICATION_MODEL_SETUP" });
      await fixture.draw();
      fixture.guided().onAction({ type: "COMPLETE_MODEL_SETUP" });
      await fixture.draw();
      expect(fixture.guided().state.step).toBe("analysis");
      expect(fixture.planCount()).toBe(1);
      expect(fixture.creates).toHaveLength(1);
    } finally {
      fixture.cleanup();
    }
  });

  it("leaves a usable Start analysis button when one-click start is blocked and starts once cleared", async () => {
    const fixture = await batchFixture("completed", true);
    try {
      fixture.mode("blocked");
      fixture.guided().onAction({ type: "CONFIRM_SELECTION" });
      await fixture.draw();
      expect(fixture.guided().state.step).toBe("analysis");
      expect(fixture.guided().batchPreflight?.status).toBe("blocked");
      expect(fixture.creates).toHaveLength(0);

      // Clear the blocker and click the normal Start analysis button (no separate prepare button).
      fixture.mode("ready");
      fixture.guided().onCreateBatch!();
      await fixture.draw();
      expect(fixture.creates).toHaveLength(1);
      expect(fixture.guided().batchAnalysisTerminal).toBe(true);
    } finally {
      fixture.cleanup();
    }
  });
});

describe("analysis setup request integration", () => {
  it("keeps a probed model selectable after interface detection changes the connection revision", async () => {
    hooks.values = [];
    let connection: ModelConnectionView = {
      connection_id: "service",
      display_name: "Fixture",
      provider: "openai_compatible",
      source: "managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: true,
      status: "configured",
    };
    let chat: ChatProfileView = {
      profile_id: "chat",
      connection_id: "service",
      connection_revision: 1,
      model_id: "fixture-chat",
      active: false,
      status: "probe",
      last_error_code: null,
      last_probed_at: null,
      observed_model_id: null,
    };
    const finder = {
      profile_id: "finder",
      provider: "builtin_onnx",
      connection_reference: null,
      connection_revision: 0,
      model_id: "fixture-finder",
      dimension: 3,
      normalized: true,
      active: false,
      status: "ready",
      last_error_code: null,
      last_probed_at: "fixture-time",
    };
    const selection = {
      selection: {
        chat_profile_id: null,
        embedding_profile_id: null,
        generation: 0,
      },
      eligible: false,
      reason: "CHAT_MODEL_NOT_READY",
      chat: {},
      embedding: {},
    };
    const requests: string[] = [];
    const analyzed: string[] = [];
    let finishSuggestion: (() => void) | undefined;
    let suggestionSignal: AbortSignal | null | undefined;
    const suggestionFailures: Array<Omit<ContributionFailure, "slug">> = [];
    const suggestedSlugs: string[] = [];
    const storage = new Map<string, string>();
    const saved = initialGuidedOnboardingState();
    saved.step = "models";
    storage.set(
      "reponpc.guided-onboarding.v1",
      serializeGuidedOnboarding(saved),
    );
    vi.stubGlobal("window", {
      location: { hash: "", pathname: "/admin", search: "" },
      history: { replaceState: vi.fn() },
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string, init?: RequestInit) => {
        requests.push(path);
        let body: unknown;
        switch (path) {
          case "/api/admin/auth/methods":
            body = { mode: "password", password: { available: true } };
            break;
          case "/api/admin/session/resume":
            body = { csrf_token: "fixture-csrf" };
            break;
          case "/api/admin/portfolio":
            body = { content: "", sprite_base64: null, revision: "1" };
            break;
          case "/api/admin/index/status":
            body = {};
            break;
          case "/api/admin/model-connections":
            body = { connections: [connection] };
            break;
          case "/api/admin/chat-profiles":
            body = { profiles: [chat] };
            break;
          case "/api/admin/embedding-profiles":
            body = { profiles: [finder] };
            break;
          case "/api/admin/chat-profiles/chat/probe":
            connection = { ...connection, revision: 2, chat_api: "responses" };
            chat = {
              ...chat,
              connection_revision: 2,
              status: "ready",
              last_probed_at: "fixture-time",
            };
            body = chat;
            break;
          case "/api/admin/analysis-selection":
            if (init?.method === "PUT" || init?.method === "POST") {
              const pair = JSON.parse(init.body as string);
              Object.assign(selection, {
                eligible: true,
                reason: "READY",
                selection: { ...pair, generation: 1 },
              });
            }
            body = selection;
            break;
          case "/api/admin/onboarding/repositories/analyze": {
            const slug = JSON.parse(init!.body as string).slug as string;
            analyzed.push(slug);
            body = {
              repository: {
                slug,
                commit_sha: "a".repeat(40),
                default_branch: "main",
                html_url: `https://github.com/${slug}`,
              },
              facts: [],
              inferences: [],
              skipped_summary: { count: 0, reasons: [] },
            };
            break;
          }
          case "/api/admin/onboarding/contributions/suggest": {
            const input = JSON.parse(init!.body as string);
            suggestionSignal = init?.signal;
            suggestedSlugs.push(input.slug);
            const failure = suggestionFailures.shift();
            if (failure) {
              const { code, ...details } = failure;
              return new Response(
                JSON.stringify({
                  error: {
                    code,
                    details,
                  },
                }),
                {
                  status:
                    failure.code === "PROVIDER_TIMEOUT"
                      ? 504
                      : failure.code === "VALIDATION_ERROR"
                        ? 400
                        : 502,
                },
              );
            }
            return new Promise<Response>((resolve) => {
              finishSuggestion = () =>
                resolve(
                  new Response(
                    JSON.stringify({
                      slug: input.slug,
                      original_statement: input.owner_statement,
                      confirmed: false,
                      proposal: {
                        role: { "zh-TW": "維護者", en: "Maintainer" },
                        summary: { "zh-TW": "公開工具", en: "Public tools" },
                        claims: [],
                      },
                    }),
                  ),
                );
            });
          }
          case "/api/admin/onboarding/analysis-batches/latest":
            body = { items: [] };
            break;
          case "/api/admin/onboarding/analysis-batches/active":
            return new Response(
              JSON.stringify({ error: { code: "NOT_FOUND" } }),
              { status: 404 },
            );
          default:
            throw new Error(`Unexpected fixture path: ${path}`);
        }
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );
    let root: ReactNode;
    async function draw() {
      for (let frame = 0; frame < 10; frame++) {
        hooks.cursor = 0;
        hooks.effects = [];
        hooks.dirty = false;
        root = AdminPage({ locale: "en" });
        for (const effect of hooks.effects) effect();
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (!hooks.dirty) return;
      }
      throw new Error("Fixture did not settle");
    }
    function guided() {
      const workspace = elements(root).find(
        (node) => "guidedView" in node.props,
      )!;
      return workspace.props.guidedView as ReactElement<
        Record<string, unknown>
      >;
    }
    function setupElement() {
      return guided().props.modelSetupView as ReactElement<
        Record<string, unknown>
      >;
    }
    await draw();
    const chatPanel = setupElement().props.chatView as Node;
    expect(chatPanel.type).toBe(ChatProfilePanel);
    (chatPanel.props.onProbe as (id: string) => void)("chat");
    await draw();
    const setup = setupElement();
    const options = setup.props.connections as ModelConnectionView[];
    expect(options[0].revision).toBe(2);
    const tested = (setup.props.chatProfiles as ChatProfileView[])[0];
    expect(tested.connection_revision).toBe(options[0].revision);
    expect(tested.status).toBe("ready");
    (
      setup.props.onSelectAnalysis as (
        chat: string,
        finder: string,
        generation: number,
      ) => void
    )("chat", "finder", 0);
    await draw();
    expect(guided().type).toBe(GuidedOnboardingView);
    expect((guided().props.state as { step: string }).step).toBe(
      "repositories",
    );
    expect(requests.filter((path) => path.endsWith("/probe"))).toHaveLength(1);
    async function action(
      value: Parameters<
        import("./guidedOnboarding").GuidedOnboardingViewProps["onAction"]
      >[0],
    ) {
      (guided().props.onAction as (value: unknown) => void)(value);
      await draw();
    }
    const metadata = ["octocat/alpha", "octocat/bravo"].map((slug) => ({
      slug,
      name: slug.split("/")[1],
      description: null,
      primary_language: null,
      default_branch: "main",
      is_fork: false,
      is_archived: false,
      updated_at: null,
      html_url: `https://github.com/${slug}`,
    }));
    await action({
      type: "MERGE_REPOSITORIES",
      repositories: metadata,
      page: 1,
      hasMore: false,
    });
    for (const item of metadata)
      await action({ type: "TOGGLE_REPOSITORY", slug: item.slug });
    await action({ type: "CONFIRM_SELECTION" });
    const alpha = {
      repository: {
        slug: "octocat/alpha",
        commit_sha: "a".repeat(40),
        default_branch: "main",
        html_url: metadata[0].html_url,
      },
      facts: [],
      inferences: [],
      skipped_summary: { count: 0, reasons: [] },
    };
    await action({
      type: "ANALYSIS_COMPLETED",
      slug: "octocat/alpha",
      analysis: alpha,
    });
    await action({ type: "ANALYSIS_UNAVAILABLE", slug: "octocat/bravo" });
    (guided().props.onAnalyze as (slug: string) => void)("octocat/bravo");
    await draw();
    expect(analyzed).toEqual(["octocat/bravo"]);
    const state = guided().props
      .state as import("./guidedOnboarding").GuidedOnboardingState;
    expect(state.repositories[0].analysis).toEqual(alpha);
    expect(state.repositories[1].analysisStatus).toBe("complete");
    await action({ type: "CONTINUE_TO_CONTRIBUTIONS" });
    for (const item of metadata)
      await action({
        type: "SET_OWNER_STATEMENT",
        slug: item.slug,
        statement: "I maintain public tooling.",
      });
    (guided().props.onSuggestContribution as (slug: string) => void)(
      "octocat/alpha",
    );
    await draw();
    expect(guided().props.contributionPendingSlug).toBe("octocat/alpha");
    // A delayed edit on the other project must not cancel the first request.
    await action({
      type: "SET_OWNER_STATEMENT",
      slug: "octocat/bravo",
      statement: "I review public tooling.",
    });
    (guided().props.onSuggestContribution as (slug: string) => void)(
      "octocat/bravo",
    );
    await draw();
    expect(
      requests.filter((path) => path.endsWith("contributions/suggest")),
    ).toHaveLength(1);
    expect(suggestionSignal?.aborted).toBe(false);
    expect(guided().props.errorCode).toBe("CONCURRENCY_LIMIT");
    expect(finishSuggestion).toBeTypeOf("function");
    finishSuggestion!();
    await draw();
    expect(guided().props.contributionPendingSlug).toBeNull();
    const proposed = guided().props
      .state as import("./guidedOnboarding").GuidedOnboardingState;
    expect(proposed.repositories[0].proposal?.role.en).toBe("Maintainer");
    // The owner's shared role name replaces the model's role in new suggestions.
    await action({
      type: "SET_SHARED_ROLE",
      locale: "en",
      role: "AI-assisted developer",
    });
    // Generate all: only bravo still lacks a suggestion, alpha is not redone.
    (guided().props.onSuggestAllContributions as () => void)();
    await draw();
    expect(guided().props.contributionPendingSlug).toBe("octocat/bravo");
    expect(guided().props.contributionBatch).toEqual({ done: 0, total: 1 });
    finishSuggestion!();
    await draw();
    expect(guided().props.contributionPendingSlug).toBeNull();
    expect(guided().props.contributionBatch).toBeNull();
    expect(
      requests.filter((path) => path.endsWith("contributions/suggest")),
    ).toHaveLength(2);
    const all = guided().props
      .state as import("./guidedOnboarding").GuidedOnboardingState;
    expect(all.repositories.map((repo) => repo.proposal?.role)).toEqual([
      { "zh-TW": "維護者", en: "Maintainer" },
      { "zh-TW": "維護者", en: "AI-assisted developer" },
    ]);
    await action({ type: "SET_SHARED_ROLE", locale: "en", role: "" });
    // Two projects in one run, with every state update running only after the
    // run ends: each proposal must still land (none dropped without an error).
    for (const item of metadata)
      await action({ type: "REJECT_CONTRIBUTION", slug: item.slug });
    const suggestCount = () =>
      requests.filter((path) => path.endsWith("contributions/suggest")).length;
    async function until(count: number) {
      for (let tick = 0; tick < 50 && suggestCount() < count; tick++)
        await new Promise((resolve) => setTimeout(resolve, 0));
      expect(suggestCount()).toBe(count);
    }
    hooks.deferred = [];
    (guided().props.onSuggestAllContributions as () => void)();
    await until(3);
    finishSuggestion!();
    await until(4);
    finishSuggestion!();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const late = hooks.deferred;
    hooks.deferred = null;
    for (const apply of late) apply();
    await draw();
    const both = guided().props
      .state as import("./guidedOnboarding").GuidedOnboardingState;
    expect(both.repositories.map((repo) => repo.proposal?.role.en)).toEqual([
      "Maintainer",
      "Maintainer",
    ]);
    expect(guided().props.contributionBatch).toBeNull();

    for (const item of metadata)
      await action({ type: "REJECT_CONTRIBUTION", slug: item.slug });
    const [firstDelay, secondDelay] = CONTRIBUTION_RETRY_DELAYS_MS;
    const timeout = {
      code: "PROVIDER_TIMEOUT",
      stage: "role",
      failure_kind: "provider_timeout",
      chat_profile_id: "chat",
    };
    const feedback = () =>
      guided().props.contributionFeedback as ContributionFeedback;
    const startBatch = () =>
      (guided().props.onSuggestAllContributions as () => void)();
    const realSetTimeout = setTimeout;
    async function retryFrame(milliseconds = 0) {
      await vi.advanceTimersByTimeAsync(milliseconds);
      hooks.cursor = 0;
      hooks.effects = [];
      root = AdminPage({ locale: "en" });
      await new Promise((resolve) => realSetTimeout(resolve, 0));
    }
    const alphaSlug = metadata[0].slug;
    const bravoSlug = metadata[1].slug;
    vi.useFakeTimers();

    suggestedSlugs.length = 0;
    suggestionFailures.push(timeout);
    startBatch();
    await retryFrame(firstDelay - 1);
    expect(suggestedSlugs).toEqual([alphaSlug]);
    expect(guided().props.errorCode).toBe("");
    expect(feedback().failures.size).toBe(0);
    expect(guided().props.contributionBatch).toEqual({
      done: 0,
      total: 2,
      retry: 1,
    });
    await retryFrame(1);
    expect(suggestedSlugs).toEqual([alphaSlug, alphaSlug]);
    expect(guided().props.errorCode).toBe("");
    finishSuggestion!();
    await retryFrame();
    expect(suggestedSlugs).toEqual([alphaSlug, alphaSlug, bravoSlug]);
    expect(guided().props.errorCode).toBe("");
    expect(
      (guided().props.state as typeof both).repositories[0].proposal?.role.en,
    ).toBe("Maintainer");
    finishSuggestion!();
    await retryFrame();
    vi.useRealTimers();
    for (const item of metadata)
      await action({ type: "REJECT_CONTRIBUTION", slug: item.slug });
    vi.useFakeTimers();

    suggestedSlugs.length = 0;
    suggestionFailures.push(timeout, timeout, timeout);
    startBatch();
    await retryFrame();
    await retryFrame(firstDelay);
    expect(guided().props.errorCode).toBe("");
    expect(guided().props.contributionBatch).toEqual({
      done: 0,
      total: 2,
      retry: 2,
    });
    await retryFrame(secondDelay - 1);
    expect(suggestedSlugs).toEqual([alphaSlug, alphaSlug]);
    await retryFrame(1);
    expect(suggestedSlugs).toEqual([alphaSlug, alphaSlug, alphaSlug]);
    expect(feedback().failures.get(alphaSlug)).toMatchObject({
      slug: alphaSlug,
      ...timeout,
    });
    expect(feedback().alertSlug).toBe(alphaSlug);
    expect(feedback().batchStop).toEqual({ slug: alphaSlug, unattempted: 1 });
    expect(guided().props.errorCode).toBe("");
    expect(guided().props.contributionBatch).toBeNull();

    for (const failure of [
      { code: "VALIDATION_ERROR" },
      { code: "PROVIDER_ERROR", reason: "PROVIDER_OUTPUT_LIMIT_REACHED" },
      { code: "PROVIDER_ERROR", reason: "PROVIDER_CONTEXT_OVERFLOW" },
    ]) {
      suggestedSlugs.length = 0;
      suggestionFailures.push(failure);
      startBatch();
      await retryFrame(firstDelay + secondDelay);
      expect(suggestedSlugs).toEqual([alphaSlug]);
      expect(feedback().failures.get(alphaSlug)).toMatchObject({
        slug: alphaSlug,
        ...failure,
      });
      expect(feedback().failures.get(alphaSlug)?.reason).toBe(failure.reason);
      expect(feedback().batchStop).toEqual({ slug: alphaSlug, unattempted: 1 });
      expect(guided().props.errorCode).toBe("");
      expect(guided().props.contributionBatch).toBeNull();
    }

    suggestedSlugs.length = 0;
    suggestionFailures.push(timeout);
    (guided().props.onSuggestContribution as (slug: string) => void)(alphaSlug);
    await retryFrame(firstDelay + secondDelay);
    expect(suggestedSlugs).toEqual([alphaSlug]);
    expect(feedback().failures.get(alphaSlug)).toMatchObject({
      slug: alphaSlug,
      ...timeout,
    });
    expect(feedback().alertSlug).toBe(alphaSlug);
    expect(guided().props.errorCode).toBe("");
    expect([...storage.values()].join("\n")).not.toMatch(
      /provider_timeout|failure_kind|chat_profile_id/,
    );

    suggestedSlugs.length = 0;
    suggestionFailures.push(timeout);
    startBatch();
    await retryFrame();
    expect(guided().props.contributionBatch).toMatchObject({ retry: 1 });
    expect(feedback().alertSlug).toBeUndefined();
    (guided().props.onAction as GuidedOnboardingViewProps["onAction"])({
      type: "SET_OWNER_STATEMENT",
      slug: alphaSlug,
      statement: "Updated description.",
    });
    await retryFrame(firstDelay + secondDelay);
    expect(suggestionSignal?.aborted).toBe(true);
    expect(suggestedSlugs).toEqual([alphaSlug]);
    expect(guided().props.contributionBatch).toBeNull();
    expect(guided().props.errorCode).toBe("");
    expect(feedback().failures.has(alphaSlug)).toBe(false);
    expect(feedback().batchStop).toBeUndefined();

    const single = (slug: string) =>
      (
        guided().props
          .onSuggestContribution as GuidedOnboardingViewProps["onSuggestContribution"]
      )(slug);
    suggestionFailures.push(timeout);
    single(alphaSlug);
    await retryFrame();
    expect(feedback().failures.has(alphaSlug)).toBe(true);
    expect(feedback().batchStop).toBeUndefined();
    single(alphaSlug);
    await retryFrame();
    finishSuggestion!();
    await retryFrame();
    expect(feedback().failures.has(alphaSlug)).toBe(false);
    suggestionFailures.push(timeout);
    single(bravoSlug);
    await retryFrame();
    expect(feedback().failures.has(bravoSlug)).toBe(true);
    (guided().props.onAction as GuidedOnboardingViewProps["onAction"])({
      type: "RESET",
    });
    await retryFrame();
    expect(feedback().failures.size).toBe(0);
  });
});

it("restores a cancelled item as cancelled, not as a model failure", () => {
  const state = initialGuidedOnboardingState(false, "en");
  state.step = "analysis";
  state.selectionConfirmed = true;
  state.repositories = [
    { metadata: { slug: "octocat/alpha" }, selected: true },
  ] as unknown as typeof state.repositories;
  const restored = restoreBatchResults(state, [
    {
      item_id: "item",
      slug: "octocat/alpha",
      stage: "generating",
      state: "cancelled",
      error_code: "PROVIDER_ERROR",
    },
  ] as unknown as Parameters<typeof restoreBatchResults>[1]);
  expect(restored.repositories[0].analysisStatus).toBe("unavailable");
  expect(restored.repositories[0].analysisErrorCode).toBe("CANCELLED");
});
