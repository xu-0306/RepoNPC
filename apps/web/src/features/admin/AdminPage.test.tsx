import {
  AdminRequestError,
  invalidSiteLanguages,
  parseConfigValidationFields,
  validationFromConfigIssues,
} from "./adminRequestError";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  AdminAccessPanel,
  AdminPage,
  batchAnalysisResult,
  contributionSuggestionBody,
  draftCreationBlockerCode,
  mergeMaintenanceStatusIntoAdminStatus,
  shareDraftBlockedMessage,
  shouldApplyContributionResponse,
  shouldApplyBatchSnapshot,
  takeLocalLaunchGrant,
  safeDraftForSessionStorage,
  elapsedSeconds,
} from "./AdminPage";
import { initialGuidedOnboardingState } from "./guidedOnboarding";
import { analysisModelConfirmationMessage } from "./analysisModelConfirmation";
import { modelConnectionFailureMessage } from "./modelConnectionFeedback";
import { adminErrorStateReducer, initialAdminErrorState } from "./adminErrors";
import {
  isBatchPlanFresh,
  preflightState,
  type BatchPreflightBody,
} from "./batchPreflight";
import safeModelPair from "./__fixtures__/analysisModelPair.safe.json";

describe("analysis repository overview", () => {
  it("uses the settled server active clock across pause, resume and completion", () => {
    vi.useFakeTimers();
    try {
      const snapshot = {
        created_at: "2026-11-10T00:00:00Z",
        state: "paused",
        items: [
          { execution_elapsed_seconds: 7 },
          { execution_elapsed_seconds: 4 },
        ],
      } as Parameters<typeof elapsedSeconds>[0];
      expect(elapsedSeconds(snapshot)).toBe(7);
      vi.advanceTimersByTime(60_000);
      expect(elapsedSeconds(snapshot)).toBe(7);
      expect(elapsedSeconds({ ...snapshot, state: "running" })).toBe(7);
      expect(elapsedSeconds({ ...snapshot, state: "completed" })).toBe(7);
    } finally {
      vi.useRealTimers();
    }
  });
  it("keeps bounded repository metadata for contribution review", () => {
    const repository = {
      slug: "octocat/demo",
      commit_sha: "a".repeat(40),
      default_branch: "main",
      html_url: "https://github.com/octocat/demo",
      description: "Compress videos to a target size.",
      primary_language: "Python",
      topics: ["media", "ffmpeg"],
    };
    const result = {
      repository,
      facts: [],
      inferences: [],
      skipped_summary: { count: 0, reasons: [] },
    };
    expect(batchAnalysisResult(result)?.repository).toEqual(repository);
    for (const extra of [
      { description: "x".repeat(501) },
      { topics: ["x".repeat(65)] },
      { topics: Array(21).fill("media") },
    ])
      expect(
        batchAnalysisResult({
          ...result,
          repository: { ...repository, ...extra },
        }),
      ).toBeNull();
  });
});

