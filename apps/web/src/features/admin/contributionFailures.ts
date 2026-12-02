import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale, type LanguageTag } from "../../i18n/languages";
import { chatConnectionName, type ChatProfileView } from "./ChatProfilePanel";
import type { ModelConnectionView } from "./ModelConnectionPanel";
import { guidedErrorMessage } from "./guidedOnboarding";

export interface ContributionFailure {
  slug: string;
  code: string;
  reason?: string;
  stage?: string;
  failure_kind?: string;
  model_role?: string;
  chat_profile_id?: string;
}

export interface ContributionFeedback {
  failures: ReadonlyMap<string, ContributionFailure>;
  alertSlug?: string;
  batchStop?: { slug: string; unattempted: number };
}

type WireDetails = Omit<ContributionFailure, "slug" | "code">;

export function contributionWireDetails(value: unknown): WireDetails {
  if (typeof value !== "object" || value === null) return {};
  const fields = value as Record<string, unknown>;
  const code = (item: unknown) =>
    typeof item === "string" && /^[A-Z][A-Z0-9_]{0,79}$/.test(item)
      ? item
      : undefined;
  const kind = (item: unknown) =>
    typeof item === "string" && /^[a-z][a-z0-9_]{0,39}$/.test(item)
      ? item
      : undefined;
  return {
    reason: code(fields.reason),
    stage: kind(fields.stage),
    failure_kind: kind(fields.failure_kind),
    model_role: kind(fields.model_role),
    chat_profile_id:
      typeof fields.chat_profile_id === "string" &&
      fields.chat_profile_id.length <= 128
        ? fields.chat_profile_id
        : undefined,
  };
}

export function clearContributionFailure(
  feedback: ContributionFeedback,
  slug: string,
): ContributionFeedback {
  if (!feedback.failures.has(slug)) return feedback;
  const failures = new Map(feedback.failures);
  failures.delete(slug);
  return {
    failures,
    alertSlug: feedback.alertSlug === slug ? undefined : feedback.alertSlug,
    batchStop:
      feedback.batchStop?.slug === slug ? undefined : feedback.batchStop,
  };
}

type Copy = readonly [zh: string, en: string];
type FailureKey = Pick<
  ContributionFailure,
  "code" | "reason" | "stage" | "failure_kind" | "model_role"
>;

function key({ code, reason, stage, failure_kind, model_role }: FailureKey) {
  return JSON.stringify([code, reason, stage, failure_kind, model_role]);
}

const copy = new Map<string, Copy>();
const stages = ["role", "project"] as const;
const schemaKinds = [
  "json_parse",
  "schema_missing_field",
  "schema_extra_field",
  "schema_type",
  "schema_length",
  "schema_other",
  "claim_count",
  "claim_id",
  "claim_kind",
  "tag_rules",
];
const languageKinds = [
  "locale_missing",
  "locale_extra",
  "locale_empty",
  "locale_language_set",
  "script_mismatch",
];

function addCopy(
  code: string,
  reason: string | undefined,
  failureStages: readonly (string | undefined)[],
  kinds: readonly string[],
  message: Copy,
  model_role?: string,
) {
  for (const stage of failureStages) {
    for (const failure_kind of kinds) {
      copy.set(key({ code, reason, stage, failure_kind, model_role }), message);
    }
  }
}

