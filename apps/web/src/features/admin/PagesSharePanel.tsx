import { copyFor } from "../../i18n/adminChrome";
import { type LanguageTag } from "../../i18n/languages";
import { pagesShareErrorMessage } from "./pagesShareError";
import { githubAccount, pagesSite, shareGuideHref } from "./sharing";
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
    setState(value);
    onStateChange(value);
    if (value && !urlDirty.current)
      setPagesUrl(value.pages_url ?? suggestedUrl);
  }

  interface OperationContext {
    signal: AbortSignal;
    isCurrent: () => boolean;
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
    const context: OperationContext = {
      signal: requestController.signal,
      isCurrent: () =>
        mounted.current && operationGeneration.current === currentGeneration,
    };
    try {
      await operation(context);
    } catch (error) {
      if (
        !requestController.signal.aborted &&
        context.isCurrent() &&
        mounted.current
      ) {
        publishState(null);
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

  async function savePagesUrl(context: OperationContext) {
    if (!pagesUrl.trim()) return;
    const value = await request<PagesSharingState>("/api/admin/sharing/pages", {
      method: "PUT",
      body: JSON.stringify({ pages_url: pagesUrl.trim() }),
      signal: context.signal,
    });
    requireCurrent(context);
    urlDirty.current = false;
    publishState(value);
    setNotice(
      copyFor(
        locale,
        "Pages 網址已儲存。上傳網站後，按「核對 Pages 網站」。",
        "Pages URL saved. After uploading the site, select Check Pages site.",
      ),
    );
  }

  async function verifySite(context: OperationContext) {
    if (!state?.configured || urlChanged || !npcPrepared) return;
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

  const urlChanged = Boolean(state && pagesUrl.trim() !== state.pages_url);
  const site = pagesSite(pagesUrl.trim());
  const saved = Boolean(state?.configured && !urlChanged);
  const ready = saved && npcPrepared;
  const t = (chinese: string, english: string) =>
    copyFor(locale, chinese, english);
  const download = t("下載網站 ZIP 檔", "Download website ZIP file");
  const guide = t("看圖解步驟", "See the picture guide");
  const prepareSection = sectionRef(locale, "prepare");
  const blocked = !npcPrepared
    ? t(
        `先到${prepareSection}按「準備 NPC 並套用」。完成後才能下載和核對網站。`,
        `First select Prepare and apply NPC in ${prepareSection}. Then you can download and check the site.`,
      )
    : !saved
      ? t(
          "先按「儲存」。儲存後才能下載和核對網站。",
          "Select Save first. Then you can download and check the site.",
        )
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
          aria-describedby="pages-share-url-help"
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
      <p id="pages-share-url-help">
        {t(
          "填網站網址，結尾是 .github.io/ 或 .github.io/名稱/。不是 github.com 的網址。",
          "Enter the website URL. It ends with .github.io/ or .github.io/name/. It is not a github.com URL.",
        )}
      </p>
      <button
        className={`px-button px-button--${saved ? "secondary" : "primary"}`}
        disabled={pending || !pagesUrl.trim() || !urlChanged}
        onClick={() => void run(savePagesUrl)}
        type="button"
      >
        {t("儲存", "Save")}
      </button>
      <div className="publication-actions">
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
        {ready ? (
          <a
            className="px-button px-button--secondary"
            data-testid="pages-site-download"
            download="reponpc-site.zip"
            href="/api/admin/sharing/export"
          >
            {download}
          </a>
        ) : (
          <button
            aria-describedby={blocked ? "pages-share-blocked" : undefined}
            className="px-button px-button--secondary"
            disabled
            type="button"
          >
            {download}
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