describe("batch preflight mapping", () => {
  it("rejects an expired plan before it can be reused", () => {
    const plan = {
      plan_id: "plan-safe-identifier",
      expires_at: "2026-09-09T00:05:00Z",
    } as BatchPreflightBody;
    expect(isBatchPlanFresh(plan, Date.parse("2026-09-09T00:04:59Z"))).toBe(
      true,
    );
    expect(isBatchPlanFresh(plan, Date.parse("2026-09-09T00:05:00Z"))).toBe(
      false,
    );
    expect(isBatchPlanFresh({ ...plan, expires_at: "not-a-timestamp" })).toBe(
      false,
    );
  });

  it.each([
    ["ARCHIVED_NOT_ALLOWED", "archived"],
    ["NOT_FOUND", "not_found"],
    ["EMPTY_REPOSITORY", "empty_repository"],
    ["CONFIRMATION_REQUIRED", "selection_changed"],
    ["FUTURE_UNKNOWN_CODE", "selection_changed"],
    ["MODEL_UNAVAILABLE", "provider_unavailable"],
    ["NO_REPOSITORIES", "no_repositories"],
    ["GITHUB_ERROR", "github_unavailable"],
  ])("maps %s with its slug and no rate-limit countdown", (code, kind) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-09T00:00:00Z"));
    try {
      const plan: BatchPreflightBody = {
        plan_id: "plan-safe-identifier",
        expires_at: "2026-09-09T00:05:00Z",
        selection_hash: "a".repeat(64),
        repositories: [],
        cache_predictions: {},
        core_budget: {
          remaining: 46,
          limit: 60,
          reset_at: "2026-09-09T01:00:00Z",
        },
        secondary_retry_at: null,
        provider_ready: true,
        capacity: {
          github_requests: 1,
          archive_staging: 1,
          index_work: 1,
          generation: 1,
          whole_job_items: 1,
        },
        maximum_generation_attempts: 1,
        duration: null,
        blockers: [{ slug: "someone/arbitrary-project", code }],
        warnings: [],
      };
      expect(preflightState(plan)).toEqual({
        status: "blocked",
        blockers: [{ kind, slug: "someone/arbitrary-project" }],
        retryAfterSeconds: undefined,
      });
      // A secondary retry timestamp alone must not block a non-rate-limit retry.
      expect(
        preflightState({ ...plan, secondary_retry_at: "2026-09-09T02:00:00Z" }),
      ).toEqual(preflightState(plan));
    } finally {
      vi.useRealTimers();
    }
  });
  it("preserves the longest safe retry time and transient GitHub state", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-09T00:00:00Z"));
    try {
      expect(
        preflightState({
          plan_id: "plan-safe-identifier",
          expires_at: "2026-09-09T00:05:00Z",
          selection_hash: "a".repeat(64),
          repositories: [],
          cache_predictions: {},
          core_budget: {
            remaining: 24,
            limit: 60,
            reset_at: "2026-09-09T00:01:00Z",
          },
          secondary_retry_at: "2026-09-09T00:01:30Z",
          provider_ready: true,
          capacity: {
            github_requests: 1,
            archive_staging: 1,
            index_work: 1,
            generation: 1,
            whole_job_items: 1,
          },
          maximum_generation_attempts: 1,
          duration: null,
          blockers: [
            { slug: "github", code: "GITHUB_RATE_LIMITED" },
            { slug: "github", code: "GITHUB_TIMEOUT" },
          ],
          warnings: [],
        }),
      ).toEqual({
        status: "blocked",
        blockers: [
          { kind: "rate_limited", slug: "github" },
          { kind: "github_unavailable", slug: "github" },
        ],
        retryAfterSeconds: 90,
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("batch snapshot generation guard", () => {
  it("rejects predecessor, pre-retry, and post-reset responses", () => {
    expect(shouldApplyBatchSnapshot(null, "batch-source", 1, 1)).toBe(true);
    expect(
      shouldApplyBatchSnapshot("batch-successor", "batch-successor", 2, 2),
    ).toBe(true);
    expect(
      shouldApplyBatchSnapshot("batch-successor", "batch-source", 2, 2),
    ).toBe(false);
    expect(shouldApplyBatchSnapshot("batch-source", "batch-source", 2, 3)).toBe(
      false,
    );
    expect(shouldApplyBatchSnapshot(null, "batch-source", 3, 4)).toBe(false);
  });
});

describe("analysis model confirmation", () => {
  it("uses the nested safe model-pair response shape", () => {
    const message = analysisModelConfirmationMessage(
      "en",
      "a".repeat(40),
      safeModelPair,
      {
        chat_profile_id: "chat-current",
        embedding_profile_id: "embedding-current",
      },
    );

    expect(message).toContain("chat-safe / embedding-safe");
    expect(message).toContain("chat-current / embedding-current");
  });
});

describe("analysis response boundary", () => {
  const response = {
    repository: {
      slug: "octocat/demo",
      commit_sha: "a".repeat(40),
      default_branch: "main",
      html_url: "https://github.com/octocat/demo",
    },
    facts: [
      {
        evidence_class: "REPOSITORY_FACT",
        evidence_id: "fact-1",
        path: "src/index.ts",
        start_line: 1,
        end_line: 2,
        url: `https://github.com/octocat/demo/blob/${"a".repeat(40)}/src/index.ts#L1-L2`,
      },
    ],
    inferences: [
      {
        evidence_class: "MODEL_INFERENCE",
        title: { "zh-TW": "專案重點", en: "Project highlight" },
        statement: { "zh-TW": "推論", en: "Inference" },
        supporting_evidence_ids: ["fact-1"],
      },
    ],
    skipped_summary: { count: 0, reasons: [] },
  };

  it.each(["zh-TW", "en"] as const)(
    "accepts the canonical title and source URL contract in %s",
    (locale) => {
      const result = batchAnalysisResult(response);
      expect(result).toEqual(response);
      expect(result?.facts[0].url).toBe(response.facts[0].url);
      expect(result?.inferences[0].title[locale]).toBe(
        response.inferences[0].title[locale],
      );
    },
  );

  it.each([
    undefined,
    null,
    { en: "Missing Chinese" },
    { "zh-TW": "缺少英文" },
    { "zh-TW": "重點", en: 1 },
  ])("rejects a missing or malformed inference title: %j", (title) => {
    expect(
      batchAnalysisResult({
        ...response,
        inferences: [{ ...response.inferences[0], title }],
      }),
    ).toBeNull();
  });

  it.each([
    undefined,
    null,
    "javascript:alert(1)",
    "data:text/html,unsafe",
    "http://github.com/octocat/demo",
    "https://example.com/source",
    "https://github.com.evil.example/source",
    "https://github.com@evil.example/source",
  ])("rejects a missing or non-GitHub source URL: %s", (url) => {
    expect(
      batchAnalysisResult({
        ...response,
        facts: [{ ...response.facts[0], url }],
      }),
    ).toBeNull();
  });

  it("rejects legacy text fields and malformed nested values", () => {
    const legacy = {
      ...response,
      facts: [
        {
          ...response.facts[0],
          url: undefined,
          excerpt: "legacy",
          text: "legacy",
        },
      ],
    };
    expect(batchAnalysisResult(legacy)).toBeNull();
    expect(
      batchAnalysisResult({
        ...response,
        inferences: [
          { ...response.inferences[0], supporting_evidence_ids: [1] },
        ],
      }),
    ).toBeNull();
  });
});

describe("contribution response boundary", () => {
  const statement = "I assisted with the parser alongside another contributor.";
  const response = {
    slug: "octocat/demo",
    original_statement: statement,
    proposal: {
      role: { "zh-TW": "共同維護者", en: "Co-maintainer" },
      summary: {
        "zh-TW": "協助維護解析器",
        en: "Assisted with parser maintenance",
      },
      claims: [
        {
          id: "parser_context",
          kind: "context",
          statement: {
            "zh-TW": "與其他貢獻者共同完成",
            en: "Completed with another contributor",
          },
        },
      ],
    },
    confirmed: false,
  };

  it("accepts only the request-bound unconfirmed proposal", () => {
    expect(
      contributionSuggestionBody(response, "octocat/demo", statement),
    ).toEqual(response);
    expect(
      contributionSuggestionBody(response, "octocat/other", statement),
    ).toBeNull();
    expect(
      contributionSuggestionBody(
        response,
        "octocat/demo",
        `${statement} changed`,
      ),
    ).toBeNull();
  });

  it("accepts editable tags within the config limits and rejects malformed tags", () => {
    const tagged = {
      ...response,
      proposal: { ...response.proposal, tags: ["Python", "recipes"] },
    };
    expect(
      contributionSuggestionBody(tagged, "octocat/demo", statement),
    ).toEqual(tagged);
    for (const tags of [["x".repeat(65)], [""], [42], "Python"]) {
      expect(
        contributionSuggestionBody(
          { ...tagged, proposal: { ...tagged.proposal, tags } },
          "octocat/demo",
          statement,
        ),
      ).toBeNull();
    }
  });

  it("rejects confirmed, duplicate-ID, and extra-field responses", () => {
    expect(
      contributionSuggestionBody(
        { ...response, confirmed: true },
        "octocat/demo",
        statement,
      ),
    ).toBeNull();
    expect(
      contributionSuggestionBody(
        {
          ...response,
          proposal: {
            ...response.proposal,
            claims: [response.proposal.claims[0], response.proposal.claims[0]],
          },
        },
        "octocat/demo",
        statement,
      ),
    ).toBeNull();
    expect(
      contributionSuggestionBody(
        { ...response, provider_body: "must not cross the boundary" },
        "octocat/demo",
        statement,
      ),
    ).toBeNull();
  });

  it("uses Unicode code points and strict claim-kind types", () => {
    const unicodeBoundary = {
      ...response,
      proposal: {
        ...response.proposal,
        summary: { "zh-TW": "😀".repeat(2000), en: "Valid summary" },
      },
    };
    expect(
      contributionSuggestionBody(unicodeBoundary, "octocat/demo", statement),
    ).toEqual(unicodeBoundary);
    expect(
      contributionSuggestionBody(
        {
          ...unicodeBoundary,
          proposal: {
            ...unicodeBoundary.proposal,
            summary: { "zh-TW": "😀".repeat(2001), en: "Valid summary" },
          },
        },
        "octocat/demo",
        statement,
      ),
    ).toBeNull();
    expect(
      contributionSuggestionBody(
        {
          ...response,
          proposal: {
            ...response.proposal,
            claims: [
              { ...response.proposal.claims[0], kind: { toString: "context" } },
            ],
          },
        },
        "octocat/demo",
        statement,
      ),
    ).toBeNull();
  });
});

describe("contribution request generation guard", () => {
  it("rejects responses from an earlier edit or locale generation", () => {
    expect(shouldApplyContributionResponse(4, 4)).toBe(true);
    expect(shouldApplyContributionResponse(4, 5)).toBe(false);
    expect(shouldApplyContributionResponse(4, 6)).toBe(false);
  });
});

describe("model connection failure guidance", () => {
  it("explains the safety boundary, preserved state, recovery, and diagnostic ID", () => {
    const message = modelConnectionFailureMessage("zh-TW", {
      code: "CREDENTIAL_REPLACE_REQUIRED",
      requestId: "request-safe-123",
    });

    expect(message).toContain("不能把舊金鑰送到新的 origin");
    expect(message).toContain("原設定仍保留");
    expect(message).toContain("重新填入");
    expect(message).toContain("診斷代碼: request-safe-123");
  });

  it("does not display an unsafe diagnostic identifier", () => {
    const message = modelConnectionFailureMessage("en", {
      code: "MODEL_CONNECTION_SAVE_FAILED",
      requestId: "<script>alert(1)</script>",
    });

    expect(message).toContain("existing setting is preserved");
    expect(message).not.toContain("script");
  });

  it("does not claim failure or success when the browser received no result", () => {
    const message = modelConnectionFailureMessage("zh-TW", {
      code: "REQUEST_FAILED",
    });

    expect(message).toContain("無法判定更新是否完成");
    expect(message).toContain("先按「重新整理」核對服務清單");
    expect(message).toContain("金鑰不會保留");
  });
});

function renderAccessPanel(
  overrides: Partial<React.ComponentProps<typeof AdminAccessPanel>> = {},
) {
  return renderToStaticMarkup(
    <AdminAccessPanel
      busy={false}
      error=""
      locale="zh-TW"
      onLogin={vi.fn()}
      onPasswordChange={vi.fn()}
      onRefreshSetupStatus={vi.fn()}
      onSetupCodeChange={vi.fn()}
      onSetupOwner={vi.fn()}
      onSetupPasswordChange={vi.fn()}
      onSetupPasswordConfirmationChange={vi.fn()}
      onUsernameChange={vi.fn()}
      password=""
      passwordAvailable
      setupCode=""
      setupPassword=""
      setupPasswordConfirmation=""
      setupStatus={null}
      setupStatusPending={false}
      username=""
      {...overrides}
    />,
  );
}

describe("AdminAccessPanel", () => {
  it.each(["zh-TW", "en"] as const)(
    "shows deployment-host setup commands without launcher copy in %s",
    (locale) => {
      const markup = renderAccessPanel({
        locale,
        setupStatus: { setup_required: true, setup_code_available: false },
      });
      expect(markup).toContain('data-mode="setup"');
      expect(markup).toContain("<code>reponpc admin setup-code</code>");
      expect(markup).toContain(
        "<code>docker compose exec app reponpc admin setup-code</code>",
      );
      expect(markup).toContain(
        locale === "zh-TW" ? "部署主機" : "deployment host",
      );
      expect(markup).not.toContain("一鍵啟動");
      expect(markup.toLowerCase()).not.toContain("launcher");
      expect(markup).toContain(
        locale === "zh-TW"
          ? "這裡沒有預設帳密。"
          : "There is no default username or password.",
      );
    },
  );
  it("keeps public drafts resumable while rejecting secret-bearing content", () => {
    expect(
      safeDraftForSessionStorage("profile:\n  display_name: Demo\n"),
    ).toContain("display_name");
    expect(
      safeDraftForSessionStorage("provider:\n  api_key: do-not-store\n"),
    ).toBeNull();
  });
  it("shows the complete first-owner form immediately on a fresh runtime", () => {
    const markup = renderAccessPanel({
      setupStatus: {
        setup_required: true,
        setup_code_available: true,
      },
    });

    expect(markup).toContain('data-mode="setup"');
    expect(markup).toContain("這裡沒有預設帳密");
    expect(markup).toContain('id="admin-setup-code"');
    expect(markup).toContain('id="admin-setup-username"');
    expect(markup).toContain('id="admin-setup-password"');
    expect(markup).toContain('maxLength="128"');
    expect(markup).toContain("密碼須為 15–128 個字元。");
    expect(markup).toContain("可使用任何字元");
    expect(markup).toContain("建立我的管理員");
    expect(markup).toContain("不會寫入 GitHub");
    expect(markup).not.toContain("使用 GitHub 建立管理員");
    expect(markup).not.toContain('id="admin-username"');
  });

  it("keeps an initialized runtime in sign-in mode without reopening setup", () => {
    const markup = renderAccessPanel({
      locale: "en",
      setupStatus: {
        setup_required: false,
        setup_code_available: false,
      },
    });

    expect(markup).toContain('data-mode="login"');
    expect(markup).toContain("no default username or password");
    expect(markup).toContain("never sends them to GitHub");
    expect(markup).toContain('id="admin-username"');
    expect(markup).not.toContain('id="admin-setup-code"');
  });

  it("keeps GitHub controls out of the unauthenticated password surface", () => {
    const markup = renderAccessPanel({
      locale: "en",
      setupStatus: {
        setup_required: false,
        setup_code_available: false,
      },
    });

    expect(markup).toContain('id="admin-password"');
    expect(markup).not.toContain('class="github-button');
    expect(markup).not.toContain("/api/admin/session/github/start");
  });

  it("shows the host recovery command instead of an unusable password login", () => {
    const markup = renderAccessPanel({
      locale: "en",
      passwordAvailable: false,
      setupStatus: {
        setup_required: false,
        setup_code_available: false,
      },
    });

    expect(markup).toContain('data-mode="recovery"');
    expect(markup).toContain(
      "reponpc admin set-password --data-dir &lt;dir&gt;",
    );
    expect(markup).toContain("Check after setting password");
    expect(markup).not.toContain('id="admin-username"');
    expect(markup).not.toContain('id="admin-password"');
    expect(markup).not.toContain("GitHub sign-in");
  });

  it("does not flash the login form while setup status is pending", () => {
    const markup = renderAccessPanel({ setupStatusPending: true });

    expect(markup).toContain('data-mode="loading"');
    expect(markup).toContain('role="status"');
    expect(markup).not.toContain('id="admin-username"');
    expect(markup).not.toContain('id="admin-setup-code"');
  });

  it("offers a retry instead of guessing when setup status is unavailable", () => {
    const markup = renderAccessPanel();

    expect(markup).toContain('data-mode="unavailable"');
    expect(markup).toContain("重新檢查設定狀態");
    expect(markup).not.toContain('id="admin-username"');
  });
});

describe("local-launch bootstrap", () => {
  it("clears a fragment synchronously and accepts exactly one non-empty grant", () => {
    const clear = vi.fn();

    expect(takeLocalLaunchGrant("#local-launch=one-use-grant", clear)).toBe(
      "one-use-grant",
    );
    expect(clear).toHaveBeenCalledOnce();

    const clearInvalid = vi.fn();
    expect(
      takeLocalLaunchGrant(
        "#local-launch=first&local-launch=second",
        clearInvalid,
      ),
    ).toBeNull();
    expect(clearInvalid).toHaveBeenCalledOnce();
  });

  it("renders only the secret-free checking state before bootstrap effects run", () => {
    const markup = renderToStaticMarkup(<AdminPage locale="en" />);

    expect(markup).toContain("Checking the local admin session");
    expect(markup).not.toMatch(/<(form|input|button|a)\b/i);
    expect(markup).not.toMatch(/github|password|setup code|local-launch=/i);
  });
});

describe("admin error scopes", () => {
  it("routes guided failures without creating a duplicate global alert", () => {
    const state = adminErrorStateReducer(initialAdminErrorState, {
      type: "SET_GUIDED_ERROR",
      code: "RATE_LIMITED",
    });

    expect(state).toEqual({
      globalMessage: "",
      guidedCode: "RATE_LIMITED",
    });
  });

  it("keeps global and guided errors independently clearable", () => {
    const withGlobalError = adminErrorStateReducer(initialAdminErrorState, {
      type: "SET_GLOBAL_ERROR",
      message: "Admin data could not be loaded.",
    });
    const withBothScopes = adminErrorStateReducer(withGlobalError, {
      type: "SET_GUIDED_ERROR",
      code: "PROVIDER_TIMEOUT",
    });

    expect(
      adminErrorStateReducer(withBothScopes, { type: "CLEAR_GUIDED_ERROR" }),
    ).toEqual({
      globalMessage: "Admin data could not be loaded.",
      guidedCode: "",
    });
    expect(
      adminErrorStateReducer(withBothScopes, { type: "CLEAR_GLOBAL_ERROR" }),
    ).toEqual({
      globalMessage: "",
      guidedCode: "PROVIDER_TIMEOUT",
    });
  });
});

it.each(["zh-TW", "en"] as const)(
  "keeps password setup wording free of mode choices in %s",
  (locale) => {
    const markup = renderAccessPanel({
      locale,
      setupStatus: { setup_required: true, setup_code_available: true },
    });
    expect(markup).not.toMatch(/試用|trial|正式模式|production mode/i);
    expect(markup).toContain("15–128");
    expect(renderToStaticMarkup(<AdminPage locale={locale} />)).not.toMatch(
      /試用|trial|正式模式|production mode/i,
    );
  },
);

describe("share draft blocker and maintenance status sync helpers", () => {
  it("identifies specific missing prerequisites before creating a draft from Preview & share", () => {
    const empty = initialGuidedOnboardingState();
    expect(draftCreationBlockerCode(empty)).toBe(
      "ONBOARDING_REPOSITORIES_REQUIRED",
    );
    expect(
      draftCreationBlockerCode({ ...empty, rawYamlHasUnmappedChanges: true }),
    ).toBe("ONBOARDING_RAW_YAML_UNMAPPED");
    expect(
      shareDraftBlockedMessage(
        "zh-TW",
        "ONBOARDING_REPOSITORIES_REQUIRED",
        empty,
      ),
    ).toContain("選擇並確認公開專案");
    expect(
      shareDraftBlockedMessage("en", "ONBOARDING_PROFILE_REQUIRED", empty),
    ).toContain("basic profile is incomplete");
  });

  it("merges maintenance pin and unpin results into admin index status while preserving last_checked_at", () => {
    const previous = {
      active_bundle_id: "20261210T171937Z-new",
      previous_bundle_id: "20261209T080000Z-old",
      pinned_bundle_id: null,
      last_checked_at: "2026-12-10T18:00:00Z",
    };
    const pinned = mergeMaintenanceStatusIntoAdminStatus(previous, {
      active_bundle_id: "20261209T080000Z-old",
      previous_bundle_id: "20261210T171937Z-new",
      pinned_bundle_id: "20261209T080000Z-old",
      last_backup_at: null,
      local_ready: true,
      gateway_configured: false,
      externally_verified: false,
    });
    expect(pinned).toEqual({
      active_bundle_id: "20261209T080000Z-old",
      previous_bundle_id: "20261210T171937Z-new",
      pinned_bundle_id: "20261209T080000Z-old",
      last_checked_at: "2026-12-10T18:00:00Z",
    });
  });
});

describe("CONFIG_INVALID 422 field parsing and language repair guidance", () => {
  it("parses root '$' locale keys mismatch errors, flags invalidSiteLanguages, and renders trilingual guidance without leaking secrets", () => {
    const rawFields = [
      {
        path: "$",
        code: "value_error",
        message:
          "Value error, profile.headline locale keys mismatch; missing=['en'], extra=['es', 'sk-secret-token-12345']",
      },
      {
        path: "$",
        code: "value_error",
        message:
          "Value error, profile.suggested_questions locale keys mismatch",
      },
      {
        path: "$",
        code: "value_error",
        message:
          "Value error, repositories.octocat/demo.role locale keys mismatch; missing=[], extra=['es']",
      },
      {
        path: "profile.api_key",
        code: "secret_field",
        message: "leaked secret ghp_1234567890abcdef",
      },
    ];
    const error = new AdminRequestError(
      "CONFIG_INVALID",
      422,
      undefined,
      undefined,
      rawFields,
      "CONFIG_INVALID",
    );

    expect(invalidSiteLanguages(error)).toBe(true);
    expect(error.configIssues).toHaveLength(4);
    expect(error.configIssues[0].localeMismatch).toEqual({
      targetPath: "profile.headline",
      missing: ["en"],
      extra: ["es"],
    });

    for (const locale of ["zh-TW", "zh-CN", "en"] as const) {
      const result = validationFromConfigIssues(error.configIssues, locale);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(4);
      expect(result.errors?.[0].path).toBe("profile.headline");
      expect(result.errors?.[1].path).toBe("profile.suggested_questions");
      expect(result.errors?.[2].path).toBe("repositories.octocat/demo.role");
      expect(result.errors?.[3].path).toBe("profile.api_key");
      const joined = (result.errors ?? [])
        .map((issue) => issue.message)
        .join("\n");
      expect(joined).not.toContain("sk-secret-token-12345");
      expect(joined).not.toContain("ghp_1234567890abcdef");
      if (locale === "zh-TW") {
        expect(joined).toContain("缺少：en");
        expect(joined).toContain("多出：es");
        expect(joined).toContain("金鑰");
      } else if (locale === "zh-CN") {
        expect(joined).toContain("缺少：en");
        expect(joined).toContain("多出：es");
        expect(joined).toContain("密钥");
      } else {
        expect(joined).toContain("missing: en");
        expect(joined).toContain("extra: es");
        expect(joined).toContain("Secrets");
      }
    }
  });

  it("drops unsafe paths and never echoes arbitrary raw server error messages", () => {
    const parsed = parseConfigValidationFields([
      {
        path: "profile.display_name",
        code: "value_error",
        message: "super-secret-password-value",
      },
      {
        path: "bad path with spaces",
        code: "value_error",
        message: "ignored",
      },
    ]);
    expect(parsed).toEqual([
      { path: "profile.display_name", code: "value_error" },
    ]);
    const validation = validationFromConfigIssues(parsed, "en");
    expect(validation.errors?.[0].message).not.toContain(
      "super-secret-password-value",
    );
    expect(
      invalidSiteLanguages(
        new AdminRequestError("CONFIG_INVALID", 422, undefined, undefined, [
          { path: "profile.display_name", code: "string_too_short" },
        ]),
      ),
    ).toBe(false);
  });
});
