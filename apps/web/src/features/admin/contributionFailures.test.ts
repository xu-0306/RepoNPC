import { describe, expect, it } from "vitest";
import { toSimplified } from "../../i18n/adminChrome";
import {
  contributionBatchStopMessage,
  contributionFailureMessage,
  contributionModelLabel,
  contributionWireDetails,
  type ContributionFailure,
} from "./contributionFailures";
import type { ChatProfileView } from "./ChatProfilePanel";
import type { ModelConnectionView } from "./ModelConnectionPanel";

const slug = "example/public-tool";
const schema = "PROVIDER_OUTPUT_SCHEMA_INVALID";
const cases: Array<[Partial<ContributionFailure>, string, string]> = [
  [
    { stage: "role", reason: schema, failure_kind: "schema_missing_field" },
    "手動填寫貢獻",
    "Enter your contribution manually",
  ],
  [
    { stage: "project", reason: schema, failure_kind: "tag_rules" },
    "專案說明或標籤",
    "project description or tags",
  ],
  [
    { stage: "role", reason: schema, failure_kind: "locale_extra" },
    "不符合要求的語言",
    "did not match the requested languages",
  ],
  [
    { stage: "project", reason: schema, failure_kind: "script_mismatch" },
    "不符合要求的語言",
    "did not match the requested languages",
  ],
  [
    { stage: "role", failure_kind: "provider_authentication" },
    "確認金鑰仍然有效",
    "Check that its key is still valid",
  ],
  [
    { stage: "role", failure_kind: "provider_rate_limit" },
    "稍後再試",
    "Try again later",
  ],
  [
    {
      code: "PROVIDER_TIMEOUT",
      stage: "role",
      failure_kind: "provider_timeout",
    },
    "沒有及時回覆",
    "did not respond in time",
  ],
  [
    {
      code: "MODEL_UNAVAILABLE",
      stage: "project",
      failure_kind: "provider_unavailable",
    },
    "測試連線",
    "Test the connection",
  ],
  [
    { stage: "role", failure_kind: "provider_invalid_response" },
    "回覆無法讀取",
    "could not read the reply",
  ],
  [
    { stage: "role", failure_kind: "provider_refusal" },
    "拒絕提供建議",
    "refused to generate a suggestion",
  ],
  [
    {
      code: "MODEL_UNAVAILABLE",
      stage: "prepare",
      failure_kind: "model_not_ready",
      model_role: "chat",
    },
    "分析與回答模型尚未就緒",
    "analysis and answer model is not ready",
  ],
  [
    {
      code: "MODEL_UNAVAILABLE",
      stage: "prepare",
      failure_kind: "model_not_ready",
      model_role: "content_finder",
    },
    "找專案內容的模型尚未就緒",
    "content finder is not ready",
  ],
  [
    {
      stage: "role",
      reason: "PROVIDER_OUTPUT_LIMIT_REACHED",
      failure_kind: "response_output_limit",
    },
    "達到長度上限",
    "reached its length limit",
  ],
  [
    {
      code: "CONFIG_INVALID",
      stage: "prepare",
      failure_kind: "provider_context_overflow",
    },
    "縮短貢獻說明",
    "Shorten the contribution description",
  ],
  [
    {
      stage: "project",
      reason: "PROVIDER_CONTEXT_OVERFLOW",
      failure_kind: "provider_context_overflow",
    },
    "讀不完專案資料",
    "cannot read all the project material",
  ],
  [
    {
      code: "VALIDATION_ERROR",
      stage: "prepare",
      failure_kind: "invalid_statement",
    },
    "檢查這個專案的貢獻說明",
    "Check this project's contribution description",
  ],
  [
    {
      code: "VALIDATION_ERROR",
      stage: "prepare",
      failure_kind: "invalid_request",
    },
    "重新開啟貢獻步驟",
    "Reopen the contributions step",
  ],
  [
    {
      code: "AUTHENTICATION_REQUIRED",
      stage: "prepare",
      failure_kind: "authentication_required",
    },
    "請重新登入",
    "Sign in again",
  ],
  [
    {
      code: "CSRF_FAILED",
      stage: "prepare",
      failure_kind: "verification_failed",
    },
    "重新開啟管理員頁面",
    "Reopen the admin page",
  ],
  [
    {
      code: "CONCURRENCY_LIMIT",
      stage: "prepare",
      failure_kind: "concurrency_limit",
    },
    "請等它完成",
    "Wait for it to finish",
  ],
  [
    {
      code: "SERVICE_NOT_READY",
      stage: "prepare",
      failure_kind: "service_not_ready",
    },
    "到「維護」確認服務狀態",
    "Check its status in Maintenance",
  ],
  [
    { code: "REQUEST_FAILED", failure_kind: "browser_network" },
    "瀏覽器無法連上 RepoNPC",
    "The browser could not reach RepoNPC",
  ],
  [
    { code: schema, failure_kind: "invalid_success" },
    "收到無法顯示的提案",
    "received a proposal it could not display",
  ],
];

