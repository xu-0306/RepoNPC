import type { LocalizedText } from "./guidedOnboarding";
import { describe, expect, it } from "vitest";
import { LANGUAGES, chromeLocale } from "../../i18n/languages";
import { chromeText } from "../../i18n/adminChrome";
import { PROFILE_FIELDS } from "./profileTranslation";

import {
  contributionSuggestionTargets,
  draftContentDigest,
  formatRepositorySize,
  guidedErrorMessage,
  guidedOnboardingFromConfig,
  guidedOnboardingReducer,
  hasDisabledRepositories,
  hasRetiredDraftLanguage,
  hasUnmappedYamlFeatures,
  hasYamlComment,
  normalizeGithubAccount,
  initialGuidedOnboardingState,
  parseGuidedOnboarding,
  profileIsComplete,
  serializeGuidedOnboarding,
  storedConfigMatchesGuidedState,
  withSharedRole,
  type ContributionProposal,
  type GuidedOnboardingState,
  type RepositoryAnalysis,
  type RepositoryMetadata,
} from "./guidedOnboarding";

it("keeps partial Spanish text even after a draft's language list changed", () => {
  const progress = {
    version: 1,
    locales: { default: "en", supported: ["en"] },
    profile: { bio: { en: "es" } },
  };
  expect(hasRetiredDraftLanguage(JSON.stringify(progress))).toBe(false);
  expect(
    hasRetiredDraftLanguage(
      JSON.stringify({
        ...progress,
        profile: { bio: { en: "English", es: "Original" } },
      }),
    ),
  ).toBe(true);
  expect(
    hasRetiredDraftLanguage(
      JSON.stringify({
        ...progress,
        repositories: [
          { confirmedContribution: { summary: { es: "Original" } } },
        ],
      }),
    ),
  ).toBe(true);
});

describe("repository size", () => {
  it.each([
    "https://github.com/another-owner",
    "github.com/another-owner/",
    "another-owner",
  ])("reaches draft completion with account input %s", (account) => {
    let next = guidedOnboardingReducer(
      { ...selectedState(), route: "manual" },
      { type: "SET_ACCOUNT", account },
    );
    next = guidedOnboardingReducer(next, { type: "CONFIRM_SELECTION" });
    next = guidedOnboardingReducer(next, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "I built the public demo.",
    });
    next = guidedOnboardingReducer(next, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: proposal,
    });
    next = guidedOnboardingReducer(next, { type: "CONTINUE_TO_PROFILE" });
    next = guidedOnboardingReducer(next, {
      type: "SET_PROFILE",
      profile: { ...profile, githubLogin: next.githubAccount },
    });
    next = guidedOnboardingReducer(next, { type: "CONFIRM_PROFILE" });
    next = guidedOnboardingReducer(next, { type: "DRAFT_READY" });
    expect(next.step).toBe("draft");
    expect(next.profile.githubLogin).toBe("another-owner");
  });
  it.each([
    "octocat",
    "https://github.com/octocat",
    "github.com/octocat/",
    "https://www.github.com/other-owner/",
  ])("normalizes account input %s at the shared boundary", (input) => {
    const account = input.includes("other-owner") ? "other-owner" : "octocat";
    expect(normalizeGithubAccount(input)).toBe(account);
    const next = guidedOnboardingReducer(selectedState(), {
      type: "SET_ACCOUNT",
      account: input,
    });
    expect(next.githubAccount).toBe(account);
    expect(next.profile.githubLogin).toBe(account);
  });
  it.each([
    "https://example.com/octocat",
    "github.com/octocat/project",
    "https://github.com.evil.test/octocat",
    "https://user@github.com/octocat",
    "bad account",
    "-invalid",
    "https://github.com/octocat?token=private",
    "a".repeat(40),
  ])("rejects invalid account input %s", (input) =>
    expect(normalizeGithubAccount(input)).toBeNull(),
  );
  it("keeps confirmed wording and flags a later analysis for explicit update", () => {
    const original = selectedState();
    const confirmed = {
      ...proposal,
      evidence_class: "OWNER_ASSERTION" as const,
    };
    const before = {
      ...original,
      selectionConfirmed: true,
      step: "analysis" as const,
      repositories: original.repositories.map((repository) => ({
        ...repository,
        confirmedContribution: confirmed,
      })),
    };
    const analysis = {
      repository: { slug: before.repositories[0].metadata.slug },
      facts: [],
      inferences: [],
    } as unknown as RepositoryAnalysis;
    const after = guidedOnboardingReducer(before, {
      type: "ANALYSIS_COMPLETED",
      slug: before.repositories[0].metadata.slug,
      analysis,
    });
    expect(after.repositories[0].confirmedContribution).toEqual(confirmed);
    expect(after.repositories[0].newAnalysisAvailable).toBe(true);
    const updated = guidedOnboardingReducer(
      { ...after, step: "contributions" },
      {
        type: "SET_CONTRIBUTION_PROPOSAL",
        slug: before.repositories[0].metadata.slug,
        originalStatement: after.repositories[0].ownerStatement,
        proposal: {
          ...proposal,
          summary: { ...proposal.summary, en: "New project description" },
        },
      },
    );
    expect(updated.repositories[0].confirmedContribution).toBeNull();
    expect(updated.repositories[0].newAnalysisAvailable).toBe(false);
    expect(updated.repositories[0].previousContribution).toEqual(proposal);
  });
  it.each(["zh-TW", "en"] as const)(
    "explains suggestion concurrency in %s",
    (locale) => {
      const message = guidedErrorMessage(
        locale,
        "CONCURRENCY_LIMIT",
        "contributions",
      );
      expect(message).toContain(locale === "zh-TW" ? "建議" : "suggestion");
      expect(message).not.toContain("429");
    },
  );
  it.each(["zh-TW", "en"] as const)(
    "names projects in a remaining draft collision in %s",
    (locale) => {
      const repository = selectedState().repositories[0];
      const repositories = ["octocat/alpha", "octocat/bravo"].map((slug) => ({
        ...repository,
        metadata: { ...repository.metadata, slug },
        confirmedContribution: {
          ...proposal,
          evidence_class: "OWNER_ASSERTION" as const,
        },
      }));
      const message = guidedErrorMessage(
        locale,
        "CONFIG_INVALID",
        "profile",
        repositories,
        true,
      );
      expect(message).toContain("octocat/alpha");
      expect(message).toContain("octocat/bravo");
      expect(message).toContain(
        locale === "zh-TW" ? "重複的貢獻項目" : "duplicate contribution items",
      );
    },
  );
  it.each(["zh-TW", "en"] as const)(
    "explains context overflow in %s",
    (locale) => {
      const message = guidedErrorMessage(locale, "PROVIDER_CONTEXT_OVERFLOW");
      expect(message).toContain(
        locale === "zh-TW" ? "專案內容超過" : "project content exceeds",
      );
      expect(message).toContain(
        locale === "zh-TW" ? "你的輸入已保留" : "Your input is kept",
      );
      expect(message).not.toContain("PROVIDER_CONTEXT_OVERFLOW");
    },
  );
  it.each([
    [0, "0 KB"],
    [1023, "1023 KB"],
    [1024, "1 MB"],
    [1229, "1.2 MB"],
    [1536, "1.5 MB"],
    [2048, "2 MB"],
    [1048575, "1024 MB"],
    [1048576, "1 GB"],
    [1572864, "1.5 GB"],
    [null, null],
    [undefined, null],
  ])("formats %s KB as %s", (size, expected) => {
    expect(formatRepositorySize(size)).toBe(expected);
  });

  it.each([undefined, null, 0, 1536, 1.5])(
    "resumes optional size %s without dropping it",
    (size) => {
      const saved = JSON.parse(serializeGuidedOnboarding(selectedState()));
      if (size !== undefined) saved.repositories[0].metadata.size_kb = size;
      const resumed = parseGuidedOnboarding(JSON.stringify(saved));
      expect(resumed).not.toBeNull();
      expect(resumed?.repositories[0].metadata.size_kb).toBe(size);
    },
  );

  it.each(["1536", true, -1])("rejects invalid saved size %s", (size) => {
    const saved = JSON.parse(serializeGuidedOnboarding(selectedState()));
    saved.repositories[0].metadata.size_kb = size;
    expect(parseGuidedOnboarding(JSON.stringify(saved))).toBeNull();
  });

  it("rejects a non-finite size parsed from a numeric JSON literal", () => {
    const saved = JSON.parse(serializeGuidedOnboarding(selectedState()));
    saved.repositories[0].metadata.size_kb = 1536;
    const content = JSON.stringify(saved).replace(
      '"size_kb":1536',
      '"size_kb":1e400',
    );
    expect(parseGuidedOnboarding(content)).toBeNull();
  });
});

