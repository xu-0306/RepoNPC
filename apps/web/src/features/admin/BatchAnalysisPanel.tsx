import { adminCopy, copyFor } from "../../i18n/adminChrome";
import { chromeLocale } from "../../i18n/languages";
import { useEffect, useState } from "react";

import type { LanguageTag as Locale } from "../../i18n/languages";
import { batchMutationResultUnknown } from "./batchMutationRecovery";
import {
  formatDuration,
  githubRateLimitDetail,
  githubRateLimitLabel,
  retryAfter,
} from "./githubRetry";

export type BatchPreflightStatus =
  | "idle"
  | "loading"
  | "ready"
  | "blocked"
  | "failed";

export type BatchRateBudgetStatus = "available" | "limited" | "exhausted";

export type BatchPreflightBlockerKind =
  | "provider_unavailable"
  | "rate_limited"
  | "github_unavailable"
  | "selection_changed"
  | "no_repositories"
  | "archived"
  | "empty_repository"
  | "not_found";

export interface BatchPreflightBlocker {
  kind: BatchPreflightBlockerKind;
  slug: string;
}

export interface BatchOperationError {
  scope: "preflight" | "batch" | "repository" | "batch_action";
  code: string;
  reason?: string;
  batchId?: string;
  slug?: string;
  retryAfterSeconds?: number;
  retryAt?: string;
  requestId?: string;
}

export interface BatchDurationEstimate {
  minimumSeconds: number;
  maximumSeconds: number;
  confidence: "low" | "medium" | "high";
}

export interface BatchPreflightPlan {
  selectionCount: number;
  cachedResultCount: number;
  rateBudget: BatchRateBudgetStatus;
  providerReady: boolean;
  effectiveConcurrency: number;
  serverConcurrency: number;
  maximumGenerationAttempts: number;
  estimatedDuration: BatchDurationEstimate | null;
  waiting?: { slugs: string[]; retryAfterSeconds?: number };
}

export type BatchPreflightState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; plan: BatchPreflightPlan }
  | {
      status: "blocked";
      blockers: readonly BatchPreflightBlocker[];
      retryAfterSeconds?: number;
    }
  | { status: "failed"; error: BatchOperationError };

export type BatchJobStatus =
  | "queued"
  | "running"
  | "paused"
  | "cancelling"
  | "cancelled"
  | "completed"
  | "completed_with_errors"
  | "failed";

export type BatchRepositoryStage =
  | "queued"
  | "resolving_commit"
  | "fetching_source"
  | "filtering"
  | "indexing"
  | "embedding"
  | "generating"
  | "validating"
  | "cleaning_up"
  | "failed"
  | "complete";

export type BatchRepositoryState =
  | "queued"
  | "active"
  | "waiting_rate_limit"
  | "needs_retry_confirmation"
  | "failed"
  | "cancelled"
  | "complete";

export interface BatchRepositoryItem {
  id: string;
  slug: string;
  stage: BatchRepositoryStage;
  state: BatchRepositoryState;
  retryable: boolean;
  reanalyzable: boolean;
  retryBlocker?:
    | "ATTEMPTS_EXHAUSTED"
    | "EXECUTION_BUDGET_EXHAUSTED"
    | "SUCCESSOR_EXISTS";
  supersededAt?: string;
  cachedResultAt?: string;
  cacheReused?: boolean;
  failureStage?: BatchRepositoryStage;
  executionElapsedSeconds?: number;
  executionBudgetSeconds?: number;
  generationAttemptCount?: number;
  error: BatchOperationError | null;
}

export interface BatchJobSnapshot {
  id: string;
  status: BatchJobStatus;
  items: readonly BatchRepositoryItem[];
}

export interface BatchProgressAnnouncement {
  processedItems: number;
  totalItems: number;
}

export interface BatchProgressState {
  totalItems: number;
  processedItems: number;
  successfulItems: number;
  activeItems: number;
  failedItems: number;
  attentionItems: number;
  cancelledItems: number;
  elapsedSeconds: number;
  overdue?: boolean;
  estimatedRemaining: BatchDurationEstimate | null;
  effectiveConcurrency: number | null;
  serverConcurrency: number | null;
  /**
   * The caller updates this compact snapshot on a throttled cadence. It is the
   * only aggregate value announced in the polite progress region.
   */
  announcement: BatchProgressAnnouncement | null;
}

export type BatchSseConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "complete"
  | "error";

export interface BatchSseState {
  connection: BatchSseConnectionState;
  reconnectAttempts: number;
  /** Retained by the client for Last-Event-ID, never rendered. */
  lastEventId: string | null;
}

export type BatchAction =
  | "pause"
  | "resume"
  | "cancel"
  | "retry"
  | "reanalyze"
  | "dismiss"
  | "clear-old"
  | "reconcile";

export interface BatchActionState {
  pending: BatchAction | null;
  error: BatchOperationError | null;
}

export interface BatchActionAvailability {
  pause: boolean;
  resume: boolean;
  cancel: boolean;
  retry: boolean;
}

export interface BatchAnalysisPanelProps {
  locale: Locale;
  preflightPending?: boolean;
  preflight: BatchPreflightState;
  job: BatchJobSnapshot | null;
  recovery: boolean;
  progress: BatchProgressState | null;
  stream: BatchSseState;
  actions: BatchActionState;
  onPause: (batchId: string) => void;
  onResume: (batchId: string) => void;
  onCancel: (batchId: string) => void;
  onRetry: (batchId: string) => void;
  onReanalyze: (batchId: string, itemId: string) => void;
  onReanalyzeCurrent?: (batchId: string, itemId: string) => void;
  onDismissRecovery: (batchId: string) => void;
  onClearOld?: () => void;
  clearOldResult?: number | null;
  onReconcile: (batchId: string) => void;
  onRetryPreflight: () => void;
}

type Copy = {
  eyebrow: string;
  title: string;
  description: string;
  preflightHeading: string;
  preflightIdle: string;
  preflightLoading: string;
  preflightReady: string;
  preflightForBatch: string;
  preflightExpired: string;
  preflightBlocked: string;
  preflightFailed: string;
  repositories: string;
  cachePrediction: string;
  rateBudget: string;
  provider: string;
  concurrency: string;
  maxGenerationAttempts: string;
  estimate: string;
  noEstimate: string;
  notReported: string;
  confidence: (confidence: BatchDurationEstimate["confidence"]) => string;
  blocker: (blocker: BatchPreflightBlocker) => string;
  rateStatus: (status: BatchRateBudgetStatus) => string;
  providerReady: string;
  providerUnavailable: string;
  batchHeading: string;
  noBatch: string;
  recoveryHeading: string;
  recoveryDescription: string;
  dismissRecovery: string;
  status: string;
  stream: string;
  streamState: (state: BatchSseState) => string;
  progress: string;
  progressSummary: (progress: BatchProgressState) => string;
  progressAnnouncement: (announcement: BatchProgressAnnouncement) => string;
  elapsed: string;
  remaining: string;
  effectiveConcurrency: string;
  serverConcurrency: string;
  completed: string;
  processed: string;
  failed: string;
  attention: string;
  cancelled: string;
  active: string;
  repositoryHeading: string;
  stage: string;
  activeTime: string;
  executionBudget: string;
  generationAttempts: string;
  actionHeading: string;
  pause: string;
  resume: string;
  cancel: string;
  retry: string;
  reanalyze: string;
  reanalyzeCurrent: string;
  retryPreflight: string;
  pauseUnavailable: string;
  resumeUnavailable: string;
  cancelUnavailable: string;
  retryUnavailable: string;
  noRetryItems: string;
  preflightUpdating: string;
  reanalyzeUnavailable: (
    blocker: BatchRepositoryItem["retryBlocker"],
  ) => string;
  actionPending: (action: BatchAction) => string;
  actionFailed: string;
  resultUnknown: string;
  checkStatus: string;
  recoveryFailure: (code: string) => string | null;
  repositoryFailed: string;
  repositoryErrorCode: string;
  repositoryErrorReason: string;
  failureStage: string;
  retryAfter: (seconds: number) => string;
  rateLimitDetail: (seconds?: number) => string;
  batchStatus: (status: BatchJobStatus) => string;
};

