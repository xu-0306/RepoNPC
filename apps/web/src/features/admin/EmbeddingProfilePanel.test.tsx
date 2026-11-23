import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  EmbeddingProfilePanel,
  embeddingModelName,
} from "./EmbeddingProfilePanel";
import { embeddingProfileErrorMessage } from "./embeddingProfileError";
import { ConfirmButton } from "./ConfirmDialog";

vi.mock("./ConfirmDialog", async (importOriginal) => {
  const original = await importOriginal<typeof import("./ConfirmDialog")>();
  return { ...original, ConfirmButton: vi.fn(original.ConfirmButton) };
});

describe("EmbeddingProfilePanel", () => {
  it("keeps provider tags but hides a built-in artifact revision from the display name", () => {
    const name = "example/doc-encoder";
    const model_id = `${name}:${"a".repeat(40)}`;
    expect(
      embeddingModelName({
        provider: "builtin_onnx",
        model_id,
      }),
    ).toBe(name);
    expect(
      embeddingModelName({
        provider: "ollama",
        model_id,
      }),
    ).toBe(model_id);
  });
  it.each(["zh-TW", "en"] as const)(
    "renders specific test-required and download-in-progress errors in %s",
    (locale) => {
      const messages = [
        [
          "EMBEDDING_PROBE_REQUIRED",
          locale === "zh-TW" ? "請先測試這個模型。" : "Test this model first.",
        ],
        [
          "EMBEDDING_MODEL_OPERATION_ACTIVE",
          locale === "zh-TW"
            ? "模型下載正在進行，請等待完成或取消後再試。"
            : "A model download is in progress; wait for it to finish or cancel it before retrying.",
        ],
      ];
      for (const [code, message] of messages) {
        const markup = renderToStaticMarkup(
          <EmbeddingProfilePanel
            catalog={[]}
            connections={[]}
            error={embeddingProfileErrorMessage(locale, new Error(code))}
            installedModels={[]}
            locale={locale}
            onActivate={vi.fn()}
            onCreate={vi.fn()}
            onDelete={vi.fn()}
            onOllamaDelete={vi.fn()}
            onOllamaPull={vi.fn()}
            onProbe={vi.fn()}
            onRefresh={vi.fn()}
            pending={false}
            profiles={[]}
          />,
        );
        expectAdminChrome((chromeLocale) =>
          renderToStaticMarkup(
            <EmbeddingProfilePanel
              catalog={[]}
              connections={[]}
              error={embeddingProfileErrorMessage(
                chromeLocale,
                new Error(code),
              )}
              installedModels={[]}
              locale={chromeLocale}
              onActivate={vi.fn()}
              onCreate={vi.fn()}
              onDelete={vi.fn()}
              onOllamaDelete={vi.fn()}
              onOllamaPull={vi.fn()}
              onProbe={vi.fn()}
              onRefresh={vi.fn()}
              pending={false}
              profiles={[]}
            />,
          ),
        );
        expect(markup).toContain('role="alert"');
        expect(markup).toContain(message);
      }
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "explains installation and removal separately before confirmation in %s",
    (locale) => {
      vi.mocked(ConfirmButton).mockClear();
      const onOllamaPull = vi.fn();
      const onOllamaDelete = vi.fn();
      renderToStaticMarkup(
        <EmbeddingProfilePanel
          catalog={[]}
          connections={[]}
          error=""
          installedModels={[]}
          locale={locale}
          onActivate={vi.fn()}
          onCreate={vi.fn()}
          onDelete={vi.fn()}
          onOllamaDelete={onOllamaDelete}
          onOllamaPull={onOllamaPull}
          onProbe={vi.fn()}
          onRefresh={vi.fn()}
          pending={false}
          profiles={[
            {
              profile_id: "embedding-1",
              provider: "ollama",
              model_id: "qwen3-embedding:0.6b",
              dimension: 1024,
              normalized: true,
              connection_reference: "ollama-local",
              status: "ready",
              active: false,
              last_error_code: null,
              last_probed_at: "2026-09-10T00:00:00Z",
            },
          ]}
        />,
      );
      const confirmations = new Map(
        vi
          .mocked(ConfirmButton)
          .mock.calls.map(([props]) => [props.children, props]),
      );
      const install = confirmations.get(
        locale === "zh-TW" ? "由 Ollama 安裝模型" : "Install through Ollama",
      )!;
      const remove = confirmations.get(
        locale === "zh-TW" ? "由 Ollama 刪除模型" : "Delete through Ollama",
      )!;
      expect(install.description).toBe(
        locale === "zh-TW"
          ? "模型會下載到這台電腦，需要一些時間與儲存空間。"
          : "The model will download to this computer and needs time and storage space.",
      );
      expect(remove.description).toBe(
        locale === "zh-TW"
          ? "模型會從這台電腦移除，之後要用時需重新下載。"
          : "The model will be removed from this computer. Download it again to use it later.",
      );
      expect(remove.destructive).toBe(true);
      expect(onOllamaPull).not.toHaveBeenCalled();
      expect(onOllamaDelete).not.toHaveBeenCalled();
      install.onConfirm();
      expect(onOllamaPull).toHaveBeenCalledExactlyOnceWith("embedding-1");
      expect(onOllamaDelete).not.toHaveBeenCalled();
      remove.onConfirm();
      expect(onOllamaDelete).toHaveBeenCalledExactlyOnceWith("embedding-1");
    },
  );

  it("renders safe provider-aware controls without credential or URL fields", () => {
    const markup = renderToStaticMarkup(
      <EmbeddingProfilePanel
        catalog={[
          {
            provider: "ollama",
            model_id: "qwen3-embedding:0.6b",
            recommended: true,
            license: "Apache-2.0",
            language_context_notes: "zh-TW, English, and code",
            resource_hint: "approximately 639 MB",
            operations: ["pull", "list", "probe", "delete"],
          },
        ]}
        connections={[
          {
            connection_id: "embedding-gateway",
            display_name: "Embedding gateway",
            provider: "openai_compatible",
            source: "managed",
            revision: 1,
            endpoint_configured: true,
            key_configured: false,
            status: "configured",
          },
        ]}
        error=""
        installedModels={["qwen3-embedding:0.6b"]}
        locale="en"
        onActivate={vi.fn()}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onOllamaDelete={vi.fn()}
        onOllamaPull={vi.fn()}
        onProbe={vi.fn()}
        onRefresh={vi.fn()}
        pending={false}
        profiles={[
          {
            profile_id: "environment",
            provider: "ollama",
            model_id: "qwen3-embedding:0.6b",
            dimension: 1024,
            normalized: true,
            connection_reference: "environment",
            status: "ready",
            active: true,
            last_error_code: null,
            last_probed_at: "2026-08-31T00:00:00Z",
          },
        ]}
      />,
    );

    expect(markup).toContain("Content finder models");
    expect(markup).toContain("qwen3-embedding:0.6b");
    expect(markup).toContain('class="model-brand-icon"');
    expect(markup).toMatch(/<img alt="" src="[^"]+\.svg\?no-inline"\/>/);
    expect(markup).not.toContain("data:image/svg+xml");
    expect(markup).not.toContain("Recommended starter");
    expect(markup).not.toContain("Approved Ollama catalog");
    expect(markup).not.toContain("Installed on the configured Ollama host");
    expect(markup).not.toContain("Apache-2.0");
    expect(markup).not.toContain("live probe remains authoritative");
    expect(markup).toContain("Test model");
    expect(markup).not.toContain("base_url");
    expect(markup).not.toContain("api_key");
    expect(markup).not.toContain('type="password"');
    expect(markup).toContain('id="embedding-profile-model"');
  });

  it("separates analysis testing from public activation and model deletion", () => {
    const markup = renderToStaticMarkup(
      <EmbeddingProfilePanel
        catalog={[]}
        connections={[]}
        error=""
        installedModels={[]}
        locale="en"
        managementActions={false}
        onActivate={vi.fn()}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onOllamaDelete={vi.fn()}
        onOllamaPull={vi.fn()}
        onProbe={vi.fn()}
        onRefresh={vi.fn()}
        pending={false}
        profiles={[
          {
            profile_id: "embedding-1",
            provider: "ollama",
            model_id: "qwen3-embedding:0.6b",
            dimension: 1024,
            normalized: true,
            connection_reference: "ollama-local",
            status: "ready",
            active: false,
            last_error_code: null,
            last_probed_at: "2026-09-10T00:00:00Z",
          },
        ]}
      />,
    );

    expect(markup).toContain("Test model");
    expect(markup).not.toContain(">Activate<");
    expect(markup).not.toContain("Install through Ollama");
    expect(markup).not.toContain("Delete through Ollama");
  });

  it("renders readable Traditional Chinese copy", () => {
    const markup = renderToStaticMarkup(
      <EmbeddingProfilePanel
        catalog={[]}
        connections={[]}
        error=""
        installedModels={[]}
        locale="zh-TW"
        onActivate={vi.fn()}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onOllamaDelete={vi.fn()}
        onOllamaPull={vi.fn()}
        onProbe={vi.fn()}
        onRefresh={vi.fn()}
        pending
        profiles={[]}
      />,
    );

    expect(markup).toContain("資料查找模型");
    expect(markup).toContain("重新整理");
    expect(markup).toContain("正在處理資料查找模型…");
    expect(markup).not.toContain("\uFFFD");
  });
});
