import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("gives sharing progress and links 44px targets and lets preview cards shrink", () => {
  const css = readFileSync(
    new URL("./realUseFlow.css", import.meta.url),
    "utf8",
  );
  expect(css).toMatch(
    /\.pages-share__steps button\s*\{[^}]*min-height: 44px;[^}]*min-width: 44px;/,
  );
  expect(css).toMatch(
    /\.github-share \.publication-actions > a\s*\{[^}]*min-height: 44px;[^}]*min-width: 44px;/,
  );
  expect(css).toMatch(/\.github-share canvas\s*\{[^}]*max-width: 100%;/);
});