const COPY: Record<ReturnType<typeof chromeLocale>, Copy> = {
  "zh-TW": {
    eyebrow: "受控批次作業",
    title: "批次分析",
    description:
      "伺服器會依照容量與 GitHub 限制處理已確認的公開專案；進度不會揭露憑證、請求內容或來源資料。",
    preflightHeading: "分析前檢查",
    preflightIdle: "確認專案選擇後，即可建立分析前檢查。",
    preflightLoading:
      "正在檢查匿名 GitHub REST 配額、快取、容量與分析用的模型狀態。",
    preflightReady: "分析前檢查已完成，可以建立批次。",
    preflightForBatch: "這份檢查供目前批次使用。開始下一批時會自動重新檢查。",
    preflightExpired: "上次檢查已過期。按「開始批次分析」時會重新檢查。",
    preflightBlocked: "分析前檢查已封鎖；請先處理下列項目。",
    preflightFailed: "分析前檢查未完成。請重新檢查後再建立批次。",
    repositories: "已選專案",
    cachePrediction: "預測快取命中",
    rateBudget: "GitHub 配額",
    provider: "分析用的模型",
    concurrency: "同時分析的專案數",
    maxGenerationAttempts: "每個專案最多嘗試次數",
    estimate: "預估時間",
    noEstimate: "目前無法提供預估時間",
    notReported: "伺服器尚未回報",
    confidence: (confidence) =>
      ({ low: "信心低", medium: "信心中等", high: "信心高" })[confidence],
    blocker: ({ kind, slug }) =>
      ({
        provider_unavailable: "分析用的模型還沒準備好，無法開始分析。",
        rate_limited: `${githubRateLimitLabel("zh-TW")}。`,
        github_unavailable: "GitHub 暫時無法使用，請稍後重新檢查。",
        selection_changed: `${slug} 的選擇已變更，請重新檢查`,
        archived: `${slug} 已封存，無法分析`,
        not_found: `${slug} 不存在或無法存取`,
        empty_repository:
          "這個 GitHub repository 是空專案，沒有內容可以分析。請改選其他專案。",
        no_repositories: "請至少選擇一個公開專案。",
      })[kind],
    rateStatus: (status) =>
      ({ available: "可使用", limited: "暫時受限", exhausted: "已用盡" })[
        status
      ],
    providerReady: "已就緒",
    providerUnavailable: "尚未就緒",
    batchHeading: "批次進度",
    noBatch: "尚未建立分析批次。建立後，這裡會顯示可回復的伺服器端進度。",
    recoveryHeading: "可恢復的最近批次",
    recoveryDescription:
      "這是最近七天內仍有可重試或重新分析項目的批次。你可以繼續處理，或將它從維護清單中移除。",
    dismissRecovery: "不再顯示這個批次",
    status: "批次狀態",
    stream: "即時進度連線",
    streamState: (state) => {
      if (state.connection === "reconnecting") {
        return `正在重新連線即時進度（第 ${state.reconnectAttempts} 次）。`;
      }
      return {
        idle: "批次開始後會連接即時進度。",
        connecting: "正在連接即時進度。",
        connected: "即時進度已連接。",
        disconnected: "即時進度已中斷；畫面會以最新快照繼續顯示。",
        complete: "分析已結束；畫面顯示最終結果。",
        error: "即時進度暫時無法使用；畫面會以最新快照繼續顯示。",
        reconnecting: "",
      }[state.connection];
    },
    progress: "彙總進度",
    progressSummary: (progress) =>
      `已處理 ${progress.processedItems}/${progress.totalItems}；成功 ${progress.successfulItems}；進行中 ${progress.activeItems}；失敗 ${progress.failedItems}；待確認 ${progress.attentionItems}；已取消 ${progress.cancelledItems}。`,
    progressAnnouncement: (announcement) =>
      `批次進度：已處理 ${announcement.processedItems}/${announcement.totalItems}。`,
    elapsed: "已耗時間",
    remaining: "預估剩餘時間",
    effectiveConcurrency: "實際同時分析的專案數",
    serverConcurrency: "伺服器上限",
    completed: "已完成",
    processed: "已處理",
    failed: "失敗",
    attention: "待確認",
    cancelled: "已取消",
    active: "進行中",
    repositoryHeading: "各專案的進度",
    stage: "階段",
    activeTime: "有效執行時間",
    executionBudget: "安全上限",
    generationAttempts: "模型嘗試次數",
    actionHeading: "批次操作",
    pause: "暫停批次",
    resume: "繼續批次",
    cancel: "取消批次",
    retry: "重試所有可重試的專案",
    reanalyze: "重新分析此專案",
    reanalyzeCurrent: "使用目前模型重新分析",
    retryPreflight: "重新執行分析前檢查",
    pauseUnavailable: "只有執行中的批次可以暫停。",
    resumeUnavailable: "只有已暫停的批次可以繼續。",
    cancelUnavailable: "只有佇列中、執行中或已暫停的批次可以取消。",
    retryUnavailable: "請等候分析結束。結束後才能重試可重試的專案。",
    noRetryItems: "這一批沒有可重試的專案。",
    preflightUpdating: "正在處理分析，請稍候。",
    reanalyzeUnavailable: (blocker) =>
      blocker === "SUCCESSOR_EXISTS"
        ? "此項目已有後繼分析；請讀取該輪次，不要改寫來源紀錄。"
        : blocker === "ATTEMPTS_EXHAUSTED"
          ? "此專案本輪的模型嘗試次數已用盡；可建立新的受控分析輪次。"
          : "此專案本輪的有效執行時間已用盡；可建立新的受控分析輪次。",
    actionPending: (action) =>
      `正在${{ pause: "暫停", resume: "繼續", cancel: "取消", retry: "重試", reanalyze: "建立新一輪分析", dismiss: "隱藏恢復提示", "clear-old": "清理舊紀錄", reconcile: "核對" }[action]}批次。`,
    actionFailed: "批次操作未完成。請確認目前狀態後再試。",
    resultUnknown: "伺服器可能已接受操作，但目前無法確認結果。",
    checkStatus: "重新檢查批次狀態",
    recoveryFailure: (code) =>
      ({
        ANALYSIS_RETRY_NOT_AVAILABLE:
          "目前狀態不可同輪重試；請重新讀取，若額度已用盡則建立新一輪分析。",
        ANALYSIS_REANALYZE_NOT_AVAILABLE:
          "目前無法重新分析這個專案。請重新讀取分析狀態後再試。",
        ANALYSIS_SUCCESSOR_CONFLICT:
          "這個失敗項目已有後繼分析；請重新讀取目前批次。",
        ANALYSIS_SOURCE_STATE_CHANGED:
          "來源分析狀態已變更；請重新讀取後再選擇可恢復項目。",
        ANALYSIS_MODEL_SELECTION_STALE:
          "模型選擇已變更；請重新檢查目前模型並再次確認。",
        ANALYSIS_BATCH_ACTIVE:
          "已有另一個分析批次正在執行；請重新讀取目前批次，完成或取消後再試。",
        ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED:
          "本輪模型嘗試次數已用盡；原結果保持不變，請檢查後建立新的受控分析輪次。",
        ANALYSIS_EXECUTION_BUDGET_EXHAUSTED:
          "本輪有效執行時間已用盡；原結果保持不變，請檢查後建立新的受控分析輪次。",
        ANALYSIS_IDEMPOTENCY_CONFLICT:
          "這個操作識別碼已用於不同內容；請重新讀取目前狀態後再送出新操作。",
      })[code] ?? null,
    repositoryFailed: "此專案需要處理。",
    repositoryErrorCode: "錯誤代碼",
    repositoryErrorReason: "失敗原因",
    failureStage: "失敗階段",
    retryAfter: (seconds) => retryAfter(seconds, "zh-TW"),
    rateLimitDetail: (seconds) => githubRateLimitDetail("zh-TW", seconds),
    batchStatus: (status) => batchStatusLabel(status, "zh-TW"),
  },
  en: {
    eyebrow: "Bounded batch work",
    title: "Batch analysis",
    description:
      "The server processes confirmed public projects within capacity and GitHub limits. Progress never exposes credentials, request bodies, or source data.",
    preflightHeading: "Analysis preflight",
    preflightIdle: "Create a preflight after confirming the project selection.",
    preflightLoading:
      "Checking anonymous GitHub capacity, cache, and analysis model readiness.",
    preflightReady: "Preflight is complete. The batch can be created.",
    preflightForBatch:
      "This check applies to the current batch. Starting another batch runs a fresh check.",
    preflightExpired:
      "The last check expired. Start batch analysis to check again.",
    preflightBlocked: "Preflight is blocked. Resolve the items below first.",
    preflightFailed:
      "Preflight did not complete. Check status again before creating a batch.",
    repositories: "Selected projects",
    cachePrediction: "Predicted cache hits",
    rateBudget: "Anonymous GitHub REST budget",
    provider: "Analysis model",
    concurrency: "Projects analyzed at once",
    maxGenerationAttempts: "Most tries per project",
    estimate: "Estimated duration",
    noEstimate: "An estimate is not available yet",
    notReported: "Not reported by the server",
    confidence: (confidence) =>
      ({
        low: "Low confidence",
        medium: "Medium confidence",
        high: "High confidence",
      })[confidence],
    blocker: ({ kind, slug }) =>
      ({
        provider_unavailable:
          "The analysis model is not ready, so analysis cannot begin.",
        rate_limited: `${githubRateLimitLabel("en")}.`,
        github_unavailable:
          "GitHub is temporarily unavailable. Run preflight again later.",
        selection_changed: `${slug} selection changed. Run preflight again`,
        archived: `${slug} is archived and can't be analyzed`,
        not_found: `${slug} was not found or is inaccessible`,
        empty_repository:
          "This GitHub repository is an empty project, so there is nothing to analyze. Choose another project.",
        no_repositories: "Select at least one public project.",
      })[kind],
    rateStatus: (status) =>
      ({
        available: "Available",
        limited: "Temporarily limited",
        exhausted: "Exhausted",
      })[status],
    providerReady: "Ready",
    providerUnavailable: "Not ready",
    batchHeading: "Batch progress",
    noBatch:
      "No analysis batch has been created. Recoverable server-side progress will appear here after it starts.",
    recoveryHeading: "Recent recoverable batch",
    recoveryDescription:
      "This batch finished within the last seven days and still has items that can be retried or reanalyzed. Continue working on it, or remove it from the recovery list.",
    dismissRecovery: "Dismiss this batch",
    status: "Batch status",
    stream: "Live progress connection",
    streamState: (state) => {
      if (state.connection === "reconnecting") {
        return `Reconnecting live progress (attempt ${state.reconnectAttempts}).`;
      }
      return {
        idle: "Live progress will connect after the batch starts.",
        connecting: "Connecting live progress.",
        connected: "Live progress is connected.",
        disconnected:
          "Live progress disconnected; the latest snapshot remains visible.",
        complete: "Analysis has ended. The final snapshot is displayed.",
        error:
          "Live progress is temporarily unavailable; the latest snapshot remains visible.",
        reconnecting: "",
      }[state.connection];
    },
    progress: "Aggregate progress",
    progressSummary: (progress) =>
      `${progress.processedItems}/${progress.totalItems} processed; ${progress.successfulItems} succeeded; ${progress.activeItems} active; ${progress.failedItems} failed; ${progress.attentionItems} need confirmation; ${progress.cancelledItems} cancelled.`,
    progressAnnouncement: (announcement) =>
      `Batch progress: ${announcement.processedItems} of ${announcement.totalItems} processed.`,
    elapsed: "Elapsed",
    remaining: "Estimated remaining",
    effectiveConcurrency: "Projects analyzed at once (in effect)",
    serverConcurrency: "Server limit",
    completed: "Complete",
    processed: "Processed",
    failed: "Failed",
    attention: "Needs confirmation",
    cancelled: "Cancelled",
    active: "Active",
    repositoryHeading: "Project progress",
    stage: "Stage",
    activeTime: "Active execution",
    executionBudget: "Safety ceiling",
    generationAttempts: "Model attempts",
    actionHeading: "Batch controls",
    pause: "Pause batch",
    resume: "Resume batch",
    cancel: "Cancel batch",
    retry: "Retry all available projects",
    reanalyze: "Reanalyze this project",
    reanalyzeCurrent: "Reanalyze with current models",
    retryPreflight: "Run preflight again",
    pauseUnavailable: "Only a running batch can be paused.",
    resumeUnavailable: "Only a paused batch can be resumed.",
    cancelUnavailable:
      "Only a queued, running, or paused batch can be cancelled.",
    retryUnavailable:
      "Wait for analysis to finish. Then retry the projects that can be retried.",
    noRetryItems: "This batch has no projects that can be retried.",
    preflightUpdating: "Updating analysis; please wait.",
    reanalyzeUnavailable: (blocker) =>
      blocker === "SUCCESSOR_EXISTS"
        ? "This item already has a successor. Open that round instead of rewriting the source record."
        : blocker === "ATTEMPTS_EXHAUSTED"
          ? "This project's model attempts are exhausted for the current round. You can start a new bounded round."
          : "This project's active-time budget is exhausted for the current round. You can start a new bounded round.",
    actionPending: (action) =>
      `Batch ${{ pause: "pause", resume: "resume", cancel: "cancellation", retry: "retry", reanalyze: "successor analysis", dismiss: "dismissal", "clear-old": "cleanup", reconcile: "status check" }[action]} is in progress.`,
    actionFailed:
      "The batch action did not complete. Check the current status and try again.",
    resultUnknown:
      "The server may have accepted the operation, but its result is not confirmed yet.",
    checkStatus: "Check batch status",
    recoveryFailure: (code) =>
      ({
        ANALYSIS_RETRY_NOT_AVAILABLE:
          "This state cannot continue the same round. Reload it and create a successor if the budget is exhausted.",
        ANALYSIS_REANALYZE_NOT_AVAILABLE:
          "This project cannot be reanalyzed right now. Refresh the analysis status and try again.",
        ANALYSIS_SUCCESSOR_CONFLICT:
          "This failed item already has a successor. Reload the current batch instead.",
        ANALYSIS_SOURCE_STATE_CHANGED:
          "The source analysis changed. Reload it before selecting recoverable items again.",
        ANALYSIS_MODEL_SELECTION_STALE:
          "The model selection changed. Review the current models and confirm again.",
        ANALYSIS_BATCH_ACTIVE:
          "Another analysis batch is active. Reload the current batch, then finish or cancel it before retrying.",
        ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED:
          "This round exhausted its model attempts. Existing results are preserved; review them and start a bounded successor round.",
        ANALYSIS_EXECUTION_BUDGET_EXHAUSTED:
          "This round exhausted its active-time budget. Existing results are preserved; review them and start a bounded successor round.",
        ANALYSIS_IDEMPOTENCY_CONFLICT:
          "This operation identifier was already used for different content. Reload the current state before submitting a new operation.",
      })[code] ?? null,
    repositoryFailed: "This project needs attention.",
    repositoryErrorCode: "Error code",
    repositoryErrorReason: "Failure reason",
    failureStage: "Failure stage",
    retryAfter: (seconds) => retryAfter(seconds, "en"),
    rateLimitDetail: (seconds) => githubRateLimitDetail("en", seconds),
    batchStatus: (status) => batchStatusLabel(status, "en"),
  },
};

