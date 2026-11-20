import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ModelConnectionPanel } from "./ModelConnectionPanel";

describe("ModelConnectionPanel", () => {
  it.each(["zh-TW", "en"] as const)(
    "shows the detected interface in %s and offers no interface choice",
    (locale) => {
      const markup = renderToStaticMarkup(
        <ModelConnectionPanel
          locale={locale}
          pending={false}
          error=""
          connections={[
            {
              connection_id: "api",
              display_name: "Selected service",
              provider: "openai_compatible",
              source: "managed",
              revision: 2,
              endpoint_configured: true,
              key_configured: true,
              status: "configured",
              chat_api: "responses",
            },
          ]}
          onRefresh={vi.fn()}
          onCreate={vi.fn()}
          onUpdate={vi.fn()}
          onDelete={vi.fn()}
        />,
      );
      expectAdminChrome((chromeLocale) =>
        renderToStaticMarkup(
          <ModelConnectionPanel
            locale={chromeLocale}
            pending={false}
            error=""
            connections={[
              {
                connection_id: "api",
                display_name: "Selected service",
                provider: "openai_compatible",
                source: "managed",
                revision: 2,
                endpoint_configured: true,
                key_configured: true,
                status: "configured",
                chat_api: "responses",
              },
            ]}
            onRefresh={vi.fn()}
            onCreate={vi.fn()}
            onUpdate={vi.fn()}
            onDelete={vi.fn()}
          />,
        ),
      );
      expect(markup).toContain("<dd>Responses</dd>");
      expect(markup).toContain(
        locale === "en" ? "Chat API interface" : "聊天 API 接口",
      );
      // The interface is detected when a model is tested, so there is no select.
      expect(markup).not.toContain("model-connection-chat-api");
      expect(markup).not.toContain('<option value="responses">');
    },
  );
  it.each([
    ["zh-TW", "新增 AI 服務"],
    ["en", "Add an AI service"],
  ] as const)("names the add form once in %s", (locale, title) => {
    const markup = renderToStaticMarkup(
      <ModelConnectionPanel
        locale={locale}
        pending={false}
        error=""
        connections={[]}
        onRefresh={vi.fn()}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(markup.split(title)).toHaveLength(2);
    expect(markup).not.toContain("<h3>");
  });
  it("shows safe metadata and an explicit credential-removal path", () => {
    const markup = renderToStaticMarkup(
      <ModelConnectionPanel
        connections={[
          {
            connection_id: "gateway",
            display_name: "Gateway",
            provider: "openai_compatible",
            source: "managed",
            revision: 3,
            endpoint_configured: true,
            key_configured: true,
            status: "configured",
          },
        ]}
        error=""
        locale="en"
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onRefresh={vi.fn()}
        onUpdate={vi.fn()}
        pending={false}
      />,
    );

    expect(markup).toContain("Gateway");
    expect(markup).toContain("Edit");
    expect(markup).toContain('class="model-brand-icon"');
    expect(markup).toContain("OpenAI-compatible");
    expect(markup).not.toContain("unpkg.com");
    expect(markup).not.toContain("https://");
    expect(markup).not.toContain("api_key");
    expect(markup).not.toContain("MODEL_API_KEY");
    expect(markup).toContain('class="model-connection-form"');
    expect(markup).toContain('class="model-connection-form__actions"');
    expect(markup.indexOf("Add an AI service")).toBeLessThan(
      markup.indexOf("Saving a service does not finish model setup."),
    );
  });

  it("provides connection deletion in guided setup", () => {
    const markup = renderToStaticMarkup(
      <ModelConnectionPanel
        connections={[
          {
            connection_id: "gateway",
            display_name: "Gateway",
            provider: "openai_compatible",
            source: "managed",
            revision: 3,
            endpoint_configured: true,
            key_configured: true,
            status: "configured",
          },
        ]}
        error=""
        locale="en"
        managementActions={false}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onRefresh={vi.fn()}
        onUpdate={vi.fn()}
        pending={false}
      />,
    );

    expect(markup).toContain("Edit");
    expect(markup).toContain(">Delete setting<");
    expect(markup).toContain('aria-label="Delete setting: Gateway"');
  });

  it("lets the owner replace or delete the host-provided service for this role", () => {
    const hostConnection = (
      purpose: "chat" | "embedding",
    ): Parameters<typeof ModelConnectionPanel>[0]["connections"][number] => ({
      connection_id: `environment-${purpose}`,
      display_name: `Environment ${purpose}`,
      provider: "ollama",
      source: "host-managed",
      revision: 1,
      endpoint_configured: true,
      key_configured: false,
      status: "configured",
    });
    const markup = renderToStaticMarkup(
      <ModelConnectionPanel
        connections={[hostConnection("chat"), hostConnection("embedding")]}
        error=""
        locale="zh-TW"
        managementActions={false}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onRefresh={vi.fn()}
        onUpdate={vi.fn()}
        pending={false}
        purpose="chat"
      />,
    );

    expect(markup).toContain("環境預設連線（回答）");
    expect(markup).toContain("不是 RepoNPC 內建的 AI 服務");
    expect(markup).toContain("你可以在這裡覆寫或刪除");
    expect(markup).toContain(">編輯<");
    expect(markup).toContain(">刪除設定<");
    expect(markup).toContain('aria-label="刪除設定: 環境預設連線（回答）"');
    expect(markup).not.toContain("Environment embedding");
    expect(markup).not.toContain("環境預設連線（資料查找）");
  });

  it("renders one actionable alert and associates URL failures with the field", () => {
    const markup = renderToStaticMarkup(
      <ModelConnectionPanel
        connections={[]}
        error="The service was not saved. Correct the URL and retry."
        errorCode="INVALID_PROVIDER_URL"
        locale="en"
        notice=""
        onClearError={vi.fn()}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onRefresh={vi.fn()}
        onUpdate={vi.fn()}
        pending={false}
      />,
    );

    expect(markup.match(/role="alert"/g)).toHaveLength(1);
    expect(markup).toContain("Service change not completed");
    expect(markup).toContain("Correct the URL and retry");
    expect(markup).toContain('aria-describedby="model-connection-url-error"');
    expect(markup).toContain('aria-invalid="true"');
  });

  it("announces refresh failures as errors instead of success status", () => {
    const markup = renderToStaticMarkup(
      <ModelConnectionPanel
        connections={[]}
        error=""
        locale="zh-TW"
        notice="服務清單更新失敗"
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onRefresh={vi.fn()}
        onUpdate={vi.fn()}
        pending={false}
      />,
    );

    expect(markup).toContain('<p role="alert">服務清單更新失敗</p>');
    expect(markup).not.toContain('<p role="status">服務清單更新失敗</p>');
  });
});
