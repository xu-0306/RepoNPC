import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "../../apps/web/node_modules/vite/dist/node/index.js";
import react from "../../apps/web/node_modules/@vitejs/plugin-react/dist/index.js";

const root = import.meta.dirname;
const work = resolve(process.argv[4] ?? resolve(root, "../../.tmp/walkfix"));
const out = resolve(work, "browser-static");
await mkdir(out, { recursive: true });
await build({
  root,
  configFile: false,
  logLevel: "error",
  plugins: [react()],
  resolve: {
    alias: {
      react: resolve("apps/web/node_modules/react"),
      "react-dom": resolve("apps/web/node_modules/react-dom"),
    },
  },
  build: {
    outDir: out,
    rollupOptions: { input: resolve(root, "walkfix-fixture.html") },
    emptyOutDir: false,
  },
});
const { chromium } = await import(pathToFileURL(process.argv[2]).href);
const browser = await chromium.launch({
  headless: true,
  executablePath: process.argv[3],
});
const page = await browser.newPage();
const result = {};
await page.route("**/*", async (route) => {
  const url = new URL(route.request().url());
  if (url.hostname !== "walkfix.test") return route.abort();
  try {
    await route.fulfill({ path: resolve(out, `.${url.pathname}`) });
  } catch {
    await route.fulfill({ status: 404, body: "" });
  }
});
const open = async (view, width, locale = "zh-TW") => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(
    `http://walkfix.test/walkfix-fixture.html?view=${view}&locale=${locale}`,
  );
  await page.locator("#root > *").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
};
try {
  result.review = [];
  for (const width of [1440, 768, 375]) {
    await open("draft", width);
    await page.locator("details > summary", { hasText: "檢視已確認內容" }).click();
    const values = await page
      .locator(".p4-w2__review-profile dl > div dd")
      .evaluateAll((nodes) =>
        nodes.map((node) => Math.floor(node.getBoundingClientRect().width)),
      );
    assert(values.length > 0 && Math.min(...values) >= 100);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const rowTops = await page
      .locator(".p4-w2__review-profile dl > div[lang]")
      .evaluateAll((columns) =>
        columns.map((column) =>
          Array.from(
            column.children,
            (node) => node.getBoundingClientRect().top,
          ),
        ),
      );
    assert.equal(rowTops.length, 2);
    assert.equal(rowTops[0].length, 6);
    assert.deepEqual(rowTops[0], rowTops[1]);
    result.review.push({ width, narrowestValue: Math.min(...values), rowTops });
  }
  result.header = [];
  for (const width of [375, 320]) {
    await open("visitor", width);
    const measures = await page
      .locator(".visitor-projects-trigger, .visitor-appearance-trigger")
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const lines = new Set();
          const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          for (let text = walker.nextNode(); text; text = walker.nextNode()) {
            if (!text.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(text);
            for (const rect of range.getClientRects())
              if (rect.height > 0 && rect.width > 0)
                lines.add(Math.round(rect.top));
          }
          return {
            lines: lines.size,
            scroll: node.scrollWidth,
            width: node.clientWidth,
            text: node.innerText,
            whiteSpace: getComputedStyle(node).whiteSpace,
            child: node.innerHTML,
          };
        }),
      );
    assert.equal(measures.length, 2);
    result.header.push({ width, measures });
    assert(measures.every((m) => m.lines === 1 && m.scroll <= m.width));
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const input = page.locator(".visitor-question-form textarea");
  const submitted = () => page.locator("#submitted").textContent();
  await input.fill("first line");
  await input.press("End");
  await input.press("Shift+Enter");
  assert.equal(await input.inputValue(), "first line\n");
  for (const event of [{ isComposing: true }, { keyCode: 229 }]) {
    const prevented = await input.evaluate(
      (node, init) =>
        !node.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
            cancelable: true,
            ...init,
          }),
        ),
      event,
    );
    assert.equal(prevented, false);
    assert.equal(await submitted(), "[]");
  }
  await input.press("Enter");
  assert.equal(await submitted(), JSON.stringify(["first line\n"]));
  await page.locator(".visitor-question-form button[type=submit]").click();
  assert.equal(JSON.parse(await submitted()).length, 2);
  result.keyboard = "Enter, Shift+Enter, IME composition, IME 229, send button";

  await open("citations", 375);
  await page.locator(".citations > summary").click();
  const excerpt = page.locator(".citations li > p");
  assert(await excerpt.isVisible());
  const excerptText = await excerpt.textContent();
  assert(
    excerptText.includes(
      "python <skill-dir>/scripts/check_readme_assets.py README.md",
    ),
  );
  assert(excerptText.includes("<img src=x onerror=alert(1)>"));
  assert(!excerptText.includes("flowchart"));
  assert.equal(await excerpt.locator("img").count(), 0);
  result.citations = "Command and fenced HTML shown as text; diagram removed";

  result.projectRetry = [];
  for (const locale of ["zh-TW", "en"]) {
    await open("retry", 768, locale);
    await page.setViewportSize({ width: 768, height: 350 });
    const card = page.locator('[data-analysis-result="fixture/first"]');
    const alert = card.getByRole("alert");
    const diagnostics = page.locator(".p4-w1-diagnostics");
    const original = await alert.textContent();
    const retry = card.getByRole("button");
    await retry.scrollIntoViewIfNeeded();
    await retry.focus();
    const beforeRetry = await page.evaluate(() => scrollY);
    assert(beforeRetry > 0);
    await retry.press("Enter");
    assert(
      await card
        .locator("[data-analysis-status]")
        .evaluate((line) => line === document.activeElement),
    );
    assert.equal(await page.evaluate(() => scrollY), beforeRetry);
    assert(await alert.isVisible());
    assert.notEqual(await alert.textContent(), original);
    assert.equal(await page.locator('[role="alert"]').count(), 1);
    assert.equal(await diagnostics.evaluate((node) => node.open), false);
    await retry.press("Enter");
    assert(
      await card
        .locator("[data-analysis-status]")
        .evaluate((line) => line === document.activeElement),
    );
    assert.equal(await page.evaluate(() => scrollY), beforeRetry);
    assert.equal(await alert.count(), 0);
    await diagnostics.locator("summary").click();
    assert(await diagnostics.locator("section > p").isVisible());
    assert(
      (await diagnostics.locator("section > p").textContent()).includes(
        "fixture/first",
      ),
    );
    result.projectRetry.push({
      locale,
      retainedScrollY: beforeRetry,
      focusedStatus: true,
    });
  }

  await open("contributions", 768);
  const cards = page.locator(".p5-contributions__project");
  const confirmationStatus = page.locator(
    ".p5-contributions__header > [role=status]",
  );
  const beforeConfirmation = await confirmationStatus.textContent();
  await cards
    .nth(1)
    .locator(".p5-contributions__project-heading")
    .press("Space");
  await cards
    .nth(2)
    .locator(".p5-contributions__project-heading")
    .press("Enter");
  const openStates = () =>
    cards.evaluateAll((nodes) => nodes.map((node) => node.open));
  assert.deepEqual(await openStates(), [true, true, true]);
  const button = cards
    .first()
    .locator(".guided-onboarding__proposal-actions > button");
  await button.press("Enter");
  await cards.first().locator("[data-confirmed=true]").waitFor();
  assert.deepEqual(await openStates(), [true, true, true]);
  assert.notEqual(await confirmationStatus.textContent(), beforeConfirmation);
  assert.equal(await confirmationStatus.count(), 1);
  assert.equal(
    await cards
      .first()
      .locator(".guided-onboarding__confirmed[role=status]")
      .count(),
    0,
  );
  result.contribution =
    "Three open cards stayed open and the changed card announced once";

  result.profile = [];
  for (const locale of ["zh-TW", "en"]) {
    await open("profile", 768, locale);
    assert.equal(await page.locator("#guided-profile-github-help").count(), 1);
    const required = page.locator(
      ".p4-w2__profile-fields :is(input, textarea)[required]",
    );
    assert.equal(await required.count(), 8);
    for (const field of await required.all()) {
      const id = await field.getAttribute("id");
      assert.equal(await field.getAttribute("aria-invalid"), null);
      await field.focus();
      await field.press("Tab");
      await page.waitForFunction(
        (fieldId) =>
          document.getElementById(fieldId)?.getAttribute("aria-invalid") ===
          "true",
        id,
        { timeout: 2000 },
      );
      const references = (await field.getAttribute("aria-describedby")).split(
        " ",
      );
      assert(references.includes(`${id}-required`));
      assert(await page.locator(`#${id}-required`).isVisible());
      result.profile.push({ locale, id });
    }
  }

  await open("share", 768);
  const readme = page.locator(
    "button[aria-describedby*=github-share-readme-download-status]",
  );
  const typography = await readme.evaluateAll((nodes) =>
    nodes.map((node) => [
      getComputedStyle(node).fontFamily,
      getComputedStyle(node).fontSize,
    ]),
  );
  assert.equal(typography.length, 2);
  assert.deepEqual(typography[0], typography[1]);
  assert(!typography[0][0].includes("Press Start"));
  result.readme = typography;
} finally {
  await mkdir(resolve(work, "out"), { recursive: true });
  await writeFile(
    resolve(work, "out/browser.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  await browser.close();
}
