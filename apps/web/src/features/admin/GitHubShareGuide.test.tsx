import { expectAdminChrome } from "./__fixtures__/adminChromeSweep";
import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  GitHubShareGuide,
  type GitHubShareGuideProps,
} from "./GitHubShareGuide";
import { verifiedPagesMarkdown } from "./sharing";

function props(
  locale: "zh-TW" | "en",
  verifiedPagesUrl: string | null,
): GitHubShareGuideProps {
  return {
    locale,
    verifiedPagesUrl,
    account: "fixture",
    profileStatus: "ready",
    imageStatus: "ready",
    repositoryUrl: null,
    profileUrl: null,
    readmeUrl: null,
    createUrl: null,
    filename: "reponpc-card.gif",
    cardReady: true,
    busy: false,
    notice: "",
    onAccountChange: vi.fn(),
    onCheckProfile: vi.fn(),
    onCheckImage: vi.fn(),
    onDownload: vi.fn(),
    onDownloadReadme: vi.fn(),
    onPreviewReadme: vi.fn(),
    readmePreview: null,
    onCopy: vi.fn(),
  };
}

describe("README preview before the NPC is prepared", () => {
  it.each(["zh-TW", "en"] as const)(
    "disables the preview and says what to finish first in %s",
    (locale) => {
      const input = props(locale, null);
      const html = renderToStaticMarkup(
        <GitHubShareGuide {...input} npcPrepared={false} />,
      );
      const preview = html.match(
        /<button[^>]*>[^<]*(?:預覽 README 內容|Preview README content)<\/button>/,
      )![0];
      expect(preview).toContain('disabled=""');
      expect(preview).toContain(
        'aria-describedby="github-share-readme-preview-needs-npc"',
      );
      expect(html).toContain(
        locale === "zh-TW"
          ? "先按「儲存並準備 NPC」，才能預覽 README。"
          : "Select Save and prepare NPC first to preview the README.",
      );
    },
  );
});

