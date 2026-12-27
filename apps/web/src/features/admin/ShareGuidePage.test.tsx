import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import { ShareGuidePage } from "./ShareGuidePage";
import { shareGuideHref } from "./sharing";

const hashFor = (url: string) => shareGuideHref(url).split("share-guide")[1];
const render = (url: string, locale: "zh-TW" | "zh-CN" | "en" = "en") =>
  renderToStaticMarkup(<ShareGuidePage locale={locale} hash={hashFor(url)} />);
const hrefs = (markup: string) =>
  Array.from(markup.matchAll(/<a[^>]*href="([^"]*)"/g), ([, href]) => href);

describe("ShareGuidePage", () => {
  it.each([
    [
      "https://fixture.github.io/project/",
      "fixture",
      "project",
      "open it first",
    ],
    [
      "https://another-owner.github.io/",
      "another-owner",
      "another-owner.github.io",
      "a repository named portfolio",
    ],
  ])(
    "shows six open steps with GitHub links for %s",
    (url, login, repo, warning) => {
      const markup = render(url);
      expect(markup.match(/<details class="px-panel" open="">/g)).toHaveLength(
        6,
      );
      expect(markup).toContain("Open all");
      expect(markup).toContain("Close all");
      expect(hrefs(markup)).toEqual([
        `https://github.com/new?name=${repo}&amp;visibility=public`,
        `https://github.com/${login}/${repo}/upload`,
        `https://github.com/${login}/${repo}/settings/pages`,
        url,
        `https://github.com/${login}/${login}/upload`,
        `https://github.com/new?name=${login}&amp;visibility=public`,
        `https://github.com/${login}`,
      ]);
      expect(markup.match(/rel="noopener noreferrer"/g)).toHaveLength(7);
      expect(markup).toContain(warning);
      expect(markup).toContain("export-manifest.json");
      expect(markup).toContain("owner-statement-*.txt");
      expect(markup).not.toContain("reponpc-manifest.json");
      expect(markup).toContain("Uploading replaces the old file.");
      expect(markup).toContain("Already have a profile README");
      expect(markup).toContain("Copy card");
      expect(markup).toContain("No profile README yet");
      expect(markup).toContain("Download README.md");
      expect(markup).toContain("check that your website opens");
      expect(markup).toContain(
        "<figcaption>Drawing (for reference): Create the website repository</figcaption>",
      );
      expect(markup).not.toMatch(/ask a question|試問一個問題/i);
    },
  );

  it.each([
    "",
    "#",
    "#%",
    "#javascript%3Aalert(1)",
    "#https%3A%2F%2Fgithub.com%2Fowner%2Fowner",
    "#https%3A%2F%2Fowner.github.io.example.test%2F",
  ])("links nowhere from an unusable fragment: %s", (hash) => {
    const markup = renderToStaticMarkup(
      <ShareGuidePage locale="en" hash={hash} />,
    );
    expect(markup).not.toContain("<a");
    expect(markup).toContain('role="alert"');
  });

  it("keeps the admin chrome rules in every admin language", () => {
    expectAdminChrome((locale) => render("https://fixture.github.io/", locale));
  });
});