describe("contribution project failure copy", () => {
  it.each(cases)(
    "names the project and explains %j in both languages",
    (details, zh, en) => {
      const failure = { slug, code: "PROVIDER_ERROR", ...details };
      const traditional = contributionFailureMessage("zh-TW", failure);
      const english = contributionFailureMessage("en", failure);
      expect(traditional).toContain("專案「public-tool」。");
      expect(traditional).toContain(zh);
      expect(traditional.match(/請/g)).toHaveLength(1);
      expect(english).toContain("Project public-tool.");
      expect(english).toContain(en);
      expect(english.match(/\./g)).toHaveLength(3);
    },
  );

  it("uses the old guidance for missing and unknown diagnostics", () => {
    const old = { slug, code: "PROVIDER_ERROR", reason: schema };
    const expected =
      "Project public-tool. The model did not return a complete proposal that can be used safely. Your original description is preserved; retry or continue manually.";
    expect(contributionFailureMessage("en", old)).toBe(expected);
    expect(
      contributionFailureMessage("en", {
        ...old,
        stage: "role",
        failure_kind: "future_kind",
      }),
    ).toBe(expected);
    expect(
      contributionFailureMessage("en", {
        ...old,
        stage: "future_stage",
        failure_kind: "schema_type",
      }),
    ).toBe(expected);
    expect(
      contributionFailureMessage("en", {
        ...old,
        stage: "role",
        failure_kind: "schema_type",
        model_role: "future_role",
      }),
    ).toBe(expected);
  });

  it("converts Chinese chrome while keeping the project and model names", () => {
    const message = contributionFailureMessage("zh-CN", {
      slug,
      code: "PROVIDER_ERROR",
      stage: "role",
      failure_kind: "provider_authentication",
    });
    expect(message).toContain("项目「public-tool」");
    expect(message).toContain("分析与回答服务");
    expect(message).toContain("密钥");
    const profiles = [
      {
        profile_id: "chat-one",
        connection_id: "connection-one",
        model_id: "fixture-model",
      },
    ] as ChatProfileView[];
    const connections = [
      { connection_id: "connection-one", display_name: "測試模型" },
    ] as ModelConnectionView[];
    expect(
      contributionModelLabel("zh-CN", "chat-one", profiles, connections),
    ).toBe("分析与回答服务：測試模型 · fixture-model");
    expect(
      contributionModelLabel("en", "chat-one", profiles, connections),
    ).toBe("Analysis and answer service: 測試模型 · fixture-model");
    expect(
      contributionModelLabel("en", "chat-one", profiles, []),
    ).toBeUndefined();
    expect(
      contributionModelLabel("en", "unresolved", profiles, connections),
    ).toBeUndefined();
    expect(
      contributionModelLabel("en", undefined, profiles, connections),
    ).toBeUndefined();
  });

  it("points model fixes to the visible 'Prepare AI' step", () => {
    const failure = {
      slug,
      code: "MODEL_UNAVAILABLE",
      stage: "project",
      failure_kind: "provider_unavailable",
    };
    expect(contributionFailureMessage("zh-TW", failure)).toContain(
      "請到「準備 AI」測試連線",
    );
    expect(contributionFailureMessage("zh-CN", failure)).not.toContain(
      "「模型」",
    );
    expect(contributionFailureMessage("en", failure)).toContain(
      "the “Prepare AI” step",
    );
  });

  it("shows the environment connection under its localized name", () => {
    const profiles = [
      {
        profile_id: "chat-one",
        connection_id: "environment-chat",
        model_id: "m",
      },
    ] as ChatProfileView[];
    const connections = [
      {
        connection_id: "environment-chat",
        display_name: "Environment chat",
        source: "host-managed",
      },
    ] as ModelConnectionView[];
    expect(
      contributionModelLabel("zh-TW", "chat-one", profiles, connections),
    ).toBe("分析與回答服務：環境預設連線（回答） · m");
    expect(
      contributionModelLabel("en", "chat-one", profiles, connections),
    ).not.toContain("Environment chat");
  });

  it("converts Simplified Chinese admin chrome and falls back unknown tags to English", () => {
    const failure = {
      slug,
      code: "PROVIDER_TIMEOUT",
      stage: "role",
      failure_kind: "provider_timeout",
    };
    expect(contributionFailureMessage("zh-CN", failure)).toBe(
      toSimplified(contributionFailureMessage("zh-TW", failure)),
    );
    expect(contributionFailureMessage("es" as never, failure)).toBe(
      contributionFailureMessage("en", failure),
    );
  });

  it("names the batch stop and counts only unattempted projects", () => {
    expect(
      contributionBatchStopMessage("zh-TW", { slug, unattempted: 4 }),
    ).toBe("「public-tool」無法產生建議，其餘 4 個專案還沒處理。");
    expect(
      contributionBatchStopMessage("en", { slug, unattempted: 1 }),
    ).toContain("1 project remains unprocessed.");
    expect(contributionBatchStopMessage("en", { slug, unattempted: 0 })).toBe(
      "Could not generate a suggestion for public-tool. No other projects remain.",
    );
  });

  it("keeps only bounded diagnostics from the error details", () => {
    expect(contributionWireDetails(null)).toEqual({});
    expect(
      contributionWireDetails({
        stage: "prepare",
        failure_kind: "model_not_ready",
        model_role: "content_finder",
        chat_profile_id: "chat-one",
        reason: "BAD PROSE",
        base_url: "https://fixture.invalid",
        output: "untrusted text",
      }),
    ).toEqual({
      stage: "prepare",
      failure_kind: "model_not_ready",
      model_role: "content_finder",
      chat_profile_id: "chat-one",
      reason: undefined,
    });
  });
});
