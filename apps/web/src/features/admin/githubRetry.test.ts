import { describe, expect, it } from "vitest";

import { githubRateLimitDetail, githubRateLimitMessage } from "./githubRetry";

// 2026-10-20T10:00:00Z + 39m 15s lands on 10:39 UTC; compare through the same
// clock formatter the page uses so the check does not depend on the time zone.
const NOW = Date.parse("2026-10-20T10:00:00Z");
const WAIT = 39 * 60 + 15;

function clock(locale: string): string {
  return new Date(NOW + WAIT * 1000).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

const EXPLANATIONS = {
  "zh-TW": ["60 次", "沒有任何內容遺失", "進度與設定都會保留"],
  "zh-CN": ["60 次", "没有任何内容遗失", "进度与设置都会保留"],
  en: ["60 reads per hour", "Nothing is lost", "your settings are kept"],
  es: ["60 lecturas por hora", "No se pierde nada", "tus ajustes se conservan"],
} as const;

const WAITS = {
  "zh-TW": "請在約 39 分 15 秒 後再試。",
  "zh-CN": "请在约 39 分 15 秒 后再试。",
  en: "Try again in about 39m 15s.",
  es: "Inténtalo de nuevo en unos 39m 15s.",
} as const;

const LATER = /請在約|请在约|Try again in about|Inténtalo de nuevo en unos/;

describe("GitHub pause explanation", () => {
  it.each(["zh-TW", "zh-CN", "en", "es"] as const)(
    "explains the limit, that nothing is lost, the wait and the clock time in %s",
    (locale) => {
      const message = githubRateLimitMessage(locale, WAIT, NOW);

      for (const part of EXPLANATIONS[locale]) {
        expect(message).toContain(part);
      }
      expect(message).toContain(WAITS[locale]);
      expect(message).toContain(clock(locale));
      expect(clock(locale)).toMatch(/^\d{2}:\d{2}$/);
    },
  );

  it.each([
    [
      "zh-TW",
      "請在約 39 分 0 秒 後再試。",
      "請在約 1 小時 10 分 0 秒 後再試。",
    ],
    [
      "zh-CN",
      "请在约 39 分 0 秒 后再试。",
      "请在约 1 小时 10 分 0 秒 后再试。",
    ],
    ["en", "Try again in about 39m 0s.", "Try again in about 1h 10m 0s."],
    [
      "es",
      "Inténtalo de nuevo en unos 39m 0s.",
      "Inténtalo de nuevo en unos 1h 10m 0s.",
    ],
  ] as const)(
    "adds hours to the longer GitHub retry wait in %s",
    (locale, short, long) => {
      expect(githubRateLimitMessage(locale, 39 * 60, NOW)).toContain(short);
      expect(githubRateLimitMessage(locale, 70 * 60, NOW)).toContain(long);
    },
  );

  it.each(["zh-TW", "zh-CN", "en", "es"] as const)(
    "still explains the pause without a wait or clock time in %s",
    (locale) => {
      for (const seconds of [undefined, 0, -5]) {
        const message = githubRateLimitMessage(locale, seconds, NOW);

        for (const part of EXPLANATIONS[locale]) {
          expect(message).toContain(part);
        }
        expect(message).not.toMatch(LATER);
        expect(message).not.toMatch(/\d{2}:\d{2}/);
      }
    },
  );

  it("keeps the detail free of the headline so callers can supply their own", () => {
    expect(githubRateLimitDetail("en", WAIT, NOW)).not.toContain(
      "RepoNPC paused work",
    );
  });
});