describe("guided onboarding errors", () => {
  it.each([
    [
      "zh-TW",
      "草稿含有這個表單無法回填的設定（例如套用的外觀或手動修改的設定檔），內容都已保留。請到「進階：編輯設定檔」繼續編輯與驗證；若要重新開始引導設定，請先複製或下載草稿。",
    ],
    [
      "en",
      "Your draft includes settings guided setup cannot fill in (such as applied appearance changes or manual edits to the settings file); all content is kept. Continue editing and validating in “Advanced: edit the settings file”, or copy or download the draft before restarting guided setup.",
    ],
  ] as const)(
    "explains unmapped draft settings without blaming YAML edits in %s",
    (locale, expected) => {
      expect(guidedErrorMessage(locale, "ONBOARDING_RAW_YAML_UNMAPPED")).toBe(
        expected,
      );
    },
  );

  it("explains GitHub connectivity and input failures without a generic fallback", () => {
    expect(guidedErrorMessage("zh-TW", "GITHUB_ERROR")).toContain(
      "目前連不上 GitHub",
    );
    expect(guidedErrorMessage("en", "GITHUB_ERROR")).toContain(
      "GitHub could not be reached",
    );
    expect(guidedErrorMessage("zh-TW", "VALIDATION_ERROR")).toContain(
      "格式無效",
    );
    expect(guidedErrorMessage("en", "CONFIG_INVALID")).toContain(
      "configuration is invalid",
    );
    expect(guidedErrorMessage("en", "CONTRIBUTION_CONTEXT_INVALID")).toContain(
      "too long for the current model",
    );
  });
});

describe("guided onboarding config hydration", () => {
  it("opens a gap statement without discarding saved claims or unrelated edits", () => {
    const selected = guidedOnboardingReducer(selectedState(), {
      type: "CONFIRM_SELECTION",
    });
    const original: GuidedOnboardingState = {
      ...selected,
      profile: { ...profile, displayName: "Unsaved owner edit" },
      repositories: selected.repositories.map((repository) => ({
        ...repository,
        proposal: {
          ...proposal,
          claims: [
            {
              id: "faq_saved",
              kind: "context" as const,
              statement: {
                "zh-TW": "已保存的新自述",
                en: "Saved rewritten statement",
              } as LocalizedText,
            },
          ],
        },
      })),
    };
    original.repositories.push({
      ...original.repositories[0],
      metadata: { ...metadata, slug: "octocat/other" },
      proposal: {
        ...proposal,
        summary: {
          "zh-TW": "未儲存編輯",
          en: "Unrelated unsaved edit",
        } as LocalizedText,
      },
    });
    const next = guidedOnboardingReducer(original, {
      type: "OPEN_CLAIM_EDITOR",
      slug: metadata.slug,
      kind: "achievement",
    });
    expect(next.step).toBe("contributions");
    expect(next.profile).toBe(original.profile);
    expect(next.repositories[1]).toBe(original.repositories[1]);
    expect(next.repositories[0].proposal?.claims[0]).toEqual(
      original.repositories[0].proposal?.claims[0],
    );
    expect(next.repositories[0].proposal?.claims[1].kind).toBe("achievement");
    expect(next.repositories[0].confirmedContribution).toBeNull();
  });
  it("maps an existing validated config into editable profile and contributions", () => {
    const state = guidedOnboardingFromConfig({
      profile: {
        display_name: "Existing owner",
        github_login: "octocat",
        aliases: ["Ada"],
        headline: {
          "zh-TW": "既有標題",
          en: "Existing headline",
        } as LocalizedText,
        bio: { "zh-TW": "既有簡介", en: "Existing bio" } as LocalizedText,
        greeting: { "zh-TW": "你好", en: "Hello" } as LocalizedText,
      },
      repositories: [
        {
          slug: "octocat/demo",
          enabled: true,
          ref: "a".repeat(40),
          include: ["src/**"],
          exclude: ["node_modules/**"],
          role: { "zh-TW": "維護者", en: "Maintainer" } as LocalizedText,
          summary: {
            "zh-TW": "維護專案",
            en: "Maintained project",
          } as LocalizedText,
          claims: [],
        },
      ],
    });
    expect(state?.step).toBe("profile");
    expect(state?.profile.greeting.en).toBe("Hello");
    expect(state?.profile.githubLogin).toBe("octocat");
    expect(state?.profile.aliasesText).toBe("Ada");
    expect(state?.repositories[0].confirmedContribution?.role.en).toBe(
      "Maintainer",
    );
    expect(state?.repositories[0].proposal?.role.en).toBe("Maintainer");
    expect(state?.repositories[0].include).toEqual(["src/**"]);
  });
});

it("prefills the confirmed login from the discovered account without replacing an edit", () => {
  const initial = guidedOnboardingReducer(initialGuidedOnboardingState(), {
    type: "START_MANUAL",
  });
  const discovered = guidedOnboardingReducer(initial, {
    type: "SET_ACCOUNT",
    account: "octocat",
  });
  expect(discovered.profile.githubLogin).toBe("octocat");
  const edited = guidedOnboardingReducer(
    {
      ...discovered,
      profile: { ...discovered.profile, githubLogin: "real-owner" },
    },
    { type: "SET_ACCOUNT", account: "someone-else" },
  );
  expect(edited.profile.githubLogin).toBe("real-owner");
});

const metadata: RepositoryMetadata = {
  slug: "octocat/demo",
  name: "demo",
  description: "Public demo",
  primary_language: "TypeScript",
  default_branch: "main",
  is_fork: false,
  is_archived: false,
  updated_at: "2026-08-14T00:00:00Z",
  html_url: "https://github.com/octocat/demo",
};

describe("discovery account changes", () => {
  it("restarts pagination while preserving explicitly collected projects", () => {
    const original = guidedOnboardingReducer(
      {
        ...initialGuidedOnboardingState(),
        step: "repositories",
        githubAccount: "first-account",
      },
      {
        type: "MERGE_REPOSITORIES",
        repositories: [metadata],
        page: 5,
        hasMore: false,
      },
    );
    const next = guidedOnboardingReducer(original, {
      type: "SET_ACCOUNT",
      account: "second-account",
    });
    expect(next.discoveryPage).toBe(0);
    expect(next.discoveryHasMore).toBe(true);
    expect(next.repositories).toBe(original.repositories);
    expect(
      guidedOnboardingReducer(original, {
        type: "SET_ACCOUNT",
        account: "first-account",
      }),
    ).toBe(original);
  });
});

const proposal: ContributionProposal = {
  role: { "zh-TW": "共同維護者", en: "Co-maintainer" } as LocalizedText,
  summary: {
    "zh-TW": "維護公開模組",
    en: "Maintained public modules",
  } as LocalizedText,
  claims: [
    {
      id: "parser_work",
      kind: "responsibility",
      statement: {
        "zh-TW": "維護解析器",
        en: "Maintained the parser",
      } as LocalizedText,
    },
  ],
};

