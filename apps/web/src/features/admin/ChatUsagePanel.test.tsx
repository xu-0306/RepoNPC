import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ChatUsageForm } from "./ChatUsagePanel";
import {
  type ChatUsageView,
  draftFromSettings,
  formatCost,
  parseChatUsageDraft,
} from "./chatUsage";

const view: ChatUsageView = {
  settings: {
    visitor_daily_limit: 10,
    global_daily_ceiling: null,
    input_price_per_million: 3,
    output_price_per_million: 15.5,
    price_currency: "USD",
  },
  environment: {
    global_daily_ceiling: 200,
    input_price_per_million: null,
    output_price_per_million: null,
  },
  days: [
    {
      usage_date: "2026-11-15",
      accepted_count: 4,
      usage_reported_count: 3,
      input_token_count: 1200,
      output_token_count: 340,
      estimated_cost_micros: 8_850,
    },
    {
      usage_date: "2026-11-14",
      accepted_count: 2,
      usage_reported_count: 0,
      input_token_count: null,
      output_token_count: null,
      estimated_cost_micros: null,
    },
  ],
};

function render(
  locale: "zh-TW" | "zh-CN" | "en",
  draft = draftFromSettings(view.settings),
  usageView = view,
) {
  return renderToStaticMarkup(
    <ChatUsageForm
      draft={draft}
      locale={locale}
      notice=""
      onEdit={() => undefined}
      onSave={() => undefined}
      saving={false}
      view={usageView}
    />,
  );
}

describe("chat usage settings", () => {
  it("round-trips settings and treats blank optional fields as unset", () => {
    const draft = draftFromSettings(view.settings);
    expect(draft).toEqual({
      visitorLimit: "10",
      ceiling: "",
      inputPrice: "3",
      outputPrice: "15.5",
      currency: "USD",
    });
    expect(parseChatUsageDraft(draft)).toEqual(view.settings);
    expect(
      parseChatUsageDraft({ ...draft, inputPrice: "", outputPrice: " " }),
    ).toMatchObject({
      input_price_per_million: null,
      output_price_per_million: null,
    });
  });

  it.each([
    { visitorLimit: "0" },
    { visitorLimit: "10001" },
    { visitorLimit: "1.5" },
    { visitorLimit: "" },
    { ceiling: "0" },
    { ceiling: "abc" },
    { inputPrice: "-1" },
    { inputPrice: "1e3" },
    { outputPrice: "1000001" },
    { currency: "" },
    { currency: "123456789" },
  ])("rejects an invalid field %j", (change) => {
    const draft = { ...draftFromSettings(view.settings), ...change };
    expect(parseChatUsageDraft(draft)).toBeNull();
  });

  it("formats micro-units as the currency amount", () => {
    expect(formatCost(8_850, "USD", "en")).toBe("0.0089 USD");
    expect(formatCost(2_500_000, "NT$", "en")).toBe("2.50 NT$");
  });

  it("shows per-visitor wording, the default ceiling hint and every day", () => {
    const zh = render("zh-TW");
    expect(zh).toContain("每位訪客每天最多可以問幾次");
    expect(zh).toContain("留空使用預設值 200");
    expect(zh).toContain("2026-11-15");
    expect(zh).toContain("0.0089 USD");
    expect(zh).toContain("—");
    const en = render("en");
    expect(en).toContain("Questions each visitor can ask per day");
    expect(en).toContain("Empty uses the default 200");
    expect(en).toContain("does not apply");
  });

  it("disables saving and explains an invalid draft", () => {
    const markup = render("en", {
      ...draftFromSettings(view.settings),
      visitorLimit: "0",
    });
    expect(markup).toContain('role="alert"');
    expect(markup).toMatch(/<button[^>]*disabled[^>]*type="submit"/);
  });

  it.each([
    [null, null],
    [3, null],
    [null, 15.5],
    [3, 15.5],
    [0, 0],
  ] as const)(
    "keeps recorded historical cost visible when current prices are cleared (%s, %s)",
    (input, output) => {
      const clearedView = {
        ...view,
        settings: {
          ...view.settings,
          input_price_per_million: null,
          output_price_per_million: null,
        },
        environment: {
          ...view.environment,
          input_price_per_million: input,
          output_price_per_million: output,
        },
      };
      for (const locale of ["zh-TW", "en"] as const) {
        const markup = render(
          locale,
          draftFromSettings(clearedView.settings),
          clearedView,
        );
        expect(markup).toContain("0.0089 USD");
        expect(markup).toContain("1200");
        expect(markup).toContain("340");
      }
    },
  );
});

it("sweeps Simplified, Traditional, and English admin chrome", () => {
  expectAdminChrome(render);
});
