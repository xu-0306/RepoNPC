import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CharacterAssetConverter } from "./CharacterAssetConverter";
import { CHARACTER_STATES } from "../character/CharacterRenderer";
import { suggestedCharacterFilename } from "./characterAssetFilename";

describe("CharacterAssetConverter", () => {
  it.each([
    ["zh-TW", "用提示詞製作新角色", "5 組範例可編輯、複製"],
    ["zh-CN", "用提示词制作新角色", "5 组范例可编辑、拷贝"],
    [
      "en",
      "Create a character with a prompt",
      "Edit and copy 5 example prompts",
    ],
  ] as const)(
    "advertises editable character examples before upload and uses canonical animation order in %s",
    (locale, title, hint) => {
      const markup = renderToStaticMarkup(
        <CharacterAssetConverter
          locale={locale}
          onConvert={vi.fn()}
          onValidate={vi.fn()}
        />,
      );
      const panel =
        markup.match(
          /<details class="character-prompt[^>]*>([\s\S]*?)<\/details>/,
        )?.[1] ?? "";
      const trigger = panel.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/)?.[1];
      expect(trigger).toContain(title);
      expect(trigger).toContain(hint);
      expect(markup.indexOf(title)).toBeLessThan(
        markup.indexOf('id="admin-character-source"'),
      );
      expect(panel.match(/<option /g)).toHaveLength(5);
      expect(panel).toContain(locale === "en" ? "Sheepdog" : "牧羊犬");
      expect(panel).toContain(locale === "en" ? "Rabbit" : "白兔");
      const prompt =
        panel.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)?.[1] ?? "";
      expect(prompt).toContain("256×448");
      expect(prompt).toContain("64×64");
      expect(
        Array.from(prompt.matchAll(/^\d+\. (\w+)/gm), (m) => m[1]),
      ).toEqual(CHARACTER_STATES);
      expect(panel).not.toContain("readOnly");
    },
  );

  it("derives a safe output name without depending on source language or vendor naming", () => {
    expect(suggestedCharacterFilename("My Cat Concept.PNG")).toBe(
      "my-cat-concept.png",
    );
    expect(suggestedCharacterFilename("角色草圖.png")).toBe("character.png");
    expect(suggestedCharacterFilename("../../unsafe name.zip")).toBe(
      "unsafe-name.png",
    );
  });

  it("renders the conversion boundary and fallback download guidance bilingually", () => {
    const zh = renderToStaticMarkup(
      <CharacterAssetConverter
        locale="zh-TW"
        onConvert={vi.fn()}
        onValidate={vi.fn()}
      />,
    );
    expectAdminChrome((chromeLocale) =>
      renderToStaticMarkup(
        <CharacterAssetConverter
          locale={chromeLocale}
          onConvert={vi.fn()}
          onValidate={vi.fn()}
        />,
      ),
    );
    const en = renderToStaticMarkup(
      <CharacterAssetConverter
        locale="en"
        onConvert={vi.fn()}
        onValidate={vi.fn()}
      />,
    );

    for (const markup of [zh, en]) {
      expect(markup).toContain('accept=".png,.zip,image/png,application/zip"');
      expect(markup).toContain('id="admin-character-folder"');
      expect(markup).toContain("webkitdirectory");
      expect(markup).toContain("multiple");
      expect(markup).toContain('value="pixelize"');
      expect(markup).toContain('value="pixel_exact"');
      const inputs = markup.match(/<input[^>]+type="file"[^>]*>/g)!;
      expect(inputs).toHaveLength(2);
      expect(
        inputs.every((input) => input.includes('style="display:none"')),
      ).toBe(true);
      expect(markup).toContain('id="admin-character-source"');
      expect(markup).toContain(
        'class="character-converter__pedestal px-panel px-panel--inset"',
      );
      expect(markup).not.toContain("Choose File");
      const headings = [
        ...markup.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g),
      ];
      expect(headings.filter((heading) => heading[1] === "1")).toHaveLength(1);
      let previousLevel = 0;
      for (const heading of headings) {
        expect(heading[2].replace(/<[^>]*>/g, "").trim()).not.toBe("");
        const level = Number(heading[1]);
        expect(level).toBeLessThanOrEqual(previousLevel + 1);
        previousLevel = level;
      }
    }
    expect(zh).toContain("<h2>動畫預覽</h2>");
    expect(en).toContain("<h2>Animation preview</h2>");
    expect(zh).toContain("製作角色動畫");
    expect(zh).toContain("選擇整個資料夾");
    expect(zh).toContain("進階轉換設定");
    expect(zh).toContain("選擇素材");
    expect(en).toContain("Create character animation");
    expect(en).toContain("Choose a folder");
    expect(en).toContain("Advanced conversion settings");
  });
});
