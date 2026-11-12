import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminPage } from "./AdminPage";
import { ChatProfilePanel, type ChatProfileView } from "./ChatProfilePanel";
import { AnalysisSelectionPanel } from "./AnalysisSelectionPanel";
import { GuidedOnboardingView } from "./GuidedOnboardingView";
import {
  serializeGuidedOnboarding,
  initialGuidedOnboardingState,
} from "./guidedOnboarding";
import type { ModelConnectionView } from "./ModelConnectionPanel";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as Array<() => void>,
  dirty: false,
}));
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  function state(initial: unknown) {
    const index = hooks.cursor++;
    if (!(index in hooks.values))
      hooks.values[index] = typeof initial === "function" ? initial() : initial;
    return [
      hooks.values[index],
      (next: unknown) => {
        hooks.values[index] =
          typeof next === "function" ? next(hooks.values[index]) : next;
        hooks.dirty = true;
      },
    ];
  }
  function memo(factory: () => unknown, deps: unknown[]) {
    const index = hooks.cursor++;
    const prior = hooks.values[index] as
      | { deps: unknown[]; value: unknown }
      | undefined;
    if (!prior || deps.some((dep, n) => !Object.is(dep, prior.deps[n])))
      hooks.values[index] = { deps, value: factory() };
    return (hooks.values[index] as { value: unknown }).value;
  }
  return {
    ...react,
    useState: state,
    useReducer: (
      reducer: (current: unknown, action: unknown) => unknown,
      initial: unknown,
    ) => {
      const [value, set] = state(initial) as [
        unknown,
        (value: unknown) => void,
      ];
      return [
        value,
        (action: unknown) =>
          set((current: unknown) => reducer(current, action)),
      ];
    },
    useRef: (initial: unknown) => {
      const index = hooks.cursor++;
      return (hooks.values[index] ??= { current: initial });
    },
    useCallback: (callback: unknown, deps: unknown[]) =>
      memo(() => callback, deps),
    useMemo: memo,
    useEffect: (effect: () => void, deps: unknown[] = []) => {
      memo(() => {
        hooks.effects.push(effect);
        return null;
      }, deps);
    },
  };
});
vi.mock("./ConfirmDialog", async (original) => ({
  ...(await original<typeof import("./ConfirmDialog")>()),
  useConfirmDialog: () => [null, async () => true],
}));

type Node = ReactElement<Record<string, unknown>>;
function elements(node: ReactNode): Node[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child, ...elements(child.props.children as ReactNode)]
      : [],
  );
}
afterEach(() => vi.unstubAllGlobals());

