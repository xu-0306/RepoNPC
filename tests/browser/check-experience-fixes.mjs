// Run from the repository root; optional argument locates an already installed Playwright.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer as createNetServer } from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const requireWeb = createRequire(path.join(root, "apps/web/package.json"));
const { createServer } = await import(
  pathToFileURL(requireWeb.resolve("vite"))
);
const { default: react } = await import(
  pathToFileURL(requireWeb.resolve("@vitejs/plugin-react"))
);
const { chromium } = await import(
  process.argv[2] ? pathToFileURL(path.resolve(process.argv[2])) : "playwright"
);
const out = path.join(root, ".tmp/fix1/out");
await mkdir(path.join(root, ".tmp/fix1/browser"), { recursive: true });
await writeFile(
  path.join(root, ".tmp/fix1/browser/index.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Experience fixes fixture</title></head><body><div id="root"></div><script type="module" src="/@fs/${root.replaceAll("\\", "/")}/tests/browser/experience-fixes.tsx"></script></body></html>\r\n`,
);
const reservation = createNetServer();
await new Promise((resolve) => reservation.listen(0, "127.0.0.1", resolve));
const port = reservation.address().port;
await new Promise((resolve) => reservation.close(resolve));
const server = await createServer({
  configFile: false,
  root: path.join(root, ".tmp/fix1/browser"),
  plugins: [react()],
  cacheDir: path.join(root, ".tmp/fix1/vite-cache"),
  optimizeDeps: { entries: ["index.html"] },
  resolve: {
    alias: [
      { find: /^react$/, replacement: requireWeb.resolve("react") },
      { find: /^react-dom$/, replacement: requireWeb.resolve("react-dom") },
      {
        find: /^react\/jsx-dev-runtime$/,
        replacement: requireWeb.resolve("react/jsx-dev-runtime"),
      },
      {
        find: /^react\/jsx-runtime$/,
        replacement: requireWeb.resolve("react/jsx-runtime"),
      },
      {
        find: /^react-dom\/client$/,
        replacement: requireWeb.resolve("react-dom/client"),
      },
    ],
  },
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    fs: { allow: [root] },
    watch: { ignored: ["**/runtime-data/**", "**/model-secrets/**"] },
  },
});
let browser;
const checks = [];
const measurements = [];
const verify = (condition, name) => {
  assert(condition, name);
  checks.push(name);
};
try {
  await server.listen();
  console.log(
    `Fixture port ${port}; HTTP ${(await fetch(`http://127.0.0.1:${port}/`)).status}`,
  );
  browser = await chromium.launch({ headless: true, channel: "chrome" });
  for (const locale of ["zh-TW", "zh-CN", "en"]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => console.error(error));
    await page.route("**/api/public/**", async (route) => {
      const url = new URL(route.request().url());
      const tag = url.searchParams.get("locale") ?? locale;
      if (url.pathname.endsWith("character.png")) {
        return route.fulfill({
          contentType: "image/png",
          body: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1cAAAAASUVORK5CYII=",
            "base64",
          ),
        });
      }
      let json = {};
      if (url.pathname.endsWith("profile"))
        json = {
          schema_version: 1,
          locale: tag,
          available_locales: [
            { tag: "zh-TW", endonym: "繁體中文" },
            { tag: "zh-CN", endonym: "简体中文" },
            { tag: "en", endonym: "English" },
          ],
          profile: {
            display_name: "Fixture owner",
            headline: "Headline",
            bio: "Bio",
            greeting: "Greeting",
            location: null,
            avatar_url: null,
            links: [],
          },
          repositories: [],
          suggested_questions: [],
          character: {
            mode: "custom",
            asset_url: "/api/public/character.png",
            revision: 1,
            frame_duration_ms: 160,
            movement: "none",
          },
          index: {
            version: "fixture",
            built_at: "2026-11-13",
            repository_count: 0,
          },
        };
      if (url.pathname.endsWith("status")) json = { chat_available: true };
      if (url.pathname.endsWith("faq"))
        json = { bundle_id: "fixture", locale: tag, entries: [] };
      if (url.pathname.endsWith("chat/stream")) {
        const { message } = route.request().postDataJSON();
        const event = (name, data) =>
          `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
        const body =
          event("progress", { stage: "waiting_model", elapsed_ms: 1 }) +
          (message === "failure"
            ? event("error", {
                error: {
                  code: "REQUEST_FAILED",
                  message: "Synthetic failure",
                  request_id: "fixture",
                },
              })
            : event("metadata", {}) +
              event("token", {
                delta:
                  message === "temporary" || message === "no-content"
                    ? "Synthetic no-match"
                    : "A synthetic timer schedules watering. ".repeat(90),
              }) +
              event("complete", {
                insufficient_evidence:
                  message === "temporary" || message === "no-content",
                no_match_kind:
                  message === "temporary" ? "temporary" : "no_content",
                suggested_questions: [],
              }));
        return route.fulfill({ contentType: "text/event-stream", body });
      }
      return route.fulfill({ json });
    });
    const base = `http://127.0.0.1:${port}/?locale=${locale}`;
    await page.goto(base, { waitUntil: "domcontentloaded" });
    const ask = async (question) => {
      const count = (await page.locator(".chat-process__status").count()) + 1;
      const expected =
        question === "temporary"
          ? locale === "en"
            ? "No answer this time"
            : locale === "zh-CN"
              ? "这次没有答出来"
              : "這次沒有答出來"
          : question === "no-content"
            ? locale === "en"
              ? "Not in this portfolio"
              : locale === "zh-CN"
                ? "作品集里没有这项信息"
                : "作品集裡沒有這項資訊"
          : question === "failure"
            ? locale === "en"
              ? "This answer could not be completed"
              : locale === "zh-CN"
                ? "这次回答未完成"
                : "這次回答未完成"
            : locale === "en"
              ? "Answer complete"
              : "回答完成";
      await page.locator("textarea").fill(question);
      await page.locator(".visitor-question-form button[type=submit]").click();
      await page.waitForFunction(
        ({ count, expected }) => {
          const statuses = document.querySelectorAll(".chat-process__status");
          return (
            statuses.length === count &&
            statuses[count - 1].textContent === expected
          );
        },
        { count, expected },
      );
    };
    await ask("temporary");
    await ask("failure");
    const controls = [
      page.locator(".turn--assistant > button").nth(0),
      page.locator(".turn--assistant > button").nth(1),
      page.locator(".chat-process__details > summary").first(),
    ];
    for (const [index, control] of controls.entries()) {
      const rect = await control.boundingBox();
      measurements.push({ locale, width: 390, control: index, ...rect });
      verify(
        rect.width >= 44 && rect.height >= 44,
        `${locale} recovery target ${index} >=44`,
      );
      await page.keyboard.press("Tab");
      await control.focus();
      const focus = await control.evaluate((element) => ({
        active: document.activeElement === element,
        style: getComputedStyle(element).outlineStyle,
        width: parseFloat(getComputedStyle(element).outlineWidth),
      }));
      verify(
        focus.active && focus.style !== "none" && focus.width > 0,
        `${locale} recovery target ${index} keyboard focus`,
      );
    }
    const statuses = await page
      .locator(".chat-process__status")
      .allTextContents();
    const unanswered =
      locale === "en"
        ? "No answer this time"
        : locale === "zh-CN"
          ? "这次没有答出来"
          : "這次沒有答出來";
    verify(statuses[0] === unanswered, `${locale} temporary status`);
    verify(
      (await page
        .locator(".chat-process__status")
        .first()
        .getAttribute("role")) === "status",
      `${locale} live status semantics`,
    );
    await ask("no-content");
    const notInPortfolio =
      locale === "en"
        ? "Not in this portfolio"
        : locale === "zh-CN"
          ? "作品集里没有这项信息"
          : "作品集裡沒有這項資訊";
    verify(
      (await page.locator(".chat-process__status").last().textContent()) ===
        notInPortfolio,
      `${locale} no-content status`,
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await page.locator(".visitor-log__scroll").evaluate((element) => {
      for (const container of [element, element.closest(".visitor-layout")]) {
        container.scrollTop = container.scrollHeight;
        container.dispatchEvent(new Event("scroll"));
      }
    });
    await ask("answer-one");
    await ask("answer-two");
    await ask("answer-three");
    await page
      .locator(".chat-process__status")
      .last()
      .filter({ hasText: locale === "en" ? "Answer complete" : "回答完成" })
      .waitFor();
    const distance = () =>
      page
        .locator(".visitor-log__scroll")
        .evaluate(
          (element) =>
            element.scrollHeight - element.scrollTop - element.clientHeight,
        );
    await page.waitForFunction(() => {
      const element = document.querySelector(".visitor-log__scroll");
      return (
        element.scrollHeight - element.scrollTop - element.clientHeight <= 2
      );
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => {
      const element = document.querySelector(".visitor-log__scroll");
      return (
        element.scrollHeight - element.scrollTop - element.clientHeight <= 2
      );
    });
    verify((await distance()) <= 2, `${locale} resize stays at bottom`);
    await page.locator(".visitor-log__scroll").evaluate((element) => {
      element.scrollTop = 0;
      element.dispatchEvent(new Event("scroll"));
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(100);
    verify(
      (await distance()) > 100,
      `${locale} resize respects reading above bottom`,
    );
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      verify(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${locale} chat overflow ${width}`,
      );
      await page.screenshot({
        path: path.join(out, `chat-${locale}-${width}.png`),
      });
      const adminPage = await context.newPage();
      await adminPage.setViewportSize({ width, height: 900 });
      await adminPage.goto(base + "&view=admin");
      const tags = adminPage.locator("#guided-tags-fiction-seed-clock");
      await tags.pressSequentially(
        "  用途：AI 任務分工  \n\n Technology: task planning ",
      );
      verify(
        (await tags.inputValue()) ===
          "  用途：AI 任務分工  \n\n Technology: task planning ",
        `${locale} admin typing ${width}`,
      );
      await tags.press("Tab");
      verify(
        (await tags.inputValue()) ===
          "用途：AI 任務分工\nTechnology: task planning",
        `${locale} admin blur ${width}`,
      );
      verify(
        (await adminPage
          .getByText(
            locale === "en"
              ? "Manually entered contribution"
              : "手動填寫的貢獻",
            { exact: true },
          )
          .count()) > 0,
        `${locale} manual origin ${width}`,
      );
      await adminPage
        .getByRole("button", {
          name: locale === "en" ? "Confirm contribution" : "確認這份貢獻",
          exact: true,
        })
        .click();
      verify(
        (await adminPage.getByLabel("Confirmed tags").textContent()) ===
          '["用途：AI 任務分工","Technology: task planning"]',
        `${locale} confirmed tags ${width}`,
      );
      verify(
        await adminPage.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${locale} admin overflow ${width}`,
      );
      await adminPage.screenshot({
        path: path.join(out, `admin-${locale}-${width}.png`),
      });
      await adminPage.close();
    }
    await page.goto(base + "&view=models");
    const rowToggle = page
      .locator(".model-checklist__row")
      .first()
      .locator(".model-checklist__toggle");
    verify(
      (await rowToggle.getAttribute("aria-expanded")) === "false",
      `${locale} tested model collapsed`,
    );
    await rowToggle.press("Enter");
    await page
      .getByRole("button", { name: "Refresh metadata", exact: true })
      .click();
    verify(
      (await rowToggle.getAttribute("aria-expanded")) === "true",
      `${locale} manual expansion survives metadata`,
    );
    await page
      .getByRole("button", { name: "Set selected", exact: true })
      .click();
    verify(
      (await rowToggle.getAttribute("aria-expanded")) === "true",
      `${locale} tested to selected retains manual expansion`,
    );
    await rowToggle.press("Enter");
    await page
      .getByRole("button", { name: "Set unconfigured", exact: true })
      .click();
    await page.waitForFunction(
      () =>
        document
          .querySelector(".model-checklist__row .model-checklist__toggle")
          ?.getAttribute("aria-expanded") === "true",
    );
    verify(
      (await rowToggle.getAttribute("aria-expanded")) === "true",
      `${locale} unconfigured model expanded`,
    );
    await page.getByRole("button", { name: "Set tested", exact: true }).click();
    await page.waitForFunction(
      () =>
        document
          .querySelector(".model-checklist__row .model-checklist__toggle")
          ?.getAttribute("aria-expanded") === "false",
    );
    verify(
      (await rowToggle.getAttribute("aria-expanded")) === "false",
      `${locale} readiness change resets collapse`,
    );
    await context.close();
  }
  console.log(`${checks.length} browser checks passed; port ${port}`);
} finally {
  await writeFile(
    path.join(out, "browser-results.json"),
    JSON.stringify({ checks, measurements, port }, null, 2) + "\r\n",
  );
  await browser?.close();
  await server.close();
}
