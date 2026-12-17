import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import p4W2Css from "../../p4-w2.css?raw";
import p4W4Css from "../../p4-w4.css?raw";
import stylesCss from "../../styles.css?raw";

import {
  BatchAnalysisPanel,
  type BatchAnalysisPanelProps,
  type BatchJobSnapshot,
  type BatchJobStatus,
  type BatchProgressState,
} from "./BatchAnalysisPanel";
import { GuidedOnboardingView } from "./GuidedOnboardingView";
import {
  guidedOnboardingReducer,
  initialGuidedOnboardingState,
  type GuidedOnboardingState,
  type GuidedOnboardingViewProps,
  type GuidedRepository,
  type LocalizedText,
} from "./guidedOnboarding";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as Array<{
    fn: () => void | (() => void);
    deps: unknown[] | undefined;
    index: number;
  }>,
  prevDeps: [] as Array<unknown[] | undefined>,
}));

vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return {
    ...react,
    useState: (initial: unknown) => {
      const index = hooks.cursor++;
      if (!(index in hooks.values)) {
        hooks.values[index] =
          typeof initial === "function" ? initial() : initial;
      }
      return [
        hooks.values[index],
        (next: unknown) => {
          hooks.values[index] =
            typeof next === "function" ? next(hooks.values[index]) : next;
        },
      ];
    },
    useRef: (initial: unknown) => {
      const index = hooks.cursor++;
      if (!(index in hooks.values)) hooks.values[index] = { current: initial };
      return hooks.values[index];
    },
    useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
      const index = hooks.cursor++;
      const prev = hooks.prevDeps[index];
      const changed =
        !prev ||
        !deps ||
        deps.length !== prev.length ||
        deps.some((dep, i) => !Object.is(dep, prev[i]));
      if (changed) {
        hooks.prevDeps[index] = deps;
        hooks.effects.push({ fn, deps, index });
      }
    },
  };
});

afterEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  hooks.effects = [];
  hooks.prevDeps = [];
});

type El = ReactElement<Record<string, unknown>>;
function walk(node: ReactNode): El[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...walk(child.props.children as ReactNode)]
      : [],
  );
}

const noop = () => {};

function makeRepo(
  slug: string,
  overrides: Partial<GuidedRepository> = {},
): GuidedRepository {
  const name = slug.split("/")[1] ?? slug;
  return {
    metadata: {
      slug,
      name,
      description: null,
      primary_language: "TypeScript",
      default_branch: "main",
      is_fork: false,
      is_archived: false,
      updated_at: null,
      html_url: `https://github.com/${slug}`,
    },
    ref: null,
    include: [],
    exclude: [],
    selected: true,
    confirmedSelectionFingerprint: "[null,[],[]]",
    analysisStatus: "complete",
    analysis: {
      repository: {
        slug,
        commit_sha: "a".repeat(40),
        default_branch: "main",
        html_url: `https://github.com/${slug}`,
      },
      facts: [],
      inferences: [],
      skipped_summary: { count: 0, reasons: [] },
    },
    ownerStatement: "I built the parser and tests.",
    proposal: {
      role: { "zh-TW": "作者", en: "Author" } as LocalizedText,
      summary: { "zh-TW": "解析工具", en: "Parser tool" } as LocalizedText,
      claims: [],
    },
    proposalSource: "model",
    previousContribution: null,
    confirmedContribution: null,
    ...overrides,
  };
}

