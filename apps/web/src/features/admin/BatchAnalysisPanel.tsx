import { adminCopy, adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale } from "../../i18n/languages";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import type { LanguageTag as Locale } from "../../i18n/languages";
import { batchMutationResultUnknown } from "./batchMutationRecovery";
import { activeAnalysisHeading } from "./guidedOnboarding";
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
  reportedAt: number;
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
  cleanup?: ReactNode;
  onPause: (batchId: string) => void;
  onResume: (batchId: string) => void;
  onCancel: (batchId: string) => void;
  onRetry: (batchId: string) => void;
  onReanalyze: (batchId: string, itemId: string) => void;
  onReanalyzeCurrent?: (batchId: string, itemId: string) => void;
  onDismissRecovery: (batchId: string) => void;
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
  detailsHeading: string;
  calmWait: string;
  cleanupNote: string;
  pause: string;
  resume: string;
  cancel: string;
  retry: string;
  reanalyze: string;
  reanalyzeCurrent: string;
  retryPreflight: string;
  retryUnavailable: string;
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
    eyebrow: "專案分析",
    title: "批次分析",
    description:
      "只會分析你已確認的公開專案，並遵守 GitHub 和系統的使用上限。進度不會顯示登入資料、金鑰、送去分析的內容或專案檔案。",
    preflightHeading: "分析前檢查",
    preflightIdle: "確認選好的專案後，就能進行分析前檢查。",
    preflightLoading:
      "正在確認 GitHub 目前可用的次數、哪些結果可沿用、一次能分析幾個專案，以及模型是否就緒。",
    preflightReady: "檢查完成，可以開始分析。",
    preflightForBatch: "這份檢查供目前批次使用。開始下一批時會自動重新檢查。",
    preflightExpired: "上次檢查已過期。開始分析時會自動重新檢查。",
    preflightBlocked: "目前無法開始分析。請先處理下列問題。",
    preflightFailed: "分析前檢查未完成。請重新檢查。",
    repositories: "已選專案",
    cachePrediction: "預計可以沿用上次結果的專案數",
    rateBudget: "GitHub 配額",
    provider: "分析用的模型",
    concurrency: "同時分析的專案數",
    maxGenerationAttempts: "每個專案最多可請模型產生分析的次數",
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
          "這個 GitHub 專案是空的，沒有內容可以分析。請改選其他專案。",
        no_repositories: "請至少選擇一個公開專案。",
      })[kind],
    rateStatus: (status) =>
      ({ available: "可使用", limited: "暫時受限", exhausted: "已用盡" })[
        status
      ],
    providerReady: "已就緒",
    providerUnavailable: "尚未就緒",
    batchHeading: "分析進度",
    noBatch: "還沒開始分析。開始後，就能在這裡查看進度。",
    recoveryHeading: "可恢復的最近分析",
    recoveryDescription:
      "這是最近七天內仍有可重試或重新分析項目的分析。你可以繼續處理，或將它從恢復清單中移除。",
    dismissRecovery: "不再顯示這次分析",
    status: "批次狀態",
    stream: "即時進度連線",
    streamState: (state) => {
      if (state.connection === "reconnecting") {
        return `正在重新連線即時進度（第 ${state.reconnectAttempts} 次）。`;
      }
      return {
        idle: "分析開始後會連接即時進度。",
        connecting: "正在連接即時進度。",
        connected: "即時進度已連接。",
        disconnected: "即時進度已中斷。畫面仍顯示上次收到的進度。",
        complete: "分析已結束；畫面顯示最終結果。",
        error: "暫時收不到即時進度。畫面仍顯示上次收到的進度。",
        reconnecting: "",
      }[state.connection];
    },
    progress: "整體進度",
    progressSummary: (progress) =>
      `已處理 ${progress.processedItems}/${progress.totalItems}；成功 ${progress.successfulItems}；進行中 ${progress.activeItems}；失敗 ${progress.failedItems}；待確認 ${progress.attentionItems}；已取消 ${progress.cancelledItems}。`,
    progressAnnouncement: (announcement) =>
      `分析進度：已處理 ${announcement.processedItems}/${announcement.totalItems}。`,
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
    activeTime: "已用分析時間",
    executionBudget: "分析時間上限",
    generationAttempts: "已請模型產生分析的次數",
    actionHeading: "分析操作",
    detailsHeading: "詳細資訊",
    calmWait: "每個專案可能要幾分鐘。可以離開這一頁，分析會繼續。",
    cleanupNote: "只清除清單中已被取代的舊紀錄，不影響分析是否沿用舊結果。",
    pause: "暫停",
    resume: "繼續",
    cancel: "取消分析",
    retry: "重試所有可重試的專案",
    reanalyze: "重新分析此專案",
    reanalyzeCurrent: "使用目前模型重新分析",
    retryPreflight: "重新檢查",
    retryUnavailable: "請等候分析結束。結束後才能重新檢查。",
    preflightUpdating: "正在處理分析，請稍候。",
    reanalyzeUnavailable: (blocker) =>
      blocker === "SUCCESSOR_EXISTS"
        ? "這個專案已另開一輪分析，請查看新的一輪。"
        : blocker === "ATTEMPTS_EXHAUSTED"
          ? "這一輪已達請模型產生分析的次數上限。你可以另開一輪分析。"
          : "這一輪已達分析時間上限。你可以另開一輪分析。",
    actionPending: (action) =>
      `正在${{ pause: "暫停分析", resume: "繼續分析", cancel: "取消分析", retry: "重試分析", reanalyze: "建立新一輪分析", dismiss: "隱藏恢復提示", "clear-old": "清理舊紀錄", reconcile: "核對狀態" }[action]}。`,
    actionFailed: "分析操作未完成。請確認目前狀態後再試。",
    resultUnknown: "伺服器可能已接受操作，但目前無法確認結果。",
    checkStatus: "重新檢查狀態",
    recoveryFailure: (code) =>
      ({
        ANALYSIS_RETRY_NOT_AVAILABLE:
          "目前無法在這一輪重試。請重新檢查狀態。如果已達上限，可以另開一輪分析。",
        ANALYSIS_REANALYZE_NOT_AVAILABLE:
          "目前無法重新分析這個專案。請重新讀取分析狀態後再試。",
        ANALYSIS_SUCCESSOR_CONFLICT:
          "這個未完成的專案已另開一輪分析。請重新檢查目前批次。",
        ANALYSIS_SOURCE_STATE_CHANGED:
          "來源分析狀態已變更；請重新讀取後再選擇可恢復項目。",
        ANALYSIS_MODEL_SELECTION_STALE:
          "模型選擇已變更；請重新檢查目前模型並再次確認。",
        ANALYSIS_BATCH_ACTIVE:
          "已有另一個分析批次正在執行；請重新讀取目前批次，完成或取消後再試。",
        ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED:
          "這一輪已達請模型產生分析的次數上限。之前的結果已保留，檢查後可另開一輪分析。",
        ANALYSIS_EXECUTION_BUDGET_EXHAUSTED:
          "這一輪已達分析時間上限。之前的結果已保留，檢查後可另開一輪分析。",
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
    eyebrow: "Project analysis",
    title: "Batch analysis",
    description:
      "Analysis only runs on the public projects you confirmed and follows GitHub and system limits. Progress never shows sign-in information, keys, what’s sent for analysis, or project files.",
    preflightHeading: "Checks before analysis",
    preflightIdle:
      "Confirm which projects you want to analyze, then run the checks.",
    preflightLoading:
      "Checking how many requests GitHub still allows, which results can be reused, how many projects can run at once, and whether the models are ready.",
    preflightReady: "Checks are complete. You can start analysis.",
    preflightForBatch:
      "This check applies to the current batch. Starting another batch runs a fresh check.",
    preflightExpired:
      "The last check expired. It runs again automatically when you start analysis.",
    preflightBlocked:
      "Analysis can’t start yet. Resolve the issues below first.",
    preflightFailed:
      "The checks before analysis didn’t finish. Run them again.",
    repositories: "Selected projects",
    cachePrediction: "Projects that can likely reuse earlier results",
    rateBudget: "GitHub request limit",
    provider: "Analysis model",
    concurrency: "Projects analyzed at once",
    maxGenerationAttempts: "Maximum tries to write the analysis per project",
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
          "GitHub is temporarily unavailable. Run the checks again later.",
        selection_changed: `${slug} selection changed. Run the checks again`,
        archived: `${slug} is archived and can't be analyzed`,
        not_found: `${slug} was not found or is inaccessible`,
        empty_repository:
          "This GitHub project is empty, so there is nothing to analyze. Choose another project.",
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
    batchHeading: "Analysis progress",
    noBatch:
      "Analysis hasn’t started yet. Once it starts, you can see its progress here.",
    recoveryHeading: "Recent recoverable analysis",
    recoveryDescription:
      "This analysis finished within the last seven days and still has items that can be retried or reanalyzed. Continue working on it, or remove it from the recovery list.",
    dismissRecovery: "Dismiss this analysis",
    status: "Batch status",
    stream: "Live progress connection",
    streamState: (state) => {
      if (state.connection === "reconnecting") {
        return `Reconnecting live progress (attempt ${state.reconnectAttempts}).`;
      }
      return {
        idle: "Live progress will connect after analysis starts.",
        connecting: "Connecting live progress.",
        connected: "Live progress is connected.",
        disconnected:
          "Live progress disconnected. The last update is still shown.",
        complete: "Analysis has ended. The final results are shown.",
        error:
          "Live progress is temporarily unavailable. The last update is still shown.",
        reconnecting: "",
      }[state.connection];
    },
    progress: "Overall progress",
    progressSummary: (progress) =>
      `${progress.processedItems}/${progress.totalItems} processed; ${progress.successfulItems} succeeded; ${progress.activeItems} active; ${progress.failedItems} failed; ${progress.attentionItems} need confirmation; ${progress.cancelledItems} cancelled.`,
    progressAnnouncement: (announcement) =>
      `Analysis progress: ${announcement.processedItems} of ${announcement.totalItems} processed.`,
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
    activeTime: "Time spent analyzing",
    executionBudget: "Analysis time limit",
    generationAttempts: "Times the model tried to write the analysis",
    actionHeading: "Analysis controls",
    detailsHeading: "Details",
    calmWait:
      "Each project can take a few minutes. You can leave this page and analysis will continue.",
    cleanupNote:
      "Only removes replaced records from the list. It does not change whether earlier results are reused.",
    pause: "Pause",
    resume: "Resume",
    cancel: "Cancel analysis",
    retry: "Retry all available projects",
    reanalyze: "Reanalyze this project",
    reanalyzeCurrent: "Reanalyze with current models",
    retryPreflight: "Run the checks again",
    retryUnavailable: "Wait for analysis to finish before checking again.",
    preflightUpdating: "Updating analysis; please wait.",
    reanalyzeUnavailable: (blocker) =>
      blocker === "SUCCESSOR_EXISTS"
        ? "A new round of analysis already exists for this project. Open that round."
        : blocker === "ATTEMPTS_EXHAUSTED"
          ? "This round reached the limit for tries to write the analysis. You can start a new round of analysis."
          : "This round reached its analysis time limit. You can start a new round of analysis.",
    actionPending: (action) =>
      `${{ pause: "Pausing analysis", resume: "Resuming analysis", cancel: "Cancelling analysis", retry: "Retrying analysis", reanalyze: "Starting a new analysis round", dismiss: "Dismissing recovery notice", "clear-old": "Clearing old records", reconcile: "Checking analysis status" }[action]}.`,
    actionFailed:
      "The analysis action did not complete. Check the current status and try again.",
    resultUnknown:
      "The server may have accepted the operation, but its result is not confirmed yet.",
    checkStatus: "Check status",
    recoveryFailure: (code) =>
      ({
        ANALYSIS_RETRY_NOT_AVAILABLE:
          "You can’t retry in this round right now. Check the status again. If a limit has been reached, you can start a new round of analysis.",
        ANALYSIS_REANALYZE_NOT_AVAILABLE:
          "This project cannot be reanalyzed right now. Refresh the analysis status and try again.",
        ANALYSIS_SUCCESSOR_CONFLICT:
          "A new round of analysis already exists for this unfinished project. Check the current batch again.",
        ANALYSIS_SOURCE_STATE_CHANGED:
          "The source analysis changed. Reload it before selecting recoverable items again.",
        ANALYSIS_MODEL_SELECTION_STALE:
          "The model selection changed. Review the current models and confirm again.",
        ANALYSIS_BATCH_ACTIVE:
          "Another analysis batch is active. Reload the current batch, then finish or cancel it before retrying.",
        ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED:
          "This round reached the limit for tries to write the analysis. Your earlier results are kept. Review them before starting a new round of analysis.",
        ANALYSIS_EXECUTION_BUDGET_EXHAUSTED:
          "This round reached its analysis time limit. Your earlier results are kept. Review them before starting a new round of analysis.",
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

function progressSummaryLine(
  progress: BatchProgressState,
  waitingCount: number,
  locale: Locale,
): string {
  const chinese = chromeLocale(locale) === "zh-TW";
  const parts: string[] = chinese
    ? [
        adminTemplate(
          locale,
        )`完成 ${progress.processedItems}／${progress.totalItems}`,
        adminTemplate(
          locale,
        )`已經過 ${formatDuration(progress.elapsedSeconds, locale)}`,
      ]
    : [
        `${progress.processedItems}/${progress.totalItems} done`,
        `Elapsed ${formatDuration(progress.elapsedSeconds, locale)}`,
      ];
  if (progress.estimatedRemaining) {
    parts.push(
      chinese
        ? adminTemplate(
            locale,
          )`預估剩餘 ${formatDurationRange(progress.estimatedRemaining, locale)}`
        : `Estimated remaining ${formatDurationRange(progress.estimatedRemaining, locale)}`,
    );
  }
  if (progress.failedItems > 0) {
    parts.push(
      chinese
        ? adminTemplate(locale)`失敗 ${progress.failedItems}`
        : `${progress.failedItems} failed`,
    );
  }
  if (progress.attentionItems > 0) {
    parts.push(
      chinese
        ? adminTemplate(locale)`待確認 ${progress.attentionItems}`
        : `${progress.attentionItems} need confirmation`,
    );
  }
  if (waitingCount > 0) {
    parts.push(
      chinese
        ? adminTemplate(locale)`等待 GitHub ${waitingCount}`
        : `${waitingCount} waiting for GitHub`,
    );
  }
  return parts.join(" · ");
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
  cleanup,
  onPause,
  onResume,
  onCancel,
  onRetry,
  onReanalyze,
  onReanalyzeCurrent,
  onDismissRecovery,
  onReconcile,
  onRetryPreflight,
}: BatchAnalysisPanelProps) {
  const copy = adminCopy(locale, COPY);
  const availability = batchActionAvailability(job, actions);
  const activeJob = job !== null && !isTerminalJob(job.status);
  const itemCount = progress?.totalItems ?? job?.items.length ?? 0;
  const waitingCount =
    job?.items.filter((item) => item.state === "waiting_rate_limit").length ??
    0;
  const streamProblem =
    activeJob &&
    ["disconnected", "error", "reconnecting"].includes(stream.connection);
  const preflightNeedsAttention =
    !job &&
    (preflight.status === "loading" ||
      preflight.status === "blocked" ||
      preflight.status === "failed");
  const preflightSummaryNode = (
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
  );
  const recoveryReanalyzableItems =
    job && recovery ? job.items.filter((item) => item.reanalyzable) : [];

  return (
    <section
      aria-labelledby="batch-analysis-heading"
      className="guided-onboarding__step batch-analysis-panel"
      data-batch-status={job?.status ?? "not_created"}
      lang={locale}
    >
      <p className="visually-hidden">{copy.eyebrow}</p>
      <h2 className="visually-hidden" id="batch-analysis-heading">
        {activeJob
          ? activeAnalysisHeading(job.status, itemCount, locale)
          : copy.title}
      </h2>
      {job && (
        <p
          aria-atomic="true"
          aria-live="polite"
          className="visually-hidden"
          data-batch-status={job.status}
          role="status"
        >
          {copy.batchStatus(job.status)}
        </p>
      )}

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
                  className="px-button px-button--secondary"
                  disabled={actions.pending !== null}
                  onClick={() => onReconcile(actions.error?.batchId ?? "")}
                  type="button"
                >
                  {copy.checkStatus}
                </button>
              )}
          </div>
        )}

      {streamProblem && (
        <p
          aria-atomic="true"
          aria-live="polite"
          className="guided-onboarding__error"
          role="status"
        >
          {copy.streamState(stream)}
        </p>
      )}

      {preflight.status === "ready" && preflight.plan.waiting && (
        <p role="status">
          {preflight.plan.waiting.slugs.join(", ")}:{" "}
          {githubRateLimitLabel(locale)}.{" "}
          {copy.rateLimitDetail(preflight.plan.waiting.retryAfterSeconds)}
        </p>
      )}

      {preflightNeedsAttention && preflightSummaryNode}

      {job && recovery && (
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
              className="px-button px-button--secondary"
              aria-busy={actions.pending === "dismiss" || undefined}
              disabled={
                actions.pending !== null || batchMutationResultUnknown(actions)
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

      {job && activeJob && (
        <>
          {progress ? (
            <ProgressSummary
              jobId={job.id}
              status={job.status}
              copy={copy}
              locale={locale}
              progress={progress}
              waitingCount={waitingCount}
            />
          ) : (
            <p className="batch-analysis-panel__calm">{copy.calmWait}</p>
          )}

          <RepositoryList
            actions={actions}
            batchId={job.id}
            compact
            copy={copy}
            items={job.items}
            locale={locale}
            onReanalyze={onReanalyze}
            onReanalyzeCurrent={onReanalyzeCurrent}
          />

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
        </>
      )}

      {job && !activeJob && (
        <>
          {progress && (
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
          {recoveryReanalyzableItems.length > 0 && (
            <RepositoryList
              actions={actions}
              batchId={job.id}
              compact
              copy={copy}
              idPrefix="batch-recovery-repository-"
              items={recoveryReanalyzableItems}
              locale={locale}
              onReanalyze={onReanalyze}
              onReanalyzeCurrent={onReanalyzeCurrent}
            />
          )}
        </>
      )}

      <details className="p4-w1-diagnostics">
        <summary>{copy.detailsHeading}</summary>
        <p>{copy.description}</p>
        {!preflightNeedsAttention && preflightSummaryNode}
        {!job && <p role="status">{copy.noBatch}</p>}
        {job && (
          <>
            <div className="guided-onboarding__provider-status">
              <div>
                <h4>{copy.status}</h4>
                <p className="px-badge">{copy.batchStatus(job.status)}</p>
              </div>
              <p>{copy.streamState(stream)}</p>
            </div>
            {progress && (
              <ProgressDetails
                copy={copy}
                locale={locale}
                progress={progress}
              />
            )}
            <RepositoryList
              actions={actions}
              batchId={job.id}
              copy={copy}
              idPrefix={activeJob ? "batch-details-repository-" : undefined}
              items={job.items}
              locale={locale}
              onReanalyze={onReanalyze}
              onReanalyzeCurrent={onReanalyzeCurrent}
              showReanalyze={
                !activeJob && recoveryReanalyzableItems.length === 0
              }
            />
          </>
        )}
        {cleanup && (
          <div>
            {cleanup}
            <p>{copy.cleanupNote}</p>
          </div>
        )}
      </details>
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
  waitingCount,
}: {
  copy: Copy;
  locale: Locale;
  progress: BatchProgressState;
  jobId: string;
  status: BatchJobStatus;
  waitingCount: number;
}) {
  const [liveProgress, setLiveProgress] = useState(reportedProgress);
  useEffect(() => {
    if (
      !["queued", "running"].includes(status) ||
      reportedProgress.activeItems === 0
    ) {
      setLiveProgress(reportedProgress);
      return;
    }
    const update = () => {
      const seconds = Math.floor(
        (performance.now() - reportedProgress.reportedAt) / 1000,
      );
      if (seconds === 0) {
        setLiveProgress(reportedProgress);
        return;
      }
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
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [reportedProgress, jobId, status]);
  const progress = liveProgress ?? reportedProgress;
  const progressStyle = {
    "--px-progress": `${(progress.processedItems / Math.max(progress.totalItems, 1)) * 100}%`,
  } as CSSProperties;
  return (
    <section
      aria-labelledby="batch-aggregate-progress-heading"
      className="guided-onboarding__progress batch-analysis-panel__progress"
    >
      <h3 className="visually-hidden" id="batch-aggregate-progress-heading">
        {copy.progress}
      </h3>
      <div
        className="px-progress"
        role="progressbar"
        aria-label={copy.progress}
        aria-valuemin={0}
        aria-valuemax={Math.max(progress.totalItems, 1)}
        aria-valuenow={progress.processedItems}
        style={progressStyle}
      />
      <p className="batch-analysis-panel__summary-line">
        {progressSummaryLine(progress, waitingCount, locale)}
      </p>
      {progress.overdue && (
        <p role="status">
          {copyFor(
            locale,
            "比預期久。下方顯示目前階段，可繼續等候或暫停。",
            "Taking longer than expected. The current stage is shown below. You can wait or pause.",
          )}
        </p>
      )}
      <p className="batch-analysis-panel__calm">{copy.calmWait}</p>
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
    </section>
  );
}

function ProgressDetails({
  copy,
  locale,
  progress,
}: {
  copy: Copy;
  locale: Locale;
  progress: BatchProgressState;
}) {
  return (
    <section aria-label={copy.progress}>
      <p>{copy.progressSummary(progress)}</p>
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
  const allControls: Array<{
    action: BatchAction;
    label: string;
    available: boolean;
    onClick: () => void;
  }> = [
    {
      action: "pause",
      label: copy.pause,
      available: availability.pause,
      onClick: () => onPause(job.id),
    },
    {
      action: "resume",
      label: copy.resume,
      available: availability.resume,
      onClick: () => onResume(job.id),
    },
    {
      action: "cancel",
      label: copy.cancel,
      available: availability.cancel,
      onClick: () => onCancel(job.id),
    },
    {
      action: "retry",
      label: copy.retry,
      available: availability.retry,
      onClick: () => onRetry(job.id),
    },
  ];
  const controls = allControls.filter(
    (control) => control.available || actions.pending === control.action,
  );

  if (controls.length === 0) return null;

  return (
    <section
      aria-labelledby="batch-controls-heading"
      className="guided-onboarding__analysis-action batch-analysis-panel__controls"
    >
      <h4 className="visually-hidden" id="batch-controls-heading">
        {copy.actionHeading}
      </h4>
      {controls.map((control) => {
        const pending = actions.pending === control.action;
        return (
          <div key={control.action}>
            <button
              className="px-button px-button--secondary"
              aria-busy={pending || undefined}
              disabled={!control.available}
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
          </div>
        );
      })}
    </section>
  );
}

function RepositoryList({
  actions,
  batchId,
  compact = false,
  copy,
  idPrefix = "batch-repository-",
  items,
  locale,
  onReanalyze,
  onReanalyzeCurrent,
  showReanalyze = true,
}: {
  actions: BatchActionState;
  batchId: string;
  compact?: boolean;
  copy: Copy;
  idPrefix?: string;
  items: readonly BatchRepositoryItem[];
  locale: Locale;
  onReanalyze: (batchId: string, itemId: string) => void;
  onReanalyzeCurrent?: (batchId: string, itemId: string) => void;
  showReanalyze?: boolean;
}) {
  return (
    <section aria-labelledby={`${idPrefix}progress-heading`}>
      <h4 className="visually-hidden" id={`${idPrefix}progress-heading`}>
        {copy.repositoryHeading}
      </h4>
      <ul>
        {items.map((item) => {
          const itemId = item.slug.replaceAll(/[^a-zA-Z0-9_-]+/g, "-");
          return (
            <li
              aria-labelledby={`${idPrefix}${itemId}`}
              className="guided-onboarding__repository"
              data-repository-state={item.state}
              key={item.slug}
            >
              <div className="guided-onboarding__repository-header">
                <h5 id={`${idPrefix}${itemId}`}>{item.slug}</h5>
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
              {!compact && (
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
                            {new Date(item.cachedResultAt).toLocaleString(
                              locale,
                            )}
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
              )}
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
                  {!compact && item.error.code !== "EMPTY_REPOSITORY" && (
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
              {showReanalyze && item.reanalyzable && (
                <div className="guided-onboarding__analysis-action">
                  <p className="guided-onboarding__disabled-reason">
                    {copy.reanalyzeUnavailable(item.retryBlocker)}
                  </p>
                  <button
                    className="px-button px-button--secondary"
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
                      className="px-button px-button--secondary"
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
        "目前的檔案選擇規則找不到可以分析的檔案。請調整要納入或排除的檔案，再重新分析。",
      PROVIDER_OUTPUT_SCHEMA_INVALID:
        "模型回覆的格式或語言不符，這份結果未被採用。你可以重新分析。",
      PROVIDER_OUTPUT_LIMIT_REACHED:
        "模型用完可回覆的文字長度，分析還沒完成。請檢查分析上限和模型容量後再試，或繼續手動編輯。",
      PROVIDER_CONTEXT_OVERFLOW:
        "專案內容超過模型可處理的範圍。請減少分析檔案，或改用其他模型。你的輸入已保留。",
      PROVIDER_EVIDENCE_ID_INVALID:
        "模型引用了這次分析沒有提供的資料，因此這份結果未被採用。",
      PROVIDER_PERSONAL_INFERENCE_REJECTED:
        "分析結果包含未經你確認的個人貢獻。請重試這個專案。",
    },
    en: {
      NO_ELIGIBLE_CONTENT:
        "The current file rules found nothing to analyze. Change which files to include or leave out, then try again.",
      PROVIDER_OUTPUT_SCHEMA_INVALID:
        "The model replied in the wrong format or language, so the result wasn’t used. You can run the analysis again.",
      PROVIDER_OUTPUT_LIMIT_REACHED:
        "The model reached its reply length limit before finishing the analysis. Check the analysis limit and model capacity, then retry or continue editing manually.",
      PROVIDER_CONTEXT_OVERFLOW:
        "The project content exceeds what this model can read. Analyze fewer files or choose another model. Your input is kept.",
      PROVIDER_EVIDENCE_ID_INVALID:
        "The model cited material it wasn’t given for this analysis, so the result wasn’t used.",
      PROVIDER_PERSONAL_INFERENCE_REJECTED:
        "The analysis included a claim about your contribution that you haven’t confirmed. Retry this project.",
    },
  };
  if (reason) return adminCopy(locale, reasonMessages)[reason];

  const code = safeRepositoryErrorCode(error.code);
  // The admin chrome shows English for Spanish, but a cancel is named in Spanish.
  if (code === "CANCELLED" && locale === "es") return "Cancelado";
  const codeMessages: Record<
    ReturnType<typeof chromeLocale>,
    Record<string, string>
  > = {
    "zh-TW": {
      CONFIG_INVALID: "目前的檔案、搜尋或模型設定無法用於這次分析。",
      PROVIDER_ERROR: "無法向模型取得可用的回覆。",
      PROVIDER_TIMEOUT: "這個步驟等了太久，模型還沒有回應。",
      ANALYSIS_TIMEOUT: "這個專案已達分析時間上限。",
      ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED:
        "這個專案在這一輪已達請模型產生分析的次數上限。",
      ARCHIVE_TOO_LARGE:
        "這個專案的下載檔或解開後的內容太大，或裡面的項目太多。",
      ARCHIVE_INVALID: "無法讀取 GitHub 提供的專案壓縮檔。",
      ARCHIVE_UNSAFE: "專案壓縮檔含有無法安全使用的檔案路徑或項目。",
      MODEL_UNAVAILABLE: "分析所需的模型目前無法使用。",
      GITHUB_ERROR: "無法從 GitHub 取得此專案。",
      EMPTY_REPOSITORY:
        "這個 GitHub 專案是空的，沒有內容可以分析。請改選其他專案。",
      GITHUB_TIMEOUT: "等了太久，GitHub 還沒有傳回專案資料。",
      GITHUB_RATE_LIMITED: "GitHub 目前限制新的請求。",
      RATE_LIMITED: "模型服務目前限制新的請求。",
      CONCURRENCY_LIMIT: "同時分析的專案數已達上限。",
      SERVICE_NOT_READY: "分析服務尚未就緒。",
      NOT_FOUND: "此專案不存在或目前無法存取。",
      VALIDATION_ERROR: "分析設定未通過檢查。請確認已選專案與選項後再試。",
      GENERATION_DISPATCHED_INTERRUPTED:
        "送出分析給模型後連線中斷，無法確認模型是否已經做完。重試會再送一次，使用收費服務時可能再次計費。",
      CANCELLED: "已取消",
      ANALYSIS_FAILED: "分析未完成；請依錯誤代碼檢查設定後重試。",
    },
    en: {
      CONFIG_INVALID:
        "The current file, search, or model settings can’t be used for this analysis.",
      PROVIDER_ERROR: "We couldn’t get a usable reply from the model.",
      PROVIDER_TIMEOUT: "The model took too long to respond during this step.",
      ANALYSIS_TIMEOUT: "This project reached its analysis time limit.",
      ANALYSIS_GENERATION_ATTEMPTS_EXHAUSTED:
        "This project reached the limit for tries to write the analysis in this round.",
      ARCHIVE_TOO_LARGE:
        "The project download or its unpacked contents were too large, or the download contained too many items.",
      ARCHIVE_INVALID: "We couldn’t read the project download from GitHub.",
      ARCHIVE_UNSAFE:
        "The project download contains a file path or item that can’t be used safely.",
      MODEL_UNAVAILABLE:
        "A model required for analysis is currently unavailable.",
      GITHUB_ERROR: "RepoNPC could not retrieve this project from GitHub.",
      EMPTY_REPOSITORY:
        "This GitHub project is empty, so there is nothing to analyze. Choose another project.",
      GITHUB_TIMEOUT: "GitHub took too long to send the project data.",
      GITHUB_RATE_LIMITED: "GitHub is currently limiting new requests.",
      RATE_LIMITED: "The model service is currently limiting new requests.",
      CONCURRENCY_LIMIT:
        "The limit for projects analyzed at the same time has been reached.",
      SERVICE_NOT_READY: "The analysis service is not ready.",
      NOT_FOUND: "This project does not exist or is currently inaccessible.",
      VALIDATION_ERROR:
        "The analysis settings did not pass checks. Review your selected projects and options, then try again.",
      GENERATION_DISPATCHED_INTERRUPTED:
        "The connection dropped after the request was sent, so it is unclear whether the model finished. Retrying sends it again, and a paid service may charge again.",
      CANCELLED: "Cancelled",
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
      resolving_commit: "確認要分析的專案版本",
      fetching_source: "取得專案檔案",
      filtering: "篩選內容",
      indexing: "整理專案檔案",
      embedding: "準備搜尋用的資料",
      generating: "產生分析",
      validating: "驗證結果",
      cleaning_up: "清除暫存資料",
      failed: "分析未完成",
      complete: "已完成",
    },
    en: {
      queued: "Queued",
      resolving_commit: "Identifying the project version to analyze",
      fetching_source: "Getting project files",
      filtering: "Filtering content",
      indexing: "Organizing project files",
      embedding: "Preparing data for search",
      generating: "Generating analysis",
      validating: "Validating result",
      cleaning_up: "Removing temporary files",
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
      needs_retry_confirmation: "請先確認再重試",
      failed: "需要處理",
      cancelled: "已取消",
      complete: "已完成",
    },
    en: {
      queued: "Queued",
      waiting_rate_limit: "Waiting for GitHub capacity",
      needs_retry_confirmation: "Confirm before retrying",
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
