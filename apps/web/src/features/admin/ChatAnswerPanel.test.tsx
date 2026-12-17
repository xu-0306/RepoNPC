import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ChatAnswerForm } from "./ChatAnswerPanel";
import {
  draftFromAnswerSettings,
  parseChatAnswerDraft,
} from "./chatAnswerSettings";

const settings = { chunk_count: 20, tools_enabled: true };

function render(
  locale: "zh-TW" | "zh-CN" | "en",
  draft = draftFromAnswerSettings(settings),
) {
  return renderToStaticMarkup(
    <ChatAnswerForm
      draft={draft}
      locale={locale}
      notice=""
      onEdit={() => undefined}
      onSave={() => undefined}
      saving={false}
    />,
  );
}

describe("chat answer settings", () => {
  it("round-trips the settings", () => {
    const draft = draftFromAnswerSettings(settings);
    expect(draft).toEqual({ chunkCount: "20", toolsEnabled: true });
    expect(parseChatAnswerDraft(draft)).toEqual(settings);
    expect(
      parseChatAnswerDraft({ chunkCount: " 5 ", toolsEnabled: false }),
    ).toEqual({ chunk_count: 5, tools_enabled: false });
  });

  it.each(["0", "21", "1.5", "", "abc", "-1", "1e1", "100"])(
    "rejects chunk count %j",
    (chunkCount) => {
      expect(
        parseChatAnswerDraft({ chunkCount, toolsEnabled: true }),
      ).toBeNull();
    },
  );

  it("explains both controls in plain language in each language", () => {
    const zh = render("zh-TW");
    expect(zh).toContain("每題給 AI 看幾段專案內容");
    expect(zh).toContain("切成一小段一小段");
    expect(zh).toContain("越慢");
    expect(zh).toContain("回答前讓 AI 先查看專案檔案");
    expect(zh).toContain("只會讀取網站資料裡的內容");
    expect(zh).toContain("更久");
    expect(zh).not.toMatch(/只讀(?!取)/);
    expect(zh).toContain('type="checkbox"');
    expect(zh).toMatch(/<input[^>]*checked/);
    const en = render("en");
    expect(en).toContain(
      "How many passages of project content to give the AI per question",
    );
    expect(en).toContain("small passages");
    expect(en).toContain(
      "Let the AI look through project files before answering",
    );
    expect(en).toContain("only read what is in the website data");
    expect(en).toContain("more slowly");
  });

  it("disables saving and explains an invalid chunk count", () => {
    const markup = render("en", { chunkCount: "21", toolsEnabled: true });
    expect(markup).toContain('role="alert"');
    expect(markup).toMatch(/<button[^>]*disabled[^>]*type="submit"/);
  });

  it("shows the switch off when tools are disabled", () => {
    const markup = render("en", { chunkCount: "8", toolsEnabled: false });
    expect(markup).not.toMatch(/<input[^>]*checked/);
  });
});

it("sweeps Simplified, Traditional, and English admin chrome", () => {
  expectAdminChrome(render);
});
