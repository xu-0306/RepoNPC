import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoverageFaqPanel, type FaqEntry } from "./CoverageFaqPanel";
import {
  approveVisitorAnswers,
  generateVisitorAnswersForLanguages,
  isTicked,
  visitorQuestionEntries,
} from "./visitorQuestions";
import { VisitorQuestionsStep } from "./VisitorQuestionsStep";

// `hooks.stub` renders a component by calling it, so its handlers can be pressed.
// `hooks.stateful` keeps hook state and flushes effects across re-renders in Node.
const hooks = vi.hoisted(() => ({
  stub: false,
  stateful: false,
  views: null as unknown,
  values: [] as unknown[],
  cursor: 0,
  effects: [] as Array<{
    fn: () => void | (() => void);
    cleanup?: () => void;
    index: number;
  }>,
  cleanups: [] as Array<() => void>,
}));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  function statefulMemo(factory: () => unknown, deps: unknown[]) {
    const index = hooks.cursor++;
    const prior = hooks.values[index] as
      | { deps: unknown[]; value: unknown }
      | undefined;
    if (!prior || deps.some((dep, n) => !Object.is(dep, prior.deps[n]))) {
      hooks.values[index] = { deps, value: factory() };
    }
    return (hooks.values[index] as { value: unknown }).value;
  }
  return {
    ...actual,
    useRef: (initial: unknown) => {
      if (hooks.stateful) {
        const index = hooks.cursor++;
        if (!(index in hooks.values))
          hooks.values[index] = { current: initial };
        return hooks.values[index];
      }
      return hooks.stub ? { current: initial } : actual.useRef(initial);
    },
    useCallback: (callback: unknown, deps: unknown[]) =>
      hooks.stateful
        ? statefulMemo(() => callback, deps)
        : actual.useCallback(callback as never, deps),
    useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
      if (hooks.stateful) {
        const index = hooks.cursor++;
        const prior = hooks.values[index] as
          | { deps?: unknown[]; cleanup?: () => void }
          | undefined;
        const changed =
          !prior ||
          !deps ||
          !prior.deps ||
          deps.length !== prior.deps.length ||
          deps.some((dep, i) => !Object.is(dep, prior.deps![i]));
        if (changed) {
          hooks.values[index] = { deps, cleanup: prior?.cleanup };
          hooks.effects.push({ fn, cleanup: prior?.cleanup, index });
        }
        return;
      }
      return hooks.stub ? undefined : actual.useEffect(fn, deps);
    },
    useState: (initial: unknown) => {
      if (hooks.stateful) {
        const index = hooks.cursor++;
        if (!(index in hooks.values)) {
          hooks.values[index] =
            typeof initial === "function"
              ? (initial as () => unknown)()
              : initial;
        }
        return [
          hooks.values[index],
          (next: unknown) => {
            hooks.values[index] =
              typeof next === "function"
                ? (next as (prev: unknown) => unknown)(hooks.values[index])
                : next;
          },
        ];
      }
      if (
        typeof initial === "object" &&
        initial !== null &&
        Object.keys(initial).length === 0 &&
        hooks.views
      )
        return [hooks.views, vi.fn()];
      return hooks.stub ? [initial, vi.fn()] : actual.useState(initial);
    },
  };
});
function flushEffects() {
  const pending = hooks.effects.splice(0);
  for (const effect of pending) {
    effect.cleanup?.();
    const cleanup = effect.fn();
    if (typeof cleanup === "function") {
      const slot = hooks.values[effect.index] as { cleanup?: () => void };
      if (slot) slot.cleanup = cleanup;
      hooks.cleanups.push(cleanup);
    }
  }
}
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}
afterEach(() => {
  for (const cleanup of hooks.cleanups) cleanup();
  hooks.stub = false;
  hooks.stateful = false;
  hooks.views = null;
  hooks.values = [];
  hooks.cursor = 0;
  hooks.effects = [];
  hooks.cleanups = [];
});

function entry(
  id: string,
  topic: string | null,
  extra: Partial<FaqEntry> = {},
): FaqEntry {
  return {
    entry_id: id,
    bundle_id: "bundle",
    question: `Question ${id}`,
    variants: [],
    topic,
    claim_kind: "context",
    answer_markdown: "Answer",
    citations: [{ title: "README.md", url: "https://github.com/o/a" }],
    dropped_segments: [],
    no_match_reason: null,
    coverage_status: "answered",
    review_state: "pending",
    needs_reconfirmation: false,
    error_code: null,
    revision: 3,
    ...extra,
  };
}