const analysis: RepositoryAnalysis = {
  repository: {
    slug: metadata.slug,
    commit_sha: "a".repeat(40),
    default_branch: "main",
    html_url: metadata.html_url,
  },
  facts: [],
  inferences: [],
  skipped_summary: { count: 0, reasons: [] },
};

const profile = {
  displayName: "Example Developer",
  githubLogin: "octocat",
  aliasesText: "",
  headline: {
    "zh-TW": "打造可靠系統",
    en: "Building reliable systems",
  } as LocalizedText,
  bio: {
    "zh-TW": "專注於開發者工具。",
    en: "Focused on developer tooling.",
  } as LocalizedText,
  greeting: {
    "zh-TW": "嗨，我是你的 RepoNPC。",
    en: "Hi, I am your RepoNPC.",
  } as LocalizedText,
};

describe("profile editing and confirmation", () => {
  it.each(LANGUAGES)(
    "uses profile-specific validation guidance in $tag",
    ({ tag }) => {
      const error = guidedErrorMessage(tag, "VALIDATION_ERROR", "profile");
      expect(error).toContain("1–2,000");
      expect(error).not.toContain("GitHub");
      expect(error).toBe(
        chromeLocale(tag) === "en"
          ? "Check the fields to translate. Source text must contain 1–2,000 characters. Your existing text is kept."
          : chromeText(
              tag,
              "請檢查要翻譯的欄位；來源文字需為 1–2,000 個字元。原有內容仍保留。",
            ),
      );
      expect(
        guidedErrorMessage(tag, "VALIDATION_ERROR", "repositories"),
      ).toContain("GitHub");
    },
  );
  it.each(LANGUAGES)(
    "allows a blank $tag while editing and requires every value except the bio before confirmation",
    ({ tag }) => {
      const profile = {
        ...initialGuidedOnboardingState(false, tag).profile,
        displayName: "Owner",
        githubLogin: "another-owner",
      };
      for (const field of PROFILE_FIELDS)
        for (const key of Object.keys(profile[field]))
          profile[field][key as typeof tag] = `Owner ${field}`;
      expect(profileIsComplete(profile)).toBe(true);
      for (const field of PROFILE_FIELDS.filter((name) => name !== "bio")) {
        for (const blank of ["", " \n "]) {
          const partial = {
            ...profile,
            [field]: { ...profile[field], [tag]: blank },
          };
          const editing = guidedOnboardingReducer(
            {
              ...initialGuidedOnboardingState(false, tag),
              step: "profile",
              profile,
              profileConfirmed: true,
            },
            { type: "SET_PROFILE", profile: partial },
          );
          expect(editing.profile[field][tag]).toBe(blank);
          expect(editing.profileConfirmed).toBe(false);
          expect(profileIsComplete(editing.profile)).toBe(false);
          expect(() =>
            guidedOnboardingReducer(editing, { type: "CONFIRM_PROFILE" }),
          ).toThrow("ONBOARDING_PROFILE_REQUIRED");
        }
      }
      const confirmed = guidedOnboardingReducer(
        {
          ...initialGuidedOnboardingState(false, tag),
          step: "profile",
          profile,
        },
        { type: "CONFIRM_PROFILE" },
      );
      expect(confirmed.step).toBe("profile");
      expect(confirmed.profileConfirmed).toBe(true);
      for (const field of ["displayName", "githubLogin"] as const)
        expect(profileIsComplete({ ...profile, [field]: "" })).toBe(false);
      const noBio = { ...profile, bio: { ...profile.bio, [tag]: " " } };
      expect(profileIsComplete(noBio)).toBe(true);
      expect(
        guidedOnboardingReducer(
          {
            ...initialGuidedOnboardingState(false, tag),
            step: "profile",
            profile: noBio,
          },
          { type: "CONFIRM_PROFILE" },
        ).profileConfirmed,
      ).toBe(true);
    },
  );
});

function selectedState() {
  let state = guidedOnboardingReducer(initialGuidedOnboardingState(), {
    type: "START",
  });
  state = guidedOnboardingReducer(state, {
    type: "MERGE_REPOSITORIES",
    repositories: [metadata],
    page: 1,
    hasMore: false,
  });
  state = guidedOnboardingReducer(state, {
    type: "TOGGLE_REPOSITORY",
    slug: metadata.slug,
  });
  return state;
}

describe("new profile starter text", () => {
  const STARTER = {
    "zh-TW": "嗨，我是你的 RepoNPC。想先了解哪一個專案？",
    en: "Hi, I am your RepoNPC. Which project would you like to explore?",
  };

  it("keeps the committed greeting of each language that has one", () => {
    expect(
      initialGuidedOnboardingState(false, "zh-TW").profile.greeting,
    ).toEqual(STARTER);
    expect(initialGuidedOnboardingState(false, "en").profile.greeting).toEqual({
      en: STARTER.en,
    });
  });

  it.each(["zh-CN"] as const)(
    "starts %s empty beside the English greeting",
    (tag) => {
      const { profile } = initialGuidedOnboardingState(false, tag);
      expect(profile.greeting).toEqual({ [tag]: "", en: STARTER.en });
      expect(profile.headline).toEqual({ [tag]: "", en: "" });
      expect(profile.bio).toEqual({ [tag]: "", en: "" });
    },
  );
});

