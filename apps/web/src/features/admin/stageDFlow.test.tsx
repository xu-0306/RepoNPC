import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminPage } from "./AdminPage";
import { AdminWorkspace } from "./AdminWorkspace";
import { GuidedOnboardingView } from "./GuidedOnboardingView";
import { LocalPublishingWorkspace } from "./LocalPublishingWorkspace";
import { PagesSharePanel, type PagesSharingState } from "./PagesSharePanel";
import { VisitorQuestionsStep } from "./VisitorQuestionsStep";
import type { FaqEntry } from "./CoverageFaqPanel";
import {
  guidedOnboardingReducer,
  initialGuidedOnboardingState,
  onboardingProgress,
  parseGuidedOnboarding,
  serializeGuidedOnboarding,
  type GuidedOnboardingState,
  type GuidedOnboardingViewProps,
  type GuidedRepository,
  type LocalizedText,
} from "./guidedOnboarding";
import {
  approveVisitorAnswers,
  faqGenerationOrder,
  generateVisitorAnswersForLanguages,
} from "./visitorQuestions";
import {
  pagesDownloadLabel,
  prepareNpcLabel,
  saveDraftOnlyLabel,
} from "./sharing";
import type { LanguageTag } from "../../i18n/languages";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as Array<{
    fn: () => void | (() => void);
    cleanup?: () => void;
    index: number;
  }>,
  cleanups: [] as Array<() => void>,
  mode: "direct" as "direct" | "ssr",
}));

vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  function state(initial: unknown) {
    if (hooks.mode === "ssr") return react.useState(initial);
    const index = hooks.cursor++;
    if (!(index in hooks.values)) {
      hooks.values[index] =
        typeof initial === "function" ? (initial as () => unknown)() : initial;
    }
    return [
      hooks.values[index],
      (next: unknown) => {
        hooks.values[index] =
          typeof next === "function"
            ? (next as (prev: unknown) => unknown)(hooks.values[index])
            : next;
      },
    ];
  }
  function memo(factory: () => unknown, deps: unknown[]) {
    const index = hooks.cursor++;
    const prior = hooks.values[index] as
      | { deps: unknown[]; value: unknown }
      | undefined;
    if (!prior || deps.some((dep, n) => !Object.is(dep, prior.deps[n]))) {
      hooks.values[index] = { deps, value: factory() };
    }
    return (hooks.values[index] as { value: unknown }).value;
  }
  return {
    ...react,
    useState: state,
    useReducer: (
      reducer: (current: unknown, action: unknown) => unknown,
      initial: unknown,
    ) => {
      if (hooks.mode === "ssr") return react.useReducer(reducer, initial);
      const [value, set] = state(initial) as [unknown, (next: unknown) => void];
      return [
        value,
        (action: unknown) =>
          set((current: unknown) => reducer(current, action)),
      ];
    },
    useRef: (initial: unknown) => {
      if (hooks.mode === "ssr") return react.useRef(initial);
      const index = hooks.cursor++;
      if (!(index in hooks.values)) {
        hooks.values[index] = { current: initial };
      }
      return hooks.values[index];
    },
    useCallback: (callback: unknown, deps: unknown[]) => {
      if (hooks.mode === "ssr")
        return react.useCallback(callback as never, deps);
      return memo(() => callback, deps);
    },
    useMemo: (factory: () => unknown, deps: unknown[]) => {
      if (hooks.mode === "ssr") return react.useMemo(factory, deps);
      return memo(factory, deps);
    },
    useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
      if (hooks.mode === "ssr") return react.useEffect(fn, deps);
      const index = hooks.cursor++;
      const prior = hooks.values[index] as
        | { deps?: unknown[]; cleanup?: () => void }
        | undefined;
      const changed =
        !prior ||
        !deps ||
        !prior.deps ||
        deps.length !== prior.deps.length ||
        deps.some((dep, i) => !Object.is(dep, prior.deps![i]));
      if (changed) {
        hooks.values[index] = { deps, cleanup: prior?.cleanup };
        hooks.effects.push({ fn, cleanup: prior?.cleanup, index });
      }
    },
  };
});

vi.mock("./ConfirmDialog", async (original) => ({
  ...(await original<typeof import("./ConfirmDialog")>()),
  useConfirmDialog: () => [null, vi.fn(async () => true)] as const,
}));

function resetHooks(mode: "direct" | "ssr" = "direct") {
  for (const cleanup of hooks.cleanups) cleanup();
  hooks.values = [];
  hooks.cursor = 0;
  hooks.effects = [];
  hooks.cleanups = [];
  hooks.mode = mode;
}

function flushEffects() {
  const pending = hooks.effects.splice(0);
  for (const effect of pending) {
    effect.cleanup?.();
    const nextCleanup = effect.fn();
    if (typeof nextCleanup === "function") {
      const slot = hooks.values[effect.index] as { cleanup?: () => void };
      if (slot) slot.cleanup = nextCleanup;
      hooks.cleanups.push(nextCleanup);
    }
  }
}

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}

