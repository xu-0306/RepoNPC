import {
  AdminRequestError,
  invalidSiteLanguages,
  validationFromConfigIssues,
  type ConfigValidationField,
} from "./adminRequestError";
export { AdminRequestError } from "./adminRequestError";
import { adminCopy, adminTemplate, copyFor } from "../../i18n/adminChrome";
import {
  requestContributionSuggestion,
  requestOnboardingDraft,
} from "./authoringRequests";
import { chromeLocale } from "../../i18n/languages";
import { ANALYSIS_LOCALES } from "../../i18n/plan";
import {
  LocalPublishingWorkspace,
  type LocalDraftBody,
} from "./LocalPublishingWorkspace";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";

import {
  AdminWorkspace,
  type AdminPreview,
  type AdminStatus,
  type AdminValidation,
  type AdminWorkspaceMode,
  type WorkspaceBlockedAction,
  type WorkspaceBlockedNotice,
} from "./AdminWorkspace";
import {
  CharacterAssetConverter,
  type CharacterAssetBody,
  type CharacterConversionStrategy,
  type CharacterMaterialSource,
  type CharacterPreparationResult,
} from "./CharacterAssetConverter";
import { AdminAccessLayout } from "./AdminAccessLayout";
import { useConfirmDialog } from "./ConfirmDialog";
import {
  analysisRunTimes,
  noteActiveItemIds,
  type AnalysisRunTime,
} from "./analysisRunTimes";
import {
  BatchAnalysisPanel,
  BatchCleanupAction,
  type BatchActionState,
  type BatchJobSnapshot,
  type BatchJobStatus,
  type BatchOperationError,
  type BatchPreflightState,
  type BatchProgressAnnouncement,
  type BatchProgressState,
  type BatchRepositoryItem,
  type BatchRepositoryStage,
  type BatchRepositoryState,
  type BatchSseState,
} from "./BatchAnalysisPanel";
import {
  analysisModelConfirmationMessage,
  type AnalysisModelPairBody,
} from "./analysisModelConfirmation";
import {
  batchMutationResultUnknown,
  reconcileUnknownBatchMutation,
} from "./batchMutationRecovery";
import {
  ChatProfilePanel,
  chatConnectionName,
  type ChatProfileDraft,
  type ChatProfileView,
} from "./ChatProfilePanel";
import type { AnalysisSelectionView } from "./analysisSelection";
import type { AdminModelState, AdminWorkspaceStatus } from "./AdminStatusCards";
import {
  batchDuration,
  isBatchPlanFresh,
  preflightState,
  type BatchPreflightBody,
} from "./batchPreflight";
import { adminErrorStateReducer, initialAdminErrorState } from "./adminErrors";
import {
  EmbeddingProfilePanel,
  connectionLabel as embeddingConnectionLabel,
  embeddingModelName,
  type EmbeddingModelCatalogEntry,
  type EmbeddingProfileDraft,
  type EmbeddingProfileView,
} from "./EmbeddingProfilePanel";
import {
  ModelConnectionPanel,
  type ModelConnectionDraft,
  type ModelConnectionView,
} from "./ModelConnectionPanel";
import {
  ModelSetupRequests,
  refreshAfterModelConnectionSave,
  replaceSetting,
} from "./modelSetupRequests";
import { TransientNotice } from "./TransientNotice";
import { ModelSetupWorkspace } from "./ModelSetupWorkspace";
import { LocalModelSetup } from "./LocalModelSetup";
import {
  ModelGuidanceSetup,
  type ModelGuidanceEntry,
} from "./ModelGuidancePanel";
import { MaintenanceSetup } from "./MaintenanceSetup";
import type { MaintenanceStatus } from "./MaintenancePanel";
import {
  GuidedOnboardingView,
  GUIDED_PROGRESS_COPY,
} from "./GuidedOnboardingView";
import { OnboardingStepper } from "./OnboardingStepper";
import { LocalLaunchAccessPanel } from "./LocalLaunchAccessPanel";
import { modelConnectionFailureMessage } from "./modelConnectionFeedback";
import { embeddingProfileErrorMessage } from "./embeddingProfileError";
import {
  restoreExistingAdminSession,
  type AdminAuthMethodsBody,
  type AdminSessionBody,
} from "./adminSessionBootstrap";
import {
  CONTRIBUTION_RETRY_DELAYS_MS,
  contributionIsComplete,
  contributionSuggestionTargets,
  draftContentDigest,
  guidedErrorMessage,
  guidedOnboardingReducer,
  guidedOnboardingFromConfig,
  guidedOnboardingFromAnalysisSelection,
  withSharedRole,
  hasRetiredDraftLanguage,
  hasUnmappedYamlFeatures,
  initialGuidedOnboardingState,
  parseGuidedOnboarding,
  profileIsComplete,
  selectedRepositories,
  selectionAlreadyAnalyzed,
  serializeGuidedOnboarding,
  storedConfigMatchesGuidedState,
  type ContributionProposal,
  type GuidedOnboardingAction,
  type GuidedOnboardingState,
  type ModelInference,
  type RepositoryAnalysis,
  type RepositoryFact,
  type RepositoryMetadata,
  type StoredAnalysisSelection,
} from "./guidedOnboarding";
import {
  clearContributionFailure,
  contributionModelLabel,
  contributionWireDetails,
  type ContributionFailure,
  type ContributionFeedback,
} from "./contributionFailures";
import {
  requestProfileTranslation,
  type TranslateProfile,
} from "./profileTranslation";
import type { LanguageTag as Locale } from "../../i18n/languages";
import type { PublicProfile } from "../../app/publicTypes";
import type { SceneAppearanceState } from "./AppearancePanel";
import { guidedFieldTarget, type GuidedFieldError } from "./guidedValidation";

interface SetupStatusBody {
  setup_required: boolean;
  setup_code_available: boolean;
}

interface AdminAccessPanelProps {
  locale: Locale;
  busy: boolean;
  error: string;
  passwordAvailable: boolean | null;
  setupStatus: SetupStatusBody | null;
  setupStatusPending: boolean;
  username: string;
  password: string;
  setupCode: string;
  setupPassword: string;
  setupPasswordConfirmation: string;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSetupCodeChange: (value: string) => void;
  onSetupPasswordChange: (value: string) => void;
  onSetupPasswordConfirmationChange: (value: string) => void;
  onLogin: React.FormEventHandler<HTMLFormElement>;
  onSetupOwner: React.FormEventHandler<HTMLFormElement>;
  onRefreshSetupStatus: () => void;
}

interface SnippetBody {
  markdown: string;
  asset_url: string;
  target_url: string;
}

interface RepositoryDiscoveryBody {
  repositories: RepositoryMetadata[];
  page: number;
  has_more: boolean;
}

interface ContributionSuggestionBody {
  slug: string;
  original_statement: string;
  proposal: ContributionProposal;
  confirmed: false;
}

interface OnboardingDraftBody {
  content: string;
  validation: AdminValidation;
}

interface BatchSelectionBody {
  slug: string;
  ref: string | null;
  include: string[];
  exclude: string[];
  confirmed: true;
}

interface BatchProgressBody {
  total: number;
  complete: number;
  failed: number;
  cancelled: number;
  needs_retry_confirmation: number;
  terminal: number;
  active: number;
}

interface BatchItemBody {
  item_id: string;
  slug: string;
  requested_ref?: string | null;
  commit_sha?: string | null;
  state: string;
  retryable: boolean;
  reanalyzable?: boolean;
  retry_blocker?:
    | "ATTEMPTS_EXHAUSTED"
    | "EXECUTION_BUDGET_EXHAUSTED"
    | "SUCCESSOR_EXISTS"
    | null;
  superseded_at?: string | null;
  cached_result_at?: string | null;
  cache_reused?: boolean;
  failure_stage?: string | null;
  error_code?: string | null;
  error_reason?: string | null;
  retry_at?: string | null;
  execution_elapsed_seconds?: number;
  execution_budget_seconds?: number;
  recovery_execution_budget_seconds?: number;
  generation_attempt_count?: number;
  finished_at?: string | null;
  result?: Record<string, unknown> | null;
}

interface LatestAnalysisBody {
  items: BatchItemBody[];
  selection?: StoredAnalysisSelection[];
  selection_active?: boolean;
}

interface BatchSnapshotBody {
  batch_id: string;
  state: string;
  recovery?: boolean;
  plan_id: string;
  selection_hash: string;
  maximum_generation_attempts: number;
  recovery_maximum_generation_attempts?: number;
  source_batch_id?: string | null;
  analysis_round?: number;
  analysis_model_pair?: AnalysisModelPairBody | null;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  expires_at?: string | null;
  error_code?: string | null;
  items: BatchItemBody[];
  progress: BatchProgressBody;
}

interface BatchCreateBody {
  batch: BatchSnapshotBody;
  created: boolean;
}

interface BatchEventBody {
  event_id: number;
  batch_id: string;
  item_id?: string | null;
  event_type: string;
  payload: Record<string, unknown>;
  occurred_at: string;
}

type ModelConnectionScope = "advanced" | "chat" | "embedding";

interface ModelConnectionFeedback {
  scope: ModelConnectionScope;
  message: (locale: Locale) => string;
  code?: string;
}

type WorkspaceBlockedKind =
  | { kind: "raw_yaml_unmapped"; key: number }
  | { kind: "share_draft_blocked"; key: number; code: string };

export function draftCreationBlockerCode(
  state: GuidedOnboardingState,
): string | null {
  if (state.rawYamlHasUnmappedChanges) {
    return "ONBOARDING_RAW_YAML_UNMAPPED";
  }
  const chosen = selectedRepositories(state);
  if (!state.selectionConfirmed || chosen.length === 0) {
    return "ONBOARDING_REPOSITORIES_REQUIRED";
  }
  if (
    chosen.some(
      (repository) =>
        repository.confirmedContribution === null ||
        !contributionIsComplete(
          repository.confirmedContribution,
          state.locales.supported,
        ),
    )
  ) {
    return "ONBOARDING_CONFIRMATION_REQUIRED";
  }
  if (!profileIsComplete(state.profile, state.locales.supported)) {
    return "ONBOARDING_PROFILE_REQUIRED";
  }
  return null;
}

export function shareDraftBlockedMessage(
  locale: Locale,
  code: string,
  state: GuidedOnboardingState,
): string {
  if (code === "ONBOARDING_REPOSITORIES_REQUIRED") {
    return copyFor(
      locale,
      "目前還無法建立草稿：尚未在引導設定中選擇並確認公開專案。請先前往引導設定完成選專案、確認貢獻與基本資料。",
      "Cannot create a draft yet: no public projects have been selected and confirmed in guided setup. Open guided setup to select projects, confirm contributions, and complete your basic profile.",
    );
  }
  if (code === "ONBOARDING_CONFIRMATION_REQUIRED") {
    return copyFor(
      locale,
      "目前還無法建立草稿：還有已選專案尚未確認貢獻說明。請回到引導設定確認每個專案的貢獻與基本資料，再回來預覽與分享。",
      "Cannot create a draft yet: at least one selected project still needs a confirmed contribution. Open guided setup to confirm each project's contribution and your basic profile, then return here.",
    );
  }
  if (code === "ONBOARDING_PROFILE_REQUIRED") {
    return copyFor(
      locale,
      "目前還無法建立草稿：基本資料尚未填寫完整（包含公開名稱、GitHub 帳號及所有網站語言的標題與招呼語）。請前往引導設定補齊後再建立草稿。",
      "Cannot create a draft yet: your basic profile is incomplete (display name, GitHub username, and headline/greeting in all site languages are required). Open guided setup to finish it, then create the draft.",
    );
  }
  return guidedErrorMessage(locale, code, state.step, state.repositories, true);
}

export function mergeMaintenanceStatusIntoAdminStatus(
  current: AdminStatus | null,
  next: MaintenanceStatus,
): AdminStatus {
  return {
    active_bundle_id: next.active_bundle_id,
    previous_bundle_id: next.previous_bundle_id,
    pinned_bundle_id: next.pinned_bundle_id,
    last_checked_at: current?.last_checked_at ?? null,
  };
}

type AdminAccessState =
  | "checking"
  | "local_launch"
  | "password"
  | "unavailable";

const GUIDED_ONBOARDING_STORAGE_KEY = "reponpc.guided-onboarding.v1";
export const GUIDED_DRAFT_STORAGE_KEY = "reponpc.guided-draft.v1";

export function safeDraftForSessionStorage(content: string): string | null {
  if (!content || content.length > 128 * 1024) return null;
  if (
    /(^|\n)\s*(?:api[_ -]?key|password|secret|token|credential|private[_ -]?url)\s*:/i.test(
      content,
    )
  ) {
    return null;
  }
  return content;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
  const expected = new Set(keys);
  return (
    Object.keys(value).length === expected.size &&
    Object.keys(value).every((key) => expected.has(key))
  );
}

function isLocalizedContribution(value: unknown, supported: Locale[]): boolean {
  if (!isRecord(value) || !hasOnlyKeys(value, supported)) return false;
  return supported
    .map((tag) => value[tag])
    .every(
      (text) =>
        typeof text === "string" &&
        text.trim().length > 0 &&
        Array.from(text).length <= 2000,
    );
}

export function shouldApplyContributionResponse(
  requestGeneration: number,
  currentGeneration: number,
): boolean {
  return requestGeneration === currentGeneration;
}

function canRetryContribution(error: unknown): boolean {
  if (error instanceof AdminRequestError) {
    if (error.responseCode === "PROVIDER_ERROR") {
      return (
        error.code !== "PROVIDER_OUTPUT_LIMIT_REACHED" &&
        error.code !== "PROVIDER_CONTEXT_OVERFLOW"
      );
    }
    return [
      "PROVIDER_TIMEOUT",
      "MODEL_UNAVAILABLE",
      "PROVIDER_OUTPUT_SCHEMA_INVALID",
    ].includes(error.responseCode);
  }
  return error instanceof TypeError;
}

function waitForContributionRetry(delay: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, delay);
    signal.addEventListener("abort", finish, { once: true });
  });
}

export function contributionSuggestionBody(
  value: unknown,
  expectedSlug: string,
  expectedStatement: string,
  supported = initialGuidedOnboardingState().locales.supported,
): ContributionSuggestionBody | null {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, [
      "slug",
      "original_statement",
      "proposal",
      "confirmed",
    ]) ||
    value.slug !== expectedSlug ||
    value.original_statement !== expectedStatement ||
    value.confirmed !== false ||
    !isRecord(value.proposal) ||
    !hasOnlyKeys(
      value.proposal,
      value.proposal.tags === undefined
        ? ["role", "summary", "claims"]
        : ["role", "summary", "tags", "claims"],
    ) ||
    (value.proposal.tags !== undefined &&
      (!Array.isArray(value.proposal.tags) ||
        value.proposal.tags.some(
          (tag) =>
            typeof tag !== "string" ||
            !tag.trim() ||
            Array.from(tag).length > 64,
        ))) ||
    !isLocalizedContribution(value.proposal.role, supported) ||
    !isLocalizedContribution(value.proposal.summary, supported) ||
    !Array.isArray(value.proposal.claims) ||
    value.proposal.claims.length > 8
  ) {
    return null;
  }
  const identifiers = new Set<string>();
  for (const claim of value.proposal.claims) {
    if (
      !isRecord(claim) ||
      !hasOnlyKeys(claim, ["id", "kind", "statement"]) ||
      typeof claim.id !== "string" ||
      !/^[a-z][a-z0-9_-]{2,63}$/.test(claim.id) ||
      identifiers.has(claim.id) ||
      typeof claim.kind !== "string" ||
      !["role", "responsibility", "achievement", "context"].includes(
        claim.kind,
      ) ||
      !isLocalizedContribution(claim.statement, supported)
    ) {
      return null;
    }
    identifiers.add(claim.id);
  }
  return value as unknown as ContributionSuggestionBody;
}

export function takeLocalLaunchGrant(
  hash: string,
  clearFragment: () => void,
): string | null {
  if (!hash) return null;

  const values = new URLSearchParams(
    hash.startsWith("#") ? hash.slice(1) : hash,
  ).getAll("local-launch");
  clearFragment();
  return values.length === 1 && values[0].length > 0 ? values[0] : null;
}

function batchOperationError(
  error: unknown,
  scope: BatchOperationError["scope"],
): BatchOperationError {
  return {
    scope,
    code: error instanceof Error ? error.message : "REQUEST_FAILED",
    retryAfterSeconds:
      error instanceof AdminRequestError ? error.retryAfterSeconds : undefined,
    requestId: error instanceof AdminRequestError ? error.requestId : undefined,
  };
}

function batchJobStatus(state: string): BatchJobStatus {
  const statuses: readonly BatchJobStatus[] = [
    "queued",
    "running",
    "paused",
    "cancelling",
    "cancelled",
    "completed",
    "completed_with_errors",
    "failed",
  ];
  return statuses.includes(state as BatchJobStatus)
    ? (state as BatchJobStatus)
    : "failed";
}

function batchRepositoryState(state: string): BatchRepositoryState {
  const states: readonly BatchRepositoryState[] = [
    "queued",
    "active",
    "waiting_rate_limit",
    "needs_retry_confirmation",
    "failed",
    "cancelled",
    "complete",
  ];
  if (states.includes(state as BatchRepositoryState)) {
    return state as BatchRepositoryState;
  }
  const activeStages: readonly BatchRepositoryStage[] = [
    "resolving_commit",
    "fetching_source",
    "filtering",
    "indexing",
    "embedding",
    "generating",
    "validating",
    "cleaning_up",
  ];
  return activeStages.includes(state as BatchRepositoryStage)
    ? "active"
    : "failed";
}

function batchRepositoryStage(state: string): BatchRepositoryStage {
  const activeStages: readonly BatchRepositoryStage[] = [
    "resolving_commit",
    "fetching_source",
    "filtering",
    "indexing",
    "embedding",
    "generating",
    "validating",
    "cleaning_up",
  ];
  if (activeStages.includes(state as BatchRepositoryStage)) {
    return state as BatchRepositoryStage;
  }
  if (state === "complete") return "complete";
  if (state === "failed" || state === "needs_retry_confirmation")
    return "failed";
  return "queued";
}

function retryAfterSeconds(
  retryAt: string | null | undefined,
): number | undefined {
  if (!retryAt) return undefined;
  const value = Date.parse(retryAt);
  if (Number.isNaN(value)) return undefined;
  return Math.max(0, Math.ceil((value - Date.now()) / 1000));
}

function batchItem(item: BatchItemBody): BatchRepositoryItem {
  return {
    id: item.item_id,
    slug: item.slug,
    stage: batchRepositoryStage(item.state),
    state: batchRepositoryState(item.state),
    retryable: item.retryable,
    reanalyzable: item.reanalyzable === true,
    retryBlocker: item.retry_blocker ?? undefined,
    supersededAt: item.superseded_at ?? undefined,
    cachedResultAt: item.cached_result_at ?? undefined,
    cacheReused: item.cache_reused ?? Boolean(item.cached_result_at),
    failureStage:
      item.failure_stage && item.failure_stage !== "complete"
        ? batchRepositoryStage(item.failure_stage)
        : undefined,
    executionElapsedSeconds: item.execution_elapsed_seconds,
    executionBudgetSeconds: item.execution_budget_seconds,
    generationAttemptCount: item.generation_attempt_count,
    error:
      item.error_code && item.state !== "cancelled"
        ? {
            scope: "repository",
            code: item.error_code,
            reason: item.error_reason ?? undefined,
            retryAfterSeconds: retryAfterSeconds(item.retry_at),
          }
        : null,
  };
}

function batchJob(snapshot: BatchSnapshotBody): BatchJobSnapshot {
  return {
    id: snapshot.batch_id,
    status: batchJobStatus(snapshot.state),
    items: snapshot.items.map(batchItem),
  };
}

export function restoreBatchResults(
  state: GuidedOnboardingState,
  items: readonly BatchItemBody[],
  active = false,
): GuidedOnboardingState {
  if (state.step !== "analysis") return state;
  const selected = new Set(
    selectedRepositories(state).map((repo) => repo.metadata.slug),
  );
  return items.reduce((next, item) => {
    if (item.superseded_at || !selected.has(item.slug)) return next;
    if (item.state === "complete") {
      const analysis = batchAnalysisResult(item.result);
      return guidedOnboardingReducer(
        next,
        analysis
          ? { type: "ANALYSIS_COMPLETED", slug: item.slug, analysis }
          : { type: "ANALYSIS_UNAVAILABLE", slug: item.slug },
      );
    }
    if (
      ["failed", "cancelled", "needs_retry_confirmation"].includes(item.state)
    ) {
      return guidedOnboardingReducer(next, {
        type: "ANALYSIS_UNAVAILABLE",
        slug: item.slug,
        errorCode:
          item.state === "cancelled"
            ? "CANCELLED"
            : (item.error_reason ?? item.error_code ?? "PROVIDER_ERROR"),
      });
    }
    if (active) {
      return guidedOnboardingReducer(next, {
        type: "ANALYSIS_STARTED",
        slug: item.slug,
      });
    }
    return next;
  }, state);
}

export function elapsedSeconds(snapshot: BatchSnapshotBody): number {
  // Server active clocks exclude owner pauses and capacity/rate-reset waits.
  return Math.max(
    0,
    ...snapshot.items
      .map((item) => item.execution_elapsed_seconds)
      .filter(
        (value): value is number =>
          typeof value === "number" && Number.isFinite(value),
      ),
  );
}

function terminalCount(snapshot: BatchSnapshotBody): number {
  if (typeof snapshot.progress.terminal === "number") {
    return snapshot.progress.terminal;
  }
  return snapshot.items.filter((item) =>
    ["complete", "failed", "cancelled", "needs_retry_confirmation"].includes(
      item.state,
    ),
  ).length;
}

