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
  ])("shows the three site actions with known state %j", (observedState) => {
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
    expect(html).toContain("See the picture guide");
    expect(html).toContain("Download website ZIP file");
    expect(html).toContain("Check Pages site");
  });
  it("before a site is known, guesses nothing and disables guide and download", () => {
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
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>See the picture guide</);
    expect(html).toMatch(
      /<button[^>]*aria-describedby="pages-share-blocked"[^>]*disabled=""[^>]*>Download website ZIP file</,
    );
    expect(html).toContain("Select Save first.");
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
      for (const label of ["Download website ZIP file", "Check Pages site"])
        expect(html).toMatch(
          new RegExp(`<button[^>]*disabled=""[^>]*>${label}<`),
        );
      expect(html).toContain(
        "First select Prepare and apply NPC in section 1.",
      );
      expect(html).toContain('href="#local-publication-heading"');
    },
  );

  it("fills the account's website URL, still unsaved, when none is saved", () => {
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
    const save = html.match(/<button\b[^>]*>Save<\/button>/)?.[0];
    expect(save).toBeDefined();
    expect(save).not.toContain("disabled");
    expect(html).not.toContain("/api/admin/sharing/export");
  });

  it.each(["zh-TW", "en"] as const)(
    "%s allows Pages editing and keeps the empty URL save guard",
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
        const save = locale === "zh-TW" ? "儲存" : "Save";
        const saveButton = markup.match(
          new RegExp(`<button\\b[^>]*>${save}</button>`),
        )?.[0];
        expect(saveButton).toContain('disabled=""');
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
      '<a class="px-button px-button--secondary" data-testid="pages-site-download" download="reponpc-site.zip" href="/api/admin/sharing/export">Download website ZIP file</a>',
    );
    expect(markup).toContain(
      'class="px-button px-button--primary" data-testid="pages-share-guide-link" href="/admin/share-guide#https%3A%2F%2Ffixture.github.io%2Fproject%2F" rel="noopener noreferrer" target="_blank"',
    );
    expect(markup).not.toMatch(/試用|trial|正式模式|production mode/i);
    expect(markup).not.toContain("pages-share-local-note");
  });

  it.each(["zh-TW", "en"] as const)(
    "%s renders accessible URL help and the native export link",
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
      expect(markup).toContain('download="PAGES_SHARING_GUIDE.md"');
      expect(markup).toMatch(
        /<a\b(?=[^>]*href="\/api\/admin\/sharing\/export")(?=[^>]*download="reponpc-site\.zip")[^>]*>/,
      );
      expect(markup).toContain(`value="${configuredState.pages_url}"`);
      expect(markup).not.toContain("createObjectURL");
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
});
