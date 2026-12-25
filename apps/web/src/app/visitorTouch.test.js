import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync(new URL("../visitor.css", import.meta.url), "utf8");

it("makes the home link at least 44 by 44 while preserving its 34px artwork", () => {
  const brand = css.match(/\.visitor-brand\s*\{([^}]+)\}/)?.[1] ?? "";
  const mark = css.match(/\.visitor-brand__mark\s*\{([^}]+)\}/)?.[1] ?? "";
  const number = (rule, name) =>
    Number(rule.match(new RegExp(`${name}:\\s*(\\d+)px`))?.[1] ?? 0);
  expect(number(mark, "height")).toBe(34);
  expect(number(mark, "width")).toBe(34);
  expect(number(brand, "min-height")).toBeGreaterThanOrEqual(44);
  expect(number(brand, "min-width")).toBeGreaterThanOrEqual(44);
});

it("preserves line breaks and wraps long URLs in the answer body", () => {
  const body =
    css.match(/\.visitor-page \.turn__body\s*\{([^}]+)\}/g)?.join("\n") ?? "";
  expect(body).toMatch(/overflow-wrap:\s*anywhere/);
  expect(body).toMatch(/white-space:\s*pre-wrap/);
});

it("keeps line breaks and indentation in quoted citation excerpts", () => {
  const shared = readFileSync(
    new URL("../styles.css", import.meta.url),
    "utf8",
  );
  expect(shared).toMatch(
    /\.citations \.citation-excerpt\s*\{[^}]*white-space: pre-wrap;/,
  );
  // The public visitor page loads only visitor.css, not styles.css.
  expect(css).toMatch(
    /\.visitor-page \.citations \.citation-excerpt\s*\{[^}]*white-space: pre-wrap;/,
  );
});

it("gives both citations and processing disclosures at least 44px touch height", () => {
  const summaries =
    css.match(
      /\.visitor-page \.citations > summary,\s*\.visitor-page \.chat-process__details > summary\s*\{([^}]+)\}/,
    )?.[1] ?? "";
  expect(
    Number(summaries.match(/min-block-size:\s*(\d+)px/)?.[1] ?? 0),
  ).toBeGreaterThanOrEqual(44);
  expect(
    Number(summaries.match(/min-inline-size:\s*(\d+)px/)?.[1] ?? 0),
  ).toBeGreaterThanOrEqual(44);

  const citationLink =
    css.match(/\.visitor-page \.citations a\s*\{([^}]+)\}/)?.[1] ?? "";
  expect(
    Number(citationLink.match(/min-block-size:\s*(\d+)px/)?.[1] ?? 0),
  ).toBeGreaterThanOrEqual(44);
});

it("avoids clipping the mobile appearance panel and enforces contrast-safe underlined links", () => {
  expect(css).not.toContain("max-height: 48dvh");
  expect(css).toMatch(/\.visitor-appearance-panel\s*\{[^}]*flex:\s*0 0 auto;/);
  expect(css).toMatch(
    /\.visitor-page\s*\{[^}]*--visitor-link:\s*var\(--px-ink\);/,
  );
  expect(css).toMatch(
    /\.visitor-profile-links a,\s*\.visitor-project-card a\s*\{[^}]*color:\s*var\(--visitor-link\);[^}]*text-decoration:\s*underline;/,
  );
  expect(css).toMatch(
    /\.visitor-page \.citations a,\s*\.visitor-page \.turn a\s*\{[^}]*color:\s*var\(--visitor-link\);[^}]*text-decoration:\s*underline;/,
  );
});
