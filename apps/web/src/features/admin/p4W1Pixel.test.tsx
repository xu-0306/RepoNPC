import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { GuidedOnboardingView } from "./GuidedOnboardingView";
import { initialGuidedOnboardingState } from "./guidedOnboarding";
import type { GuidedOnboardingViewProps } from "./guidedOnboarding";
import type { GuidedRepository } from "./guidedOnboarding";
import {
  BatchAnalysisPanel,
  type BatchAnalysisPanelProps,
} from "./BatchAnalysisPanel";

const noop = () => {};
const props: GuidedOnboardingViewProps = {
  locale: "en",
  state: initialGuidedOnboardingState(),
  busy: false,
  errorCode: "",
  draft: "",
  validation: null,
  onOpenPublication: noop,
  analysisSelection: null,
  analysisSelectionPending: false,
  onAction: noop,
  onDiscover: noop,
  onResolve: noop,
  onAnalyze: noop,
  onRefreshAnalysisSelection: noop,
  onSuggestContribution: noop,
  onCreateDraft: noop,
  onCopyDraft: noop,
  onDownloadDraft: noop,
};

it.each(["en", "zh-TW"] as const)(
  "offers the sharing path on intro and draft screens in %s",
  (locale) => {
    const render = (step: "intro" | "draft") =>
      renderToStaticMarkup(
        <GuidedOnboardingView
          {...props}
          locale={locale}
          state={{ ...props.state, step }}
        />,
      );
    for (const step of ["intro", "draft"] as const) {
      expect(render(step)).not.toMatch(/試用|trial|正式模式|production mode/i);
    }
    const draft = render("draft");
    expect(draft).toContain(
      locale === "zh-TW" ? "再取得 GitHub 卡片" : "Then get your GitHub card",
    );
    expect(draft).toContain(
      locale === "zh-TW" ? "預覽與分享" : "Preview &amp; share",
    );
    expect(draft).toContain(
      locale === "zh-TW" ? "備份或搬移" : "backup or transfer",
    );
    expect(draft).toContain('class="px-button px-button--primary"');
  },
);

it.each(["en", "zh-TW"] as const)(
  "keeps w1 pixel panels, disclosures and accessible names in %s",
  (locale) => {
    const intro = renderToStaticMarkup(
      <GuidedOnboardingView {...props} locale={locale} />,
    );
    expect(intro).toContain("p4-w1-intro px-panel");
    expect(intro).toContain(
      'class="px-button px-button--primary" aria-describedby="guided-start-ai-help"',
    );
    expect(intro).toContain('id="guided-start-ai-help"');
    expect(intro).toContain('id="guided-start-manual-help"');
    const repositories = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props}
        locale={locale}
        state={{ ...props.state, step: "repositories" }}
      />,
    );
    expect(repositories).toContain(
      'aria-labelledby="guided-repositories-heading"',
    );
    expect(repositories).toContain('<details class="p4-w1-sources" open="">');
    expect(repositories).toContain('<div class="p4-w1-discovery">');
    // Each heading or label is shown once: no collapsible repeats the text right below it.
    const accountLabel =
      locale === "en"
        ? "GitHub username or profile URL"
        : "GitHub 使用者名稱或個人檔案 URL";
    expect(repositories.split(accountLabel)).toHaveLength(2);
    expect(repositories).toContain(
      '<h3 class="visually-hidden" id="guided-manual-heading">',
    );
    expect(repositories).toContain('<footer class="p4-w1-confirm">');
    const analysis = renderToStaticMarkup(
      <GuidedOnboardingView
        {...props}
        locale={locale}
        state={{ ...props.state, step: "analysis" }}
        analysisCleanup={<span>Clear marker</span>}
      />,
    );
    expect(analysis).toMatch(
      new RegExp(
        `<details class="p4-w1-diagnostics"><summary>${locale === "zh-TW" ? "詳細資訊" : "Details"}</summary>`,
      ),
    );
    expect(analysis).toContain('<footer class="guided-analysis__actions">');
    for (const markup of [intro, repositories, analysis])
      expect(markup).not.toMatch(/style="[^"]*(?:color|background)/);
  },
);

