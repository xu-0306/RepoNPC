import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LANGUAGES } from "../../i18n/languages";
import { chromeText } from "../../i18n/adminChrome";

import {
  BatchAnalysisPanel,
  repositoryErrorMessage,
  type BatchAnalysisPanelProps,
  type BatchJobSnapshot,
  type BatchPreflightState,
} from "./BatchAnalysisPanel";

it.each(["zh-TW", "en"] as const)(
  "uses closed failure details in %s for older stored card codes",
  (locale) => {
    const scope = "repository";
    for (const reason of [
      "PROVIDER_PERSONAL_INFERENCE_REJECTED",
      "PROVIDER_CONTEXT_OVERFLOW",
      "PROVIDER_EVIDENCE_ID_INVALID",
    ]) {
      const separate = repositoryErrorMessage(
        { scope, code: "PROVIDER_ERROR", reason },
        locale,
      );
      expect(repositoryErrorMessage({ scope, code: reason }, locale)).toBe(
        separate,
      );
      expect(separate).not.toBe(
        repositoryErrorMessage({ scope, code: "UNKNOWN" }, locale),
      );
    }
  },
);

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}

const preflight: BatchPreflightState = {
  status: "ready",
  plan: {
    selectionCount: 3,
    cachedResultCount: 1,
    rateBudget: "available",
    providerReady: true,
    effectiveConcurrency: 2,
    serverConcurrency: 4,
    maximumGenerationAttempts: 1,
    estimatedDuration: {
      minimumSeconds: 90,
      maximumSeconds: 180,
      confidence: "medium",
    },
  },
};

const job: BatchJobSnapshot = {
  id: "batch-42",
  status: "running",
  items: [
    {
      id: "item-demo",
      slug: "octocat/demo",
      stage: "embedding",
      state: "active",
      retryable: false,
      reanalyzable: false,
      error: null,
    },
    {
      id: "item-docs",
      slug: "octocat/docs",
      stage: "generating",
      state: "needs_retry_confirmation",
      retryable: true,
      reanalyzable: false,
      error: {
        scope: "repository",
        code: "PROVIDER_TIMEOUT",
        retryAfterSeconds: 30,
        requestId: "request-id-is-not-rendered",
      },
    },
  ],
};

function props(
  overrides: Partial<BatchAnalysisPanelProps> = {},
): BatchAnalysisPanelProps {
  return {
    locale: "en",
    preflight,
    job,
    recovery: false,
    progress: {
      totalItems: 3,
      processedItems: 1,
      successfulItems: 1,
      activeItems: 1,
      failedItems: 1,
      attentionItems: 1,
      cancelledItems: 0,
      elapsedSeconds: 75,
      reportedAt: 0,
      estimatedRemaining: {
        minimumSeconds: 60,
        maximumSeconds: 120,
        confidence: "high",
      },
      effectiveConcurrency: 2,
      serverConcurrency: 4,
      announcement: { processedItems: 1, totalItems: 3 },
    },
    stream: {
      connection: "connected",
      reconnectAttempts: 0,
      lastEventId: "event-id-is-not-rendered",
    },
    actions: { pending: null, error: null },
    onPause: vi.fn(),
    onResume: vi.fn(),
    onCancel: vi.fn(),
    onRetry: vi.fn(),
    onReanalyze: vi.fn(),
    onDismissRecovery: vi.fn(),
    onReconcile: vi.fn(),
    onRetryPreflight: vi.fn(),
    ...overrides,
  };
}

