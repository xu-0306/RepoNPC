import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale, type LanguageTag } from "../../i18n/languages";
import { pagesShareErrorMessage } from "./pagesShareError";
import {
  githubAccount,
  pagesDownloadLabel,
  pagesSite,
  prepareNpcLabel,
  shareGuideHref,
} from "./sharing";
import { sectionRef, sectionTitle } from "./sharingSections";
import "../../p4-w3.css";
import "./realUseFlow.css";
import { useEffect, useRef, useState } from "react";
import sharingGuideUrl from "../../../../../docs/PAGES_SHARING_GUIDE.md?url&no-inline";

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;

export interface PagesSharingState {
  pages_url: string | null;
  configured: boolean;
  verified: boolean;
  verified_at: string | null;
  verified_content_sha256: string | null;
  /** Origin of the saved Pages URL. Missing from an older server. */
  pages_origin?: string | null;
  /** Where the next export sends live chat, or null when it is off. */
  live_chat_origin?: string | null;
}

function pagesSourceIdentity(state: PagesSharingState | null): string {
  return [
    state?.pages_url ?? "",
    state?.verified ?? false,
    state?.verified_at ?? "",
    state?.verified_content_sha256 ?? "",
  ].join("|");
}

export function PagesSharePanel({
  locale,
  request,
  observedState,
  onStateChange,
  onOperationPendingChange,
  npcPrepared,
  account = "",
}: {
  locale: LanguageTag;
  request: Request;
  observedState: PagesSharingState | null;
  onStateChange: (state: PagesSharingState | null) => void;
  onOperationPendingChange: (pending: boolean) => void;
  /** An applied NPC exists. Without it the site cannot be built. */
  npcPrepared: boolean;
  account?: string;
}) {
  const login = githubAccount(account)?.toLowerCase();
  const suggestedUrl = login ? `https://${login}.github.io/` : "";
  const [state, setState] = useState<PagesSharingState | null>(observedState);
  const [pagesUrl, setPagesUrl] = useState(
    observedState?.pages_url ?? suggestedUrl,
  );
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const mounted = useRef(true);
  const pendingRef = useRef(false);
  const operationGeneration = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const urlDirty = useRef(false);
  const sourceIdentity = pagesSourceIdentity(observedState);
  const publishedIdentity = useRef<string | null>(null);
  const previousLocale = useRef(locale);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      operationGeneration.current += 1;
      controller.current?.abort();
      controller.current = null;
    };
  }, []);

  useEffect(() => {
    const localeChanged = previousLocale.current !== locale;
    previousLocale.current = locale;
    // The panel's own save comes back as observed state. It must not cancel the
    // download that the same click is still running.
    if (!localeChanged && publishedIdentity.current === sourceIdentity) return;
    publishedIdentity.current = null;
    operationGeneration.current += 1;
    controller.current?.abort();
    controller.current = null;
    pendingRef.current = false;
    setPending(false);
    onOperationPendingChange(false);
    setState(observedState);
    if (!urlDirty.current)
      setPagesUrl(observedState?.pages_url ?? suggestedUrl);
    if (localeChanged) setNotice("");
    // State polling supplies the source identity for invalidating stale operations.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, sourceIdentity]);

  useEffect(() => {
    setState(observedState);
    if (!urlDirty.current)
      setPagesUrl(observedState?.pages_url ?? suggestedUrl);
  }, [observedState, suggestedUrl]);

  function publishState(value: PagesSharingState | null) {
    publishedIdentity.current = pagesSourceIdentity(value);
    setState(value);
    onStateChange(value);
    if (value && !urlDirty.current)
      setPagesUrl(value.pages_url ?? suggestedUrl);
  }

  interface OperationContext {
    signal: AbortSignal;
    isCurrent: () => boolean;
    keepStateOnError: () => void;
  }

  async function run(operation: (context: OperationContext) => Promise<void>) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    onOperationPendingChange(true);
    setNotice("");
    const currentGeneration = ++operationGeneration.current;
    const requestController = new AbortController();
    controller.current = requestController;
    let preserveStateOnError = false;
    const context: OperationContext = {
      signal: requestController.signal,
      isCurrent: () =>
        mounted.current && operationGeneration.current === currentGeneration,
      keepStateOnError: () => {
        preserveStateOnError = true;
      },
    };
    try {
      await operation(context);
    } catch (error) {
      if (
        !requestController.signal.aborted &&
        context.isCurrent() &&
        mounted.current
      ) {
        if (!preserveStateOnError) publishState(null);
        setNotice(pagesShareErrorMessage(locale, error));
      }
    } finally {
      if (context.isCurrent()) {
        pendingRef.current = false;
        setPending(false);
        onOperationPendingChange(false);
        controller.current = null;
      }
    }
  }

  function requireCurrent(context: OperationContext) {
    if (!context.isCurrent()) throw new Error("SHARING_REQUEST_STALE");
  }

  async function loadState(context: OperationContext) {
    const value = await request<PagesSharingState>("/api/admin/sharing/state", {
      signal: context.signal,
    });
    requireCurrent(context);
    urlDirty.current = false;
    publishState(value);
  }

  const trimmedUrl = pagesUrl.trim();
  const needsSave =
    !state?.configured || trimmedUrl !== (state.pages_url ?? "");
  const site = pagesSite(trimmedUrl);
  const rootAccount =
    site && site.repository === `${site.login}.github.io` ? site.login : null;
  const saved = Boolean(state?.configured && !needsSave);
  const ready = saved && npcPrepared;

  async function saveAndDownload(context: OperationContext) {
    if (!npcPrepared || !trimmedUrl) return;
    const saving = needsSave;
    if (saving) {
      context.keepStateOnError();
      const value = await request<PagesSharingState>(
        "/api/admin/sharing/pages",
        {
          method: "PUT",
          body: JSON.stringify({ pages_url: trimmedUrl }),
          signal: context.signal,
        },
      );
      requireCurrent(context);
      urlDirty.current = false;
      publishState(value);
    }
    context.keepStateOnError();
    const response = await fetch("/api/admin/sharing/export", {
      credentials: "same-origin",
      cache: "no-store",
      signal: context.signal,
    });
    requireCurrent(context);
    if (!response.ok) {
      let code = "SHARING_EXPORT_UNAVAILABLE";
      try {
        const failure = await response.json();
        if (typeof failure?.error?.code === "string") code = failure.error.code;
      } catch {
        /* Non-JSON error body uses the generic export failure code. */
      }
      throw new Error(code);
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("application/zip")) {
      throw new Error("SHARING_EXPORT_INVALID");
    }
    const file = await response.blob();
    requireCurrent(context);
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "reponpc-site.zip";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(
      saving
        ? copyFor(
            locale,
            "Pages 網址已儲存，正在下載 reponpc-site.zip。解壓縮並上傳網站後，按「核對 Pages 網站」。",
            "Pages URL saved and downloading reponpc-site.zip. Extract and upload the site, then select Check Pages site.",
          )
        : copyFor(
            locale,
            "正在下載 reponpc-site.zip。解壓縮並上傳網站後，按「核對 Pages 網站」。",
            "Downloading reponpc-site.zip. Extract and upload the site, then select Check Pages site.",
          ),
    );
  }

  async function verifySite(context: OperationContext) {
    if (!ready) return;
    const value = await request<PagesSharingState>(
      "/api/admin/sharing/verify",
      {
        method: "POST",
        signal: context.signal,
      },
    );
    requireCurrent(context);
    publishState(value);
    setNotice(
      value.verified
        ? copyFor(
            locale,
            "Pages 網站與這台電腦上的內容相符。",
            "Your Pages site matches the content on this computer.",
          )
        : copyFor(
            locale,
            "尚未核對 Pages 網站。",
            "The Pages site has not been verified.",
          ),
    );
  }

  const zh = chromeLocale(locale) === "zh-TW";
  const t = (chinese: string, english: string) =>
    copyFor(locale, chinese, english);
  const download = pagesDownloadLabel(locale, needsSave);
  const saveAndDownloadLabel = pagesDownloadLabel(locale, true);
  const guide = t("看圖解步驟", "See the picture guide");
  const prepareSection = sectionRef(locale, "prepare");
  const prepareButton = prepareNpcLabel(locale);
  const blocked = !npcPrepared
    ? zh
      ? adminTemplate(
          locale,
        )`先到${prepareSection}按「${prepareButton}」。完成後才能下載和核對網站。`
      : `First select ${prepareButton} in ${prepareSection}. Then you can download and check the site.`
    : !saved
      ? zh
        ? adminTemplate(
            locale,
          )`先按「${saveAndDownloadLabel}」。儲存網址並上傳網站後才能核對。`
        : `Select ${saveAndDownloadLabel} first. Then you can check the site after uploading it.`
      : "";
  return (
    <section
      aria-labelledby="pages-share-panel-heading"
      aria-busy={pending}
      className="pages-share px-panel"
      data-testid="pages-share-panel"
      lang={locale}
    >
      <p className="publication-kicker px-meta">Pages</p>
      <h2 id="pages-share-panel-heading">
        {sectionTitle("pages", "GitHub Pages")}
      </h2>
      <label htmlFor="pages-share-url">
        {t("Pages 網址", "Pages URL")}
        <input
          className="px-field"
          autoComplete="url"
          aria-describedby={
            rootAccount
              ? "pages-share-url-help pages-share-root-warning"
              : "pages-share-url-help"
          }
          disabled={pending}
          id="pages-share-url"
          inputMode="url"
          onChange={(event) => {
            urlDirty.current = true;
            setPagesUrl(event.target.value);
          }}
          placeholder="https://account.github.io/"
          type="url"
          value={pagesUrl}
        />
      </label>
      {rootAccount && (
        <p id="pages-share-root-warning" className="publication-notice">
          {zh
            ? adminTemplate(
                locale,
              )`這個網址如果已經有你的網站，上傳會蓋掉它。請改用 https://${rootAccount}.github.io/portfolio/。`
            : `If you already have a website at this address, uploading will overwrite it. Use https://${rootAccount}.github.io/portfolio/ instead.`}
        </p>
      )}
      <p id="pages-share-url-help">
        {t(
          "填網站網址，結尾是 .github.io/ 或 .github.io/名稱/。不是 github.com 的網址。",
          "Enter the website URL. It ends with .github.io/ or .github.io/name/. It is not a github.com URL.",
        )}
      </p>
      <div className="publication-actions">
        <button
          aria-describedby={
            !npcPrepared
              ? "pages-share-blocked"
              : !trimmedUrl
                ? "pages-share-url-help"
                : undefined
          }
          className={`px-button px-button--${saved ? "secondary" : "primary"}`}
          data-testid="pages-site-download"
          disabled={pending || !npcPrepared || !trimmedUrl}
          onClick={() => void run(saveAndDownload)}
          type="button"
        >
          {download}
        </button>
        {site ? (
          <a
            className={`px-button px-button--${saved ? "primary" : "secondary"}`}
            data-testid="pages-share-guide-link"
            href={shareGuideHref(site.url)}
            rel="noopener noreferrer"
            target="_blank"
          >
            {guide} ↗
          </a>
        ) : (
          <button
            aria-describedby="pages-share-url-help"
            className="px-button px-button--secondary"
            disabled
            type="button"
          >
            {guide}
          </button>
        )}
        <button
          aria-describedby={blocked ? "pages-share-blocked" : undefined}
          className="px-button px-button--secondary"
          disabled={pending || !ready}
          onClick={() => void run(verifySite)}
          type="button"
        >
          {t("核對 Pages 網站", "Check Pages site")}
        </button>
      </div>
      {blocked && (
        <p id="pages-share-blocked">
          {blocked}{" "}
          {!npcPrepared && (
            <a href="#local-publication-heading">
              {t(`前往${prepareSection}`, `Go to ${prepareSection}`)}
            </a>
          )}
        </p>
      )}
      <p role="status">
        {!state?.configured
          ? t("未設定", "Not configured")
          : state.verified
            ? t("已核對", "Verified")
            : t("未核對", "Unverified")}
      </p>
      {notice && <p role="alert">{notice}</p>}
      <details className="publication-info px-info">
        <summary>ⓘ {t("上傳說明", "Upload help")}</summary>
        <div className="publication-link">
          <a href={sharingGuideUrl} download="PAGES_SHARING_GUIDE.md">
            {t(
              "下載完整雙語分享指南",
              "Download the full bilingual sharing guide",
            )}
          </a>
        </div>
        <dl>
          <dt>{t("網站核對編號", "Website check number")}</dt>
          <dd>
            <code>{state?.verified_content_sha256 ?? "—"}</code>
          </dd>
        </dl>
        <button
          className="px-button px-button--secondary"
          disabled={pending}
          onClick={() => void run(loadState)}
          type="button"
        >
          {t("重新整理", "Refresh")}
        </button>
      </details>
    </section>
  );
}
