import { describe, expect, it } from "vitest";
import {
  githubAccount,
  pagesSite,
  pagesUrlOrigin,
  safeShareFields,
  verifiedPagesMarkdown,
  verifiedPagesUrl,
} from "./sharing";

describe("pages URL origin", () => {
  it("takes the origin of a project site and of a root site", () => {
    expect(pagesUrlOrigin("https://account.github.io/project/")).toBe(
      "https://account.github.io",
    );
    expect(pagesUrlOrigin("https://account.github.io/")).toBe(
      "https://account.github.io",
    );
    expect(pagesUrlOrigin("https://another-owner.github.io/a/b/")).toBe(
      "https://another-owner.github.io",
    );
  });

  it("returns null for empty, malformed and non-HTTPS values", () => {
    expect(pagesUrlOrigin(null)).toBeNull();
    expect(pagesUrlOrigin(undefined)).toBeNull();
    expect(pagesUrlOrigin("")).toBeNull();
    expect(pagesUrlOrigin("not a url")).toBeNull();
    expect(pagesUrlOrigin("http://account.github.io/project/")).toBeNull();
  });
});

describe("GitHub sharing values", () => {
  it("uses the supplied account", () => {
    expect(githubAccount("another-owner")).toBe("another-owner");
    expect(githubAccount("owner/repo")).toBeNull();
  });

  it("normalizes an exact GitHub profile URL without accepting a repository path", () => {
    expect(githubAccount(" https://github.com/another-owner/ ")).toBe(
      "another-owner",
    );
    expect(githubAccount("https://GITHUB.COM/another-owner")).toBe(
      "another-owner",
    );
    expect(githubAccount("https://github.com/another-owner/repo")).toBeNull();
    expect(githubAccount("https://github.com:443/another-owner")).toBeNull();
  });

  it("returns only normalized public fields for session continuity", () => {
    expect(safeShareFields("https://github.com/another-owner")).toEqual({
      account: "another-owner",
    });
    expect(safeShareFields("owner/repo")).toEqual({});
  });

  it("targets only a normalized github.io path for a verified Pages README card", () => {
    expect(verifiedPagesMarkdown("https://owner.github.io/", "en")).toBe(
      "[![See my work](<https://owner.github.io/card-light-en.gif>)](<https://owner.github.io/>)",
    );
    expect(verifiedPagesMarkdown("https://owner.github.io/", "zh-TW")).toBe(
      "[![看我的作品](<https://owner.github.io/card-light-zh-TW.gif>)](<https://owner.github.io/>)",
    );
    expect(verifiedPagesMarkdown("https://owner.github.io/", "zh-CN")).toBe(
      "[![看我的作品](<https://owner.github.io/card-light-zh-CN.gif>)](<https://owner.github.io/>)",
    );
    expect(
      verifiedPagesMarkdown("https://owner.github.io/", "es" as never),
    ).toBe("");
    expect(
      verifiedPagesMarkdown("https://owner.github.io/project/", "en"),
    ).toBe(
      "[![See my work](<https://owner.github.io/project/card-light-en.gif>)](<https://owner.github.io/project/>)",
    );
    expect(verifiedPagesMarkdown("https://example.com/project/", "en")).toBe(
      "",
    );
    expect(
      verifiedPagesMarkdown("https://owner.github.io/project/%2e%2e/", "en"),
    ).toBe("");
    expect(verifiedPagesUrl("https://owner.github.io/project/")).toBe(
      "https://owner.github.io/project/",
    );
    expect(verifiedPagesUrl("http://owner.github.io/project/")).toBeNull();
    expect(verifiedPagesUrl("https://owner.github.io/project")).toBeNull();
    expect(verifiedPagesUrl("https://owner.github.io/project/?x=1")).toBeNull();
  });
});

it.each([
  ["https://another-owner.github.io/project/", "another-owner/project"],
  ["https://octocat.github.io/", "octocat/octocat.github.io"],
  ["https://owner.github.io/path/nested/", null],
  ["https://owner.github.io//portfolio/", null],
  ["https://owner.github.io/%2Fother/", null],
  ["https://owner.github.io/../", null],
  ["https://owner.github.io.evil.example/project/", null],
  ["https://owner.github.io/project/?token=secret", null],
  ["https://example.test/project/", null],
  ["https://github.com/owner/owner", null],
  ["https://-owner.github.io/", null],
])(
  "takes the website repository only from a usable Pages URL: %s",
  (url, expected) => {
    const site = pagesSite(url!);
    expect(site && `${site.login}/${site.repository}`).toBe(expected);
  },
);
