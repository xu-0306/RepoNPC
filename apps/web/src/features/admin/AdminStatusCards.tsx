import { adminCopy } from "../../i18n/adminChrome";
import { chromeLocale } from "../../i18n/languages";
import type { CSSProperties } from "react";
import "../../p4-w4.css";

import type { LanguageTag as Locale } from "../../i18n/languages";
import {
  onboardingProgress,
  type GuidedOnboardingState,
} from "./guidedOnboarding";
import { formatBundleDisplay } from "./bundleDisplay";
import { ModelBrandIcon, type ModelProvider } from "./ModelBrandIcon";

export type AdminModelState =
  | "unconfigured"
  | "testing"
  | "tested"
  | "selected"
  | "unavailable";

export interface AdminModelSummary {
  model: string | null;
  connection: string | null;
  provider: ModelProvider | "builtin_onnx" | null;
  state: AdminModelState;
}

export interface AdminWorkspaceStatus {
  chat: AdminModelSummary;
  embedding: AdminModelSummary;
  publicBundleId: string | null;
}

interface Props {
  locale: Locale;
  state: GuidedOnboardingState;
  status: AdminWorkspaceStatus;
}

// eslint-disable-next-line react-refresh/only-export-components -- shared read-only status labels
export const ADMIN_MODEL_STATES = {
  "zh-TW": {
    unconfigured: "尚未設定",
    testing: "正在處理",
    tested: "已測試",
    selected: "已選用",
    unavailable: "目前無法使用",
  },
  en: {
    unconfigured: "Not configured",
    testing: "Working",
    tested: "Tested",
    selected: "Selected",
    unavailable: "Unavailable",
  },
} as const;

const COPY = {
  "zh-TW": {
    heading: "工作區狀態",
    progress: "設定進度",
    aiProgress: "AI 輔助設定進度",
    manualProgress: "手動設定進度",
    projects: "已選專案",
    chat: "分析與回答模型",
    embedding: "找專案內容的模型",
    publicSite: "訪客資料",
    notStarted: "尚未開始",
    current: (current: number, total: number) =>
      `目前第 ${current} 步，共 ${total} 步`,
    completed: (completed: number, total: number) =>
      `已完成 ${completed}/${total}`,
    projectCount: (count: number) => `${count} 個專案`,
    confirmed: "清單已確認",
    unconfirmed: "尚未確認清單",
    publicReady: "資料版本已啟用",
    publicPending: "尚未就緒",
    connection: (value: string) => `連線：${value}`,
    notSelectedDetail: "尚未選用",
    modelStates: ADMIN_MODEL_STATES["zh-TW"],
  },
  en: {
    heading: "Workspace status",
    progress: "Setup progress",
    aiProgress: "AI-assisted setup progress",
    manualProgress: "Manual setup progress",
    projects: "Selected projects",
    chat: "Analysis and chat",
    embedding: "Content finder",
    publicSite: "Visitor content",
    notStarted: "Not started",
    current: (current: number, total: number) => `Step ${current} of ${total}`,
    completed: (completed: number, total: number) =>
      `${completed}/${total} complete`,
    projectCount: (count: number) => `${count} projects`,
    confirmed: "Selection confirmed",
    unconfirmed: "Selection not confirmed",
    publicReady: "Content version is active",
    publicPending: "Not ready yet",
    connection: (value: string) => `Connection: ${value}`,
    notSelectedDetail: "Not selected",
    modelStates: ADMIN_MODEL_STATES["en"],
  },
} as const;

