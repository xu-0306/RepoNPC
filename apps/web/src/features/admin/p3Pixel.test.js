import { readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";

it.each([
  ["AdminWorkspace.tsx", "COPY"],
  ["OnboardingStepper.tsx", "COPY"],
  ["ModelSetupWorkspace.tsx", "COPY"],
  ["CharacterAssetConverter.tsx", "COPY"],
  ["AppearancePanel.tsx", "appearanceCopy"],
  ["AdminStatusCards.tsx", "ADMIN_MODEL_STATES"],
])("keeps every %s copy key equivalent in zh-TW and en", (file, name) => {
  const source = ts.createSourceFile(
    file,
    readFileSync(new URL(file, import.meta.url), "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let copy;
  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText(source) === name &&
      node.initializer
    ) {
      const value = ts.isAsExpression(node.initializer)
        ? node.initializer.expression
        : node.initializer;
      if (ts.isObjectLiteralExpression(value)) copy = value;
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  expect(copy).toBeDefined();
  const locales = copy.properties.filter(ts.isPropertyAssignment);
  const locale = (id) =>
    locales.find(
      (property) => property.name.getText(source).replaceAll('"', "") === id,
    ).initializer;
  function keys(object) {
    return object.properties
      .filter(ts.isPropertyAssignment)
      .flatMap((property) => {
        const name = property.name.getText(source);
        return [
          name,
          ...(ts.isObjectLiteralExpression(property.initializer)
            ? keys(property.initializer).map((child) => `${name}.${child}`)
            : []),
        ];
      })
      .sort();
  }
  expect(keys(locale("zh-TW"))).toEqual(keys(locale("en")));
});

it("keeps the P3 rules token-only, light-only, responsive and free of retired selectors", () => {
  const css = readFileSync(
    new URL("../../styles.css", import.meta.url),
    "utf8",
  );
  const rules = css.slice(css.indexOf("/* Set F owner shell;"));
  expect(rules).not.toMatch(
    /#[\da-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\s*\(/i,
  );
  expect(rules).not.toMatch(/prefers-color-scheme|data-visitor-mode/);
  expect(rules).toContain("--px-night: 0");
  expect(rules).toContain(
    ".admin-workspace__layout:has(> .onboarding-stepper)",
  );
  expect(rules).toContain("max-width: 760px");
  expect(rules).toContain("min-width: 1024px");
  expect(rules.match(/position: sticky/g)).toHaveLength(1);
  for (const old of [
    ".admin-workspace__guide",
    ".admin-workspace__speech",
    ".admin-workspace__npc",
    ".admin-workspace__mode-switch",
    ".model-role-switch",
    ".model-setup-workspace",
    ".model-role-setup",
    ".character-converter__result",
    ".character-converter__steps",
  ])
    expect(css).not.toContain(old);
});

it("lets checklist and converter content scroll freely, with only the converter action bar sticky", () => {
  const css = readFileSync(
    new URL("../../styles.css", import.meta.url),
    "utf8",
  );
  for (const selector of [
    "model-checklist",
    "model-checklist__row",
    "model-checklist__confirm",
    "character-converter__editor",
    "character-converter__workbench",
  ]) {
    const blocks = [
      ...css.matchAll(new RegExp(`\\.${selector}\\s*\\{([^}]+)\\}`, "g")),
    ];
    expect(blocks.length).toBeGreaterThan(0);
    for (const [, declarations] of blocks)
      expect(declarations).not.toMatch(
        /(?:overflow(?:-y)?\s*:\s*(?:auto|scroll)|(?:^|;)\s*(?:max-)?height\s*:)/,
      );
  }
  const checklistConfirm = [
    ...css.matchAll(/\.model-checklist__confirm\s*\{([^}]+)\}/g),
  ];
  expect(checklistConfirm.length).toBeGreaterThan(0);
  for (const [, declarations] of checklistConfirm)
    expect(declarations).not.toMatch(/position\s*:\s*(?:sticky|fixed)/);
  const converterConfirm = [
    ...css.matchAll(/\.character-converter__confirm\s*\{([^}]+)\}/g),
  ];
  expect(converterConfirm[0][1]).toContain("position: sticky");
  expect(converterConfirm[0][1]).toContain("bottom: 0");
  for (const [, declarations] of converterConfirm)
    expect(declarations).not.toMatch(/position\s*:\s*static/);
  expect(css).toMatch(
    /:has\(> \.character-converter__confirm\)[^{]*\{[^}]*padding-bottom: var\(--character-confirm-height, 84px\)/s,
  );
  const converter = readFileSync(
    new URL("CharacterAssetConverter.tsx", import.meta.url),
    "utf8",
  );
  expect(converter).toContain("ref={reserveCharacterConfirmationSpace}");
  expect(converter).toContain('"--character-confirm-height"');
  expect(converter).toContain("new ResizeObserver(reserve)");
});

it("composes a compact phone header and single-row scrollable navigation without squeezing desktop chrome", () => {
  const css = readFileSync(
    new URL("../../styles.css", import.meta.url),
    "utf8",
  );
  const phone = css.slice(css.lastIndexOf("@media (max-width: 760px)"));
  expect(phone).toMatch(/\.admin-workspace__scene\s*\{\s*display: none/);
  expect(phone).toMatch(
    /\.admin-workspace__header\s*\{[^}]*display: flex;[^}]*flex-wrap: wrap;[^}]*gap: 4px 8px;[^}]*padding: 6px 12px/s,
  );
  expect(phone).toMatch(
    /\.admin-workspace__brand\s*\{[^}]*gap: 8px;[^}]*min-height: 44px/s,
  );
  expect(phone).toMatch(/\.admin-workspace__locale\s*\{[^}]*flex-basis: 100%/s);
  expect(phone).not.toMatch(
    /\.admin-workspace__locale\s*\{[^}]*position:\s*(?:absolute|fixed)/s,
  );
  expect(css).toMatch(
    /\.admin-workspace__locale\s*\{[^}]*display: flex;[^}]*flex-wrap: wrap/s,
  );
  expect(phone).toMatch(
    /\.admin-workspace__utilities\s*\{\s*display: contents/s,
  );
  expect(phone).toMatch(
    /\.admin-workspace__modes\s*\{[^}]*display: flex;[^}]*overflow-x: auto/s,
  );
  expect(phone).toMatch(
    /\.admin-workspace__modes \.px-tab\s*\{[^}]*min-height: 44px;[^}]*white-space: nowrap/s,
  );
  expect(phone).toMatch(
    /\.character-converter__confirm\s*\{[^}]*grid-template-columns: repeat\(2,/s,
  );
  expect(phone).toMatch(
    /\.model-checklist__confirm > button\s*\{\s*width: 100%/s,
  );
});