describe("guidedOnboardingReducer", () => {
  it.each(["octocat/demo", "somebody/different-project"])(
    "refuses archived repository toggles using metadata for %s",
    (slug) => {
      const initial = selectedState();
      const archived = {
        ...initial,
        repositories: initial.repositories.map((repository) => ({
          ...repository,
          selected: false,
          metadata: { ...repository.metadata, slug, is_archived: true },
        })),
      };
      expect(
        guidedOnboardingReducer(archived, { type: "TOGGLE_REPOSITORY", slug }),
      ).toEqual(archived);
      expect(
        guidedOnboardingReducer(initial, {
          type: "TOGGLE_REPOSITORY",
          slug: metadata.slug,
        }).repositories[0].selected,
      ).toBe(false);
    },
  );

  it("drops archived restored selections on confirm and rejects an archived-only selection", () => {
    const initial = selectedState();
    const archived = {
      ...initial.repositories[0],
      metadata: {
        ...metadata,
        slug: "someone/archived",
        html_url: "https://github.com/someone/archived",
        is_archived: true,
      },
    };
    const restored = {
      ...initial,
      repositories: [...initial.repositories, archived],
    };
    const confirmed = guidedOnboardingReducer(restored, {
      type: "CONFIRM_SELECTION",
    });
    expect(confirmed.selectionConfirmed).toBe(true);
    expect(confirmed.repositories[0].selected).toBe(true);
    expect(confirmed.repositories[1].selected).toBe(false);
    expect(confirmed.repositories[1].confirmedSelectionFingerprint).toBeNull();
    expect(() =>
      guidedOnboardingReducer(
        { ...initial, repositories: [archived] },
        { type: "CONFIRM_SELECTION" },
      ),
    ).toThrow("ONBOARDING_SELECTION_REQUIRED");
    const resumed = guidedOnboardingReducer(initialGuidedOnboardingState(), {
      type: "RESTORE_DRAFT",
      state: restored,
    });
    expect(resumed.repositories[1].selected).toBe(false);
    const legacy = serializeGuidedOnboarding({
      ...restored,
      repositories: restored.repositories.map((repository) => ({
        ...repository,
        metadata: { ...repository.metadata, is_archived: false },
      })),
    });
    const parsed = parseGuidedOnboarding(legacy, [metadata, archived.metadata]);
    expect(parsed?.repositories[1].selected).toBe(false);
    expect(parsed?.repositories[1].confirmedSelectionFingerprint).toBeNull();
  });

  it("drops a selected repository when discovery marks it archived", () => {
    const next = guidedOnboardingReducer(selectedState(), {
      type: "MERGE_REPOSITORIES",
      repositories: [{ ...metadata, is_archived: true }],
      page: 1,
      hasMore: false,
    });
    expect(next.repositories[0].selected).toBe(false);
  });
  it.each([true, false])(
    "restores a draft without overwriting server readiness %s in either response order",
    (modelsConfigured) => {
      const draft = { ...selectedState(), modelsConfigured: !modelsConfigured };
      const initial = initialGuidedOnboardingState();
      const serverUpdate = {
        type: "SET_MODELS_CONFIGURED",
        value: modelsConfigured,
      } as const;
      const restore = { type: "RESTORE_DRAFT", state: draft } as const;
      const serverFirst = guidedOnboardingReducer(
        guidedOnboardingReducer(initial, serverUpdate),
        restore,
      );
      const draftFirst = guidedOnboardingReducer(
        guidedOnboardingReducer(initial, restore),
        serverUpdate,
      );
      expect(serverFirst).toEqual({ ...draft, modelsConfigured });
      expect(draftFirst).toEqual(serverFirst);
    },
  );

  it.each([true, false])(
    "resets the draft while preserving server model readiness %s",
    (modelsConfigured) => {
      const configured = guidedOnboardingReducer(selectedState(), {
        type: "SET_MODELS_CONFIGURED",
        value: modelsConfigured,
      });
      const reset = guidedOnboardingReducer(configured, { type: "RESET" });
      expect(reset).toEqual({
        ...initialGuidedOnboardingState(),
        modelsConfigured,
      });
      const restarted = guidedOnboardingReducer(reset, { type: "START_AI" });
      expect(restarted.step).toBe("models");
      if (modelsConfigured) {
        expect(
          guidedOnboardingReducer(restarted, { type: "COMPLETE_MODEL_SETUP" })
            .step,
        ).toBe("repositories");
      } else {
        expect(() =>
          guidedOnboardingReducer(restarted, { type: "COMPLETE_MODEL_SETUP" }),
        ).toThrow("ONBOARDING_MODELS_REQUIRED");
      }
    },
  );

  it("requires explicit selection confirmation before analysis", () => {
    const unconfirmed = selectedState();

    expect(() =>
      guidedOnboardingReducer(unconfirmed, {
        type: "ANALYSIS_STARTED",
        slug: metadata.slug,
      }),
    ).toThrow("ONBOARDING_ILLEGAL_TRANSITION");

    const confirmed = guidedOnboardingReducer(unconfirmed, {
      type: "CONFIRM_SELECTION",
    });
    const running = guidedOnboardingReducer(confirmed, {
      type: "ANALYSIS_STARTED",
      slug: metadata.slug,
    });
    const complete = guidedOnboardingReducer(running, {
      type: "ANALYSIS_COMPLETED",
      slug: metadata.slug,
      analysis,
    });

    expect(complete.repositories[0].analysisStatus).toBe("complete");
    expect(
      complete.repositories[0].analysis?.repository.commit_sha,
    ).toHaveLength(40);
  });

  it("keeps proposals unconfirmed until the owner explicitly confirms edited text", () => {
    let state = guidedOnboardingReducer(selectedState(), {
      type: "CONFIRM_SELECTION",
    });
    state = guidedOnboardingReducer(state, {
      type: "ANALYSIS_UNAVAILABLE",
      slug: metadata.slug,
    });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "I maintained the parser with another contributor.",
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_CONTRIBUTION_PROPOSAL",
      slug: metadata.slug,
      originalStatement: "I maintained the parser with another contributor.",
      proposal,
    });

    expect(state.repositories[0].proposal).toEqual(proposal);
    expect(state.repositories[0].confirmedContribution).toBeNull();
    expect(() =>
      guidedOnboardingReducer(state, { type: "CONTINUE_TO_PROFILE" }),
    ).toThrow("ONBOARDING_CONFIRMATION_REQUIRED");

    state = guidedOnboardingReducer(state, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: {
        ...proposal,
        summary: {
          "zh-TW": "共同維護公開解析器",
          en: "Co-maintained the public parser",
        } as LocalizedText,
      },
    });

    expect(state.repositories[0].confirmedContribution?.evidence_class).toBe(
      "OWNER_ASSERTION",
    );
    state = guidedOnboardingReducer(state, {
      type: "SET_CONTRIBUTION_PROPOSAL",
      slug: metadata.slug,
      originalStatement: "I maintained the parser with another contributor.",
      proposal: {
        ...proposal,
        summary: {
          "zh-TW": "再次編輯的摘要",
          en: "An edited summary",
        } as LocalizedText,
      },
    });
    expect(state.repositories[0].proposal?.summary.en).toBe(
      "An edited summary",
    );
    expect(state.repositories[0].confirmedContribution).toBeNull();
    expect(state.repositories[0].previousContribution?.summary.en).toBe(
      "Co-maintained the public parser",
    );
    state = guidedOnboardingReducer(state, {
      type: "RESTORE_PREVIOUS_CONTRIBUTION",
      slug: metadata.slug,
    });
    expect(state.repositories[0].proposal?.summary.en).toBe(
      "Co-maintained the public parser",
    );
    expect(state.repositories[0].confirmedContribution).toBeNull();
    state = guidedOnboardingReducer(state, {
      type: "SET_CONTRIBUTION_PROPOSAL",
      slug: metadata.slug,
      originalStatement: "I maintained the parser with another contributor.",
      proposal: {
        ...proposal,
        summary: {
          "zh-TW": "再次編輯的摘要",
          en: "An edited summary",
        } as LocalizedText,
      },
    });
    expect(() =>
      guidedOnboardingReducer(state, { type: "CONTINUE_TO_PROFILE" }),
    ).toThrow("ONBOARDING_CONFIRMATION_REQUIRED");
    state = guidedOnboardingReducer(state, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: state.repositories[0].proposal!,
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "I assisted with the parser after the scope changed.",
    });
    expect(state.repositories[0].confirmedContribution).toBeNull();
    expect(state.repositories[0].proposal?.summary.en).toBe(
      "An edited summary",
    );
    expect(() =>
      guidedOnboardingReducer(state, { type: "CONTINUE_TO_PROFILE" }),
    ).toThrow("ONBOARDING_CONFIRMATION_REQUIRED");
    state = guidedOnboardingReducer(state, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: state.repositories[0].proposal!,
    });
    state = guidedOnboardingReducer(state, { type: "CONTINUE_TO_PROFILE" });
    state = guidedOnboardingReducer(state, { type: "SET_PROFILE", profile });
    expect(
      guidedOnboardingReducer(state, { type: "CONFIRM_PROFILE" }),
    ).toMatchObject({ step: "profile", profileConfirmed: true });
    expect(
      guidedOnboardingReducer(state, { type: "DRAFT_READY" }),
    ).toMatchObject({ step: "draft", profileConfirmed: true });
  });

  it("supports a manual contribution after analysis or model unavailability", () => {
    let state = guidedOnboardingReducer(selectedState(), {
      type: "CONFIRM_SELECTION",
    });
    state = guidedOnboardingReducer(state, {
      type: "ANALYSIS_UNAVAILABLE",
      slug: metadata.slug,
    });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "Public manual statement",
    });
    state = guidedOnboardingReducer(state, {
      type: "BEGIN_MANUAL_CONTRIBUTION",
      slug: metadata.slug,
    });

    expect(state.repositories[0].proposal).toEqual({
      role: { "zh-TW": "", en: "" } as LocalizedText,
      summary: { "zh-TW": "", en: "" } as LocalizedText,
      claims: [],
    });
    expect(state.repositories[0].confirmedContribution).toBeNull();
  });

  it("allows manual contribution before preflight or an analysis failure", () => {
    let state = guidedOnboardingReducer(selectedState(), {
      type: "CONFIRM_SELECTION",
    });

    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });

    expect(state.step).toBe("contributions");
    expect(state.repositories[0].analysisStatus).toBe("idle");
  });

  it("unlocks manual repository editing without discarding contribution data", () => {
    let state = guidedOnboardingReducer(
      { ...initialGuidedOnboardingState(), profile },
      { type: "START_MANUAL" },
    );
    state = guidedOnboardingReducer(state, {
      type: "MERGE_REPOSITORIES",
      repositories: [metadata],
      page: 1,
      hasMore: false,
    });
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: metadata.slug,
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });
    state = guidedOnboardingReducer(state, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "I maintained the parser.",
    });
    state = guidedOnboardingReducer(state, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: proposal,
    });
    const beforeBack = state;

    state = guidedOnboardingReducer(state, { type: "GO_BACK" });

    expect(state.step).toBe("repositories");
    expect(state.selectionConfirmed).toBe(false);
    expect(state.profile).toEqual(beforeBack.profile);
    expect(state.repositories).toEqual(beforeBack.repositories);
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: metadata.slug,
    });
    expect(state.repositories[0].selected).toBe(false);
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: metadata.slug,
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_REPOSITORY_OPTIONS",
      slug: metadata.slug,
      ref: "release",
      include: [],
      exclude: [],
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });

    expect(state.repositories[0].ownerStatement).toBe("");
    expect(state.repositories[0].confirmedContribution).toBeNull();
  });

  it("edits selection without discarding unaffected owner work", () => {
    const other: RepositoryMetadata = {
      ...metadata,
      slug: "octocat/other",
      name: "other",
      html_url: "https://github.com/octocat/other",
    };
    let state = selectedState();
    state = guidedOnboardingReducer(state, {
      type: "ADD_REPOSITORY",
      repository: other,
    });
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: other.slug,
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    for (const repository of [metadata, other]) {
      state = guidedOnboardingReducer(state, {
        type: "SET_OWNER_STATEMENT",
        slug: repository.slug,
        statement: `Statement for ${repository.slug}`,
      });
      state = guidedOnboardingReducer(state, {
        type: "CONFIRM_CONTRIBUTION",
        slug: repository.slug,
        contribution: proposal,
      });
    }

    state = guidedOnboardingReducer(state, { type: "GO_BACK" });
    state = guidedOnboardingReducer(state, { type: "GO_BACK" });
    state = guidedOnboardingReducer(state, {
      type: "SET_REPOSITORY_OPTIONS",
      slug: other.slug,
      ref: "release",
      include: [],
      exclude: [],
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });

    const unchanged = state.repositories.find(
      (repository) => repository.metadata.slug === metadata.slug,
    );
    const changed = state.repositories.find(
      (repository) => repository.metadata.slug === other.slug,
    );
    expect(unchanged?.ownerStatement).toBe(`Statement for ${metadata.slug}`);
    expect(unchanged?.confirmedContribution).not.toBeNull();
    expect(changed?.ownerStatement).toBe("");
    expect(changed?.confirmedContribution).toBeNull();
    expect(changed?.analysisStatus).toBe("idle");
  });

  it("does not restore stale work after a repository is removed and reselected", () => {
    const other: RepositoryMetadata = {
      ...metadata,
      slug: "octocat/other",
      name: "other",
      html_url: "https://github.com/octocat/other",
    };
    let state = selectedState();
    state = guidedOnboardingReducer(state, {
      type: "ADD_REPOSITORY",
      repository: other,
    });
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: other.slug,
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_OWNER_STATEMENT",
      slug: other.slug,
      statement: "Stale statement",
    });
    state = guidedOnboardingReducer(state, {
      type: "CONFIRM_CONTRIBUTION",
      slug: other.slug,
      contribution: proposal,
    });

    state = guidedOnboardingReducer(state, { type: "GO_BACK" });
    state = guidedOnboardingReducer(state, { type: "GO_BACK" });
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: other.slug,
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });
    state = guidedOnboardingReducer(state, { type: "GO_BACK" });
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: other.slug,
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });

    const reselected = state.repositories.find(
      (repository) => repository.metadata.slug === other.slug,
    );
    expect(reselected?.ownerStatement).toBe("");
    expect(reselected?.confirmedContribution).toBeNull();
    expect(reselected?.analysisStatus).toBe("idle");
  });

  it("fills only empty selected projects with the shared owner statement", () => {
    const other: RepositoryMetadata = {
      ...metadata,
      slug: "octocat/other",
      name: "other",
      html_url: "https://github.com/octocat/other",
    };
    let state = selectedState();
    state = guidedOnboardingReducer(state, {
      type: "ADD_REPOSITORY",
      repository: other,
    });
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: other.slug,
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "Mine, written separately.",
    });
    state = guidedOnboardingReducer(state, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: proposal,
    });

    expect(() =>
      guidedOnboardingReducer(state, {
        type: "APPLY_DEFAULT_OWNER_STATEMENT",
        statement: "   ",
      }),
    ).toThrow("ONBOARDING_OWNER_STATEMENT_REQUIRED");

    state = guidedOnboardingReducer(state, {
      type: "APPLY_DEFAULT_OWNER_STATEMENT",
      statement: "  Shared by me.  ",
    });
    const filled = state.repositories.find(
      (repository) => repository.metadata.slug === other.slug,
    );
    const kept = state.repositories.find(
      (repository) => repository.metadata.slug === metadata.slug,
    );
    expect(filled?.ownerStatement).toBe("Shared by me.");
    expect(filled?.confirmedContribution).toBeNull();
    expect(kept?.ownerStatement).toBe("Mine, written separately.");
    expect(kept?.confirmedContribution).not.toBeNull();
  });

  it("keeps the shared statement when leaving the step, reloading, and after applying it", () => {
    let state = selectedState();
    expect(state.sharedStatement).toBe("");
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_SHARED_STATEMENT",
      statement: "I built the parser.\nSecond line, 你好",
    });
    expect(state.sharedStatement).toBe(
      "I built the parser.\nSecond line, 你好",
    );

    state = guidedOnboardingReducer(state, { type: "GO_BACK" });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    expect(state.sharedStatement).toBe(
      "I built the parser.\nSecond line, 你好",
    );

    state = guidedOnboardingReducer(state, {
      type: "APPLY_DEFAULT_OWNER_STATEMENT",
      statement: state.sharedStatement,
    });
    expect(state.sharedStatement).toBe(
      "I built the parser.\nSecond line, 你好",
    );

    const resumed = parseGuidedOnboarding(serializeGuidedOnboarding(state));
    expect(resumed?.sharedStatement).toBe(
      "I built the parser.\nSecond line, 你好",
    );
    expect(
      guidedOnboardingReducer(resumed!, { type: "RESET" }).sharedStatement,
    ).toBe("");
  });

  it("resumes a saved record that predates the shared statement as empty", () => {
    const saved = JSON.parse(serializeGuidedOnboarding(selectedState()));
    delete saved.sharedStatement;
    expect(parseGuidedOnboarding(JSON.stringify(saved))?.sharedStatement).toBe(
      "",
    );
    saved.sharedStatement = 7;
    expect(parseGuidedOnboarding(JSON.stringify(saved))?.sharedStatement).toBe(
      "",
    );
  });

  it("uses a non-blank shared role per language, only with several projects", () => {
    const base = selectedState();
    const two = {
      ...base,
      repositories: [base.repositories[0], base.repositories[0]],
      sharedRole: { "zh-TW": "  AI 協作開發者  ", en: "   ", "zh-CN": "作者" },
    };
    const model = {
      role: { "zh-TW": "軟體開發人員", en: "Developer" },
      summary: { "zh-TW": "摘要", en: "Summary" },
      claims: [],
    } as unknown as ContributionProposal;
    const original = structuredClone(model);

    expect(withSharedRole(two, model)).toEqual({
      ...original,
      role: { "zh-TW": "AI 協作開發者", en: "Developer" },
    });
    expect(model).toEqual(original);
    expect(withSharedRole({ ...two, sharedRole: {} }, model)).toEqual(original);
    expect(withSharedRole({ ...two, repositories: [] }, model)).toBe(model);
    expect(
      withSharedRole({ ...two, repositories: [base.repositories[0]] }, model),
    ).toBe(model);
  });

  it("sets the shared role only in the contributions step and keeps it across reload", () => {
    const set = {
      type: "SET_SHARED_ROLE",
      locale: "zh-TW",
      role: "AI 協作開發者",
    } as const;
    let state = selectedState();
    expect(state.sharedRole).toEqual({});
    expect(() => guidedOnboardingReducer(state, set)).toThrow(
      "ONBOARDING_ILLEGAL_TRANSITION",
    );
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    state = guidedOnboardingReducer(state, set);
    state = guidedOnboardingReducer(state, {
      type: "SET_SHARED_ROLE",
      locale: "en",
      role: "AI-assisted developer",
    });
    const both = { "zh-TW": "AI 協作開發者", en: "AI-assisted developer" };
    expect(state.sharedRole).toEqual(both);

    const resumed = parseGuidedOnboarding(serializeGuidedOnboarding(state));
    expect(resumed?.sharedRole).toEqual(both);
    expect(
      guidedOnboardingReducer(resumed!, { type: "RESET" }).sharedRole,
    ).toEqual({});
  });

  it("restores a missing or invalid saved shared role as empty", () => {
    const saved = JSON.parse(serializeGuidedOnboarding(selectedState()));
    const restore = () =>
      parseGuidedOnboarding(JSON.stringify(saved))?.sharedRole;
    delete saved.sharedRole;
    expect(restore()).toEqual({});
    for (const invalid of [7, "text", null, ["a"]]) {
      saved.sharedRole = invalid;
      expect(restore()).toEqual({});
    }
    saved.sharedRole = { en: 7, "zh-TW": "維護者", "not a tag": "x" };
    expect(restore()).toEqual({ "zh-TW": "維護者" });
  });

  it("lists only projects with a statement and no proposal or confirmation for generate-all", () => {
    const other: RepositoryMetadata = {
      ...metadata,
      slug: "octocat/other",
      name: "other",
      html_url: "https://github.com/octocat/other",
    };
    let state = selectedState();
    state = guidedOnboardingReducer(state, {
      type: "ADD_REPOSITORY",
      repository: other,
    });
    state = guidedOnboardingReducer(state, {
      type: "TOGGLE_REPOSITORY",
      slug: other.slug,
    });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_SELECTION" });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    expect(contributionSuggestionTargets(state)).toEqual([]);

    state = guidedOnboardingReducer(state, {
      type: "APPLY_DEFAULT_OWNER_STATEMENT",
      statement: "Shared by me.",
    });
    expect(contributionSuggestionTargets(state)).toEqual([
      metadata.slug,
      other.slug,
    ]);

    state = guidedOnboardingReducer(state, {
      type: "SET_CONTRIBUTION_PROPOSAL",
      slug: metadata.slug,
      originalStatement: "Shared by me.",
      proposal,
    });
    expect(contributionSuggestionTargets(state)).toEqual([other.slug]);

    state = guidedOnboardingReducer(state, {
      type: "BEGIN_MANUAL_CONTRIBUTION",
      slug: other.slug,
    });
    expect(contributionSuggestionTargets(state)).toEqual([]);
  });

  it("keeps an unmapped raw YAML edit in advanced mode", () => {
    let state = initialGuidedOnboardingState(true);
    state = guidedOnboardingReducer(state, {
      type: "MARK_RAW_YAML_UNMAPPED",
      value: true,
    });

    expect(state.mode).toBe("advanced");
    expect(() =>
      guidedOnboardingReducer(state, { type: "SET_MODE", mode: "guided" }),
    ).toThrow("ONBOARDING_RAW_YAML_UNMAPPED");
  });

  it("persists unmapped raw YAML status and synced draft digest across reload", () => {
    const syncedYaml = "schema_version: 1\nlocales:\n  default: en\n";
    const commentedYaml = `${syncedYaml}# custom owner comment\n`;
    expect(draftContentDigest(syncedYaml)).not.toBe(
      draftContentDigest(commentedYaml),
    );

    let state = guidedOnboardingReducer(selectedState(), {
      type: "CONFIRM_SELECTION",
    });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "Maintained parser.",
    });
    state = guidedOnboardingReducer(state, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: proposal,
    });
    state = guidedOnboardingReducer(state, { type: "CONTINUE_TO_PROFILE" });
    state = guidedOnboardingReducer(state, { type: "SET_PROFILE", profile });
    state = guidedOnboardingReducer(state, {
      type: "DRAFT_READY",
      syncedDraftDigest: draftContentDigest(syncedYaml),
    });

    const resumedSynced = parseGuidedOnboarding(
      serializeGuidedOnboarding(state),
    );
    expect(resumedSynced?.mode).toBe("guided");
    expect(resumedSynced?.rawYamlHasUnmappedChanges).toBe(false);
    expect(resumedSynced?.syncedDraftDigest).toBe(
      draftContentDigest(syncedYaml),
    );

    const unmapped = guidedOnboardingReducer(resumedSynced!, {
      type: "MARK_RAW_YAML_UNMAPPED",
      value: true,
    });
    expect(unmapped.syncedDraftDigest).toBeUndefined();
    const resumedUnmapped = parseGuidedOnboarding(
      serializeGuidedOnboarding(unmapped),
    );
    expect(resumedUnmapped?.mode).toBe("advanced");
    expect(resumedUnmapped?.rawYamlHasUnmappedChanges).toBe(true);
    expect(resumedUnmapped?.syncedDraftDigest).toBeUndefined();
    expect(() =>
      guidedOnboardingReducer(resumedUnmapped!, {
        type: "SET_MODE",
        mode: "guided",
      }),
    ).toThrow("ONBOARDING_RAW_YAML_UNMAPPED");

    // Legacy payloads without the new fields parse cleanly as before.
    const legacy = JSON.parse(serializeGuidedOnboarding(state));
    delete legacy.rawYamlHasUnmappedChanges;
    delete legacy.syncedDraftDigest;
    const resumedLegacy = parseGuidedOnboarding(JSON.stringify(legacy));
    expect(resumedLegacy?.rawYamlHasUnmappedChanges).toBe(false);
    expect(resumedLegacy?.syncedDraftDigest).toBeUndefined();
  });
});