const VISUALLY_HIDDEN_STYLE = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: "1px",
} as const;

function batchActionAvailability(
  job: BatchJobSnapshot | null,
  actions: BatchActionState,
): BatchActionAvailability {
  if (!job) {
    return { pause: false, resume: false, cancel: false, retry: false };
  }
  if (batchMutationResultUnknown(actions)) {
    return { pause: false, resume: false, cancel: false, retry: false };
  }

  return {
    pause: job.status === "running" && actions.pending !== "pause",
    resume: job.status === "paused" && actions.pending !== "resume",
    cancel:
      ["queued", "running", "paused"].includes(job.status) &&
      actions.pending !== "cancel",
    retry:
      ["failed", "completed_with_errors"].includes(job.status) &&
      job.items.some((item) => item.retryable) &&
      actions.pending !== "retry",
  };
}

function isTerminalJob(status: BatchJobStatus): boolean {
  return ["cancelled", "completed", "completed_with_errors", "failed"].includes(
    status,
  );
}

export function BatchAnalysisPanel({
  locale,
  preflight,
  preflightPending = false,
  job,
  recovery,
  progress,
  stream,
  actions,
  onPause,
  onResume,
  onCancel,
  onRetry,
  onReanalyze,
  onReanalyzeCurrent,
  onDismissRecovery,
  onClearOld,
  clearOldResult,
  onReconcile,
  onRetryPreflight,
}: BatchAnalysisPanelProps) {
  const copy = adminCopy(locale, COPY);
  const availability = batchActionAvailability(job, actions);
  const activeJob = job !== null && !isTerminalJob(job.status);

  return (
    <section
      aria-labelledby="batch-analysis-heading"
      className="guided-onboarding__step batch-analysis-panel"
      data-batch-status={job?.status ?? "not_created"}
      lang={locale}
    >
      <header className="guided-onboarding__header">
        <p className="visually-hidden">{copy.eyebrow}</p>
        <h2 className="visually-hidden" id="batch-analysis-heading">
          {copy.title}
        </h2>
        <details className="p4-w1-batch-info">
          <summary>
            {copyFor(locale, "分析與隱私說明", "Analysis and privacy details")}
          </summary>
          <p>{copy.description}</p>
        </details>
      </header>

      <details
        className="p4-w1-preflight"
        open={
          Boolean(job && !activeJob) || (!job && preflight.status !== "ready")
        }
      >
        <summary>{copy.preflightHeading}</summary>
        <PreflightSummary
          canRetry={
            !activeJob &&
            !preflightPending &&
            actions.pending === null &&
            !batchMutationResultUnknown(actions)
          }
          job={job}
          retryUnavailable={
            activeJob
              ? copy.retryUnavailable
              : batchMutationResultUnknown(actions)
                ? copy.resultUnknown
                : copy.preflightUpdating
          }
          copy={copy}
          locale={locale}
          onRetry={onRetryPreflight}
          preflight={preflight}
        />
      </details>

      {actions.error &&
        (!actions.error.slug ||
          actions.error.code === "ANALYSIS_RESULT_UNKNOWN") && (
          <div
            className="guided-onboarding__error"
            role={actions.error.slug ? undefined : "alert"}
          >
            {!actions.error.slug && (
              <p>{operationErrorMessage(actions.error, locale)}</p>
            )}
            {actions.error.code === "ANALYSIS_RESULT_UNKNOWN" &&
              actions.error.batchId && (
                <button
                  disabled={actions.pending !== null}
                  onClick={() => onReconcile(actions.error?.batchId ?? "")}
                  type="button"
                >
                  {copy.checkStatus}
                </button>
              )}
          </div>
        )}

      <section aria-labelledby="batch-progress-heading">
        <h3 id="batch-progress-heading">{copy.batchHeading}</h3>
        {!job && <p role="status">{copy.noBatch}</p>}
        {job && (
          <>
            <div className="guided-onboarding__provider-status">
              <div>
                <h4>{copy.status}</h4>
                <p
                  aria-atomic="true"
                  aria-live="polite"
                  className="px-badge"
                  data-batch-status={job.status}
                  role="status"
                >
                  {copy.batchStatus(job.status)}
                </p>
              </div>
              <p aria-atomic="true" aria-live="polite" role="status">
                {copy.streamState(stream)}
              </p>
            </div>

            {progress ? (
              <ProgressSummary
                jobId={job.id}
                status={job.status}
                copy={copy}
                locale={locale}
                progress={progress}
              />
            ) : (
              <p aria-live="polite" role="status">
                {copy.progress}: {copy.noEstimate}
              </p>
            )}

            {recovery && (
              <section
                aria-labelledby="batch-recovery-heading"
                className="guided-onboarding__provider-status batch-analysis-panel__recovery"
              >
                <div>
                  <h4 id="batch-recovery-heading">{copy.recoveryHeading}</h4>
                  <p role="status">{copy.recoveryDescription}</p>
                </div>
                <div>
                  <button
                    aria-busy={actions.pending === "dismiss" || undefined}
                    disabled={
                      actions.pending !== null ||
                      batchMutationResultUnknown(actions)
                    }
                    onClick={() => onDismissRecovery(job.id)}
                    type="button"
                  >
                    {copy.dismissRecovery}
                  </button>
                  {actions.pending === "dismiss" && (
                    <p className="guided-onboarding__busy" role="status">
                      {copy.actionPending("dismiss")}
                    </p>
                  )}
                </div>
              </section>
            )}

            <BatchControls
              actions={actions}
              availability={availability}
              copy={copy}
              job={job}
              onCancel={onCancel}
              onPause={onPause}
              onResume={onResume}
              onRetry={onRetry}
            />

            <RepositoryList
              actions={actions}
              batchId={job.id}
              copy={copy}
              items={job.items}
              locale={locale}
              onReanalyze={onReanalyze}
              onReanalyzeCurrent={onReanalyzeCurrent}
            />
          </>
        )}
        {onClearOld && (
          <BatchCleanupAction
            actions={actions}
            locale={locale}
            onClearOld={onClearOld}
            result={clearOldResult}
          />
        )}
      </section>
    </section>
  );
}