function makeBatchProps(
  overrides: Partial<BatchAnalysisPanelProps> = {},
): BatchAnalysisPanelProps {
  const job: BatchJobSnapshot = {
    id: "batch-stage-c",
    status: "running",
    items: [
      {
        id: "i1",
        slug: "owner/alpha",
        stage: "complete",
        state: "complete",
        retryable: false,
        reanalyzable: false,
        error: null,
      },
      {
        id: "i2",
        slug: "owner/beta",
        stage: "generating",
        state: "active",
        retryable: false,
        reanalyzable: false,
        error: null,
      },
      {
        id: "i3",
        slug: "owner/gamma",
        stage: "queued",
        state: "waiting_rate_limit",
        retryable: false,
        reanalyzable: false,
        error: null,
      },
    ],
  };
  const progress: BatchProgressState = {
    totalItems: 3,
    processedItems: 1,
    successfulItems: 1,
    activeItems: 1,
    failedItems: 0,
    attentionItems: 0,
    cancelledItems: 0,
    elapsedSeconds: 132,
    reportedAt: 0,
    estimatedRemaining: null,
    effectiveConcurrency: 1,
    serverConcurrency: 2,
    announcement: { processedItems: 1, totalItems: 3 },
  };
  return {
    locale: "zh-TW",
    preflight: { status: "idle" },
    job,
    recovery: false,
    progress,
    stream: {
      connection: "connected",
      reconnectAttempts: 0,
      lastEventId: null,
    },
    actions: { pending: null, error: null },
    onPause: noop,
    onResume: noop,
    onCancel: noop,
    onRetry: noop,
    onReanalyze: noop,
    onDismissRecovery: noop,
    onReconcile: noop,
    onRetryPreflight: noop,
    ...overrides,
  };
}

function makeViewProps(
  overrides: Partial<GuidedOnboardingViewProps> = {},
): GuidedOnboardingViewProps {
  return {
    locale: "zh-TW",
    draft: "",
    validation: null,
    onOpenPublication: noop,
    state: initialGuidedOnboardingState(false, "zh-TW"),
    busy: false,
    errorCode: "",
    analysisSelection: null,
    analysisSelectionPending: false,
    onAction: noop,
    onDiscover: noop,
    onResolve: noop,
    onAnalyze: noop,
    onCreateBatch: noop,
    onRefreshAnalysisSelection: noop,
    onSuggestContribution: noop,
    onCreateDraft: noop,
    onCopyDraft: noop,
    onDownloadDraft: noop,
    ...overrides,
  };
}

function splitOutsideDetails(html: string): {
  outside: string;
  inside: string;
} {
  const start = html.indexOf('<details class="p4-w1-diagnostics">');
  if (start < 0) return { outside: html, inside: "" };
  const end = html.indexOf("</details>", start);
  return {
    outside: html.slice(0, start) + html.slice(end + "</details>".length),
    inside: html.slice(start, end + "</details>".length),
  };
}