function batchProgress(
  snapshot: BatchSnapshotBody,
  plan: BatchPreflightBody | null,
  announcement: BatchProgressAnnouncement | null,
): BatchProgressState {
  const elapsed = elapsedSeconds(snapshot);
  const duration = batchDuration(plan?.duration ?? null);
  const status = batchJobStatus(snapshot.state);
  const estimateReliable =
    duration !== null &&
    ["queued", "running"].includes(status) &&
    !snapshot.items.some((item) =>
      [
        "waiting_rate_limit",
        "waiting_reconnection",
        "needs_retry_confirmation",
      ].includes(item.state),
    ) &&
    elapsed < duration.maximumSeconds;
  const estimatedRemaining =
    duration && estimateReliable
      ? {
          ...duration,
          minimumSeconds: Math.max(0, duration.minimumSeconds - elapsed),
          maximumSeconds: Math.max(0, duration.maximumSeconds - elapsed),
        }
      : null;
  return {
    totalItems: snapshot.progress.total,
    processedItems: terminalCount(snapshot),
    successfulItems: snapshot.progress.complete,
    activeItems: snapshot.progress.active,
    failedItems: snapshot.progress.failed,
    attentionItems: snapshot.progress.needs_retry_confirmation,
    cancelledItems: snapshot.progress.cancelled,
    elapsedSeconds: elapsed,
    reportedAt: performance.now(),
    overdue: Boolean(
      duration &&
        elapsed > duration.maximumSeconds &&
        ["queued", "running"].includes(status),
    ),
    estimatedRemaining,
    effectiveConcurrency: plan
      ? Math.min(plan.capacity.generation, plan.capacity.whole_job_items)
      : null,
    serverConcurrency: plan?.capacity.whole_job_items ?? null,
    announcement,
  };
}

function isTerminalBatch(state: BatchJobStatus): boolean {
  return ["cancelled", "completed", "completed_with_errors", "failed"].includes(
    state,
  );
}

export function shouldApplyBatchSnapshot(
  activeBatchId: string | null,
  incomingBatchId: string,
  requestGeneration: number,
  currentGeneration: number,
): boolean {
  return (
    requestGeneration === currentGeneration &&
    (activeBatchId === null || activeBatchId === incomingBatchId)
  );
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || typeof value === "number";
}

function repositoryFact(value: unknown): RepositoryFact | null {
  if (!value || typeof value !== "object") return null;
  const fact = value as Record<string, unknown>;
  if (
    fact.evidence_class !== "REPOSITORY_FACT" ||
    typeof fact.evidence_id !== "string" ||
    typeof fact.path !== "string" ||
    !isNullableNumber(fact.start_line) ||
    !isNullableNumber(fact.end_line) ||
    typeof fact.url !== "string" ||
    !fact.url.startsWith("https://github.com/")
  ) {
    return null;
  }
  return fact as unknown as RepositoryFact;
}

function isLocalizedText(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const text = value as Record<string, unknown>;
  return (
    hasOnlyKeys(text, [...ANALYSIS_LOCALES]) &&
    ANALYSIS_LOCALES.every((tag) => typeof text[tag] === "string")
  );
}

function modelInference(value: unknown): ModelInference | null {
  if (!value || typeof value !== "object") return null;
  const inference = value as Record<string, unknown>;
  if (
    inference.evidence_class !== "MODEL_INFERENCE" ||
    !isLocalizedText(inference.title) ||
    !isLocalizedText(inference.statement) ||
    !Array.isArray(inference.supporting_evidence_ids) ||
    !inference.supporting_evidence_ids.every(
      (evidenceId) => typeof evidenceId === "string",
    )
  ) {
    return null;
  }
  return inference as unknown as ModelInference;
}

export function batchAnalysisResult(
  result: Record<string, unknown> | null | undefined,
): RepositoryAnalysis | null {
  if (!result || typeof result !== "object") return null;
  const repository = result.repository;
  if (!repository || typeof repository !== "object") return null;
  const values = repository as Record<string, unknown>;
  if (
    (values.description !== undefined &&
      values.description !== null &&
      (typeof values.description !== "string" ||
        Array.from(values.description).length > 500)) ||
    (values.primary_language !== undefined &&
      values.primary_language !== null &&
      (typeof values.primary_language !== "string" ||
        Array.from(values.primary_language).length > 100)) ||
    (values.topics !== undefined &&
      (!Array.isArray(values.topics) ||
        values.topics.length > 20 ||
        !values.topics.every(
          (topic) =>
            typeof topic === "string" &&
            Array.from(topic).length > 0 &&
            Array.from(topic).length <= 64,
        )))
  )
    return null;
  if (
    typeof values.slug !== "string" ||
    typeof values.commit_sha !== "string" ||
    typeof values.default_branch !== "string" ||
    typeof values.html_url !== "string" ||
    !Array.isArray(result.facts) ||
    !Array.isArray(result.inferences) ||
    !result.skipped_summary ||
    typeof result.skipped_summary !== "object"
  ) {
    return null;
  }
  const facts = result.facts.map(repositoryFact);
  const inferences = result.inferences.map(modelInference);
  const skippedSummary = result.skipped_summary as Record<string, unknown>;
  if (
    facts.some((fact) => fact === null) ||
    inferences.some((inference) => inference === null) ||
    typeof skippedSummary.count !== "number" ||
    !Array.isArray(skippedSummary.reasons) ||
    !skippedSummary.reasons.every((reason) => typeof reason === "string")
  ) {
    return null;
  }
  return {
    repository: {
      slug: values.slug,
      commit_sha: values.commit_sha,
      default_branch: values.default_branch,
      html_url: values.html_url,
      ...(typeof values.description === "string" || values.description === null
        ? { description: values.description }
        : {}),
      ...(typeof values.primary_language === "string" ||
      values.primary_language === null
        ? { primary_language: values.primary_language }
        : {}),
      ...(Array.isArray(values.topics)
        ? { topics: values.topics as string[] }
        : {}),
    },
    facts: facts as RepositoryFact[],
    inferences: inferences as ModelInference[],
    skipped_summary: {
      count: skippedSummary.count,
      reasons: skippedSummary.reasons as string[],
    },
  };
}

function parseBatchEvent(data: string): BatchEventBody | null {
  try {
    const value = JSON.parse(data) as Partial<BatchEventBody>;
    if (
      typeof value.event_id !== "number" ||
      typeof value.batch_id !== "string" ||
      typeof value.event_type !== "string"
    ) {
      return null;
    }
    return value as BatchEventBody;
  } catch {
    return null;
  }
}

export function loginErrorMessage(locale: Locale, error: unknown): string {
  if (error instanceof Error && error.message === "SERVICE_NOT_READY") {
    return copyFor(
      locale,
      "管理員服務尚未就緒。請在部署主機設定 REPONPC_IP_HASH_KEY_FILE，重新啟動服務後再試。",
      "Admin sign-in is not ready. Configure REPONPC_IP_HASH_KEY_FILE on the deployment host, restart the service, and try again.",
    );
  }

  return copyFor(
    locale,
    "登入失敗，請檢查帳號密碼後重試。",
    "Sign-in failed. Check your username and password, then try again.",
  );
}

export function setupErrorMessage(locale: Locale, error: unknown): string {
  if (error instanceof Error && error.message === "SETUP_DENIED") {
    return copyFor(
      locale,
      "設定碼無效或已過期。請在部署主機重新產生設定碼後再試。",
      "The setup code is invalid or expired. Generate a new code on the deployment host and try again.",
    );
  }

  return copyFor(
    locale,
    "建立管理員失敗。請再試一次。",
    "Administrator setup failed. Try again.",
  );
}

export function adminDataErrorMessage(locale: Locale, error: unknown): string {
  if (error instanceof Error && error.message === "SERVICE_NOT_READY") {
    return copyFor(
      locale,
      "已登入，但本機作品集管理尚未就緒。",
      "You are signed in, but local portfolio management is not ready.",
    );
  }

  return copyFor(
    locale,
    "無法載入管理資料。",
    "Admin data could not be loaded.",
  );
}

function modelConnectionErrorMessage(locale: Locale, error: unknown): string {
  const code = error instanceof Error ? error.message : "REQUEST_FAILED";
  return modelConnectionFailureMessage(locale, {
    code,
    requestId: error instanceof AdminRequestError ? error.requestId : undefined,
  });
}

function chatProfileErrorMessage(locale: Locale, error: unknown): string {
  const code = error instanceof Error ? error.message : "REQUEST_FAILED";
  const messages: Record<string, [string, string]> = {
    CHAT_PROFILE_ACTIVE_IMMUTABLE: [
      "公開網站正在使用此模型，無法修改或刪除。請先到進階設定切換公開模型。",
      "The public site uses this model, so it cannot be edited or deleted. Switch the public model in advanced settings first.",
    ],
    CHAT_CONNECTION_REQUIRED: [
      "Chat 服務尚未設定，請先選擇可用的模型服務。",
      "This Chat service is not configured. Choose a configured model service first.",
    ],
    CHAT_PROBE_REQUIRED: [
      "請先測試 Chat 模型，再啟用它。",
      "Test this Chat model before using it.",
    ],
    CHAT_PROFILE_STALE: [
      "模型服務設定已變更，請重新測試後再啟用。",
      "The service changed. Test the model again before using it.",
    ],
    CHAT_PROBE_INVALID_RESPONSE: [
      "模型回應格式不符合測試要求，請修改模型或服務後重試。",
      "The model response did not pass the capability test. Edit the model or service and retry.",
    ],
  };
  const message = messages[code];
  return message
    ? copyFor(locale, message[0], message[1])
    : copyFor(
        locale,
        "模型操作未完成。請確認網路連線，查看模型卡片上的說明後重試。",
        "The model operation did not finish. Check your connection and the message on the model card, then retry.",
      );
}

export function AdminAccessPanel({
  locale,
  busy,
  error,
  passwordAvailable,
  setupStatus,
  setupStatusPending,
  username,
  password,
  setupCode,
  setupPassword,
  setupPasswordConfirmation,
  onUsernameChange,
  onPasswordChange,
  onSetupCodeChange,
  onSetupPasswordChange,
  onSetupPasswordConfirmationChange,
  onLogin,
  onSetupOwner,
  onRefreshSetupStatus,
}: AdminAccessPanelProps) {
  const setupRequired = setupStatus?.setup_required === true;
  const setupUnavailable = !setupStatusPending && setupStatus === null;
  const passwordRecoveryRequired =
    !setupStatusPending &&
    setupStatus?.setup_required === false &&
    passwordAvailable === false;
  const mode = setupStatusPending
    ? "loading"
    : setupRequired
      ? "setup"
      : passwordRecoveryRequired
        ? "recovery"
        : setupUnavailable
          ? "unavailable"
          : "login";
  const title =
    mode === "setup"
      ? copyFor(locale, "首次設定", "first-time setup")
      : mode === "login"
        ? copyFor(locale, "管理員登入", "admin sign in")
        : mode === "recovery"
          ? copyFor(locale, "恢復管理員存取", "restore admin access")
          : copyFor(locale, "管理介面", "admin console");

  return (
    <AdminAccessLayout
      locale={locale}
      mode={mode}
      headingId="admin-access-heading"
      title={
        <>
          <span className="admin-auth__product">RepoNPC</span>
          <span className="admin-auth__title-action">{title}</span>
        </>
      }
    >
      {error && (
        <p className="admin-auth__alert" role="alert">
          {error}
        </p>
      )}

      {mode === "loading" && (
        <p className="admin-auth__status" role="status">
          {copyFor(
            locale,
            "正在確認這台裝置的首次設定狀態…",
            "Checking first-time setup status for this device…",
          )}
        </p>
      )}

      {mode === "unavailable" && (
        <div className="admin-auth__content">
          <p className="admin-auth__intro">
            {copyFor(
              locale,
              "目前無法確認管理員是否已建立。請確認服務正在執行後再試一次。",
              "RepoNPC could not confirm whether an administrator exists. Check that the service is running, then try again.",
            )}
          </p>
          <button
            className="admin-auth__secondary-action px-button px-button--primary"
            disabled={busy}
            onClick={onRefreshSetupStatus}
            type="button"
          >
            {copyFor(locale, "重新檢查設定狀態", "Check status again")}
          </button>
        </div>
      )}

      {mode === "recovery" && (
        <div className="admin-auth__content">
          <p className="admin-auth__intro">
            {copyFor(
              locale,
              "這個資料目錄已有管理員，但沒有可用的密碼。請在部署主機執行下方命令設定新密碼，再重新檢查。",
              "This data directory has an administrator, but no password is available. Run the command below on the deployment host to set a new password, then check again.",
            )}
          </p>
          <code>reponpc admin set-password --data-dir &lt;dir&gt;</code>
          <button
            className="admin-auth__secondary-action px-button px-button--primary"
            disabled={busy}
            onClick={onRefreshSetupStatus}
            type="button"
          >
            {copyFor(
              locale,
              "設定密碼後重新檢查",
              "Check after setting password",
            )}
          </button>
        </div>
      )}

      {mode === "setup" && (
        <div className="admin-auth__content">
          <p className="admin-auth__intro">
            {copyFor(
              locale,
              "這裡沒有預設帳密。請使用部署主機產生的一次性設定碼，建立這個資料目錄的管理員。",
              "There is no default username or password. Use the deployment host's one-time setup code to create this data directory's administrator.",
            )}
          </p>
          <p className="admin-auth__status" role="status">
            {setupStatus?.setup_code_available
              ? copyFor(
                  locale,
                  "設定碼已就緒，現在可以建立管理員。",
                  "The setup code is ready. You can create the administrator now.",
                )
              : copyFor(
                  locale,
                  "請在部署主機執行以下任一命令，產生一次性設定碼。",
                  "Run one of these commands on the deployment host to generate a one-time setup code.",
                )}
          </p>
          {!setupStatus?.setup_code_available && (
            <>
              <div>
                <code>reponpc admin setup-code</code>
              </div>
              <div>
                <code>docker compose exec app reponpc admin setup-code</code>
              </div>
            </>
          )}
          <form className="admin-auth__form" onSubmit={onSetupOwner}>
            <div className="admin-auth__field">
              <label htmlFor="admin-setup-code">
                {copyFor(locale, "一次性設定碼", "One-time setup code")}
              </label>
              <input
                className="px-field"
                autoComplete="one-time-code"
                id="admin-setup-code"
                onChange={(event) => onSetupCodeChange(event.target.value)}
                required
                spellCheck={false}
                value={setupCode}
              />
            </div>
            <div className="admin-auth__field">
              <label htmlFor="admin-setup-username">
                {copyFor(locale, "管理員帳號", "Administrator username")}
              </label>
              <input
                className="px-field"
                autoComplete="username"
                id="admin-setup-username"
                maxLength={64}
                onChange={(event) => onUsernameChange(event.target.value)}
                required
                spellCheck={false}
                value={username}
              />
            </div>
            <div className="admin-auth__field">
              <label htmlFor="admin-setup-password">
                {copyFor(locale, "密碼", "Password")}
              </label>
              <input
                className="px-field"
                aria-describedby="admin-password-requirements"
                autoComplete="new-password"
                id="admin-setup-password"
                maxLength={128}
                onChange={(event) => onSetupPasswordChange(event.target.value)}
                required
                type="password"
                value={setupPassword}
              />
              <small
                className="admin-auth__field-help"
                id="admin-password-requirements"
              >
                {copyFor(
                  locale,
                  "密碼須為 15–128 個字元。可使用任何字元。請避開常見密碼。",
                  "Use 15–128 characters for your password. You can use any characters. Avoid common passwords.",
                )}
              </small>
            </div>
            <div className="admin-auth__field">
              <label htmlFor="admin-setup-password-confirmation">
                {copyFor(locale, "確認密碼", "Confirm password")}
              </label>
              <input
                className="px-field"
                autoComplete="new-password"
                id="admin-setup-password-confirmation"
                maxLength={128}
                onChange={(event) =>
                  onSetupPasswordConfirmationChange(event.target.value)
                }
                required
                type="password"
                value={setupPasswordConfirmation}
              />
            </div>
            <button
              className="px-button px-button--primary"
              disabled={busy}
              type="submit"
            >
              {busy
                ? copyFor(locale, "建立中…", "Creating…")
                : copyFor(locale, "建立我的管理員", "Create my administrator")}
            </button>
          </form>
          <p className="admin-auth__privacy-note">
            {copyFor(
              locale,
              "帳號、密碼雜湊（單向轉換值）與登入工作階段都留在本機。存放於 runtime-data 資料夾，不會寫入 GitHub。",
              "The username, password hash, and sessions stay in local runtime-data and are never written to GitHub.",
            )}
          </p>
        </div>
      )}

      {mode === "login" && (
        <div className="admin-auth__content">
          <p className="admin-auth__intro">
            {copyFor(
              locale,
              "請使用你建立的管理員帳號密碼登入。",
              "Sign in with the administrator username and password you created.",
            )}
          </p>
          <form className="admin-auth__form" onSubmit={onLogin}>
            <div className="admin-auth__field">
              <label htmlFor="admin-username">
                {copyFor(locale, "管理員帳號", "Username")}
              </label>
              <input
                className="px-field"
                autoComplete="username"
                id="admin-username"
                maxLength={64}
                onChange={(event) => onUsernameChange(event.target.value)}
                required
                spellCheck={false}
                value={username}
              />
            </div>
            <div className="admin-auth__field">
              <label htmlFor="admin-password">
                {copyFor(locale, "密碼", "Password")}
              </label>
              <input
                className="px-field"
                autoComplete="current-password"
                id="admin-password"
                maxLength={1024}
                onChange={(event) => onPasswordChange(event.target.value)}
                required
                type="password"
                value={password}
              />
            </div>
            <button
              className="px-button px-button--primary"
              disabled={busy}
              type="submit"
            >
              {busy
                ? copyFor(locale, "登入中…", "Signing in…")
                : copyFor(locale, "登入管理介面", "Sign in to admin")}
            </button>
          </form>
          <p className="admin-auth__privacy-note">
            {copyFor(
              locale,
              "RepoNPC 沒有預設帳密。首次設定者建立這組帳密。帳密只保存在本機。RepoNPC 不會將帳密推送到 GitHub。",
              "RepoNPC has no default username or password. The first person to configure RepoNPC creates them. These credentials stay only on the local host. RepoNPC never sends them to GitHub.",
            )}
          </p>
        </div>
      )}
    </AdminAccessLayout>
  );
}