describe("guided onboarding resume data", () => {
  it("persists only selected public draft fields and confirmed assertions", () => {
    let state = guidedOnboardingReducer(selectedState(), {
      type: "CONFIRM_SELECTION",
    });
    state = guidedOnboardingReducer(state, {
      type: "ANALYSIS_COMPLETED",
      slug: metadata.slug,
      analysis: {
        ...analysis,
        facts: [
          {
            evidence_class: "REPOSITORY_FACT",
            evidence_id: "E_secret",
            path: "README.md",
            start_line: 1,
            end_line: 1,
            url: "https://github.com/octocat/demo/blob/CANARY-RAW-REPOSITORY-BODY/README.md#L1",
          },
        ],
      },
    });
    state = guidedOnboardingReducer(state, {
      type: "CONTINUE_TO_CONTRIBUTIONS",
    });
    state = guidedOnboardingReducer(state, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "Public owner statement",
    });
    state = guidedOnboardingReducer(state, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: proposal,
    });
    state = guidedOnboardingReducer(state, { type: "CONTINUE_TO_PROFILE" });
    state = guidedOnboardingReducer(state, { type: "SET_PROFILE", profile });
    state = guidedOnboardingReducer(state, { type: "CONFIRM_PROFILE" });

    const serialized = serializeGuidedOnboarding(state);

    expect(serialized).toContain("Public owner statement");
    expect(serialized).toContain("OWNER_ASSERTION");
    expect(serialized).not.toContain("CANARY-RAW-REPOSITORY-BODY");
    expect(serialized).not.toContain("facts");
    expect(serialized).not.toContain("proposal");

    const resumed = parseGuidedOnboarding(serialized, [metadata]);
    expect(resumed?.repositories[0].analysis).toBeNull();
    expect(resumed?.repositories[0].confirmedContribution?.role.en).toBe(
      "Co-maintainer",
    );
    expect(resumed?.repositories[0].proposal?.role.en).toBe("Co-maintainer");
    expect(resumed?.repositories[0].previousContribution).toBeNull();
    const editing = guidedOnboardingReducer(
      { ...resumed!, step: "contributions" },
      { type: "EDIT_CONFIRMED_CONTRIBUTION", slug: metadata.slug },
    );
    expect(editing.repositories[0].confirmedContribution).toBeNull();
    expect(editing.repositories[0].proposal?.role.en).toBe("Co-maintainer");
    expect(editing.repositories[0].previousContribution?.role.en).toBe(
      "Co-maintainer",
    );
  });

  it("fails closed for malformed or unknown repository resume payloads", () => {
    expect(parseGuidedOnboarding("not-json", [metadata])).toBeNull();
    expect(
      parseGuidedOnboarding(
        JSON.stringify({
          version: 1,
          step: "draft",
          githubAccount: "octocat",
          discoveryPage: 1,
          discoveryHasMore: false,
          selectionConfirmed: true,
          profile,
          profileConfirmed: true,
          repositories: [
            {
              slug: "unknown/private",
              metadata: {
                ...metadata,
                slug: "unknown/private",
                html_url: "https://github.com/unknown/private",
              },
              ref: null,
              include: [],
              exclude: [],
              ownerStatement: "secret",
              confirmedContribution: null,
            },
          ],
        }),
        [metadata],
      ),
    ).toBeNull();
  });
});