it("keeps aggregate progress values and announcements in the pixel progressbar", () => {
  const input: BatchAnalysisPanelProps = {
    locale: "en",
    preflight: { status: "idle" },
    job: null,
    recovery: false,
    progress: null,
    stream: { connection: "idle", reconnectAttempts: 0, lastEventId: null },
    actions: { pending: null, error: null },
    onPause: noop,
    onResume: noop,
    onCancel: noop,
    onRetry: noop,
    onReanalyze: noop,
    onDismissRecovery: noop,
    onReconcile: noop,
    onRetryPreflight: noop,
  };
  input.job = { id: "batch", status: "running", items: [] };
  input.progress = {
    totalItems: 7,
    processedItems: 3,
    successfulItems: 2,
    activeItems: 1,
    failedItems: 1,
    attentionItems: 0,
    cancelledItems: 0,
    elapsedSeconds: 12,
    reportedAt: 0,
    estimatedRemaining: null,
    announcement: { processedItems: 3, totalItems: 7 },
    effectiveConcurrency: 2,
    serverConcurrency: 4,
  };
  const markup = renderToStaticMarkup(<BatchAnalysisPanel {...input} />);
  expect(markup).toContain(
    'class="px-progress" role="progressbar" aria-label="Overall progress" aria-valuemin="0" aria-valuemax="7" aria-valuenow="3"',
  );
  expect(markup).toContain("3/7 done · Elapsed 12s · 1 failed");
  expect(markup).toContain("Analysis progress: 3 of 7 processed.");
  expect(markup).not.toContain("<progress");
});

it("keeps 17 repository choices compact while retaining their options, safety and source links", () => {
  const repositories: GuidedRepository[] = Array.from(
    { length: 17 },
    (_, index) => ({
      metadata: {
        slug: `owner/project-${index}`,
        name: `project-${index}`,
        description: `Details ${index}`,
        primary_language: "TypeScript",
        default_branch: "main",
        is_fork: index === 15,
        is_archived: index === 16,
        updated_at: null,
        html_url: `https://github.com/owner/project-${index}`,
      },
      selected: index === 0,
      ref: null,
      include: [],
      exclude: [],
      confirmedSelectionFingerprint: null,
      analysisStatus: "idle",
      analysis: null,
      ownerStatement: "",
      proposal: null,
      confirmedContribution: null,
      previousContribution: null,
    }),
  );
  const markup = renderToStaticMarkup(
    <GuidedOnboardingView
      {...props}
      state={{ ...props.state, step: "repositories", repositories }}
    />,
  );
  expect(markup).toContain('<details class="p4-w1-sources">');
  const rows = markup.split('class="guided-onboarding__repository"').slice(1);
  expect(rows).toHaveLength(17);
  rows.forEach((row, index) => {
    const [header, details] = row.split(
      '<details class="p4-w1-repository__details px-info">',
    );
    expect(header).toContain(`<strong>project-${index}</strong>`);
    expect(header).toContain(
      `<span class="visually-hidden">owner/project-${index}</span>`,
    );
    expect(header).toContain('<span class="px-badge">TypeScript</span>');
    expect(header).not.toContain(`Details ${index}`);
    // One contained body: slug and status share a row instead of running together.
    expect(details).toContain(
      `<div class="p4-w1-repository__body"><div class="p4-w1-repository__id"><code>owner/project-${index}</code><span class="px-meta">`,
    );
    expect(details).toContain(`Details ${index}`);
    expect(details).toContain(
      `href="https://github.com/owner/project-${index}"`,
    );
    expect(details).toContain(`id="guided-include-owner-project-${index}"`);
  });
  expect(rows[16]).toContain(
    '<input aria-describedby="guided-archived-owner-project-16" disabled="" id="guided-repository-owner-project-16" type="checkbox"/>',
  );
  expect(rows[16]).toContain(
    '<p class="px-meta" id="guided-archived-owner-project-16">Archived, can&#x27;t be selected</p>',
  );
  expect(rows[16]).toContain(" · archived");
  expect(rows[15]).toContain("fork");
});