addCopy(
  "PROVIDER_ERROR",
  "PROVIDER_OUTPUT_SCHEMA_INVALID",
  ["role"],
  schemaKinds,
  [
    "服務回覆的角色或貢獻格式有誤。請手動填寫貢獻。",
    "The service returned the role or contribution in the wrong format. Enter your contribution manually.",
  ],
);
addCopy(
  "PROVIDER_ERROR",
  "PROVIDER_OUTPUT_SCHEMA_INVALID",
  ["project"],
  schemaKinds,
  [
    "服務回覆的專案說明或標籤無法使用。請手動填寫提案。",
    "The service returned a project description or tags that RepoNPC could not use. Enter the proposal manually.",
  ],
);
addCopy(
  "PROVIDER_ERROR",
  "PROVIDER_OUTPUT_SCHEMA_INVALID",
  stages,
  languageKinds,
  [
    "服務回覆的文字不符合要求的語言。請手動填寫提案。",
    "The service reply did not match the requested languages. Enter the proposal manually.",
  ],
);
addCopy(
  "PROVIDER_ERROR",
  undefined,
  stages,
  ["provider_authentication"],
  [
    "分析與回答服務拒絕存取。請到「設定 AI 模型」確認金鑰仍然有效。",
    "The analysis and answer service refused access. Check that its key is still valid in the “Set up AI models” step.",
  ],
);
addCopy(
  "PROVIDER_ERROR",
  undefined,
  stages,
  ["provider_rate_limit"],
  [
    "分析與回答服務暫時限制使用次數。請稍後再試。",
    "The analysis and answer service is temporarily limiting requests. Try again later.",
  ],
);
addCopy(
  "PROVIDER_TIMEOUT",
  undefined,
  stages,
  ["provider_timeout"],
  [
    "分析與回答服務沒有及時回覆。請稍後再試。",
    "The analysis and answer service did not respond in time. Try again later.",
  ],
);
const unavailable: Copy = [
  "RepoNPC 暫時無法使用分析與回答服務。請到「設定 AI 模型」測試連線。",
  "RepoNPC cannot reach the analysis and answer service. Test the connection in the “Set up AI models” step.",
];
addCopy(
  "PROVIDER_ERROR",
  undefined,
  stages,
  ["provider_unavailable"],
  unavailable,
);
addCopy(
  "MODEL_UNAVAILABLE",
  undefined,
  stages,
  ["provider_unavailable"],
  unavailable,
);
addCopy(
  "PROVIDER_ERROR",
  undefined,
  stages,
  ["provider_invalid_response"],
  [
    "分析與回答服務的回覆無法讀取。請到「設定 AI 模型」測試連線。",
    "RepoNPC could not read the reply from the analysis and answer service. Test the connection in the “Set up AI models” step.",
  ],
);
addCopy(
  "PROVIDER_ERROR",
  undefined,
  stages,
  ["provider_refusal"],
  [
    "分析與回答服務拒絕提供建議。請到「設定 AI 模型」測試連線。",
    "The analysis and answer service refused to generate a suggestion. Test the connection in the “Set up AI models” step.",
  ],
);
addCopy(
  "MODEL_UNAVAILABLE",
  undefined,
  ["prepare", "project"],
  ["model_not_ready"],
  [
    "分析與回答模型尚未就緒。請到「設定 AI 模型」確認這個選擇。",
    "The analysis and answer model is not ready. Check this selection in the “Set up AI models” step.",
  ],
  "chat",
);
addCopy(
  "MODEL_UNAVAILABLE",
  undefined,
  ["prepare", "project"],
  ["model_not_ready"],
  [
    "資料查找模型尚未就緒。請到「設定 AI 模型」確認這個選擇。",
    "The content finder is not ready. Check this selection in the “Set up AI models” step.",
  ],
  "content_finder",
);
addCopy(
  "MODEL_UNAVAILABLE",
  undefined,
  ["prepare", "project"],
  ["model_not_ready"],
  [
    "產生建議所需的模型尚未就緒。請到「設定 AI 模型」確認選擇。",
    "The models needed for suggestions are not ready. Check your selections in the “Set up AI models” step.",
  ],
);
addCopy(
  "PROVIDER_ERROR",
  "PROVIDER_OUTPUT_LIMIT_REACHED",
  stages,
  ["response_output_limit"],
  [
    "分析與回答服務達到長度上限。請手動填寫提案。",
    "The analysis and answer service reached its length limit. Enter the proposal manually.",
  ],
);
const longStatement: Copy = [
  "模型一次讀不完這份說明。請縮短貢獻說明。",
  "The model cannot read the entire description. Shorten the contribution description.",
];
const longProject: Copy = [
  "模型一次讀不完專案資料。請手動填寫提案。",
  "The model cannot read all the project material. Enter the proposal manually.",
];
addCopy(
  "CONFIG_INVALID",
  undefined,
  ["prepare"],
  ["provider_context_overflow"],
  longStatement,
);
addCopy(
  "CONFIG_INVALID",
  undefined,
  ["project"],
  ["provider_context_overflow"],
  longProject,
);
addCopy(
  "PROVIDER_ERROR",
  "PROVIDER_CONTEXT_OVERFLOW",
  ["role"],
  ["provider_context_overflow"],
  longStatement,
);
addCopy(
  "PROVIDER_ERROR",
  "PROVIDER_CONTEXT_OVERFLOW",
  ["project"],
  ["provider_context_overflow"],
  longProject,
);
addCopy(
  "VALIDATION_ERROR",
  undefined,
  ["prepare"],
  ["invalid_statement"],
  [
    "貢獻說明無法使用。請檢查這個專案的貢獻說明。",
    "RepoNPC could not use the contribution description. Check this project's contribution description.",
  ],
);
addCopy(
  "VALIDATION_ERROR",
  undefined,
  ["prepare"],
  ["invalid_request"],
  [
    "這次的專案資料無法使用。請重新開啟貢獻步驟。",
    "RepoNPC could not use the project details. Reopen the contributions step.",
  ],
);
addCopy(
  "AUTHENTICATION_REQUIRED",
  undefined,
  ["prepare"],
  ["authentication_required"],
  [
    "管理員登入已失效。請重新登入。",
    "Your admin session expired. Sign in again.",
  ],
);
addCopy(
  "CSRF_FAILED",
  undefined,
  ["prepare"],
  ["verification_failed"],
  [
    "這次操作未通過安全確認。請重新開啟管理員頁面。",
    "RepoNPC could not verify this action. Reopen the admin page.",
  ],
);
addCopy(
  "CONCURRENCY_LIMIT",
  undefined,
  ["prepare", "project"],
  ["concurrency_limit"],
  [
    "另一份建議正在產生。請等它完成。",
    "Another suggestion is in progress. Wait for it to finish.",
  ],
);
addCopy(
  "SERVICE_NOT_READY",
  undefined,
  ["prepare"],
  ["service_not_ready"],
  [
    "本機服務尚未就緒。請到「維護」確認服務狀態。",
    "The local service is not ready. Check its status in Maintenance.",
  ],
);
addCopy(
  "REQUEST_FAILED",
  undefined,
  [undefined],
  ["browser_network"],
  [
    "瀏覽器無法連上 RepoNPC。請檢查本機服務。",
    "The browser could not reach RepoNPC. Check the local service.",
  ],
);
addCopy(
  "PROVIDER_OUTPUT_SCHEMA_INVALID",
  undefined,
  [undefined],
  ["invalid_success"],
  [
    "RepoNPC 收到無法顯示的提案。請手動填寫提案。",
    "RepoNPC received a proposal it could not display. Enter the proposal manually.",
  ],
);