it("tracks manual/model origin without bypassing confirmation or persisting model drafts", () => {
  let current: GuidedOnboardingState = {
    ...guidedOnboardingReducer(selectedState(), { type: "CONFIRM_SELECTION" }),
    step: "contributions" as const,
  };
  current = guidedOnboardingReducer(current, {
    type: "SET_OWNER_STATEMENT",
    slug: metadata.slug,
    statement: "Original owner statement",
  });
  current = guidedOnboardingReducer(current, {
    type: "BEGIN_MANUAL_CONTRIBUTION",
    slug: metadata.slug,
  });
  expect(current.repositories[0].proposalSource).toBe("manual");
  expect(current.repositories[0].confirmedContribution).toBeNull();
  current = guidedOnboardingReducer(current, {
    type: "SET_CONTRIBUTION_PROPOSAL",
    slug: metadata.slug,
    originalStatement: "Original owner statement",
    proposal,
  });
  expect(current.repositories[0].proposalSource).toBe("model");
  expect(current.repositories[0].confirmedContribution).toBeNull();
  expect(serializeGuidedOnboarding(current)).not.toContain("proposalSource");
  current = guidedOnboardingReducer(current, {
    type: "CONFIRM_CONTRIBUTION",
    slug: metadata.slug,
    contribution: proposal,
  });
  current = guidedOnboardingReducer(current, {
    type: "EDIT_CONFIRMED_CONTRIBUTION",
    slug: metadata.slug,
  });
  expect(current.repositories[0].proposalSource).toBe("manual");
  expect(current.repositories[0].confirmedContribution).toBeNull();
});