export function BatchCleanupAction({
  actions,
  locale,
  onClearOld,
  result,
}: {
  actions: BatchActionState;
  locale: Locale;
  onClearOld: () => void;
  result?: number | null;
}) {
  return (
    <>
      <button
        aria-busy={actions.pending === "clear-old" || undefined}
        disabled={
          actions.pending !== null || batchMutationResultUnknown(actions)
        }
        onClick={onClearOld}
        type="button"
      >
        {copyFor(locale, "清理舊的分析紀錄", "Clear old analysis records")}
      </button>
      {result != null && (
        <p role="status">
          {copyFor(
            locale,
            `已排定清理 ${result} 個批次。`,
            `${result} batches scheduled for cleanup.`,
          )}
        </p>
      )}
    </>
  );
}

function PreflightSummary({
  copy,
  canRetry,
  locale,
  onRetry,
  preflight,
  job,
  retryUnavailable,
}: {
  copy: Copy;
  canRetry: boolean;
  locale: Locale;
  onRetry: () => void;
  preflight: BatchPreflightState;
  job: BatchJobSnapshot | null;
  retryUnavailable: string;
}) {
  return (
    <section
      aria-labelledby="batch-preflight-heading"
      className="guided-onboarding__provider-status batch-analysis-panel__preflight"
      data-preflight-status={preflight.status}
    >
      <h3 id="batch-preflight-heading">{copy.preflightHeading}</h3>
      {preflight.status === "idle" && !job && (
        <p role="status">{copy.preflightIdle}</p>
      )}
      {preflight.status === "loading" && (
        <p aria-live="polite" role="status">
          {copy.preflightLoading}
        </p>
      )}
      {preflight.status === "failed" && (
        <p className="guided-onboarding__error" role="alert">
          {operationErrorMessage(preflight.error, locale)}
        </p>
      )}
      {preflight.status === "blocked" && (
        <>
          <p role="status">{copy.preflightBlocked}</p>
          <ul>
            {preflight.blockers.map((blocker, index) => (
              <li key={`${blocker.kind}:${blocker.slug}:${index}`}>
                {blockerMessage(copy, blocker)}
                {blocker.kind === "rate_limited"
                  ? ` ${copy.rateLimitDetail(preflight.retryAfterSeconds)}`
                  : ""}
              </li>
            ))}
          </ul>
        </>
      )}
      {preflight.status === "ready" && (
        <>
          {preflight.plan.waiting && (
            <p role="status">
              {preflight.plan.waiting.slugs.join(", ")}:{" "}
              {githubRateLimitLabel(locale)}.{" "}
              {copy.rateLimitDetail(preflight.plan.waiting.retryAfterSeconds)}
            </p>
          )}
          <p className="guided-onboarding__confirmed" role="status">
            {job ? copy.preflightForBatch : copy.preflightReady}
          </p>
          <dl className="guided-onboarding__repository-meta">
            <dt>{copy.repositories}</dt>
            <dd>{preflight.plan.selectionCount}</dd>
            <dt>{copy.cachePrediction}</dt>
            <dd>{preflight.plan.cachedResultCount}</dd>
            <dt>{copy.rateBudget}</dt>
            <dd>{copy.rateStatus(preflight.plan.rateBudget)}</dd>
            <dt>{copy.provider}</dt>
            <dd>
              {preflight.plan.providerReady
                ? copy.providerReady
                : copy.providerUnavailable}
            </dd>
            <dt>{copy.concurrency}</dt>
            <dd>
              {preflight.plan.effectiveConcurrency}/
              {preflight.plan.serverConcurrency}
            </dd>
            <dt>{copy.maxGenerationAttempts}</dt>
            <dd>{preflight.plan.maximumGenerationAttempts}</dd>
            <dt>{copy.estimate}</dt>
            <dd>
              {preflight.plan.estimatedDuration
                ? `${formatDurationRange(preflight.plan.estimatedDuration, locale)} (${copy.confidence(preflight.plan.estimatedDuration.confidence)})`
                : copy.noEstimate}
            </dd>
          </dl>
        </>
      )}
      {((preflight.status === "failed" &&
        preflight.error.code !== "ANALYSIS_PLAN_STALE") ||
        preflight.status === "blocked" ||
        (preflight.status === "ready" &&
          (preflight.plan.waiting || !job || isTerminalJob(job.status)))) && (
        <PreflightRetryButton
          canRetry={canRetry}
          unavailable={retryUnavailable}
          copy={copy}
          onRetry={onRetry}
          retryAfterSeconds={
            preflight.status === "failed"
              ? preflight.error.retryAfterSeconds
              : preflight.status === "ready"
                ? preflight.plan.waiting?.retryAfterSeconds
                : preflight.retryAfterSeconds
          }
        />
      )}
    </section>
  );
}

