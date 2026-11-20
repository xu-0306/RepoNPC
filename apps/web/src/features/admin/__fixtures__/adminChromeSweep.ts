import { expect } from "vitest";

import { toSimplified } from "../../../i18n/adminChrome";
import parity from "../../../i18n/adminChromeParity.fixture.json";
import { LANGUAGES } from "../../../i18n/languages";

const parityOutputs = new Set(
  Object.values(parity).flatMap((text) => [
    text.trim(),
    ...text.split(/(?<=。)/u).map((part) => part.trim()),
  ]),
);

export function expectAdminChrome(
  render: (locale: "zh-TW" | "zh-CN" | "en") => string,
  preserved: readonly string[] = [],
  sampleContent: readonly string[] = [],
) {
  function chrome(locale: "zh-TW" | "zh-CN" | "en") {
    const markup = render(locale);
    for (const value of preserved) expect(markup).toContain(value);
    const attributes = Array.from(
      markup.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"]*)"/g),
      ([, value]) => value,
    );
    const text = markup.replace(/<[^>]*>/g, "\n").split("\n");
    const excluded = [
      ...preserved,
      ...sampleContent,
      ...LANGUAGES.map(({ endonym }) => endonym),
    ];
    return [...attributes, ...text].map((part) =>
      excluded.reduce((value, raw) => value.replaceAll(raw, ""), part),
    );
  }
  const simplified = chrome("zh-CN");
  const traditional = chrome("zh-TW");
  expect(
    simplified.filter(
      (text) =>
        toSimplified(text) !== text &&
        !parityOutputs.has(text.trim().replace(/^ⓘ\s*/u, "")),
    ),
  ).toEqual([]);
  expect(traditional.some((text) => toSimplified(text) !== text)).toBe(true);
  // Each text must be the zh-TW text converted exactly once (or untouched
  // content): a second conversion pass would change it again (檔案 -> 文件 -> 文档).
  // Dates come from Intl, which formats zh-CN and zh-TW differently by itself.
  const intlDate = /^\d{4}年\d{1,2}月\d{1,2}日/u;
  expect(simplified).toHaveLength(traditional.length);
  expect(
    simplified.flatMap((text, index) =>
      text === traditional[index] ||
      text === toSimplified(traditional[index]) ||
      intlDate.test(text)
        ? []
        : [`${traditional[index]} => ${text}`],
    ),
  ).toEqual([]);
  expect(chrome("en").filter((text) => /[\u3400-\u9fff]/u.test(text))).toEqual(
    [],
  );
}
