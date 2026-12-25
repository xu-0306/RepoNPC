import { useState } from "react";
import { createRoot } from "react-dom/client";
import { VisitorPage } from "../../apps/web/src/app/VisitorPage";
import { GuidedOnboardingView } from "../../apps/web/src/features/admin/GuidedOnboardingView";
import {
  guidedOnboardingReducer,
  initialGuidedOnboardingState,
} from "../../apps/web/src/features/admin/guidedOnboarding";
import { GitHubShareGuide } from "../../apps/web/src/features/admin/GitHubShareGuide";
import "../../apps/web/src/styles.css";
import "../../apps/web/src/visitor.css";

const params = new URLSearchParams(location.search);
const view = params.get("view");
const adminLocale = params.get("locale") === "en" ? "en" : "zh-TW";
const noAction = () => {};
const supported = ["zh-TW", "zh-CN", "en"];
const profile = {
  schema_version: 1,
  locale: "zh-TW",
  available_locales: supported.map((tag, index) => ({
    tag,
    endonym: ["繁體中文", "简体中文", "English"][index],
  })),
  profile: {
    display_name: "Fixture owner",
    headline: "Project portfolio",
    bio: "Fixture bio",
    greeting: "Hello",
    location: null,
    avatar_url: null,
    links: [],
  },
  repositories: [],
  suggested_questions: [],
  index: { version: "fixture", repository_count: 0 },
  character: {
    mode: "custom",
    asset_url: "",
    revision: 1,
    frame_duration_ms: 160,
    movement: "none",
  },
};

function VisitorFixture() {
  const [locale, setLocale] = useState("zh-TW");
  const [question, setQuestion] = useState("");
  const [submitted, setSubmitted] = useState([]);
  return (
    <>
      <VisitorPage
        chatAvailable
        canAskSuggestion={() => true}
        characterState="idle"
        locale={locale}
        onLocaleChange={setLocale}
        onQuestionChange={setQuestion}
        onRecheckStatus={noAction}
        onRetry={noAction}
        onRetryProfile={noAction}
        onSelectSuggestion={setQuestion}
        onSubmit={() => setSubmitted((current) => [...current, question])}
        pending={false}
        profile={{ ...profile, locale }}
        profileError={false}
        question={question}
        reducedMotion
        suggestions={[]}
        turns={
          view === "citations"
            ? [
                {
                  id: "answer",
                  role: "assistant",
                  content:
                    "Use the project's helper [S1]. Keep [S2] and `[S1]` as text.",
                  citations: [
                    {
                      id: "S1",
                      evidence_class: "REPOSITORY_FACT",
                      repository: "fixture/project",
                      commit_sha: "a".repeat(40),
                      path: "docs/commands.md",
                      start_line: 1,
                      end_line: 8,
                      title: "Commands",
                      excerpt:
                        '<div align="center">**Commands**</div>\n`python <skill-dir>/scripts/check_readme_assets.py README.md`\n```html\n<img src=x onerror=alert(1)>\n```\n```mermaid\nflowchart LR\n```',
                      url: `https://github.com/fixture/project/blob/${"a".repeat(40)}/docs/commands.md#L1-L8`,
                    },
                  ],
                },
              ]
            : []
        }
      />
      <output id="submitted" hidden>
        {JSON.stringify(submitted)}
      </output>
    </>
  );
}