function PreflightRetryButton({
  canRetry,
  copy,
  onRetry,
  retryAfterSeconds,
  unavailable,
}: {
  canRetry: boolean;
  copy: Copy;
  onRetry: () => void;
  retryAfterSeconds: number | undefined;
  unavailable: string;
}) {
  const [remaining, setRemaining] = useState(
    Math.max(0, retryAfterSeconds ?? 0),
  );

  useEffect(() => {
    const next = Math.max(0, retryAfterSeconds ?? 0);
    setRemaining(next);
    if (next === 0) return;
    const timer = window.setInterval(
      () => setRemaining((current) => Math.max(0, current - 1)),
      1_000,
    );
    return () => window.clearInterval(timer);
  }, [retryAfterSeconds]);

  return (
    <>
      <button
        aria-describedby={
          !canRetry ? "batch-preflight-retry-reason" : undefined
        }
        disabled={!canRetry || remaining > 0}
        onClick={onRetry}
        type="button"
      >
        {copy.retryPreflight}
        {remaining > 0 ? ` · ${copy.retryAfter(remaining)}` : ""}
      </button>
      {!canRetry && (
        <p
          id="batch-preflight-retry-reason"
          className="guided-onboarding__disabled-reason"
          role="status"
          aria-live="polite"
        >
          {unavailable}
        </p>
      )}
    </>
  );
}

