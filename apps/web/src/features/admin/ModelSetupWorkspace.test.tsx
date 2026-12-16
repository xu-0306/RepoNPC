import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import type { AnalysisSelectionView } from "./analysisSelection";
import type {
  BuiltinModelInfo,
  BuiltinModelOperation,
} from "./BuiltinModelPanel";
import { ChatProfilePanel, type ChatProfileView } from "./ChatProfilePanel";
import {
  EmbeddingProfilePanel,
  type EmbeddingProfileView,
} from "./EmbeddingProfilePanel";
import type { ModelConnectionView } from "./ModelConnectionPanel";
import {
  ModelSetupWorkspace,
  type ModelSetupWorkspaceProps,
} from "./ModelSetupWorkspace";
import {
  analysisConfirmLabel,
  type BuiltinModelController,
} from "./modelSetupChecklist";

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

function builtinController(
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

const connection = (
  id = "conn-1",
  overrides: Partial<ModelConnectionView> = {},
): ModelConnectionView => ({
  connection_id: id,
  display_name: "Ollama",
  provider: "ollama",
  source: "managed",
  revision: 1,
  endpoint_configured: true,
  key_configured: false,
  status: "configured",
  ...overrides,
});

const chatProfile = (
  id = "chat-1",
  overrides: Partial<ChatProfileView> = {},
): ChatProfileView => ({
  profile_id: id,
  connection_id: "conn-1",
  connection_revision: 1,
  model_id: "qwen3.5:9b",
  status: "ready",
  active: false,
  observed_model_id: "qwen3.5:9b",
  last_error_code: null,
  last_probed_at: "2026-12-16T00:00:00Z",
  ...overrides,
});

const embeddingProfile = (
  id = "emb-1",
  overrides: Partial<EmbeddingProfileView> = {},
): EmbeddingProfileView => ({
  profile_id: id,
  provider: "builtin_onnx",
  model_id: "BAAI/bge-m3:0123456789abcdef0123456789abcdef01234567",
  dimension: 1024,
  connection_revision: 0,
  normalized: true,
  connection_reference: null,
  status: "ready",
  active: false,
  last_error_code: null,
  last_probed_at: "2026-12-16T00:00:00Z",
  compute_device: "cpu",
  ...overrides,
});

function workspaceProps(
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
    builtinOverride: builtinController(),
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
    chatConnectionView: <p>CHAT SERVICE FORM</p>,
    chatView: <p>CHAT MODEL FORM</p>,
    embeddingConnectionView: <p>FINDER SERVICE FORM</p>,
    embeddingView: <p>FINDER MODEL FORM</p>,
    guidanceView: <p>DEVICE CHECK AND MODEL GUIDANCE</p>,
    ...overrides,
  };
}

