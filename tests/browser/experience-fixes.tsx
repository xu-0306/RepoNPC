// Isolated production components with public synthetic input only.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { VisitorApp } from "../../apps/web/src/app/VisitorApp";
import { GuidedOnboardingView } from "../../apps/web/src/features/admin/GuidedOnboardingView";
import {
  guidedOnboardingReducer,
  initialGuidedOnboardingState,
  type GuidedOnboardingState,
} from "../../apps/web/src/features/admin/guidedOnboarding";
import { ModelSetupWorkspace } from "../../apps/web/src/features/admin/ModelSetupWorkspace";
import type { AdminModelSummary } from "../../apps/web/src/features/admin/AdminStatusCards";
import type { LanguageTag } from "../../apps/web/src/i18n/languages";
import "../../apps/web/src/visitor.css";

const params = new URLSearchParams(location.search);
const locale = (params.get("locale") ?? "en") as LanguageTag;
const noop = () => {};
if (params.get("view")) await import("../../apps/web/src/styles.css");

function AdminReview() {
  const [state, setState] = useState<GuidedOnboardingState>(() => ({
    ...initialGuidedOnboardingState(false, "zh-TW"),
    route: "manual",
    step: params.get("step") === "intro" ? "intro" : "contributions",
    selectionConfirmed: true,
    repositories: [
      {
        metadata: {
          slug: "fiction/seed-clock",
          name: "seed-clock",
          description: "Synthetic project",
          primary_language: "TypeScript",
          default_branch: "main",
          is_fork: false,
          is_archived: false,
          updated_at: null,
          html_url: "https://github.com/fiction/seed-clock",
        },
        selected: true,
        ref: null,
        include: [],
        exclude: [],
        confirmedSelectionFingerprint: JSON.stringify([null, [], []]),
        analysisStatus: "idle",
        analysis: null,
        ownerStatement: "I wrote a timer.",
        proposalSource: "manual",
        proposal: {
          role: { "zh-TW": "撰寫計時器", en: "Wrote a timer" },
          summary: {
            "zh-TW": "協助安排澆水時間。",
            en: "Helps schedule watering.",
          },
          claims: [],
          tags: [],
        },
        previousContribution: null,
        confirmedContribution: null,
      },
    ],
  }));
  return (
    <main className="admin-workspace">
      <GuidedOnboardingView
        locale={locale}
        state={state}
        busy={false}
        errorCode=""
        draft=""
        validation={null}
        onAction={(action) =>
          setState((current) => guidedOnboardingReducer(current, action))
        }
        onDiscover={noop}
        onResolve={noop}
        onAnalyze={noop}
        onSuggestContribution={noop}
        onCreateDraft={noop}
        onCopyDraft={noop}
        onDownloadDraft={noop}
        onOpenPublication={noop}
        analysisSelection={null}
        analysisSelectionPending={false}
        onRefreshAnalysisSelection={noop}
      />
      <output aria-label="Confirmed tags">
        {JSON.stringify(
          state.repositories[0].confirmedContribution?.tags ?? null,
        )}
      </output>
    </main>
  );
}

function ModelReview() {
  const [state, setState] = useState<AdminModelSummary["state"]>("tested");
  const [revision, setRevision] = useState(0);
  const summary: AdminModelSummary = {
    state,
    model: `synthetic-${revision}`,
    connection: null,
    provider: null,
  };
  return (
    <main className="admin-workspace">
      <h1>Model readiness fixture</h1>
      <button onClick={() => setState("unconfigured")}>Set unconfigured</button>
      <button onClick={() => setState("tested")}>Set tested</button>
      <button onClick={() => setState("selected")}>Set selected</button>
      <button onClick={() => setRevision((current) => current + 1)}>
        Refresh metadata
      </button>
      <ModelSetupWorkspace
        locale={locale}
        status={{ chat: summary, embedding: summary }}
        chatConnectionView={null}
        embeddingConnectionView={null}
        chatView={
          <label>
            Chat fixture
            <input />
          </label>
        }
        embeddingView={
          <label>
            Finder fixture
            <input />
          </label>
        }
        selectionView={<button>Confirm fixture pair</button>}
      />
    </main>
  );
}

document.documentElement.lang = locale;
createRoot(document.getElementById("root")!).render(
  params.get("view") === "admin" ? (
    <AdminReview />
  ) : params.get("view") === "models" ? (
    <ModelReview />
  ) : (
    <VisitorApp />
  ),
);