describe("Verified Pages README route", () => {
  it.each(["zh-TW", "en"] as const)(
    "keeps local preview available and sharing downloads locked before verification in %s",
    (locale) => {
      const input = props(locale, null);
      const html = renderToStaticMarkup(<GitHubShareGuide {...input} />);
      expectAdminChrome((chromeLocale) =>
        renderToStaticMarkup(
          <GitHubShareGuide {...input} locale={chromeLocale} />,
        ),
      );
      const preview = html.match(
        /<button[^>]*>[^<]*(?:預覽 README 內容|Preview README content)<\/button>/,
      )![0];
      expect(preview).not.toContain('disabled=""');
      expect(html).toContain(
        locale === "zh-TW"
          ? "本機預覽・尚未上線"
          : "Local preview · not published",
      );
      const download = html.match(
        /<button[^>]*>[^<]*(?:下載 README.md|Download README.md)<\/button>/,
      )![0];
      expect(download).toContain('disabled=""');
      expect(html).not.toContain('id="github-share-pages-markdown"');
    },
  );
  it.each(["zh-TW", "en"] as const)(
    "offers the complete README first with placement and preservation guidance in %s",
    (locale) => {
      const input = props(locale, "https://fixture.github.io/project/");
      const markup = renderToStaticMarkup(<GitHubShareGuide {...input} />);
      const label =
        locale === "zh-TW" ? "下載 README.md" : "Download README.md";
      expect(markup).toMatch(new RegExp(`<button[^>]*>${label}<\\/button>`));
      expect(markup.indexOf(label)).toBeLessThan(
        markup.indexOf('data-stage="profile"'),
      );
      expect(markup).toContain(
        'aria-describedby="github-share-readme-placement github-share-readme-download-status"',
      );
      expect(markup).toContain(
        locale === "zh-TW"
          ? "在 GitHub 建立與帳號同名的公開專案"
          : "Create a public repository with the same name as your GitHub account",
      );
      expect(markup).toContain(
        locale === "zh-TW" ? "不會自動覆寫" : "never overwrites",
      );
      const unavailable = renderToStaticMarkup(
        <GitHubShareGuide {...props(locale, null)} />,
      );
      expect(unavailable).toMatch(
        new RegExp(`<button[^>]*disabled=""[^>]*>${label}<\\/button>`),
      );
      expect(unavailable).toContain(
        locale === "zh-TW"
          ? "先上傳 Pages 網站。"
          : "Upload your Pages site first.",
      );
      expect(unavailable).toContain(
        locale === "zh-TW"
          ? "再按「核對 Pages 網站」。"
          : "Select Check Pages site.",
      );
      expect(unavailable).not.toContain('id="github-share-markdown"');
      expect(input.onDownloadReadme).not.toHaveBeenCalled();
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "shows the visible reason the README is unavailable, per state, in %s",
    (locale) => {
      const zh = locale === "zh-TW";
      const status = (
        extra: Partial<GitHubShareGuideProps>,
        url: string | null = null,
      ) => {
        const markup = renderToStaticMarkup(
          <GitHubShareGuide {...props(locale, url)} {...extra} />,
        );
        return (
          /id="github-share-readme-download-status" role="status">([^<]*)</.exec(
            markup,
          )?.[1] ?? ""
        );
      };
      // No Pages URL saved yet: name the whole chain.
      expect(status({})).toContain(
        zh ? "請先完成第 2 段。儲存 Pages 網址" : "Finish section 2 first",
      );
      // Saved but unverified: say what to do next.
      expect(status({ pagesConfigured: true })).toContain(
        zh ? "Pages 網址已儲存，但還沒核對" : "saved but not checked yet",
      );
      // Verified Pages: the status reads as verified for either saved state.
      for (const pagesConfigured of [false, true]) {
        expect(status({ pagesConfigured }, "https://fixture.github.io/")).toBe(
          zh ? "已核對" : "Verified",
        );
        expect(status({ pagesConfigured })).not.toMatch(
          /試用|trial|正式模式|production mode/i,
        );
      }
    },
  );

  it("keeps busy README actions focusable and blocks their handlers", () => {
    const input = { ...props("en", "https://fixture.github.io/"), busy: true };
    const nodes = (node: ReactNode): ReactElement<Record<string, unknown>>[] =>
      Children.toArray(node).flatMap((child) =>
        isValidElement<Record<string, unknown>>(child)
          ? [child, ...nodes(child.props.children as ReactNode)]
          : [],
      );
    const actions = nodes(GitHubShareGuide(input)).filter(
      (node) =>
        node.type === "button" &&
        ["Download README.md", "Preview README content"].includes(
          String(node.props.children),
        ),
    );
    expect(actions).toHaveLength(2);
    for (const button of actions) {
      expect(button.props.disabled).toBe(false);
      expect(button.props["aria-disabled"]).toBe(true);
      (button.props.onClick as () => void)();
    }
    expect(input.onDownloadReadme).not.toHaveBeenCalled();
    expect(input.onPreviewReadme).not.toHaveBeenCalled();
    input.busy = false;
    nodes(GitHubShareGuide(input))
      .filter(
        (node) =>
          node.type === "button" &&
          ["Download README.md", "Preview README content"].includes(
            String(node.props.children),
          ),
      )
      .forEach((button) => (button.props.onClick as () => void)());
    expect(input.onDownloadReadme).toHaveBeenCalledOnce();
    expect(input.onPreviewReadme).toHaveBeenCalledOnce();
  });
  it.each(["zh-TW", "en"] as const)(
    "requires Pages verification before offering a card link in %s",
    (locale) => {
      const input = props(locale, null);
      const markup = renderToStaticMarkup(<GitHubShareGuide {...input} />);
      expect(markup).toContain('href="#pages-share-panel-heading"');
      expect(markup).not.toContain('id="github-share-pages-markdown"');
      expect(input.onCopy).not.toHaveBeenCalled();
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "shows only verified Pages Markdown in the primary field in %s",
    (locale) => {
      const url = "https://fixture.github.io/project/";
      const markup = renderToStaticMarkup(
        <GitHubShareGuide {...props(locale, url)} />,
      );
      const field = markup.match(
        /<textarea[^>]*id="github-share-pages-markdown"[^>]*>([\s\S]*?)<\/textarea>/,
      )?.[1];
      expect(field).toBe(
        verifiedPagesMarkdown(url, locale)
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;"),
      );
      expect(field).not.toContain("legacy.example.test");
      expect(markup).not.toContain('id="github-share-public-url"');
      expect(markup).not.toContain('href="#pages-share-panel-heading"');
    },
  );
});

it.each(["zh-TW", "en"] as const)(
  "copies the displayed Pages link exactly and focuses the existing Pages heading in %s",
  (locale) => {
    const input = props(locale, "https://fixture.github.io/project/");
    const nodes = (node: ReactNode): ReactElement<Record<string, unknown>>[] =>
      Children.toArray(node).flatMap((child) =>
        isValidElement<Record<string, unknown>>(child)
          ? [child, ...nodes(child.props.children as ReactNode)]
          : [],
      );
    const tree = nodes(GitHubShareGuide(input));
    const fields = tree.filter((node) => node.type === "textarea");
    const copies = tree.filter(
      (node) =>
        node.type === "button" &&
        node.props.children === (locale === "zh-TW" ? "複製名片" : "Copy card"),
    );
    expect(copies).toHaveLength(1);
    copies.forEach((button, index) => {
      (button.props.onClick as () => void)();
      expect(input.onCopy).toHaveBeenNthCalledWith(
        index + 1,
        fields[index].props.value,
      );
    });
    const heading = { tabIndex: 0, focus: vi.fn(), scrollIntoView: vi.fn() };
    vi.stubGlobal("document", {
      getElementById: vi.fn().mockReturnValue(heading),
    });
    try {
      const link = nodes(GitHubShareGuide(props(locale, null))).find(
        (node) => node.props.href === "#pages-share-panel-heading",
      )!;
      (link.props.onClick as () => void)();
      expect(document.getElementById).toHaveBeenCalledWith(
        "pages-share-panel-heading",
      );
      expect(heading.tabIndex).toBe(-1);
      expect(heading.focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(heading.scrollIntoView).toHaveBeenCalledWith({
        block: "start",
        behavior: "instant",
      });
    } finally {
      vi.unstubAllGlobals();
    }
  },
);

it.each(["zh-TW", "en"] as const)(
  "links to GitHub destinations using each public account in %s",
  (locale) => {
    for (const account of [
      "fixture",
      "another-owner",
      "",
      "owner/private?token=secret",
    ]) {
      const markup = renderToStaticMarkup(
        <GitHubShareGuide
          {...props(locale, null)}
          account={account}
          profileStatus="missing"
        />,
      );
      const login = ["fixture", "another-owner"].includes(account)
        ? account
        : null;
      const destinations = login
        ? [
            `https://github.com/${login}/${login}`,
            `https://github.com/${login}/${login}/upload`,
            "https://github.com/new",
          ]
        : ["https://github.com/new"];
      for (const href of destinations) {
        expect(markup).toContain(
          `href="${href}" rel="noopener noreferrer" target="_blank"`,
        );
      }
      expect(markup).not.toMatch(/試用|trial|正式模式|production mode/i);
      expect(markup).not.toMatch(/href="[^"]*(?:token|private|secret)/);
    }
  },
);

describe("Stage B card snippet and direct README choices", () => {
  it.each([
    ["zh-TW", "en", "card-light-en.gif", "See my work", "複製名片"],
    ["en", "zh-TW", "card-light-zh-TW.gif", "看我的作品", "Copy card"],
    ["zh-TW", "es", "card-light-es.gif", "Mira mi trabajo", "複製名片"],
    ["en", "zh-CN", "card-light-zh-CN.gif", "看我的作品", "Copy card"],
  ] as const)(
    "builds the card snippet in contentLocale %s/%s and exposes both choices without a disclosure",
    (locale, contentLocale, imageFile, altText, copyLabel) => {
      const url = "https://fixture.github.io/project/";
      const markup = renderToStaticMarkup(
        <GitHubShareGuide
          {...props(locale, url)}
          account=""
          contentLocale={contentLocale}
        />,
      );
      const beforeAlternative = markup.split(
        'class="github-share__alternative"',
      )[0];
      const alternativePart = markup.split(
        'class="github-share__alternative"',
      )[1];
      const field = beforeAlternative.match(
        /<textarea[^>]*id="github-share-pages-markdown"[^>]*>([\s\S]*?)<\/textarea>/,
      )?.[1];
      expect(field).toBe(
        `[![${altText}](&lt;${url}${imageFile}&gt;)](&lt;${url}&gt;)`,
      );
      expect(beforeAlternative).toContain(copyLabel);
      expect(beforeAlternative).toContain(
        locale === "zh-TW"
          ? "已經有個人頁 README"
          : "Already have a profile README",
      );
      expect(beforeAlternative).toContain(
        locale === "zh-TW" ? "還沒有個人頁 README" : "No profile README yet",
      );
      expect(beforeAlternative).toContain(
        locale === "zh-TW" ? "下載 README.md" : "Download README.md",
      );
      expect(beforeAlternative).toContain(
        'href="https://github.com/fixture/fixture"',
      );
      expect(beforeAlternative).toContain(
        'href="https://github.com/fixture/fixture/upload"',
      );
      // Someone without a profile README usually has no repository yet either.
      expect(beforeAlternative).toContain(
        locale === "zh-TW"
          ? "還沒有同名專案：先建立"
          : "No matching repository: create it first",
      );
      expect(beforeAlternative).not.toMatch(
        /<details[^>]*>(?:(?!<\/details>)[\s\S])*data-readme-choice=/,
      );
      expect(alternativePart).not.toContain("github-share-pages-markdown");
      expect(markup).not.toMatch(/試問一個問題|Ask a question/i);
    },
  );

  it.each(["zh-TW", "en"] as const)(
    "omits the snippet and copy button until Pages verification passes in %s",
    (locale) => {
      const markup = renderToStaticMarkup(
        <GitHubShareGuide {...props(locale, null)} contentLocale="en" />,
      );
      expect(markup).not.toContain('id="github-share-pages-markdown"');
      expect(markup).not.toMatch(
        new RegExp(
          `<button[^>]*>${locale === "zh-TW" ? "複製名片" : "Copy card"}<\\/button>`,
        ),
      );
      expect(markup).not.toContain("card-light-");
      expect(markup).not.toContain('data-readme-choice="existing"');
    },
  );
});
