import { isValidElement, type ReactElement, type ReactNode } from "react";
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
const hooks = vi.hoisted(() => ({ stub: false, views: null as unknown }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useRef: (initial: unknown) =>
      hooks.stub ? { current: initial } : actual.useRef(initial),
    useEffect: (...args: Parameters<typeof actual.useEffect>) =>
      hooks.stub ? undefined : actual.useEffect(...args),
    useState: (initial: unknown) => {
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
afterEach(() => {
  hooks.stub = false;
  hooks.views = null;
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
});