describe("Stage C: calm analysis progress and single project list", () => {
  it("lists each project once while running, omits zero counts, and avoids batch jargon outside Details", () => {
    const batchProps = makeBatchProps({
      cleanup: <button type="button">清理舊的分析紀錄</button>,
    });
    const markup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...makeViewProps({
          locale: "zh-TW",
          state: {
            ...initialGuidedOnboardingState(false, "zh-TW"),
            step: "analysis",
            selectionConfirmed: true,
            repositories: [
              makeRepo("owner/alpha"),
              makeRepo("owner/beta", {
                analysisStatus: "running",
                analysis: null,
              }),
              makeRepo("owner/gamma", {
                analysisStatus: "running",
                analysis: null,
              }),
            ],
          },
          batchAnalysisActive: true,
          batchStatus: "running",
          batchAnalysisView: <BatchAnalysisPanel {...batchProps} />,
        })}
      />,
    );

    const { outside, inside } = splitOutsideDetails(markup);
    expect(outside).toContain("正在分析 3 個專案");
    expect(outside).toContain("完成 1／3 · 已經過 2 分 12 秒 · 等待 GitHub 1");
    expect(outside).not.toContain("失敗 0");
    expect(outside).not.toContain("待確認 0");
    expect(outside).toContain(
      "每個專案可能要幾分鐘。可以離開這一頁，分析會繼續。",
    );
    // Each project appears exactly once outside Details (no second list).
    for (const slug of ["owner/alpha", "owner/beta", "owner/gamma"]) {
      expect(outside.split(slug)).toHaveLength(2);
    }
    expect(outside).not.toContain("data-analysis-result=");
    expect(outside).not.toContain("批次");
    expect(outside).not.toContain("清理舊的分析紀錄");
    expect(inside).toContain("清理舊的分析紀錄");
    expect(inside).toContain("<summary>詳細資訊</summary>");
  });

  it("shows only usable buttons per status with no disabled-reason paragraphs", () => {
    const expectedByStatus: Array<[BatchJobStatus, string[], string[]]> = [
      ["queued", ["取消分析"], ["暫停", "繼續", "重試所有可重試的專案"]],
      ["running", ["暫停", "取消分析"], ["繼續", "重試所有可重試的專案"]],
      ["paused", ["繼續", "取消分析"], ["暫停", "重試所有可重試的專案"]],
      ["cancelling", [], ["暫停", "繼續", "取消分析", "重試所有可重試的專案"]],
      ["completed", [], ["暫停", "繼續", "取消分析", "重試所有可重試的專案"]],
      [
        "completed_with_errors",
        ["重試所有可重試的專案"],
        ["暫停", "繼續", "取消分析"],
      ],
    ];
    for (const [status, present, absent] of expectedByStatus) {
      const base = makeBatchProps();
      const job: BatchJobSnapshot = {
        ...base.job!,
        status,
        items:
          status === "completed_with_errors"
            ? [
                {
                  ...base.job!.items[0],
                  state: "failed",
                  stage: "failed",
                  retryable: true,
                },
              ]
            : base.job!.items,
      };
      const html = renderToStaticMarkup(
        <BatchAnalysisPanel {...makeBatchProps({ job })} />,
      );
      const { outside } = splitOutsideDetails(html);
      for (const label of present) {
        expect(outside).toMatch(
          new RegExp(`<button(?![^>]*disabled)[^>]*>${label}</button>`),
        );
      }
      for (const label of absent) {
        expect(outside).not.toContain(`>${label}</button>`);
      }
      expect(outside).not.toContain("guided-onboarding__disabled-reason");
    }
  });

  it("keeps disconnected stream, unknown result + check button, rate-limit waits, and recovery visible outside Details", () => {
    const html = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...makeBatchProps({
          locale: "en",
          stream: {
            connection: "disconnected",
            reconnectAttempts: 1,
            lastEventId: null,
          },
          preflight: {
            status: "ready",
            plan: {
              selectionCount: 1,
              cachedResultCount: 0,
              rateBudget: "limited",
              providerReady: true,
              effectiveConcurrency: 1,
              serverConcurrency: 2,
              maximumGenerationAttempts: 1,
              estimatedDuration: null,
              waiting: { slugs: ["owner/gamma"], retryAfterSeconds: 90 },
            },
          },
          actions: {
            pending: null,
            error: {
              scope: "batch_action",
              code: "ANALYSIS_RESULT_UNKNOWN",
              batchId: "batch-stage-c",
            },
          },
          recovery: true,
        })}
      />,
    );
    const { outside } = splitOutsideDetails(html);
    expect(outside).toContain("Live progress disconnected.");
    expect(outside).toContain("may have accepted the operation");
    expect(outside).toContain(">Check status</button>");
    expect(outside).toContain("Try again in about 1m 30s.");
    expect(outside).toContain("Recent recoverable analysis");
    expect(outside).toContain(">Dismiss this analysis</button>");
  });

  it("keeps the Details disclosure uncontrolled so progress updates never close an opened panel", () => {
    const firstTree = BatchAnalysisPanel(makeBatchProps());
    const nextTree = BatchAnalysisPanel(
      makeBatchProps({
        progress: {
          ...makeBatchProps().progress!,
          processedItems: 2,
          elapsedSeconds: 145,
        },
      }),
    );
    const firstDetails = walk(firstTree).find(
      (node) =>
        node.type === "details" && node.props.className === "p4-w1-diagnostics",
    );
    const nextDetails = walk(nextTree).find(
      (node) =>
        node.type === "details" && node.props.className === "p4-w1-diagnostics",
    );
    expect(firstDetails).toBeDefined();
    expect(nextDetails).toBeDefined();
    expect(firstDetails!.props.open).toBeUndefined();
    expect(nextDetails!.props.open).toBeUndefined();
  });

  it("hides model status inside Details when models are ready and shows it outside when not ready", () => {
    const readySelection = {
      eligible: true,
      reason: "READY",
      selection: {
        chat_profile_id: "c1",
        embedding_profile_id: "e1",
        generation: 1,
      },
      chat: {
        profile_id: "c1",
        model_id: "qwen3",
        tested: true,
        status: "ready",
      },
      embedding: {
        profile_id: "e1",
        model_id: "bge-m3",
        tested: true,
        status: "ready",
      },
    } as GuidedOnboardingViewProps["analysisSelection"];

    const readyMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...makeViewProps({
          locale: "en",
          state: {
            ...initialGuidedOnboardingState(false, "en"),
            step: "analysis",
            selectionConfirmed: true,
            repositories: [
              makeRepo("owner/alpha", {
                analysisStatus: "idle",
                analysis: null,
              }),
            ],
          },
          analysisSelection: readySelection,
        })}
      />,
    );
    const readySplit = splitOutsideDetails(readyMarkup);
    expect(readySplit.outside).not.toContain('id="guided-provider-heading"');
    expect(readySplit.inside).toContain('id="guided-provider-heading"');

    const unreadyMarkup = renderToStaticMarkup(
      <GuidedOnboardingView
        {...makeViewProps({
          locale: "en",
          state: {
            ...initialGuidedOnboardingState(false, "en"),
            step: "analysis",
            selectionConfirmed: true,
            repositories: [
              makeRepo("owner/alpha", {
                analysisStatus: "idle",
                analysis: null,
              }),
            ],
          },
          analysisSelection: null,
        })}
      />,
    );
    const unreadySplit = splitOutsideDetails(unreadyMarkup);
    expect(unreadySplit.outside).toContain('id="guided-provider-heading"');
  });
});