const proposal = {
  role: { "zh-TW": "貢獻者", en: "Contributor" },
  summary: {
    "zh-TW": "設計並維護資料整理流程",
    en: "Designed and maintained the data preparation flow",
  },
  claims: [],
};
function AdminFixture() {
  const [actionError, setActionError] = useState(null);
  const [completedSingleAnalysisSlug, setCompletedSingleAnalysisSlug] =
    useState(null);
  const [state, setState] = useState(() => ({
    ...initialGuidedOnboardingState(),
    step: view === "retry" ? "analysis" : view,
    githubAccount: "fixture",
    locales: {
      default: "zh-TW",
      supported: view === "profile" ? supported : ["zh-TW", "en"],
    },
    selectionConfirmed: view !== "repositories",
    profileConfirmed: view === "draft",
    profile:
      view === "profile"
        ? {
            ...initialGuidedOnboardingState().profile,
            headline: { "zh-TW": "", "zh-CN": "", en: "" },
            bio: { "zh-TW": "", "zh-CN": "", en: "" },
            greeting: { "zh-TW": "", "zh-CN": "", en: "" },
          }
        : {
            displayName: "Fixture Owner",
            githubLogin: "",
            aliasesText: "",
            headline: {
              "zh-TW": "這是完整的測試作品集",
              en: "An intentionally long review headline for a portfolio with technical material, background for each project, and enough details to wrap over several lines",
            },
            bio: {
              "zh-TW": "一個用於確認版面寬度的測試說明",
              en: "A sample introduction for layout measurements",
            },
            greeting: { "zh-TW": "歡迎使用", en: "Welcome" },
          },
    repositories: ["fixture/first", "fixture/second", "fixture/third"].map(
      (slug) => ({
        metadata: {
          slug,
          name: slug.split("/")[1],
          description: null,
          primary_language: "TypeScript",
          default_branch: "main",
          is_fork: false,
          is_archived: false,
          updated_at: null,
          html_url: "https://github.com/" + slug,
        },
        ref: null,
        include: [],
        exclude: [],
        selected: true,
        confirmedSelectionFingerprint: "stable",
        analysisStatus:
          view === "retry" && slug === "fixture/first" ? "unavailable" : "idle",
        analysisErrorCode: view === "retry" ? "PROVIDER_ERROR" : undefined,
        analysis: null,
        proposalSource: "manual",
        ownerStatement: "I maintained data preparation",
        proposal,
        previousContribution: null,
        confirmedContribution: view === "draft" ? proposal : null,
      }),
    ),
  }));
  return (
    <main className="admin-workspace">
      <GuidedOnboardingView
        locale={adminLocale}
        state={state}
        busy={false}
        batchAnalysisView={view === "retry" ? <div /> : undefined}
        batchAnalysisTerminal={view === "retry"}
        batchActions={
          view === "retry" ? { pending: null, error: actionError } : undefined
        }
        completedSingleAnalysisSlug={completedSingleAnalysisSlug}
        errorCode=""
        providerStatus={null}
        providerStatusPending={false}
        onAction={(action) =>
          setState((current) => guidedOnboardingReducer(current, action))
        }
        onDiscover={noAction}
        onResolve={noAction}
        onAnalyze={(slug) => {
          if (!actionError) {
            setActionError({
              scope: "batch_action",
              code: "ANALYSIS_REANALYZE_NOT_AVAILABLE",
              slug,
            });
            return;
          }
          setState((current) =>
            guidedOnboardingReducer(current, {
              type: "ANALYSIS_COMPLETED",
              slug,
              analysis: {
                repository: {
                  slug,
                  commit_sha: "a".repeat(40),
                  default_branch: "main",
                  html_url: "https://github.com/" + slug,
                },
                facts: [],
                inferences: [],
                skipped_summary: { count: 0, reasons: [] },
              },
            }),
          );
          setActionError(null);
          setCompletedSingleAnalysisSlug(slug);
        }}
        onRefreshProviderStatus={noAction}
        onSuggestContribution={noAction}
        onCreateDraft={noAction}
        onCopyDraft={noAction}
        onDownloadDraft={noAction}
      />
    </main>
  );
}

function ShareFixture() {
  return (
    <main className="admin-workspace">
      <GitHubShareGuide
        locale="zh-TW"
        account="fixture"
        verifiedPagesUrl={null}
        repositoryUrl={null}
        profileUrl={null}
        readmeUrl={null}
        createUrl={null}
        filename="README.md"
        cardReady={false}
        notice=""
        profileStatus="unchecked"
        imageStatus="unchecked"
        readmePreview={null}
        pagesConfigured={false}
        busy={false}
        onPreviewReadme={noAction}
        onDownloadReadme={noAction}
        onAccountChange={noAction}
        onCheckProfile={noAction}
        onCheckImage={noAction}
        onDownload={noAction}
        onCopy={noAction}
      />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  view === "visitor" || view === "citations" ? (
    <VisitorFixture />
  ) : view === "share" ? (
    <ShareFixture />
  ) : (
    <AdminFixture />
  ),
);
