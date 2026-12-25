import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale, type LanguageTag as Locale } from "../../i18n/languages";
import type { AdminValidation } from "./AdminWorkspace";
import type { contributionWireDetails } from "./contributionFailures";
import { guidedFieldErrors, type GuidedFieldError } from "./guidedValidation";

export interface ConfigValidationField {
  path: string;
  code: string;
  localeMismatch?: {
    targetPath: string;
    missing: string[];
    extra: string[];
  };
  localizedEmptyTarget?: string;
}

const SAFE_CONFIG_PATH_RE = /^(?:\$|[a-zA-Z0-9_.-]{1,180}(?:\.\[key\])?)$/;
const SAFE_CONFIG_CODE_RE = /^[a-zA-Z0-9_.-]{1,80}$/;
const SAFE_LOCALE_TAG_RE = /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,4})?$/;
const SAFE_LOCALIZED_TARGET_RE =
  /^(?:profile\.(?:headline|bio|greeting|suggested_questions|links\.label)|card\.call_to_action|repositories\.(?:[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+|\d+)\.(?:role|summary)|claims\.[a-zA-Z0-9_-]{1,64}\.statement)$/;
const LOCALE_KEYS_MISMATCH_RE =
  /^(?:Value error,\s*)?([a-zA-Z0-9_./-]{1,180})\s+locale keys mismatch(?:;\s*missing=\[([^\]]*)\],\s*extra=\[([^\]]*)\])?$/;
const LOCALIZED_NON_EMPTY_RE =
  /^(?:Value error,\s*)?([a-zA-Z0-9_./-]{1,180})\s+localized values must be non-empty$/;
const LOCALIZED_FIELD_PREFIX_RE =
  /^(?:profile\.(?:headline|bio|greeting|suggested_questions|links\.\d+\.label)|card\.call_to_action|repositories\.\d+\.(?:role|summary|claims\.\d+\.statement))\./;