function ProgressSummary({
  copy,
  locale,
  progress: reportedProgress,
  jobId,
  status,
}: {
  copy: Copy;
  locale: Locale;
  progress: BatchProgressState;
  jobId: string;
  status: BatchJobStatus;
}) {
  const [liveProgress, setLiveProgress] = useState(reportedProgress);
  useEffect(() => {
    setLiveProgress(reportedProgress);
    if (
      !reportedProgress ||
      !["queued", "running"].includes(status) ||
      reportedProgress.activeItems === 0
    )
      return;
    const started = Date.now();
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
      const estimate = reportedProgress.estimatedRemaining;
      const overdue = Boolean(
        reportedProgress.overdue ||
          (estimate && seconds > estimate.maximumSeconds),
      );
      setLiveProgress({
        ...reportedProgress,
        elapsedSeconds: reportedProgress.elapsedSeconds + seconds,
        overdue,
        estimatedRemaining:
          estimate && !overdue
            ? {
                ...estimate,
                minimumSeconds: Math.max(0, estimate.minimumSeconds - seconds),
                maximumSeconds: Math.max(0, estimate.maximumSeconds - seconds),
              }
            : null,
        announcement: null,
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [reportedProgress, jobId, status]);
  const progress = liveProgress ?? reportedProgress;
  return (
    <section
      aria-labelledby="batch-aggregate-progress-heading"
      className="guided-onboarding__progress batch-analysis-panel__progress"
    >
      <h4 id="batch-aggregate-progress-heading">{copy.progress}</h4>
      <p>{copy.progressSummary(progress)}</p>
      {progress.overdue && (
        <p role="status">
          {copyFor(
            locale,
            "比預期久。下方顯示目前階段，可繼續等候或暫停。",
            "Taking longer than expected. The current stage is shown below. You can wait or pause.",
          )}
        </p>
      )}
      <div
        className="px-progress"
        role="progressbar"
        aria-label={copy.progress}
        aria-valuemin={0}
        aria-valuemax={Math.max(progress.totalItems, 1)}
        aria-valuenow={progress.processedItems}
        style={
          {
            "--px-progress": `${(progress.processedItems / Math.max(progress.totalItems, 1)) * 100}%`,
          } as import("react").CSSProperties
        }
      />
      <p
        aria-atomic="true"
        aria-live="polite"
        className="visually-hidden"
        role="status"
        style={VISUALLY_HIDDEN_STYLE}
      >
        {progress.announcement
          ? copy.progressAnnouncement(progress.announcement)
          : ""}
      </p>
      <details className="p4-w1-progress-details">
        <summary>
          {copy.elapsed} / {copy.remaining}
        </summary>
        <dl className="guided-onboarding__repository-meta">
          <dt>{copy.elapsed}</dt>
          <dd>{formatDuration(progress.elapsedSeconds, locale)}</dd>
          <dt>{copy.remaining}</dt>
          <dd>
            {progress.estimatedRemaining
              ? formatDurationRange(progress.estimatedRemaining, locale)
              : copy.noEstimate}
          </dd>
          <dt>{copy.effectiveConcurrency}</dt>
          <dd>{progress.effectiveConcurrency ?? copy.notReported}</dd>
          <dt>{copy.serverConcurrency}</dt>
          <dd>{progress.serverConcurrency ?? copy.notReported}</dd>
          <dt>{copy.processed}</dt>
          <dd>{progress.processedItems}</dd>
          <dt>{copy.completed}</dt>
          <dd>{progress.successfulItems}</dd>
          <dt>{copy.active}</dt>
          <dd>{progress.activeItems}</dd>
          <dt>{copy.failed}</dt>
          <dd>{progress.failedItems}</dd>
          <dt>{copy.attention}</dt>
          <dd>{progress.attentionItems}</dd>
          <dt>{copy.cancelled}</dt>
          <dd>{progress.cancelledItems}</dd>
        </dl>
      </details>
    </section>
  );
}

function BatchControls({
  actions,
  availability,
  copy,
  job,
  onCancel,
  onPause,
  onResume,
  onRetry,
}: {
  actions: BatchActionState;
  availability: BatchActionAvailability;
  copy: Copy;
  job: BatchJobSnapshot;
  onCancel: (batchId: string) => void;
  onPause: (batchId: string) => void;
  onResume: (batchId: string) => void;
  onRetry: (batchId: string) => void;
}) {
  const controls: Array<{
    action: BatchAction;
    label: string;
    available: boolean;
    unavailable: string;
    onClick: () => void;
  }> = [
    {
      action: "pause",
      label: copy.pause,
      available: availability.pause,
      unavailable: copy.pauseUnavailable,
      onClick: () => onPause(job.id),
    },
    {
      action: "resume",
      label: copy.resume,
      available: availability.resume,
      unavailable: copy.resumeUnavailable,
      onClick: () => onResume(job.id),
    },
    {
      action: "cancel",
      label: copy.cancel,
      available: availability.cancel,
      unavailable: copy.cancelUnavailable,
      onClick: () => onCancel(job.id),
    },
    {
      action: "retry",
      label: copy.retry,
      available: availability.retry,
      unavailable: batchMutationResultUnknown(actions)
        ? copy.resultUnknown
        : actions.pending === "retry"
          ? copy.actionPending("retry")
          : isTerminalJob(job.status)
            ? copy.noRetryItems
            : copy.retryUnavailable,
      onClick: () => onRetry(job.id),
    },
  ];

  return (
    <section
      aria-labelledby="batch-controls-heading"
      className="guided-onboarding__analysis-action batch-analysis-panel__controls"
    >
      <h4 id="batch-controls-heading">{copy.actionHeading}</h4>
      {controls.map((control) => {
        const pending = actions.pending === control.action;
        const reasonId = `batch-${control.action}-reason`;
        const disabled = !control.available;
        return (
          <div key={control.action}>
            <button
              aria-busy={pending || undefined}
              aria-describedby={disabled ? reasonId : undefined}
              disabled={disabled}
              onClick={control.onClick}
              type="button"
            >
              {control.label}
            </button>
            {pending && (
              <p className="guided-onboarding__busy" role="status">
                {copy.actionPending(control.action)}
              </p>
            )}
            {disabled && (
              <p className="guided-onboarding__disabled-reason" id={reasonId}>
                {control.unavailable}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}

function RepositoryList({
  actions,
  batchId,
  copy,
  items,
  locale,
  onReanalyze,
  onReanalyzeCurrent,
}: {
  actions: BatchActionState;
  batchId: string;
  copy: Copy;
  items: readonly BatchRepositoryItem[];
  locale: Locale;
  onReanalyze: (batchId: string, itemId: string) => void;
  onReanalyzeCurrent?: (batchId: string, itemId: string) => void;
}) {
  return (
    <section aria-labelledby="batch-repository-progress-heading">
      <h4 id="batch-repository-progress-heading">{copy.repositoryHeading}</h4>
      <ul>
        {items.map((item) => {
          const itemId = item.slug.replaceAll(/[^a-zA-Z0-9_-]+/g, "-");
          return (
            <li
              aria-labelledby={`batch-repository-${itemId}`}
              className="guided-onboarding__repository"
              data-repository-state={item.state}
              key={item.slug}
            >
              <div className="guided-onboarding__repository-header">
                <h5 id={`batch-repository-${itemId}`}>{item.slug}</h5>
                <p className="px-badge">
                  {item.supersededAt
                    ? copyFor(
                        locale,
                        "已由較新的分析取代",
                        "Replaced by a newer attempt",
                      )
                    : repositoryStateLabel(item, locale)}
                </p>
              </div>
              <dl className="guided-onboarding__repository-meta">
                <dt>{copy.stage}</dt>
                <dd>{repositoryStageLabel(item.stage, locale)}</dd>
                {item.supersededAt && (
                  <>
                    <dt>{copyFor(locale, "取代時間", "Replacement time")}</dt>
                    <dd>
                      <time dateTime={item.supersededAt}>
                        {new Date(item.supersededAt).toLocaleString(locale)}
                      </time>
                    </dd>
                  </>
                )}
                {item.cacheReused && (
                  <>
                    <dt>
                      {copyFor(
                        locale,
                        "沿用上次的分析結果",
                        "Reused the previous analysis result",
                      )}
                    </dt>
                    <dd>
                      {item.cachedResultAt && (
                        <time dateTime={item.cachedResultAt}>
                          {new Date(item.cachedResultAt).toLocaleString(locale)}
                        </time>
                      )}
                    </dd>
                  </>
                )}
                {!item.cacheReused &&
                  typeof item.executionElapsedSeconds === "number" && (
                    <>
                      <dt>{copy.activeTime}</dt>
                      <dd>
                        {formatDuration(item.executionElapsedSeconds, locale)}
                      </dd>
                    </>
                  )}
                {typeof item.executionBudgetSeconds === "number" && (
                  <>
                    <dt>{copy.executionBudget}</dt>
                    <dd>
                      {formatDuration(item.executionBudgetSeconds, locale)}
                    </dd>
                  </>
                )}
                {!item.cacheReused &&
                  typeof item.generationAttemptCount === "number" && (
                    <>
                      <dt>{copy.generationAttempts}</dt>
                      <dd>{item.generationAttemptCount}</dd>
                    </>
                  )}
              </dl>
              {item.error && (
                <div className="guided-onboarding__disabled-reason">
                  <p>
                    {!item.supersededAt && <>{copy.repositoryFailed} </>}
                    {repositoryErrorMessage(item.error, locale)}
                    {item.error.code === "GITHUB_RATE_LIMITED"
                      ? ` ${copy.rateLimitDetail(item.error.retryAfterSeconds)}`
                      : item.error.retryAfterSeconds
                        ? ` ${copy.retryAfter(item.error.retryAfterSeconds)}`
                        : ""}
                  </p>
                  {item.error.code !== "EMPTY_REPOSITORY" && (
                    <dl className="guided-onboarding__repository-meta">
                      <dt>{copy.repositoryErrorCode}</dt>
                      <dd>{safeRepositoryErrorCode(item.error.code)}</dd>
                      {safeRepositoryErrorReason(item.error.reason) && (
                        <>
                          <dt>{copy.repositoryErrorReason}</dt>
                          <dd>
                            {safeRepositoryErrorReason(item.error.reason)}
                          </dd>
                        </>
                      )}
                      {item.failureStage && (
                        <>
                          <dt>{copy.failureStage}</dt>
                          <dd>
                            {repositoryStageLabel(item.failureStage, locale)}
                          </dd>
                        </>
                      )}
                    </dl>
                  )}
                </div>
              )}
              {item.reanalyzable && (
                <div className="guided-onboarding__analysis-action">
                  <p className="guided-onboarding__disabled-reason">
                    {copy.reanalyzeUnavailable(item.retryBlocker)}
                  </p>
                  <button
                    aria-busy={actions.pending === "reanalyze" || undefined}
                    disabled={
                      actions.pending !== null ||
                      batchMutationResultUnknown(actions)
                    }
                    onClick={() => onReanalyze(batchId, item.id)}
                    type="button"
                  >
                    {copy.reanalyze}
                  </button>
                  {onReanalyzeCurrent && (
                    <button
                      aria-busy={actions.pending === "reanalyze" || undefined}
                      disabled={
                        actions.pending !== null ||
                        batchMutationResultUnknown(actions)
                      }
                      onClick={() => onReanalyzeCurrent(batchId, item.id)}
                      type="button"
                    >
                      {copy.reanalyzeCurrent}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const REPOSITORY_ERROR_CODES = new Set([
  "ANALYSIS_FAILED",
  "ANALYSIS_TIMEOUT",
  "ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED",
  "ARCHIVE_TOO_LARGE",
  "ARCHIVE_INVALID",
  "ARCHIVE_UNSAFE",
  "CANCELLED",
  "CONCURRENCY_LIMIT",
  "CONFIG_INVALID",
  "GENERATION_DISPATCHED_INTERRUPTED",
  "GITHUB_ERROR",
  "EMPTY_REPOSITORY",
  "GITHUB_TIMEOUT",
  "GITHUB_RATE_LIMITED",
  "MODEL_UNAVAILABLE",
  "NOT_FOUND",
  "PROVIDER_ERROR",
  "PROVIDER_TIMEOUT",
  "RATE_LIMITED",
  "SERVICE_NOT_READY",
  "VALIDATION_ERROR",
]);

const REPOSITORY_ERROR_REASONS = new Set([
  "NO_ELIGIBLE_CONTENT",
  "PROVIDER_OUTPUT_SCHEMA_INVALID",
  "PROVIDER_OUTPUT_LIMIT_REACHED",
  "PROVIDER_CONTEXT_OVERFLOW",
  "PROVIDER_EVIDENCE_ID_INVALID",
  "PROVIDER_PERSONAL_INFERENCE_REJECTED",
]);

function safeRepositoryErrorCode(code: string): string {
  return REPOSITORY_ERROR_CODES.has(code) ? code : "ANALYSIS_FAILED";
}

function safeRepositoryErrorReason(reason: string | undefined): string | null {
  return reason && REPOSITORY_ERROR_REASONS.has(reason) ? reason : null;
}

export function repositoryErrorMessage(
  error: BatchOperationError,
  locale: Locale,
): string {
  const reason =
    safeRepositoryErrorReason(error.reason) ??
    safeRepositoryErrorReason(error.code);
  const reasonMessages: Record<
    ReturnType<typeof chromeLocale>,
    Record<string, string>
  > = {
    "zh-TW": {
      NO_ELIGIBLE_CONTENT:
        "找不到符合收錄規則的可分析來源檔案；請調整 include/exclude 後重新分析。",
      PROVIDER_OUTPUT_SCHEMA_INVALID:
        "模型回覆沒有通過輸出檢查（格式或語言不一致），結果未被採用；可直接重新分析。",
      PROVIDER_OUTPUT_LIMIT_REACHED:
        "模型因輸出 token 上限停止，分析尚未完成；請檢查分析上限與模型容量後重試，或繼續手動編輯。",
      PROVIDER_CONTEXT_OVERFLOW:
        "專案內容超過模型可處理的範圍。請減少分析檔案，或改用其他模型。你的輸入已保留。",
      PROVIDER_EVIDENCE_ID_INVALID:
        "聊天模型引用了本次未提供的證據 ID；結果已被安全驗證拒絕。",
      PROVIDER_PERSONAL_INFERENCE_REJECTED:
        "分析結果包含未經你確認的個人貢獻。請重試這個專案。",
    },
    en: {
      NO_ELIGIBLE_CONTENT:
        "No analyzable source matched the include/exclude rules. Adjust the rules and run analysis again.",
      PROVIDER_OUTPUT_SCHEMA_INVALID:
        "The model reply did not pass output checks (format or language mismatch). The result was not used; you can run re-analysis directly.",
      PROVIDER_OUTPUT_LIMIT_REACHED:
        "The model stopped at its output token limit before analysis completed. Check the analysis limit and model capacity, then retry or continue editing manually.",
      PROVIDER_CONTEXT_OVERFLOW:
        "The project content exceeds what this model can read. Analyze fewer files or choose another model. Your input is kept.",
      PROVIDER_EVIDENCE_ID_INVALID:
        "The chat model cited an evidence ID that was not supplied for this analysis, so validation rejected the result.",
      PROVIDER_PERSONAL_INFERENCE_REJECTED:
        "The analysis included a claim about your contribution that you haven’t confirmed. Retry this project.",
    },
  };
  if (reason) return adminCopy(locale, reasonMessages)[reason];

  const code = safeRepositoryErrorCode(error.code);
  const codeMessages: Record<
    ReturnType<typeof chromeLocale>,
    Record<string, string>
  > = {
    "zh-TW": {
      CONFIG_INVALID: "來源、索引或模型 context 設定無法支援此次分析。",
      PROVIDER_ERROR: "聊天模型呼叫或回傳內容驗證失敗。",
      PROVIDER_TIMEOUT: "模型服務在此階段的無活動期限內沒有回應。",
      ANALYSIS_TIMEOUT: "此專案已達整體分析安全上限。",
      ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED:
        "此專案本輪可用的模型嘗試次數已用盡。",
      ARCHIVE_TOO_LARGE:
        "Repository 封存檔超過目前設定的總大小或項目數安全上限。",
      ARCHIVE_INVALID: "GitHub 回傳的專案封存檔無法解析。",
      ARCHIVE_UNSAFE: "Repository 封存檔包含不安全的路徑或項目類型。",
      MODEL_UNAVAILABLE: "分析所需的模型目前無法使用。",
      GITHUB_ERROR: "無法從 GitHub 取得此專案。",
      EMPTY_REPOSITORY:
        "這個 GitHub repository 是空專案，沒有內容可以分析。請改選其他專案。",
      GITHUB_TIMEOUT: "GitHub 在設定的無活動期限內沒有傳回資料。",
      GITHUB_RATE_LIMITED: "GitHub 目前限制新的請求。",
      RATE_LIMITED: "模型服務目前限制新的請求。",
      CONCURRENCY_LIMIT: "分析並行容量目前已滿。",
      SERVICE_NOT_READY: "分析服務尚未就緒。",
      NOT_FOUND: "此專案不存在或目前無法存取。",
      VALIDATION_ERROR: "分析輸入未通過驗證。",
      GENERATION_DISPATCHED_INTERRUPTED:
        "聊天模型請求送出後中斷，需要明確確認才能重試。",
      CANCELLED: "此項分析已取消。",
      ANALYSIS_FAILED: "分析未完成；請依錯誤代碼檢查設定後重試。",
    },
    en: {
      CONFIG_INVALID:
        "The source, index, or model context configuration cannot support this analysis.",
      PROVIDER_ERROR:
        "The chat-model request or returned content failed validation.",
      PROVIDER_TIMEOUT:
        "The model service did not respond within this stage's inactivity timeout.",
      ANALYSIS_TIMEOUT:
        "This project reached the overall analysis safety ceiling.",
      ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED:
        "This project exhausted its model attempts for the current round.",
      ARCHIVE_TOO_LARGE:
        "The project archive exceeded the configured total-size or entry-count safety ceiling.",
      ARCHIVE_INVALID:
        "The project archive returned by GitHub could not be parsed.",
      ARCHIVE_UNSAFE:
        "The project archive contains an unsafe path or entry type.",
      MODEL_UNAVAILABLE:
        "A model required for analysis is currently unavailable.",
      GITHUB_ERROR: "RepoNPC could not retrieve this project from GitHub.",
      EMPTY_REPOSITORY:
        "This GitHub repository is an empty project, so there is nothing to analyze. Choose another project.",
      GITHUB_TIMEOUT:
        "GitHub returned no data within the configured inactivity timeout.",
      GITHUB_RATE_LIMITED: "GitHub is currently limiting new requests.",
      RATE_LIMITED: "The model service is currently limiting new requests.",
      CONCURRENCY_LIMIT: "Analysis concurrency is currently full.",
      SERVICE_NOT_READY: "The analysis service is not ready.",
      NOT_FOUND: "This project does not exist or is currently inaccessible.",
      VALIDATION_ERROR: "The analysis input did not pass validation.",
      GENERATION_DISPATCHED_INTERRUPTED:
        "The chat-model request was interrupted after dispatch and requires explicit confirmation before retrying.",
      CANCELLED: "This analysis item was cancelled.",
      ANALYSIS_FAILED:
        "Analysis did not complete. Check the error code and settings, then try again.",
    },
  };
  return (
    adminCopy(locale, codeMessages)[code] ??
    adminCopy(locale, codeMessages).ANALYSIS_FAILED
  );
}

function blockerMessage(
  copy: Copy,
  blocker: Parameters<Copy["blocker"]>[0],
): string {
  const message = copy.blocker({ ...blocker, slug: "" });
  return ["selection_changed", "archived", "not_found"].includes(blocker.kind)
    ? blocker.slug + message
    : message;
}

export function operationErrorMessage(
  error: BatchOperationError,
  locale: Locale,
): string {
  const copy = adminCopy(locale, COPY);
  if (error.code === "ANALYSIS_PLAN_STALE") return copy.preflightExpired;
  const retry = error.retryAfterSeconds
    ? ` ${copy.retryAfter(error.retryAfterSeconds)}`
    : "";
  const requestId =
    error.requestId &&
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(error.requestId)
      ? error.requestId
      : null;
  const withRequestId = (message: string) =>
    requestId ? `${message} (${requestId})` : message;
  if (error.code === "ANALYSIS_RESULT_UNKNOWN") {
    return copy.resultUnknown;
  }
  if (error.code === "EMPTY_REPOSITORY") {
    return copy.blocker({
      kind: "empty_repository",
      slug: error.slug ?? "github",
    });
  }
  if (error.code === "RATE_LIMITED" || error.code === "GITHUB_RATE_LIMITED") {
    return withRequestId(
      `${copy.blocker({ kind: "rate_limited", slug: error.slug ?? "github" })} ${copy.rateLimitDetail(error.retryAfterSeconds)}`,
    );
  }
  if (error.scope === "preflight") {
    return withRequestId(`${copy.preflightFailed}${retry}`);
  }
  if (error.code === "MODEL_UNAVAILABLE" || error.code === "PROVIDER_TIMEOUT") {
    return withRequestId(
      `${copy.blocker({ kind: "provider_unavailable", slug: error.slug ?? "provider" })}${retry}`,
    );
  }
  const recovery = copy.recoveryFailure(error.code);
  if (recovery) return withRequestId(`${recovery}${retry}`);
  if (error.scope === "repository")
    return withRequestId(`${repositoryErrorMessage(error, locale)}${retry}`);
  return withRequestId(`${copy.actionFailed}${retry}`);
}

function batchStatusLabel(status: BatchJobStatus, locale: Locale): string {
  const labels: Record<
    ReturnType<typeof chromeLocale>,
    Record<BatchJobStatus, string>
  > = {
    "zh-TW": {
      queued: "等待處理",
      running: "執行中",
      paused: "已暫停",
      cancelling: "取消中",
      cancelled: "已取消",
      completed: "已完成",
      completed_with_errors: "部分完成",
      failed: "未完成",
    },
    en: {
      queued: "Queued",
      running: "Running",
      paused: "Paused",
      cancelling: "Cancelling",
      cancelled: "Cancelled",
      completed: "Completed",
      completed_with_errors: "Completed with errors",
      failed: "Failed",
    },
  };
  return adminCopy(locale, labels)[status];
}

function repositoryStageLabel(
  stage: BatchRepositoryStage,
  locale: Locale,
): string {
  const labels: Record<
    ReturnType<typeof chromeLocale>,
    Record<BatchRepositoryStage, string>
  > = {
    "zh-TW": {
      queued: "等待處理",
      resolving_commit: "解析固定 commit",
      fetching_source: "取得來源",
      filtering: "篩選內容",
      indexing: "建立索引",
      embedding: "建立 embeddings",
      generating: "產生分析",
      validating: "驗證結果",
      cleaning_up: "清除暫存資料",
      failed: "分析未完成",
      complete: "已完成",
    },
    en: {
      queued: "Queued",
      resolving_commit: "Resolving immutable commit",
      fetching_source: "Fetching source",
      filtering: "Filtering content",
      indexing: "Indexing",
      embedding: "Embedding",
      generating: "Generating analysis",
      validating: "Validating result",
      cleaning_up: "Cleaning up staging",
      failed: "Analysis failed",
      complete: "Complete",
    },
  };
  return adminCopy(locale, labels)[stage];
}

function repositoryStateLabel(
  item: BatchRepositoryItem,
  locale: Locale,
): string {
  if (item.state === "active") {
    return repositoryStageLabel(item.stage, locale);
  }
  const labels: Record<
    ReturnType<typeof chromeLocale>,
    Record<Exclude<BatchRepositoryState, "active">, string>
  > = {
    "zh-TW": {
      queued: "等待處理",
      waiting_rate_limit: "等待 GitHub 配額",
      needs_retry_confirmation: "需要明確確認重試",
      failed: "需要處理",
      cancelled: "已取消",
      complete: "已完成",
    },
    en: {
      queued: "Queued",
      waiting_rate_limit: "Waiting for GitHub capacity",
      needs_retry_confirmation: "Needs explicit retry confirmation",
      failed: "Needs attention",
      cancelled: "Cancelled",
      complete: "Complete",
    },
  };
  return adminCopy(locale, labels)[item.state];
}

function formatDurationRange(
  estimate: BatchDurationEstimate,
  locale: Locale,
): string {
  return `${formatDuration(estimate.minimumSeconds, locale)}–${formatDuration(estimate.maximumSeconds, locale)}`;
}