it("keeps the step-1 checklist responsive, wrapping long names and errors without clipping", () => {
  const css = readFileSync(
    new URL("../../styles.css", import.meta.url),
    "utf8",
  );
  expect(css).toMatch(
    /\.model-checklist__choices\s*\{[^}]*grid-template-columns: repeat\(auto-fit, minmax\(min\(170px, 100%\), 1fr\)\)/s,
  );
  expect(css).toMatch(
    /\.model-checklist__probe-error\s*\{[^}]*overflow-wrap: anywhere;[^}]*white-space: pre-wrap/s,
  );
  const checklistBlock = css.slice(
    css.indexOf(".model-checklist {"),
    css.indexOf(".admin-workspace .px-info[open] {"),
  );
  expect(checklistBlock).not.toMatch(
    /ellipsis|line-clamp|overflow:\s*hidden|white-space:\s*nowrap|position:\s*(?:sticky|fixed)/,
  );
  expect(checklistBlock).toContain("overflow-wrap: anywhere");
});

it("uses pixel base rules without legacy tokens or a model-step remap", () => {
  const css = readFileSync(
    new URL("../../styles.css", import.meta.url),
    "utf8",
  );
  expect(css).toMatch(
    /\.admin-workspace\s+form\s+button\[type="submit"\]:not\(\.px-button\):not\(:disabled\):not\(\s*\[aria-disabled="true"\]\s*\)\s*\{[^}]*background: var\(--px-accent\);[^}]*border-color: var\(--px-line\);[^}]*color: var\(--px-accent-ink\)/s,
  );
  expect(css).toMatch(
    /(?:^|\n)button\s*\{[^}]*border: 2px solid var\(--px-line\);[^}]*border-radius: 0;[^}]*background: var\(--px-surface-alt\);[^}]*box-shadow: 4px 4px 0 var\(--px-shadow\);[^}]*color: var\(--px-ink\)[^}]*font-weight: 400/s,
  );
  expect(css).toMatch(
    /(?:^|\n)button:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\)\s*\{\s*box-shadow: 5px 5px 0 var\(--px-shadow\);\s*transform: translate\(-1px, -1px\);\s*\}/s,
  );
  expect(css).not.toMatch(/--(?:ui|admin)-(?!progress\b)[a-z-]+/);
  expect(css).not.toMatch(/\.model-checklist\s*\{[^}]*--/s);
});