describe("BatchAnalysisPanel", () => {
  it.each(["zh-TW", "en"] as const)(
    "names the batch retry action by its real scope in %s only when usable",
    (locale) => {
      const runningHtml = renderToStaticMarkup(
        <BatchAnalysisPanel {...props({ locale })} />,
      );
      expect(runningHtml).not.toContain(
        locale === "zh-TW"
          ? "重試所有可重試的專案"
          : "Retry all available projects",
      );
      const terminalJob = { ...job, status: "completed_with_errors" as const };
      const html = renderToStaticMarkup(
        <BatchAnalysisPanel {...props({ locale, job: terminalJob })} />,
      );
      expectAdminChrome((chromeLocale) =>
        renderToStaticMarkup(
          <BatchAnalysisPanel
            {...props({ locale, job: terminalJob })}
            locale={chromeLocale}
          />,
        ),
      );
      expect(html).toContain(
        locale === "zh-TW"
          ? "重試所有可重試的專案"
          : "Retry all available projects",
      );
      expect(html).not.toContain(
        locale === "zh-TW"
          ? "重試需要確認的項目"
          : "Retry items that need confirmation",
      );
    },
  );
  describe.each([
    ["zh-TW", "這個 GitHub 專案是空的，沒有內容可以分析。請改選其他專案。"],
    [
      "en",
      "This GitHub project is empty, so there is nothing to analyze. Choose another project.",
    ],
  ] as const)("empty repository in %s", (locale, message) => {
    it.each(["blocker", "preflight failure", "result"] as const)(
      "renders the %s without a raw code or temporary-failure advice",
      (surface) => {
        const error = { scope: "preflight" as const, code: "EMPTY_REPOSITORY" };
        const markup = renderToStaticMarkup(
          <BatchAnalysisPanel
            {...props({
              locale,
              preflight:
                surface === "blocker"
                  ? {
                      status: "blocked",
                      blockers: [
                        { kind: "empty_repository", slug: "another/empty" },
                      ],
                    }
                  : surface === "preflight failure"
                    ? { status: "failed", error }
                    : { status: "idle" },
              job:
                surface === "result"
                  ? {
                      id: "empty-fixture",
                      status: "failed",
                      items: [
                        {
                          id: "empty-item",
                          slug: "another/empty",
                          stage: "failed",
                          state: "failed",
                          retryable: false,
                          reanalyzable: false,
                          error: {
                            scope: "repository",
                            code: "EMPTY_REPOSITORY",
                          },
                        },
                      ],
                    }
                  : null,
            })}
          />,
        );
        expect(markup).toContain(message);
        expect(markup).not.toContain("EMPTY_REPOSITORY");
        expect(markup).not.toMatch(
          /稍後|try again later|temporarily unavailable/i,
        );
      },
    );
  });

  it("renders typed preflight, aggregate progress, stream status, and repository stages", () => {
    const markup = renderToStaticMarkup(<BatchAnalysisPanel {...props()} />);

    expect(markup).toContain("Analyzing 3 projects");
    expect(markup).toContain(
      "1/3 done · Elapsed 1m 15s · Estimated remaining 1m 0s–2m 0s · 1 failed · 1 need confirmation",
    );
    expect(markup).toContain('data-preflight-status="ready"');
    expect(markup).toContain(
      "This check applies to the current batch. Starting another batch runs a fresh check.",
    );
    expect(markup).not.toContain("You can start analysis.");
    expect(markup).toContain("GitHub request limit");
    expect(markup).not.toContain("GitHub connection");
    expect(markup).not.toContain("Reconnect required");
    expect(markup).toContain("3");
    expect(markup).toContain("1m 30s–3m 0s");
    expect(markup).toContain('data-batch-status="running"');
    expect(markup).toContain("Live progress is connected.");
    expect(markup).toContain("Analysis progress: 1 of 3 processed.");
    expect(markup).toContain("octocat/demo");
    expect(markup).toContain("Preparing data for search");
    expect(markup).toContain("Confirm before retrying");
    expect(markup).toContain("This project needs attention.");
  });

  it.each(LANGUAGES)(
    "shows plain labels for analysis timing and tries in $tag",
    ({ tag, chrome }) => {
      const markup = renderToStaticMarkup(
        <BatchAnalysisPanel
          {...props({
            locale: tag,
            job: {
              ...job,
              items: [
                {
                  ...job.items[0],
                  executionElapsedSeconds: 5,
                  executionBudgetSeconds: 60,
                  generationAttemptCount: 2,
                },
              ],
            },
          })}
        />,
      );
      const copy = (zh: string, en: string) =>
        chrome === "zh-TW" ? chromeText(tag, zh) : en;
      expect(markup).toContain(copy("專案分析", "Project analysis"));
      expect(markup).toContain(copy("分析前檢查", "Checks before analysis"));
      expect(markup).toContain(
        copy("準備搜尋用的資料", "Preparing data for search"),
      );
      expect(markup).toContain(
        `<dt>${copy("已用分析時間", "Time spent analyzing")}</dt>`,
      );
      expect(markup).toContain(
        `<dt>${copy("分析時間上限", "Analysis time limit")}</dt>`,
      );
      expect(markup).toContain(
        `<dt>${copy("已請模型產生分析的次數", "Times the model tried to write the analysis")}</dt><dd>2</dd>`,
      );
    },
  );

  it("keeps pause and cancel independently available while a pause request is pending", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({ actions: { pending: "pause", error: null } })}
      />,
    );
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Pause<\/button>/);
    expect(markup).toMatch(
      /<button(?![^>]*disabled)[^>]*>Cancel analysis<\/button>/,
    );
    expect(markup).not.toContain("Retry all available projects");
  });

  it.each(["zh-TW", "zh-CN", "en"] as const)(
    "announces a pending cancellation and disables duplicate submission in %s",
    (locale) => {
      const [cancel, pending] = {
        "zh-TW": ["取消分析", "正在取消分析。"],
        "zh-CN": ["取消分析", "正在取消分析。"],
        en: ["Cancel analysis", "Cancelling analysis[.]"],
      }[locale];
      const markup = renderToStaticMarkup(
        <BatchAnalysisPanel
          {...props({ locale, actions: { pending: "cancel", error: null } })}
        />,
      );
      expect(markup).toMatch(
        new RegExp(
          `<button[^>]*aria-busy="true"[^>]*disabled[^>]*>${cancel}</button>`,
        ),
      );
      // Read out only: a visible line would push the buttons below it down.
      expect(markup).toMatch(
        new RegExp(`<p class="visually-hidden" role="status">${pending}</p>`),
      );
    },
  );

  it("cancels only the displayed batch through the existing callback", () => {
    const view = props({
      job: { id: "another-recovered-batch", status: "paused", items: [] },
    });
    const controls = elements(BatchAnalysisPanel(view)).find(
      (node) =>
        typeof node.type === "function" && node.type.name === "BatchControls",
    )!;
    const tree = (controls.type as (input: typeof controls.props) => ReactNode)(
      controls.props,
    );
    const cancel = elements(tree).find(
      (node) =>
        node.type === "button" && node.props.children === "Cancel analysis",
    )!;
    expect(view.onCancel).not.toHaveBeenCalled();
    expect(cancel.props.disabled).toBe(false);
    (cancel.props.onClick as () => void)();
    expect(view.onCancel).toHaveBeenCalledExactlyOnceWith(
      "another-recovered-batch",
    );
    expect(view.onRetry).not.toHaveBeenCalled();
    expect(view.onPause).not.toHaveBeenCalled();
  });

  it("renders durable rate-limit waiting state without treating it as a failure", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          job: {
            ...job,
            items: [
              {
                ...job.items[0],
                stage: "queued",
                state: "waiting_rate_limit",
              },
            ],
          },
        })}
      />,
    );

    expect(markup).toContain("Waiting for GitHub capacity");
    expect(markup).not.toContain("Needs attention");
  });

  it("uses one actionable alert with the safe request id for an operation failure", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          preflight: {
            status: "failed",
            error: {
              scope: "preflight",
              code: "UNSAFE_SERVER_DETAIL",
              requestId: "request-safe-42",
            },
          },
          job: null,
          progress: null,
        })}
      />,
    );

    expect(markup.match(/role="alert"/g)).toHaveLength(1);
    expect(markup).toContain(
      "The checks before analysis didn’t finish. Run them again.",
    );
    expect(markup).toContain(
      '<button class="px-button px-button--secondary" type="button">Run the checks again</button>',
    );
    expect(markup).not.toContain("UNSAFE_SERVER_DETAIL");
    expect(markup).toContain("request-safe-42");
    expect(markup).not.toContain("event-id-is-not-rendered");
  });

  it("offers an exact-batch status check while a mutation result is unknown", () => {
    const view = props({
      job: { ...job, status: "completed_with_errors" },
      actions: {
        pending: null,
        error: {
          scope: "batch_action",
          code: "ANALYSIS_RESULT_UNKNOWN",
          batchId: "batch-42",
        },
      },
    });
    const markup = renderToStaticMarkup(<BatchAnalysisPanel {...view} />);

    expect(markup).toContain("may have accepted the operation");
    expect(markup).toContain("Check status");
    expect(markup).not.toContain("Retry all available projects");
  });

  it("disables the exact-batch status check while reconciliation is pending", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          actions: {
            pending: "reconcile",
            error: {
              scope: "batch_action",
              code: "ANALYSIS_RESULT_UNKNOWN",
              batchId: "batch-42",
            },
          },
        })}
      />,
    );

    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Check status<\/button>/);
  });

  it.each([
    ["ANALYSIS_BATCH_ACTIVE", "Another analysis batch is active"],
    [
      "ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED",
      "reached the limit for tries to write the analysis",
    ],
    ["ANALYSIS_EXECUTION_BUDGET_EXHAUSTED", "reached its analysis time limit"],
    ["ANALYSIS_IDEMPOTENCY_CONFLICT", "already used for different content"],
  ])("renders actionable recovery for %s", (code, expected) => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          actions: {
            pending: null,
            error: {
              scope: "batch_action",
              code,
              requestId: "request-safe-43",
            },
          },
        })}
      />,
    );

    expect(markup).toContain(expected);
    expect(markup).toContain("request-safe-43");
  });

  it("omits an unsafe operation diagnostic id", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          actions: {
            pending: null,
            error: {
              scope: "batch_action",
              code: "ANALYSIS_BATCH_ACTIVE",
              requestId: "<script>private-canary</script>",
            },
          },
        })}
      />,
    );

    expect(markup).not.toContain("private-canary");
    expect(markup).not.toContain("script");
  });

  it("turns GitHub rate-limit errors into a safe retry message", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          preflight: {
            status: "failed",
            error: {
              scope: "preflight",
              code: "GITHUB_RATE_LIMITED",
              retryAfterSeconds: 30,
            },
          },
          job: null,
          progress: null,
        })}
      />,
    );

    expect(markup).toContain(
      "RepoNPC paused work that needs new data to avoid being blocked by GitHub.",
    );
    expect(markup).toContain("Try again in about 30s.");
    expect(markup).toContain("60 reads per hour");
    expect(markup).toContain("Nothing is lost");
    expect(markup).toMatch(/Expected back around \d{2}:\d{2}/);
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Run the checks again/);
    expect(markup).not.toContain("GITHUB_RATE_LIMITED");
  });

  it.each(["zh-TW", "en"] as const)(
    "shows output-check failure and direct re-analysis recovery in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <BatchAnalysisPanel
          {...props({
            locale,
            job: {
              id: "batch-failed",
              status: "failed",
              items: [
                {
                  id: "item-failed",
                  slug: "octocat/demo",
                  stage: "validating",
                  state: "failed",
                  retryable: true,
                  reanalyzable: false,
                  error: {
                    scope: "repository",
                    code: "PROVIDER_ERROR",
                    reason: "PROVIDER_OUTPUT_SCHEMA_INVALID",
                    requestId: "request-id-is-not-rendered",
                  },
                },
              ],
            },
          })}
        />,
      );

      expect(markup).toContain(locale === "en" ? "Error code" : "錯誤代碼");
      expect(markup).toContain("PROVIDER_ERROR");
      expect(markup).toContain(locale === "en" ? "Failure reason" : "失敗原因");
      expect(markup).toContain("PROVIDER_OUTPUT_SCHEMA_INVALID");
      expect(markup).toContain(
        locale === "en"
          ? "The model replied in the wrong format or language, so the result wasn’t used. You can run the analysis again."
          : "模型回覆的格式或語言不符，這份結果未被採用。你可以重新分析。",
      );
      expect(markup).not.toContain("Verify structured-output support");
      expect(markup).not.toContain("請確認模型支援結構化輸出");
      expect(markup).not.toContain("request-id-is-not-rendered");
    },
  );

  it.each([
    ["zh-TW", "模型用完可回覆的文字長度", "繼續手動編輯"],
    ["en", "The model reached its reply length limit", "editing manually"],
  ] as const)(
    "explains output-limit failure in %s without calling retry",
    (locale: "zh-TW" | "en", explanation: string, recovery: string) => {
      const view = props({
        locale,
        job: {
          id: "batch-output-limit",
          status: "failed",
          items: [
            {
              id: "item-output-limit",
              slug: "octocat/demo",
              stage: "validating",
              state: "failed",
              retryable: true,
              reanalyzable: false,
              error: {
                scope: "repository",
                code: "PROVIDER_ERROR",
                reason: "PROVIDER_OUTPUT_LIMIT_REACHED",
                requestId: "private-request-canary",
              },
            },
          ],
        },
      });
      const markup = renderToStaticMarkup(<BatchAnalysisPanel {...view} />);

      expect(markup).toContain("PROVIDER_OUTPUT_LIMIT_REACHED");
      expect(markup).toContain(explanation);
      expect(markup).toContain(recovery);
      expect(markup).not.toContain("PROVIDER_OUTPUT_SCHEMA_INVALID");
      expect(markup).not.toContain("private-request-canary");
      expect(view.onRetry).not.toHaveBeenCalled();
    },
  );

  it("does not render an unrecognized repository error or reason", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          job: {
            id: "batch-unsafe-error",
            status: "failed",
            items: [
              {
                id: "item-unsafe",
                slug: "octocat/demo",
                stage: "validating",
                state: "failed",
                retryable: false,
                reanalyzable: false,
                error: {
                  scope: "repository",
                  code: "UNSAFE_SERVER_DETAIL",
                  reason: "PRIVATE_PROVIDER_BODY",
                },
              },
            ],
          },
        })}
      />,
    );

    expect(markup).toContain("ANALYSIS_FAILED");
    expect(markup).not.toContain("UNSAFE_SERVER_DETAIL");
    expect(markup).not.toContain("PRIVATE_PROVIDER_BODY");
  });

  it("keeps Traditional Chinese controls and status text materially equivalent", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel {...props({ locale: "zh-TW" })} />,
    );

    expect(markup).toContain("正在分析 3 個專案");
    expect(markup).toContain(
      "完成 1／3 · 已經過 1 分 15 秒 · 預估剩餘 1 分 0 秒–2 分 0 秒 · 失敗 1 · 待確認 1",
    );
    expect(markup).toContain(
      "這份檢查供目前批次使用。開始下一批時會自動重新檢查。",
    );
    expect(markup).toContain("即時進度已連接。");
    expect(markup).toContain(">暫停</button>");
    expect(markup).toContain(">取消分析</button>");
    expect(markup).not.toContain("重試所有可重試的專案");
    const terminalMarkup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          locale: "zh-TW",
          job: { ...job, status: "completed_with_errors" },
        })}
      />,
    );
    expect(terminalMarkup).toContain("重試所有可重試的專案");
  });

  it.each(["zh-TW", "en"] as const)(
    "renders repo blocker slugs and permits retry without rate limiting in %s",
    (locale) => {
      const consoleError = vi.spyOn(console, "error");
      try {
        const input = props({
          locale,
          preflight: {
            status: "blocked",
            blockers: [
              { kind: "archived", slug: "alice/project-one" },
              { kind: "archived", slug: "bob/project-two" },
              { kind: "not_found", slug: "carol/project-three" },
              { kind: "selection_changed", slug: "dave/project-four" },
            ],
          },
          job: null,
          progress: null,
        });
        const markup = renderToStaticMarkup(<BatchAnalysisPanel {...input} />);
        const blocked = markup
          .split('data-preflight-status="blocked"')[1]
          .split("</section>")[0];
        expect(blocked.match(/<li>/g)).toHaveLength(4);
        const summary = elements(BatchAnalysisPanel(input)).find(
          (node) => node.props.preflight === input.preflight,
        )!;
        const summaryTree = (
          summary.type as (value: typeof summary.props) => ReactNode
        )(summary.props);
        const list = elements(summaryTree).find((node) => node.type === "ul")!;
        const items = Children.toArray(list.props.children as ReactNode).filter(
          isValidElement,
        );
        expect(items).toHaveLength(4);
        expect(new Set(items.map((item) => item.key)).size).toBe(items.length);
        for (const slug of ["alice/project-one", "bob/project-two"]) {
          expect(blocked).toContain(
            locale === "zh-TW"
              ? `${slug} 已封存，無法分析`
              : `${slug} is archived and can&#x27;t be analyzed`,
          );
        }
        expect(blocked).toContain(
          locale === "zh-TW"
            ? "carol/project-three 不存在或無法存取"
            : "carol/project-three was not found or is inaccessible",
        );
        expect(blocked).toContain("dave/project-four");
        expect(blocked).toContain(
          locale === "zh-TW"
            ? '<button class="px-button px-button--secondary" type="button">重新檢查</button>'
            : '<button class="px-button px-button--secondary" type="button">Run the checks again</button>',
        );
        expect(blocked).not.toContain(
          locale === "zh-TW" ? "請在約" : "Try again in about",
        );
        expect(consoleError).not.toHaveBeenCalled();
      } finally {
        consoleError.mockRestore();
      }
    },
  );

  it("shows anonymous rate-limit blockers before a batch exists", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          preflight: {
            status: "blocked",
            blockers: [{ kind: "rate_limited", slug: "github" }],
            retryAfterSeconds: 90,
          },
          job: null,
          progress: null,
        })}
      />,
    );

    expect(markup).toContain(
      "RepoNPC paused work that needs new data to avoid being blocked by GitHub.",
    );
    expect(markup).toContain("Try again in about 1m 30s.");
    expect(markup).toContain("60 reads per hour");
    expect(markup).toContain("Nothing is lost");
    expect(markup).toMatch(/Expected back around \d{2}:\d{2}/);
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Run the checks again/);
    expect(markup).toContain("Analysis hasn’t started yet.");
  });

  it("explains an anonymous rate-limit blocker in Traditional Chinese even without a retry time", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          locale: "zh-TW",
          preflight: {
            status: "blocked",
            blockers: [{ kind: "rate_limited", slug: "github" }],
          },
          job: null,
          progress: null,
        })}
      />,
    );

    expect(markup).toContain("為了避免被 GitHub 擋下");
    expect(markup).toContain("每小時只開放 60 次讀取");
    expect(markup).toContain("沒有任何內容遺失");
    expect(markup).toContain("額度每小時重新計算");
    expect(markup).not.toContain("請在約");
  });

  it("keeps transient GitHub failures distinct from selection changes", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          preflight: {
            status: "blocked",
            blockers: [{ kind: "github_unavailable", slug: "github" }],
          },
          job: null,
          progress: null,
        })}
      />,
    );

    expect(markup).toContain("GitHub is temporarily unavailable.");
    expect(markup).not.toContain("repository selection changed");
    expect(markup).toContain(
      '<button class="px-button px-button--secondary" type="button">Run the checks again</button>',
    );
  });

  it("allows preflight retry after the previous batch is terminal", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          preflight: {
            status: "failed",
            error: { scope: "preflight", code: "GITHUB_ERROR" },
          },
          job: { ...job, status: "completed" },
          progress: null,
        })}
      />,
    );

    expect(markup).toContain(
      '<button class="px-button px-button--secondary" type="button">Run the checks again</button>',
    );
  });

  it.each([
    "completed",
    "completed_with_errors",
    "failed",
    "cancelled",
  ] as const)(
    "offers a fresh preflight for a ready plan with a %s batch",
    (status) => {
      const markup = renderToStaticMarkup(
        <BatchAnalysisPanel
          {...props({
            preflight,
            job: {
              ...job,
              status,
              items: [
                {
                  ...job.items[0],
                  slug: "lumen/river-stats",
                  state: "complete",
                  stage: "complete",
                },
              ],
            },
            progress: null,
          })}
        />,
      );

      expect(markup).toContain(
        "This check applies to the current batch. Starting another batch runs a fresh check.",
      );
      expect(markup).not.toContain("You can start analysis.");
      for (const label of [
        "Pause",
        "Resume",
        "Cancel analysis",
        "Retry all available projects",
      ])
        expect(markup).not.toContain(`>${label}</button>`);
      expect(markup).toContain(
        '<button class="px-button px-button--secondary" type="button">Run the checks again</button>',
      );
      expect(markup).not.toMatch(
        /<button[^>]*disabled[^>]*>Run the checks again/,
      );
    },
  );

  it.each(["running", "paused", "cancelling"] as const)(
    "keeps the preflight refresh out of an %s batch",
    (status) => {
      const markup = renderToStaticMarkup(
        <BatchAnalysisPanel
          {...props({
            preflight,
            job: { ...job, status },
            progress: null,
          })}
        />,
      );

      expect(markup).not.toContain("Run the checks again");
    },
  );

  it("shows successor reanalysis when the current round is exhausted", () => {
    const onReanalyzeCurrent = vi.fn();
    const view = props({
      job: {
        id: "batch-exhausted",
        status: "completed_with_errors",
        items: [
          {
            id: "item-exhausted",
            slug: "octocat/demo",
            stage: "failed",
            state: "failed",
            retryable: false,
            reanalyzable: true,
            retryBlocker: "ATTEMPTS_EXHAUSTED",
            failureStage: "generating",
            error: {
              scope: "repository",
              code: "ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED",
            },
          },
        ],
      },
      stream: {
        connection: "complete",
        reconnectAttempts: 0,
        lastEventId: "12",
      },
      onReanalyzeCurrent,
    });
    const markup = renderToStaticMarkup(<BatchAnalysisPanel {...view} />);

    expect(markup).toContain("Analysis has ended.");
    expect(markup).toContain("Reanalyze with current models");
    expect(markup).toContain("Failure stage");
    expect(markup).toContain("Generating");
    expect(markup).toContain(
      "reached the limit for tries to write the analysis. You can start a new round of analysis.",
    );
    expect(markup).toContain("Reanalyze this project");
    expect(markup).not.toContain("Live progress disconnected");
  });

  it.each(LANGUAGES)(
    "explains pending and unknown preflight controls in $tag",
    ({ tag, chrome }) => {
      for (const unknown of [false, true]) {
        const markup = renderToStaticMarkup(
          <BatchAnalysisPanel
            {...props({
              locale: tag,
              job: { ...job, status: "failed" },
              actions: unknown
                ? {
                    pending: null,
                    error: {
                      scope: "batch_action",
                      code: "ANALYSIS_RESULT_UNKNOWN",
                      batchId: job.id,
                    },
                  }
                : { pending: "retry", error: null },
            })}
          />,
        );
        expect(markup).toMatch(
          /<button[^>]*aria-describedby="batch-preflight-retry-reason"[^>]*disabled/,
        );
        expect(markup).toContain(
          unknown
            ? chrome === "zh-TW"
              ? chromeText(tag, "伺服器可能已接受操作，但目前無法確認結果。")
              : "The server may have accepted the operation, but its result is not confirmed yet."
            : chrome === "zh-TW"
              ? chromeText(tag, "正在處理分析，請稍候。")
              : "Updating analysis; please wait.",
        );
        expect(markup).not.toContain(
          chrome === "zh-TW"
            ? chromeText(tag, "這一批沒有可重試的專案。")
            : "This batch has no projects that can be retried.",
        );
      }
    },
  );

  it.each([
    ["en", "Recent recoverable analysis", "Dismiss this analysis"],
    ["zh-TW", "可恢復的最近分析", "不再顯示這次分析"],
  ] as const)(
    "shows the recovery callout and dismissal action in %s",
    (locale, heading, dismissLabel) => {
      const view = props({ locale, recovery: true });
      const markup = renderToStaticMarkup(<BatchAnalysisPanel {...view} />);

      expect(markup).toContain(heading);
      expect(markup).toContain(dismissLabel);
      expect(view.onDismissRecovery).not.toHaveBeenCalled();
    },
  );

  it("does not show a dismissal action for an active batch", () => {
    const markup = renderToStaticMarkup(
      <BatchAnalysisPanel {...props({ recovery: false })} />,
    );

    expect(markup).not.toContain("Recent recoverable batch");
    expect(markup).not.toContain("Dismiss this batch");
  });
});

it.each([undefined, "2026-11-22T01:00:00Z"])(
  "labels reused results and omits counters when the cache time is %s",
  (cachedResultAt) => {
    const html = renderToStaticMarkup(
      <BatchAnalysisPanel
        {...props({
          job: {
            id: "cached-batch",
            status: "completed",
            items: [
              {
                ...job.items[0],
                state: "complete",
                stage: "complete",
                cacheReused: true,
                cachedResultAt,
                executionElapsedSeconds: 0,
                generationAttemptCount: 0,
              },
            ],
          },
        })}
      />,
    );
    expect(html).toContain("Reused the previous analysis result");
    expect(html).not.toContain("Time spent analyzing");
    expect(html).not.toContain("Times the model tried to write the analysis");
    if (cachedResultAt) expect(html).toContain(cachedResultAt);
  },
);

it.each([
  ["zh-TW", "已取消"],
  ["zh-CN", "已取消"],
  ["en", "Cancelled"],
] as const)("says a project was cancelled in %s", (locale, text) => {
  expect(
    repositoryErrorMessage({ scope: "repository", code: "CANCELLED" }, locale),
  ).toBe(text);
});
