import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminPage } from "./AdminPage";
import { ChatProfilePanel, type ChatProfileView } from "./ChatProfilePanel";
import { AnalysisSelectionPanel } from "./AnalysisSelectionPanel";
import { GuidedOnboardingView } from "./GuidedOnboardingView";
import {
  CONTRIBUTION_RETRY_DELAYS_MS,
  serializeGuidedOnboarding,
  initialGuidedOnboardingState,
  type GuidedOnboardingViewProps,
} from "./guidedOnboarding";
import type { BatchJobStatus } from "./BatchAnalysisPanel";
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
  useConfirmDialog: () => [null, async () => true],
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

async function batchFixture(status: BatchJobStatus = "completed") {
  hooks.values = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const slug = "aurora/harbor-metrics";
  const saved = initialGuidedOnboardingState(false, "en");
  saved.step = "analysis";
  saved.selectionConfirmed = true;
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
  const storage = new Map([
    ["reponpc.guided-onboarding.v1", serializeGuidedOnboarding(saved)],
  ]);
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
  vi.stubGlobal(
    "EventSource",
    class {
      addEventListener = vi.fn();
      close = vi.fn();
    },
  );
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
        result: null,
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
  let reportedBatch: ReturnType<typeof snapshot> | null = null;
  const response = (body: unknown, code = 200) =>
    new Response(JSON.stringify(body), { status: code });
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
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
    switch (path) {
      case "/api/admin/auth/methods":
        return response({ mode: "password", password: { available: true } });
      case "/api/admin/session/resume":
        return response({ csrf_token: "fixture-csrf" });
      case "/api/admin/portfolio":
        return response({ content: "", sprite_base64: null, revision: "1" });
      case "/api/admin/index/status":
        return response({});
      case "/api/admin/model-connections":
        return response({ connections: [] });
      case "/api/admin/chat-profiles":
      case "/api/admin/embedding-profiles":
        return response({ profiles: [] });
      case "/api/admin/analysis-selection":
        return response({
          eligible: true,
          reason: "READY",
          selection: {
            generation: 1,
            chat_profile_id: "chat",
            embedding_profile_id: "finder",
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
  async function draw() {
    for (let frame = 0; frame < 20; frame++) {
      hooks.cursor = 0;
      hooks.effects = [];
      hooks.dirty = false;
      root = AdminPage({ locale: "en" });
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

describe("next batch preflight integration (AC-111)", () => {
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
        fixture.guided().onRetryBatchPreflight!();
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
        fixture.guided().onRetryBatchPreflight!();
        await fixture.draw();
        expect(fixture.guided().batchPreflight?.status).toBe(
          mode === "blocked" ? "blocked" : "failed",
        );
        expect(fixture.guided().batchCanCreate).toBe(false);
        expect(fixture.creates).toHaveLength(1);
        fixture.mode("ready");
        fixture.guided().onRetryBatchPreflight!();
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
      fixture.guided().onRetryBatchPreflight!();
      await fixture.draw();
      expect(fixture.guided().batchCanCreate).toBe(true);
      await vi.advanceTimersByTimeAsync(60_000);
      await fixture.draw();
      expect(fixture.guided().batchPreflight).toEqual({
        status: "failed",
        error: { scope: "preflight", code: "ANALYSIS_PLAN_STALE" },
      });
      expect(fixture.guided().batchCanCreate).toBe(false);
      fixture.guided().onRetryBatchPreflight!();
      await fixture.draw();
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
      fixture.guided().onRetryBatchPreflight!();
      await fixture.draw();
      expect(fixture.guided().batchAnalysisActive).toBe(true);
      expect(fixture.guided().batchCanCreate).toBe(false);
      fixture.guided().onRetryBatchPreflight!();
      await fixture.draw();
      expect(fixture.planCount()).toBe(1);
      expect(fixture.creates).toHaveLength(1);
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
    function setupNodes() {
      const setup = guided().props.modelSetupView as ReactElement<
        Record<string, unknown>
      >;
      return [setup.props.chatView, setup.props.selectionView] as Node[];
    }
    await draw();
    const chatPanel = setupNodes().find(
      (node) => node.type === ChatProfilePanel,
    )!;
    (chatPanel.props.onProbe as (id: string) => void)("chat");
    await draw();
    const panel = setupNodes().find(
      (node) => node.type === AnalysisSelectionPanel,
    )!;
    const options = panel.props.connections as ModelConnectionView[];
    expect(options[0].revision).toBe(2);
    const tested = (panel.props.chatProfiles as ChatProfileView[])[0];
    expect(tested.connection_revision).toBe(options[0].revision);
    expect(tested.status).toBe("ready");
    (
      panel.props.onSelect as (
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
    expect(all.repositories[1].proposal?.role.en).toBe("Maintainer");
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