it.each(["COMPLETE_MODEL_SETUP", "GO_BACK", "START_MANUAL"] as const)(
  "preserves the prepared draft state through model setup %s",
  (type) => {
    const original: GuidedOnboardingState = {
      ...selectedState(),
      step: "draft",
      route: "manual",
      profile,
      profileConfirmed: true,
    };
    const editing = guidedOnboardingReducer(original, {
      type: "OPEN_PUBLICATION_MODEL_SETUP",
    });
    expect(editing.step).toBe("models");
    expect(editing.route).toBe("ai");
    expect(editing.repositories).toBe(original.repositories);
    expect(editing.profile).toBe(original.profile);
    expect(serializeGuidedOnboarding(editing)).not.toContain(
      "modelSetupReturn",
    );
    expect(
      parseGuidedOnboarding(serializeGuidedOnboarding(editing))?.step,
    ).toBe("draft");
    expect(
      parseGuidedOnboarding(serializeGuidedOnboarding(editing))?.route,
    ).toBe("manual");
    expect(() =>
      guidedOnboardingReducer(editing, { type: "COMPLETE_MODEL_SETUP" }),
    ).toThrow("ONBOARDING_MODELS_REQUIRED");
    const configured = guidedOnboardingReducer(editing, {
      type: "SET_MODELS_CONFIGURED",
      value: true,
    });
    const returned = guidedOnboardingReducer(configured, { type });
    expect(returned).toEqual({
      ...original,
      modelsConfigured: true,
      modelSetupReturn: undefined,
    });
  },
);

describe("guided draft recovery", () => {
  it("keeps description and tags unconfirmed until accepted and requires confirmation after edits", () => {
    const description = {
      "zh-TW": "協助家人分享食譜。",
      en: "Helps families share recipes.",
    } as LocalizedText;
    const tagged = {
      ...proposal,
      summary: description,
      tags: ["Python", "recipes"],
    };
    let current: GuidedOnboardingState = {
      ...guidedOnboardingReducer(selectedState(), {
        type: "CONFIRM_SELECTION",
      }),
      step: "contributions",
    };
    current = guidedOnboardingReducer(current, {
      type: "SET_OWNER_STATEMENT",
      slug: metadata.slug,
      statement: "I maintain this project.",
    });
    current = guidedOnboardingReducer(current, {
      type: "SET_CONTRIBUTION_PROPOSAL",
      slug: metadata.slug,
      originalStatement: "I maintain this project.",
      proposal: tagged,
    });
    expect(current.repositories[0].confirmedContribution).toBeNull();
    expect(serializeGuidedOnboarding(current)).not.toContain("recipes");
    current = guidedOnboardingReducer(current, {
      type: "CONFIRM_CONTRIBUTION",
      slug: metadata.slug,
      contribution: tagged,
    });
    const restored = parseGuidedOnboarding(serializeGuidedOnboarding(current));
    expect(restored?.repositories[0].confirmedContribution?.tags).toEqual([
      "Python",
      "recipes",
    ]);
    expect(restored?.repositories[0].confirmedContribution?.summary).toEqual(
      description,
    );
    current = guidedOnboardingReducer(current, {
      type: "EDIT_CONFIRMED_CONTRIBUTION",
      slug: metadata.slug,
    });
    expect(current.repositories[0].proposal?.tags).toEqual([
      "Python",
      "recipes",
    ]);
    expect(current.repositories[0].confirmedContribution).toBeNull();
  });
  it.each(["zh-TW", "en"] as const)(
    "distinguishes service, input and connection failures in %s",
    (locale) => {
      const zh = locale === "zh-TW";
      const service = guidedErrorMessage(
        locale,
        "SERVICE_NOT_READY",
        "profile",
        [],
        true,
      );
      expect(service).toContain(
        zh ? "草稿建立服務尚未就緒" : "draft creation service is not ready",
      );
      expect(service).toContain(zh ? "維護" : "Maintenance");
      expect(service).not.toContain(zh ? "回報" : "report");
      expect(service).toContain(
        zh ? "重試建立草稿" : "retry creating the draft",
      );
      expect(service).not.toContain(zh ? "設定模型" : "Set up models");
      for (const code of ["VALIDATION_ERROR", "CONFIG_INVALID"]) {
        const message = guidedErrorMessage(locale, code, "profile", [], true);
        expect(message).toContain(zh ? "確認狀態" : "confirmations");
        expect(message).toContain(zh ? "輸入仍保留" : "input is kept");
        expect(message).not.toContain("https://github.com/username");
      }
      expect(
        guidedErrorMessage(locale, "VALIDATION_ERROR", "repositories"),
      ).toContain("https://github.com/username");
      expect(
        guidedErrorMessage(locale, "REQUEST_FAILED", "profile", [], true),
      ).toContain(zh ? "網路連線" : "network connection");
      const provider = guidedErrorMessage(locale, "PROVIDER_ERROR");
      expect(provider).not.toContain(zh ? "本機服務" : "local service");
      expect(provider).toContain(
        zh ? "模型沒有回傳可用的結果" : "model did not",
      );
      expect(provider).toContain(zh ? "輸入已保留" : "input is preserved");
      expect(provider).not.toContain(zh ? "無法確認原因" : "cause is unknown");
      const unknown = guidedErrorMessage(
        locale,
        "private-response-canary",
        "profile",
        [],
        true,
      );
      expect(unknown).toContain(zh ? "無法確認原因" : "cause is unknown");
      expect(unknown).not.toContain("private-response-canary");
      expect(unknown).toContain(zh ? "維護" : "Maintenance");
      expect(unknown).not.toContain(zh ? "回報" : "report");
      expect(unknown).not.toContain(zh ? "請檢查內容" : "Review it");
    },
  );
});