describe("Stage C: contribution confirmation advance, prompt placeholder, and defects", () => {
  function mountContributions(initialState: GuidedOnboardingState) {
    let currentState = initialState;
    let shouldFailConfirm = false;
    const summaries = new Map<
      string,
      {
        focus: ReturnType<typeof vi.fn>;
        scrollIntoView: ReturnType<typeof vi.fn>;
      }
    >();
    const detailsMap = new Map<
      string,
      { open: boolean; querySelector: () => unknown }
    >();
    const continueFocus = vi.fn();
    const continueScroll = vi.fn();
    const continueEl = { focus: continueFocus, scrollIntoView: continueScroll };

    const getDetails = (slug: string, initialOpen: boolean) => {
      let entry = detailsMap.get(slug);
      if (!entry) {
        const summary = { focus: vi.fn(), scrollIntoView: vi.fn() };
        summaries.set(slug, summary);
        entry = { open: initialOpen, querySelector: () => summary };
        detailsMap.set(slug, entry);
      }
      return entry;
    };

    const renderStep = () => {
      hooks.cursor = 0;
      hooks.effects = [];
      const view = GuidedOnboardingView(
        makeViewProps({
          locale: "zh-TW",
          state: currentState,
          onAction: (action) => {
            if (action.type === "CONFIRM_CONTRIBUTION" && shouldFailConfirm) {
              return;
            }
            currentState = guidedOnboardingReducer(currentState, action);
          },
        }),
      );
      const stepEl = walk(view).find(
        (node) =>
          typeof node.type === "function" &&
          node.type.name === "ContributionsStep",
      )!;
      const stepTree = (
        stepEl.type as (p: Record<string, unknown>) => ReactNode
      )(stepEl.props);

      // Attach mock DOM refs for each project <details> and the continue button.
      for (const node of walk(stepTree)) {
        if (
          node.type === "details" &&
          node.props.className === "p5-contributions__project px-panel"
        ) {
          const slug = String(
            walk(node).find((child) => child.type === "strong")?.props.children,
          );
          const refFn = node.props.ref as ((el: unknown) => void) | undefined;
          const el = getDetails(slug, Boolean(node.props.open));
          el.open = Boolean(node.props.open);
          refFn?.(el);
        }
        if (node.type === "button" && node.props.children === "填寫基本資料") {
          const refObj = node.props.ref as { current: unknown } | undefined;
          if (refObj) refObj.current = continueEl;
        }
      }
      for (const effect of hooks.effects) effect.fn();
      return stepTree;
    };

    const findConfirmButton = (tree: ReactNode, slug: string) => {
      const editor = walk(tree).find(
        (node) =>
          typeof node.type === "function" &&
          node.type.name === "ContributionEditor" &&
          (node.props.repository as GuidedRepository).metadata.slug === slug,
      )!;
      const editorTree = (
        editor.type as (p: Record<string, unknown>) => ReactNode
      )(editor.props);
      return walk(editorTree).find(
        (node) =>
          node.type === "button" && node.props.children === "確認這份貢獻",
      )!;
    };

    return {
      renderStep,
      findConfirmButton,
      detailsMap,
      summaries,
      continueFocus,
      continueScroll,
      setFailConfirm: (v: boolean) => {
        shouldFailConfirm = v;
      },
      setState: (next: GuidedOnboardingState) => {
        currentState = next;
      },
    };
  }

  it("opens and focuses the next unconfirmed project, wraps to top, moves to continue after last, and does nothing on failure or non-click updates", () => {
    const base = initialGuidedOnboardingState(false, "zh-TW");
    const state: GuidedOnboardingState = {
      ...base,
      step: "contributions",
      selectionConfirmed: true,
      repositories: [
        makeRepo("owner/one"),
        makeRepo("owner/two"),
        makeRepo("owner/three"),
      ],
    };
    const harness = mountContributions(state);
    let tree = harness.renderStep();
    expect(harness.detailsMap.get("owner/one")?.open).toBe(true);
    expect(harness.detailsMap.get("owner/two")?.open).toBe(false);

    // Failure on confirm moves nothing.
    harness.setFailConfirm(true);
    (
      harness.findConfirmButton(tree, "owner/one").props.onClick as () => void
    )();
    tree = harness.renderStep();
    expect(harness.detailsMap.get("owner/one")?.open).toBe(true);
    expect(harness.detailsMap.get("owner/two")?.open).toBe(false);
    expect(harness.summaries.get("owner/two")?.focus).not.toHaveBeenCalled();

    // Manually open owner/three via onToggle before confirming owner/one.
    const thirdDetailsNode = walk(tree).find(
      (node) =>
        node.type === "details" &&
        node.props.className === "p5-contributions__project px-panel" &&
        walk(node).some(
          (child) =>
            child.type === "strong" && child.props.children === "owner/three",
        ),
    )!;
    (
      thirdDetailsNode.props.onToggle as (e: {
        currentTarget: { open: boolean };
      }) => void
    )({
      currentTarget: { open: true },
    });
    tree = harness.renderStep();
    expect(harness.detailsMap.get("owner/three")?.open).toBe(true);

    // A non-click proposal update must not move focus or close/open projects.
    harness.setState(
      guidedOnboardingReducer(state, {
        type: "SET_CONTRIBUTION_PROPOSAL",
        slug: "owner/two",
        originalStatement: "I built the parser and tests.",
        source: "model",
        proposal: state.repositories[1].proposal!,
      }),
    );
    tree = harness.renderStep();
    expect(harness.detailsMap.get("owner/one")?.open).toBe(true);
    expect(harness.detailsMap.get("owner/two")?.open).toBe(false);
    expect(harness.detailsMap.get("owner/three")?.open).toBe(true);
    expect(harness.summaries.get("owner/two")?.focus).not.toHaveBeenCalled();

    // Successful confirm on owner/one closes owner/one, opens & focuses owner/two,
    // and keeps manually opened owner/three open.
    harness.setFailConfirm(false);
    (
      harness.findConfirmButton(tree, "owner/one").props.onClick as () => void
    )();
    tree = harness.renderStep();
    expect(harness.detailsMap.get("owner/one")?.open).toBe(false);
    expect(harness.detailsMap.get("owner/two")?.open).toBe(true);
    expect(harness.detailsMap.get("owner/three")?.open).toBe(true);
    expect(harness.summaries.get("owner/two")?.focus).toHaveBeenCalledTimes(1);
    expect(
      harness.summaries.get("owner/two")?.scrollIntoView,
    ).toHaveBeenCalledTimes(1);

    // Confirming owner/three while owner/two is still unconfirmed wraps to owner/two.
    (
      harness.findConfirmButton(tree, "owner/three").props.onClick as () => void
    )();
    tree = harness.renderStep();
    expect(harness.detailsMap.get("owner/three")?.open).toBe(false);
    expect(harness.detailsMap.get("owner/two")?.open).toBe(true);
    expect(harness.summaries.get("owner/two")?.focus).toHaveBeenCalledTimes(2);

    // Confirming the last project (owner/two) closes it and focuses the continue button.
    (
      harness.findConfirmButton(tree, "owner/two").props.onClick as () => void
    )();
    tree = harness.renderStep();
    expect(harness.detailsMap.get("owner/two")?.open).toBe(false);
    expect(harness.continueFocus).toHaveBeenCalledTimes(1);
    expect(harness.continueScroll).toHaveBeenCalledTimes(1);
  });

  it("shows the question prompt as help and placeholder without prefilling text", () => {
    const state: GuidedOnboardingState = {
      ...initialGuidedOnboardingState(false, "zh-TW"),
      step: "contributions",
      selectionConfirmed: true,
      repositories: [
        makeRepo("owner/one", { ownerStatement: "" }),
        makeRepo("owner/two", { ownerStatement: "" }),
      ],
    };
    const zh = renderToStaticMarkup(
      <GuidedOnboardingView {...makeViewProps({ locale: "zh-TW", state })} />,
    );
    expect(zh).toContain(
      '<p class="px-meta" id="guided-default-statement-prompt">你做了哪一部分？有和別人分工嗎？</p>',
    );
    expect(zh).toContain('placeholder="你做了哪一部分？有和別人分工嗎？"');
    // Textareas must stay empty (not prefilled).
    expect(zh).toMatch(/id="guided-default-statement"[^>]*><\/textarea>/);
    expect(zh).toMatch(
      /id="guided-owner-statement-owner-one"[^>]*><\/textarea>/,
    );

    const en = renderToStaticMarkup(
      <GuidedOnboardingView {...makeViewProps({ locale: "en", state })} />,
    );
    expect(en).toContain(
      '<p class="px-meta" id="guided-default-statement-prompt">Which part did you do? Did you share the work with others?</p>',
    );
    expect(en).toContain(
      'placeholder="Which part did you do? Did you share the work with others?"',
    );
  });

  it("shows archived reason on the row linked by aria-describedby in both languages", () => {
    const archivedRepo = makeRepo("owner/old", {
      selected: false,
      metadata: {
        ...makeRepo("owner/old").metadata,
        is_archived: true,
      },
    });
    for (const [locale, expected] of [
      ["zh-TW", "已封存，不能選"],
      ["en", "Archived, can&#x27;t be selected"],
    ] as const) {
      const html = renderToStaticMarkup(
        <GuidedOnboardingView
          {...makeViewProps({
            locale,
            state: {
              ...initialGuidedOnboardingState(false, locale),
              step: "repositories",
              selectionConfirmed: false,
              repositories: [archivedRepo],
            },
          })}
        />,
      );
      expect(html).toContain('aria-describedby="guided-archived-owner-old"');
      expect(html).toContain(
        `<p class="px-meta" id="guided-archived-owner-old">${expected}</p>`,
      );
    }
  });

  it("gates primary button overrides in CSS so disabled primary buttons look disabled", () => {
    for (const css of [p4W2Css, p4W4Css, stylesCss]) {
      expect(css).not.toMatch(/\.p4-w2\s+\.px-button\.px-button--primary\s*,/);
      expect(css).not.toMatch(
        /\.admin-maintenance\s+\.px-button\.px-button--primary\s*\{/,
      );
      expect(css).not.toMatch(
        /\.character-converter\s+\.px-button--primary\.px-button--primary\s*\{/,
      );
    }
  });
});