afterEach(() => {
  resetHooks("direct");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sampleProfile = {
  displayName: "Ada Lin",
  githubLogin: "adalin",
  aliasesText: "",
  headline: { "zh-TW": "後端工程師", en: "Backend engineer" } as LocalizedText,
  bio: { "zh-TW": "維護核心工具", en: "Maintains core tools" } as LocalizedText,
  greeting: { "zh-TW": "你好", en: "Hello" } as LocalizedText,
};

function makeRepo(slug: string, confirmed = true): GuidedRepository {
  const proposal = {
    role: { "zh-TW": "維護者", en: "Maintainer" } as LocalizedText,
    summary: {
      "zh-TW": `維護 ${slug}`,
      en: `Maintained ${slug}`,
    } as LocalizedText,
    claims: [
      {
        id: `claim_${slug.replace("/", "_")}`,
        kind: "responsibility" as const,
        statement: {
          "zh-TW": `負責 ${slug} 核心功能`,
          en: `Owned core work in ${slug}`,
        } as LocalizedText,
      },
    ],
  };
  return {
    metadata: {
      slug,
      name: slug.split("/")[1],
      description: null,
      primary_language: "TypeScript",
      default_branch: "main",
      is_fork: false,
      is_archived: false,
      updated_at: null,
      html_url: `https://github.com/${slug}`,
    },
    ref: null,
    include: [],
    exclude: [],
    selected: true,
    confirmedSelectionFingerprint: "fp",
    analysisStatus: "complete",
    analysis: null,
    ownerStatement: "I built and maintained it.",
    proposal,
    proposalSource: "manual",
    previousContribution: null,
    confirmedContribution: confirmed
      ? { ...proposal, evidence_class: "OWNER_ASSERTION" }
      : null,
  };
}

function baseGuidedProps(
  overrides: Partial<GuidedOnboardingViewProps> = {},
): GuidedOnboardingViewProps {
  return {
    locale: "zh-TW",
    draft: "version: 1\nprofile:\n  display_name: Ada Lin\n",
    cardPreview: null,
    validation: { valid: true, errors: [], warnings: [] },
    onOpenPublication: vi.fn(),
    state: {
      ...initialGuidedOnboardingState(false, "zh-TW"),
      step: "profile",
      selectionConfirmed: true,
      profile: sampleProfile,
      repositories: [makeRepo("adalin/alpha", true)],
    },
    busy: false,
    errorCode: "",
    analysisSelection: null,
    analysisSelectionPending: false,
    onAction: vi.fn(),
    onDiscover: vi.fn(),
    onResolve: vi.fn(),
    onAnalyze: vi.fn(),
    onRefreshAnalysisSelection: vi.fn(),
    onSuggestContribution: vi.fn(),
    onCreateDraft: vi.fn(),
    onCopyDraft: vi.fn(),
    onDownloadDraft: vi.fn(),
    ...overrides,
  };
}

function makeFaqEntry(
  id: string,
  topic: string | null,
  extra: Partial<FaqEntry> = {},
): FaqEntry {
  return {
    entry_id: id,
    bundle_id: "bundle-1",
    question: `Q ${id}`,
    variants: [],
    topic,
    claim_kind: "context",
    answer_markdown: `Answer for ${id}`,
    citations: [{ title: "README.md", url: "https://github.com/adalin/alpha" }],
    dropped_segments: [],
    no_match_reason: null,
    coverage_status: "answered",
    review_state: "pending",
    needs_reconfirmation: false,
    error_code: null,
    revision: 2,
    ...extra,
  };
}

describe("Stage D Part 1: profile straight to preview and share", () => {
  it.each([
    ["zh-TW", "自訂名片角色（選填）", "5 組提示詞", "製作或更換角色"],
    ["zh-CN", "自订名片角色（选填）", "5 组提示词", "制作或更换角色"],
    [
      "en",
      "Customize your card character (optional)",
      "5 example prompts",
      "Create or change character",
    ],
  ] as const)(
    "offers prompt examples before profile confirmation in %s",
    (locale, title, examples, upload) => {
      resetHooks("ssr");
      const html = renderToStaticMarkup(
        <GuidedOnboardingView {...baseGuidedProps({ locale })} />,
      );
      const panel = html.match(
        /<details class="character-prompt">([\s\S]*?)<\/details>/,
      )?.[1];
      const trigger = panel?.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)?.[1];
      expect(trigger).toContain(title);
      expect(trigger).toContain(examples);
      expect(html.indexOf(title)).toBeLessThan(
        html.indexOf('id="guided-profile-display-name"'),
      );
      expect(panel).toContain(upload);
      expect(panel).not.toContain("下方上傳");
      expect(panel?.match(/<option /g)).toHaveLength(5);
    },
  );

  it("restores a stored legacy review step as profile with unconfirmed profile", () => {
    const profileState: GuidedOnboardingState = {
      ...initialGuidedOnboardingState(false, "zh-TW"),
      step: "profile",
      selectionConfirmed: true,
      profile: sampleProfile,
      profileConfirmed: true,
      repositories: [makeRepo("adalin/alpha", true)],
    };
    const serialized = JSON.parse(serializeGuidedOnboarding(profileState));
    serialized.step = "review";
    const restored = parseGuidedOnboarding(JSON.stringify(serialized));
    expect(restored).not.toBeNull();
    expect(restored!.step).toBe("profile");
    expect(restored!.profileConfirmed).toBe(false);
    expect(onboardingProgress(restored!).total).toBe(5);
    expect(onboardingProgress({ ...restored!, route: "manual" }).total).toBe(3);
  });

  it("blocks profile confirmation with project names and Go back to contributions when a contribution is missing or incomplete", () => {
    resetHooks("ssr");
    const incompleteState: GuidedOnboardingState = {
      ...initialGuidedOnboardingState(false, "zh-TW"),
      step: "profile",
      selectionConfirmed: true,
      profile: sampleProfile,
      repositories: [
        makeRepo("adalin/alpha", true),
        makeRepo("adalin/beta", false),
        {
          ...makeRepo("adalin/gamma", true),
          confirmedContribution: {
            ...makeRepo("adalin/gamma", true).confirmedContribution!,
            summary: { "zh-TW": "只有中文", en: "" } as LocalizedText,
          },
        },
      ],
    };
    const htmlZh = renderToStaticMarkup(
      <GuidedOnboardingView
        {...baseGuidedProps({ locale: "zh-TW", state: incompleteState })}
      />,
    );
    expect(htmlZh).toContain("adalin/beta");
    expect(htmlZh).toContain("adalin/gamma");
    expect(htmlZh).not.toContain("adalin/alpha、");
    expect(htmlZh).toContain(">回去確認貢獻</button>");
    expect(htmlZh).toMatch(
      /<button[^>]*aria-describedby="guided-profile-incomplete-contributions"[^>]*disabled=""[^>]*>確認資料，看名片<\/button>/,
    );

    const htmlEn = renderToStaticMarkup(
      <GuidedOnboardingView
        {...baseGuidedProps({ locale: "en", state: incompleteState })}
      />,
    );
    expect(htmlEn).toContain("Go back to contributions");
    expect(htmlEn).toContain("adalin/beta, adalin/gamma");
    expect(htmlEn).toMatch(
      /<button[^>]*disabled=""[^>]*>Confirm and see my card<\/button>/,
    );

    // Clicking "Go back to contributions" dispatches GO_BACK -> contributions.
    resetHooks("direct");
    const onAction = vi.fn();
    const tree = GuidedOnboardingView(
      baseGuidedProps({ locale: "en", state: incompleteState, onAction }),
    );
    const stepEl = elements(tree).find(
      (node) =>
        typeof node.type === "function" && node.type.name === "ProfileStep",
    )!;
    const body = (stepEl.type as (p: unknown) => ReactNode)(stepEl.props);
    const backBtn = elements(body).find(
      (node) =>
        node.type === "button" &&
        node.props.children === "Go back to contributions",
    )!;
    (backBtn.props.onClick as () => void)();
    expect(onAction).toHaveBeenCalledWith({ type: "GO_BACK" });
    expect(
      guidedOnboardingReducer(incompleteState, { type: "GO_BACK" }).step,
    ).toBe("contributions");
  });

  it("renders draft page with closed overview and YAML disclosures, Preview & share, and Edit content going to profile then contributions", () => {
    resetHooks("ssr");
    const draftState: GuidedOnboardingState = {
      ...initialGuidedOnboardingState(false, "zh-TW"),
      step: "draft",
      selectionConfirmed: true,
      profileConfirmed: true,
      profile: sampleProfile,
      repositories: [makeRepo("adalin/alpha", true)],
    };
    const html = renderToStaticMarkup(
      <GuidedOnboardingView
        {...baseGuidedProps({ locale: "zh-TW", state: draftState })}
      />,
    );
    expect(html).toContain(">預覽與分享</button>");
    expect(html).toContain(">修改內容</button>");
    expect(html).not.toContain("下一步：預覽與分享");
    // Both overview and YAML disclosures exist and are closed by default.
    expect(html).toContain("<summary>檢視已確認內容</summary>");
    expect(html).toContain("後端工程師");
    expect(html).toContain("Backend engineer");
    expect(html).toContain("維護 adalin/alpha");
    expect(html).toContain("Maintained adalin/alpha");
    expect(html).toContain("負責 adalin/alpha 核心功能");
    expect(html).toContain("Owned core work in adalin/alpha");
    expect(html).toContain("進階：查看與備份設定檔");
    expect(html).toContain('class="p7-draft-yaml px-field"');
    expect(html).not.toContain("<details open");

    // Edit content uses GO_BACK: draft -> profile -> contributions.
    const backToProfile = guidedOnboardingReducer(draftState, {
      type: "GO_BACK",
    });
    expect(backToProfile.step).toBe("profile");
    expect(backToProfile.profileConfirmed).toBe(false);
    const backToContributions = guidedOnboardingReducer(backToProfile, {
      type: "GO_BACK",
    });
    expect(backToContributions.step).toBe("contributions");
  });

  async function mountAdminOnProfile(
    draftHandler: (init?: RequestInit) => Promise<Response>,
  ) {
    resetHooks("direct");
    const initialState: GuidedOnboardingState = {
      ...initialGuidedOnboardingState(false, "zh-TW"),
      step: "profile",
      selectionConfirmed: true,
      profile: sampleProfile,
      repositories: [makeRepo("adalin/alpha", true)],
    };
    const storage = new Map<string, string>([
      ["reponpc.guided-onboarding.v1", serializeGuidedOnboarding(initialState)],
    ]);
    vi.stubGlobal("window", {
      location: { hash: "", pathname: "/admin", search: "" },
      history: { replaceState: vi.fn() },
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
      setTimeout,
      clearTimeout,
    });
    const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": "application/json" },
        });
      if (path === "/api/admin/auth/methods") {
        return json({ mode: "password", password: { available: true } });
      }
      if (path === "/api/admin/session/resume") {
        return json({ csrf_token: "csrf-token" });
      }
      if (path === "/api/admin/portfolio") {
        return json({ content: "", sprite_base64: null, revision: null });
      }
      if (path === "/api/admin/index/status") {
        return json({});
      }
      if (path === "/api/admin/analysis-selection") {
        return json({
          eligible: false,
          reason: "CHAT_MODEL_NOT_SELECTED",
          selection: {
            generation: 1,
            chat_profile_id: null,
            embedding_profile_id: null,
          },
          chat: {},
          embedding: {},
        });
      }
      if (path === "/api/admin/onboarding/draft") {
        return draftHandler(init);
      }
      if (path === "/api/admin/config/preview") {
        return json({ cards: {}, profile: {}, repositories: [] });
      }
      if (path === "/api/admin/onboarding/analysis-batches/active") {
        return json({ error: { code: "NOT_FOUND" } }, 404);
      }
      return json({
        items: [],
        connections: [],
        profiles: [],
        eligible: false,
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const render = () => {
      hooks.cursor = 0;
      const tree = AdminPage({ locale: "zh-TW" });
      flushEffects();
      return elements(tree);
    };
    const workspace = () =>
      render().find((node) => node.type === AdminWorkspace)!;
    const guided = () =>
      (workspace().props.guidedView as ReactElement<GuidedOnboardingViewProps>)
        .props;
    await vi.waitFor(() => {
      expect(workspace()).toBeDefined();
      expect(guided().state.step).toBe("profile");
      expect(
        fetchMock.mock.calls.some(([p]) => p === "/api/admin/portfolio"),
      ).toBe(true);
    });
    await new Promise((r) => setTimeout(r, 10));
    render();
    return { render, workspace, guided, fetchMock };
  }

  it("one click on profile confirms, creates draft with no disk write/model, and opens Preview & share", async () => {
    const app = await mountAdminOnProfile(
      async () =>
        new Response(
          JSON.stringify({
            content: "version: 1\nprofile:\n  display_name: Ada Lin\n",
            validation: { valid: true, errors: [], warnings: [] },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    app.guided().onCreateDraft();
    await vi.waitFor(() => {
      expect(app.workspace().props.workspaceMode).toBe("publish");
    });
    expect(app.guided().state.step).toBe("draft");
    expect(app.guided().state.profileConfirmed).toBe(true);
    expect(app.guided().draft).toContain("Ada Lin");
    const paths = app.fetchMock.mock.calls.map(([p, init]) => [
      p,
      (init as RequestInit | undefined)?.method ?? "GET",
    ]);
    expect(paths).toContainEqual(["/api/admin/onboarding/draft", "POST"]);
    expect(paths).not.toContainEqual(["/api/admin/portfolio", "PUT"]);
    expect(paths).not.toContainEqual(["/api/admin/portfolio/prepare", "POST"]);
  });

  it("stays on profile step on draft failure with error and field target, nothing lost, and retry works", async () => {
    let attempt = 0;
    const app = await mountAdminOnProfile(async () => {
      attempt += 1;
      if (attempt === 1) {
        return new Response(
          JSON.stringify({
            error: {
              code: "VALIDATION_ERROR",
              details: {
                fields: [{ path: "profile.display_name", code: "required" }],
              },
            },
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          content: "version: 1\nprofile:\n  display_name: Ada Lin\n",
          validation: { valid: true, errors: [], warnings: [] },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    app.guided().onCreateDraft();
    await vi.waitFor(() => {
      expect(app.guided().errorCode).toBe("VALIDATION_ERROR");
      expect(app.guided().busy).toBe(false);
    });
    expect(app.guided().state.step).toBe("profile");
    expect(app.guided().state.profile.displayName).toBe("Ada Lin");
    expect(app.guided().errorFields).toEqual([
      { path: "profile.display_name", code: "required" },
    ]);
    expect(app.workspace().props.workspaceMode).toBe("guided");

    // Retrying works on the next click.
    app.guided().onCreateDraft();
    await vi.waitFor(() => {
      expect(app.workspace().props.workspaceMode).toBe("publish");
    });
    expect(app.guided().state.step).toBe("draft");
  });

  it("ignores a stale createGuidedDraft result when the owner edits or leaves while it runs", async () => {
    let resolveDraft!: (response: Response) => void;
    const app = await mountAdminOnProfile(
      () =>
        new Promise<Response>((resolve) => {
          resolveDraft = resolve;
        }),
    );
    app.guided().onCreateDraft();
    await vi.waitFor(() => expect(resolveDraft).toBeDefined());

    // Owner edits the profile while draft creation is still in flight.
    app.guided().onAction({
      type: "SET_PROFILE",
      profile: { ...sampleProfile, displayName: "Updated Name" },
    });
    // Also simulate owner switching to maintenance tab.
    (app.workspace().props.onWorkspaceModeChange as (mode: string) => void)(
      "maintenance",
    );
    expect(app.workspace().props.workspaceMode).toBe("maintenance");

    resolveDraft(
      new Response(
        JSON.stringify({
          content: "stale draft content",
          validation: { valid: true, errors: [], warnings: [] },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(app.workspace().props.workspaceMode).toBe("maintenance");
    expect(app.guided().state.step).toBe("profile");
    expect(app.guided().state.profile.displayName).toBe("Updated Name");
    expect(app.guided().draft).toBe("");
  });
});

describe("Stage D Part 2: auto preview, single primary button, and single-source labels", () => {
  it("runs automatic preview once per content/sprite/language change, ignores stale results, shows card before text, and retries on error", async () => {
    resetHooks("direct");
    const resolvers: Array<{
      path: string;
      resolve: (value: unknown) => void;
      reject: (reason: unknown) => void;
    }> = [];
    const request = vi.fn((path: string): Promise<unknown> => {
      if (path.startsWith("/api/admin/portfolio/preview")) {
        return new Promise<unknown>((resolve, reject) => {
          resolvers.push({
            path,
            resolve,
            reject,
          });
        });
      }
      if (path === "/api/admin/portfolio/status") {
        return Promise.resolve({
          state: "idle",
          index_ready: false,
          draft_changed: false,
          error_code: null,
          retry_at: null,
          revision: null,
          active_bundle_id: null,
        });
      }
      return Promise.resolve({
        pages_url: null,
        configured: false,
        verified: false,
        verified_at: null,
        verified_content_sha256: null,
      });
    }) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;
    const input = {
      locale: "zh-TW" as const,
      locales: {
        default: "zh-TW" as const,
        supported: ["zh-TW", "en"] as LanguageTag[],
      },
      content: "draft-v1",
      spriteBase64: null as string | null,
      revision: "rev-1",
      initialAccount: "adalin",
      selection: null,
      request,
      onStored: vi.fn(),
      onCreateDraft: vi.fn(),
      onOpenCharacter: vi.fn(),
      repositories: ["adalin/alpha"],
      onAddClaim: vi.fn(),
    };
    const render = () => {
      hooks.cursor = 0;
      const tree = LocalPublishingWorkspace(input);
      flushEffects();
      return tree;
    };

    render();
    expect(resolvers).toHaveLength(1);
    expect(resolvers[0].path).toBe("/api/admin/portfolio/preview?locale=zh-TW");

    // Revision-only change does not re-trigger preview.
    input.revision = "rev-2";
    render();
    expect(resolvers).toHaveLength(1);

    // Changing content triggers one new preview request; stale first answer is ignored.
    input.content = "draft-v2";
    render();
    expect(resolvers).toHaveLength(2);
    resolvers[0].resolve({
      profile: {
        "zh-TW": {
          display_name: "Stale Name",
          headline: "Stale",
          bio: "",
          greeting: "",
        },
      },
      repositories: [],
      cards: { "light-zh-TW": { png_base64: "stale" } },
    });
    await Promise.resolve();
    resolvers[1].resolve({
      profile: {
        "zh-TW": {
          display_name: "Fresh Name",
          headline: "Fresh headline",
          bio: "",
          greeting: "Hi",
        },
      },
      repositories: [
        {
          slug: "adalin/alpha",
          role: { "zh-TW": "維護者", en: "Maintainer" },
          summary: { "zh-TW": "專案摘要", en: "Summary" },
          claims: [],
        },
      ],
      cards: { "light-zh-TW": { png_base64: "fresh-card" } },
      character: {
        mode: "builtin",
        revision: 1,
        png_base64: "draft-character",
      },
    });
    await Promise.resolve();
    const afterSuccess = render();
    const section = elements(afterSuccess).find(
      (n) => n.props["aria-labelledby"] === "local-publication-heading",
    )!;
    const sectionNodes = elements(section);
    const cardIdx = sectionNodes.findIndex(
      (n) => n.props.pngBase64 === "fresh-card",
    );
    const textIdx = sectionNodes.findIndex(
      (n) => n.type === "h3" && n.props.children === "Fresh Name",
    );
    expect(cardIdx).toBeGreaterThan(-1);
    expect(textIdx).toBeGreaterThan(cardIdx);
    const changeIdx = sectionNodes.findIndex(
      (n) => n.type === "button" && n.props.children === "製作或更換角色",
    );
    expect(changeIdx).toBeGreaterThan(cardIdx);
    expect(changeIdx).toBeLessThan(textIdx);
    expect(sectionNodes.some((n) => n.props.children === "內建角色")).toBe(
      true,
    );
    const change = sectionNodes[changeIdx];
    expect(change.props.disabled).toBe(false);
    (change.props.onClick as () => void)();
    expect(input.onOpenCharacter).toHaveBeenCalledOnce();
    expect(
      sectionNodes.some(
        (n) => n.type === "h3" && n.props.children === "Stale Name",
      ),
    ).toBe(false);

    // Language change triggers preview; failure shows error + Retry preview button.
    const select = elements(afterSuccess).find(
      (n) => n.props.id === "publication-content-language",
    )!;
    (select.props.onChange as (e: unknown) => void)({
      target: { value: "en" },
    });
    render();
    expect(resolvers).toHaveLength(3);
    expect(resolvers[2].path).toBe("/api/admin/portfolio/preview?locale=en");
    resolvers[2].reject(new Error("SERVICE_NOT_READY"));
    await vi.waitFor(() => {
      const retryBtn = elements(render()).find(
        (n) => n.type === "button" && n.props.children === "重新預覽",
      );
      expect(retryBtn).toBeDefined();
      expect(retryBtn!.props.disabled).toBe(false);
    });
    const retryBtn = elements(render()).find(
      (n) => n.type === "button" && n.props.children === "重新預覽",
    )!;
    (retryBtn.props.onClick as () => void)();
    render();
    expect(resolvers).toHaveLength(4);
  });

  it("keeps strictly one primary-looking button in section 1 with or without content, and derives labels from one source", () => {
    resetHooks("ssr");
    for (const content of ["draft", ""]) {
      const html = renderToStaticMarkup(
        <LocalPublishingWorkspace
          locale="zh-TW"
          content={content}
          spriteBase64={null}
          revision={null}
          initialAccount="adalin"
          selection={null}
          request={vi.fn()}
          onStored={vi.fn()}
          onCreateDraft={vi.fn()}
          repositories={[]}
          onAddClaim={vi.fn()}
        />,
      );
      const section = html.match(
        /<section class="publication-local px-panel"[\s\S]*?<\/section>/,
      )![0];
      expect(section.match(/px-button--primary/g)).toHaveLength(1);
      expect(section).not.toContain("取消準備");
      expect(html).toContain("預覽與 README 的語言");
      expect(section).toContain(
        "會把草稿存在這台電腦，再用你選的 AI 整理專案，讓 NPC 能回答問題。雲端 AI 可能收費。還不會上傳到 GitHub。",
      );
    }
    expect(prepareNpcLabel("zh-TW", false)).toBe("儲存並準備 NPC");
    expect(prepareNpcLabel("zh-TW", true)).toBe("儲存並更新 NPC");
    expect(prepareNpcLabel("en", false)).toBe("Save and prepare NPC");
    expect(prepareNpcLabel("en", true)).toBe("Save and update NPC");
    expect(saveDraftOnlyLabel("zh-TW")).toBe("只儲存草稿");
    expect(saveDraftOnlyLabel("en")).toBe("Save draft only");
    expect(pagesDownloadLabel("zh-TW", true)).toBe("儲存網址並下載網站 ZIP");
    expect(pagesDownloadLabel("zh-TW", false)).toBe("下載網站 ZIP 檔");
  });
});

describe("Stage D Part 3: all-language visitor questions", () => {
  it("orders derived languages after their source only when the source is also in the site set", () => {
    expect(faqGenerationOrder(["zh-TW", "zh-CN", "en"])).toEqual([
      "zh-TW",
      "en",
      "zh-CN",
    ]);
    expect(faqGenerationOrder(["zh-CN", "zh-TW", "en"])).toEqual([
      "zh-CN",
      "en",
      "zh-TW",
    ]);
    expect(faqGenerationOrder(["zh-CN", "en"])).toEqual(["zh-CN", "en"]);
  });

  it("runs derived language after source, keeps approved untouched, reports partial failure and resumes missing only", async () => {
    const calls: string[] = [];
    let failSecond = true;
    const generated = new Set<string>();
    const request = vi.fn(
      async (path: string, init?: RequestInit): Promise<unknown> => {
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        calls.push(
          path === "/api/admin/portfolio/faq/check"
            ? `check:${body.locale}`
            : path,
        );
        if (path === "/api/admin/portfolio/faq/check") {
          const lang = body.locale as string;
          return {
            locale: lang,
            bundle_id: "bundle-1",
            entries: [
              makeFaqEntry(`${lang}-approved`, "project:adalin/alpha", {
                review_state: "approved",
              }),
              makeFaqEntry(`${lang}-missing`, "project:adalin/beta", {
                answer_markdown: generated.has(`${lang}-missing`)
                  ? "done"
                  : null,
              }),
              makeFaqEntry(`${lang}-tech`, "technologies", {
                citations: generated.has(`${lang}-tech`)
                  ? [
                      {
                        title: "README",
                        url: "https://github.com/adalin/alpha",
                      },
                    ]
                  : [],
              }),
            ],
          };
        }
        const id = path.split("/")[5];
        if (id === "zh-TW-tech" && failSecond) {
          failSecond = false;
          throw new Error("MODEL_UNAVAILABLE");
        }
        generated.add(id);
        return {};
      },
    ) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;
    const progress = vi.fn();
    await expect(
      generateVisitorAnswersForLanguages(
        request,
        ["zh-TW", "zh-CN", "en"],
        ["adalin/alpha", "adalin/beta"],
        progress,
        () => true,
      ),
    ).rejects.toMatchObject({
      language: "zh-TW",
      remainingInLanguage: 1,
      remainingLanguages: 2,
    });
    // zh-TW-approved was skipped; zh-TW-missing succeeded and stays; zh-CN did not run yet.
    expect(calls).toEqual([
      "check:zh-TW",
      "/api/admin/portfolio/faq/zh-TW-missing/regenerate",
      "/api/admin/portfolio/faq/zh-TW-tech/regenerate",
    ]);

    // Pressing again continues with what is still missing and finishes in derived-last order.
    calls.length = 0;
    await generateVisitorAnswersForLanguages(
      request,
      ["zh-TW", "zh-CN", "en"],
      ["adalin/alpha", "adalin/beta"],
      progress,
      () => true,
    );
    expect(calls).toEqual([
      "check:zh-TW",
      "/api/admin/portfolio/faq/zh-TW-tech/regenerate",
      "check:en",
      "/api/admin/portfolio/faq/en-missing/regenerate",
      "/api/admin/portfolio/faq/en-tech/regenerate",
      "check:zh-CN",
      "/api/admin/portfolio/faq/zh-CN-missing/regenerate",
      "/api/admin/portfolio/faq/zh-CN-tech/regenerate",
    ]);
  });

  it("approves across languages with each entry's own revision and reloads all groups on halfway failure", async () => {
    const revCalls: Array<[string, number]> = [];
    const request = vi.fn(
      async (path: string, init?: RequestInit): Promise<unknown> => {
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        if (path.endsWith("/review")) {
          revCalls.push([path, body.revision]);
          if (path.includes("en-a")) throw new Error("FAQ_CONFLICT");
          return {};
        }
        return {};
      },
    ) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;
    await expect(
      approveVisitorAnswers(request, [
        makeFaqEntry("tw-a", "project:adalin/alpha", { revision: 4 }),
        makeFaqEntry("en-a", "project:adalin/alpha", { revision: 9 }),
      ]),
    ).rejects.toMatchObject({ approved: 1, total: 2 });
    expect(revCalls).toEqual([
      ["/api/admin/portfolio/faq/tw-a/review", 4],
      ["/api/admin/portfolio/faq/en-a/review", 9],
    ]);

    // Component groups every site language under its own endonym and reloads all groups on halfway failure.
    resetHooks("direct");
    const reloadLocales: string[] = [];
    const stepRequest = vi.fn(async (path: string): Promise<unknown> => {
      if (path.startsWith("/api/admin/portfolio/faq?locale=")) {
        const lang = path.split("locale=")[1];
        reloadLocales.push(lang);
        return {
          locale: lang,
          bundle_id: "bundle-1",
          entries: [
            makeFaqEntry(`${lang}-a`, "project:adalin/alpha", {
              question: `${lang} question`,
              revision: lang === "zh-TW" ? 5 : 8,
            }),
          ],
        };
      }
      if (path.includes("en-a/review")) throw new Error("FAQ_CONFLICT");
      return {};
    }) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;
    const render = () => {
      hooks.cursor = 0;
      const tree = VisitorQuestionsStep({
        locale: "zh-TW",
        siteLanguages: ["zh-TW", "en"],
        request: stepRequest,
        repositories: ["adalin/alpha"],
        bundleId: "bundle-1",
      });
      flushEffects();
      return tree;
    };
    render();
    let loadedTree!: ReactNode;
    await vi.waitFor(() => {
      loadedTree = render();
      expect(
        elements(loadedTree).some(
          (n) => n.type === "button" && n.props.children === "核准勾選的 2 題",
        ),
      ).toBe(true);
    });
    const html = renderToStaticMarkup(loadedTree);
    expect(html).toContain(">繁體中文</h3>");
    expect(html).toContain(">English</h3>");
    expect(html).toContain("<summary>看回答</summary>");
    expect(html).toContain("核准勾選的 2 題");

    reloadLocales.length = 0;
    const approveBtn = elements(loadedTree).find(
      (n) => n.type === "button" && n.props.children === "核准勾選的 2 題",
    )!;
    (approveBtn.props.onClick as () => void)();
    await vi.waitFor(() => {
      const status = elements(render()).find((n) => n.props.role === "status");
      expect(String(status?.props.children)).toContain("已核准 1 題");
    });
    expect(reloadLocales).toEqual(["zh-TW", "en"]);
    const afterFail = render();
    const status = elements(afterFail).find((n) => n.props.role === "status")!;
    expect(String(status.props.children)).toContain("1 題未核准成功");
  });

  it.each(["zh-TW", "en"] as const)(
    "reports which languages failed to reload after partial approval failure and lets the owner retry in %s",
    async (locale) => {
      const zh = locale === "zh-TW";
      resetHooks("direct");
      let enLoadCount = 0;
      let zhLoadCount = 0;
      let enReloadFailures = 2;
      const reloadCalls: string[] = [];
      const stepRequest = vi.fn(async (path: string): Promise<unknown> => {
        if (path.startsWith("/api/admin/portfolio/faq?locale=")) {
          const lang = path.split("locale=")[1];
          reloadCalls.push(lang);
          if (lang === "en") {
            enLoadCount += 1;
            if (enLoadCount > 1 && enReloadFailures > 0) {
              enReloadFailures -= 1;
              throw new Error("SERVICE_NOT_READY");
            }
          } else if (lang === "zh-TW") {
            zhLoadCount += 1;
          }
          return {
            locale: lang,
            bundle_id: "bundle-1",
            entries: [
              makeFaqEntry(`${lang}-a`, "project:adalin/alpha", {
                question: `${lang} question`,
                review_state:
                  lang === "zh-TW" && zhLoadCount > 1 ? "approved" : "pending",
                revision: lang === "zh-TW" ? 6 : 9,
              }),
            ],
          };
        }
        if (path.includes("en-a/review")) throw new Error("FAQ_CONFLICT");
        return {};
      }) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;
      const onApprovedCountChange = vi.fn();
      const render = () => {
        hooks.cursor = 0;
        const tree = VisitorQuestionsStep({
          locale,
          siteLanguages: ["zh-TW", "en"],
          request: stepRequest,
          repositories: ["adalin/alpha"],
          bundleId: "bundle-1",
          onApprovedCountChange,
        });
        flushEffects();
        return tree;
      };

      render();
      const approveLabel = zh ? "核准勾選的 2 題" : "Approve 2 selected";
      let loadedTree!: ReactNode;
      await vi.waitFor(() => {
        loadedTree = render();
        expect(
          elements(loadedTree).some(
            (n) => n.type === "button" && n.props.children === approveLabel,
          ),
        ).toBe(true);
      });
      expect(onApprovedCountChange).toHaveBeenLastCalledWith(0);

      const approveBtn = elements(loadedTree).find(
        (n) => n.type === "button" && n.props.children === approveLabel,
      )!;
      (approveBtn.props.onClick as () => void)();

      await vi.waitFor(() => {
        const status = elements(render()).find(
          (n) => n.props.role === "status",
        );
        expect(String(status?.props.children)).toContain("English");
      });
      const failedTree = render();
      const statusText = String(
        elements(failedTree).find((n) => n.props.role === "status")?.props
          .children,
      );
      expect(statusText).toContain(zh ? "已核准 1 題" : "Approved 1");
      expect(statusText).toContain(
        zh ? "重新讀取以下語言失敗：English" : "Failed to reload: English",
      );
      expect(statusText).not.toContain(
        zh ? "已重新載入所有語言" : "Reloaded every language",
      );
      expect(onApprovedCountChange).toHaveBeenLastCalledWith(null);

      // Failed language shows its own alert, disables stale checkboxes, and offers retry.
      const enGroup = elements(failedTree).find(
        (n) => n.props["aria-labelledby"] === "visitor-questions-lang-en",
      )!;
      const enAlert = elements(enGroup).find((n) => n.props.role === "alert");
      expect(enAlert).toBeDefined();
      const enCheckbox = elements(enGroup).find(
        (n) => n.type === "input" && n.props.type === "checkbox",
      )!;
      expect(enCheckbox.props.disabled).toBe(true);
      const retryLabel = zh ? "重新讀取 English" : "Retry loading English";
      const retryBtn = elements(enGroup).find(
        (n) => n.type === "button" && n.props.children === retryLabel,
      )!;
      expect(retryBtn).toBeDefined();

      // First retry fails again, keeping the alert and retrying only English.
      reloadCalls.length = 0;
      (retryBtn.props.onClick as () => void)();
      await vi.waitFor(() => {
        const notice = String(
          elements(render()).find((n) => n.props.role === "status")?.props
            .children,
        );
        expect(notice).toContain(
          zh
            ? "重新讀取以下語言仍失敗：English"
            : "Still unable to reload: English",
        );
      });
      expect(reloadCalls).toEqual(["en"]);

      // Second retry succeeds, clearing the alert and updating approved count.
      reloadCalls.length = 0;
      const retryBtn2 = elements(render()).find(
        (n) => n.type === "button" && n.props.children === retryLabel,
      )!;
      (retryBtn2.props.onClick as () => void)();
      await vi.waitFor(() => {
        const notice = String(
          elements(render()).find((n) => n.props.role === "status")?.props
            .children,
        );
        expect(notice).toContain(
          zh ? "已重新讀取 English" : "Reloaded English",
        );
      });
      expect(reloadCalls).toEqual(["en"]);
      const recovered = render();
      expect(
        elements(recovered).find((n) => n.props.role === "alert"),
      ).toBeUndefined();
      expect(onApprovedCountChange).toHaveBeenLastCalledWith(1);
    },
  );

  it("offers a retry-all action when multiple languages fail to reload after approval", async () => {
    resetHooks("direct");
    let failReloads = false;
    const reloadCalls: string[] = [];
    const stepRequest = vi.fn(async (path: string): Promise<unknown> => {
      if (path.startsWith("/api/admin/portfolio/faq?locale=")) {
        const lang = path.split("locale=")[1];
        reloadCalls.push(lang);
        if (failReloads) throw new Error("SERVICE_NOT_READY");
        return {
          locale: lang,
          bundle_id: "bundle-1",
          entries: [
            makeFaqEntry(`${lang}-a`, "project:adalin/alpha", {
              question: `${lang} question`,
              revision: 4,
            }),
          ],
        };
      }
      if (path.includes("zh-TW-a/review")) {
        failReloads = true;
        throw new Error("FAQ_CONFLICT");
      }
      return {};
    }) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;
    const render = () => {
      hooks.cursor = 0;
      const tree = VisitorQuestionsStep({
        locale: "zh-TW",
        siteLanguages: ["zh-TW", "en"],
        request: stepRequest,
        repositories: ["adalin/alpha"],
        bundleId: "bundle-1",
      });
      flushEffects();
      return tree;
    };

    render();
    let loadedTree!: ReactNode;
    await vi.waitFor(() => {
      loadedTree = render();
      expect(
        elements(loadedTree).some(
          (n) => n.type === "button" && n.props.children === "核准勾選的 2 題",
        ),
      ).toBe(true);
    });
    const approveBtn = elements(loadedTree).find(
      (n) => n.type === "button" && n.props.children === "核准勾選的 2 題",
    )!;
    (approveBtn.props.onClick as () => void)();

    await vi.waitFor(() => {
      const status = elements(render()).find((n) => n.props.role === "status");
      expect(String(status?.props.children)).toContain("繁體中文、English");
    });
    const failed = render();
    const statusText = String(
      elements(failed).find((n) => n.props.role === "status")?.props.children,
    );
    expect(statusText).not.toContain("已重新載入所有語言");
    const retryAllBtn = elements(failed).find(
      (n) => n.type === "button" && n.props.children === "重新讀取失敗的語言",
    )!;
    expect(retryAllBtn).toBeDefined();

    failReloads = false;
    reloadCalls.length = 0;
    (retryAllBtn.props.onClick as () => void)();
    await vi.waitFor(() => {
      expect(
        elements(render()).find((n) => n.props.role === "alert"),
      ).toBeUndefined();
    });
    expect(reloadCalls).toEqual(["zh-TW", "en"]);
  });
});

describe("Stage D Part 4: Pages save-then-download and root URL warning", () => {
  const unconfigured: PagesSharingState = {
    pages_url: null,
    configured: false,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };
  const configured: PagesSharingState = {
    pages_url: "https://adalin.github.io/portfolio/",
    configured: true,
    verified: false,
    verified_at: null,
    verified_content_sha256: null,
  };

  it("shows overwrite warning directly under field only for account-root URLs", () => {
    resetHooks("ssr");
    const rootHtml = renderToStaticMarkup(
      <PagesSharePanel
        locale="zh-TW"
        account="AdaLin"
        request={vi.fn()}
        observedState={unconfigured}
        onStateChange={vi.fn()}
        onOperationPendingChange={vi.fn()}
        npcPrepared
      />,
    );
    expect(rootHtml).toContain(
      "這個網址如果已經有你的網站，上傳會蓋掉它。請改用 https://adalin.github.io/portfolio/。",
    );

    const projectHtml = renderToStaticMarkup(
      <PagesSharePanel
        locale="zh-TW"
        account="AdaLin"
        request={vi.fn()}
        observedState={configured}
        onStateChange={vi.fn()}
        onOperationPendingChange={vi.fn()}
        npcPrepared
      />,
    );
    expect(projectHtml).not.toContain("上傳會蓋掉它");
    expect(projectHtml).not.toContain("pages-share-root-warning");
  });

  it("does not save on mount, downloads without PUT when already stored, and downloads nothing on failed save or bad URL", async () => {
    resetHooks("direct");
    const request = vi.fn(async (path: string) => {
      if (path === "/api/admin/sharing/pages") {
        throw new Error("SHARING_CONFIGURATION_INVALID");
      }
      return configured;
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const input = {
      locale: "zh-TW" as const,
      account: "adalin",
      request: request as <T>(p: string, o?: RequestInit) => Promise<T>,
      observedState: unconfigured,
      onStateChange: vi.fn(),
      onOperationPendingChange: vi.fn(),
      npcPrepared: true,
    };
    const render = () => {
      hooks.cursor = 0;
      const tree = PagesSharePanel(input);
      flushEffects();
      return elements(tree);
    };
    const initial = render();
    expect(request).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();

    // Failed save / bad URL: shows existing error, never fetches export.
    const urlInput = initial.find((n) => n.props.id === "pages-share-url")!;
    (urlInput.props.onChange as (e: unknown) => void)({
      target: { value: "https://github.com/adalin" },
    });
    const btn = render().find(
      (n) => n.props["data-testid"] === "pages-site-download",
    )!;
    (btn.props.onClick as () => void)();
    await vi.waitFor(() => {
      const alert = render().find((n) => n.props.role === "alert");
      expect(String(alert?.props.children)).toContain("Pages 網址無效");
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // Already stored URL: only downloads, no PUT, and shows message on export error.
    resetHooks("direct");
    request.mockClear();
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: { code: "SHARING_EXPORT_UNAVAILABLE" } }),
        {
          status: 503,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const storedInput = { ...input, observedState: configured };
    const renderStored = () => {
      hooks.cursor = 0;
      const tree = PagesSharePanel(storedInput);
      flushEffects();
      return elements(tree);
    };
    const storedBtn = renderStored().find(
      (n) => n.props["data-testid"] === "pages-site-download",
    )!;
    expect(storedBtn.props.children).toBe("下載網站 ZIP 檔");
    (storedBtn.props.onClick as () => void)();
    await vi.waitFor(() => {
      const alert = renderStored().find((n) => n.props.role === "alert");
      expect(String(alert?.props.children)).toContain("目前無法產生網站檔案");
    });
    expect(request).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/sharing/export",
      expect.objectContaining({
        credentials: "same-origin",
        cache: "no-store",
      }),
    );
  });
});