describe("analysis setup request integration", () => {
  it("keeps a probed model selectable after interface detection changes the connection revision", async () => {
    hooks.values = [];
    let connection: ModelConnectionView = {
      connection_id: "service",
      display_name: "Fixture",
      provider: "openai_compatible",
      source: "managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: true,
      status: "configured",
    };
    let chat: ChatProfileView = {
      profile_id: "chat",
      connection_id: "service",
      connection_revision: 1,
      model_id: "fixture-chat",
      active: false,
      status: "probe",
      last_error_code: null,
      last_probed_at: null,
      observed_model_id: null,
    };
    const finder = {
      profile_id: "finder",
      provider: "builtin_onnx",
      connection_reference: null,
      connection_revision: 0,
      model_id: "fixture-finder",
      dimension: 3,
      normalized: true,
      active: false,
      status: "ready",
      last_error_code: null,
      last_probed_at: "fixture-time",
    };
    const selection = {
      selection: {
        chat_profile_id: null,
        embedding_profile_id: null,
        generation: 0,
      },
      eligible: false,
      reason: "CHAT_MODEL_NOT_READY",
      chat: {},
      embedding: {},
    };
    const requests: string[] = [];
    const analyzed: string[] = [];
    let finishSuggestion: (() => void) | undefined;
    let suggestionSignal: AbortSignal | null | undefined;
    const storage = new Map<string, string>();
    const saved = initialGuidedOnboardingState();
    saved.step = "models";
    storage.set(
      "reponpc.guided-onboarding.v1",
      serializeGuidedOnboarding(saved),
    );
    vi.stubGlobal("window", {
      location: { hash: "", pathname: "/admin", search: "" },
      history: { replaceState: vi.fn() },
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string, init?: RequestInit) => {
        requests.push(path);
        let body: unknown;
        switch (path) {
          case "/api/admin/auth/methods":
            body = { mode: "password", password: { available: true } };
            break;
          case "/api/admin/session/resume":
            body = { csrf_token: "fixture-csrf" };
            break;
          case "/api/admin/portfolio":
            body = { content: "", sprite_base64: null, revision: "1" };
            break;
          case "/api/admin/index/status":
            body = {};
            break;
          case "/api/admin/model-connections":
            body = { connections: [connection] };
            break;
          case "/api/admin/chat-profiles":
            body = { profiles: [chat] };
            break;
          case "/api/admin/embedding-profiles":
            body = { profiles: [finder] };
            break;
          case "/api/admin/chat-profiles/chat/probe":
            connection = { ...connection, revision: 2, chat_api: "responses" };
            chat = {
              ...chat,
              connection_revision: 2,
              status: "ready",
              last_probed_at: "fixture-time",
            };
            body = chat;
            break;
          case "/api/admin/analysis-selection":
            if (init?.method === "PUT" || init?.method === "POST") {
              const pair = JSON.parse(init.body as string);
              Object.assign(selection, {
                eligible: true,
                reason: "READY",
                selection: { ...pair, generation: 1 },
              });
            }
            body = selection;
            break;
          case "/api/admin/onboarding/repositories/analyze": {
            const slug = JSON.parse(init!.body as string).slug as string;
            analyzed.push(slug);
            body = {
              repository: {
                slug,
                commit_sha: "a".repeat(40),
                default_branch: "main",
                html_url: `https://github.com/${slug}`,
              },
              facts: [],
              inferences: [],
              skipped_summary: { count: 0, reasons: [] },
            };
            break;
          }
          case "/api/admin/onboarding/contributions/suggest": {
            const input = JSON.parse(init!.body as string);
            suggestionSignal = init?.signal;
            return new Promise<Response>((resolve) => {
              finishSuggestion = () =>
                resolve(
                  new Response(
                    JSON.stringify({
                      slug: input.slug,
                      original_statement: input.owner_statement,
                      confirmed: false,
                      proposal: {
                        role: { "zh-TW": "維護者", en: "Maintainer" },
                        summary: { "zh-TW": "公開工具", en: "Public tools" },
                        claims: [],
                      },
                    }),
                  ),
                );
            });
          }
          case "/api/admin/onboarding/analysis-batches/active":
            return new Response(
              JSON.stringify({ error: { code: "NOT_FOUND" } }),
              { status: 404 },
            );
          default:
            throw new Error(`Unexpected fixture path: ${path}`);
        }
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );
    let root: ReactNode;
    async function draw() {
      for (let frame = 0; frame < 10; frame++) {
        hooks.cursor = 0;
        hooks.effects = [];
        hooks.dirty = false;
        root = AdminPage({ locale: "en" });
        for (const effect of hooks.effects) effect();
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (!hooks.dirty) return;
      }
      throw new Error("Fixture did not settle");
    }
    function guided() {
      const workspace = elements(root).find(
        (node) => "guidedView" in node.props,
      )!;
      return workspace.props.guidedView as ReactElement<
        Record<string, unknown>
      >;
    }
    function setupNodes() {
      const setup = guided().props.modelSetupView as ReactElement<
        Record<string, unknown>
      >;
      return [setup.props.chatView, setup.props.selectionView] as Node[];
    }
    await draw();
    const chatPanel = setupNodes().find(
      (node) => node.type === ChatProfilePanel,
    )!;
    (chatPanel.props.onProbe as (id: string) => void)("chat");
    await draw();
    const panel = setupNodes().find(
      (node) => node.type === AnalysisSelectionPanel,
    )!;
    const options = panel.props.connections as ModelConnectionView[];
    expect(options[0].revision).toBe(2);
    const tested = (panel.props.chatProfiles as ChatProfileView[])[0];
    expect(tested.connection_revision).toBe(options[0].revision);
    expect(tested.status).toBe("ready");
    (
      panel.props.onSelect as (
        chat: string,
        finder: string,
        generation: number,
      ) => void
    )("chat", "finder", 0);
    await draw();
    expect(guided().type).toBe(GuidedOnboardingView);
    expect((guided().props.state as { step: string }).step).toBe(
      "repositories",
    );
    expect(requests.filter((path) => path.endsWith("/probe"))).toHaveLength(1);
    async function action(
      value: Parameters<
        import("./guidedOnboarding").GuidedOnboardingViewProps["onAction"]
      >[0],
    ) {
      (guided().props.onAction as (value: unknown) => void)(value);
      await draw();
    }
    const metadata = ["octocat/alpha", "octocat/bravo"].map((slug) => ({
      slug,
      name: slug.split("/")[1],
      description: null,
      primary_language: null,
      default_branch: "main",
      is_fork: false,
      is_archived: false,
      updated_at: null,
      html_url: `https://github.com/${slug}`,
    }));
    await action({
      type: "MERGE_REPOSITORIES",
      repositories: metadata,
      page: 1,
      hasMore: false,
    });
    for (const item of metadata)
      await action({ type: "TOGGLE_REPOSITORY", slug: item.slug });
    await action({ type: "CONFIRM_SELECTION" });
    const alpha = {
      repository: {
        slug: "octocat/alpha",
        commit_sha: "a".repeat(40),
        default_branch: "main",
        html_url: metadata[0].html_url,
      },
      facts: [],
      inferences: [],
      skipped_summary: { count: 0, reasons: [] },
    };
    await action({
      type: "ANALYSIS_COMPLETED",
      slug: "octocat/alpha",
      analysis: alpha,
    });
    await action({ type: "ANALYSIS_UNAVAILABLE", slug: "octocat/bravo" });
    (guided().props.onAnalyze as (slug: string) => void)("octocat/bravo");
    await draw();
    expect(analyzed).toEqual(["octocat/bravo"]);
    const state = guided().props
      .state as import("./guidedOnboarding").GuidedOnboardingState;
    expect(state.repositories[0].analysis).toEqual(alpha);
    expect(state.repositories[1].analysisStatus).toBe("complete");
    await action({ type: "CONTINUE_TO_CONTRIBUTIONS" });
    for (const item of metadata)
      await action({
        type: "SET_OWNER_STATEMENT",
        slug: item.slug,
        statement: "I maintain public tooling.",
      });
    (guided().props.onSuggestContribution as (slug: string) => void)(
      "octocat/alpha",
    );
    await draw();
    expect(guided().props.contributionPendingSlug).toBe("octocat/alpha");
    // A delayed edit on the other project must not cancel the first request.
    await action({
      type: "SET_OWNER_STATEMENT",
      slug: "octocat/bravo",
      statement: "I review public tooling.",
    });
    (guided().props.onSuggestContribution as (slug: string) => void)(
      "octocat/bravo",
    );
    await draw();
    expect(
      requests.filter((path) => path.endsWith("contributions/suggest")),
    ).toHaveLength(1);
    expect(suggestionSignal?.aborted).toBe(false);
    expect(guided().props.errorCode).toBe("CONCURRENCY_LIMIT");
    expect(finishSuggestion).toBeTypeOf("function");
    finishSuggestion!();
    await draw();
    expect(guided().props.contributionPendingSlug).toBeNull();
    const proposed = guided().props
      .state as import("./guidedOnboarding").GuidedOnboardingState;
    expect(proposed.repositories[0].proposal?.role.en).toBe("Maintainer");
  });
});
