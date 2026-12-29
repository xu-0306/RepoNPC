import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AnalysisSelectionView } from "./analysisSelection";
import type {
  BuiltinModelInfo,
  BuiltinModelOperation,
} from "./BuiltinModelPanel";
import type { ChatProfileDraft, ChatProfileView } from "./ChatProfilePanel";
import { CheckboxField } from "./CheckboxField";
import type {
  ModelConnectionDraft,
  ModelConnectionView,
} from "./ModelConnectionPanel";
import {
  ModelSetupWorkspace,
  type ModelSetupWorkspaceProps,
} from "./ModelSetupWorkspace";
import {
  useBuiltinModel,
  type AdminRequest,
  type BuiltinModelController,
} from "./modelSetupChecklist";

// Retained-hook harness matching P3OwnerInteractions.test.tsx.
const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  cursor: 0,
  effects: [] as Array<{
    fn: () => unknown;
    deps: unknown[] | undefined;
    index: number;
  }>,
  prevDeps: [] as Array<unknown[] | undefined>,
  cleanups: [] as Array<(() => void) | undefined>,
  idCounter: 0,
}));

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useId: () => {
      const index = hooks.cursor++;
      if (!(index in hooks.values))
        hooks.values[index] = `r${++hooks.idCounter}`;
      return hooks.values[index] as string;
    },
    useCallback: (fn: unknown, deps: unknown[]) => {
      const index = hooks.cursor++;
      const prev = hooks.values[index] as
        | { fn: unknown; deps: unknown[] }
        | undefined;
      if (prev && deps.every((d, i) => Object.is(d, prev.deps[i])))
        return prev.fn;
      hooks.values[index] = { fn, deps };
      return fn;
    },
    useMemo: (factory: () => unknown) => factory(),
    useEffect: (fn: () => unknown, deps?: unknown[]) => {
      const index = hooks.cursor++;
      const prev = hooks.prevDeps[index];
      const changed =
        !deps ||
        !prev ||
        deps.length !== prev.length ||
        deps.some((d, i) => !Object.is(d, prev[i]));
      if (changed) {
        hooks.prevDeps[index] = deps;
        hooks.effects.push({ fn, deps, index });
      }
    },
    useState: (initial: unknown) => {
      const index = hooks.cursor++;
      if (!(index in hooks.values))
        hooks.values[index] =
          typeof initial === "function" ? initial() : initial;
      return [
        hooks.values[index],
        (next: unknown) => {
          hooks.values[index] =
            typeof next === "function" ? next(hooks.values[index]) : next;
        },
      ];
    },
    useRef: (initial: unknown) => {
      const index = hooks.cursor++;
      if (!(index in hooks.values)) hooks.values[index] = { current: initial };
      return hooks.values[index];
    },
  };
});

type Node = ReactElement<Record<string, unknown>>;

function elements(node: ReactNode): Node[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Record<string, unknown>>(child)
      ? [child as Node, ...elements(child.props.children as ReactNode)]
      : [],
  );
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<Record<string, unknown>>(node))
    return textOf(node.props.children as ReactNode);
  return "";
}

function runRender<T>(fn: () => T): T {
  hooks.cursor = 0;
  hooks.effects = [];
  const out = fn();
  for (const effect of hooks.effects) {
    hooks.cleanups[effect.index]?.();
    const cleanup = effect.fn();
    hooks.cleanups[effect.index] =
      typeof cleanup === "function" ? (cleanup as () => void) : undefined;
  }
  return out;
}

function unmount() {
  for (const cleanup of hooks.cleanups) cleanup?.();
}

function findButton(nodes: Node[], labelIncludes: string): Node {
  const found = nodes.find(
    (n) => n.type === "button" && textOf(n).includes(labelIncludes),
  );
  if (!found) {
    throw new Error(
      `Button "${labelIncludes}" not found. Buttons: ${nodes
        .filter((n) => n.type === "button")
        .map((n) => textOf(n))
        .join(" | ")}`,
    );
  }
  return found;
}

async function flushAsync() {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
}

function findInputByLabel(nodes: Node[], labelIncludes: string): Node {
  const label = nodes.find(
    (n) => n.type === "label" && textOf(n).includes(labelIncludes),
  );
  if (!label) throw new Error(`Label "${labelIncludes}" not found.`);
  const input = elements(label).find((n) => n.type === "input");
  if (!input) throw new Error(`Input under "${labelIncludes}" not found.`);
  return input;
}