it.each(["manual", "model"] as const)(
  "preserves %s proposal origin through edits and still removes confirmation",
  (source) => {
    const current = {
      ...selectedState(),
      step: "contributions" as const,
      selectionConfirmed: true,
      repositories: selectedState().repositories.map((repository) => ({
        ...repository,
        ownerStatement: "Owner statement",
        proposalSource: source,
        proposal,
        confirmedContribution: {
          ...proposal,
          evidence_class: "OWNER_ASSERTION" as const,
        },
      })),
    };
    const edited = guidedOnboardingReducer(current, {
      type: "SET_CONTRIBUTION_PROPOSAL",
      slug: metadata.slug,
      originalStatement: "Owner statement",
      source,
      proposal: { ...proposal, role: { ...proposal.role, en: "Edited role" } },
    });
    expect(edited.repositories[0].proposalSource).toBe(source);
    expect(edited.repositories[0].confirmedContribution).toBeNull();
    expect(edited.repositories[0].proposal?.role.en).toBe("Edited role");
  },
);

describe("YAML comment detection and stored config compatibility", () => {
  it("detects real YAML comments while ignoring hash symbols inside quotes, block scalars, and scalars like C#", () => {
    expect(hasYamlComment("schema_version: 1\n# Manual note\n")).toBe(true);
    expect(hasYamlComment("schema_version: 1 # inline note\n")).toBe(true);
    expect(hasYamlComment("bio:\n  en: I'm a developer\n# Keep this\n")).toBe(
      true,
    );
    expect(hasYamlComment("headline: {en: 'I''m #1'}\n")).toBe(false);
    expect(
      hasYamlComment("bio:\n  en: |-\n    Intro\n# Real comment after block\n"),
    ).toBe(true);

    expect(hasYamlComment("bio:\n  en: 'C# and #1 developer'\n")).toBe(false);
    expect(hasYamlComment('bio:\n  en: "C# and #1 developer"\n')).toBe(false);
    expect(hasYamlComment("bio:\n  en: C# developer\n")).toBe(false);
    expect(
      hasYamlComment(
        "bio:\n  en: |-\n    Intro line\n    # Markdown heading inside block scalar\n  zh-TW: 哈囉\n",
      ),
    ).toBe(false);
    expect(
      hasYamlComment("character:\n  scene:\n    accent: '#ff00aa'\n"),
    ).toBe(false);
    expect(
      hasYamlComment("links:\n  - url: https://example.com#section\n"),
    ).toBe(false);
  });

  it("matches appearance updates and legacy include normalization, while rejecting comments, disabled repos, and diverged guided fields", () => {
    const baseState: GuidedOnboardingState = {
      ...selectedState(),
      locales: { default: "en", supported: ["en"] },
      selectionConfirmed: true,
      step: "draft",
      profileConfirmed: true,
      profile: {
        displayName: "Octo Cat",
        githubLogin: "octocat",
        aliasesText: "octo",
        headline: { en: "Builder" } as LocalizedText,
        bio: { en: "C# tools" } as LocalizedText,
        greeting: { en: "Hi!" } as LocalizedText,
      },
      repositories: [
        {
          ...selectedState().repositories[0],
          selected: true,
          include: [
            "*.md",
            "*.markdown",
            "docs/**",
            "src/**",
            "apps/**",
            "pyproject.toml",
            "package.json",
            "Cargo.toml",
          ],
          exclude: [],
          confirmedContribution: {
            evidence_class: "OWNER_ASSERTION",
            role: { en: "Maintainer" } as LocalizedText,
            summary: { en: "Built the demo." } as LocalizedText,
            claims: [],
          },
        },
      ],
    };
    const parsedConfig = {
      schema_version: 1,
      locales: { default: "en", supported: ["en"] },
      profile: {
        display_name: "Octo Cat",
        github_login: "octocat",
        aliases: ["octo"],
        headline: { en: "Builder" },
        bio: { en: "C# tools" },
        greeting: { en: "Hi!" },
      },
      repositories: [
        {
          slug: baseState.repositories[0].metadata.slug,
          enabled: true,
          ref: null,
          include: ["**"],
          exclude: [],
          role: { en: "Maintainer" },
          summary: { en: "Built the demo." },
          tags: [],
          claims: [],
        },
      ],
      character: { scene: { theme: "night" } },
    };
    const cleanYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\ncharacter:\n  scene:\n    theme: night\n";

    expect(
      storedConfigMatchesGuidedState(parsedConfig, cleanYaml, baseState),
    ).toBe(true);
    expect(hasDisabledRepositories(parsedConfig)).toBe(false);
    expect(hasUnmappedYamlFeatures(parsedConfig, cleanYaml)).toBe(false);

    // Rejects YAML comments.
    expect(
      storedConfigMatchesGuidedState(
        parsedConfig,
        `${cleanYaml}# manual comment\n`,
        baseState,
      ),
    ).toBe(false);
    // Rejects disabled repositories.
    const withDisabledRepo = {
      ...parsedConfig,
      repositories: [
        ...parsedConfig.repositories,
        {
          ...parsedConfig.repositories[0],
          slug: "octocat/other",
          enabled: false,
        },
      ],
    };
    expect(hasDisabledRepositories(withDisabledRepo)).toBe(true);
    expect(
      storedConfigMatchesGuidedState(withDisabledRepo, cleanYaml, baseState),
    ).toBe(false);
    // Rejects diverged guided fields (e.g. concurrent edit to display_name or tags).
    expect(
      storedConfigMatchesGuidedState(
        {
          ...parsedConfig,
          profile: { ...parsedConfig.profile, display_name: "Other Tab" },
        },
        cleanYaml,
        baseState,
      ),
    ).toBe(false);
    expect(
      storedConfigMatchesGuidedState(
        {
          ...parsedConfig,
          repositories: [
            { ...parsedConfig.repositories[0], tags: ["foreign-tag"] },
          ],
        },
        cleanYaml,
        baseState,
      ),
    ).toBe(false);
  });
});