it("keeps phone utility and progress names readable to assistive technology without wrapping chrome", () => {
  const css = readFileSync(
    new URL("../../styles.css", import.meta.url),
    "utf8",
  );
  const phone = css.slice(css.lastIndexOf("@media (max-width: 760px)"));
  expect(phone).toMatch(
    /\.admin-workspace__utilities > \*\s*\{[^}]*flex-shrink: 0;[^}]*white-space: nowrap/s,
  );
  expect(phone).toMatch(
    /\.admin-workspace__modes\s*\{[^}]*overflow-wrap: normal;[^}]*word-break: normal/s,
  );
  const labels = phone.match(
    /\.admin-workspace__utilities \.admin-workspace__utility-label,\s*\.onboarding-stepper__summary-full\s*\{([^}]+)\}/s,
  )?.[1];
  expect(labels).toBeDefined();
  for (const rule of [
    "clip-path: inset(50%)",
    "position: absolute",
    "white-space: nowrap",
    "width: 1px",
    "height: 1em",
  ])
    expect(labels).toContain(rule);
  expect(labels).not.toMatch(/display: none|visibility: hidden/);
  expect(phone).toMatch(/\.admin-workspace__help\s*\{[^}]*min-width: 44px/s);
  expect(css).toMatch(
    /\.onboarding-stepper__summary-compact\s*\{\s*display: none/s,
  );
  expect(phone).toMatch(
    /\.onboarding-stepper__summary-compact\s*\{\s*display: inline/s,
  );
  expect(css).toMatch(
    /\.onboarding-stepper__details > summary\s*\{[^}]*min-height: 44px/s,
  );
});

it("makes phone room above model equipment by tightening gaps and paragraph margins", () => {
  const css = readFileSync(
    new URL("../../styles.css", import.meta.url),
    "utf8",
  );
  const phone = css.slice(css.lastIndexOf("@media (max-width: 760px)"));
  expect(phone).toMatch(
    /\.admin-workspace__layout:has\(> \.onboarding-stepper\)\s*\{[^}]*gap: 12px;[^}]*padding: 12px 16px/s,
  );
  expect(phone).toMatch(
    /\.guided-onboarding\[data-step="models"\][^{]*,[^{]*\.guided-onboarding__header,[^{]*\.guided-onboarding__step--models\s*\{\s*gap: 8px/s,
  );
  expect(css).toMatch(
    /\.guided-onboarding__models-intro > p\s*\{[^}]*margin: 0/s,
  );
  expect(phone).toMatch(
    /\.guided-onboarding__models-intro\s*\{[^}]*display: grid/s,
  );
  const block = phone.match(
    /\.guided-onboarding__navigation-actions\s*>\s*button\s*\{([^}]+)\}/s,
  )?.[1];
  expect(block).toBeDefined();
  expect(block).toContain("min-height: 44px");
  expect(block).toContain("white-space: nowrap");
});
