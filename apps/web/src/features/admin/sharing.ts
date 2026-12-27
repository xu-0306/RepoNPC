import { copyFor } from "../../i18n/adminChrome";
import { type LanguageTag } from "../../i18n/languages";
export const CARD_FILENAME = "reponpc-card.gif";

export function prepareNpcLabel(
  locale: LanguageTag,
  indexReady = false,
): string {
  return indexReady
    ? copyFor(locale, "儲存並更新 NPC", "Save and update NPC")
    : copyFor(locale, "儲存並準備 NPC", "Save and prepare NPC");
}

export function saveDraftOnlyLabel(locale: LanguageTag): string {
  return copyFor(locale, "只儲存草稿", "Save draft only");
}

export function pagesDownloadLabel(
  locale: LanguageTag,
  needsSave: boolean,
): string {
  return needsSave
    ? copyFor(
        locale,
        "儲存網址並下載網站 ZIP",
        "Save URL and download website ZIP",
      )
    : copyFor(locale, "下載網站 ZIP 檔", "Download website ZIP file");
}

const CARD_ALT: Record<LanguageTag, string> = {
  "zh-TW": "看我的作品",
  "zh-CN": "看我的作品",
  en: "See my work",
};

export function githubAccount(value: string): string | null {
  let account = value.trim();
  if (account.startsWith("https://")) {
    try {
      const url = new URL(account);
      const authority = account.slice("https://".length).split(/[/?#]/, 1)[0];
      if (
        url.hostname.toLowerCase() !== "github.com" ||
        authority.toLowerCase() !== "github.com" ||
        url.search ||
        url.hash ||
        url.username ||
        url.password ||
        url.port
      )
        return null;
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts.length !== 1) return null;
      account = parts[0];
    } catch {
      return null;
    }
  }
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(account)
    ? account
    : null;
}

export function safeShareFields(account: string): { account?: string } {
  const normalizedAccount = githubAccount(account);
  return normalizedAccount ? { account: normalizedAccount } : {};
}

export function previewInputsMatch(
  currentContent: string,
  currentSprite: string | null,
  requestedContent: string,
  requestedSprite: string | null,
): boolean {
  return (
    currentContent === requestedContent && currentSprite === requestedSprite
  );
}

export function verifiedPagesUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const pathParts = url.pathname.split("/").filter(Boolean);
    if (
      url.protocol !== "https:" ||
      value !== `${url.origin}${url.pathname}` ||
      !/^[a-z0-9-]+\.github\.io$/.test(host) ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !url.pathname.startsWith("/") ||
      !url.pathname.endsWith("/") ||
      pathParts.some(
        (part) =>
          !/^[A-Za-z0-9._-]{1,128}$/.test(part) ||
          part === "." ||
          part === "..",
      )
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function verifiedPagesMarkdown(
  value: string,
  contentLocale: LanguageTag,
): string {
  const href = verifiedPagesUrl(value);
  if (!href) return "";
  const alt = CARD_ALT[contentLocale];
  if (!alt) return "";
  return `[![${alt}](<${href}card-light-${contentLocale}.gif>)](<${href}>)`;
}

/**
 * The origin of a saved Pages URL (`https://account.github.io`), or null when
 * the value is empty or not an HTTPS URL. Live chat settings take their Pages
 * address from here, so the owner enters a Pages URL once (ADR-081).
 */
export function pagesUrlOrigin(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * The account, repository and address that a usable GitHub Pages URL names.
 * Everything comes from the URL itself, so nothing about the owner is guessed.
 */
export function pagesSite(pagesUrl: string) {
  if (!verifiedPagesUrl(pagesUrl)) return null;
  const url = new URL(pagesUrl);
  const login = githubAccount(
    url.hostname.toLowerCase().slice(0, -".github.io".length),
  );
  const parts = url.pathname.split("/").filter(Boolean);
  if (!login || parts.length > 1 || url.pathname.includes("//")) return null;
  const repository = parts[0] ?? `${login}.github.io`;
  const uploadUrl = `https://github.com/${login}/${repository}/upload`;
  return { login, repository, url: pagesUrl, uploadUrl };
}

/** The picture guide reads the site from the fragment, which is never sent. */
export function shareGuideHref(pagesUrl: string) {
  return `/admin/share-guide#${encodeURIComponent(pagesUrl)}`;
}