function parseSafeLocaleList(raw: string | undefined): string[] {
  if (!raw) return [];
  const tags: string[] = [];
  for (const part of raw.split(",")) {
    const cleaned = part.trim().replace(/^['"]|['"]$/g, "");
    if (SAFE_LOCALE_TAG_RE.test(cleaned) && !tags.includes(cleaned)) {
      tags.push(cleaned);
    }
    if (tags.length >= 8) break;
  }
  return tags;
}

export function parseConfigValidationFields(
  value: unknown,
): ConfigValidationField[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 20).flatMap((field): ConfigValidationField[] => {
    if (!field || typeof field !== "object" || Array.isArray(field)) return [];
    if (
      typeof field.path !== "string" ||
      !SAFE_CONFIG_PATH_RE.test(field.path) ||
      typeof field.code !== "string" ||
      !SAFE_CONFIG_CODE_RE.test(field.code)
    ) {
      return [];
    }
    const cleanPath = field.path.replace(/\.\[key\]$/, "");
    const rawMessage =
      typeof field.message === "string" ? field.message.trim() : "";
    const mismatchMatch = LOCALE_KEYS_MISMATCH_RE.exec(rawMessage);
    if (mismatchMatch) {
      const candidateTarget = mismatchMatch[1];
      const targetPath = SAFE_LOCALIZED_TARGET_RE.test(candidateTarget)
        ? candidateTarget
        : cleanPath;
      return [
        {
          path: cleanPath,
          code: field.code,
          localeMismatch: {
            targetPath,
            missing: parseSafeLocaleList(mismatchMatch[2]),
            extra: parseSafeLocaleList(mismatchMatch[3]),
          },
        },
      ];
    }
    if (cleanPath === "$" && /\blocale keys mismatch\b/i.test(rawMessage)) {
      return [
        {
          path: "$",
          code: field.code,
          localeMismatch: {
            targetPath: "$",
            missing: [],
            extra: [],
          },
        },
      ];
    }
    const emptyMatch = LOCALIZED_NON_EMPTY_RE.exec(rawMessage);
    if (emptyMatch && SAFE_LOCALIZED_TARGET_RE.test(emptyMatch[1])) {
      return [
        {
          path: cleanPath,
          code: field.code,
          localizedEmptyTarget: emptyMatch[1],
        },
      ];
    }
    return [{ path: cleanPath, code: field.code }];
  });
}

export function validationFromConfigIssues(
  issues: readonly ConfigValidationField[],
  locale: Locale,
): AdminValidation {
  const list =
    issues.length > 0 ? issues : [{ path: "$", code: "config_invalid" }];
  const zh = chromeLocale(locale) === "zh-TW";
  const errors = list.map((issue) => {
    if (issue.localeMismatch) {
      const { targetPath, missing, extra } = issue.localeMismatch;
      const details: string[] = [];
      if (missing.length > 0) {
        details.push(
          zh
            ? adminTemplate(locale)`缺少：${missing.join("、")}`
            : `missing: ${missing.join(", ")}`,
        );
      }
      if (extra.length > 0) {
        details.push(
          zh
            ? adminTemplate(locale)`多出：${extra.join("、")}`
            : `extra: ${extra.join(", ")}`,
        );
      }
      const message =
        details.length > 0
          ? zh
            ? adminTemplate(
                locale,
              )`多語鍵值與 locales.supported 不一致（${details.join("；")}）。請讓這個欄位的語言與 locales.supported 一致。`
            : `Language keys do not match locales.supported (${details.join("; ")}). Match this field's languages to locales.supported.`
          : copyFor(
              locale,
              "多語鍵值與 locales.supported 不一致。請讓這個欄位的語言與 locales.supported 一致。",
              "Language keys do not match locales.supported. Match this field's languages to locales.supported.",
            );
      return {
        path: targetPath,
        code: issue.code,
        message,
        severity: "error" as const,
      };
    }
    if (issue.localizedEmptyTarget) {
      return {
        path: issue.localizedEmptyTarget,
        code: issue.code,
        message: copyFor(
          locale,
          "這個多語欄位不能有空白內容。",
          "This localized field must not have empty values.",
        ),
        severity: "error" as const,
      };
    }
    if (issue.code === "secret_field") {
      return {
        path: issue.path,
        code: issue.code,
        message: copyFor(
          locale,
          "設定檔不能包含金鑰、密碼或憑證欄位，請移除這個欄位。",
          "Secrets, passwords, and credentials are not allowed in this file. Remove this field.",
        ),
        severity: "error" as const,
      };
    }
    if (issue.path === "locales" || issue.path.startsWith("locales.")) {
      return {
        path: issue.path,
        code: issue.code,
        message: copyFor(
          locale,
          "網站語言只支援 zh-TW、zh-CN 和 en，且 locales.default 必須在 locales.supported 內。",
          "Supported site languages are zh-TW, zh-CN, and en, and locales.default must be listed in locales.supported.",
        ),
        severity: "error" as const,
      };
    }
    if (
      issue.code === "literal_error" &&
      LOCALIZED_FIELD_PREFIX_RE.test(issue.path)
    ) {
      return {
        path: issue.path,
        code: issue.code,
        message: copyFor(
          locale,
          "包含不支援的語言代碼。網站語言只支援 zh-TW、zh-CN 和 en。",
          "Contains an unsupported language tag. Supported site languages are zh-TW, zh-CN, and en.",
        ),
        severity: "error" as const,
      };
    }
    if (issue.code === "invalid_yaml") {
      return {
        path: issue.path,
        code: issue.code,
        message: copyFor(
          locale,
          "YAML 語法無效，請檢查縮排、冒號與引號。",
          "Invalid YAML syntax. Check indentation, colons, and quotes.",
        ),
        severity: "error" as const,
      };
    }
    if (issue.code === "file_too_large") {
      return {
        path: issue.path,
        code: issue.code,
        message: copyFor(
          locale,
          "設定檔超過大小上限。",
          "Configuration exceeds the size limit.",
        ),
        severity: "error" as const,
      };
    }
    if (issue.code === "invalid_encoding") {
      return {
        path: issue.path,
        code: issue.code,
        message: copyFor(
          locale,
          "設定檔必須使用 UTF-8 編碼。",
          "Configuration must use UTF-8 encoding.",
        ),
        severity: "error" as const,
      };
    }
    if (issue.code === "missing") {
      return {
        path: issue.path,
        code: issue.code,
        message: copyFor(
          locale,
          "缺少必要欄位。",
          "Required field is missing.",
        ),
        severity: "error" as const,
      };
    }
    if (issue.code === "extra_forbidden") {
      return {
        path: issue.path,
        code: issue.code,
        message: copyFor(
          locale,
          "包含不支援的欄位名稱。",
          "Contains an unsupported field name.",
        ),
        severity: "error" as const,
      };
    }
    return {
      path: issue.path,
      code: issue.code,
      message: copyFor(
        locale,
        "欄位格式或內容無效，請修正後再驗證。",
        "Field format or value is invalid. Fix it and check again.",
      ),
      severity: "error" as const,
    };
  });
  return { valid: false, errors, warnings: [] };
}

export class AdminRequestError extends Error {
  readonly code: string;
  readonly responseCode: string;
  readonly retryAfterSeconds: number | undefined;
  readonly requestId: string | undefined;
  readonly status: number;
  readonly fields: GuidedFieldError[];
  readonly configIssues: ConfigValidationField[];
  readonly contributionDetails?: ReturnType<typeof contributionWireDetails>;

  constructor(
    code: string,
    status: number,
    retryAfterSeconds?: number,
    requestId?: string,
    fields?: unknown,
    responseCode = code,
    contributionDetails?: ReturnType<typeof contributionWireDetails>,
  ) {
    super(code);
    this.code = code;
    this.responseCode = responseCode;
    this.name = "AdminRequestError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
    this.requestId = requestId;
    this.fields = guidedFieldErrors(fields);
    this.configIssues =
      responseCode === "CONFIG_INVALID"
        ? parseConfigValidationFields(fields)
        : [];
    this.contributionDetails = contributionDetails;
  }
}

export function invalidSiteLanguages(error: unknown): boolean {
  return (
    error instanceof AdminRequestError &&
    error.responseCode === "CONFIG_INVALID" &&
    error.configIssues.some(
      (issue) =>
        issue.path === "locales" ||
        issue.path.startsWith("locales.") ||
        issue.localeMismatch !== undefined ||
        (issue.code === "literal_error" &&
          LOCALIZED_FIELD_PREFIX_RE.test(issue.path)),
    )
  );
}