export function AdminStatusCards({ locale, state, status }: Props) {
  const copy = adminCopy(locale, COPY);
  const progress = onboardingProgress(state);
  const selected = state.repositories.filter(
    (repository) => repository.selected,
  ).length;
  const publicBundle = status.publicBundleId
    ? formatBundleDisplay(status.publicBundleId, locale)
    : null;
  const progressStyle = {
    "--admin-progress": `${Math.round(
      (progress.completed / progress.total) * 360,
    )}deg`,
  } as CSSProperties;

  return (
    <details className="admin-status-overview">
      <summary>
        {copy.heading} · {copy.projectCount(selected)} ·{" "}
        {state.route === "manual" ? copy.manualProgress : copy.aiProgress} ·{" "}
        {copy.completed(progress.completed, progress.total)}
      </summary>
      <section
        aria-labelledby="admin-status-cards-heading"
        className="admin-status-cards"
      >
        <h2 className="visually-hidden" id="admin-status-cards-heading">
          {copy.heading}
        </h2>
        <div className="admin-status-card admin-status-card--progress">
          <StatusIcon kind="progress" />
          <span
            aria-hidden="true"
            className="admin-status-card__progress-ring"
            style={progressStyle}
          >
            {progress.completed}/{progress.total}
          </span>
          <StatusCopy
            detail={
              progress.current > 0
                ? copy.current(progress.current, progress.total)
                : copy.notStarted
            }
            label={copy.progress}
            value={copy.completed(progress.completed, progress.total)}
          />
        </div>
        <div className="admin-status-card">
          <StatusIcon kind="projects" />
          <StatusCopy
            detail={
              state.selectionConfirmed ? copy.confirmed : copy.unconfirmed
            }
            label={copy.projects}
            value={copy.projectCount(selected)}
          />
        </div>
        <ModelStatusCard
          copy={copy}
          icon="chat"
          label={copy.chat}
          summary={status.chat}
        />
        <ModelStatusCard
          copy={copy}
          icon="search"
          label={copy.embedding}
          summary={status.embedding}
        />
        <div className="admin-status-card">
          <StatusIcon kind="public" />
          <StatusCopy
            detail={publicBundle?.label ?? ""}
            detailIso={publicBundle?.iso ?? undefined}
            detailTitle={publicBundle?.formatted ? publicBundle.raw : undefined}
            label={copy.publicSite}
            value={
              status.publicBundleId ? copy.publicReady : copy.publicPending
            }
          />
        </div>
      </section>
    </details>
  );
}

function ModelStatusCard({
  copy,
  icon,
  label,
  summary,
}: {
  copy: (typeof COPY)[ReturnType<typeof chromeLocale>];
  icon: "chat" | "search";
  label: string;
  summary: AdminModelSummary;
}) {
  const detailParts = [
    summary.connection ? copy.connection("") + summary.connection : "",
    summary.state === "tested" ? copy.notSelectedDetail : "",
  ].filter(Boolean);
  return (
    <div className="admin-status-card">
      <ModelBrandIcon
        fallback={<StatusIcon kind={icon} />}
        modelId={summary.model}
        provider={summary.provider}
      />
      <StatusCopy
        detail={detailParts.join(" · ")}
        label={label}
        value={summary.model ?? copy.modelStates[summary.state]}
      />
      {summary.model && (
        <span
          className={`admin-status-card__badge admin-status-card__badge--${summary.state}`}
        >
          {copy.modelStates[summary.state]}
        </span>
      )}
    </div>
  );
}

function StatusCopy({
  label,
  value,
  detail,
  detailIso,
  detailTitle,
}: {
  label: string;
  value: string;
  detail: string;
  detailIso?: string;
  detailTitle?: string;
}) {
  return (
    <span className="admin-status-card__copy">
      <span className="admin-status-card__label">{label}</span>
      <strong>{value}</strong>
      {detail &&
        (detailIso ? (
          <time
            className="admin-status-card__detail"
            dateTime={detailIso}
            title={detailTitle}
          >
            {detail}
          </time>
        ) : (
          <span className="admin-status-card__detail" title={detailTitle}>
            {detail}
          </span>
        ))}
    </span>
  );
}

function StatusIcon({
  kind,
}: {
  kind: "progress" | "projects" | "chat" | "search" | "public";
}) {
  const paths = {
    progress: <path d="M12 5v7l4 2M4.9 5.1a10 10 0 1 0 2-1.5" />,
    projects: <path d="M3 6.5h6l2 2h10v10.5H3z" />,
    chat: <path d="M4 5h16v11H9l-5 4zm4 5h.01M12 10h.01M16 10h.01" />,
    search: (
      <path d="m20 20-4.5-4.5M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13Z" />
    ),
    public: <path d="M4 5h16v14H4zm0 4h16M8 5v4m4-4v4" />,
  } as const;
  return (
    <svg
      aria-hidden="true"
      className="admin-status-card__icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <g
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      >
        {paths[kind]}
      </g>
    </svg>
  );
}