export function AdminPage({
  locale,
  onLocaleChange,
}: {
  locale: Locale;
  onLocaleChange?: (locale: Locale) => void;
}) {
  const [confirmDialog, confirm] = useConfirmDialog(locale);
  const [clearOldResult, setClearOldResult] = useState<number | null>(null);
  // Per page session only: never written to the persisted guided state.
  const [analysisRunTimeByRepo, setAnalysisRunTimeByRepo] = useState<
    ReadonlyMap<string, AnalysisRunTime>
  >(() => new Map());
  const seenActiveItemIds = useRef<Set<string>>(new Set());
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [setupPasswordConfirmation, setSetupPasswordConfirmation] =
    useState("");
  const [setupStatus, setSetupStatus] = useState<SetupStatusBody | null>(null);
  const [setupStatusPending, setSetupStatusPending] = useState(true);
  const [passwordAvailable, setPasswordAvailable] = useState<boolean | null>(
    null,
  );
  const [accessState, setAccessState] = useState<AdminAccessState>("checking");
  const [csrfToken, setCsrfToken] = useState("");
  const [draft, setDraft] = useState("");
  const [localRevision, setLocalRevision] = useState<string | null>(null);
  const [characterSprite, setCharacterSprite] = useState<string | null>(null);
  const [publicationOpen, setPublicationOpen] = useState(false);
  const [publicationSavePending, setPublicationSavePending] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [workspaceBlocked, setWorkspaceBlocked] =
    useState<WorkspaceBlockedKind | null>(null);
  const workspaceBlockedSequence = useRef(0);
  const [validation, setValidation] = useState<AdminValidation | null>(null);
  const [preview, setPreview] = useState<AdminPreview | null>(null);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const indexStatusGeneration = useRef(0);
  const [activeCharacter, setActiveCharacter] = useState<
    PublicProfile["character"] | null
  >(null);
  const activeCharacterGeneration = useRef(0);
  const storedDraft = useRef({
    content: "",
    sprite_base64: null as string | null,
  });
  const [embeddingProfiles, setEmbeddingProfiles] = useState<
    EmbeddingProfileView[]
  >([]);
  const [embeddingModelCatalog, setEmbeddingModelCatalog] = useState<
    EmbeddingModelCatalogEntry[]
  >([]);
  const [modelConnections, setModelConnections] = useState<
    ModelConnectionView[]
  >([]);
  const [installedState, setInstalledState] = useState<{
    connectionId: string;
    connectionRevision: number | null;
    status: "idle" | "loading" | "loaded" | "failed";
    models: string[];
  }>({
    connectionId: "",
    connectionRevision: null,
    status: "idle",
    models: [],
  });
  const installedGeneration = useRef(0);
  useEffect(() => {
    if (!installedState.connectionId) return;
    const current = modelConnections.find(
      (item) => item.connection_id === installedState.connectionId,
    );
    if (
      !current ||
      current.provider !== "ollama" ||
      current.revision !== installedState.connectionRevision
    ) {
      installedGeneration.current += 1;
      setInstalledState({
        connectionId: "",
        connectionRevision: null,
        status: "idle",
        models: [],
      });
    }
  }, [
    modelConnections,
    installedState.connectionId,
    installedState.connectionRevision,
  ]);
  const modelRequests = useRef({
    chat: new ModelSetupRequests(),
    embedding: new ModelSetupRequests(),
    connection: new ModelSetupRequests(),
    selection: new ModelSetupRequests(),
  });
  const [chatProfilesLoading, setChatProfilesLoading] = useState(false);
  const [embeddingProfilesLoading, setEmbeddingProfilesLoading] =
    useState(false);
  const [modelConnectionsLoading, setModelConnectionsLoading] = useState(false);
  const [chatProfilesNotice, setChatProfilesNotice] = useState<{
    format: (locale: Locale) => string;
  } | null>(null);
  const [embeddingProfilesNotice, setEmbeddingProfilesNotice] = useState<{
    format: (locale: Locale) => string;
  } | null>(null);
  const [modelConnectionsNotice, setModelConnectionsNotice] =
    useState<ModelConnectionFeedback | null>(null);
  const [serviceSaveNotice, setServiceSaveNotice] = useState<{
    id: number;
    message: (locale: Locale) => string;
  } | null>(null);
  const serviceSaveSequence = useRef(0);
  const [chatProbeId, setChatProbeId] = useState<string | null>(null);
  const [embeddingProbeId, setEmbeddingProbeId] = useState<string | null>(null);
  const [lastTestedChatId, setLastTestedChatId] = useState<string | null>(null);
  const [lastTestedEmbeddingId, setLastTestedEmbeddingId] = useState<
    string | null
  >(null);
  const [embeddingProfilesPending, setEmbeddingProfilesPending] =
    useState(false);
  const [embeddingProfilesError, setEmbeddingProfilesError] = useState<{
    format: (locale: Locale) => string;
  } | null>(null);
  const [modelConnectionsPending, setModelConnectionsPending] = useState(false);
  const [modelConnectionsError, setModelConnectionsError] =
    useState<ModelConnectionFeedback | null>(null);
  const [chatProfiles, setChatProfiles] = useState<ChatProfileView[]>([]);
  const [catalogChoice, setCatalogChoice] = useState<ModelGuidanceEntry | null>(
    null,
  );
  const [chatProfilesPending, setChatProfilesPending] = useState(false);
  const [chatProfilesError, setChatProfilesError] = useState<{
    format: (locale: Locale) => string;
  } | null>(null);
  const [analysisSelection, setAnalysisSelection] =
    useState<AnalysisSelectionView | null>(null);
  const [analysisSelectionPending, setAnalysisSelectionPending] =
    useState(false);
  const [analysisSelectionError, setAnalysisSelectionError] = useState<{
    format: (locale: Locale) => string;
  } | null>(null);
  const [snippet, setSnippet] = useState<SnippetBody | null>(null);
  const [busy, setBusy] = useState(false);
  const [adminErrors, dispatchAdminError] = useReducer(
    adminErrorStateReducer,
    initialAdminErrorState,
  );
  const [baseConfig, setBaseConfig] = useState<Record<string, unknown> | null>(
    null,
  );
  const [guidedErrorFields, setGuidedErrorFields] = useState<
    GuidedFieldError[]
  >([]);
  const [guidedState, setGuidedState] = useState(() =>
    initialGuidedOnboardingState(),
  );
  const guidedStateRef = useRef(guidedState);
  guidedStateRef.current = guidedState;
  const pendingStoredValidation = useRef(false);
  const pendingStoredMode = useRef<"guided" | "advanced" | null>(null);
  const [configErrorIssues, setConfigErrorIssues] = useState<
    ConfigValidationField[] | null
  >(null);
  // Set once the server accepts a model pair so the next render, which holds the
  // updated onboarding state, leaves the models step in the same click.
  const [advanceFromModels, setAdvanceFromModels] = useState(false);
  useEffect(() => {
    if (!advanceFromModels) return;
    setAdvanceFromModels(false);
    if (guidedState.step === "models" && guidedState.modelsConfigured)
      applyGuidedAction({ type: "COMPLETE_MODEL_SETUP" });
    // Runs only when the flag is raised; that render already holds the updated state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanceFromModels]);
  const [characterWorkspaceOpen, setCharacterWorkspaceOpen] = useState(false);
  const workspaceMode: AdminWorkspaceMode = maintenanceOpen
    ? "maintenance"
    : characterWorkspaceOpen
      ? "character"
      : publicationOpen
        ? "publish"
        : guidedState.mode;
  const previousWorkspaceMode = useRef<AdminWorkspaceMode>(workspaceMode);
  const workspaceModeRef = useRef<AdminWorkspaceMode>(workspaceMode);
  workspaceModeRef.current = workspaceMode;
  const publicationSavePendingRef = useRef(false);
  publicationSavePendingRef.current = publicationSavePending;
  const [guidedResumeReady, setGuidedResumeReady] = useState(false);
  const [retiredProgress, setRetiredProgress] = useState<string | null>(null);
  const [invalidLanguages, setInvalidLanguages] = useState(false);
  const guidedResumeFound = useRef(false);
  const resumedSyncedDraftDigest = useRef<string | undefined>(undefined);
  const modelResumeEvidence = useRef({
    connections: false,
    chat: false,
    testedEmbedding: false,
  });
  const draftHydrated = useRef(false);
  const currentLocale = useRef(locale);
  currentLocale.current = locale;
  const currentDraft = useRef(draft);
  currentDraft.current = draft;
  const localHydrationGeneration = useRef(0);
  const [batchPreflight, setBatchPreflight] = useState<BatchPreflightState>({
    status: "idle",
  });
  const [batchPlan, setBatchPlan] = useState<BatchPreflightBody | null>(null);
  const batchPlanRef = useRef<BatchPreflightBody | null>(null);
  const [batchSnapshot, setBatchSnapshot] = useState<BatchJobSnapshot | null>(
    null,
  );
  const [batchRecovery, setBatchRecovery] = useState(false);
  const [batchProgressState, setBatchProgressState] =
    useState<BatchProgressState | null>(null);
  const [batchStream, setBatchStream] = useState<BatchSseState>({
    connection: "idle",
    reconnectAttempts: 0,
    lastEventId: null,
  });
  const [batchActions, setBatchActions] = useState<BatchActionState>({
    pending: null,
    error: null,
  });
  const [completedSingleAnalysisSlug, setCompletedSingleAnalysisSlug] =
    useState<string | null>(null);
  const [batchCreatePending, setBatchCreatePending] = useState(false);
  const [activeBatchLoaded, setActiveBatchLoaded] = useState(false);
  const batchEventSource = useRef<EventSource | null>(null);
  const activeBatchId = useRef<string | null>(null);
  const batchLastEventId = useRef<string | null>(null);
  const batchAnnouncement = useRef<{
    batchId: string;
    terminalItems: number;
    announcedAt: number;
  } | null>(null);
  const batchIdempotency = useRef<{ planId: string; key: string } | null>(null);
  const reanalysisIdempotency = useRef<{
    batchId: string;
    itemId: string;
    modelSelection: "frozen" | "current";
    confirmModelChange: boolean;
    expectedSelectionGeneration: number | null;
    key: string;
  } | null>(null);
  const batchSnapshotBody = useRef<BatchSnapshotBody | null>(null);
  const batchMutationPending = useRef(false);
  const batchSnapshotGeneration = useRef(0);
  const contributionRequestGeneration = useRef(0);
  const contributionRequestPending = useRef<number | null>(null);
  const draftRequestGeneration = useRef(0);
  const draftRequestPending = useRef<number | null>(null);
  const addClaimRequestGeneration = useRef(0);
  const addClaimRequestPending = useRef<number | null>(null);
  const [contributionPendingSlug, setContributionPendingSlug] = useState<
    string | null
  >(null);
  const [contributionBatch, setContributionBatch] = useState<{
    done: number;
    total: number;
    retry?: number;
  } | null>(null);
  const [contributionFeedback, setContributionFeedback] =
    useState<ContributionFeedback>(() => ({ failures: new Map() }));
  const contributionBatchAbort = useRef<AbortController | null>(null);
  const contributionRequestAbort = useRef<AbortController | null>(null);
  const accessBootstrapStarted = useRef(false);
  const authenticated = Boolean(csrfToken);

  const invalidateContributionRequest = useCallback((releaseBusy: boolean) => {
    const ownedBusyState = contributionRequestPending.current !== null;
    contributionRequestGeneration.current += 1;
    contributionBatchAbort.current?.abort();
    contributionBatchAbort.current = null;
    contributionRequestAbort.current?.abort();
    contributionRequestAbort.current = null;
    contributionRequestPending.current = null;
    if (releaseBusy) setContributionBatch(null);
    if (releaseBusy && ownedBusyState) {
      setContributionPendingSlug(null);
      setBusy(false);
    }
  }, []);

  const invalidateDraftRequest = useCallback((releaseBusy: boolean) => {
    const ownedBusyState = draftRequestPending.current !== null;
    draftRequestGeneration.current += 1;
    draftRequestPending.current = null;
    if (releaseBusy && ownedBusyState) setBusy(false);
  }, []);

  const invalidateAddClaimRequest = useCallback((releaseBusy: boolean) => {
    const ownedBusyState = addClaimRequestPending.current !== null;
    addClaimRequestGeneration.current += 1;
    addClaimRequestPending.current = null;
    if (releaseBusy && ownedBusyState) setBusy(false);
  }, []);

  const handlePublicationSavePendingChange = useCallback(
    (pending: boolean) => {
      publicationSavePendingRef.current = pending;
      if (pending) invalidateAddClaimRequest(true);
      setPublicationSavePending(pending);
    },
    [invalidateAddClaimRequest],
  );

  useEffect(
    () => () => {
      invalidateContributionRequest(false);
      invalidateDraftRequest(false);
      invalidateAddClaimRequest(false);
    },
    [
      invalidateAddClaimRequest,
      invalidateContributionRequest,
      invalidateDraftRequest,
    ],
  );

  const sendAdminRequest = useCallback(
    async function sendAdminRequest(
      path: string,
      init?: RequestInit,
    ): Promise<Response> {
      const response = await fetch(path, {
        credentials: "same-origin",
        ...init,
        headers: {
          ...(init?.body instanceof FormData
            ? {}
            : { "Content-Type": "application/json" }),
          ...(init?.method && init.method !== "GET" && csrfToken
            ? { "X-CSRF-Token": csrfToken }
            : {}),
          ...init?.headers,
        },
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: {
            code?: string;
            details?: { reason?: string; fields?: unknown };
            retry_after_seconds?: number;
            request_id?: string;
          };
        } | null;
        const code =
          body !== null && typeof body === "object" && "error" in body
            ? (body.error?.details?.reason ?? body.error?.code)
            : "REQUEST_FAILED";
        const retryAfterSeconds =
          body !== null && typeof body === "object" && "error" in body
            ? body.error?.retry_after_seconds
            : undefined;
        const responseRequestId =
          body !== null && typeof body === "object" && "error" in body
            ? body.error?.request_id
            : undefined;
        throw new AdminRequestError(
          code ?? "REQUEST_FAILED",
          response.status,
          retryAfterSeconds,
          responseRequestId ??
            response.headers.get("X-Request-ID") ??
            undefined,
          body?.error?.details?.fields,
          body?.error?.code,
          path === "/api/admin/onboarding/contributions/suggest"
            ? contributionWireDetails(body?.error?.details)
            : undefined,
        );
      }
      return response;
    },
    [csrfToken],
  );

  const request = useCallback(
    async function request<T>(path: string, init?: RequestInit): Promise<T> {
      const response = await sendAdminRequest(path, init);
      return (await response.json().catch(() => null)) as T;
    },
    [sendAdminRequest],
  );

  const refreshIndexStatus = useCallback(async () => {
    const generation = ++indexStatusGeneration.current;
    try {
      const next = await request<AdminStatus>("/api/admin/index/status");
      if (indexStatusGeneration.current === generation) {
        setStatus(next);
      }
    } catch {
      // Keep the last known status if a background refresh fails.
    }
  }, [request]);

  const handleMaintenanceStatusChange = useCallback(
    (next: MaintenanceStatus) => {
      indexStatusGeneration.current += 1;
      setStatus((current) =>
        mergeMaintenanceStatusIntoAdminStatus(current, next),
      );
      void refreshIndexStatus();
    },
    [refreshIndexStatus],
  );

  useEffect(() => {
    const previous = previousWorkspaceMode.current;
    previousWorkspaceMode.current = workspaceMode;
    if (!authenticated || workspaceMode !== "publish") {
      setPublicationSavePending(false);
    }
    if (
      authenticated &&
      workspaceMode === "advanced" &&
      previous !== "advanced"
    ) {
      void refreshIndexStatus();
    }
  }, [authenticated, refreshIndexStatus, workspaceMode]);

  useEffect(() => {
    const controller = new AbortController();
    const generation = ++activeCharacterGeneration.current;
    if (!authenticated) {
      setActiveCharacter(null);
      return;
    }
    void request<PublicProfile>("/api/public/profile", {
      signal: controller.signal,
    })
      .then((profile) => {
        if (
          !controller.signal.aborted &&
          activeCharacterGeneration.current === generation
        )
          setActiveCharacter(profile.character);
      })
      .catch(() => {
        if (
          !controller.signal.aborted &&
          activeCharacterGeneration.current === generation
        )
          setActiveCharacter(null);
      });
    return () => controller.abort();
  }, [authenticated, locale, request]);

  const onActiveSceneChange = useCallback(
    (scene: SceneAppearanceState | null) => {
      activeCharacterGeneration.current += 1;
      setActiveCharacter((current) =>
        scene
          ? {
              mode: current?.mode ?? "builtin",
              frame_duration_ms: current?.frame_duration_ms ?? 160,
              movement: current?.movement ?? "none",
              asset_url: `/api/public/character.png?rev=${scene.character_revision}`,
              revision: scene.character_revision,
              scene: scene.scene,
            }
          : null,
      );
    },
    [],
  );

  const requestIdempotentMutation = useCallback(
    async <T,>(path: string, init: RequestInit): Promise<T> => {
      try {
        return await request<T>(path, init);
      } catch (error) {
        if (error instanceof AdminRequestError) throw error;
        // A transport failure after a write has an unknown result. Reconcile
        // by repeating the exact same persisted idempotency key once.
        return request<T>(path, init);
      }
    },
    [request],
  );

  const batchSelections = useMemo(
    () =>
      selectedRepositories(guidedState).map(
        (repository): BatchSelectionBody => ({
          slug: repository.metadata.slug,
          ref: repository.ref,
          include: repository.include,
          exclude: repository.exclude,
          confirmed: true,
        }),
      ),
    [guidedState],
  );
  const batchStreamBatchId = batchSnapshot?.id ?? null;
  const batchStreamTerminal =
    batchSnapshot !== null && isTerminalBatch(batchSnapshot.status);
  useEffect(() => {
    if (
      batchPlan === null ||
      batchPreflight.status !== "ready" ||
      batchSnapshot !== null ||
      batchCreatePending
    )
      return;
    const expire = () => {
      setBatchPlan(null);
      batchPlanRef.current = null;
      batchIdempotency.current = null;
      setBatchPreflight({
        status: "failed",
        error: { scope: "preflight", code: "ANALYSIS_PLAN_STALE" },
      });
    };
    const remaining = Date.parse(batchPlan.expires_at) - Date.now();
    if (!(remaining > 0)) {
      expire();
      return;
    }
    const timer = window.setTimeout(expire, remaining);
    return () => window.clearTimeout(timer);
  }, [batchPlan, batchPreflight.status, batchSnapshot, batchCreatePending]);
  // Every batch item that reaches the page goes through here. Repositories
  // named in these items get their run time re-derived; others keep theirs.
  const recordAnalysisRunItems = useCallback(
    (items: readonly BatchItemBody[]) => {
      noteActiveItemIds(items, seenActiveItemIds.current);
      const derived = analysisRunTimes(items, seenActiveItemIds.current);
      setAnalysisRunTimeByRepo((current) => {
        const next = new Map(current);
        for (const item of items) next.delete(item.slug);
        for (const [slug, entry] of derived) next.set(slug, entry);
        return next;
      });
    },
    [],
  );

  // A new analysis for these repositories makes their earlier time stale.
  function clearAnalysisRunTimes(slugs: readonly string[]) {
    setAnalysisRunTimeByRepo((current) => {
      if (!slugs.some((slug) => current.has(slug))) return current;
      const next = new Map(current);
      for (const slug of slugs) next.delete(slug);
      return next;
    });
  }

  const applyBatchSnapshot = useCallback(
    (snapshot: BatchSnapshotBody) => {
      const job = batchJob(snapshot);
      setCompletedSingleAnalysisSlug(null);
      recordAnalysisRunItems(snapshot.items);
      if (typeof snapshot.recovery === "boolean") {
        setBatchRecovery(snapshot.recovery && isTerminalBatch(job.status));
      } else if (
        !isTerminalBatch(job.status) ||
        (activeBatchId.current !== null &&
          activeBatchId.current !== snapshot.batch_id)
      ) {
        setBatchRecovery(false);
      }
      const terminalItems = terminalCount(snapshot);
      const now = Date.now();
      const previousAnnouncement = batchAnnouncement.current;
      const shouldAnnounce =
        previousAnnouncement?.batchId !== snapshot.batch_id ||
        (terminalItems > (previousAnnouncement?.terminalItems ?? 0) &&
          now - (previousAnnouncement?.announcedAt ?? 0) >= 5_000) ||
        isTerminalBatch(job.status);
      const announcement = shouldAnnounce
        ? { processedItems: terminalItems, totalItems: snapshot.progress.total }
        : null;
      if (shouldAnnounce) {
        batchAnnouncement.current = {
          batchId: snapshot.batch_id,
          terminalItems,
          announcedAt: now,
        };
      }

      if (
        activeBatchId.current !== null &&
        activeBatchId.current !== snapshot.batch_id &&
        snapshot.source_batch_id
      ) {
        batchPlanRef.current = null;
        setBatchPlan(null);
        setBatchPreflight({ status: "idle" });
      }
      activeBatchId.current = snapshot.batch_id;
      batchSnapshotBody.current = snapshot;
      setBatchSnapshot(job);
      setBatchProgressState(
        batchProgress(snapshot, batchPlanRef.current, announcement),
      );
      if (isTerminalBatch(job.status)) {
        batchEventSource.current?.close();
        batchEventSource.current = null;
        setBatchStream((current) => ({
          ...current,
          connection: "complete",
        }));
      }
      setGuidedState((current) =>
        restoreBatchResults(
          current,
          snapshot.items,
          !isTerminalBatch(job.status),
        ),
      );
    },
    [recordAnalysisRunItems],
  );

  const refreshBatchSnapshot = useCallback(
    async (batchId: string, generation = batchSnapshotGeneration.current) => {
      const snapshot = await request<BatchSnapshotBody>(
        `/api/admin/onboarding/analysis-batches/${encodeURIComponent(batchId)}`,
      );
      if (
        shouldApplyBatchSnapshot(
          activeBatchId.current,
          batchId,
          generation,
          batchSnapshotGeneration.current,
        )
      ) {
        applyBatchSnapshot(snapshot);
        return true;
      }
      return false;
    },
    [applyBatchSnapshot, request],
  );

  const refreshSetupStatus = useCallback(async () => {
    setSetupStatusPending(true);
    try {
      const currentStatus = await request<SetupStatusBody>("/api/admin/setup");
      setSetupStatus(currentStatus);
    } catch (setupStatusError) {
      setSetupStatus(null);
      throw setupStatusError;
    } finally {
      setSetupStatusPending(false);
    }
  }, [request]);

  const refreshEmbeddingProfiles = useCallback(async () => {
    setEmbeddingProfilesLoading(true);
    setEmbeddingProfilesNotice(null);
    try {
      await modelRequests.current.embedding.read(
        async () => {
          const profiles = await request<{ profiles: EmbeddingProfileView[] }>(
            "/api/admin/embedding-profiles",
          );
          const catalog = await request<{
            models: EmbeddingModelCatalogEntry[];
          }>("/api/admin/embedding-models/catalog").catch(() => ({
            models: [],
          }));
          return { profiles, catalog };
        },
        ({ profiles, catalog }) => {
          modelResumeEvidence.current.testedEmbedding = profiles.profiles.some(
            (profile) => profile.last_probed_at != null,
          );
          setEmbeddingProfiles(profiles.profiles);
          setEmbeddingModelCatalog(catalog.models);
        },
      );
    } catch {
      setEmbeddingProfilesNotice({
        format: (locale) =>
          copyFor(
            locale,
            "清單更新失敗，已完成的操作仍然保留。請按「重新整理」再讀取。",
            "The list could not refresh, but RepoNPC keeps completed changes. Select Refresh to reload the list.",
          ),
      });
    } finally {
      setEmbeddingProfilesLoading(false);
    }
  }, [request]);

  const refreshModelConnections = useCallback(
    async (scope: ModelConnectionScope = "chat") => {
      setModelConnectionsLoading(true);
      setModelConnectionsNotice(null);
      try {
        await modelRequests.current.connection.read(
          () =>
            request<{ connections: ModelConnectionView[] }>(
              "/api/admin/model-connections",
            ),
          (value) => {
            modelResumeEvidence.current.connections =
              value.connections.length > 0;
            setModelConnections(value.connections);
          },
        );
      } catch {
        setModelConnectionsNotice({
          scope,
          message: (locale) =>
            copyFor(
              locale,
              "服務清單更新失敗，已完成的操作仍然保留。請按「重新整理」再讀取。",
              "The service list could not refresh, but RepoNPC keeps completed changes. Select Refresh to reload the list.",
            ),
        });
      } finally {
        setModelConnectionsLoading(false);
      }
    },
    [request],
  );

  const refreshChatProfiles = useCallback(async () => {
    setChatProfilesLoading(true);
    setChatProfilesNotice(null);
    try {
      await modelRequests.current.chat.read(
        () =>
          request<{ profiles: ChatProfileView[] }>("/api/admin/chat-profiles"),
        (value) => {
          modelResumeEvidence.current.chat = value.profiles.length > 0;
          setChatProfiles(value.profiles);
        },
      );
    } catch {
      setChatProfilesNotice({
        format: (locale) =>
          copyFor(
            locale,
            "清單更新失敗，已完成的操作仍然保留。請按「重新整理」再讀取。",
            "The list could not refresh, but RepoNPC keeps completed changes. Select Refresh to reload the list.",
          ),
      });
    } finally {
      setChatProfilesLoading(false);
    }
  }, [request]);

  async function loadInstalledModels(
    connectionOrId: string | ModelConnectionView,
  ): Promise<{ status: "loaded" | "failed"; models: string[] }> {
    const connection =
      typeof connectionOrId === "string"
        ? modelConnections.find((item) => item.connection_id === connectionOrId)
        : connectionOrId;
    if (!connection || connection.provider !== "ollama")
      return { status: "failed", models: [] };
    const connectionId = connection.connection_id;
    const connectionRevision = connection.revision;
    const generation = ++installedGeneration.current;
    setInstalledState({
      connectionId,
      connectionRevision,
      status: "loading",
      models: [],
    });
    try {
      const result = await request<{ models: string[] }>(
        `/api/admin/embedding-models/installed?connection_id=${encodeURIComponent(connectionId)}`,
      );
      if (generation === installedGeneration.current)
        setInstalledState({
          connectionId,
          connectionRevision,
          status: "loaded",
          models: result.models,
        });
      return { status: "loaded", models: result.models };
    } catch {
      if (generation === installedGeneration.current)
        setInstalledState({
          connectionId,
          connectionRevision,
          status: "failed",
          models: [],
        });
      return { status: "failed", models: [] };
    }
  }

  const refreshAnalysisSelection = useCallback(async () => {
    let loaded: AnalysisSelectionView | null = null;
    setAnalysisSelectionPending(true);
    try {
      await modelRequests.current.selection.read(
        () => request<AnalysisSelectionView>("/api/admin/analysis-selection"),
        (value) => {
          loaded = value;
          setAnalysisSelection(value);
          setAnalysisSelectionError(null);
          setGuidedState((current) =>
            guidedOnboardingReducer(current, {
              type: "SET_MODELS_CONFIGURED",
              value: value.eligible,
            }),
          );
        },
      );
    } catch {
      setAnalysisSelection(null);
      setAnalysisSelectionError({
        format: (locale) =>
          copyFor(
            locale,
            "無法讀取分析模型狀態。請再次檢查狀態後繼續。",
            "RepoNPC could not load analysis model status. Check status again to continue.",
          ),
      });
      setGuidedState((current) =>
        guidedOnboardingReducer(current, {
          type: "SET_MODELS_CONFIGURED",
          value: false,
        }),
      );
    } finally {
      setAnalysisSelectionPending(false);
    }
    return loaded as AnalysisSelectionView | null;
  }, [request]);

  async function selectAnalysisModels(
    chatProfileId: string,
    embeddingProfileId: string,
    generation: number,
  ) {
    setAnalysisSelectionPending(true);
    setAnalysisSelectionError(null);
    try {
      await modelRequests.current.selection.mutate(
        () =>
          request<AnalysisSelectionView>("/api/admin/analysis-selection", {
            method: "POST",
            body: JSON.stringify({
              chat_profile_id: chatProfileId,
              embedding_profile_id: embeddingProfileId,
              expected_generation: generation,
            }),
          }),
        (value) => {
          setAnalysisSelection(value);
          setGuidedState((current) =>
            guidedOnboardingReducer(current, {
              type: "SET_MODELS_CONFIGURED",
              value: value.eligible,
            }),
          );
          if (value.eligible) setAdvanceFromModels(true);
        },
      );
    } catch (error) {
      await refreshAnalysisSelection();
      setAnalysisSelectionError({
        format: (locale) =>
          error instanceof Error && error.message.includes("STALE")
            ? copyFor(
                locale,
                "模型或服務設定已變更，請依目前狀態重新選擇並確認。",
                "Model or service settings changed. Review the current status, then select and confirm again.",
              )
            : copyFor(
                locale,
                "未能確認操作回應，已嘗試重新讀取目前狀態。請查看模型卡片；若仍無法選用，請確認連線後重試。",
                "The operation response could not be confirmed. We tried to reload the current status. Check the model cards and your connection before retrying.",
              ),
      });
    } finally {
      setAnalysisSelectionPending(false);
    }
  }

  useEffect(() => {
    if (authenticated || accessBootstrapStarted.current) return;
    accessBootstrapStarted.current = true;

    let grant = takeLocalLaunchGrant(window.location.hash, () => {
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    });

    void (async () => {
      if (grant !== null) {
        const body = JSON.stringify({ grant });
        grant = null;
        try {
          const session = await request<AdminSessionBody>(
            "/api/admin/session/local-launch",
            { method: "POST", body },
          );
          setAccessState("local_launch");
          setCsrfToken(session.csrf_token);
        } catch {
          setAccessState("local_launch");
        }
        return;
      }

      try {
        const { methods, session } = await restoreExistingAdminSession(
          () => request<AdminAuthMethodsBody>("/api/admin/auth/methods"),
          () =>
            request<AdminSessionBody>("/api/admin/session/resume", {
              method: "POST",
            }),
        );
        setPasswordAvailable(methods.password.available);
        if (session !== null) {
          setAccessState(methods.mode);
          setCsrfToken(session.csrf_token);
          return;
        }
        if (methods.mode === "local_launch") {
          setAccessState("local_launch");
          return;
        }
        setAccessState("password");
        await refreshSetupStatus();
      } catch {
        setSetupStatus(null);
        setSetupStatusPending(false);
        setAccessState("unavailable");
      }
    })();
  }, [accessState, authenticated, refreshSetupStatus, request]);

  useEffect(() => {
    if (!authenticated) return;
    const stored =
      window.sessionStorage.getItem(GUIDED_ONBOARDING_STORAGE_KEY) ?? "";
    const resumed = parseGuidedOnboarding(stored);
    resumedSyncedDraftDigest.current = resumed?.syncedDraftDigest;
    // The parser can restore supported fields while filtering retired role text.
    // Keep the original bytes for download until replacement is confirmed.
    setRetiredProgress(hasRetiredDraftLanguage(stored) ? stored : null);
    guidedResumeFound.current = resumed !== null;
    if (resumed)
      setGuidedState((current) =>
        guidedOnboardingReducer(current, {
          type: "RESTORE_DRAFT",
          state: resumed,
        }),
      );
    setGuidedResumeReady(true);
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated) {
      batchSnapshotGeneration.current += 1;
      batchEventSource.current?.close();
      batchEventSource.current = null;
      batchLastEventId.current = null;
      batchAnnouncement.current = null;
      batchIdempotency.current = null;
      reanalysisIdempotency.current = null;
      activeBatchId.current = null;
      batchSnapshotBody.current = null;
      batchMutationPending.current = false;
      setBatchSnapshot(null);
      setBatchRecovery(false);
      setBatchProgressState(null);
      setBatchPlan(null);
      batchPlanRef.current = null;
      setBatchPreflight({ status: "idle" });
      setBatchStream({
        connection: "idle",
        reconnectAttempts: 0,
        lastEventId: null,
      });
      setActiveBatchLoaded(false);
      return;
    }

    let cancelled = false;
    const generation = batchSnapshotGeneration.current;
    setActiveBatchLoaded(false);
    void request<BatchSnapshotBody>(
      "/api/admin/onboarding/analysis-batches/active",
    )
      .then((snapshot) => {
        if (
          !cancelled &&
          shouldApplyBatchSnapshot(
            activeBatchId.current,
            snapshot.batch_id,
            generation,
            batchSnapshotGeneration.current,
          )
        ) {
          applyBatchSnapshot(snapshot);
        }
      })
      .catch(() => {
        if (!cancelled && activeBatchId.current === null) {
          setBatchSnapshot(null);
          setBatchRecovery(false);
          setBatchProgressState(null);
        }
      })
      .finally(() => {
        if (!cancelled) setActiveBatchLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [applyBatchSnapshot, authenticated, request]);

  useEffect(() => {
    if (!authenticated || guidedState.step !== "analysis") return;
    let cancelled = false;
    const generation = batchSnapshotGeneration.current;
    const startingSnapshot = batchSnapshotBody.current;
    void request<LatestAnalysisBody>(
      "/api/admin/onboarding/analysis-batches/latest",
    )
      .then(({ items }) => {
        if (cancelled || generation !== batchSnapshotGeneration.current) return;
        const snapshot = batchSnapshotBody.current;
        const active =
          snapshot !== null && !isTerminalBatch(batchJobStatus(snapshot.state));
        const currentItems =
          snapshot && (active || snapshot !== startingSnapshot)
            ? snapshot.items
            : [];
        recordAnalysisRunItems(items);
        recordAnalysisRunItems(currentItems);
        const currentSlugs = new Set(
          currentItems
            .filter((item) => !item.superseded_at)
            .map((item) => item.slug),
        );
        setGuidedState((current) =>
          restoreBatchResults(
            restoreBatchResults(
              current,
              items.filter((item) => !currentSlugs.has(item.slug)),
            ),
            currentItems,
            active,
          ),
        );
      })
      .catch((error: unknown) => {
        if (!cancelled && generation === batchSnapshotGeneration.current) {
          setBatchActions((current) => ({
            ...current,
            error: batchOperationError(error, "batch"),
          }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authenticated, guidedState.step, recordAnalysisRunItems, request]);

  useEffect(() => {
    if (!authenticated || !batchStreamBatchId || batchStreamTerminal) {
      batchEventSource.current?.close();
      batchEventSource.current = null;
      if (batchStreamBatchId && batchStreamTerminal) {
        setBatchStream((current) => ({
          ...current,
          connection: "complete",
        }));
      }
      return;
    }

    const batchId = batchStreamBatchId;

    const source = new EventSource(
      `/api/admin/onboarding/analysis-batches/${encodeURIComponent(batchId)}/events`,
      { withCredentials: true },
    );
    batchEventSource.current = source;
    setBatchStream((current) => ({
      ...current,
      connection: current.reconnectAttempts > 0 ? "reconnecting" : "connecting",
    }));
    let snapshotRefreshPending = false;
    let snapshotRefreshAgain = false;

    const refreshFromEvent = (event: Event) => {
      const message = event as MessageEvent<string>;
      const parsed = parseBatchEvent(message.data);
      const eventId =
        parsed?.event_id ?? Number.parseInt(message.lastEventId, 10);
      if (Number.isSafeInteger(eventId) && eventId > 0) {
        batchLastEventId.current = String(eventId);
        setBatchStream((current) => ({
          ...current,
          lastEventId: String(eventId),
        }));
      }
      if (snapshotRefreshPending) {
        snapshotRefreshAgain = true;
        return;
      }
      snapshotRefreshPending = true;
      void (async () => {
        let refreshGeneration = batchSnapshotGeneration.current;
        try {
          do {
            snapshotRefreshAgain = false;
            refreshGeneration = batchSnapshotGeneration.current;
            await refreshBatchSnapshot(batchId, refreshGeneration);
          } while (snapshotRefreshAgain);
        } catch {
          if (
            activeBatchId.current === batchId &&
            batchSnapshotGeneration.current === refreshGeneration
          ) {
            setBatchStream((current) => ({ ...current, connection: "error" }));
          }
        } finally {
          snapshotRefreshPending = false;
        }
      })();
    };

    const eventTypes = [
      "batch_created",
      "batch_pause",
      "batch_resume",
      "batch_cancel",
      "batch_retry",
      "item_recovered",
      "item_stage",
      "item_terminal",
      "batch_terminal",
    ];
    eventTypes.forEach((eventType) =>
      source.addEventListener(eventType, refreshFromEvent),
    );
    source.onopen = () => {
      setBatchStream((current) => ({ ...current, connection: "connected" }));
    };
    source.onerror = () => {
      setBatchStream((current) => ({
        ...current,
        connection: "reconnecting",
        reconnectAttempts: current.reconnectAttempts + 1,
      }));
    };

    return () => {
      eventTypes.forEach((eventType) =>
        source.removeEventListener(eventType, refreshFromEvent),
      );
      source.close();
      if (batchEventSource.current === source) {
        batchEventSource.current = null;
      }
    };
  }, [
    authenticated,
    batchStreamBatchId,
    batchStreamTerminal,
    refreshBatchSnapshot,
  ]);

  useEffect(() => {
    if (!authenticated || !guidedResumeReady || retiredProgress) return;
    try {
      window.sessionStorage.setItem(
        GUIDED_ONBOARDING_STORAGE_KEY,
        serializeGuidedOnboarding(guidedState),
      );
    } catch {
      // Resume is a convenience. The in-memory guided flow remains authoritative.
    }
  }, [authenticated, guidedResumeReady, guidedState, retiredProgress]);

  useEffect(() => {
    if (!authenticated || !draftHydrated.current) return;
    const safeDraft = safeDraftForSessionStorage(draft);
    try {
      if (safeDraft === null) {
        window.sessionStorage.removeItem(GUIDED_DRAFT_STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(GUIDED_DRAFT_STORAGE_KEY, safeDraft);
      }
    } catch {
      // Draft continuity is best effort.
    }
  }, [authenticated, draft]);

  useEffect(() => {
    if (!authenticated) return;
    void (async () => {
      setBusy(true);
      dispatchAdminError({ type: "CLEAR_GLOBAL_ERROR" });
      const initialStatusGeneration = ++indexStatusGeneration.current;
      const restoreFromServer = !guidedResumeFound.current;
      const [configResult, statusResult, modelResult, savedAnalysis] =
        await Promise.allSettled([
          request<LocalDraftBody>("/api/admin/portfolio"),
          request<AdminStatus>("/api/admin/index/status"),
          refreshAnalysisSelection(),
          restoreFromServer
            ? request<LatestAnalysisBody>(
                "/api/admin/onboarding/analysis-batches/latest",
              )
            : null,
          refreshModelConnections(),
          refreshChatProfiles(),
          refreshEmbeddingProfiles(),
        ]);
      let draftState: GuidedOnboardingState | null = null;
      const resumedDraft = safeDraftForSessionStorage(
        window.sessionStorage.getItem(GUIDED_DRAFT_STORAGE_KEY) ?? "",
      );
      const syncedDigest = resumedSyncedDraftDigest.current;
      const resumedDraftMatchesSynced = Boolean(
        resumedDraft &&
          syncedDigest &&
          syncedDigest === draftContentDigest(resumedDraft),
      );
      if (configResult.status === "fulfilled") {
        const local = configResult.value;
        storedDraft.current = {
          content: local.content,
          sprite_base64: local.sprite_base64,
        };
        const effectiveDraft = resumedDraft ?? local.content;
        const hasUnsyncedTabDraft = Boolean(
          resumedDraft !== null &&
            !resumedDraftMatchesSynced &&
            resumedDraft !== local.content,
        );
        localHydrationGeneration.current += 1;
        currentDraft.current = effectiveDraft;
        draftHydrated.current = true;
        setDraft(effectiveDraft);
        setLocalRevision(local.revision);
        setCharacterSprite(local.sprite_base64);
        if (hasUnsyncedTabDraft) {
          setGuidedState((current) => {
            const next = guidedOnboardingReducer(current, {
              type: "MARK_RAW_YAML_UNMAPPED",
              value: true,
            });
            guidedStateRef.current = next;
            return next;
          });
        }
        if (effectiveDraft) {
          try {
            const parsed = await request<AdminValidation>(
              "/api/admin/config/validate",
              {
                method: "POST",
                body: JSON.stringify({ content: effectiveDraft }),
              },
            );
            if (currentDraft.current === effectiveDraft) {
              setInvalidLanguages(false);
              setConfigErrorIssues(null);
              setValidation(parsed);
              setBaseConfig(parsed.parsed ?? null);
            }
            const mapped = guidedOnboardingFromConfig(parsed.parsed);
            if (!mapped) {
              draftState = initialGuidedOnboardingState(true);
              if (
                parsed.parsed !== undefined &&
                !hasUnsyncedTabDraft &&
                guidedResumeFound.current &&
                !resumedDraftMatchesSynced
              ) {
                setGuidedState((current) => {
                  const next = guidedOnboardingReducer(current, {
                    type: "MARK_RAW_YAML_UNMAPPED",
                    value: true,
                  });
                  guidedStateRef.current = next;
                  return next;
                });
              }
            } else {
              const completeContributions = mapped.repositories.every(
                ({ confirmedContribution }) =>
                  confirmedContribution &&
                  contributionIsComplete(
                    confirmedContribution,
                    mapped.locales.supported,
                  ),
              );
              const completeProfile = profileIsComplete(
                mapped.profile,
                mapped.locales.supported,
              );
              draftState = {
                ...mapped,
                step: !completeContributions
                  ? "contributions"
                  : completeProfile
                    ? "draft"
                    : "profile",
                profileConfirmed: completeContributions && completeProfile,
                syncedDraftDigest: draftContentDigest(effectiveDraft),
              };
              if (
                !hasUnsyncedTabDraft &&
                guidedResumeFound.current &&
                !resumedDraftMatchesSynced
              ) {
                const digest = draftContentDigest(effectiveDraft);
                const hasAdvancedOnly = hasUnmappedYamlFeatures(
                  parsed.parsed,
                  effectiveDraft,
                );
                setGuidedState((current) => {
                  if (current.rawYamlHasUnmappedChanges) return current;
                  if (
                    storedConfigMatchesGuidedState(
                      parsed.parsed,
                      effectiveDraft,
                      current,
                    )
                  ) {
                    return current.syncedDraftDigest
                      ? current
                      : { ...current, syncedDraftDigest: digest };
                  }
                  if (
                    hasAdvancedOnly ||
                    (resumedDraft !== null &&
                      (current.step === "intro" ||
                        current.step === "draft" ||
                        current.profileConfirmed))
                  ) {
                    return guidedOnboardingReducer(current, {
                      type: "MARK_RAW_YAML_UNMAPPED",
                      value: true,
                    });
                  }
                  return current;
                });
              }
            }
          } catch (error) {
            if (currentDraft.current === effectiveDraft) {
              setBaseConfig(null);
              setValidation(null);
              const badLanguages = invalidSiteLanguages(error);
              if (
                error instanceof AdminRequestError &&
                error.responseCode === "CONFIG_INVALID"
              ) {
                setConfigErrorIssues(
                  error.configIssues.length > 0
                    ? error.configIssues
                    : [{ path: "$", code: "config_invalid" }],
                );
              } else {
                setConfigErrorIssues(null);
              }
              if (badLanguages) setInvalidLanguages(true);
              if (
                badLanguages ||
                (error instanceof AdminRequestError && error.status === 422) ||
                hasUnsyncedTabDraft
              ) {
                setGuidedState((current) => {
                  const next = guidedOnboardingReducer(current, {
                    type: "MARK_RAW_YAML_UNMAPPED",
                    value: true,
                  });
                  guidedStateRef.current = next;
                  return next;
                });
              }
            }
          }
        }
      } else {
        if (resumedDraft !== null && !resumedDraftMatchesSynced) {
          localHydrationGeneration.current += 1;
          currentDraft.current = resumedDraft;
          draftHydrated.current = true;
          setDraft(resumedDraft);
          setGuidedState((current) => {
            const next = guidedOnboardingReducer(current, {
              type: "MARK_RAW_YAML_UNMAPPED",
              value: true,
            });
            guidedStateRef.current = next;
            return next;
          });
        }
        dispatchAdminError({
          type: "SET_GLOBAL_ERROR",
          message: adminDataErrorMessage(
            currentLocale.current,
            configResult.reason,
          ),
        });
      }
      if (
        statusResult.status === "fulfilled" &&
        indexStatusGeneration.current === initialStatusGeneration
      ) {
        setStatus(statusResult.value);
      }
      if (restoreFromServer) {
        const analysis =
          savedAnalysis.status === "fulfilled" ? savedAnalysis.value : null;
        if (analysis) recordAnalysisRunItems(analysis.items);
        const model =
          modelResult.status === "fulfilled" ? modelResult.value : null;
        if (savedAnalysis.status === "rejected") {
          setBatchActions((current) => ({
            ...current,
            error: batchOperationError(savedAnalysis.reason, "batch"),
          }));
        }
        setGuidedState((current) => {
          if (current.step !== "intro" || current.rawYamlHasUnmappedChanges)
            return current;
          if (draftState && !analysis?.selection_active)
            return guidedOnboardingReducer(current, {
              type: "RESTORE_DRAFT",
              state: draftState,
            });
          if (analysis?.selection?.length) {
            const resumed = restoreBatchResults(
              guidedOnboardingFromAnalysisSelection(
                current,
                analysis.selection,
              ),
              analysis.items,
            );
            const active = batchSnapshotBody.current;
            if (
              active !== null &&
              !isTerminalBatch(batchJobStatus(active.state))
            ) {
              return restoreBatchResults(resumed, active.items, true);
            }
            return !analysis.selection_active &&
              resumed.repositories.every(
                (repo) => repo.analysisStatus === "complete",
              )
              ? guidedOnboardingReducer(resumed, {
                  type: "CONTINUE_TO_CONTRIBUTIONS",
                })
              : resumed;
          }
          if (model?.eligible) return { ...current, step: "repositories" };
          if (
            model?.selection?.chat_profile_id ||
            model?.selection?.embedding_profile_id ||
            Object.values(modelResumeEvidence.current).some(Boolean)
          )
            return { ...current, step: "models" };
          return current;
        });
      }
      setBusy(false);
    })();
  }, [
    authenticated,
    recordAnalysisRunItems,
    refreshAnalysisSelection,
    refreshChatProfiles,
    refreshEmbeddingProfiles,
    refreshModelConnections,
    request,
  ]);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    dispatchAdminError({ type: "CLEAR_GLOBAL_ERROR" });
    try {
      const session = await request<AdminSessionBody>("/api/admin/session", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setPassword("");
      setCsrfToken(session.csrf_token);
    } catch (loginError) {
      setPassword("");
      dispatchAdminError({
        type: "SET_GLOBAL_ERROR",
        message: loginErrorMessage(locale, loginError),
      });
    } finally {
      setBusy(false);
    }
  }

  async function setupOwner(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    dispatchAdminError({ type: "CLEAR_GLOBAL_ERROR" });
    try {
      const session = await request<AdminSessionBody>("/api/admin/setup", {
        method: "POST",
        body: JSON.stringify({
          setup_code: setupCode,
          username,
          password: setupPassword,
          password_confirmation: setupPasswordConfirmation,
        }),
      });
      setSetupCode("");
      setSetupPassword("");
      setSetupPasswordConfirmation("");
      setPasswordAvailable(true);
      setCsrfToken(session.csrf_token);
    } catch (setupError) {
      setSetupCode("");
      setSetupPassword("");
      setSetupPasswordConfirmation("");
      if (
        setupError instanceof Error &&
        setupError.message === "SETUP_ALREADY_COMPLETE"
      ) {
        await refreshSetupStatus().catch(() => undefined);
        return;
      }
      dispatchAdminError({
        type: "SET_GLOBAL_ERROR",
        message: setupErrorMessage(locale, setupError),
      });
    } finally {
      setBusy(false);
    }
  }

  function applyChatProfile(saved: ChatProfileView) {
    setChatProfiles((current) =>
      replaceSetting(
        saved.active ? current.map((p) => ({ ...p, active: false })) : current,
        saved,
        "profile_id",
      ),
    );
  }
  function applyEmbeddingProfile(saved: EmbeddingProfileView) {
    setEmbeddingProfiles((current) =>
      replaceSetting(
        saved.active ? current.map((p) => ({ ...p, active: false })) : current,
        saved,
        "profile_id",
      ),
    );
  }
  function applyModelConnection(saved: ModelConnectionView) {
    setModelConnections((current) =>
      replaceSetting(current, saved, "connection_id"),
    );
  }
  async function saveEmbeddingProfile(
    draft: EmbeddingProfileDraft,
    profileId?: string,
  ) {
    setEmbeddingProfilesPending(true);
    setEmbeddingProfilesError(null);
    try {
      await modelRequests.current.embedding.mutate(
        () =>
          request<EmbeddingProfileView>(
            "/api/admin/embedding-profiles" +
              (profileId ? "/" + encodeURIComponent(profileId) : ""),
            { method: profileId ? "PUT" : "POST", body: JSON.stringify(draft) },
          ),
        applyEmbeddingProfile,
      );
      await refreshEmbeddingProfiles();
      await refreshAnalysisSelection();
    } catch (error) {
      setEmbeddingProfilesError({
        format: (locale) => embeddingProfileErrorMessage(locale, error),
      });
    } finally {
      setEmbeddingProfilesPending(false);
    }
  }
  async function createEmbeddingProfile(draft: EmbeddingProfileDraft) {
    await saveEmbeddingProfile(draft);
  }

  async function saveModelConnection(
    draft: ModelConnectionDraft,
    connectionId?: string,
    scope: ModelConnectionScope = "advanced",
  ): Promise<ModelConnectionView | null> {
    setModelConnectionsPending(true);
    setModelConnectionsError(null);
    setServiceSaveNotice(null);
    try {
      const saved = await modelRequests.current.connection.mutate(
        () =>
          request<ModelConnectionView>(
            "/api/admin/model-connections" +
              (connectionId ? "/" + encodeURIComponent(connectionId) : ""),
            {
              method: connectionId ? "PUT" : "POST",
              body: JSON.stringify(draft),
            },
          ),
        applyModelConnection,
      );
      setServiceSaveNotice({
        id: ++serviceSaveSequence.current,
        message: (locale) =>
          connectionId
            ? copyFor(locale, "服務已更新", "Service updated")
            : copyFor(locale, "服務已儲存", "Service saved"),
      });
      await refreshAfterModelConnectionSave(Boolean(connectionId), {
        connections: () => refreshModelConnections(scope),
        chatProfiles: refreshChatProfiles,
        embeddingProfiles: refreshEmbeddingProfiles,
        analysisSelection: async () => {
          await refreshAnalysisSelection();
        },
      });
      return saved;
    } catch (error) {
      setModelConnectionsError({
        scope,
        message: (locale) => modelConnectionErrorMessage(locale, error),
        code: error instanceof Error ? error.message : "REQUEST_FAILED",
      });
      return null;
    } finally {
      setModelConnectionsPending(false);
    }
  }
  async function createModelConnection(
    draft: ModelConnectionDraft,
    scope: ModelConnectionScope,
  ): Promise<ModelConnectionView | null> {
    return saveModelConnection(draft, undefined, scope);
  }
  async function updateModelConnection(
    id: string,
    draft: ModelConnectionDraft,
    scope: ModelConnectionScope,
  ): Promise<ModelConnectionView | null> {
    return saveModelConnection(draft, id, scope);
  }

  async function deleteModelConnection(
    connectionId: string,
    scope: ModelConnectionScope,
  ) {
    setServiceSaveNotice(null);
    setModelConnectionsPending(true);
    setModelConnectionsError(null);
    try {
      await modelRequests.current.connection.mutate(
        () =>
          request<void>(
            "/api/admin/model-connections/" + encodeURIComponent(connectionId),
            { method: "DELETE" },
          ),
        () =>
          setModelConnections((current) =>
            current.filter((c) => c.connection_id !== connectionId),
          ),
      );
      await refreshModelConnections(scope);
      await refreshAnalysisSelection();
    } catch (error) {
      setModelConnectionsError({
        scope,
        message: (locale) => modelConnectionErrorMessage(locale, error),
        code: error instanceof Error ? error.message : "REQUEST_FAILED",
      });
    } finally {
      setModelConnectionsPending(false);
    }
  }

  async function saveChatProfile(
    draft: ChatProfileDraft,
    profileId?: string,
  ): Promise<ChatProfileView | null> {
    setChatProfilesPending(true);
    setChatProfilesError(null);
    try {
      const saved = await modelRequests.current.chat.mutate(
        () =>
          request<ChatProfileView>(
            "/api/admin/chat-profiles" +
              (profileId ? "/" + encodeURIComponent(profileId) : ""),
            { method: profileId ? "PUT" : "POST", body: JSON.stringify(draft) },
          ),
        applyChatProfile,
      );
      await refreshChatProfiles();
      await refreshAnalysisSelection();
      return saved;
    } catch (error) {
      setChatProfilesError({
        format: (locale) => chatProfileErrorMessage(locale, error),
      });
      return null;
    } finally {
      setChatProfilesPending(false);
    }
  }
  async function createChatProfile(
    draft: ChatProfileDraft,
  ): Promise<ChatProfileView | null> {
    return saveChatProfile(draft);
  }
  async function updateChatProfile(
    id: string,
    draft: ChatProfileDraft,
  ): Promise<ChatProfileView | null> {
    return saveChatProfile(draft, id);
  }

  async function actOnChatProfile(
    profileId: string,
    action: "probe" | "activate" | "delete",
  ): Promise<ChatProfileView | null> {
    setChatProfilesPending(true);
    setChatProfilesError(null);
    setChatProbeId(action === "probe" ? profileId : null);
    try {
      const saved = await modelRequests.current.chat.mutate(
        () =>
          request<ChatProfileView>(
            `/api/admin/chat-profiles/${encodeURIComponent(profileId)}${action === "delete" ? "" : `/${action}`}`,
            { method: action === "delete" ? "DELETE" : "POST" },
          ),
        (result) => {
          if (action === "delete")
            setChatProfiles((current) =>
              current.filter((p) => p.profile_id !== profileId),
            );
          else applyChatProfile(result);
        },
      );
      if (
        action === "probe" &&
        saved &&
        saved.status === "ready" &&
        saved.last_probed_at !== null &&
        !saved.last_error_code
      ) {
        setLastTestedChatId(saved.profile_id);
      }
      if (action === "probe") {
        await Promise.all([
          refreshModelConnections(),
          refreshEmbeddingProfiles(),
        ]);
      }
      await refreshChatProfiles();
      await refreshAnalysisSelection();
      return saved;
    } catch (error) {
      setChatProfilesError({
        format: (locale) => chatProfileErrorMessage(locale, error),
      });
      return null;
    } finally {
      setChatProfilesPending(false);
      setChatProbeId(null);
    }
  }

  async function actOnEmbeddingProfile(
    profileId: string,
    action: "probe" | "activate" | "delete",
  ): Promise<EmbeddingProfileView | null> {
    setEmbeddingProfilesPending(true);
    setEmbeddingProfilesError(null);
    setEmbeddingProbeId(action === "probe" ? profileId : null);
    try {
      const saved = await modelRequests.current.embedding.mutate(
        () =>
          request<EmbeddingProfileView>(
            `/api/admin/embedding-profiles/${encodeURIComponent(profileId)}${action === "delete" ? "" : `/${action}`}`,
            { method: action === "delete" ? "DELETE" : "POST" },
          ),
        (result) => {
          if (action === "delete")
            setEmbeddingProfiles((current) =>
              current.filter((p) => p.profile_id !== profileId),
            );
          else applyEmbeddingProfile(result);
        },
      );
      if (
        action === "probe" &&
        saved &&
        ["ready", "reindex_required", "last_known_good"].includes(
          saved.status,
        ) &&
        saved.last_probed_at !== null &&
        saved.last_error_code === null
      ) {
        setLastTestedEmbeddingId(saved.profile_id);
      }
      await refreshEmbeddingProfiles();
      await refreshAnalysisSelection();
      return saved;
    } catch (error) {
      setEmbeddingProfilesError({
        format: (locale) => embeddingProfileErrorMessage(locale, error),
      });
      return null;
    } finally {
      setEmbeddingProfilesPending(false);
      setEmbeddingProbeId(null);
    }
  }

  async function actOnOllamaEmbeddingModel(
    profileId: string,
    action: "pull" | "delete",
  ) {
    setEmbeddingProfilesPending(true);
    setEmbeddingProfilesError(null);
    try {
      const profile = embeddingProfiles.find(
        (candidate) => candidate.profile_id === profileId,
      );
      if (!profile) throw new Error("NOT_FOUND");
      const path =
        action === "pull"
          ? "/api/admin/embedding-models/ollama/pull"
          : `/api/admin/embedding-models/ollama/${encodeURIComponent(profile.model_id)}`;
      await request<EmbeddingProfileView>(path, {
        method: action === "pull" ? "POST" : "DELETE",
        body: JSON.stringify({ profile_id: profileId, confirmed: true }),
      });
      await refreshEmbeddingProfiles();
    } catch (error) {
      setEmbeddingProfilesError({
        format: (locale) => embeddingProfileErrorMessage(locale, error),
      });
    } finally {
      setEmbeddingProfilesPending(false);
    }
  }

  function applyGuidedAction(action: GuidedOnboardingAction) {
    try {
      const checksActiveBatch =
        action.type === "CONFIRM_SELECTION" ||
        action.type === "RESET" ||
        (action.type === "GO_BACK" && guidedState.step === "analysis");
      if (
        checksActiveBatch &&
        batchSnapshot !== null &&
        !isTerminalBatch(batchSnapshot.status)
      ) {
        dispatchAdminError({
          type: "SET_GUIDED_ERROR",
          code: "CONCURRENCY_LIMIT",
        });
        return;
      }
      const nextState = guidedOnboardingReducer(guidedState, action);
      const invalidatesBatch =
        action.type === "RESET" ||
        (action.type === "CONFIRM_SELECTION" &&
          nextState.repositories.some(
            (repository, index) =>
              repository.confirmedSelectionFingerprint !==
              guidedState.repositories[index]?.confirmedSelectionFingerprint,
          ));
      if (
        action.type === "RESET" ||
        (guidedState.step === "contributions" &&
          nextState.step !== "contributions")
      ) {
        setContributionFeedback({ failures: new Map() });
      } else if (contributionFeedback.failures.size) {
        setContributionFeedback((current) => {
          let next = current;
          for (const slug of current.failures.keys()) {
            const before = guidedState.repositories.find(
              (repo) => repo.metadata.slug === slug,
            );
            const after = nextState.repositories.find(
              (repo) => repo.metadata.slug === slug,
            );
            if (
              before?.ownerStatement !== after?.ownerStatement ||
              (after?.proposal && before?.proposal !== after.proposal) ||
              (after?.confirmedContribution &&
                before?.confirmedContribution !== after.confirmedContribution)
            )
              next = clearContributionFailure(next, slug);
          }
          return next;
        });
      }
      // Only an accepted transition invalidates the active request. This also
      // releases its busy ownership so a newer request is not blocked by an
      // older promise's delayed finally callback.
      invalidateDraftRequest(true);
      invalidateAddClaimRequest(true);
      if (
        !contributionPendingSlug ||
        !("slug" in action) ||
        action.slug === contributionPendingSlug
      )
        invalidateContributionRequest(true);
      if (invalidatesBatch) {
        batchSnapshotGeneration.current += 1;
        batchEventSource.current?.close();
        batchEventSource.current = null;
        batchLastEventId.current = null;
        batchAnnouncement.current = null;
        batchIdempotency.current = null;
        reanalysisIdempotency.current = null;
        activeBatchId.current = null;
        batchSnapshotBody.current = null;
        batchPlanRef.current = null;
        setBatchSnapshot(null);
        setBatchRecovery(false);
        setBatchProgressState(null);
        setBatchStream({
          connection: "idle",
          reconnectAttempts: 0,
          lastEventId: null,
        });
        setBatchPlan(null);
        setBatchPreflight({ status: "idle" });
        setBatchActions({ pending: null, error: null });
        setCompletedSingleAnalysisSlug(null);
      }
      const shouldStartAnalysis =
        action.type === "CONFIRM_SELECTION" &&
        guidedState.route === "ai" &&
        !selectionAlreadyAnalyzed(guidedState);
      if (
        guidedState.modelSetupReturn &&
        !nextState.modelSetupReturn &&
        action.type !== "RESET"
      )
        setPublicationOpen(true);
      if (action.type === "OPEN_PUBLICATION_MODEL_SETUP")
        setPublicationOpen(false);
      setGuidedState(nextState);
      if (action.type === "SET_MODE") setCharacterWorkspaceOpen(false);
      dispatchAdminError({ type: "CLEAR_GUIDED_ERROR" });
      if (shouldStartAnalysis) {
        const nextSelections: BatchSelectionBody[] = selectedRepositories(
          nextState,
        ).map((repository) => ({
          slug: repository.metadata.slug,
          ref: repository.ref,
          include: repository.include,
          exclude: repository.exclude,
          confirmed: true,
        }));
        void createAnalysisBatch(false, {
          selections: nextSelections,
          clearedBatch: invalidatesBatch,
        });
      }
    } catch (transitionError) {
      const code =
        transitionError instanceof Error
          ? transitionError.message
          : "VALIDATION_ERROR";
      dispatchAdminError({ type: "SET_GUIDED_ERROR", code });
    }
  }

  async function discoverRepositories(account: string, page: number) {
    await performGuided(async () => {
      const result = await request<RepositoryDiscoveryBody>(
        "/api/admin/onboarding/repositories/discover",
        {
          method: "POST",
          body: JSON.stringify({ account, page }),
        },
      );
      setGuidedState((current) => {
        const withAccount = guidedOnboardingReducer(current, {
          type: "SET_ACCOUNT",
          account,
        });
        return guidedOnboardingReducer(withAccount, {
          type: "MERGE_REPOSITORIES",
          repositories: result.repositories,
          page: result.page,
          hasMore: result.has_more,
        });
      });
    });
  }

  async function resolveRepository(repository: string, ref: string | null) {
    await performGuided(async () => {
      const result = await request<RepositoryMetadata & { ref: string | null }>(
        "/api/admin/onboarding/repositories/resolve",
        {
          method: "POST",
          body: JSON.stringify({ repository, ref }),
        },
      );
      setGuidedState((current) =>
        guidedOnboardingReducer(current, {
          type: "ADD_REPOSITORY",
          repository: result,
        }),
      );
    });
  }

  function markBatchAnalysisStarted(slugs?: readonly string[]) {
    clearAnalysisRunTimes(
      slugs ??
        selectedRepositories(guidedState).map(
          (repository) => repository.metadata.slug,
        ),
    );
    setGuidedState((current) => {
      if (current.step !== "analysis") return current;
      return selectedRepositories(current).reduce(
        (next, repository) =>
          guidedOnboardingReducer(next, {
            type: "ANALYSIS_STARTED",
            slug: repository.metadata.slug,
          }),
        current,
      );
    });
  }

  async function createAnalysisBatch(
    preflightOnly = false,
    explicit?: {
      selections: BatchSelectionBody[];
      clearedBatch: boolean;
    },
  ) {
    const cleared = explicit?.clearedBatch === true;
    const selections = explicit?.selections ?? batchSelections;
    const hasSnapshot = !cleared && batchSnapshot !== null;
    const unknownResult = !cleared && batchMutationResultUnknown(batchActions);
    if (
      !authenticated ||
      !activeBatchLoaded ||
      busy ||
      (hasSnapshot && !isTerminalBatch(batchSnapshot.status)) ||
      unknownResult ||
      batchMutationPending.current
    )
      return;
    batchMutationPending.current = true;
    const generation = ++batchSnapshotGeneration.current;
    setBatchCreatePending(true);
    setBatchActions({ pending: null, error: null });
    try {
      let plan = batchPlanRef.current;
      if (preflightOnly || hasSnapshot) {
        plan = null;
        setBatchPlan(null);
        batchPlanRef.current = null;
        setBatchPreflight({ status: "loading" });
        try {
          const active = await request<BatchSnapshotBody>(
            "/api/admin/onboarding/analysis-batches/active",
          );
          if (generation !== batchSnapshotGeneration.current) return;
          if (!isTerminalBatch(batchJobStatus(active.state))) {
            applyBatchSnapshot(active);
            setBatchPreflight({ status: "idle" });
            return;
          }
        } catch (error) {
          if (
            !(error instanceof AdminRequestError) ||
            error.message !== "NOT_FOUND"
          ) {
            throw error;
          }
        }
        if (generation !== batchSnapshotGeneration.current) return;
        batchEventSource.current?.close();
        batchEventSource.current = null;
        batchLastEventId.current = null;
        batchAnnouncement.current = null;
        batchIdempotency.current = null;
        reanalysisIdempotency.current = null;
        activeBatchId.current = null;
        batchSnapshotBody.current = null;
        setBatchSnapshot(null);
        setBatchRecovery(false);
        setBatchProgressState(null);
        setBatchStream({
          connection: "idle",
          reconnectAttempts: 0,
          lastEventId: null,
        });
      }
      if (
        plan !== null &&
        (!isBatchPlanFresh(plan) || preflightState(plan).status !== "ready")
      ) {
        plan = null;
        setBatchPlan(null);
        batchPlanRef.current = null;
        batchIdempotency.current = null;
      }
      if (plan === null) {
        setBatchPreflight({ status: "loading" });
        plan = await request<BatchPreflightBody>(
          "/api/admin/onboarding/analysis-batches/preflight",
          {
            method: "POST",
            body: JSON.stringify({ selections }),
          },
        );
        if (generation !== batchSnapshotGeneration.current) return;
        if (activeBatchId.current !== null) return;
        setBatchPlan(plan);
        batchPlanRef.current = plan;
        setBatchPreflight(preflightState(plan));
      }
      if (preflightOnly || preflightState(plan).status !== "ready") return;
      if (!isBatchPlanFresh(plan))
        throw new AdminRequestError("ANALYSIS_PLAN_STALE", 409);
      const existingKey = batchIdempotency.current;
      const idempotencyKey =
        existingKey?.planId === plan.plan_id
          ? existingKey.key
          : (window.crypto?.randomUUID?.() ??
            `batch-${Date.now()}-${Math.random().toString(16).slice(2)}`);
      batchIdempotency.current = {
        planId: plan.plan_id,
        key: idempotencyKey,
      };
      const result = await requestIdempotentMutation<BatchCreateBody>(
        "/api/admin/onboarding/analysis-batches",
        {
          method: "POST",
          body: JSON.stringify({
            plan_id: plan.plan_id,
            selections,
            idempotency_key: idempotencyKey,
          }),
        },
      );
      if (generation !== batchSnapshotGeneration.current) return;
      batchSnapshotGeneration.current += 1;
      markBatchAnalysisStarted(selections.map((item) => item.slug));
      setBatchRecovery(false);
      applyBatchSnapshot(result.batch);
    } catch (error) {
      if (generation === batchSnapshotGeneration.current) {
        if (
          error instanceof AdminRequestError &&
          error.message === "ANALYSIS_PLAN_STALE"
        ) {
          setBatchPlan(null);
          batchPlanRef.current = null;
          batchIdempotency.current = null;
        }
        if (batchPlanRef.current === null) {
          setBatchPreflight({
            status: "failed",
            error: batchOperationError(error, "preflight"),
          });
        } else {
          setBatchActions({
            pending: null,
            error: batchOperationError(error, "batch"),
          });
        }
      }
    } finally {
      batchMutationPending.current = false;
      setBatchCreatePending(false);
    }
  }

  async function actOnBatch(
    batchId: string,
    action: "pause" | "resume" | "cancel" | "retry",
    item?: BatchItemBody,
  ) {
    if (
      batchMutationPending.current ||
      batchMutationResultUnknown(batchActions)
    )
      return;
    batchMutationPending.current = true;
    const generation = ++batchSnapshotGeneration.current;
    setBatchActions({ pending: action, error: null });
    const slug = item?.slug;
    try {
      const snapshot = await request<BatchSnapshotBody>(
        `/api/admin/onboarding/analysis-batches/${encodeURIComponent(batchId)}/${action}`,
        {
          method: "POST",
          ...(item ? { body: JSON.stringify({ item_id: item.item_id }) } : {}),
        },
      );
      if (generation === batchSnapshotGeneration.current) {
        setBatchRecovery(false);
        applyBatchSnapshot(snapshot);
        batchSnapshotGeneration.current += 1;
      }
    } catch (error) {
      if (generation === batchSnapshotGeneration.current) {
        if (!(error instanceof AdminRequestError)) {
          const reconciliation = await reconcileUnknownBatchMutation({
            batchId,
            generation,
            currentGeneration: () => batchSnapshotGeneration.current,
            refresh: refreshBatchSnapshot,
          });
          if (reconciliation === "reconciled") {
            setBatchActions({
              pending: null,
              error: slug
                ? { ...batchOperationError(error, "batch_action"), slug }
                : null,
            });
          } else if (reconciliation === "unknown") {
            setBatchActions({
              pending: null,
              error: {
                scope: "batch_action",
                code: "ANALYSIS_RESULT_UNKNOWN",
                batchId,
                slug,
              },
            });
          }
        } else {
          setBatchActions({
            pending: null,
            error: { ...batchOperationError(error, "batch_action"), slug },
          });
        }
      }
    } finally {
      batchMutationPending.current = false;
      setBatchActions((current) =>
        current.pending === action ? { ...current, pending: null } : current,
      );
    }
  }

  async function reconcileAnalysisBatch(batchId: string) {
    if (batchMutationPending.current) return;
    batchMutationPending.current = true;
    const generation = ++batchSnapshotGeneration.current;
    setBatchActions((current) => ({ ...current, pending: "reconcile" }));
    try {
      await refreshBatchSnapshot(batchId, generation);
      if (generation === batchSnapshotGeneration.current) {
        setBatchActions({ pending: null, error: null });
      }
    } catch {
      if (generation === batchSnapshotGeneration.current) {
        setBatchActions((current) => ({
          pending: null,
          error: {
            scope: "batch_action",
            code: "ANALYSIS_RESULT_UNKNOWN",
            batchId,
            slug: current.error?.slug,
          },
        }));
      }
    } finally {
      batchMutationPending.current = false;
      setBatchActions((current) =>
        current.pending === "reconcile"
          ? { ...current, pending: null }
          : current,
      );
    }
  }

  async function reanalyzeBatchItem(
    batchId: string,
    itemId: string,
    modelSelection: "frozen" | "current" = "frozen",
    slug?: string,
  ) {
    if (
      batchMutationPending.current ||
      batchMutationResultUnknown(batchActions)
    )
      return;
    batchMutationPending.current = true;
    const currentGeneration = analysisSelection?.selection.generation;
    if (modelSelection === "current") {
      const source = batchSnapshotBody.current;
      const item = source?.items.find(
        (candidate) => candidate.item_id === itemId,
      );
      if (!currentGeneration || !source || !item) {
        batchMutationPending.current = false;
        return;
      }
      const frozen = source.analysis_model_pair;
      const confirmed = await confirm({
        title: copyFor(
          locale,
          "以目前模型重新分析？",
          "Reanalyze with the current models?",
        ),
        description: analysisModelConfirmationMessage(
          locale,
          item.commit_sha,
          frozen,
          analysisSelection.selection,
        ),
        confirmLabel: copyFor(locale, "重新分析", "Reanalyze"),
      });
      if (!confirmed) {
        batchMutationPending.current = false;
        return;
      }
    }
    const generation = ++batchSnapshotGeneration.current;
    const confirmModelChange = modelSelection === "current";
    const expectedSelectionGeneration = confirmModelChange
      ? (currentGeneration ?? null)
      : null;
    setBatchActions({ pending: "reanalyze", error: null });
    try {
      const existingKey = reanalysisIdempotency.current;
      const idempotencyKey =
        existingKey?.batchId === batchId &&
        existingKey.itemId === itemId &&
        existingKey.modelSelection === modelSelection &&
        existingKey.confirmModelChange === confirmModelChange &&
        existingKey.expectedSelectionGeneration === expectedSelectionGeneration
          ? existingKey.key
          : (window.crypto?.randomUUID?.() ??
            `reanalyze-${Date.now()}-${Math.random().toString(16).slice(2)}`);
      reanalysisIdempotency.current = {
        batchId,
        itemId,
        modelSelection,
        confirmModelChange,
        expectedSelectionGeneration,
        key: idempotencyKey,
      };
      const result = await requestIdempotentMutation<BatchCreateBody>(
        `/api/admin/onboarding/analysis-batches/${encodeURIComponent(batchId)}/reanalyze`,
        {
          method: "POST",
          body: JSON.stringify({
            item_ids: [itemId],
            idempotency_key: idempotencyKey,
            model_selection: modelSelection,
            confirm_model_change: confirmModelChange,
            expected_selection_generation: expectedSelectionGeneration,
          }),
        },
      );
      if (generation === batchSnapshotGeneration.current) {
        setBatchRecovery(false);
        applyBatchSnapshot(result.batch);
        batchSnapshotGeneration.current += 1;
      }
    } catch (error) {
      if (generation === batchSnapshotGeneration.current) {
        if (
          error instanceof AdminRequestError &&
          error.message === "ANALYSIS_MODEL_SELECTION_STALE"
        ) {
          await refreshAnalysisSelection();
        }
        setBatchActions({
          pending: null,
          error: { ...batchOperationError(error, "batch_action"), slug },
        });
      }
    } finally {
      batchMutationPending.current = false;
      setBatchActions((current) =>
        current.pending === "reanalyze"
          ? { ...current, pending: null }
          : current,
      );
    }
  }

  async function clearOldAnalysisBatches() {
    const approved = await confirm({
      title: copyFor(locale, "清理舊的分析紀錄", "Clear old analysis records"),
      confirmLabel: copyFor(locale, "清理", "Clear records"),
      description: copyFor(
        locale,
        "保留進行中的分析和每個專案最新的結果，從清單移除已被新結果取代的舊紀錄。",
        "Keep analysis in progress and each project's latest result. Remove old records from the list once newer results have replaced them.",
      ),
    });
    if (
      !approved ||
      batchMutationPending.current ||
      batchMutationResultUnknown(batchActions)
    )
      return;
    batchMutationPending.current = true;
    setClearOldResult(null);
    setBatchActions({ pending: "clear-old", error: null });
    try {
      const result = await request<{ dismissed: number }>(
        "/api/admin/onboarding/analysis-batches/clear-old",
        { method: "POST" },
      );
      setClearOldResult(result.dismissed);
    } catch (error) {
      setBatchActions({
        pending: null,
        error: batchOperationError(error, "batch_action"),
      });
    } finally {
      batchMutationPending.current = false;
      setBatchActions((current) =>
        current.pending === "clear-old"
          ? { ...current, pending: null }
          : current,
      );
    }
  }

  async function dismissAnalysisRecovery(batchId: string) {
    if (
      batchMutationPending.current ||
      batchMutationResultUnknown(batchActions)
    )
      return;
    batchMutationPending.current = true;
    const generation = ++batchSnapshotGeneration.current;
    setBatchActions({ pending: "dismiss", error: null });
    try {
      await request<{ dismissed: boolean }>(
        `/api/admin/onboarding/analysis-batches/${encodeURIComponent(batchId)}/dismiss`,
        { method: "POST" },
      );
      if (generation !== batchSnapshotGeneration.current) return;

      batchEventSource.current?.close();
      batchEventSource.current = null;
      batchLastEventId.current = null;
      batchAnnouncement.current = null;
      batchIdempotency.current = null;
      reanalysisIdempotency.current = null;
      activeBatchId.current = null;
      batchSnapshotBody.current = null;
      setBatchSnapshot(null);
      setBatchRecovery(false);
      setBatchProgressState(null);
      setBatchStream({
        connection: "idle",
        reconnectAttempts: 0,
        lastEventId: null,
      });

      // Reconcile once so a newly active batch in another owner tab still wins.
      try {
        const active = await request<BatchSnapshotBody>(
          "/api/admin/onboarding/analysis-batches/active",
        );
        if (generation === batchSnapshotGeneration.current) {
          applyBatchSnapshot(active);
        }
      } catch (error) {
        if (
          generation === batchSnapshotGeneration.current &&
          (!(error instanceof AdminRequestError) ||
            error.message !== "NOT_FOUND")
        ) {
          setBatchActions({
            pending: null,
            error: batchOperationError(error, "batch_action"),
          });
        }
      }
    } catch (error) {
      if (generation === batchSnapshotGeneration.current) {
        setBatchActions({
          pending: null,
          error: batchOperationError(error, "batch_action"),
        });
      }
    } finally {
      batchMutationPending.current = false;
      setBatchActions((current) =>
        current.pending === "dismiss" ? { ...current, pending: null } : current,
      );
    }
  }

  async function analyzeRepository(slug: string) {
    const snapshot = batchSnapshotBody.current;
    const batchItem = snapshot?.items.find((item) => item.slug === slug);
    if (
      batchMutationPending.current ||
      batchMutationResultUnknown(batchActions)
    )
      return;
    dispatchAdminError({ type: "CLEAR_GUIDED_ERROR" });
    clearAnalysisRunTimes([slug]);
    if (snapshot && batchItem?.retryable) {
      await actOnBatch(snapshot.batch_id, "retry", batchItem);
      return;
    }
    if (snapshot && batchItem?.reanalyzable) {
      await reanalyzeBatchItem(
        snapshot.batch_id,
        batchItem.item_id,
        "frozen",
        slug,
      );
      return;
    }
    const repository = selectedRepositories(guidedState).find(
      (candidate) => candidate.metadata.slug === slug,
    );
    if (!repository) return;
    batchMutationPending.current = true;
    batchSnapshotGeneration.current += 1;
    setBatchActions({ pending: null, error: null });
    setCompletedSingleAnalysisSlug(null);
    applyGuidedAction({ type: "ANALYSIS_STARTED", slug });
    // This route returns no batch item, so the run time comes from /latest.
    // An item that was already there before the request is not this run's.
    const latestItem = () =>
      request<LatestAnalysisBody>(
        "/api/admin/onboarding/analysis-batches/latest",
      )
        .then(
          ({ items }) =>
            items.find((item) => item.slug === slug && !item.superseded_at) ??
            null,
        )
        .catch(() => undefined);
    let previousItem: BatchItemBody | null | undefined;
    try {
      setBusy(true);
      previousItem = await latestItem();
      const result = await request<Record<string, unknown>>(
        "/api/admin/onboarding/repositories/analyze",
        {
          method: "POST",
          body: JSON.stringify({
            slug,
            ref: repository.ref,
            include: repository.include,
            exclude: repository.exclude,
          }),
        },
      );
      const analysis = batchAnalysisResult(result);
      if (analysis?.repository.slug !== slug)
        throw new Error("INVALID_ANALYSIS_RESPONSE");
      setGuidedState((current) =>
        guidedOnboardingReducer(current, {
          type: "ANALYSIS_COMPLETED",
          slug,
          analysis,
        }),
      );
      setCompletedSingleAnalysisSlug(slug);
    } catch (analysisError) {
      const error = batchOperationError(analysisError, "repository");
      setGuidedState((current) =>
        guidedOnboardingReducer(current, {
          type: "ANALYSIS_UNAVAILABLE",
          slug,
          errorCode: error.code,
        }),
      );
      setBatchActions({ pending: null, error: { ...error, slug } });
    } finally {
      if (previousItem !== undefined) {
        const item = await latestItem();
        if (item && item.item_id !== previousItem?.item_id) {
          seenActiveItemIds.current.add(item.item_id);
          recordAnalysisRunItems([item]);
        }
      }
      batchMutationPending.current = false;
      setBusy(false);
    }
  }

  // Resolves true only when this request's proposal was applied.
  async function suggestContribution(
    slug: string,
    batch?: { done: number; total: number; controller: AbortController },
  ): Promise<boolean> {
    if (
      contributionRequestPending.current !== null ||
      (!batch && contributionBatchAbort.current !== null)
    ) {
      dispatchAdminError({
        type: "SET_GUIDED_ERROR",
        code: "CONCURRENCY_LIMIT",
      });
      return false;
    }
    const repository = selectedRepositories(guidedState).find(
      (candidate) => candidate.metadata.slug === slug,
    );
    if (!repository?.ownerStatement.trim()) return false;
    const originalStatement = repository.ownerStatement;
    const generation = ++contributionRequestGeneration.current;
    const abortController = batch?.controller ?? new AbortController();
    const { signal } = abortController;
    contributionRequestAbort.current = abortController;
    contributionRequestPending.current = generation;
    setContributionPendingSlug(slug);
    setContributionFeedback((current) =>
      current.alertSlug ? { ...current, alertSlug: undefined } : current,
    );
    setBusy(true);
    dispatchAdminError({ type: "CLEAR_GUIDED_ERROR" });
    try {
      let result: ContributionSuggestionBody | null;
      for (let attempt = 0; ; attempt += 1) {
        try {
          const response = await requestContributionSuggestion(
            request,
            slug,
            originalStatement,
            guidedState.locales.supported,
            signal,
            repository.analysis,
          );
          result = contributionSuggestionBody(
            response,
            slug,
            originalStatement,
            guidedState.locales.supported,
          );
          if (result === null) {
            throw new AdminRequestError("PROVIDER_OUTPUT_SCHEMA_INVALID", 200);
          }
          break;
        } catch (error) {
          const delay = CONTRIBUTION_RETRY_DELAYS_MS[attempt];
          if (!batch || delay === undefined || !canRetryContribution(error)) {
            throw error;
          }
          if (signal.aborted) return false;
          setContributionBatch({
            done: batch.done,
            total: batch.total,
            retry: attempt + 1,
          });
          await waitForContributionRetry(delay, signal);
          if (signal.aborted) return false;
        }
      }
      if (
        !shouldApplyContributionResponse(
          generation,
          contributionRequestGeneration.current,
        )
      )
        return false;
      // The generation was checked above in this same tick. Do not re-check it
      // inside the updater: React may run the updater after the next batch
      // request has advanced the generation, and the proposal would be dropped.
      setGuidedState((current) =>
        guidedOnboardingReducer(current, {
          type: "SET_CONTRIBUTION_PROPOSAL",
          slug,
          originalStatement: result.original_statement,
          proposal: withSharedRole(current, result.proposal),
        }),
      );
      setContributionFeedback((current) =>
        clearContributionFailure(current, slug),
      );
      return true;
    } catch (error) {
      if (
        shouldApplyContributionResponse(
          generation,
          contributionRequestGeneration.current,
        )
      ) {
        const failure: ContributionFailure =
          error instanceof AdminRequestError
            ? {
                slug,
                code: error.responseCode,
                ...(error.status === 200
                  ? { failure_kind: "invalid_success" }
                  : error.contributionDetails),
              }
            : {
                slug,
                code: "REQUEST_FAILED",
                failure_kind:
                  error instanceof TypeError ? "browser_network" : undefined,
              };
        setContributionFeedback((current) => ({
          failures: new Map(current.failures).set(slug, failure),
          alertSlug: slug,
          batchStop: batch
            ? { slug, unattempted: batch.total - batch.done - 1 }
            : current.batchStop,
        }));
      }
      return false;
    } finally {
      if (
        contributionRequestPending.current === generation &&
        contributionRequestGeneration.current === generation
      ) {
        contributionRequestAbort.current = null;
        contributionRequestPending.current = null;
        setContributionPendingSlug(null);
        setBusy(false);
      }
    }
  }

  async function suggestAllContributions() {
    if (contributionBatchAbort.current !== null) return;
    const slugs = contributionSuggestionTargets(guidedState);
    const controller = new AbortController();
    contributionBatchAbort.current = controller;
    setContributionFeedback((current) =>
      current.batchStop ? { ...current, batchStop: undefined } : current,
    );
    try {
      for (const [done, slug] of slugs.entries()) {
        if (controller.signal.aborted) break;
        const total = slugs.length;
        setContributionBatch({ done, total });
        if (!(await suggestContribution(slug, { done, total, controller })))
          break;
      }
    } finally {
      if (contributionBatchAbort.current === controller) {
        contributionBatchAbort.current = null;
        setContributionBatch(null);
      }
    }
  }

  const translateProfile: TranslateProfile = (items, signal) =>
    requestProfileTranslation(request, items, signal);

  async function createGuidedDraft() {
    const blockerCode = draftCreationBlockerCode(guidedState);
    if (blockerCode !== null) {
      dispatchAdminError({ type: "SET_GUIDED_ERROR", code: blockerCode });
      if (workspaceMode !== "guided") {
        setWorkspaceBlocked(
          blockerCode === "ONBOARDING_RAW_YAML_UNMAPPED"
            ? {
                kind: "raw_yaml_unmapped",
                key: ++workspaceBlockedSequence.current,
              }
            : {
                kind: "share_draft_blocked",
                key: ++workspaceBlockedSequence.current,
                code: blockerCode,
              },
        );
      }
      return;
    }
    if (draftRequestPending.current !== null) return;
    setWorkspaceBlocked(null);
    const generation = ++draftRequestGeneration.current;
    draftRequestPending.current = generation;
    const isCurrent = () => draftRequestGeneration.current === generation;
    const startingState = guidedState;
    const startingSprite = characterSprite;
    const startingBaseConfig = baseConfig;
    await performGuided(
      async () => {
        let result = await requestOnboardingDraft<OnboardingDraftBody>(
          request,
          startingState,
          startingBaseConfig,
        );
        if (!isCurrent()) return;
        if (startingSprite) {
          const applied = await request<LocalDraftBody>(
            "/api/admin/portfolio/character",
            {
              method: "POST",
              body: JSON.stringify({
                content: result.content,
                sprite_base64: startingSprite,
              }),
            },
          );
          if (!isCurrent()) return;
          result = { ...result, content: applied.content };
        }
        localHydrationGeneration.current += 1;
        pendingStoredValidation.current = false;
        pendingStoredMode.current = null;
        currentDraft.current = result.content;
        setDraft(result.content);
        setInvalidLanguages(false);
        setConfigErrorIssues(null);
        setPreview(null);
        setPublicationOpen(true);
        setCharacterWorkspaceOpen(false);
        setMaintenanceOpen(false);
        setValidation(result.validation);
        const syncedDraftDigest = draftContentDigest(result.content);
        setGuidedState((current) =>
          current.step === "profile" || current.step === "draft"
            ? guidedOnboardingReducer(current, {
                type: "DRAFT_READY",
                syncedDraftDigest,
              })
            : {
                ...current,
                step: "draft",
                profileConfirmed: true,
                rawYamlHasUnmappedChanges: false,
                syncedDraftDigest,
              },
        );
        try {
          const nextPreview = await request<AdminPreview>(
            "/api/admin/config/preview",
            {
              method: "POST",
              body: JSON.stringify({ content: result.content }),
            },
          );
          if (isCurrent()) setPreview(nextPreview);
        } catch {
          if (isCurrent()) {
            dispatchAdminError({
              type: "SET_GUIDED_ERROR",
              code: "REQUEST_FAILED",
            });
          }
        }
      },
      {
        isCurrent,
        onFinish: () => {
          if (draftRequestPending.current === generation) {
            draftRequestPending.current = null;
          }
        },
      },
    );
  }

  async function copyGuidedDraft() {
    if (!draft) throw new Error("DRAFT_NOT_READY");
    await navigator.clipboard.writeText(draft);
  }

  function downloadGuidedDraft() {
    const content = currentDraft.current || draft;
    if (!content) return;
    downloadDraftFile(content, "reponpc.yml", "text/yaml");
  }

  function downloadDraftFile(content: string, name: string, mime: string) {
    const url = URL.createObjectURL(
      new Blob([content], { type: mime + ";charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function performGuided(
    operation: () => Promise<void>,
    guard?: { isCurrent: () => boolean; onFinish?: () => void },
  ) {
    const isCurrent = guard?.isCurrent ?? (() => true);
    setBusy(true);
    dispatchAdminError({ type: "CLEAR_GUIDED_ERROR" });
    setGuidedErrorFields([]);
    try {
      await operation();
    } catch (guidedError) {
      if (!isCurrent()) return;
      const code =
        guidedError instanceof TypeError
          ? "REQUEST_FAILED"
          : guidedError instanceof Error
            ? guidedError.message
            : "REQUEST_FAILED";
      dispatchAdminError({ type: "SET_GUIDED_ERROR", code });
      if (publicationOpen) {
        setWorkspaceBlocked({
          kind: "share_draft_blocked",
          key: ++workspaceBlockedSequence.current,
          code,
        });
      }
      if (
        guidedError instanceof AdminRequestError &&
        guidedError.status === 422
      ) {
        setGuidedErrorFields(guidedError.fields);
        setGuidedState((current) => {
          const target = guidedError.fields
            .map((field) => guidedFieldTarget(field.path, current))
            .find((value) => value !== null);
          return target
            ? {
                ...current,
                step: target.step,
                mode: "guided",
                profileConfirmed: false,
                ...(target.step === "repositories"
                  ? {
                      selectionConfirmed: false,
                      githubAccount: current.profile.githubLogin,
                    }
                  : {}),
              }
            : current;
        });
      }
    } finally {
      guard?.onFinish?.();
      if (isCurrent()) setBusy(false);
    }
  }

  async function validate() {
    const targetDraft = currentDraft.current;
    await perform(async () => {
      try {
        const result = await request<AdminValidation>(
          "/api/admin/config/validate",
          {
            method: "POST",
            body: JSON.stringify({ content: targetDraft }),
          },
        );
        if (currentDraft.current === targetDraft) {
          setInvalidLanguages(false);
          setConfigErrorIssues(null);
          setValidation(result);
          setBaseConfig(result.parsed ?? null);
        }
      } catch (error) {
        if (currentDraft.current !== targetDraft) return;
        setValidation(null);
        if (
          error instanceof AdminRequestError &&
          error.responseCode === "CONFIG_INVALID"
        ) {
          setBaseConfig(null);
          setConfigErrorIssues(
            error.configIssues.length > 0
              ? error.configIssues
              : [{ path: "$", code: "config_invalid" }],
          );
          setInvalidLanguages(invalidSiteLanguages(error));
          return;
        }
        setConfigErrorIssues(null);
        setInvalidLanguages(false);
        throw error;
      }
    });
  }

  async function showPreview() {
    await perform(async () => {
      setPreview(
        await request<AdminPreview>("/api/admin/config/preview", {
          method: "POST",
          body: JSON.stringify({ content: draft }),
        }),
      );
    });
  }

  async function convertCharacterAsset(
    source: CharacterMaterialSource,
    strategy: CharacterConversionStrategy,
    candidateId?: string,
  ): Promise<CharacterPreparationResult> {
    const body = new FormData();
    if (source.kind === "file") {
      body.append("file", source.file);
    } else {
      for (const entry of source.entries) body.append("files", entry.file);
      body.append(
        "paths_json",
        JSON.stringify(source.entries.map((entry) => entry.path)),
      );
    }
    body.append("strategy", strategy);
    if (candidateId) body.append("candidate_id", candidateId);
    return request<CharacterPreparationResult>(
      "/api/admin/assets/character/convert",
      { method: "POST", body },
    );
  }

  async function validateAlignedCharacterAsset(
    png: Blob,
  ): Promise<CharacterAssetBody> {
    const body = new FormData();
    body.append(
      "file",
      new File([png], "character.png", { type: "image/png" }),
    );
    return request<CharacterAssetBody>("/api/admin/assets/character/validate", {
      method: "POST",
      body,
    });
  }

  async function logout() {
    if (publicationSavePendingRef.current) return;
    await perform(async () => {
      await request<unknown>("/api/admin/session", { method: "DELETE" });
      clearSensitiveState();
      if (accessState === "password") await refreshSetupStatus();
    });
  }

  async function perform(operation: () => Promise<void>) {
    setBusy(true);
    dispatchAdminError({ type: "CLEAR_GLOBAL_ERROR" });
    try {
      await operation();
    } catch {
      dispatchAdminError({
        type: "SET_GLOBAL_ERROR",
        message: copyFor(
          locale,
          "操作失敗，請再試一次。",
          "The operation failed. Try again.",
        ),
      });
    } finally {
      setBusy(false);
    }
  }

  function clearSensitiveState() {
    setCatalogChoice(null);
    setCsrfToken("");
    setPassword("");
    setSetupCode("");
    setSetupPassword("");
    setSetupPasswordConfirmation("");
    setDraft("");
    currentDraft.current = "";
    localHydrationGeneration.current += 1;
    invalidateDraftRequest(true);
    invalidateAddClaimRequest(true);
    setLocalRevision(null);
    storedDraft.current = { content: "", sprite_base64: null };
    activeCharacterGeneration.current += 1;
    setActiveCharacter(null);
    setCharacterSprite(null);
    setPublicationOpen(false);
    publicationSavePendingRef.current = false;
    setPublicationSavePending(false);
    setWorkspaceBlocked(null);
    indexStatusGeneration.current += 1;
    try {
      window.sessionStorage.removeItem("reponpc.share.public");
    } catch {
      /* optional */
    }
    setValidation(null);
    setConfigErrorIssues(null);
    pendingStoredValidation.current = false;
    pendingStoredMode.current = null;
    setPreview(null);
    setStatus(null);
    setAnalysisSelection(null);
    setAnalysisSelectionPending(false);
    setAnalysisSelectionError(null);
    setSnippet(null);
    dispatchAdminError({ type: "CLEAR_ALL_ERRORS" });
    setBaseConfig(null);
    setGuidedState(initialGuidedOnboardingState());
    setContributionFeedback({ failures: new Map() });
    guidedResumeFound.current = false;
    resumedSyncedDraftDigest.current = undefined;
    setGuidedResumeReady(false);
    setRetiredProgress(null);
    setInvalidLanguages(false);
    draftHydrated.current = false;
    batchEventSource.current?.close();
    batchEventSource.current = null;
    batchLastEventId.current = null;
    batchAnnouncement.current = null;
    batchIdempotency.current = null;
    reanalysisIdempotency.current = null;
    activeBatchId.current = null;
    batchSnapshotBody.current = null;
    batchSnapshotGeneration.current += 1;
    invalidateContributionRequest(true);
    batchMutationPending.current = false;
    batchPlanRef.current = null;
    setBatchPreflight({ status: "idle" });
    setBatchPlan(null);
    setBatchSnapshot(null);
    setBatchRecovery(false);
    setBatchProgressState(null);
    setBatchStream({
      connection: "idle",
      reconnectAttempts: 0,
      lastEventId: null,
    });
    setBatchActions({ pending: null, error: null });
    setCompletedSingleAnalysisSlug(null);
    setBatchCreatePending(false);
    setActiveBatchLoaded(false);
    window.sessionStorage.removeItem(GUIDED_ONBOARDING_STORAGE_KEY);
    window.sessionStorage.removeItem(GUIDED_DRAFT_STORAGE_KEY);
  }

  if (!authenticated) {
    if (accessState === "checking") {
      return <LocalLaunchAccessPanel locale={locale} state="checking" />;
    }
    if (accessState === "local_launch") {
      return <LocalLaunchAccessPanel locale={locale} state="relaunch" />;
    }

    return (
      <AdminAccessPanel
        busy={busy}
        error={adminErrors.globalMessage}
        locale={locale}
        onLogin={(event) => void login(event)}
        onPasswordChange={setPassword}
        onRefreshSetupStatus={() => {
          if (accessState === "unavailable" || passwordAvailable === false) {
            accessBootstrapStarted.current = false;
            setPasswordAvailable(null);
            setSetupStatusPending(true);
            setAccessState("checking");
          } else {
            void refreshSetupStatus().catch(() => undefined);
          }
        }}
        onSetupCodeChange={setSetupCode}
        onSetupOwner={(event) => void setupOwner(event)}
        onSetupPasswordChange={setSetupPassword}
        onSetupPasswordConfirmationChange={setSetupPasswordConfirmation}
        onUsernameChange={setUsername}
        password={password}
        passwordAvailable={passwordAvailable}
        setupCode={setupCode}
        setupPassword={setupPassword}
        setupPasswordConfirmation={setupPasswordConfirmation}
        setupStatus={setupStatus}
        setupStatusPending={
          accessState === "password" ? setupStatusPending : false
        }
        username={username}
      />
    );
  }

  const connectionsForPurpose = (purpose: "chat" | "embedding") =>
    modelConnections.filter(
      (connection) =>
        connection.source === "managed" ||
        connection.connection_id === `environment-${purpose}`,
    );
  const connectionPanel = (
    managementActions: boolean,
    purpose?: "chat" | "embedding",
  ) => {
    const scope: ModelConnectionScope = purpose ?? "advanced";
    const scopedError =
      modelConnectionsError?.scope === scope ? modelConnectionsError : null;
    const scopedNotice =
      modelConnectionsNotice?.scope === scope ? modelConnectionsNotice : null;
    return (
      <ModelConnectionPanel
        onReadEndpoint={(connectionId) =>
          request<{
            connection_id: string;
            revision: number;
            base_url: string;
          }>(
            `/api/admin/model-connections/${encodeURIComponent(connectionId)}/edit-endpoint`,
            { method: "POST" },
          )
        }
        connections={modelConnections}
        error={scopedError?.message(locale) ?? ""}
        errorCode={scopedError?.code}
        locale={locale}
        managementActions={managementActions}
        onClearError={() =>
          setModelConnectionsError((current) =>
            current?.scope === scope ? null : current,
          )
        }
        onCreate={(value) => void createModelConnection(value, scope)}
        onDelete={(value) => void deleteModelConnection(value, scope)}
        onRefresh={() => void refreshModelConnections(scope)}
        onUpdate={(connectionId, value) =>
          void updateModelConnection(connectionId, value, scope)
        }
        pending={modelConnectionsPending || modelConnectionsLoading}
        notice={scopedNotice?.message(locale)}
        purpose={purpose}
      />
    );
  };
  const chatPanel = (managementActions: boolean) => (
    <ChatProfilePanel
      catalogChoice={catalogChoice}
      connections={connectionsForPurpose("chat")}
      error={chatProfilesError?.format(locale) ?? ""}
      locale={locale}
      managementActions={managementActions}
      onActivate={(profileId) => void actOnChatProfile(profileId, "activate")}
      onCreate={(profile) => void createChatProfile(profile)}
      onDelete={(profileId) => void actOnChatProfile(profileId, "delete")}
      onUpdate={(profileId, profile) =>
        void updateChatProfile(profileId, profile)
      }
      onProbe={(profileId) => void actOnChatProfile(profileId, "probe")}
      onRefresh={() => void refreshChatProfiles()}
      pending={chatProfilesPending || chatProfilesLoading}
      pendingProfileId={chatProbeId}
      notice={chatProfilesNotice?.format(locale) ?? ""}
      profiles={chatProfiles}
    />
  );
  const embeddingPanel = (managementActions: boolean) => (
    <EmbeddingProfilePanel
      catalog={embeddingModelCatalog}
      connections={connectionsForPurpose("embedding")}
      error={embeddingProfilesError?.format(locale) ?? ""}
      installedModels={[]}
      installedState={installedState}
      onLoadInstalled={(connectionId) => void loadInstalledModels(connectionId)}
      onUpdate={(profileId, draft) =>
        void saveEmbeddingProfile(draft, profileId)
      }
      locale={locale}
      managementActions={managementActions}
      onActivate={(profileId) =>
        void actOnEmbeddingProfile(profileId, "activate")
      }
      onCreate={(profile) => void createEmbeddingProfile(profile)}
      onDelete={(profileId) => void actOnEmbeddingProfile(profileId, "delete")}
      onOllamaDelete={(profileId) =>
        void actOnOllamaEmbeddingModel(profileId, "delete")
      }
      onOllamaPull={(profileId) =>
        void actOnOllamaEmbeddingModel(profileId, "pull")
      }
      onProbe={(profileId) => void actOnEmbeddingProfile(profileId, "probe")}
      onRefresh={() => void refreshEmbeddingProfiles()}
      pending={embeddingProfilesPending || embeddingProfilesLoading}
      pendingProfileId={embeddingProbeId}
      notice={embeddingProfilesNotice?.format(locale) ?? ""}
      profiles={embeddingProfiles}
    />
  );
  const modelPanels = (
    <div className="admin-model-management">
      <ModelGuidanceSetup
        locale={locale}
        request={request}
        onChoose={(model) => setCatalogChoice({ ...model })}
      />
      <LocalModelSetup
        locale={locale}
        request={request}
        onProfilesChanged={refreshEmbeddingProfiles}
      />
      <div id="embedding-external-setup">{connectionPanel(true)}</div>
      {chatPanel(true)}
      {embeddingPanel(true)}
    </div>
  );
  const selectedChatId = analysisSelection?.selection.chat_profile_id ?? null;
  const selectedEmbeddingId =
    analysisSelection?.selection.embedding_profile_id ?? null;
  const selectedChat = selectedChatId
    ? chatProfiles.find((profile) => profile.profile_id === selectedChatId)
    : null;
  const selectedEmbedding = selectedEmbeddingId
    ? embeddingProfiles.find(
        (profile) => profile.profile_id === selectedEmbeddingId,
      )
    : null;
  const displayedChat =
    selectedChat ??
    chatProfiles.find(
      (profile) => profile.status === "ready" && profile.last_probed_at,
    ) ??
    chatProfiles[0] ??
    null;
  const displayedEmbedding =
    selectedEmbedding ??
    embeddingProfiles.find(
      (profile) => profile.last_probed_at && !profile.last_error_code,
    ) ??
    embeddingProfiles[0] ??
    null;
  const modelState = (
    selected: boolean,
    profile: ChatProfileView | EmbeddingProfileView | null | undefined,
    pending: boolean,
  ): AdminModelState => {
    if (pending) return "testing";
    if (!profile) return "unconfigured";
    if (profile.last_error_code || profile.status === "probe_failed") {
      return "unavailable";
    }
    if (selected && analysisSelection?.eligible) return "selected";
    if (profile.last_probed_at) return "tested";
    return "unconfigured";
  };
  const connectionName = (connectionId: string | null | undefined) => {
    const found = modelConnections.find(
      (connection) => connection.connection_id === connectionId,
    );
    return found ? chatConnectionName(found, locale) : null;
  };
  const connectionProvider = (connectionId: string | null | undefined) =>
    modelConnections.find(
      (connection) => connection.connection_id === connectionId,
    )?.provider ?? null;
  const workspaceStatus: AdminWorkspaceStatus = {
    chat: {
      model: displayedChat?.model_id ?? null,
      connection: connectionName(displayedChat?.connection_id),
      provider: connectionProvider(displayedChat?.connection_id),
      state: modelState(
        displayedChat?.profile_id === selectedChatId,
        displayedChat,
        chatProbeId === displayedChat?.profile_id,
      ),
    },
    embedding: {
      model: displayedEmbedding ? embeddingModelName(displayedEmbedding) : null,
      connection:
        displayedEmbedding?.provider === "builtin_onnx"
          ? chromeLocale(locale) === "zh-TW"
            ? adminTemplate(
                locale,
              )`這台主機（${displayedEmbedding.compute_device === "gpu" ? "GPU" : "CPU"}）`
            : `This host (${displayedEmbedding.compute_device === "gpu" ? "GPU" : "CPU"})`
          : displayedEmbedding?.connection_reference
            ? embeddingConnectionLabel(
                modelConnections,
                displayedEmbedding.connection_reference,
                locale,
              )
            : null,
      provider: displayedEmbedding?.provider ?? null,
      state: modelState(
        displayedEmbedding?.profile_id === selectedEmbeddingId,
        displayedEmbedding,
        embeddingProbeId === displayedEmbedding?.profile_id,
      ),
    },
    publicBundleId: status?.active_bundle_id ?? null,
  };
  const guidedModelSetup = (
    <ModelSetupWorkspace
      analysisSelection={analysisSelection}
      analysisSelectionError={analysisSelectionError?.format(locale) ?? ""}
      analysisSelectionPending={analysisSelectionPending}
      busy={busy}
      chatConnectionError={
        modelConnectionsError?.scope === "chat"
          ? modelConnectionsError.message(locale)
          : ""
      }
      chatConnectionPending={modelConnectionsPending || modelConnectionsLoading}
      chatConnectionView={connectionPanel(false, "chat")}
      chatError={chatProfilesError?.format(locale) ?? ""}
      chatPending={chatProfilesPending || chatProfilesLoading}
      chatProfiles={chatProfiles}
      chatView={chatPanel(false)}
      connections={modelConnections}
      embeddingConnectionView={connectionPanel(false, "embedding")}
      embeddingError={embeddingProfilesError?.format(locale) ?? ""}
      embeddingPending={embeddingProfilesPending || embeddingProfilesLoading}
      embeddingProfiles={embeddingProfiles}
      embeddingView={embeddingPanel(false)}
      guidanceView={
        <ModelGuidanceSetup
          locale={locale}
          request={request}
          onChoose={(model) => setCatalogChoice({ ...model })}
        />
      }
      lastTestedChatId={lastTestedChatId}
      lastTestedEmbeddingId={lastTestedEmbeddingId}
      locale={locale}
      onContinue={() => {
        if (!busy) applyGuidedAction({ type: "COMPLETE_MODEL_SETUP" });
      }}
      onLoadInstalled={(connection) => loadInstalledModels(connection)}
      onProbeChatProfile={(profileId) => actOnChatProfile(profileId, "probe")}
      onProbeEmbeddingProfile={(profileId) =>
        actOnEmbeddingProfile(profileId, "probe")
      }
      onProfilesChanged={refreshEmbeddingProfiles}
      onSaveChatProfile={(draft, profileId) =>
        saveChatProfile(draft, profileId)
      }
      onSaveConnection={(draft, connectionId) =>
        saveModelConnection(draft, connectionId, "chat")
      }
      onSelectAnalysis={(chatId, embeddingId, generation) =>
        void selectAnalysisModels(chatId, embeddingId, generation)
      }
      onStartManual={() => applyGuidedAction({ type: "START_MANUAL" })}
      request={request}
      returning={Boolean(guidedState.modelSetupReturn)}
    />
  );

  const validatedGuidedState =
    workspaceBlocked?.kind === "raw_yaml_unmapped" &&
    validation?.valid &&
    validation.parsed
      ? guidedOnboardingFromConfig(validation.parsed)
      : null;

  async function returnToGuidedFromAdvanced() {
    if (publicationSavePendingRef.current) return;
    if (validatedGuidedState) {
      const confirmed = await confirm({
        title: copyFor(
          locale,
          "載入已驗證設定並回到引導設定？",
          "Load validated settings into guided setup?",
        ),
        description: copyFor(
          locale,
          "引導表單會載入目前驗證通過的專案與個人資料，並保留表單以外的設定欄位；但設定檔註解、停用專案與先前的分析暫存不會保留。\n\n若要保留完整設定檔內容，請先按「取消」並下載 reponpc.yml。",
          "Guided setup will load the validated projects and profile while keeping non-guided fields. YAML comments, disabled projects, and unsaved analysis state will not be kept.\n\nSelect Cancel and download reponpc.yml first if you want a full copy.",
        ),
        confirmLabel: copyFor(
          locale,
          "載入並回到引導設定",
          "Load and return to guided setup",
        ),
      });
      if (!confirmed) return;
      setBaseConfig(validation?.parsed ?? null);
      setInvalidLanguages(false);
      setConfigErrorIssues(null);
      pendingStoredValidation.current = false;
      pendingStoredMode.current = null;
      const syncedDraftDigest = currentDraft.current
        ? draftContentDigest(currentDraft.current)
        : undefined;
      setGuidedState((current) =>
        guidedOnboardingReducer(current, {
          type: "RESTORE_DRAFT",
          state: {
            ...validatedGuidedState,
            ...(syncedDraftDigest ? { syncedDraftDigest } : {}),
          },
        }),
      );
      setMaintenanceOpen(false);
      setCharacterWorkspaceOpen(false);
      setPublicationOpen(false);
      setWorkspaceBlocked(null);
      dispatchAdminError({ type: "CLEAR_GUIDED_ERROR" });
      return;
    }
    const confirmed = await confirm({
      title: copyFor(
        locale,
        "放棄未回填的設定檔變更並回到引導設定？",
        "Discard unmapped settings-file edits and return to guided setup?",
      ),
      description: copyFor(
        locale,
        "你在「進階：編輯設定檔」修改且無法安全回填的內容會被放棄，草稿會回復為上次儲存在本機的版本；先前的引導表單進度仍會保留。\n\n若要保留目前的修改，請先按「取消」並下載 reponpc.yml。",
        "Your unmapped edits in “Advanced: edit the settings file” will be discarded and the draft will revert to the last locally saved copy; your earlier guided form progress is kept.\n\nSelect Cancel and download reponpc.yml first if you want to keep these edits.",
      ),
      confirmLabel: copyFor(
        locale,
        "放棄變更並回到引導設定",
        "Discard edits and return to guided setup",
      ),
      destructive: true,
    });
    if (!confirmed) return;
    localHydrationGeneration.current += 1;
    pendingStoredValidation.current = false;
    pendingStoredMode.current = null;
    currentDraft.current = storedDraft.current.content;
    setDraft(storedDraft.current.content);
    setValidation(null);
    setConfigErrorIssues(null);
    setInvalidLanguages(false);
    setPreview(null);
    setGuidedState((current) =>
      guidedOnboardingReducer(
        guidedOnboardingReducer(current, {
          type: "MARK_RAW_YAML_UNMAPPED",
          value: false,
          syncedDraftDigest: storedDraft.current.content
            ? draftContentDigest(storedDraft.current.content)
            : "",
        }),
        { type: "SET_MODE", mode: "guided" },
      ),
    );
    setMaintenanceOpen(false);
    setCharacterWorkspaceOpen(false);
    setPublicationOpen(false);
    setWorkspaceBlocked(null);
    dispatchAdminError({ type: "CLEAR_GUIDED_ERROR" });
  }

  const blockedNotice: WorkspaceBlockedNotice | null = (() => {
    if (!workspaceBlocked || workspaceMode === "guided") return null;
    if (workspaceBlocked.kind === "raw_yaml_unmapped") {
      const actions: WorkspaceBlockedAction[] = [
        {
          label: copyFor(
            locale,
            "繼續編輯設定檔",
            "Continue editing settings file",
          ),
          variant: "primary",
          onClick: () => {
            setWorkspaceBlocked(null);
            if (workspaceMode !== "advanced") {
              setMaintenanceOpen(false);
              setCharacterWorkspaceOpen(false);
              setPublicationOpen(false);
              applyGuidedAction({ type: "SET_MODE", mode: "advanced" });
            }
            setTimeout(() => {
              document.getElementById("admin-config-draft")?.focus();
            }, 0);
          },
        },
        ...(draft.trim().length > 0
          ? [
              {
                label: copyFor(
                  locale,
                  "下載目前草稿（reponpc.yml）",
                  "Download current draft (reponpc.yml)",
                ),
                variant: "secondary" as const,
                onClick: downloadGuidedDraft,
              },
            ]
          : []),
        ...(workspaceMode !== "publish"
          ? [
              {
                label: copyFor(
                  locale,
                  "前往預覽與分享",
                  "Open Preview & share",
                ),
                variant: "secondary" as const,
                onClick: () => {
                  setWorkspaceBlocked(null);
                  setMaintenanceOpen(false);
                  setCharacterWorkspaceOpen(false);
                  setPublicationOpen(true);
                },
              },
            ]
          : []),
        {
          label: validatedGuidedState
            ? copyFor(
                locale,
                "載入已驗證設定回到引導",
                "Load validated settings into guided setup",
              )
            : copyFor(
                locale,
                "放棄未回填變更並回引導",
                "Discard unmapped edits and return to guided",
              ),
          variant: validatedGuidedState ? "secondary" : "danger",
          onClick: () => void returnToGuidedFromAdvanced(),
        },
      ];
      return {
        key: workspaceBlocked.key,
        message: copyFor(
          locale,
          "目前無法直接回到引導設定：你在「進階：編輯設定檔」修改的內容無法安全回填到引導表單，為保護草稿，目前的編輯仍完整保留。",
          "Cannot return directly to guided setup: your edits in “Advanced: edit the settings file” cannot be safely filled back into the guided form, so your draft is kept unchanged.",
        ),
        detail: validatedGuidedState
          ? copyFor(
              locale,
              "若改回引導設定，設定檔註解、停用專案與先前的分析暫存可能不會保留。你可以繼續在此編輯、先下載草稿、前往預覽與分享，或確認後載入已驗證設定回到引導。",
              "Returning to guided setup may not keep YAML comments, disabled projects, or unsaved analysis state. You can continue editing here, download the draft first, open Preview & share, or confirm loading validated settings into guided setup.",
            )
          : copyFor(
              locale,
              "若直接改回引導設定，未回填的手動 YAML 修改不會帶入引導表單（先前的引導進度仍保留）。你可以繼續編輯與驗證、先下載草稿備份、前往預覽與分享，或在確認後放棄未回填變更再回引導。",
              "Returning to guided setup will not carry unmapped manual YAML edits into the guided form (your earlier guided progress is kept). Continue editing and validating here, download a backup copy, open Preview & share, or confirm discarding unmapped edits to return.",
            ),
        actions,
      };
    }
    return {
      key: workspaceBlocked.key,
      message: shareDraftBlockedMessage(
        locale,
        workspaceBlocked.code,
        guidedState,
      ),
      actions: [
        {
          label: copyFor(locale, "前往引導設定", "Open guided setup"),
          variant: "primary",
          onClick: () => {
            setWorkspaceBlocked(null);
            setMaintenanceOpen(false);
            setCharacterWorkspaceOpen(false);
            setPublicationOpen(false);
            applyGuidedAction({ type: "SET_MODE", mode: "guided" });
          },
        },
        {
          label: copyFor(
            locale,
            "進階：編輯設定檔",
            "Advanced: edit the settings file",
          ),
          variant: "secondary",
          onClick: () => {
            setWorkspaceBlocked(null);
            setMaintenanceOpen(false);
            setCharacterWorkspaceOpen(false);
            setPublicationOpen(false);
            applyGuidedAction({ type: "SET_MODE", mode: "advanced" });
          },
        },
      ],
    };
  })();

  return (
    <>
      <AdminWorkspace
        contentLocale={guidedState.locales.default}
        authenticated
        activeCharacter={activeCharacter}
        blockedNotice={blockedNotice}
        invalidLanguages={invalidLanguages}
        recoveryView={
          retiredProgress && (
            <aside className="admin-workspace__notice" role="alert">
              <p>
                {copyFor(
                  locale,
                  "這個分頁的舊進度含有已停用的語言（es）。新進度暫時不會覆蓋舊資料。請在登出或關閉分頁前下載備份，將需要的文字填入支援的語言欄位。",
                  "This tab has an older draft with a retired language (es). New progress will not replace it yet. Download a copy before signing out or closing this tab, and transfer the text you need to a supported language.",
                )}
              </p>
              <div className="admin-workspace__actions">
                <button
                  type="button"
                  className="px-button px-button--secondary"
                  onClick={() =>
                    downloadDraftFile(
                      retiredProgress,
                      "reponpc-progress.json",
                      "application/json",
                    )
                  }
                >
                  {copyFor(
                    locale,
                    "下載舊進度（JSON）",
                    "Download previous progress (JSON)",
                  )}
                </button>
                <button
                  type="button"
                  className="px-button px-button--danger-quiet"
                  disabled={busy || publicationSavePending}
                  onClick={async () => {
                    if (
                      await confirm({
                        title: copyFor(
                          locale,
                          "要取代舊進度嗎？",
                          "Replace previous progress?",
                        ),
                        description: copyFor(
                          locale,
                          "此分頁會開始儲存目前表單，舊進度將無法復原。",
                          "This tab will save the current form. You cannot undo the replacement.",
                        ),
                        confirmLabel: copyFor(
                          locale,
                          "取代舊進度",
                          "Replace previous progress",
                        ),
                        destructive: true,
                      })
                    )
                      setRetiredProgress(null);
                  }}
                >
                  {copyFor(
                    locale,
                    "改存目前進度",
                    "Save current progress instead",
                  )}
                </button>
              </div>
            </aside>
          )
        }
        guidedRoute={guidedState.route}
        questRail={
          workspaceMode === "publish" ? null : (
            <OnboardingStepper
              copy={adminCopy(locale, GUIDED_PROGRESS_COPY)}
              locale={locale}
              state={guidedState}
            />
          )
        }
        busy={busy}
        navigationLocked={publicationSavePending}
        maintenanceView={
          <MaintenanceSetup
            locale={locale}
            onStatusChange={handleMaintenanceStatusChange}
            sendRequest={sendAdminRequest}
          />
        }
        publicationView={
          <LocalPublishingWorkspace
            locale={locale}
            locales={guidedState.locales}
            content={draft}
            spriteBase64={characterSprite}
            revision={localRevision}
            initialAccount={guidedState.githubAccount}
            selection={analysisSelection}
            request={request}
            onActiveSceneChange={onActiveSceneChange}
            onSavePendingChange={handlePublicationSavePendingChange}
            draftUnsaved={
              draft !== storedDraft.current.content ||
              characterSprite !== storedDraft.current.sprite_base64
            }
            onConfigureModels={() => {
              if (publicationSavePendingRef.current) return;
              applyGuidedAction({ type: "OPEN_PUBLICATION_MODEL_SETUP" });
            }}
            onCreateDraft={() => void createGuidedDraft()}
            repositories={selectedRepositories(guidedState).map(
              (repository) => repository.metadata.slug,
            )}
            onAddClaim={(slug, kind) => {
              if (publicationSavePendingRef.current) return;
              if (
                !guidedState.rawYamlHasUnmappedChanges &&
                guidedState.selectionConfirmed &&
                selectedRepositories(guidedState).some(
                  (repository) => repository.metadata.slug === slug,
                )
              ) {
                invalidateAddClaimRequest(true);
                setPublicationOpen(false);
                setGuidedState((current) =>
                  guidedOnboardingReducer(current, {
                    type: "OPEN_CLAIM_EDITOR",
                    slug,
                    kind,
                  }),
                );
                return;
              }
              const startingDraft = currentDraft.current;
              const generation = ++addClaimRequestGeneration.current;
              addClaimRequestPending.current = generation;
              const isCurrent = () =>
                addClaimRequestGeneration.current === generation &&
                !publicationSavePendingRef.current &&
                workspaceModeRef.current === "publish" &&
                currentDraft.current === startingDraft;
              void performGuided(
                async () => {
                  const validated = await request<AdminValidation>(
                    "/api/admin/config/validate",
                    {
                      method: "POST",
                      body: JSON.stringify({ content: startingDraft }),
                    },
                  );
                  if (!isCurrent()) return;
                  const mapped = guidedOnboardingFromConfig(validated.parsed);
                  if (!mapped) throw new Error("CONFIG_INVALID");
                  if (
                    !selectedRepositories(mapped).some(
                      (repository) => repository.metadata.slug === slug,
                    )
                  ) {
                    throw new Error("ONBOARDING_REPOSITORY_NOT_FOUND");
                  }
                  if (!isCurrent()) return;
                  setBaseConfig(validated.parsed ?? null);
                  setValidation(validated);
                  setConfigErrorIssues(null);
                  setInvalidLanguages(false);
                  pendingStoredValidation.current = false;
                  pendingStoredMode.current = null;
                  setPublicationOpen(false);
                  setGuidedState((current) =>
                    guidedOnboardingReducer(
                      guidedOnboardingReducer(current, {
                        type: "RESTORE_DRAFT",
                        state: {
                          ...mapped,
                          syncedDraftDigest: draftContentDigest(startingDraft),
                        },
                      }),
                      { type: "OPEN_CLAIM_EDITOR", slug, kind },
                    ),
                  );
                  setTimeout(() => {
                    const fields =
                      document.querySelectorAll<HTMLTextAreaElement>(
                        `[data-slug="${slug}"] textarea[id^="guided-claim-"]`,
                      );
                    fields.item(fields.length - 2)?.focus();
                  }, 0);
                },
                {
                  isCurrent,
                  onFinish: () => {
                    if (addClaimRequestPending.current === generation) {
                      addClaimRequestPending.current = null;
                    }
                  },
                },
              );
            }}
            onStored={(body) => {
              storedDraft.current = {
                content: body.content,
                sprite_base64: body.sprite_base64,
              };
              const contentChanged = currentDraft.current !== body.content;
              const hadUnmappedBeforeStore =
                guidedStateRef.current.rawYamlHasUnmappedChanges &&
                !pendingStoredValidation.current;
              const modeBeforeStore =
                pendingStoredMode.current ?? guidedStateRef.current.mode;
              const hydrationGeneration = ++localHydrationGeneration.current;
              currentDraft.current = body.content;
              invalidateAddClaimRequest(true);
              setLocalRevision(body.revision);
              setDraft(body.content);
              setCharacterSprite(body.sprite_base64);
              setInvalidLanguages(false);
              setConfigErrorIssues(null);
              if (contentChanged) {
                pendingStoredValidation.current = !hadUnmappedBeforeStore;
                pendingStoredMode.current = hadUnmappedBeforeStore
                  ? null
                  : modeBeforeStore;
                setValidation(null);
                setPreview(null);
                setBaseConfig(null);
                setGuidedState((current) => {
                  const next = guidedOnboardingReducer(current, {
                    type: "MARK_RAW_YAML_UNMAPPED",
                    value: true,
                  });
                  guidedStateRef.current = next;
                  return next;
                });
              } else {
                pendingStoredValidation.current = false;
                pendingStoredMode.current = null;
              }
              void request<AdminValidation>("/api/admin/config/validate", {
                method: "POST",
                body: JSON.stringify({ content: body.content }),
              })
                .then((validated) => {
                  if (
                    localHydrationGeneration.current !== hydrationGeneration ||
                    currentDraft.current !== body.content
                  )
                    return;
                  pendingStoredValidation.current = false;
                  pendingStoredMode.current = null;
                  setBaseConfig(validated.parsed ?? null);
                  setValidation(validated);
                  setConfigErrorIssues(null);
                  setInvalidLanguages(false);
                  if (!hadUnmappedBeforeStore && validated.valid !== false) {
                    const digest = draftContentDigest(body.content);
                    if (contentChanged) {
                      const canSync = storedConfigMatchesGuidedState(
                        validated.parsed,
                        body.content,
                        guidedStateRef.current,
                      );
                      setGuidedState((current) => {
                        const next = storedConfigMatchesGuidedState(
                          validated.parsed,
                          body.content,
                          current,
                        )
                          ? {
                              ...current,
                              mode: modeBeforeStore,
                              rawYamlHasUnmappedChanges: false,
                              syncedDraftDigest: digest,
                            }
                          : current;
                        guidedStateRef.current = next;
                        return next;
                      });
                      if (canSync) {
                        setWorkspaceBlocked((current) =>
                          current?.kind === "raw_yaml_unmapped"
                            ? null
                            : current,
                        );
                        dispatchAdminError({ type: "CLEAR_GUIDED_ERROR" });
                      }
                    } else {
                      setGuidedState((current) =>
                        current.rawYamlHasUnmappedChanges
                          ? current
                          : { ...current, syncedDraftDigest: digest },
                      );
                    }
                  }
                })
                .catch((error: unknown) => {
                  if (
                    localHydrationGeneration.current !== hydrationGeneration ||
                    currentDraft.current !== body.content
                  )
                    return;
                  pendingStoredValidation.current = false;
                  pendingStoredMode.current = null;
                  setBaseConfig(null);
                  setValidation(null);
                  if (
                    error instanceof AdminRequestError &&
                    error.responseCode === "CONFIG_INVALID"
                  ) {
                    setConfigErrorIssues(
                      error.configIssues.length > 0
                        ? error.configIssues
                        : [{ path: "$", code: "config_invalid" }],
                    );
                    if (invalidSiteLanguages(error)) setInvalidLanguages(true);
                    setGuidedState((current) =>
                      guidedOnboardingReducer(current, {
                        type: "MARK_RAW_YAML_UNMAPPED",
                        value: true,
                      }),
                    );
                  } else {
                    setConfigErrorIssues(null);
                  }
                });
            }}
          />
        }
        characterAssetView={
          <CharacterAssetConverter
            disabled={busy}
            locale={locale}
            onConvert={convertCharacterAsset}
            onValidate={validateAlignedCharacterAsset}
            onApply={async (asset) => {
              if (draft) {
                const applied = await request<LocalDraftBody>(
                  "/api/admin/portfolio/character",
                  {
                    method: "POST",
                    body: JSON.stringify({
                      content: draft,
                      sprite_base64: asset.png_base64,
                    }),
                  },
                );
                const hydrationGeneration = ++localHydrationGeneration.current;
                pendingStoredValidation.current = false;
                pendingStoredMode.current = null;
                currentDraft.current = applied.content;
                setCharacterSprite(applied.sprite_base64);
                setDraft(applied.content);
                setValidation(null);
                setConfigErrorIssues(null);
                setInvalidLanguages(false);
                setPreview(null);
                const parsed = await request<AdminValidation>(
                  "/api/admin/config/validate",
                  {
                    method: "POST",
                    body: JSON.stringify({ content: applied.content }),
                  },
                );
                if (
                  localHydrationGeneration.current !== hydrationGeneration ||
                  currentDraft.current !== applied.content
                )
                  return;
                setBaseConfig(parsed.parsed ?? null);
                setValidation(parsed);
                setGuidedState((current) =>
                  current.rawYamlHasUnmappedChanges
                    ? current
                    : {
                        ...current,
                        syncedDraftDigest: draftContentDigest(applied.content),
                      },
                );
                setPublicationOpen(true);
                setCharacterWorkspaceOpen(false);
              } else {
                setCharacterSprite(asset.png_base64);
              }
            }}
          />
        }
        draft={draft}
        embeddingProfileView={modelPanels}
        guidedView={
          <GuidedOnboardingView
            workspaceStatus={workspaceStatus}
            batchAnalysisActive={
              batchSnapshot !== null && !isTerminalBatch(batchSnapshot.status)
            }
            batchAnalysisTerminal={
              batchSnapshot !== null && isTerminalBatch(batchSnapshot.status)
            }
            batchStatus={batchSnapshot?.status ?? null}
            batchAnalysisView={
              batchPreflight.status !== "idle" || batchSnapshot !== null ? (
                <BatchAnalysisPanel
                  actions={batchActions}
                  cleanup={
                    <BatchCleanupAction
                      actions={batchActions}
                      locale={locale}
                      onClearOld={() => void clearOldAnalysisBatches()}
                      result={clearOldResult}
                    />
                  }
                  preflightPending={batchCreatePending}
                  job={batchSnapshot}
                  locale={locale}
                  recovery={batchRecovery}
                  onCancel={(batchId) => void actOnBatch(batchId, "cancel")}
                  onPause={(batchId) => void actOnBatch(batchId, "pause")}
                  onResume={(batchId) => void actOnBatch(batchId, "resume")}
                  onRetry={(batchId) => void actOnBatch(batchId, "retry")}
                  onReanalyze={(batchId, itemId) =>
                    void reanalyzeBatchItem(batchId, itemId)
                  }
                  onReanalyzeCurrent={
                    analysisSelection?.eligible
                      ? (batchId, itemId) =>
                          void reanalyzeBatchItem(batchId, itemId, "current")
                      : undefined
                  }
                  onDismissRecovery={(batchId) =>
                    void dismissAnalysisRecovery(batchId)
                  }
                  onReconcile={(batchId) =>
                    void reconcileAnalysisBatch(batchId)
                  }
                  onRetryPreflight={() => void createAnalysisBatch(true)}
                  preflight={batchPreflight}
                  progress={batchProgressState}
                  stream={batchStream}
                />
              ) : undefined
            }
            analysisCleanup={
              <BatchCleanupAction
                actions={batchActions}
                locale={locale}
                onClearOld={() => void clearOldAnalysisBatches()}
                result={clearOldResult}
              />
            }
            analysisRunTimes={analysisRunTimeByRepo}
            batchCanCreate={
              batchPlan !== null &&
              isBatchPlanFresh(batchPlan) &&
              batchPreflight.status === "ready" &&
              batchSnapshot === null &&
              !batchCreatePending
            }
            batchCreatePending={batchCreatePending}
            batchPreflight={batchPreflight}
            batchActions={batchActions}
            completedSingleAnalysisSlug={completedSingleAnalysisSlug}
            modelSetupView={guidedModelSetup}
            modelSetupReturn={Boolean(guidedState.modelSetupReturn)}
            busy={busy}
            errorCode={adminErrors.guidedCode}
            errorFields={guidedErrorFields}
            locale={locale}
            analysisSelection={analysisSelection}
            analysisSelectionPending={analysisSelectionPending}
            onAction={applyGuidedAction}
            onAnalyze={(slug) => void analyzeRepository(slug)}
            onCreateBatch={() => void createAnalysisBatch()}
            onCopyDraft={copyGuidedDraft}
            draft={draft}
            cardPreview={preview}
            validation={validation}
            onOpenPublication={() => {
              setCharacterWorkspaceOpen(false);
              setMaintenanceOpen(false);
              setPublicationOpen(true);
            }}
            onCreateDraft={() => void createGuidedDraft()}
            onDiscover={(account, page) =>
              void discoverRepositories(account, page)
            }
            onDownloadDraft={downloadGuidedDraft}
            onResolve={(repository, ref) =>
              void resolveRepository(repository, ref)
            }
            onRefreshAnalysisSelection={() => void refreshAnalysisSelection()}
            onSuggestContribution={(slug) => void suggestContribution(slug)}
            onSuggestAllContributions={() => void suggestAllContributions()}
            contributionPendingSlug={contributionPendingSlug}
            contributionBatch={contributionBatch}
            contributionFeedback={contributionFeedback}
            contributionModelLabel={(profileId) =>
              contributionModelLabel(
                locale,
                profileId,
                chatProfiles,
                modelConnections,
              )
            }
            onTranslateProfile={translateProfile}
            state={guidedState}
          />
        }
        locale={locale}
        notice={adminErrors.globalMessage}
        onLocaleChange={(nextLocale) => {
          // Locale changes are part of the visible editing flow. Invalidate a
          // pending contribution result so its success, error, and cleanup
          // cannot act on a UI generation the owner has already left.
          invalidateContributionRequest(true);
          onLocaleChange?.(nextLocale);
        }}
        onCopy={() =>
          void navigator.clipboard.writeText(snippet?.markdown ?? "")
        }
        onDraftChange={(value) => {
          localHydrationGeneration.current += 1;
          pendingStoredValidation.current = false;
          pendingStoredMode.current = null;
          currentDraft.current = value;
          invalidateDraftRequest(true);
          invalidateAddClaimRequest(true);
          setDraft(value);
          setInvalidLanguages(false);
          setConfigErrorIssues(null);
          setWorkspaceBlocked(null);
          setValidation(null);
          setPreview(null);
          setGuidedState((current) => {
            const next = guidedOnboardingReducer(current, {
              type: "MARK_RAW_YAML_UNMAPPED",
              value: true,
            });
            guidedStateRef.current = next;
            return next;
          });
        }}
        onLogout={() => void logout()}
        onWorkspaceModeChange={(mode) => {
          if (publicationSavePendingRef.current) return;
          if (mode === "guided" && guidedState.rawYamlHasUnmappedChanges) {
            setWorkspaceBlocked({
              kind: "raw_yaml_unmapped",
              key: ++workspaceBlockedSequence.current,
            });
            dispatchAdminError({
              type: "SET_GUIDED_ERROR",
              code: "ONBOARDING_RAW_YAML_UNMAPPED",
            });
            return;
          }
          setWorkspaceBlocked(null);
          invalidateDraftRequest(true);
          invalidateAddClaimRequest(true);
          if (contributionBatchAbort.current)
            invalidateContributionRequest(true);
          setMaintenanceOpen(mode === "maintenance");
          if (mode === "maintenance") {
            setCharacterWorkspaceOpen(false);
            setPublicationOpen(false);
            return;
          }
          if (mode === "character") {
            setCharacterWorkspaceOpen(true);
            dispatchAdminError({ type: "CLEAR_GUIDED_ERROR" });
            return;
          }
          setCharacterWorkspaceOpen(false);
          setPublicationOpen(mode === "publish");
          if (mode !== "publish") applyGuidedAction({ type: "SET_MODE", mode });
        }}
        onDownloadDraft={downloadGuidedDraft}
        onPreview={() => void showPreview()}
        onValidate={() => void validate()}
        preview={preview}
        snippet={snippet}
        status={status}
        validation={
          validation ??
          (configErrorIssues
            ? validationFromConfigIssues(configErrorIssues, locale)
            : null)
        }
        workspaceMode={workspaceMode}
      />
      {serviceSaveNotice && (
        <TransientNotice
          key={serviceSaveNotice.id}
          message={serviceSaveNotice.message(locale)}
        />
      )}
      {confirmDialog}
    </>
  );
}
