import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PagesSharePanel, type PagesSharingState } from "./PagesSharePanel";

const configuredState: PagesSharingState = {
  pages_url: "https://fixture.github.io/project/",
  configured: true,
  verified: true,
  verified_at: "2026-09-29T00:00:01Z",
  verified_content_sha256: "a".repeat(64),
};

const unconfiguredState: PagesSharingState = {
  pages_url: null,
  configured: false,
  verified: false,
  verified_at: null,
  verified_content_sha256: null,
};

describe("PagesSharePanel", () => {
  it.each([
    unconfiguredState,
    { ...configuredState, verified: false },
    configuredState,
  ])(
    "shows download, upload, guide and check actions with known state %j",
    (observedState) => {
      const html = renderToStaticMarkup(
        <PagesSharePanel
          locale="en"
          account="fixture"
          request={vi.fn()}
          observedState={observedState}
          onStateChange={vi.fn()}
          onOperationPendingChange={vi.fn()}
          npcPrepared
        />,
      );
      expectAdminChrome((chromeLocale) =>
        renderToStaticMarkup(
          <PagesSharePanel
            locale={chromeLocale}
            account="fixture"
            request={vi.fn()}
            observedState={observedState}
            onStateChange={vi.fn()}
            onOperationPendingChange={vi.fn()}
            npcPrepared
          />,
        ),
      );
      expect(html).not.toContain('aria-current="step"');
      expect(html).toContain("Open the GitHub Pages upload page");
      expect(html).toContain(
        observedState.configured
          ? 'href="https://github.com/fixture/project/upload"'
          : 'href="https://github.com/fixture/fixture.github.io/upload"',
      );
      expect(html).toContain("See the picture guide");
      expect(html).toContain(
        observedState.configured
          ? "Download website ZIP file"
          : "Save URL and download website ZIP",
      );
      expect(html).toContain("Check Pages site");
    },
  );
  it("before a site is known, guesses nothing and disables guide, download and verify", () => {
    const html = renderToStaticMarkup(
      <PagesSharePanel
        locale="en"
        request={vi.fn()}
        observedState={unconfiguredState}
        onStateChange={vi.fn()}
        onOperationPendingChange={vi.fn()}
        npcPrepared
      />,
    );
    expect(html).not.toContain('href="https://github.com');
    expect(html).not.toContain("/admin/share-guide");
    expect(html).toMatch(
      /<button[^>]*disabled=""[^>]*>Open the GitHub Pages upload page</,
    );
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>See the picture guide</);
    expect(html).toMatch(
      /<button[^>]*data-testid="pages-site-download"[^>]*disabled=""[^>]*>Save URL and download website ZIP</,
    );
    expect(html).toContain("Select Save URL and download website ZIP first.");
  });

  // The export is built from the applied NPC; without one the browser only
  // reported a failed download.
  it.each([unconfiguredState, configuredState])(
    "offers no download or check until the NPC is prepared, and says why: %j",
    (observedState) => {
      const html = renderToStaticMarkup(
        <PagesSharePanel
          locale="en"
          request={vi.fn()}
          observedState={observedState}
          onStateChange={vi.fn()}
          onOperationPendingChange={vi.fn()}
          npcPrepared={false}
        />,
      );
      expect(html).not.toContain("/api/admin/sharing/export");
      const downloadLabel = observedState.configured
        ? "Download website ZIP file"
        : "Save URL and download website ZIP";
      for (const label of [downloadLabel, "Check Pages site"])
        expect(html).toMatch(
          new RegExp(`<button[^>]*disabled=""[^>]*>${label}<`),
        );
      expect(html).toContain("First select Save and prepare NPC in section 1.");
      expect(html).toContain(
        'class="px-button px-button--secondary" href="#local-publication-heading"',
      );
    },
  );

  it("fills the account's website URL, still unsaved, with overwrite warning and enabled save+download button", () => {
    const html = renderToStaticMarkup(
      <PagesSharePanel
        locale="en"
        account="Fixture"
        request={vi.fn()}
        observedState={unconfiguredState}
        onStateChange={vi.fn()}
        onOperationPendingChange={vi.fn()}
        npcPrepared
      />,
    );
    expect(html).toContain('value="https://fixture.github.io/"');
    expect(html).toContain("https://fixture.github.io/portfolio/");
    const action = html.match(
      /<button\b[^>]*>Save URL and download website ZIP<\/button>/,
    )?.[0];
    expect(action).toBeDefined();
    expect(action).not.toContain("disabled");
    expect(html).not.toContain("/api/admin/sharing/export");
  });

  it.each(["zh-TW", "en"] as const)(
    "%s allows Pages editing and keeps the empty URL guard",
    (locale) => {
      const request = vi.fn(async () => {
        throw new Error("Unexpected Pages request");
      });
      for (const observedState of [unconfiguredState, configuredState]) {
        const markup = renderToStaticMarkup(
          <PagesSharePanel
            locale={locale}
            request={request}
            observedState={observedState}
            onStateChange={vi.fn()}
            onOperationPendingChange={vi.fn()}
            npcPrepared
          />,
        );
        const input = markup.match(
          /<input\b[^>]*\bid="pages-share-url"[^>]*>/,
        )?.[0];
        expect(input).toBeDefined();
        expect(input).not.toContain("disabled");
        expect(input).toContain('aria-describedby="pages-share-url-help"');
        expect(markup).not.toMatch(/試用|trial|正式模式|production mode/i);
        expect(markup).not.toContain("pages-share-local-note");
        const downloadButton = markup.match(
          /<button\b[^>]*data-testid="pages-site-download"[^>]*>[^<]+<\/button>/,
        )?.[0];
        expect(downloadButton).toBeDefined();
        if (observedState.configured) {
          expect(downloadButton).not.toContain('disabled=""');
        } else {
          expect(downloadButton).toContain('disabled=""');
        }
      }
      expect(request).not.toHaveBeenCalled();
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "%s keeps Pages editable without a public GitHub account",
    (locale) => {
      const request = vi.fn(async () => {
        throw new Error("Unexpected Pages request");
      });
      const props = {
        locale,
        request,
        observedState: unconfiguredState,
        onStateChange: vi.fn(),
        onOperationPendingChange: vi.fn(),
        npcPrepared: true,
      };
      const defaultMarkup = renderToStaticMarkup(
        <PagesSharePanel {...props} />,
      );
      const availableMarkup = renderToStaticMarkup(
        <PagesSharePanel {...props} account="" />,
      );
      expect(availableMarkup).toBe(defaultMarkup);
      for (const markup of [defaultMarkup, availableMarkup]) {
        expect(markup).not.toMatch(/試用|trial|正式模式|production mode/i);
        expect(markup).not.toContain("pages-share-local-note");
        const input = markup.match(
          /<input\b[^>]*\bid="pages-share-url"[^>]*>/,
        )?.[0];
        expect(input).toBeDefined();
        expect(input).not.toContain("disabled");
        expect(input).toContain('aria-describedby="pages-share-url-help"');
      }
      expect(request).not.toHaveBeenCalled();
    },
  );

  it("keeps the saved site download available without a mode warning", () => {
    const markup = renderToStaticMarkup(
      <PagesSharePanel
        locale="en"
        request={vi.fn(async () => {
          throw new Error("Unexpected Pages request");
        })}
        observedState={configuredState}
        onStateChange={vi.fn()}
        onOperationPendingChange={vi.fn()}
        npcPrepared
      />,
    );

    expect(markup).toContain(
      '<button class="px-button px-button--secondary" data-testid="pages-site-download" type="button">Download website ZIP file</button>',
    );
    expect(markup).toContain(
      'class="px-button px-button--primary" data-testid="pages-site-upload" href="https://github.com/fixture/project/upload" rel="noopener noreferrer" target="_blank"',
    );
    expect(markup).toContain(
      'class="px-button px-button--secondary" data-testid="pages-share-guide-link" href="/admin/share-guide#https%3A%2F%2Ffixture.github.io%2Fproject%2F" rel="noopener noreferrer" target="_blank"',
    );
    expect(markup).not.toMatch(/試用|trial|正式模式|production mode/i);
    expect(markup).not.toContain("pages-share-local-note");
  });

  it.each(["zh-TW", "en"] as const)(
    "%s renders accessible URL help and the download button",
    (locale) => {
      const request = vi.fn(
        async <T,>(): Promise<T> => null as T,
      ) as unknown as <T>(path: string, options?: RequestInit) => Promise<T>;
      const markup = renderToStaticMarkup(
        <PagesSharePanel
          locale={locale}
          request={request}
          observedState={configuredState}
          onStateChange={vi.fn()}
          onOperationPendingChange={vi.fn()}
          npcPrepared
        />,
      );

      expect(markup).toContain('aria-describedby="pages-share-url-help"');
      expect(markup).toContain('id="pages-share-url-help"');
      expect(markup).not.toContain("A1");
      expect(markup).toMatch(
        /class="px-button px-button--secondary" href="[^"]+" download="PAGES_SHARING_GUIDE.md"/,
      );
      expect(markup).toContain('data-testid="pages-site-download"');
      expect(markup).toContain(`value="${configuredState.pages_url}"`);
      expect(request).not.toHaveBeenCalled();
    },
  );

  it("does not render an export link before a Pages URL is configured", () => {
    const markup = renderToStaticMarkup(
      <PagesSharePanel
        locale="en"
        request={
          vi.fn() as unknown as <T>(
            path: string,
            options?: RequestInit,
          ) => Promise<T>
        }
        observedState={{
          pages_url: null,
          configured: false,
          verified: false,
          verified_at: null,
          verified_content_sha256: null,
        }}
        onStateChange={vi.fn()}
        onOperationPendingChange={vi.fn()}
        npcPrepared
      />,
    );

    expect(markup).not.toContain('href="/api/admin/sharing/export"');
  });

  it.each(["zh-TW", "en"] as const)(
    "shows pre-download approved question count and showcase mode hint without blocking download in %s",
    (locale) => {
      const zh = locale === "zh-TW";
      const zeroHtml = renderToStaticMarkup(
        <PagesSharePanel
          locale={locale}
          request={vi.fn()}
          observedState={configuredState}
          onStateChange={vi.fn()}
          onOperationPendingChange={vi.fn()}
          npcPrepared
          approvedQuestionsCount={0}
          liveChatActive={false}
        />,
      );
      expectAdminChrome((chromeLocale) =>
        renderToStaticMarkup(
          <PagesSharePanel
            locale={chromeLocale}
            request={vi.fn()}
            observedState={configuredState}
            onStateChange={vi.fn()}
            onOperationPendingChange={vi.fn()}
            npcPrepared
            approvedQuestionsCount={0}
            liveChatActive={false}
          />,
        ),
      );
      expect(zeroHtml).toContain('data-testid="pages-questions-summary"');
      expect(zeroHtml).toContain(
        'class="px-button px-button--secondary" href="#visitor-questions-heading"',
      );
      expect(zeroHtml).toContain(
        zh ? "作品展示模式" : "portfolio showcase mode",
      );
      expect(
        zeroHtml.match(
          /<button\b[^>]*data-testid="pages-site-download"[^>]*>/,
        )?.[0],
      ).not.toContain('disabled=""');

      const twoHtml = renderToStaticMarkup(
        <PagesSharePanel
          locale={locale}
          request={vi.fn()}
          observedState={configuredState}
          onStateChange={vi.fn()}
          onOperationPendingChange={vi.fn()}
          npcPrepared
          approvedQuestionsCount={2}
          liveChatActive={false}
        />,
      );
      expectAdminChrome((chromeLocale) =>
        renderToStaticMarkup(
          <PagesSharePanel
            locale={chromeLocale}
            request={vi.fn()}
            observedState={configuredState}
            onStateChange={vi.fn()}
            onOperationPendingChange={vi.fn()}
            npcPrepared
            approvedQuestionsCount={2}
            liveChatActive={false}
          />,
        ),
      );
      expect(twoHtml).toContain(
        zh ? "目前已核准 2 題訪客問答" : "2 approved visitor answers",
      );
      expect(twoHtml).toContain(
        'class="px-button px-button--secondary" href="#visitor-questions-heading"',
      );
    },
  );
});