function builtinInfo(
  overrides: Partial<BuiltinModelInfo> = {},
): BuiltinModelInfo {
  return {
    model_id: "BAAI/bge-m3:0123456789abcdef0123456789abcdef01234567",
    display_name: "BAAI/bge-m3",
    total_bytes: 2_290_000_000,
    license: "MIT",
    source_url: "https://huggingface.co/BAAI/bge-m3",
    profile_id: null,
    compute_device: "cpu",
    gpu_available: false,
    gpu_runtime: {
      state: "no_nvidia_gpu",
      gpu_name: null,
      driver_version: null,
      minimum_driver: 580,
      download_bytes: 1_330_778_450,
      required_free_bytes: 3_992_335_350,
      operation: null,
    },
    ...overrides,
  };
}

function makeBuiltin(
  overrides: Partial<BuiltinModelController> = {},
): BuiltinModelController {
  return {
    info: builtinInfo(),
    operation: null,
    gpuOperation: null,
    pending: false,
    error: "",
    deviceError: "",
    download: vi.fn(async () => undefined),
    installGpu: vi.fn(async () => undefined),
    changeDevice: vi.fn(async () => undefined),
    cancel: vi.fn(async () => undefined),
    refresh: vi.fn(async () => undefined),
    ...overrides,
  };
}

function baseProps(
  overrides: Partial<ModelSetupWorkspaceProps> = {},
): ModelSetupWorkspaceProps {
  return {
    locale: "zh-TW",
    connections: [],
    chatProfiles: [],
    embeddingProfiles: [],
    analysisSelection: null,
    analysisSelectionPending: false,
    analysisSelectionError: "",
    chatPending: false,
    chatConnectionPending: false,
    chatConnectionError: "",
    chatError: "",
    embeddingPending: false,
    embeddingError: "",
    builtinOverride: makeBuiltin(),
    onSaveConnection: vi.fn(async () => null),
    onLoadInstalled: vi.fn(async () => ({
      status: "loaded" as const,
      models: [],
    })),
    onSaveChatProfile: vi.fn(async () => null),
    onProbeChatProfile: vi.fn(async () => null),
    onProbeEmbeddingProfile: vi.fn(async () => null),
    onSelectAnalysis: vi.fn(),
    onContinue: vi.fn(),
    onStartManual: vi.fn(),
    chatConnectionView: null,
    chatView: null,
    embeddingConnectionView: null,
    embeddingView: null,
    ...overrides,
  };
}

beforeEach(() => {
  hooks.values = [];
  hooks.cursor = 0;
  hooks.effects = [];
  hooks.prevDeps = [];
  hooks.cleanups = [];
  hooks.idCounter = 0;
});

afterEach(() => {
  unmount();
  vi.useRealTimers();
});