function press(node: ReactNode, label: string): void {
  const find = (value: ReactNode): ReactElement | undefined => {
    if (Array.isArray(value)) return value.map(find).find(Boolean);
    if (!isValidElement<{ children?: ReactNode }>(value)) return undefined;
    if (value.type === "button" && value.props.children === label) return value;
    return find(value.props.children);
  };
  const button = find(node) as ReactElement<{ onClick: () => void }>;
  button.props.onClick();
}

describe("visitor questions", () => {
  const queue = [
    entry("duration", "duration"),
    entry("tech", "technologies"),
    entry("b", "project:o/b"),
    entry("gone", "project:o/removed"),
    entry("a", "project:o/a"),
    entry("custom", null),
  ];

  it("lists selected projects in order, then technologies", () => {
    expect(
      visitorQuestionEntries(queue, ["o/a", "o/b"]).map((e) => e.entry_id),
    ).toEqual(["a", "b", "tech"]);
  });

  it("generates only missing answers and keeps current approvals", async () => {
    const request = vi.fn().mockResolvedValue({
      entries: [
        entry("a", "project:o/a", { review_state: "approved" }),
        entry("b", "project:o/b", { answer_markdown: null }),
        entry("c", "project:o/c", {
          needs_reconfirmation: true,
          review_state: "approved",
        }),
        entry("tech", "technologies", { error_code: "TIMEOUT" }),
        entry("duration", "duration", { answer_markdown: null }),
        entry("none", "project:o/none", { citations: [] }),
      ],
    });
    const progress = vi.fn();
    await generateVisitorAnswersForLanguages(
      request,
      ["en"],
      ["o/a", "o/b", "o/c", "o/none"],
      progress,
      () => true,
    );
    expect(request.mock.calls.map(([path]) => path)).toEqual([
      "/api/admin/portfolio/faq/check",
      "/api/admin/portfolio/faq/b/regenerate",
      "/api/admin/portfolio/faq/c/regenerate",
      "/api/admin/portfolio/faq/none/regenerate",
      "/api/admin/portfolio/faq/tech/regenerate",
    ]);
    expect(progress.mock.calls.at(-1)).toEqual(["en", "Question tech", 4, 4]);

    request.mockClear();
    const active = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    await generateVisitorAnswersForLanguages(
      request,
      ["en"],
      ["o/b"],
      progress,
      active,
    );
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("ticks only complete, unreviewed project answers", () => {
    expect(isTicked(entry("a", "project:o/a"), {})).toBe(true);
    expect(isTicked(entry("a", "project:o/a"), { a: false })).toBe(false);
    expect(isTicked(entry("tech", "technologies"), {})).toBe(false);
    expect(isTicked(entry("tech", "technologies"), { tech: true })).toBe(true);
    const incomplete: Partial<FaqEntry>[] = [
      { coverage_status: "partially_answered" },
      { review_state: "rejected" },
    ];
    for (const extra of incomplete)
      expect(isTicked(entry("a", "project:o/a", extra), {})).toBe(false);
    // Nothing without a current cited answer can be approved, ticked or not.
    const blocked: Partial<FaqEntry>[] = [
      { citations: [] },
      { answer_markdown: null },
      { needs_reconfirmation: true },
      { review_state: "approved" },
    ];
    for (const extra of blocked)
      expect(isTicked(entry("a", "project:o/a", extra), { a: true })).toBe(
        false,
      );
  });

  it("approves the ticked answers at their revision", async () => {
    const request = vi.fn().mockResolvedValue({});
    await approveVisitorAnswers(request, [entry("a", "project:o/a")]);
    expect(request).toHaveBeenCalledWith("/api/admin/portfolio/faq/a/review", {
      method: "POST",
      body: JSON.stringify({ revision: 3, action: "approve" }),
    });
  });

  it.each([
    ["zh-TW", "核准勾選的 1 題", "先準備本機 NPC"],
    ["en", "Approve 1 selected", "Prepare the local NPC"],
  ] as const)("renders the step in %s", (locale, approve, prepare) => {
    hooks.views = {
      [locale]: {
        locale,
        bundle_id: "bundle",
        entries: [entry("a", "project:o/a"), entry("duration", "duration")],
      },
    };
    const render = (bundleId: string | null) =>
      renderToStaticMarkup(
        <VisitorQuestionsStep
          locale={locale}
          siteLanguages={[locale]}
          request={vi.fn()}
          repositories={["o/a"]}
          bundleId={bundleId}
        />,
      );
    const html = render("bundle");
    expect(html).toContain("Question a");
    expect(html).not.toContain("Question duration");
    expect(html).toMatch(/<input type="checkbox" checked=""\/>/);
    expect(html).toContain(approve);
    expect(render(null)).toContain(prepare);
    expect(render(null)).not.toContain("<button");

    // An approved question keeps its text and loses the box.
    hooks.views = {
      [locale]: {
        locale,
        bundle_id: "bundle",
        entries: [entry("a", "project:o/a", { review_state: "approved" })],
      },
    };
    const done = render("bundle");
    expect(done).toContain("Question a");
    expect(done).not.toContain("checkbox");
  });

  it("leaves project questions out of the standard coverage check", async () => {
    const request = vi.fn().mockResolvedValue({
      locale: "en",
      bundle_id: "bundle",
      entries: [
        entry("duration", "duration"),
        entry("a", "project:o/a"),
        entry("custom", null),
      ],
    });
    hooks.stub = true;
    const tree = CoverageFaqPanel({
      locale: "en",
      request,
      repositories: ["o/a"],
      bundleId: "bundle",
      draftChanged: false,
      onAddClaim: vi.fn(),
    });
    press(tree, "Check six standard questions with models");
    await vi.waitFor(() =>
      expect(
        request.mock.calls.filter(([path]) => String(path).includes("?locale")),
      ).not.toHaveLength(0),
    );
    await vi.waitFor(() =>
      expect(
        request.mock.calls
          .map(([path]) => String(path))
          .filter((path) => path.endsWith("/regenerate")),
      ).toEqual(["/api/admin/portfolio/faq/duration/regenerate"]),
    );
  });

  it("replaces stale bottom summary on partial reload failure and re-localizes notice and summary on locale switch", async () => {
    hooks.stateful = true;
    let enCalls = 0;
    const requestMock = vi.fn(async (path: string) => {
      if (path === "/api/admin/portfolio/faq?locale=zh-TW") {
        return {
          locale: "zh-TW",
          bundle_id: "bundle-1",
          entries: [
            entry("tw-a", "project:o/a", {
              review_state: "approved",
              question: "TW Q",
            }),
          ],
        };
      }
      if (path === "/api/admin/portfolio/faq?locale=en") {
        enCalls += 1;
        if (enCalls === 1) {
          return {
            locale: "en",
            bundle_id: "bundle-1",
            entries: [
              entry("en-a", "project:o/a", {
                review_state: "pending",
                question: "EN Q",
              }),
            ],
          };
        }
        throw new Error("SERVICE_NOT_READY");
      }
      if (path.endsWith("/review")) throw new Error("FAQ_CONFLICT");
      return {};
    });
    const request = requestMock as unknown as <T>(
      path: string,
      options?: RequestInit,
    ) => Promise<T>;

    const onApprovedCountChange = vi.fn();
    let currentLocale: "zh-TW" | "zh-CN" | "en" = "zh-TW";
    const render = () => {
      hooks.cursor = 0;
      const tree = VisitorQuestionsStep({
        locale: currentLocale,
        siteLanguages: ["zh-TW", "en"],
        request,
        repositories: ["o/a"],
        bundleId: "bundle-1",
        onApprovedCountChange,
      });
      flushEffects();
      return tree;
    };

    render();
    await vi.waitFor(() => {
      const nodes = elements(render());
      expect(
        nodes.some(
          (n) => n.type === "button" && n.props.children === "核准勾選的 1 題",
        ),
      ).toBe(true);
    });
    expect(onApprovedCountChange).toHaveBeenLastCalledWith(1);

    // Trigger approval that fails and whose reload fails for English.
    const approveBtn = elements(render()).find(
      (n) => n.type === "button" && n.props.children === "核准勾選的 1 題",
    )!;
    (approveBtn.props.onClick as () => void)();
    await vi.waitFor(() => {
      const status = elements(render()).find((n) => n.props.role === "status");
      expect(String(status?.props.children)).toContain(
        "重新讀取以下語言失敗：English",
      );
    });

    const summaryText = () => {
      const summary = elements(render()).find(
        (n) => n.props["data-testid"] === "visitor-questions-summary",
      )!;
      return String(summary.props.children);
    };
    const statusText = () =>
      String(
        elements(render()).find((n) => n.props.role === "status")?.props
          .children,
      );

    // Bottom summary must NOT reuse the stale "已核准 1 題" total while English failed to reload.
    expect(summaryText()).toContain("暫時無法確認所有語言的已核准總題數");
    expect(summaryText()).toContain("English");
    expect(summaryText()).not.toContain("已核准 1 題");
    expect(onApprovedCountChange).toHaveBeenLastCalledWith(null);

    // Switching chrome locale to English preserves failure state without re-fetching and re-localizes everything.
    const callsBeforeSwitch = requestMock.mock.calls.length;
    currentLocale = "en";
    expect(statusText()).toContain("Failed to reload: English");
    expect(summaryText()).toContain(
      "Could not confirm the total approved count because reloading failed for: English",
    );
    expect(requestMock.mock.calls.length).toBe(callsBeforeSwitch);

    // Switching chrome locale to zh-CN converts all strings cleanly.
    currentLocale = "zh-CN";
    expect(statusText()).toContain("重新读取以下语言失败：English");
    expect(summaryText()).toContain("暂时无法确认所有语言的已核准总题数");
    expect(requestMock.mock.calls.length).toBe(callsBeforeSwitch);
  });

  it("ignores out-of-order responses from earlier loads and earlier bundles", async () => {
    hooks.stateful = true;
    const pending: Array<{
      path: string;
      bundle: string;
      resolve: (value: unknown) => void;
      reject: (reason: unknown) => void;
    }> = [];
    let activeBundle = "bundle-1";
    const request = vi.fn((path: string) => {
      if (path.startsWith("/api/admin/portfolio/faq?locale=")) {
        return new Promise((resolve, reject) => {
          pending.push({ path, bundle: activeBundle, resolve, reject });
        });
      }
      return Promise.resolve({});
    }) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;

    const render = () => {
      hooks.cursor = 0;
      const tree = VisitorQuestionsStep({
        locale: "en",
        siteLanguages: ["zh-TW", "en"],
        request,
        repositories: ["o/a"],
        bundleId: activeBundle,
      });
      flushEffects();
      return tree;
    };

    // Initial load for bundle-1 stays pending (call indices 0 and 1).
    render();
    expect(pending).toHaveLength(2);

    // Bundle switches to bundle-2 before bundle-1's responses arrive (call indices 2 and 3).
    activeBundle = "bundle-2";
    render();
    expect(pending).toHaveLength(4);

    // Bundle-2 finishes FIRST with fresh entries (1 approved, 1 pending).
    pending[2].resolve({
      locale: "zh-TW",
      bundle_id: "bundle-2",
      entries: [
        entry("tw-b2", "project:o/a", {
          question: "Bundle 2 TW",
          review_state: "approved",
        }),
      ],
    });
    pending[3].resolve({
      locale: "en",
      bundle_id: "bundle-2",
      entries: [
        entry("en-b2", "project:o/a", {
          question: "Bundle 2 EN",
          review_state: "pending",
        }),
      ],
    });
    await vi.waitFor(() => {
      const html = renderToStaticMarkup(render());
      expect(html).toContain("Bundle 2 TW");
      expect(html).toContain("Bundle 2 EN");
    });

    // Stale bundle-1 responses arrive OUT OF ORDER (one succeeds with stale data, one fails).
    pending[0].resolve({
      locale: "zh-TW",
      bundle_id: "bundle-1",
      entries: [
        entry("tw-b1", "project:o/a", {
          question: "Stale Bundle 1 TW",
          review_state: "pending",
        }),
      ],
    });
    pending[1].reject(new Error("STALE_NETWORK_FAILURE"));
    await new Promise((resolve) => setTimeout(resolve, 10));

    const afterBundleRace = render();
    const htmlAfterBundleRace = renderToStaticMarkup(afterBundleRace);
    expect(htmlAfterBundleRace).toContain("Bundle 2 TW");
    expect(htmlAfterBundleRace).toContain("Bundle 2 EN");
    expect(htmlAfterBundleRace).not.toContain("Stale Bundle 1 TW");
    expect(
      elements(afterBundleRace).find((n) => n.props.role === "alert"),
    ).toBeUndefined();

    // Now test same-bundle out-of-order: trigger Approve (reloads zh-TW & en -> calls 4 & 5),
    // and ensure a stale earlier load cannot overwrite a newer one.
    // Simulate by triggering approve while bundle-2 is active:
    const approveBtn = elements(afterBundleRace).find(
      (n) => n.type === "button" && n.props.children === "Approve 1 selected",
    )!;
    (approveBtn.props.onClick as () => void)();
    await vi.waitFor(() => expect(pending).toHaveLength(6));

    // Resolve call 4 (zh-TW ok) and reject call 5 (en reload fails) -> en now shows retry button.
    pending[4].resolve({
      locale: "zh-TW",
      bundle_id: "bundle-2",
      entries: [
        entry("tw-b2", "project:o/a", {
          question: "Bundle 2 TW",
          review_state: "approved",
        }),
      ],
    });
    pending[5].reject(new Error("TEMP_ERROR"));
    await vi.waitFor(() => {
      expect(
        elements(render()).some(
          (n) =>
            n.type === "button" && n.props.children === "Retry loading English",
        ),
      ).toBe(true);
    });

    // Verify expectAdminChrome passes for all 3 locales with the failure summary visible.
    expectAdminChrome(
      (chromeLocale) => {
        hooks.cursor = 0;
        return renderToStaticMarkup(
          VisitorQuestionsStep({
            locale: chromeLocale,
            siteLanguages: ["zh-TW", "en"],
            request,
            repositories: ["o/a"],
            bundleId: activeBundle,
          }),
        );
      },
      ["Bundle 2 TW", "Bundle 2 EN"],
    );
  });

  it("ignores a slow initial load that settles after a newer reload in the same bundle", async () => {
    hooks.stateful = true;
    const faqPending: Array<{
      path: string;
      resolve: (value: unknown) => void;
      reject: (reason: unknown) => void;
    }> = [];
    const request = vi.fn((path: string) => {
      if (path.startsWith("/api/admin/portfolio/faq?locale=")) {
        return new Promise((resolve, reject) => {
          faqPending.push({ path, resolve, reject });
        });
      }
      if (path === "/api/admin/portfolio/faq/check") {
        return Promise.resolve({ entries: [] });
      }
      return Promise.resolve({});
    }) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;

    const render = () => {
      hooks.cursor = 0;
      const tree = VisitorQuestionsStep({
        locale: "en",
        siteLanguages: ["zh-TW", "en"],
        request,
        repositories: ["o/a"],
        bundleId: "bundle-1",
      });
      flushEffects();
      return tree;
    };

    // Initial load starts (indices 0, 1) and stays slow.
    render();
    expect(faqPending).toHaveLength(2);

    // Owner triggers "Generate answers for every language" while initial load is still in flight;
    // its post-run reload starts newer requests (indices 2, 3) and finishes FIRST.
    const generateBtn = elements(render()).find(
      (n) =>
        n.type === "button" &&
        n.props.children === "Generate answers for every language",
    )!;
    (generateBtn.props.onClick as () => void)();
    await vi.waitFor(() => expect(faqPending).toHaveLength(4));

    faqPending[2].resolve({
      locale: "zh-TW",
      bundle_id: "bundle-1",
      entries: [
        entry("tw-fresh", "project:o/a", {
          question: "Fresh TW",
          review_state: "approved",
        }),
      ],
    });
    faqPending[3].resolve({
      locale: "en",
      bundle_id: "bundle-1",
      entries: [
        entry("en-fresh", "project:o/a", {
          question: "Fresh EN",
          review_state: "approved",
        }),
      ],
    });
    await vi.waitFor(() => {
      const html = renderToStaticMarkup(render());
      expect(html).toContain("Fresh TW");
      expect(html).toContain("Fresh EN");
    });

    // Now the stale initial load (indices 0, 1) arrives out of order (stale data + failure).
    faqPending[0].resolve({
      locale: "zh-TW",
      bundle_id: "bundle-1",
      entries: [
        entry("tw-stale", "project:o/a", {
          question: "Stale TW",
          review_state: "pending",
        }),
      ],
    });
    faqPending[1].reject(new Error("STALE_INITIAL_FAILURE"));
    await new Promise((resolve) => setTimeout(resolve, 10));

    const finalTree = render();
    const finalHtml = renderToStaticMarkup(finalTree);
    expect(finalHtml).toContain("Fresh TW");
    expect(finalHtml).toContain("Fresh EN");
    expect(finalHtml).not.toContain("Stale TW");
    expect(
      elements(finalTree).find((n) => n.props.role === "alert"),
    ).toBeUndefined();
    expect(
      String(
        elements(finalTree).find(
          (n) => n.props["data-testid"] === "visitor-questions-summary",
        )?.props.children,
      ),
    ).toContain("Approved answers: 2");
  });
});