function projectName(slug: string): string {
  return slug.split("/").at(-1) || slug;
}

export function contributionFailureMessage(
  locale: LanguageTag,
  failure: ContributionFailure,
): string {
  const translation = copy.get(key(failure));
  const reportedCode = failure.reason ?? failure.code;
  const legacyCode = /^[A-Z][A-Z0-9_]{0,79}$/.test(reportedCode)
    ? reportedCode
    : "REQUEST_FAILED";
  const message = translation
    ? copyFor(locale, ...translation)
    : guidedErrorMessage(
        locale,
        legacyCode === "CONFIG_INVALID"
          ? "CONTRIBUTION_CONTEXT_INVALID"
          : legacyCode,
        "contributions",
      );
  const name = projectName(failure.slug);
  return chromeLocale(locale) === "zh-TW"
    ? adminTemplate(locale)`專案「${name}」。${message}`
    : `Project ${name}. ${message}`;
}

export function contributionBatchStopMessage(
  locale: LanguageTag,
  { slug, unattempted }: NonNullable<ContributionFeedback["batchStop"]>,
): string {
  const name = projectName(slug);
  if (chromeLocale(locale) === "zh-TW") {
    return unattempted
      ? adminTemplate(
          locale,
        )`「${name}」無法產生建議，其餘 ${unattempted} 個專案還沒處理。`
      : adminTemplate(locale)`「${name}」無法產生建議。沒有其他待處理的專案。`;
  }
  const failure = `Could not generate a suggestion for ${name}.`;
  if (unattempted === 0) return `${failure} No other projects remain.`;
  return `${failure} ${unattempted} ${unattempted === 1 ? "project remains" : "projects remain"} unprocessed.`;
}

export function contributionModelLabel(
  locale: LanguageTag,
  profileId: string | undefined,
  profiles: readonly ChatProfileView[],
  connections: readonly ModelConnectionView[],
): string | undefined {
  if (!profileId) return;
  const profile = profiles.find((item) => item.profile_id === profileId);
  if (!profile) return;
  const connection = connections.find(
    (item) => item.connection_id === profile.connection_id,
  );
  if (!connection) return;
  const label = copyFor(
    locale,
    "分析與回答服務",
    "Analysis and answer service",
  );
  const separator = chromeLocale(locale) === "zh-TW" ? "：" : ": ";
  return `${label}${separator}${chatConnectionName(connection, locale)} · ${profile.model_id}`;
}