describe("ModelSetupWorkspace interactions", () => {
  it("runs the Ollama chain in order and passes the returned service object to model listing", async () => {
    const order: string[] = [];
    const createdConn: ModelConnectionView = {
      connection_id: "ollama-new",
      display_name: "Ollama",
      provider: "ollama",
      source: "managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: false,
      status: "configured",
    };
    const createdProfile: ChatProfileView = {
      profile_id: "chat-new",
      connection_id: "ollama-new",
      connection_revision: 1,
      model_id: "qwen3.5:9b",
      status: "probe",
      active: false,
      observed_model_id: null,
      last_error_code: null,
      last_probed_at: null,
    };
    const probedProfile: ChatProfileView = {
      ...createdProfile,
      status: "ready",
      observed_model_id: "qwen3.5:9b",
      last_probed_at: "2026-12-16T00:00:00Z",
    };

    const props = baseProps({
      onSaveConnection: vi.fn(async (draft: ModelConnectionDraft) => {
        order.push(`save-conn:${draft.provider}:${draft.base_url}`);
        // Intentionally do NOT mutate props.connections yet, proving step 2 uses the returned object!
        return createdConn;
      }),
      onLoadInstalled: vi.fn(async (conn: ModelConnectionView) => {
        order.push(`list:${conn.connection_id}`);
        // Include an embedding-named model too: must NOT filter by name!
        return {
          status: "loaded" as const,
          models: ["qwen3.5:9b", "nomic-embed-text:latest"],
        };
      }),
      onSaveChatProfile: vi.fn(async (draft: ChatProfileDraft) => {
        order.push(`save-chat:${draft.connection_id}:${draft.model_id}`);
        return createdProfile;
      }),
      onProbeChatProfile: vi.fn(async (profileId: string) => {
        order.push(`probe-chat:${profileId}`);
        props.connections = [createdConn];
        props.chatProfiles = [probedProfile];
        return probedProfile;
      }),
    });

    const view = () => elements(runRender(() => ModelSetupWorkspace(props)));

    // Mount makes zero requests.
    let nodes = view();
    expect(order).toEqual([]);

    // Click 1: pick Ollama
    (findButton(nodes, "這台電腦的 Ollama").props.onClick as () => void)();
    nodes = view();
    expect(textOf(nodes)).toContain("http://127.0.0.1:11434");

    // Click 2: connect & list
    (
      findButton(nodes, "連接 Ollama，列出我的模型").props.onClick as () => void
    )();
    await flushAsync();
    nodes = view();
    expect(order).toEqual([
      "save-conn:ollama:http://127.0.0.1:11434",
      "list:ollama-new",
    ]);
    // Both models shown (no guessing by name) + required sentence
    expect(textOf(nodes)).toContain(
      "選一個能聊天的模型。不確定就先選，下一步會測試。",
    );
    expect(textOf(nodes)).toContain("qwen3.5:9b");
    expect(textOf(nodes)).toContain("nomic-embed-text:latest");

    // Click 3: pick a model
    (findButton(nodes, "qwen3.5:9b").props.onClick as () => void)();
    nodes = view();

    // Click 4: use and test
    (findButton(nodes, "使用這個模型並測試").props.onClick as () => void)();
    await flushAsync();
    nodes = view();
    expect(order).toEqual([
      "save-conn:ollama:http://127.0.0.1:11434",
      "list:ollama-new",
      "save-chat:ollama-new:qwen3.5:9b",
      "probe-chat:chat-new",
    ]);
    // Passing test does not auto-select!
    expect(props.onSelectAnalysis).not.toHaveBeenCalled();
    // Row 1 collapsed with checkmark, Row 2 auto-opened
    const bodies = nodes.filter(
      (n) => n.props.className === "model-checklist__body",
    );
    expect(bodies[0].props.hidden).toBe(true);
    expect(bodies[1].props.hidden).toBe(false);

    // Click 5: tick consent in Row 2
    const consent = nodes.find(
      (n) =>
        n.type === CheckboxField &&
        textOf(n).includes("我同意下載到這台電腦，也看過授權"),
    )!;
    expect(findButton(nodes, "下載並測試（2.29 GB）").props.disabled).toBe(
      true,
    );
    (consent.props.onChange as (e: { target: { checked: boolean } }) => void)({
      target: { checked: true },
    });
    nodes = view();
    expect(findButton(nodes, "下載並測試（2.29 GB）").props.disabled).toBe(
      false,
    );

    // Click 6: download and test
    (findButton(nodes, "下載並測試（2.29 GB）").props.onClick as () => void)();
    await flushAsync();
    expect(props.builtinOverride!.download).toHaveBeenCalledOnce();

    // Simulate download + embedding probe completing
    props.embeddingProfiles = [
      {
        profile_id: "emb-builtin",
        provider: "builtin_onnx",
        model_id: "BAAI/bge-m3",
        dimension: 1024,
        connection_revision: 0,
        normalized: true,
        connection_reference: null,
        status: "ready",
        active: false,
        last_error_code: null,
        last_probed_at: "2026-12-16T00:00:00Z",
        compute_device: "cpu",
      },
    ];
    nodes = view();

    // Click 7: confirm submits the displayed pair!
    const confirm = findButton(nodes, "使用這兩項，去選專案");
    expect(confirm.props.disabled).toBe(false);
    (confirm.props.onClick as () => void)();
    expect(props.onSelectAnalysis).toHaveBeenCalledExactlyOnceWith(
      "chat-new",
      "emb-builtin",
      0,
    );
  });

  it("reuses existing Ollama services without duplicating or overwriting, and updates only its own created service on URL retry", async () => {
    const hostOllama: ModelConnectionView = {
      connection_id: "environment-chat",
      display_name: "Environment Ollama",
      provider: "ollama",
      source: "host-managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: false,
      status: "configured",
    };
    const newConn: ModelConnectionView = {
      connection_id: "created-here",
      display_name: "Ollama",
      provider: "ollama",
      source: "managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: false,
      status: "configured",
    };
    const saveCalls: Array<{ draft: ModelConnectionDraft; id?: string }> = [];
    const listCalls: string[] = [];
    const props = baseProps({
      connections: [hostOllama],
      onSaveConnection: vi.fn(
        async (draft: ModelConnectionDraft, id?: string) => {
          saveCalls.push({ draft, id });
          const saved = id ? { ...newConn, revision: 2 } : newConn;
          props.connections = [hostOllama, saved];
          return saved;
        },
      ),
      onLoadInstalled: vi.fn(async (conn: ModelConnectionView) => {
        listCalls.push(conn.connection_id);
        return { status: "failed" as const, models: [] };
      }),
    });

    const view = () => elements(runRender(() => ModelSetupWorkspace(props)));
    let nodes = view();
    (findButton(nodes, "這台電腦的 Ollama").props.onClick as () => void)();
    nodes = view();

    // Existing host-managed service is shown by localized name
    (findButton(nodes, "環境預設連線（回答）").props.onClick as () => void)();
    nodes = view();
    (findButton(nodes, "列出我的模型").props.onClick as () => void)();
    await flushAsync();
    nodes = view();
    expect(saveCalls).toHaveLength(0);
    expect(listCalls).toEqual(["environment-chat"]);

    // Switch to another URL after failure -> creates a new service, never overwrites host-managed
    const useOtherUrl = findButton(nodes, "改用其他網址");
    expect(useOtherUrl.props.className).toBe("px-button px-button--secondary");
    (useOtherUrl.props.onClick as () => void)();
    nodes = view();
    const urlInput = findInputByLabel(nodes, "Ollama 網址");
    (urlInput.props.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "http://127.0.0.1:11435" },
    });
    nodes = view();
    (
      findButton(nodes, "連接 Ollama，列出我的模型").props.onClick as () => void
    )();
    await flushAsync();
    nodes = view();
    expect(saveCalls).toHaveLength(1);
    expect(saveCalls[0].id).toBeUndefined();
    expect(saveCalls[0].draft.base_url).toBe("http://127.0.0.1:11435");

    // Change URL again -> updates created-here (PUT), never creates a duplicate or touches environment-chat
    const urlInput2 = findInputByLabel(nodes, "Ollama 網址");
    (urlInput2.props.onChange as (e: { target: { value: string } }) => void)({
      target: { value: "http://127.0.0.1:11436" },
    });
    nodes = view();
    (findButton(nodes, "重試").props.onClick as () => void)();
    await flushAsync();
    expect(saveCalls).toHaveLength(2);
    expect(saveCalls[1].id).toBe("created-here");
    expect(saveCalls[1].draft.base_url).toBe("http://127.0.0.1:11436");
  });

  it("shows distinct messages for empty vs failed Ollama model lists, each with retry and manual model input", async () => {
    const conn: ModelConnectionView = {
      connection_id: "ollama-1",
      display_name: "Ollama",
      provider: "ollama",
      source: "managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: false,
      status: "configured",
    };
    let nextResult: { status: "loaded" | "failed"; models: string[] } = {
      status: "loaded",
      models: [],
    };
    const props = baseProps({
      locale: "en",
      onSaveConnection: vi.fn(async () => conn),
      onLoadInstalled: vi.fn(async () => nextResult),
    });

    const view = () => elements(runRender(() => ModelSetupWorkspace(props)));
    let nodes = view();
    (
      findButton(nodes, "Ollama on this computer").props.onClick as () => void
    )();
    nodes = view();
    (
      findButton(nodes, "Connect to Ollama and list my models").props
        .onClick as () => void
    )();
    await flushAsync();
    nodes = view();
    const emptyText = textOf(nodes);
    expect(emptyText).toContain(
      "No models are installed in this Ollama service",
    );
    expect(findButton(nodes, "Retry")).toBeDefined();
    expect(findInputByLabel(nodes, "Enter model name manually")).toBeDefined();

    // Now simulate failed listing on retry
    nextResult = { status: "failed", models: [] };
    (findButton(nodes, "Retry").props.onClick as () => void)();
    await flushAsync();
    nodes = view();
    const failedText = textOf(nodes);
    expect(failedText).toContain("Could not reach this Ollama service");
    expect(failedText).not.toContain("No models are installed");
    expect(findButton(nodes, "Retry")).toBeDefined();
    expect(findInputByLabel(nodes, "Enter model name manually")).toBeDefined();
  });

  it("reuses an existing chat profile and never creates a duplicate when retrying a failed test", async () => {
    const conn: ModelConnectionView = {
      connection_id: "ollama-1",
      display_name: "My Local Ollama",
      provider: "ollama",
      source: "managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: false,
      status: "configured",
    };
    const existingProfile: ChatProfileView = {
      profile_id: "existing-profile",
      connection_id: "ollama-1",
      connection_revision: 1,
      model_id: "llama3.2:3b",
      status: "probe_failed",
      active: false,
      observed_model_id: null,
      last_error_code: "PROVIDER_TIMEOUT",
      last_probed_at: "2026-12-16T00:00:00Z",
    };
    let probeAttempt = 0;
    const props = baseProps({
      connections: [conn],
      chatProfiles: [existingProfile],
      onLoadInstalled: vi.fn(async () => ({
        status: "loaded" as const,
        models: ["llama3.2:3b", "fresh-model:7b"],
      })),
      onSaveChatProfile: vi.fn(async (draft: ChatProfileDraft) => ({
        profile_id: "created-once",
        connection_id: draft.connection_id,
        connection_revision: 1,
        model_id: draft.model_id,
        status: "probe",
        active: false,
        observed_model_id: null,
        last_error_code: null,
        last_probed_at: null,
      })),
      onProbeChatProfile: vi.fn(async (profileId: string) => {
        probeAttempt += 1;
        if (probeAttempt <= 2) {
          return {
            ...existingProfile,
            profile_id: profileId,
            status: "probe_failed",
            last_error_code: "PROVIDER_HTTP_503",
            last_error_message: "Model loading",
          };
        }
        return {
          ...existingProfile,
          profile_id: profileId,
          status: "ready",
          last_error_code: null,
          last_error_message: null,
          last_probed_at: "2026-12-16T00:01:00Z",
        };
      }),
    });

    const view = () => elements(runRender(() => ModelSetupWorkspace(props)));
    let nodes = view();
    (findButton(nodes, "這台電腦的 Ollama").props.onClick as () => void)();
    nodes = view();
    (findButton(nodes, "My Local Ollama").props.onClick as () => void)();
    nodes = view();
    (findButton(nodes, "列出我的模型").props.onClick as () => void)();
    await flushAsync();
    nodes = view();

    // Pick model that already has a profile -> reuses existing-profile, zero save calls!
    (findButton(nodes, "llama3.2:3b").props.onClick as () => void)();
    nodes = view();
    (findButton(nodes, "使用這個模型並測試").props.onClick as () => void)();
    await flushAsync();
    nodes = view();
    expect(props.onSaveChatProfile).not.toHaveBeenCalled();
    expect(props.onProbeChatProfile).toHaveBeenCalledWith("existing-profile");
    // Provider text is shown on failure
    expect(textOf(nodes)).toContain("HTTP 503: Model loading");

    // Pick fresh model -> creates once, fails test, retry probes same profile without second create!
    (findButton(nodes, "fresh-model:7b").props.onClick as () => void)();
    nodes = view();
    (findButton(nodes, "使用這個模型並測試").props.onClick as () => void)();
    await flushAsync();
    nodes = view();
    expect(props.onSaveChatProfile).toHaveBeenCalledTimes(1);
    (findButton(nodes, "使用這個模型並測試").props.onClick as () => void)();
    await flushAsync();
    expect(props.onSaveChatProfile).toHaveBeenCalledTimes(1);
    expect(props.onProbeChatProfile).toHaveBeenLastCalledWith("created-once");
  });

  it("handles cloud API key chain: clears key on submit and switch, keeps service on failure, allows correction", async () => {
    const savedConn: ModelConnectionView = {
      connection_id: "cloud-1",
      display_name: "Cloud AI",
      provider: "openai_compatible",
      source: "managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: true,
      status: "configured",
    };
    const saveConnCalls: Array<{ draft: ModelConnectionDraft; id?: string }> =
      [];
    const saveProfileCalls: Array<{ draft: ChatProfileDraft; id?: string }> =
      [];
    let failProbe = true;

    const props = baseProps({
      locale: "en",
      onSaveConnection: vi.fn(
        async (draft: ModelConnectionDraft, id?: string) => {
          saveConnCalls.push({ draft, id });
          const result = id ? { ...savedConn, revision: 2 } : savedConn;
          props.connections = [result];
          return result;
        },
      ),
      onSaveChatProfile: vi.fn(async (draft: ChatProfileDraft, id?: string) => {
        saveProfileCalls.push({ draft, id });
        return {
          profile_id: id ?? "cloud-chat-1",
          connection_id: draft.connection_id,
          connection_revision: 1,
          model_id: draft.model_id,
          status: "probe",
          active: false,
          observed_model_id: null,
          last_error_code: null,
          last_probed_at: null,
        };
      }),
      onProbeChatProfile: vi.fn(async (profileId: string) => ({
        profile_id: profileId,
        connection_id: "cloud-1",
        connection_revision: 1,
        model_id: "gpt-4o-mini",
        status: failProbe ? "probe_failed" : "ready",
        active: false,
        observed_model_id: failProbe ? null : "gpt-4o-mini",
        last_error_code: failProbe ? "PROVIDER_HTTP_401" : null,
        last_error_message: failProbe ? "Incorrect API key provided" : null,
        last_probed_at: "2026-12-16T00:00:00Z",
      })),
    });

    const view = () => elements(runRender(() => ModelSetupWorkspace(props)));
    let nodes = view();
    (findButton(nodes, "Cloud AI API key").props.onClick as () => void)();
    nodes = view();

    // States charge and project-text transmission warning before button
    expect(textOf(nodes)).toContain("may charge");
    expect(textOf(nodes)).toContain("text from the projects you choose");

    // Fill all three fields
    (
      findInputByLabel(nodes, "Service URL (API address)").props
        .onChange as (e: { target: { value: string } }) => void
    )({ target: { value: "https://api.example.test/v1" } });
    (
      findInputByLabel(nodes, "API key").props.onChange as (e: {
        target: { value: string };
      }) => void
    )({ target: { value: "sk-secret-canary" } });
    (
      findInputByLabel(nodes, "Model name").props.onChange as (e: {
        target: { value: string };
      }) => void
    )({ target: { value: "gpt-4o-mini" } });
    nodes = view();

    // Switching choice clears the key immediately
    (findButton(nodes, "I don't have either").props.onClick as () => void)();
    nodes = view();
    expect(textOf(nodes)).toContain("You can write a draft manually first.");
    const ollamaLink = nodes.find((n) => n.type === "a");
    expect(ollamaLink?.props.href).toBe("https://ollama.com/download");
    expect(ollamaLink?.props.className).toBe("px-button px-button--secondary");
    expect(ollamaLink?.props.target).toBe("_blank");
    (
      findButton(nodes, "Write a draft manually first").props
        .onClick as () => void
    )();
    expect(props.onStartManual).toHaveBeenCalledOnce();

    // Switch back to Cloud AI -> key input is empty, URL/model preserved
    (findButton(nodes, "Cloud AI API key").props.onClick as () => void)();
    nodes = view();
    expect(findInputByLabel(nodes, "API key").props.value).toBe("");
    expect(
      findInputByLabel(nodes, "Service URL (API address)").props.value,
    ).toBe("https://api.example.test/v1");

    // Re-enter key and submit -> probe fails with 401
    (
      findInputByLabel(nodes, "API key").props.onChange as (e: {
        target: { value: string };
      }) => void
    )({ target: { value: "sk-bad-key" } });
    nodes = view();
    const form = nodes.find((n) => n.type === "form")!;
    (form.props.onSubmit as (e: { preventDefault: () => void }) => void)({
      preventDefault: vi.fn(),
    });
    await flushAsync();
    nodes = view();
    expect(findInputByLabel(nodes, "API key").props.value).toBe("");
    expect(textOf(nodes)).toContain("HTTP 401: Incorrect API key provided");
    expect(textOf(nodes)).toContain("key you entered was cleared");
    expect(saveConnCalls).toHaveLength(1);
    expect(saveConnCalls[0].draft.provider).toBe("openai_compatible");

    // Retry with fixed key -> updates saved service (PUT cloud-1), reuses profile without duplicate!
    failProbe = false;
    (
      findInputByLabel(nodes, "API key").props.onChange as (e: {
        target: { value: string };
      }) => void
    )({ target: { value: "sk-good-key" } });
    nodes = view();
    const form2 = nodes.find((n) => n.type === "form")!;
    (form2.props.onSubmit as (e: { preventDefault: () => void }) => void)({
      preventDefault: vi.fn(),
    });
    await flushAsync();
    nodes = view();
    expect(saveConnCalls).toHaveLength(2);
    expect(saveConnCalls[1].id).toBe("cloud-1");
    expect(saveConnCalls[1].draft.credential_action).toBe("replace");
    expect(saveProfileCalls).toHaveLength(1);
    expect(findInputByLabel(nodes, "API key").props.value).toBe("");
  });

  it("auto-tests built-in model once only after a download started here, never after reload", async () => {
    vi.useFakeTimers();
    let pollCount = 0;
    const onStartedDownloadSucceeded = vi.fn();
    const onProfilesChanged = vi.fn(async () => undefined);

    // Case 1: Reload with an already-succeeded operation -> NEVER auto-tests!
    const reloadRequest: AdminRequest = async <T,>(
      path: string,
    ): Promise<T> => {
      if (path === "/api/admin/embedding-models/builtin") {
        return {
          ...builtinInfo({ profile_id: "emb-builtin" }),
          operation: {
            operation_id: "old-op",
            profile_id: "emb-builtin",
            model_id: "BAAI/bge-m3",
            status: "succeeded",
            completed: 2_290_000_000,
            total: 2_290_000_000,
            error_code: null,
          },
        } as T;
      }
      throw new Error(`Unexpected ${path}`);
    };
    runRender(() =>
      useBuiltinModel({
        locale: "en",
        request: reloadRequest,
        onProfilesChanged,
        onStartedDownloadSucceeded,
      }),
    );
    await vi.runAllTimersAsync();
    expect(onStartedDownloadSucceeded).not.toHaveBeenCalled();

    // Reset hooks for Case 2: Download started here -> polls -> succeeds -> auto-tests ONCE!
    unmount();
    hooks.values = [];
    hooks.cursor = 0;
    hooks.effects = [];
    hooks.prevDeps = [];
    hooks.cleanups = [];

    const runningOp: BuiltinModelOperation = {
      operation_id: "op-here",
      profile_id: "emb-builtin",
      model_id: "BAAI/bge-m3",
      status: "running",
      completed: 1_000_000_000,
      total: 2_290_000_000,
      error_code: null,
    };
    const doneOp: BuiltinModelOperation = {
      ...runningOp,
      status: "succeeded",
      completed: 2_290_000_000,
    };
    let started = false;
    const liveRequest: AdminRequest = async <T,>(
      path: string,
      init?: RequestInit,
    ): Promise<T> => {
      if (path === "/api/admin/embedding-models/builtin") {
        return {
          ...builtinInfo({ profile_id: started ? "emb-builtin" : null }),
          operation: started ? (pollCount > 0 ? doneOp : runningOp) : null,
        } as T;
      }
      if (
        path === "/api/admin/embedding-models/builtin/download" &&
        init?.method === "POST"
      ) {
        started = true;
        return runningOp as T;
      }
      if (path === "/api/admin/embedding-model-operations/op-here") {
        pollCount += 1;
        // React re-renders as soon as the finished operation is stored, before
        // the awaited list refresh: the polling effect is already cleaned up.
        onProfilesChanged.mockImplementationOnce(async () => {
          mountHook();
        });
        return doneOp as T;
      }
      throw new Error(`Unexpected ${path}`);
    };

    const mountHook = () =>
      runRender(() =>
        useBuiltinModel({
          locale: "en",
          request: liveRequest,
          onProfilesChanged,
          onStartedDownloadSucceeded,
        }),
      );
    let controller = mountHook();
    await Promise.resolve();
    controller = mountHook();
    await controller.download();
    controller = mountHook();
    await vi.advanceTimersByTimeAsync(1100);
    controller = mountHook();
    expect(onStartedDownloadSucceeded).toHaveBeenCalledExactlyOnceWith(
      "emb-builtin",
    );
  });

  it("calls onContinue without re-saving when the displayed pair is already confirmed on the server", () => {
    const selection: AnalysisSelectionView = {
      selection: {
        chat_profile_id: "chat-1",
        embedding_profile_id: "emb-1",
        generation: 5,
        updated_at: "2026-12-16T00:00:00Z",
      },
      eligible: true,
      reason: "READY",
      chat: {
        profile_id: "chat-1",
        model_id: "qwen3.5:9b",
        status: "ready",
        connection_revision: 1,
        tested: true,
      },
      embedding: {
        profile_id: "emb-1",
        model_id: "BAAI/bge-m3",
        status: "ready",
        connection_revision: 0,
        tested: true,
      },
    };
    const props = baseProps({
      connections: [
        {
          connection_id: "conn-1",
          display_name: "Ollama",
          provider: "ollama",
          source: "managed",
          revision: 1,
          endpoint_configured: true,
          key_configured: false,
          status: "configured",
        },
      ],
      chatProfiles: [
        {
          profile_id: "chat-1",
          connection_id: "conn-1",
          connection_revision: 1,
          model_id: "qwen3.5:9b",
          status: "ready",
          active: false,
          observed_model_id: "qwen3.5:9b",
          last_error_code: null,
          last_probed_at: "2026-12-16T00:00:00Z",
        },
      ],
      embeddingProfiles: [
        {
          profile_id: "emb-1",
          provider: "builtin_onnx",
          model_id: "BAAI/bge-m3",
          dimension: 1024,
          connection_revision: 0,
          normalized: true,
          connection_reference: null,
          status: "ready",
          active: false,
          last_error_code: null,
          last_probed_at: "2026-12-16T00:00:00Z",
        },
      ],
      analysisSelection: selection,
    });
    const nodes = elements(runRender(() => ModelSetupWorkspace(props)));
    (findButton(nodes, "使用這兩項，去選專案").props.onClick as () => void)();
    expect(props.onContinue).toHaveBeenCalledOnce();
    expect(props.onSelectAnalysis).not.toHaveBeenCalled();
  });

  it("preserves typed input when switching rows and requires fresh consent after cancel", async () => {
    const builtin = makeBuiltin({
      operation: {
        operation_id: "op-run",
        profile_id: "emb-1",
        model_id: "BAAI/bge-m3",
        status: "running",
        completed: 916_000_000,
        total: 2_290_000_000,
        error_code: null,
      },
    });
    const props = baseProps({ locale: "en", builtinOverride: builtin });
    const view = () => elements(runRender(() => ModelSetupWorkspace(props)));
    let nodes = view();

    // Type into Cloud AI URL in Row 1
    (findButton(nodes, "Cloud AI API key").props.onClick as () => void)();
    nodes = view();
    (
      findInputByLabel(nodes, "Service URL (API address)").props
        .onChange as (e: { target: { value: string } }) => void
    )({ target: { value: "https://typed.example.test/v1" } });
    nodes = view();
    // Collapsed Row 2 header shows percentage (40%)
    expect(textOf(nodes)).toContain("Downloading 40%");

    // Expand Row 2 (collapses Row 1) and cancel download
    (findButton(nodes, "Expand").props.onClick as () => void)();
    nodes = view();
    (findButton(nodes, "Cancel download").props.onClick as () => void)();
    await flushAsync();
    expect(builtin.cancel).toHaveBeenCalledOnce();

    // After cancel, consent checkbox is unchecked and resume button stays disabled
    props.builtinOverride = makeBuiltin({
      operation: {
        operation_id: "op-run",
        profile_id: "emb-1",
        model_id: "BAAI/bge-m3",
        status: "cancelled",
        completed: 916_000_000,
        total: 2_290_000_000,
        error_code: null,
      },
    });
    nodes = view();
    const consent = nodes.find((n) => n.type === CheckboxField)!;
    expect(consent.props.checked).toBe(false);
    expect(
      findButton(nodes, "Agree, resume and test (2.29 GB)").props.disabled,
    ).toBe(true);

    // Re-expand Row 1 -> typed URL survived collapsing!
    (findButton(nodes, "Expand").props.onClick as () => void)();
    nodes = view();
    expect(
      findInputByLabel(nodes, "Service URL (API address)").props.value,
    ).toBe("https://typed.example.test/v1");
  });
});