describe("ModelSetupWorkspace", () => {
  it("renders a two-item checklist with first unfinished row open, nothing preselected, and no requests on render", () => {
    const props = workspaceProps();
    const markup = renderToStaticMarkup(<ModelSetupWorkspace {...props} />);
    expectAdminChrome((chromeLocale) =>
      renderToStaticMarkup(
        <ModelSetupWorkspace {...props} locale={chromeLocale} />,
      ),
    );

    // The step page already shows the heading once.
    expect(markup).not.toContain("<h2");
    expect(markup).toContain("這一步只需要做一次，不會公開任何內容。");
    expect(markup).toContain("選一個 AI 幫你寫介紹、回答訪客");
    expect(markup).toContain("讓 NPC 找得到你的專案內容");
    // No rejected wording
    expect(markup).not.toMatch(/內建搜尋|built-in (project )?search/i);
    // Nothing preselected in Row 1 source choices
    expect(markup).not.toContain('aria-pressed="true"');
    // Row 1 expanded, Row 2 collapsed
    expect(markup).toMatch(
      /aria-expanded="true"[^>]*class="model-checklist__toggle"[^>]*>收合/,
    );
    expect(markup).toMatch(
      /aria-expanded="false"[^>]*class="model-checklist__toggle"[^>]*>展開/,
    );
    // Advanced disclosures hold every existing panel
    expect(markup).toContain("CHAT SERVICE FORM");
    expect(markup).toContain("CHAT MODEL FORM");
    expect(markup).toContain("DEVICE CHECK AND MODEL GUIDANCE");
    expect(markup).toContain('id="embedding-external-setup"');
    expect(markup).toContain("FINDER SERVICE FORM");
    expect(markup).toContain("FINDER MODEL FORM");
    // Confirm block is disabled at the end of the step (not a sticky footer)
    expect(markup).not.toContain("<footer");
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>使用這兩項，去選專案/);
    // Zero callbacks fired during render
    expect(props.onSaveConnection).not.toHaveBeenCalled();
    expect(props.onLoadInstalled).not.toHaveBeenCalled();
    expect(props.onSaveChatProfile).not.toHaveBeenCalled();
    expect(props.onProbeChatProfile).not.toHaveBeenCalled();
    expect(props.onProbeEmbeddingProfile).not.toHaveBeenCalled();
    expect(props.onSelectAnalysis).not.toHaveBeenCalled();
    expect(props.builtinOverride!.download).not.toHaveBeenCalled();
  });

  it.each(["zh-TW", "en"] as const)(
    "renders finished rows with checkmark, purpose, model name and Change control, and enables confirm in %s",
    (locale) => {
      const selection: AnalysisSelectionView = {
        selection: {
          chat_profile_id: "chat-1",
          embedding_profile_id: "emb-1",
          generation: 3,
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
      const markup = renderToStaticMarkup(
        <ModelSetupWorkspace
          {...workspaceProps({
            locale,
            connections: [connection()],
            chatProfiles: [chatProfile()],
            embeddingProfiles: [embeddingProfile()],
            analysisSelection: selection,
          })}
        />,
      );

      expect(markup).toContain("✓");
      expect(markup).toContain("qwen3.5:9b");
      expect(markup).toContain("BAAI/bge-m3");
      expect(
        markup.match(new RegExp(locale === "en" ? ">Change<" : ">更換<", "g")),
      ).toHaveLength(2);
      // Both rows collapsed when finished
      expect(markup.match(/aria-expanded="false"/g)).toHaveLength(2);
      // Confirm enabled
      const confirmLabel =
        locale === "en"
          ? "Use these two and choose projects"
          : "使用這兩項，去選專案";
      expect(markup).toContain(`>${confirmLabel}</button>`);
      expect(markup).not.toMatch(
        new RegExp(`<button[^>]*disabled=""[^>]*>${confirmLabel}`),
      );
      expect(markup).not.toMatch(/內建搜尋|built-in (project )?search/i);
    },
  );

  it("opens row 2 by default when row 1 is ready and row 2 is unfinished, rendering dynamic server size/license/source", () => {
    const customInfo = builtinInfo({
      display_name: "Custom/finder-v2",
      total_bytes: 1_450_000_000,
      license: "Apache-2.0",
      source_url: "https://example.org/models/finder-v2",
    });
    const markup = renderToStaticMarkup(
      <ModelSetupWorkspace
        {...workspaceProps({
          connections: [connection()],
          chatProfiles: [chatProfile()],
          builtinOverride: builtinController({ info: customInfo }),
        })}
      />,
    );

    // Row 1 collapsed & done, Row 2 expanded
    expect(markup).toContain("測試通過：qwen3.5:9b");
    expect(markup).toContain("Custom/finder-v2");
    expect(markup).toContain("1.45 GB");
    expect(markup).toContain("Apache-2.0");
    expect(markup).toContain('href="https://example.org/models/finder-v2"');
    expect(markup).toMatch(
      /<button[^>]*disabled=""[^>]*>下載並測試（1\.45 GB）/,
    );
    // Graphics card section stays inside Advanced details (collapsed by default)
    const advancedIndex = markup.indexOf("進階：改用外部服務或顯示卡加速");
    const deviceIndex = markup.indexOf("顯示卡加速（選用）");
    expect(advancedIndex).toBeGreaterThan(-1);
    expect(deviceIndex).toBeGreaterThan(advancedIndex);
    expect(markup).not.toContain(
      '<details class="model-checklist__advanced" open',
    );
  });

  it("shows download percentage in the collapsed row 2 header and keeps cancel visible", () => {
    const op: BuiltinModelOperation = {
      operation_id: "op-1",
      profile_id: "emb-1",
      model_id: "BAAI/bge-m3",
      status: "running",
      completed: 1_145_000_000,
      total: 2_290_000_000,
      error_code: null,
    };
    const markup = renderToStaticMarkup(
      <ModelSetupWorkspace
        {...workspaceProps({
          builtinOverride: builtinController({ operation: op }),
        })}
      />,
    );

    // Row 1 is open (unfinished), so Row 2 is collapsed and its header displays percentage
    expect(markup).toContain("下載中 50%");
    expect(markup).toContain("取消下載");
    expect(markup).toContain('value="1145000000"');
    expect(markup).toContain('max="2290000000"');
  });

  it("shows Test instead of Download when built-in model is already present but untested after reload", () => {
    const untestedBuiltin = embeddingProfile("emb-builtin", {
      status: "probe",
      last_probed_at: null,
    });
    const markup = renderToStaticMarkup(
      <ModelSetupWorkspace
        {...workspaceProps({
          connections: [connection()],
          chatProfiles: [chatProfile()],
          embeddingProfiles: [untestedBuiltin],
          builtinOverride: builtinController({
            info: builtinInfo({ profile_id: "emb-builtin" }),
            operation: null,
          }),
        })}
      />,
    );

    expect(markup).toContain("已下載，待測試");
    expect(markup).toContain(">測試</button>");
    expect(markup).not.toContain("下載並測試");
  });

  it("requires explicit owner choice when several ready models exist and none is selected", () => {
    const markup = renderToStaticMarkup(
      <ModelSetupWorkspace
        {...workspaceProps({
          locale: "en",
          connections: [connection()],
          chatProfiles: [
            chatProfile("chat-a", { model_id: "model-alpha" }),
            chatProfile("chat-b", { model_id: "model-beta" }),
          ],
          embeddingProfiles: [embeddingProfile()],
          analysisSelection: null,
        })}
      />,
    );

    expect(markup).toContain("Choose one of your tested models");
    expect(markup).toContain("model-alpha");
    expect(markup).toContain("model-beta");
    expect(markup).toMatch(
      /<button[^>]*disabled=""[^>]*>Use these two and choose projects/,
    );
  });

  it("tells identical model names apart by service and never claims a test is running while lists load", () => {
    const markup = renderToStaticMarkup(
      <ModelSetupWorkspace
        {...workspaceProps({
          chatPending: true,
          chatConnectionPending: true,
          embeddingPending: true,
          connections: [
            connection("conn-a", { display_name: "Service A" }),
            connection("conn-b", { display_name: "Service B" }),
          ],
          chatProfiles: [
            chatProfile("chat-a", { connection_id: "conn-a" }),
            chatProfile("chat-b", { connection_id: "conn-b" }),
          ],
        })}
      />,
    );
    expect(markup).toContain("Service A");
    expect(markup).toContain("Service B");
    expect(markup).not.toContain("正在測試");
  });

  it("excludes models whose service changed since the test and asks for a retest", () => {
    const markup = renderToStaticMarkup(
      <ModelSetupWorkspace
        {...workspaceProps({
          connections: [connection("conn-1", { revision: 2 })],
          chatProfiles: [chatProfile()],
          embeddingProfiles: [
            embeddingProfile("emb-1", {
              provider: "ollama",
              connection_reference: "conn-1",
              connection_revision: 1,
            }),
          ],
          analysisSelection: {
            selection: {
              chat_profile_id: "chat-1",
              embedding_profile_id: "emb-1",
              generation: 1,
              updated_at: "2026-12-16T00:00:00Z",
            },
            eligible: false,
            reason: "CHAT_MODEL_REVISION_STALE",
            chat: { profile_id: "chat-1", model_id: "m", status: "probe" },
            embedding: { profile_id: "emb-1", model_id: "m", status: "probe" },
          },
        })}
      />,
    );
    expect(markup).not.toContain('data-ready="true"');
    expect(markup).not.toContain("已有通過測試的模型");
    expect(markup).toContain("服務設定已變更。請重新測試對應模型，再繼續。");
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>使用這兩項，去選專案/);
  });

  it.each(["zh-TW", "en"] as const)(
    "keeps the advanced hints naming the real confirm button in %s",
    (locale) => {
      const props = {
        locale,
        connections: [],
        profiles: [],
        pending: false,
        error: "",
        managementActions: false,
        onActivate: vi.fn(),
        onCreate: vi.fn(),
        onDelete: vi.fn(),
        onProbe: vi.fn(),
        onRefresh: vi.fn(),
        onUpdate: vi.fn(),
      };
      for (const panel of [
        <ChatProfilePanel {...props} />,
        <EmbeddingProfilePanel
          {...props}
          catalog={[]}
          installedModels={[]}
          onOllamaDelete={vi.fn()}
          onOllamaPull={vi.fn()}
        />,
      ])
        expect(
          renderToStaticMarkup(panel).match(/<p>([^<]+)<\/p>/)?.[1],
        ).toContain(analysisConfirmLabel(locale));
    },
  );

  it("keeps the return wording when opened from prepare NPC", () => {
    const markup = renderToStaticMarkup(
      <ModelSetupWorkspace
        {...workspaceProps({
          locale: "zh-TW",
          returning: true,
          connections: [connection()],
          chatProfiles: [chatProfile()],
          embeddingProfiles: [embeddingProfile()],
        })}
      />,
    );
    expect(markup).toContain(">完成設定並返回準備 NPC</button>");
  });
});
