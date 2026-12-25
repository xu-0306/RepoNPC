import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminPage, GUIDED_DRAFT_STORAGE_KEY } from "./AdminPage";
import { AdminWorkspace, type AdminWorkspaceProps } from "./AdminWorkspace";
import type { MaintenanceSetupProps } from "./MaintenanceSetup";
import type { MaintenanceStatus } from "./MaintenancePanel";
import type { LocalPublishingWorkspace } from "./LocalPublishingWorkspace";
import type { GuidedOnboardingViewProps } from "./guidedOnboarding";
import {
  guidedOnboardingReducer,
  initialGuidedOnboardingState,
  serializeGuidedOnboarding,
  type LocalizedText,
} from "./guidedOnboarding";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as Array<{
    fn: () => void | (() => void);
    cleanup?: () => void;
    index: number;
  }>,
  cleanups: [] as Array<() => void>,
  confirmResult: true,
  confirmMock: vi.fn(),
}));

vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  function state(initial: unknown) {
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
      const [value, set] = state(initial) as [unknown, (next: unknown) => void];
      return [
        value,
        (action: unknown) =>
          set((current: unknown) => reducer(current, action)),
      ];
    },
    useRef: (initial: unknown) => {
      const index = hooks.cursor++;
      if (!(index in hooks.values)) {
        hooks.values[index] = { current: initial };
      }
      return hooks.values[index];
    },
    useCallback: (callback: unknown, deps: unknown[]) =>
      memo(() => callback, deps),
    useMemo: (factory: () => unknown, deps: unknown[]) => memo(factory, deps),
    useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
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
  useConfirmDialog: () => [null, hooks.confirmMock] as const,
}));

