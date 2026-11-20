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
    expect(zh).toContain("每題提供給模型的資料塊數量");
    expect(zh).toContain("資料塊是");
    expect(zh).toContain("越慢");
    expect(zh).toContain("讓模型回答前自己查程式（只讀）");
    expect(zh).toContain("更久");
    expect(zh).toContain('type="checkbox"');
    expect(zh).toMatch(/<input[^>]*checked/);
    const en = render("en");
    expect(en).toContain("Data blocks given to the model per question");
    expect(en).toContain("A data block is");
    expect(en).toContain("read-only");
    expect(en).toContain("slower");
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