function resetHooks() {
  for (const cleanup of hooks.cleanups) cleanup();
  hooks.values = [];
  hooks.cursor = 0;
  hooks.effects = [];
  hooks.cleanups = [];
  hooks.confirmResult = true;
  hooks.confirmMock = vi.fn(async () => hooks.confirmResult);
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
  resetHooks();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mountAdmin(options?: {
  locale?: "zh-TW" | "en";
  storedProgress?: string;
  storedDraft?: string;
  storage?: Map<string, string>;
  initialDraft?: string;
  initialRevision?: string | null;
  invalidLanguage?: boolean;
  indexStatus?: () => Record<string, unknown>;
  validateResponse?: Record<string, unknown>;
  onValidate?: (content: string) => Promise<Response> | Response;
  onCreateDraft?: (
    body: Record<string, unknown>,
  ) => Promise<Response> | Response;
}) {
  resetHooks();
  const locale = options?.locale ?? "zh-TW";
  const storage = options?.storage ?? new Map<string, string>();
  if (options?.storedProgress !== undefined)
    storage.set("reponpc.guided-onboarding.v1", options.storedProgress);
  if (options?.storedDraft !== undefined)
    storage.set(GUIDED_DRAFT_STORAGE_KEY, options.storedDraft);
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
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
    if (path === "/api/admin/auth/methods") {
      return json({ mode: "password", password: { available: true } });
    }
    if (path === "/api/admin/session/resume") {
      return json({ csrf_token: "csrf-token" });
    }
    if (path === "/api/admin/portfolio") {
      return json({
        content: options?.initialDraft ?? "",
        sprite_base64: null,
        revision:
          options?.initialRevision !== undefined
            ? options.initialRevision
            : options?.initialDraft
              ? "rev-1"
              : null,
      });
    }
    if (path === "/api/admin/index/status") {
      return json(
        options?.indexStatus?.() ?? {
          active_bundle_id: "20261210T171937Z-a1b2c3d4",
          previous_bundle_id: "20261209T080000Z-prev0001",
          pinned_bundle_id: null,
          last_checked_at: "2026-12-10T18:00:00Z",
        },
      );
    }
    if (path === "/api/admin/config/validate") {
      const parsedBody =
        typeof init?.body === "string"
          ? (JSON.parse(init.body) as { content?: string })
          : {};
      if (options?.onValidate) {
        return options.onValidate(parsedBody.content ?? "");
      }
      if (options?.invalidLanguage)
        return json(
          {
            error: {
              code: "CONFIG_INVALID",
              details: {
                fields: [{ path: "locales.supported.0", code: "value_error" }],
              },
            },
          },
          422,
        );
      return json(
        options?.validateResponse ?? { valid: true, errors: [], warnings: [] },
      );
    }
    if (path === "/api/admin/onboarding/draft") {
      const parsedBody =
        typeof init?.body === "string"
          ? (JSON.parse(init.body) as Record<string, unknown>)
          : {};
      if (options?.onCreateDraft) {
        return options.onCreateDraft(parsedBody);
      }
      return json({
        content:
          "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\n",
        validation: { valid: true, errors: [], warnings: [] },
      });
    }
    if (path === "/api/admin/config/preview") {
      return json({
        card: { title: "Owner", subtitle: "Builder", call_to_action: "Chat" },
        repositories: [],
      });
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
    if (path === "/api/admin/onboarding/analysis-batches/active") {
      return json({ error: { code: "NOT_FOUND" } }, 404);
    }
    return json({ items: [], connections: [], profiles: [] });
  });
  vi.stubGlobal("fetch", fetchMock);

  const render = () => {
    hooks.cursor = 0;
    const tree = AdminPage({ locale });
    flushEffects();
    return elements(tree);
  };
  const workspace = () =>
    render().find((node) => node.type === AdminWorkspace) as
      | ReactElement<AdminWorkspaceProps>
      | undefined;

  await vi.waitFor(() => {
    expect(workspace()).toBeDefined();
    expect(
      fetchMock.mock.calls.some(([path]) => path === "/api/admin/portfolio"),
    ).toBe(true);
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  render();
  return {
    render,
    storage,
    workspace: () => workspace()!.props,
    fetchMock,
  };
}

describe("AdminPage workspace integration regressions", () => {
  it("keeps retired shared role text even when supported fields still load", async () => {
    const progress = JSON.parse(
      serializeGuidedOnboarding(completeEnglishGuidedProgress()),
    );
    progress.sharedRole = { en: "Designer", es: "Diseñador" };
    const storedProgress = JSON.stringify(progress);
    const app = await mountAdmin({ storedProgress });
    expect(app.workspace().recoveryView).toBeTruthy();
    expect(app.storage.get("reponpc.guided-onboarding.v1")).toBe(
      storedProgress,
    );
  });

  it("preserves retired-language progress until a confirmed replacement", async () => {
    const key = "reponpc.guided-onboarding.v1";
    const storedProgress = JSON.stringify({
      version: 1,
      locales: { default: "es", supported: ["es", "en"] },
      profile: { headline: { es: "Mi proyecto", en: "My project" } },
    });
    const app = await mountAdmin({ storedProgress });
    const recovery = () =>
      elements(app.workspace().recoveryView).filter((n) => n.type === "button");
    expect(recovery()).toHaveLength(2);
    expect(app.storage.get(key)).toBe(storedProgress);
    hooks.confirmResult = false;
    await (recovery()[1].props.onClick as () => Promise<void>)();
    expect(recovery()).toHaveLength(2);
    expect(app.storage.get(key)).toBe(storedProgress);
    hooks.confirmResult = true;
    await (recovery()[1].props.onClick as () => Promise<void>)();
    expect(recovery()).toHaveLength(0);
    expect(JSON.parse(app.storage.get(key)!).locales.supported).not.toContain(
      "es",
    );
  });

  it("keeps an unsupported language config in the editor and explains how to fix it", async () => {
    const initialDraft = "locales: {default: es, supported: [es]}\n";
    const app = await mountAdmin({ initialDraft, invalidLanguage: true });
    expect(app.workspace().workspaceMode).toBe("advanced");
    expect(app.workspace().invalidLanguages).toBe(true);
    expect(app.workspace().draft).toBe(initialDraft);
    app.workspace().onWorkspaceModeChange?.("guided");
    expect(app.workspace().workspaceMode).toBe("advanced");
    expect(app.workspace().draft).toBe(initialDraft);
    app.workspace().onDraftChange("locales: {default: en, supported: [en]}");
    expect(app.workspace().invalidLanguages).toBe(false);
  });

  it("locks tab switching and logout during save-to-prepare handoff and releases once handoff completes", async () => {
    const app = await mountAdmin();
    app.workspace().onWorkspaceModeChange?.("publish");
    expect(app.workspace().workspaceMode).toBe("publish");

    const publish = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    expect(publish.props.onSavePendingChange).toBeTypeOf("function");

    // Start save-to-prepare handoff: tabs and logout must be locked.
    publish.props.onSavePendingChange?.(true);
    expect(app.workspace().navigationLocked).toBe(true);

    app.workspace().onWorkspaceModeChange?.("character");
    expect(app.workspace().workspaceMode).toBe("publish");

    app.workspace().onLogout();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(
      app.fetchMock.mock.calls.some(
        ([path, init]) =>
          path === "/api/admin/session" &&
          (init as RequestInit | undefined)?.method === "DELETE",
      ),
    ).toBe(false);

    // Complete handoff: navigation unlocks immediately.
    publish.props.onSavePendingChange?.(false);
    expect(app.workspace().navigationLocked).toBe(false);

    app.workspace().onWorkspaceModeChange?.("character");
    expect(app.workspace().workspaceMode).toBe("character");
  });

  it("explains blocked return from advanced YAML on the current page, protects the draft, and supports safe confirmed return", async () => {
    const app = await mountAdmin({
      initialDraft: "schema_version: 1\n# saved draft\n",
      validateResponse: { valid: true, errors: [], warnings: [] },
    });

    app.workspace().onWorkspaceModeChange?.("advanced");
    expect(app.workspace().workspaceMode).toBe("advanced");

    const edited = "schema_version: 1\n# manual edit\n";
    app.workspace().onDraftChange(edited);
    app.workspace().onValidate();
    await vi.waitFor(() => {
      expect(app.workspace().validation?.valid).toBe(true);
    });

    // Clicking Guided setup must stay on Advanced, keep the edited draft, and show reason + actions.
    app.workspace().onWorkspaceModeChange?.("guided");
    const afterBlocked = app.workspace();
    expect(afterBlocked.workspaceMode).toBe("advanced");
    expect(afterBlocked.draft).toBe(edited);
    expect(afterBlocked.blockedNotice).not.toBeNull();
    expect(afterBlocked.blockedNotice?.message).toContain(
      "無法安全回填到引導表單",
    );
    expect(afterBlocked.blockedNotice?.actions?.map((a) => a.label)).toEqual([
      "繼續編輯設定檔",
      "下載目前草稿（reponpc.yml）",
      "前往預覽與分享",
      "放棄未回填變更並回引導",
    ]);

    // Cancelling confirmation protects the draft and stays in Advanced.
    hooks.confirmResult = false;
    afterBlocked.blockedNotice?.actions?.[3].onClick();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(hooks.confirmMock).toHaveBeenCalledTimes(1);
    expect(app.workspace().workspaceMode).toBe("advanced");
    expect(app.workspace().draft).toBe(edited);

    // Confirming safe return restores the stored draft and switches to Guided setup.
    hooks.confirmResult = true;
    app.workspace().blockedNotice?.actions?.[3].onClick();
    await vi.waitFor(() => {
      expect(app.workspace().workspaceMode).toBe("guided");
    });
    expect(app.workspace().draft).toBe("schema_version: 1\n# saved draft\n");
    expect(app.workspace().blockedNotice).toBeNull();
  });

  it("shows a clear reason on Preview & share when creating an empty draft is blocked", async () => {
    const app = await mountAdmin({ locale: "en", initialDraft: "" });
    app.workspace().onWorkspaceModeChange?.("publish");
    expect(app.workspace().workspaceMode).toBe("publish");

    const publish = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    publish.props.onCreateDraft();

    const afterAttempt = app.workspace();
    expect(afterAttempt.workspaceMode).toBe("publish");
    expect(afterAttempt.blockedNotice).not.toBeNull();
    expect(afterAttempt.blockedNotice?.message).toContain(
      "no public projects have been selected and confirmed",
    );
    expect(afterAttempt.blockedNotice?.actions?.map((a) => a.label)).toEqual([
      "Open guided setup",
      "Advanced: edit the settings file",
    ]);

    // Clicking "Open guided setup" clears the notice and goes to guided mode.
    afterAttempt.blockedNotice?.actions?.[0].onClick();
    expect(app.workspace().workspaceMode).toBe("guided");
    expect(app.workspace().blockedNotice).toBeNull();
  });

  it("synchronizes Maintenance pin and unpin status and refreshes Advanced index status when returning", async () => {
    let serverStatus = {
      active_bundle_id: "20261210T171937Z-a1b2c3d4",
      previous_bundle_id: "20261209T080000Z-prev0001",
      pinned_bundle_id: null as string | null,
      last_checked_at: "2026-12-10T18:00:00Z",
    };
    const app = await mountAdmin({ indexStatus: () => serverStatus });

    app.workspace().onWorkspaceModeChange?.("maintenance");
    expect(app.workspace().workspaceMode).toBe("maintenance");

    const maintenance = app.workspace()
      .maintenanceView as ReactElement<MaintenanceSetupProps>;
    expect(maintenance.props.onStatusChange).toBeTypeOf("function");

    // Simulate pinning previous bundle in Maintenance.
    serverStatus = {
      active_bundle_id: "20261209T080000Z-prev0001",
      previous_bundle_id: "20261210T171937Z-a1b2c3d4",
      pinned_bundle_id: "20261209T080000Z-prev0001",
      last_checked_at: "2026-12-10T18:05:00Z",
    };
    const pinnedMaintenance: MaintenanceStatus = {
      active_bundle_id: serverStatus.active_bundle_id,
      previous_bundle_id: serverStatus.previous_bundle_id,
      pinned_bundle_id: serverStatus.pinned_bundle_id,
      last_backup_at: null,
      local_ready: true,
      gateway_configured: false,
      externally_verified: false,
    };
    maintenance.props.onStatusChange?.(pinnedMaintenance);

    await vi.waitFor(() => {
      expect(app.workspace().status).toEqual(serverStatus);
    });

    // Simulate unpinning and returning to Advanced.
    serverStatus = {
      ...serverStatus,
      pinned_bundle_id: null,
      last_checked_at: "2026-12-10T18:06:00Z",
    };
    app.workspace().onWorkspaceModeChange?.("advanced");
    await vi.waitFor(() => {
      expect(app.workspace().workspaceMode).toBe("advanced");
      expect(app.workspace().status).toEqual(serverStatus);
    });
  });

  it("moves accessible focus to the blocked alert whenever blockedNotice.key advances", () => {
    resetHooks();
    const focus = vi.fn();
    const scrollIntoView = vi.fn();
    const fakeAlert = { focus, scrollIntoView };
    const renderWorkspace = (key: number) => {
      hooks.cursor = 0;
      const tree = AdminWorkspace({
        locale: "zh-TW",
        draft: "schema_version: 1\n",
        validation: null,
        preview: null,
        status: null,
        snippet: null,
        busy: false,
        authenticated: true,
        notice: "",
        workspaceMode: "advanced",
        guidedView: <div>Guided</div>,
        blockedNotice: {
          key,
          message: "目前無法直接回到引導設定。",
        },
        onDraftChange: vi.fn(),
        onValidate: vi.fn(),
        onPreview: vi.fn(),
        onCopy: vi.fn(),
        onLogout: vi.fn(),
      });
      const alertNode = elements(tree).find(
        (node) => node.props.id === "admin-workspace-blocked-notice",
      );
      expect(alertNode).toBeDefined();
      const ref = alertNode?.props.ref as { current: unknown } | undefined;
      if (ref) ref.current = fakeAlert;
      flushEffects();
    };

    renderWorkspace(1);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    // Same key does not steal focus again.
    renderWorkspace(1);
    expect(focus).toHaveBeenCalledTimes(1);

    // Repeating the blocked click increments key and re-focuses the alert.
    renderWorkspace(2);
    expect(focus).toHaveBeenCalledTimes(2);
  });
});

function completeEnglishGuidedProgress() {
  const metadata = {
    slug: "octocat/demo",
    name: "demo",
    description: "Public demo",
    primary_language: "TypeScript",
    default_branch: "main",
    is_fork: false,
    is_archived: false,
    updated_at: "2026-12-01T00:00:00Z",
    html_url: "https://github.com/octocat/demo",
  };
  let state = guidedOnboardingReducer(
    initialGuidedOnboardingState(false, "en"),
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
    statement: "Built the demo app.",
  });
  state = guidedOnboardingReducer(state, {
    type: "CONFIRM_CONTRIBUTION",
    slug: metadata.slug,
    contribution: {
      role: { en: "Maintainer" } as LocalizedText,
      summary: { en: "Maintained the public demo." } as LocalizedText,
      claims: [],
    },
  });
  state = guidedOnboardingReducer(state, { type: "CONTINUE_TO_PROFILE" });
  state = guidedOnboardingReducer(state, {
    type: "SET_PROFILE",
    profile: {
      displayName: "Octo Cat",
      githubLogin: "octocat",
      aliasesText: "",
      headline: { en: "Building developer tools" } as LocalizedText,
      bio: { en: "" } as LocalizedText,
      greeting: { en: "Hi there!" } as LocalizedText,
    },
  });
  return state;
}

function validParsedEnglishConfig(sceneTheme = "day") {
  return {
    schema_version: 1,
    locales: { default: "en", supported: ["en"] },
    profile: {
      display_name: "Octo Cat",
      github_login: "octocat",
      aliases: [],
      headline: { en: "Building developer tools" },
      bio: { en: "" },
      greeting: { en: "Hi there!" },
    },
    repositories: [
      {
        slug: "octocat/demo",
        enabled: true,
        ref: null,
        include: ["**"],
        exclude: [],
        role: { en: "Maintainer" },
        summary: { en: "Maintained the public demo." },
        claims: [],
      },
    ],
    character: {
      scene: { theme: sceneTheme },
    },
  };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("AdminPage refresh YAML protection, legacy es recovery, and share-workspace races", () => {
  it("protects unsaved English-comment YAML from guided overwrite after refresh", async () => {
    const storage = new Map<string, string>();
    const initialProgress = serializeGuidedOnboarding(
      completeEnglishGuidedProgress(),
    );
    storage.set("reponpc.guided-onboarding.v1", initialProgress);

    const firstMount = await mountAdmin({ storage });
    expect(firstMount.workspace().workspaceMode).toBe("guided");

    const commentedEnglishYaml =
      "schema_version: 1\n# Keep this custom English comment\nlocales:\n  default: en\n  supported: [en]\n";
    firstMount.workspace().onWorkspaceModeChange?.("advanced");
    firstMount.workspace().onDraftChange(commentedEnglishYaml);
    firstMount.render();

    expect(storage.get(GUIDED_DRAFT_STORAGE_KEY)).toBe(commentedEnglishYaml);
    expect(
      JSON.parse(storage.get("reponpc.guided-onboarding.v1")!)
        .rawYamlHasUnmappedChanges,
    ).toBe(true);

    // Simulate a browser refresh keeping the same tab's sessionStorage.
    const refreshed = await mountAdmin({
      storage,
      validateResponse: {
        valid: true,
        errors: [],
        warnings: [],
        parsed: validParsedEnglishConfig(),
      },
    });
    expect(refreshed.workspace().workspaceMode).toBe("advanced");
    expect(refreshed.workspace().draft).toBe(commentedEnglishYaml);

    // Switching back to guided must be blocked and keep the commented YAML.
    refreshed.workspace().onWorkspaceModeChange?.("guided");
    expect(refreshed.workspace().workspaceMode).toBe("advanced");
    expect(refreshed.workspace().blockedNotice).not.toBeNull();

    // Even direct draft creation must refuse to overwrite the raw YAML.
    const guidedView = refreshed.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    expect(guidedView.props.state.rawYamlHasUnmappedChanges).toBe(true);
    guidedView.props.onCreateDraft();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(
      refreshed.fetchMock.mock.calls.some(
        ([path]) => path === "/api/admin/onboarding/draft",
      ),
    ).toBe(false);
    expect(refreshed.workspace().draft).toBe(commentedEnglishYaml);
  });

  it("protects unsaved es YAML from guided overwrite after refresh and surfaces language guidance", async () => {
    const storage = new Map<string, string>();
    storage.set(
      "reponpc.guided-onboarding.v1",
      serializeGuidedOnboarding(completeEnglishGuidedProgress()),
    );

    const firstMount = await mountAdmin({ storage });
    const esYaml =
      "schema_version: 1\nlocales:\n  default: es\n  supported: [es]\n";
    firstMount.workspace().onWorkspaceModeChange?.("advanced");
    firstMount.workspace().onDraftChange(esYaml);
    firstMount.render();

    const refreshed = await mountAdmin({
      storage,
      invalidLanguage: true,
    });
    expect(refreshed.workspace().workspaceMode).toBe("advanced");
    expect(refreshed.workspace().invalidLanguages).toBe(true);
    expect(refreshed.workspace().draft).toBe(esYaml);

    const guidedView = refreshed.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    guidedView.props.onCreateDraft();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(
      refreshed.fetchMock.mock.calls.some(
        ([path]) => path === "/api/admin/onboarding/draft",
      ),
    ).toBe(false);
    expect(refreshed.workspace().draft).toBe(esYaml);
  });

  it.each([
    {
      label: "English comment YAML",
      cachedDraft:
        "schema_version: 1\n# Legacy tab comment\nlocales:\n  default: en\n  supported: [en]\n",
      invalidLanguage: false,
    },
    {
      label: "retired es YAML",
      cachedDraft:
        "schema_version: 1\nlocales:\n  default: es\n  supported: [en, es]\n",
      invalidLanguage: true,
    },
  ])(
    "protects unsaved $label from a legacy pre-fix session after refresh",
    async ({ cachedDraft, invalidLanguage }) => {
      const legacyRecord = JSON.parse(
        serializeGuidedOnboarding(completeEnglishGuidedProgress()),
      );
      delete legacyRecord.rawYamlHasUnmappedChanges;
      delete legacyRecord.syncedDraftDigest;

      const app = await mountAdmin({
        storedProgress: JSON.stringify(legacyRecord),
        storedDraft: cachedDraft,
        initialDraft: "",
        invalidLanguage,
        validateResponse: {
          valid: true,
          errors: [],
          warnings: [],
          parsed: validParsedEnglishConfig(),
        },
      });

      expect(app.workspace().workspaceMode).toBe("advanced");
      expect(app.workspace().draft).toBe(cachedDraft);
      expect(app.workspace().invalidLanguages).toBe(invalidLanguage);

      app.workspace().onWorkspaceModeChange?.("guided");
      expect(app.workspace().workspaceMode).toBe("advanced");
      expect(app.workspace().blockedNotice).not.toBeNull();

      const guidedView = app.workspace()
        .guidedView as ReactElement<GuidedOnboardingViewProps>;
      guidedView.props.onCreateDraft();
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(
        app.fetchMock.mock.calls.some(
          ([path]) => path === "/api/admin/onboarding/draft",
        ),
      ).toBe(false);
      expect(app.workspace().draft).toBe(cachedDraft);
    },
  );

  it("does not block normal synced users across refresh (unsaved guided draft or server-synced old session)", async () => {
    const generatedYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\n";
    const storage = new Map<string, string>();
    storage.set(
      "reponpc.guided-onboarding.v1",
      serializeGuidedOnboarding(completeEnglishGuidedProgress()),
    );

    // 1. User creates a draft from guided setup (not yet saved on server), then refreshes.
    const firstMount = await mountAdmin({
      storage,
      initialDraft: "",
      onCreateDraft: () =>
        jsonResponse({
          content: generatedYaml,
          validation: {
            valid: true,
            errors: [],
            warnings: [],
            parsed: validParsedEnglishConfig(),
          },
        }),
    });
    const guidedView = firstMount.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    guidedView.props.onCreateDraft();
    await vi.waitFor(() => {
      expect(firstMount.workspace().draft).toBe(generatedYaml);
    });
    firstMount.render();

    const refreshed = await mountAdmin({
      storage,
      initialDraft: "",
      validateResponse: {
        valid: true,
        errors: [],
        warnings: [],
        parsed: validParsedEnglishConfig(),
      },
    });
    expect(refreshed.workspace().workspaceMode).toBe("guided");
    expect(refreshed.workspace().draft).toBe(generatedYaml);
    const refreshedGuided = refreshed.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    expect(refreshedGuided.props.state.rawYamlHasUnmappedChanges).toBe(false);
    // Going back to profile and regenerating works without being falsely blocked.
    refreshedGuided.props.onAction({ type: "GO_BACK" });
    const afterBack = refreshed.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    afterBack.props.onCreateDraft();
    await vi.waitFor(() => {
      expect(
        refreshed.fetchMock.mock.calls.some(
          ([path]) => path === "/api/admin/onboarding/draft",
        ),
      ).toBe(true);
    });

    // 2. Old session whose cached draft matches the valid server draft is also not blocked.
    const legacyRecord = JSON.parse(
      serializeGuidedOnboarding(completeEnglishGuidedProgress()),
    );
    delete legacyRecord.rawYamlHasUnmappedChanges;
    delete legacyRecord.syncedDraftDigest;
    const syncedOld = await mountAdmin({
      storedProgress: JSON.stringify(legacyRecord),
      storedDraft: generatedYaml,
      initialDraft: generatedYaml,
      validateResponse: {
        valid: true,
        errors: [],
        warnings: [],
        parsed: validParsedEnglishConfig(),
      },
    });
    expect(syncedOld.workspace().workspaceMode).toBe("guided");
    expect(syncedOld.workspace().blockedNotice).toBeNull();
  });

  it.each([
    {
      label: "es-only server draft",
      legacyYaml:
        "schema_version: 1\nlocales:\n  default: es\n  supported: [es]\nprofile:\n  headline:\n    es: Hola\n",
      errorPath: "locales.supported.0",
    },
    {
      label: "mixed en+es server draft with unrelated guided session",
      legacyYaml:
        "schema_version: 1\nlocales:\n  default: en\n  supported: [en, es]\nprofile:\n  headline:\n    en: Hello\n    es: Hola\n",
      errorPath: "locales.supported.1",
      withValidGuidedProgress: true,
    },
  ])(
    "retrieves a legacy server $label with revision intact, protects it across refresh, and allows repair",
    async ({ legacyYaml, errorPath, withValidGuidedProgress }) => {
      const storage = new Map<string, string>();
      if (withValidGuidedProgress) {
        storage.set(
          "reponpc.guided-onboarding.v1",
          serializeGuidedOnboarding(completeEnglishGuidedProgress()),
        );
      }
      const fixedYaml =
        "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\n";
      const onValidate = (content: string) => {
        if (/\bes\b/.test(content)) {
          return jsonResponse(
            {
              error: {
                code: "CONFIG_INVALID",
                details: { fields: [{ path: errorPath, code: "value_error" }] },
              },
            },
            422,
          );
        }
        return jsonResponse({
          valid: true,
          errors: [],
          warnings: [],
          parsed: validParsedEnglishConfig(),
        });
      };

      const app = await mountAdmin({
        storage,
        initialDraft: legacyYaml,
        initialRevision: "rev-legacy-es",
        onValidate,
      });

      expect(app.workspace().workspaceMode).toBe("advanced");
      expect(app.workspace().invalidLanguages).toBe(true);
      expect(app.workspace().draft).toBe(legacyYaml);
      const publish = app.workspace().publicationView as ReactElement<
        React.ComponentProps<typeof LocalPublishingWorkspace>
      >;
      expect(publish.props.revision).toBe("rev-legacy-es");

      // Refresh before repairing keeps the original es YAML and revision intact.
      const refreshed = await mountAdmin({
        storage,
        initialDraft: legacyYaml,
        initialRevision: "rev-legacy-es",
        onValidate,
      });
      expect(refreshed.workspace().workspaceMode).toBe("advanced");
      expect(refreshed.workspace().invalidLanguages).toBe(true);
      expect(refreshed.workspace().draft).toBe(legacyYaml);

      // Repair in editor, validate, and store with the preserved revision.
      refreshed.workspace().onDraftChange(fixedYaml);
      expect(refreshed.workspace().invalidLanguages).toBe(false);
      refreshed.workspace().onValidate();
      await vi.waitFor(() => {
        expect(refreshed.workspace().validation?.valid).toBe(true);
      });

      const refreshedPublish = refreshed.workspace()
        .publicationView as ReactElement<
        React.ComponentProps<typeof LocalPublishingWorkspace>
      >;
      expect(refreshedPublish.props.revision).toBe("rev-legacy-es");
      refreshedPublish.props.onStored({
        content: fixedYaml,
        sprite_base64: null,
        revision: "rev-repaired-2",
      });
      await vi.waitFor(() => {
        expect(refreshed.workspace().validation?.valid).toBe(true);
        const updatedPublish = refreshed.workspace()
          .publicationView as ReactElement<
          React.ComponentProps<typeof LocalPublishingWorkspace>
        >;
        expect(updatedPublish.props.revision).toBe("rev-repaired-2");
      });
    },
  );

  it("exposes direct reponpc.yml download and handles '$' locale keys mismatch 422 without leaking secrets", async () => {
    const legacyYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\nprofile:\n  headline:\n    en: Hello\n    es: Hola\n";
    let downloadedBlob: Blob | null = null;
    const click = vi.fn();
    const createObjectURL = vi.fn((blob: Blob) => {
      downloadedBlob = blob;
      return "blob:legacy-es";
    });
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.stubGlobal("document", {
      createElement: () => ({ href: "", download: "", click }),
    });

    const app = await mountAdmin({
      initialDraft: legacyYaml,
      initialRevision: "rev-es-mismatch",
      onValidate: () =>
        jsonResponse(
          {
            error: {
              code: "CONFIG_INVALID",
              details: {
                fields: [
                  {
                    path: "$",
                    code: "value_error",
                    message:
                      "Value error, profile.headline locale keys mismatch; missing=[], extra=['es', 'ghp_secret_leak']",
                  },
                ],
              },
            },
          },
          422,
        ),
    });

    expect(app.workspace().workspaceMode).toBe("advanced");
    expect(app.workspace().invalidLanguages).toBe(true);
    expect(app.workspace().validation?.valid).toBe(false);
    expect(app.workspace().validation?.errors?.[0].path).toBe(
      "profile.headline",
    );
    expect(app.workspace().validation?.errors?.[0].message).toContain(
      "多出：es",
    );
    expect(app.workspace().validation?.errors?.[0].message).not.toContain(
      "ghp_secret_leak",
    );

    // Direct download from Advanced page retrieves the exact untouched original YAML.
    expect(app.workspace().onDownloadDraft).toBeTypeOf("function");
    app.workspace().onDownloadDraft?.();
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:legacy-es");
    expect(downloadedBlob).not.toBeNull();
    expect(await downloadedBlob!.text()).toBe(legacyYaml);
  });

  it("keeps guided users unlocked after automatic appearance apply or include normalization in onStored while preserving AI analysis, ownerStatement, baseConfig, and digest", async () => {
    const storage = new Map<string, string>();
    const initialYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\n";
    const appearanceYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\ncharacter:\n  scene:\n    theme: night\n";
    const normalizedYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\nrepositories:\n  - slug: octocat/demo\n    include:\n      - '**'\ncharacter:\n  scene:\n    theme: night\n";
    let receivedBaseConfig: Record<string, unknown> | null = null;
    const analysisFixture = {
      repository: {
        slug: "octocat/demo",
        commit_sha: "a".repeat(40),
        default_branch: "main",
        html_url: "https://github.com/octocat/demo",
      },
      facts: [],
      inferences: [],
      skipped_summary: { count: 0, reasons: [] },
    };

    const app = await mountAdmin({
      storage,
      initialDraft: "",
      onValidate: (content) =>
        jsonResponse({
          valid: true,
          errors: [],
          warnings: [],
          parsed: validParsedEnglishConfig(
            content.includes("theme: night") ? "night" : "day",
          ),
        }),
      onCreateDraft: (body) => {
        receivedBaseConfig =
          (body.base_config as Record<string, unknown> | null) ?? null;
        return jsonResponse({
          content: receivedBaseConfig ? appearanceYaml : initialYaml,
          validation: {
            valid: true,
            errors: [],
            warnings: [],
            parsed: validParsedEnglishConfig(
              receivedBaseConfig ? "night" : "day",
            ),
          },
        });
      },
    });

    // Build guided progress including AI analysis result and custom ownerStatement.
    const seeded = completeEnglishGuidedProgress();
    const withAnalysis = {
      ...seeded,
      repositories: seeded.repositories.map((repo) => ({
        ...repo,
        analysisStatus: "complete" as const,
        analysis: analysisFixture,
        ownerStatement: "Original AI-assisted owner statement.",
      })),
    };
    const guidedInitial = app.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    guidedInitial.props.onAction({
      type: "RESTORE_DRAFT",
      state: withAnalysis,
    });
    app.render();

    const guidedReady = app.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    guidedReady.props.onCreateDraft();
    await vi.waitFor(() => {
      expect(app.workspace().workspaceMode).toBe("publish");
      expect(app.workspace().draft).toBe(initialYaml);
    });

    // 1. Apply appearance in Preview & share -> onStored receives scene-updated YAML.
    const publish = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    publish.props.onStored({
      content: appearanceYaml,
      sprite_base64: null,
      revision: "rev-appearance-2",
    });

    await vi.waitFor(() => {
      expect(app.workspace().draft).toBe(appearanceYaml);
      expect(app.workspace().validation?.valid).toBe(true);
    });

    // 2. Backend auto-normalization on save (e.g. include upgraded to ['**']) also stays unlocked.
    const publishNormalized = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    publishNormalized.props.onStored({
      content: normalizedYaml,
      sprite_base64: null,
      revision: "rev-normalized-3",
    });
    await vi.waitFor(() => {
      expect(app.workspace().draft).toBe(normalizedYaml);
      expect(app.workspace().validation?.valid).toBe(true);
    });
    app.render();

    // Returning to Guided setup succeeds directly with no blocked notice and preserves AI analysis + ownerStatement!
    app.workspace().onWorkspaceModeChange?.("guided");
    expect(app.workspace().workspaceMode).toBe("guided");
    expect(app.workspace().blockedNotice).toBeNull();
    const guidedAfter = app.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    expect(guidedAfter.props.state.rawYamlHasUnmappedChanges).toBe(false);
    expect(guidedAfter.props.state.repositories[0].analysis).toEqual(
      analysisFixture,
    );
    expect(guidedAfter.props.state.repositories[0].ownerStatement).toBe(
      "Original AI-assisted owner statement.",
    );

    // Regenerating from Guided preserves the applied night theme in base_config.
    guidedAfter.props.onCreateDraft();
    await vi.waitFor(() => {
      expect(receivedBaseConfig).not.toBeNull();
    });
    expect(
      (
        (receivedBaseConfig as unknown as Record<string, unknown>)
          ?.character as { scene?: { theme?: string } }
      )?.scene?.theme,
    ).toBe("night");

    // Refreshing after automatic appearance sync also keeps guided unlocked.
    app.render();
    const refreshed = await mountAdmin({
      storage,
      initialDraft: appearanceYaml,
      onValidate: () =>
        jsonResponse({
          valid: true,
          errors: [],
          warnings: [],
          parsed: validParsedEnglishConfig("night"),
        }),
    });
    expect(refreshed.workspace().workspaceMode).toBe("guided");
    expect(refreshed.workspace().blockedNotice).toBeNull();
  });

  it("keeps real manual YAML edits protected after onStored and enables non-destructive reload into guided", async () => {
    const initialYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\n";
    const manualYaml =
      "schema_version: 1\n# My manual YAML comment\nlocales:\n  default: en\n  supported: [en]\ncharacter:\n  scene:\n    theme: night\n";
    let receivedBaseConfig: Record<string, unknown> | null = null;

    const app = await mountAdmin({
      initialDraft: initialYaml,
      onValidate: (content) =>
        jsonResponse({
          valid: true,
          errors: [],
          warnings: [],
          parsed: validParsedEnglishConfig(
            content.includes("theme: night") ? "night" : "day",
          ),
        }),
      onCreateDraft: (body) => {
        receivedBaseConfig =
          (body.base_config as Record<string, unknown> | null) ?? null;
        return jsonResponse({
          content: manualYaml,
          validation: {
            valid: true,
            errors: [],
            warnings: [],
            parsed: validParsedEnglishConfig("night"),
          },
        });
      },
    });

    // Real manual edit in Advanced before saving in Preview & share.
    app.workspace().onWorkspaceModeChange?.("advanced");
    app.workspace().onDraftChange(manualYaml);
    app.workspace().onWorkspaceModeChange?.("publish");

    const publish = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    publish.props.onStored({
      content: manualYaml,
      sprite_base64: null,
      revision: "rev-manual-2",
    });

    await vi.waitFor(() => {
      expect(app.workspace().draft).toBe(manualYaml);
      expect(app.workspace().validation?.valid).toBe(true);
    });

    // Clicking Guided setup stays protected and offers non-destructive reload.
    app.workspace().onWorkspaceModeChange?.("guided");
    const blocked = app.workspace().blockedNotice;
    expect(blocked).not.toBeNull();
    const loadAction = blocked?.actions?.find(
      (action) => action.label === "載入已驗證設定回到引導",
    );
    expect(loadAction).toBeDefined();

    hooks.confirmResult = true;
    loadAction!.onClick();
    await vi.waitFor(() => {
      expect(app.workspace().workspaceMode).toBe("guided");
    });

    const guidedView = app.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    guidedView.props.onCreateDraft();
    await vi.waitFor(() => {
      expect(receivedBaseConfig).not.toBeNull();
    });
    expect(
      (
        (receivedBaseConfig as unknown as Record<string, unknown>)
          ?.character as { scene?: { theme?: string } }
      )?.scene?.theme,
    ).toBe("night");
  });

  it("does not trust foreign/concurrent YAML or failed validation returned via onStored", async () => {
    const initialYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\n";
    const foreignYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\nprofile:\n  display_name: Edited In Another Tab\n";
    let failNextValidate = false;

    const app = await mountAdmin({
      initialDraft: initialYaml,
      onValidate: (content) => {
        if (failNextValidate) {
          return jsonResponse({ error: { code: "INTERNAL_ERROR" } }, 500);
        }
        const parsed = validParsedEnglishConfig();
        if (content.includes("Edited In Another Tab")) {
          parsed.profile.display_name = "Edited In Another Tab";
        }
        return jsonResponse({
          valid: true,
          errors: [],
          warnings: [],
          parsed,
        });
      },
    });

    app.workspace().onWorkspaceModeChange?.("publish");
    const publish = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    // Concurrent/foreign edit changed profile.display_name -> must stay locked!
    publish.props.onStored({
      content: foreignYaml,
      sprite_base64: null,
      revision: "rev-foreign-2",
    });
    await vi.waitFor(() => {
      expect(app.workspace().draft).toBe(foreignYaml);
      expect(app.workspace().validation?.valid).toBe(true);
    });
    app.workspace().onWorkspaceModeChange?.("guided");
    expect(app.workspace().workspaceMode).toBe("publish");
    expect(app.workspace().blockedNotice).not.toBeNull();

    // Failed validation on changed stored content must also stay locked.
    const appFail = await mountAdmin({
      initialDraft: initialYaml,
      onValidate: () => {
        if (failNextValidate) {
          return jsonResponse({ error: { code: "INTERNAL_ERROR" } }, 500);
        }
        return jsonResponse({
          valid: true,
          errors: [],
          warnings: [],
          parsed: validParsedEnglishConfig(),
        });
      },
    });
    failNextValidate = true;
    appFail.workspace().onWorkspaceModeChange?.("publish");
    const publishFail = appFail.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    const unverifiedYaml = `${initialYaml}character:\n  scene:\n    theme: night\n`;
    publishFail.props.onStored({
      content: unverifiedYaml,
      sprite_base64: null,
      revision: "rev-fail-2",
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(appFail.workspace().validation).toBeNull();
    appFail.workspace().onWorkspaceModeChange?.("guided");
    expect(appFail.workspace().workspaceMode).toBe("publish");
    expect(appFail.workspace().blockedNotice).not.toBeNull();
  });

  it("handles legacy tabs without syncedDraftDigest when cached YAML matches server: protects manual YAML backups without falsely locking ordinary users", async () => {
    const cleanServerYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\n";

    // 1. Ordinary user editing guided form (step: profile, changed displayName) over clean server YAML is NOT locked.
    const editingGuided = completeEnglishGuidedProgress();
    editingGuided.profile.displayName = "Octo Cat Updated In Form";
    const editingRecord = JSON.parse(serializeGuidedOnboarding(editingGuided));
    delete editingRecord.rawYamlHasUnmappedChanges;
    delete editingRecord.syncedDraftDigest;

    const ordinaryEditing = await mountAdmin({
      storedProgress: JSON.stringify(editingRecord),
      storedDraft: cleanServerYaml,
      initialDraft: cleanServerYaml,
      validateResponse: {
        valid: true,
        errors: [],
        warnings: [],
        parsed: validParsedEnglishConfig(),
      },
    });
    expect(ordinaryEditing.workspace().workspaceMode).toBe("guided");
    expect(ordinaryEditing.workspace().blockedNotice).toBeNull();
    const editingView = ordinaryEditing.workspace()
      .guidedView as ReactElement<GuidedOnboardingViewProps>;
    expect(editingView.props.state.profile.displayName).toBe(
      "Octo Cat Updated In Form",
    );

    // 2. Manual YAML with comments matching server in an old tab IS protected!
    const commentedServerYaml =
      "schema_version: 1\n# Saved manual comment\nlocales:\n  default: en\n  supported: [en]\n";
    const legacyRecord = JSON.parse(
      serializeGuidedOnboarding(completeEnglishGuidedProgress()),
    );
    delete legacyRecord.rawYamlHasUnmappedChanges;
    delete legacyRecord.syncedDraftDigest;

    const commentedApp = await mountAdmin({
      storedProgress: JSON.stringify(legacyRecord),
      storedDraft: commentedServerYaml,
      initialDraft: commentedServerYaml,
      validateResponse: {
        valid: true,
        errors: [],
        warnings: [],
        parsed: validParsedEnglishConfig(),
      },
    });
    expect(commentedApp.workspace().workspaceMode).toBe("advanced");
    expect(commentedApp.workspace().draft).toBe(commentedServerYaml);
    commentedApp.workspace().onWorkspaceModeChange?.("guided");
    expect(commentedApp.workspace().workspaceMode).toBe("advanced");
    expect(commentedApp.workspace().blockedNotice).not.toBeNull();

    // 3. Manual YAML with a disabled repository matching server in an old tab IS protected!
    const parsedWithDisabled = {
      ...validParsedEnglishConfig(),
      repositories: [
        ...validParsedEnglishConfig().repositories,
        {
          ...validParsedEnglishConfig().repositories[0],
          slug: "octocat/paused",
          enabled: false,
        },
      ],
    };
    const disabledRepoApp = await mountAdmin({
      storedProgress: JSON.stringify(legacyRecord),
      storedDraft: cleanServerYaml,
      initialDraft: cleanServerYaml,
      validateResponse: {
        valid: true,
        errors: [],
        warnings: [],
        parsed: parsedWithDisabled,
      },
    });
    expect(disabledRepoApp.workspace().workspaceMode).toBe("advanced");
    disabledRepoApp.workspace().onWorkspaceModeChange?.("guided");
    expect(disabledRepoApp.workspace().blockedNotice).not.toBeNull();

    // 4. Completed guided draft (step: draft) whose server YAML diverged (e.g. manual YAML edit saved in old tab) IS protected!
    const completedDraftState = {
      ...completeEnglishGuidedProgress(),
      step: "draft" as const,
      profileConfirmed: true,
    };
    const completedLegacyRecord = JSON.parse(
      serializeGuidedOnboarding(completedDraftState),
    );
    delete completedLegacyRecord.rawYamlHasUnmappedChanges;
    delete completedLegacyRecord.syncedDraftDigest;
    const divergedParsed = validParsedEnglishConfig();
    divergedParsed.profile.display_name = "Manually Edited On Server";

    const divergedApp = await mountAdmin({
      storedProgress: JSON.stringify(completedLegacyRecord),
      storedDraft: cleanServerYaml,
      initialDraft: cleanServerYaml,
      validateResponse: {
        valid: true,
        errors: [],
        warnings: [],
        parsed: divergedParsed,
      },
    });
    expect(divergedApp.workspace().workspaceMode).toBe("advanced");
    divergedApp.workspace().onWorkspaceModeChange?.("guided");
    expect(divergedApp.workspace().blockedNotice).not.toBeNull();
  });

  it("drops stale onStored validation when a newer draft edit supersedes it", async () => {
    let resolveStaleValidate!: (response: Response) => void;
    let validateCalls = 0;
    const initialYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\n";
    const storedYaml =
      "schema_version: 1\nlocales:\n  default: en\n  supported: [en]\ncharacter:\n  scene:\n    theme: dusk\n";

    const app = await mountAdmin({
      initialDraft: initialYaml,
      onValidate: () => {
        validateCalls += 1;
        if (validateCalls === 1) {
          return jsonResponse({
            valid: true,
            errors: [],
            warnings: [],
            parsed: validParsedEnglishConfig("day"),
          });
        }
        return new Promise<Response>((resolve) => {
          resolveStaleValidate = resolve;
        });
      },
    });

    app.workspace().onWorkspaceModeChange?.("publish");
    const publish = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    publish.props.onStored({
      content: storedYaml,
      sprite_base64: null,
      revision: "rev-dusk",
    });
    await vi.waitFor(() => {
      expect(validateCalls).toBe(2);
    });
    expect(app.workspace().validation).toBeNull();

    // User immediately edits YAML in Advanced before the onStored validate returns.
    app.workspace().onWorkspaceModeChange?.("advanced");
    const newerYaml = `${storedYaml}# newer manual edit\n`;
    app.workspace().onDraftChange(newerYaml);

    // Late validation from the older storedYaml must NOT mark newerYaml valid or unlock guided.
    resolveStaleValidate(
      jsonResponse({
        valid: true,
        errors: [],
        warnings: [],
        parsed: validParsedEnglishConfig("dusk"),
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(app.workspace().draft).toBe(newerYaml);
    expect(app.workspace().validation).toBeNull();
    app.workspace().onWorkspaceModeChange?.("guided");
    expect(app.workspace().workspaceMode).toBe("advanced");
    expect(app.workspace().blockedNotice).not.toBeNull();
  });

  it("ignores delayed onAddClaim validation when save-to-prepare starts or the user leaves Preview & share", async () => {
    let resolveDelayedValidate!: (response: Response) => void;
    let validateCount = 0;
    const unmappedYaml =
      "schema_version: 1\n# custom note\nlocales:\n  default: en\n  supported: [en]\n";

    const app = await mountAdmin({
      initialDraft: unmappedYaml,
      onValidate: () => {
        validateCount += 1;
        if (validateCount === 1) {
          return jsonResponse({
            valid: true,
            errors: [],
            warnings: [],
            parsed: validParsedEnglishConfig(),
          });
        }
        return new Promise<Response>((resolve) => {
          resolveDelayedValidate = resolve;
        });
      },
    });

    // Force unmapped edit so onAddClaim must call async /api/admin/config/validate.
    app.workspace().onWorkspaceModeChange?.("advanced");
    app.workspace().onDraftChange(`${unmappedYaml}# extra\n`);
    app.workspace().onWorkspaceModeChange?.("publish");
    expect(app.workspace().workspaceMode).toBe("publish");

    const publish = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    publish.props.onAddClaim("octocat/demo", "achievement");
    await vi.waitFor(() => {
      expect(validateCount).toBe(2);
    });

    // Save-to-prepare handoff begins while onAddClaim validation is still pending.
    publish.props.onSavePendingChange?.(true);
    expect(app.workspace().navigationLocked).toBe(true);
    expect(app.workspace().busy).toBe(false);

    // Delayed validation finally resolves: must NOT close Preview & share or interrupt preparation.
    resolveDelayedValidate(
      jsonResponse({
        valid: true,
        errors: [],
        warnings: [],
        parsed: validParsedEnglishConfig(),
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(app.workspace().workspaceMode).toBe("publish");
    expect(app.workspace().navigationLocked).toBe(true);
    expect(app.workspace().blockedNotice).toBeNull();

    // Release save handoff, trigger another delayed onAddClaim, then switch to Maintenance.
    const publishAfter = app.workspace().publicationView as ReactElement<
      React.ComponentProps<typeof LocalPublishingWorkspace>
    >;
    publishAfter.props.onSavePendingChange?.(false);
    publishAfter.props.onAddClaim("octocat/demo", "role");
    await vi.waitFor(() => {
      expect(validateCount).toBe(3);
    });
    app.workspace().onWorkspaceModeChange?.("maintenance");
    expect(app.workspace().workspaceMode).toBe("maintenance");

    resolveDelayedValidate(
      jsonResponse({
        valid: true,
        errors: [],
        warnings: [],
        parsed: validParsedEnglishConfig(),
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(app.workspace().workspaceMode).toBe("maintenance");
  });
});
