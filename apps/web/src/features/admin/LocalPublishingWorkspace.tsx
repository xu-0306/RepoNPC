import {
  adminCopy,
  adminTemplate,
  chromeText,
  copyFor,
} from "../../i18n/adminChrome";
import {
  chromeLocale,
  endonym,
  isLanguageTag,
  type LanguageTag,
} from "../../i18n/languages";
import { publicationMessages } from "../../i18n/publicationMessages";
import "../../p4-w3.css";
import { useEffect, useRef, useState } from "react";
import { guidedErrorMessage, type SiteLocales } from "./guidedOnboarding";
import { githubRateLimitMessage } from "./githubRetry";
import { ChatAnswerPanel } from "./ChatAnswerPanel";
import { ChatUsagePanel } from "./ChatUsagePanel";
import {
  PublishActivityFeed,
  PublishProviderDiagnostic,
  type PublicationActivity,
} from "./PublishActivityFeed";
import { CoverageFaqPanel } from "./CoverageFaqPanel";
import { VisitorQuestionsStep } from "./VisitorQuestionsStep";
import type { ClaimKind } from "./ClaimEditor";
import type {
  AdminLocale,
  AdminPreview,
  PreviewProfile,
} from "./AdminWorkspace";
import type { AnalysisSelectionView } from "./analysisSelection";
import { Base64PngCanvas } from "./Base64PngCanvas";
import {
  GitHubShareGuide,
  type GitHubShareGuideProps,
} from "./GitHubShareGuide";
import {
  CARD_FILENAME,
  githubAccount,
  pagesSite,
  pagesUrlOrigin,
  prepareNpcLabel,
  previewInputsMatch,
  safeShareFields,
  saveDraftOnlyLabel,
} from "./sharing";
import { sectionNumber, sectionRef, sectionTitle } from "./sharingSections";
import { VisitorGatewayPanel } from "./VisitorGatewayPanel";
import { AppearancePanel, type SceneAppearanceState } from "./AppearancePanel";
import { PagesSharePanel, type PagesSharingState } from "./PagesSharePanel";

export interface LocalDraftBody {
  content: string;
  sprite_base64: string | null;
  revision: string | null;
}
interface PublicationStatus {
  state: "idle" | "preparing" | "ready" | "failed";
  index_ready: boolean;
  draft_changed: boolean;
  error_code: string | null;
  retry_at: string | null;
  revision: string | null;
  active_bundle_id: string | null;
  scene_state?: SceneAppearanceState | null;
  description_progress?: {
    state: "unavailable" | "running" | "done";
    done_batches: number;
    total_batches: number;
    described: number;
    missing: number;
    eta_seconds?: number | null;
  } | null;
  activity?: PublicationActivity[] | null;
  elapsed_seconds?: number | null;
}
function remainingDescriptionMinutes(
  activity: readonly PublicationActivity[],
  missing: number,
): number | null {
  let started: PublicationActivity | null = null;
  let milliseconds = 0;
  let measuredPassages = 0;
  for (const event of activity) {
    if (event.stage === "describe_batch") {
      started = event;
    } else if (
      event.stage === "describe_done" &&
      started?.done === event.done &&
      started
    ) {
      const elapsed = Date.parse(event.at) - Date.parse(started.at);
      if (elapsed > 0 && event.described && event.described > 0) {
        milliseconds += elapsed;
        measuredPassages += event.described;
      }
      started = null;
    }
  }
  return measuredPassages > 0
    ? Math.ceil((milliseconds * missing) / measuredPassages / 60_000)
    : null;
}

interface ShareMetadata {
  account: string;
  profile_status: GitHubShareGuideProps["profileStatus"];
  image_status: GitHubShareGuideProps["imageStatus"];
  repository_url: string;
  profile_url: string;
  readme_url: string;
  create_url: string;
}
type Request = <T>(path: string, options?: RequestInit) => Promise<T>;

const SHARE_NAV_TARGETS = [
  "#local-publication-heading",
  "#publication-appearance",
  "#visitor-questions-heading",
  "#pages-share-panel-heading",
  "#github-share-guide-heading",
  "#visitor-gateway-heading",
] as const;

type ShareNavTarget = (typeof SHARE_NAV_TARGETS)[number];

function isShareNavTarget(value: string): value is ShareNavTarget {
  return (SHARE_NAV_TARGETS as readonly string[]).includes(value);
}

function initialShareNavTarget(): ShareNavTarget {
  if (typeof window !== "undefined") {
    const hash = window.location?.hash ?? "";
    if (isShareNavTarget(hash)) return hash;
  }
  return "#local-publication-heading";
}

function MissingDescriptionMessage({
  locale,
  minutes,
}: {
  locale: AdminLocale;
  minutes: number | null;
}) {
  return (
    <p>
      {copyFor(
        locale,
        "回答仍可使用，但查找程式碼可能較不精準。要不要補齊由你決定。",
        "Answers still work, but finding the right code may be less precise. Filling them in is optional.",
      )}{" "}
      {minutes === null
        ? copyFor(
            locale,
            "補齊說明可能需要和第一次差不多的時間。",
            "Finishing the descriptions can take about as long as the first run.",
          )
        : copyFor(
            locale,
            `預計還需要約 ${minutes} 分鐘。`,
            `Estimated time remaining is about ${minutes} min.`,
          )}
    </p>
  );
}

function publicationErrorMessage(
  locale: AdminLocale,
  error: unknown,
  retryAt: string | null = null,
  indexReady = false,
): string {
  const zh = chromeLocale(locale) === "zh-TW";
  const prepareButton = prepareNpcLabel(locale, indexReady);
  const code =
    error instanceof TypeError
      ? "REQUEST_FAILED"
      : error instanceof Error
        ? error.message
        : "";
  switch (code) {
    case "SERVICE_NOT_READY":
    case "REQUEST_FAILED":
    case "RATE_LIMITED":
    case "EMPTY_REPOSITORY":
      return guidedErrorMessage(locale, code);
    case "GITHUB_RATE_LIMITED":
      return githubRateLimitMessage(
        locale,
        retryAt === null
          ? undefined
          : Math.ceil((Date.parse(retryAt) - Date.now()) / 1000),
      );
    case "GITHUB_ERROR":
    case "GITHUB_TIMEOUT":
      return copyFor(
        locale,
        "GitHub 暫時無法使用，請稍後再試。",
        "GitHub is temporarily unavailable; try again later.",
      );
    case "NOT_FOUND":
      return copyFor(
        locale,
        "找不到這個專案，或目前無法存取。請確認專案是公開的且網址正確。",
        "Project not found or inaccessible. Check that it is public and the URL is right.",
      );
    case "ARCHIVED_NOT_ALLOWED":
      return copyFor(
        locale,
        "這個專案已封存，無法用來準備 NPC。請改選其他專案。",
        "This project is archived and cannot be used to prepare the NPC. Choose another project.",
      );
    case "ARCHIVE_TOO_LARGE":
      return copyFor(
        locale,
        "這個專案的下載檔太大，超過大小限制。請改選較小的專案。",
        "This project archive exceeds the size limit. Choose a smaller project.",
      );
    case "ARCHIVE_INVALID":
      return copyFor(
        locale,
        "無法讀取 GitHub 提供的專案壓縮檔，請稍後再試。",
        "Could not read the project archive from GitHub; try again later.",
      );
    case "ARCHIVE_UNSAFE":
      return copyFor(
        locale,
        "專案壓縮檔含有無法安全使用的路徑或檔案，因此未採用。請檢查專案內容後再試。",
        "The project archive failed safety checks because it contains an unsafe path or item. Check the project contents and try again.",
      );
    case "PORTFOLIO_CONFLICT":
      return copyFor(
        locale,
        "草稿版本已變更。請先保留目前編輯內容，再重新載入並核對最新草稿後儲存；不要直接覆蓋。",
        "The draft version changed. Keep a copy of your edits, then reload and compare the latest draft before saving; do not overwrite it blindly.",
      );
    case "SHARING_CONFLICT":
    case "SHARING_CONFIGURATION_INVALID":
    case "SHARING_EXPORT_INVALID":
    case "SHARING_EXPORT_UNAVAILABLE":
    case "SHARING_VERIFICATION_FAILED":
    case "SHARING_VERIFICATION_UNAVAILABLE":
      return zh
        ? adminTemplate(
            locale,
          )`README 尚未取得。請先按「${prepareButton}」。要下載時，再到${sectionRef("zh-TW", "pages")}確認 Pages 網址並核對網站。原有 README 不會被改動。`
        : `README could not be retrieved. Select ${prepareButton} first. To download it, check the Pages URL in ${sectionRef("en", "pages")} and verify the site. Your existing README is unchanged.`;
    case "SHARING_EXPORT_TOO_LARGE":
      return copyFor(
        locale,
        "README 超過 GitHub 可顯示的 500 KiB 上限。請重新核對 Pages 網站及名片後再試。原有 README 不會被改動。",
        "README exceeds GitHub's 500 KiB display limit. Check the Pages site and card again before retrying. Your existing README is unchanged.",
      );
    case "PORTFOLIO_BUSY":
    case "EMBEDDING_REINDEX_ACTIVE":
      return copyFor(
        locale,
        "已有準備工作進行中。請等候下方狀態完成，或取消準備後再重試。",
        "Preparation is already running. Wait for the status below to finish, or cancel preparation before retrying.",
      );
    case "PORTFOLIO_MODEL_CHANGED":
    case "CHAT_PROBE_REQUIRED":
    case "EMBEDDING_PROBE_REQUIRED":
    case "EMBEDDING_REINDEX_STALE":
    case "MODEL_UNAVAILABLE":
      return copyFor(
        locale,
        "模型設定已變更或尚未就緒。請前往模型設定，重新測試並確認選用兩種模型，再返回準備 NPC。",
        "Model settings changed or are not ready. Open model setup, retest and confirm both model selections, then return to prepare the NPC.",
      );
    case "CONFIG_INVALID":
    case "VALIDATION_ERROR":
    case "PORTFOLIO_INVALID":
      return copyFor(
        locale,
        "草稿未通過驗證，目前輸入仍保留。請回到內容編輯，檢查必填欄位、所有網站語言的內容及確認狀態，再預覽並儲存。",
        "The draft did not pass validation. Your input is kept. Return to content editing, check required fields, all site languages and confirmations, then preview and save.",
      );
    case "PORTFOLIO_ASSET_REQUIRED":
    case "ASSET_INVALID":
      return copyFor(
        locale,
        "角色素材缺少或無效。請到「角色與動畫」重新選擇並驗證素材，再返回預覽及儲存。",
        "The character asset is missing or invalid. Open Character & animation, select and validate the asset, then return to preview and save.",
      );
    case "PAYLOAD_TOO_LARGE":
      return copyFor(
        locale,
        "草稿或素材超過大小限制。請縮減草稿內容或在「角色與動畫」選擇符合限制的素材，再重試。",
        "The draft or asset exceeds the size limit. Reduce the draft or choose an asset within the limits in Character & animation, then retry.",
      );
    case "PORTFOLIO_WRITE_FAILED":
    case "PORTFOLIO_CORRUPT":
      return copyFor(
        locale,
        "本機草稿無法安全讀寫。請先保留目前編輯內容，檢查資料目錄的可用空間與存取權限，並到「維護」查看備份，再決定是否重試；不要刪除現有資料。",
        "The local draft could not be read or written safely. Keep a copy of your edits, check data-directory space and access permissions, and review backups in Maintenance before retrying; do not delete existing data.",
      );
    case "EMBEDDING_REINDEX_CANCELLED":
    case "EMBEDDING_REINDEX_INTERRUPTED":
      return zh
        ? adminTemplate(
            locale,
          )`準備已取消或中斷。請確認本機服務與模型已就緒，再按「${prepareButton}」重新開始。`
        : `Preparation was cancelled or interrupted. Check that the local service and models are ready, then select ${prepareButton} to start again.`;
    case "EMBEDDING_REINDEX_TIMEOUT":
      return copyFor(
        locale,
        "準備逾時。請檢查模型服務連線與電腦資源，確認服務恢復後再重試準備。",
        "Preparation timed out. Check model-service connectivity and computer resources, then retry preparation once the service has recovered.",
      );
    case "EMBEDDING_REINDEX_FAILED":
      return zh
        ? adminTemplate(
            locale,
          )`準備網站資料時中斷。請再按「${prepareButton}」。已完成的程式碼說明會保留。`
        : `Preparing the website data stopped. Select ${prepareButton} again. RepoNPC will reuse completed code descriptions.`;
    case "EMBEDDING_ACTIVATION_FAILED":
      return zh
        ? adminTemplate(
            locale,
          )`新的網站資料沒有套用，訪客看到的內容不變。如果「維護」頁有「解除固定」，請先按它，再回來按「${prepareButton}」。已完成的程式碼說明會保留。`
        : `The new website data was not applied; what visitors see is unchanged. If Maintenance shows Unpin, select it first, then come back and select ${prepareButton}. RepoNPC will reuse completed code descriptions.`;
    case "PORTFOLIO_PREPARE_FAILED":
      return copyFor(
        locale,
        "準備未完成。請到「維護」查看服務狀態，並在模型設定測試所選模型；排除問題後再重試準備。",
        "Preparation did not complete. Open Maintenance to check service status and test the selected models in model setup; retry preparation after resolving the problem.",
      );
    default:
      return copyFor(
        locale,
        "操作未完成，目前無法確認原因，輸入仍保留。請先保留未儲存內容，再到「維護」查看服務狀態，確認後再重試。",
        "Could not complete the operation; the cause is unknown and your input is kept. Keep a copy of unsaved content, open Maintenance to check service status, then retry after checking.",
      );
  }
}

export function LocalPublishingWorkspace({
  locale,
  locales,
  content,
  spriteBase64,
  revision,
  initialAccount,
  selection,
  request,
  onStored,
  onCreateDraft,
  onOpenCharacter,
  onConfigureModels,
  repositories,
  onAddClaim,
  onActiveSceneChange,
  onSavePendingChange,
  draftUnsaved = false,
}: {
  locale: AdminLocale;
  locales?: SiteLocales;
  content: string;
  spriteBase64: string | null;
  revision: string | null;
  initialAccount: string;
  selection: AnalysisSelectionView | null;
  request: Request;
  onStored: (body: LocalDraftBody) => void;
  onCreateDraft: () => void;
  onOpenCharacter?: () => void;
  onConfigureModels?: () => void;
  repositories: string[];
  onAddClaim: (repository: string, kind: ClaimKind) => void;
  onActiveSceneChange?: (state: SceneAppearanceState | null) => void;
  onSavePendingChange?: (pending: boolean) => void;
  draftUnsaved?: boolean;
}) {
  const zh = chromeLocale(locale) === "zh-TW";
  const copy =
    locale === "zh-CN"
      ? adminCopy(locale, publicationMessages)
      : publicationMessages[locale];
  const [preview, setPreview] = useState<AdminPreview | null>(null);
  const supported =
    locales?.supported ??
    Object.keys(preview?.profile ?? {}).filter(isLanguageTag);
  const siteLanguages = supported.length ? supported : [locale];
  const [status, setStatus] = useState<PublicationStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{
    scope: "local" | "share" | "appearance";
    message: (locale: LanguageTag) => string;
    error?: boolean;
  } | null>(null);
  const [accountOverride, setAccountOverride] = useState<string | null>(null);
  const [pagesSharingState, setPagesSharingState] =
    useState<PagesSharingState | null>(null);
  // Follow the saved Pages owner until the owner explicitly chooses a profile account.
  const account =
    accountOverride ??
    pagesSite(pagesSharingState?.pages_url ?? "")?.login ??
    githubAccount(initialAccount) ??
    initialAccount;
  const [checkedProfile, setMetadata] = useState<ShareMetadata | null>(null);
  const metadata =
    checkedProfile?.account.toLowerCase() ===
    githubAccount(account)?.toLowerCase()
      ? checkedProfile
      : null;
  const [readmePreview, setReadmePreview] = useState<{
    key: string;
    text: string;
    card?: string;
    label?: string;
  } | null>(null);
  const [selectedLocale, setSelectedLocale] = useState<LanguageTag>(
    locales?.default ?? locale,
  );
  const contentLocale = siteLanguages.includes(selectedLocale)
    ? selectedLocale
    : (locales?.default ?? siteLanguages[0]);
  const mounted = useRef(true);
  const operationPending = useRef(false);
  const sceneGeneration = useRef(0);
  const pagesGeneration = useRef(0);
  const contentRef = useRef(content);
  contentRef.current = content;
  const spriteRef = useRef(spriteBase64);
  spriteRef.current = spriteBase64;
  const accountRef = useRef(account);
  accountRef.current = account;
  const onActiveSceneChangeRef = useRef(onActiveSceneChange);
  onActiveSceneChangeRef.current = onActiveSceneChange;
  const onSavePendingChangeRef = useRef(onSavePendingChange);
  onSavePendingChangeRef.current = onSavePendingChange;
  const draftSavePendingRef = useRef(false);
  const pagesOperationPendingRef = useRef(false);
  const readmeDownloadPendingRef = useRef(false);
  const savePendingRef = useRef(false);
  const navClickUntil = useRef(0);
  const clickedNavTargetRef = useRef<ShareNavTarget | null>(null);
  const [pendingPagesUrl, setPendingPagesUrl] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<ShareNavTarget>(
    initialShareNavTarget(),
  );
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [liveChatToggled, setLiveChatToggled] = useState<boolean | null>(null);
  const [approvedQuestionsCount, setApprovedQuestionsCount] = useState<
    number | null
  >(null);
  const liveChatOpen =
    liveChatToggled ?? Boolean(pagesSharingState?.live_chat_origin);
  function syncNavigationLock() {
    const next =
      draftSavePendingRef.current ||
      pagesOperationPendingRef.current ||
      readmeDownloadPendingRef.current;
    if (savePendingRef.current === next) return;
    savePendingRef.current = next;
    onSavePendingChangeRef.current?.(next);
  }
  function revealNavTarget(target: ShareNavTarget) {
    if (
      typeof document === "undefined" ||
      typeof document.getElementById !== "function"
    ) {
      return;
    }
    const element = document.getElementById(target.slice(1));
    if (!element) return;
    const focusTarget =
      element.tagName === "DETAILS"
        ? ((element.querySelector?.("summary") as HTMLElement | null) ??
          element)
        : element;
    element.scrollIntoView?.({ block: "start", behavior: "instant" });
    if (focusTarget.tagName !== "SUMMARY") {
      focusTarget.tabIndex = -1;
    }
    focusTarget.focus?.({ preventScroll: true });
  }
  function selectNavSection(target: ShareNavTarget) {
    navClickUntil.current = Date.now() + 600;
    clickedNavTargetRef.current = target;
    setActiveSection(target);
    revealNavTarget(target);
  }
  function openOptionalSection(
    target: "#publication-appearance" | "#visitor-gateway-heading",
    detailsId: "publication-appearance" | "publication-live-chat",
  ) {
    if (detailsId === "publication-appearance") {
      setAppearanceOpen(true);
    } else {
      setLiveChatToggled(true);
    }
    if (
      typeof document !== "undefined" &&
      typeof document.getElementById === "function"
    ) {
      const panel = document.getElementById(detailsId);
      if (panel && "open" in panel) {
        (panel as HTMLDetailsElement).open = true;
      }
    }
    selectNavSection(target);
  }
  const [previewPending, setPreviewPending] = useState(false);
  const [previewError, setPreviewError] = useState<
    ((locale: LanguageTag) => string) | null
  >(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const previewGeneration = useRef(0);
  const contentLocaleRef = useRef(contentLocale);
  contentLocaleRef.current = contentLocale;
  const revisionRef = useRef(revision);
  revisionRef.current = revision;
  const requestRef = useRef(request);
  requestRef.current = request;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      previewGeneration.current += 1;
      draftSavePendingRef.current = false;
      pagesOperationPendingRef.current = false;
      readmeDownloadPendingRef.current = false;
      syncNavigationLock();
    };
  }, []);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromHash = () => {
      const hash = window.location?.hash ?? "";
      if (!isShareNavTarget(hash)) return;
      navClickUntil.current = Date.now() + 600;
      clickedNavTargetRef.current = hash;
      setActiveSection(hash);
      if (hash === "#publication-appearance") {
        setAppearanceOpen(true);
        const panel =
          typeof document !== "undefined" &&
          typeof document.getElementById === "function"
            ? document.getElementById("publication-appearance")
            : null;
        if (panel && "open" in panel) {
          (panel as HTMLDetailsElement).open = true;
        }
      } else if (hash === "#visitor-gateway-heading") {
        setLiveChatToggled(true);
        const panel =
          typeof document !== "undefined" &&
          typeof document.getElementById === "function"
            ? document.getElementById("publication-live-chat")
            : null;
        if (panel && "open" in panel) {
          (panel as HTMLDetailsElement).open = true;
        }
      }
      revealNavTarget(hash);
    };
    syncFromHash();
    const clearPinnedOnScroll = () => {
      if (Date.now() >= navClickUntil.current) {
        clickedNavTargetRef.current = null;
      }
    };
    if (typeof window.addEventListener === "function") {
      window.addEventListener("hashchange", syncFromHash);
      window.addEventListener("scroll", clearPinnedOnScroll, { passive: true });
    }
    let observer: IntersectionObserver | null = null;
    if (
      typeof IntersectionObserver === "function" &&
      typeof document !== "undefined" &&
      typeof document.getElementById === "function"
    ) {
      const idToTarget = new Map<Element, ShareNavTarget>();
      const visibleTargets = new Set<ShareNavTarget>();
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const matched = idToTarget.get(entry.target);
            if (!matched) continue;
            if (entry.isIntersecting) visibleTargets.add(matched);
            else visibleTargets.delete(matched);
          }
          if (Date.now() < navClickUntil.current) return;
          if (
            clickedNavTargetRef.current &&
            visibleTargets.has(clickedNavTargetRef.current)
          ) {
            return;
          }
          const firstVisible = SHARE_NAV_TARGETS.find((target) =>
            visibleTargets.has(target),
          );
          if (firstVisible) {
            clickedNavTargetRef.current = null;
            setActiveSection(firstVisible);
          }
        },
        { rootMargin: "0px 0px -20% 0px", threshold: 0 },
      );
      for (const target of SHARE_NAV_TARGETS) {
        const observedId =
          target === "#visitor-gateway-heading"
            ? "publication-live-chat"
            : target.slice(1);
        const element =
          document.getElementById(observedId) ??
          document.getElementById(target.slice(1));
        if (element) {
          idToTarget.set(element, target);
          observer.observe(element);
        }
      }
    }
    return () => {
      if (typeof window.removeEventListener === "function") {
        window.removeEventListener("hashchange", syncFromHash);
        window.removeEventListener("scroll", clearPinnedOnScroll);
      }
      observer?.disconnect();
    };
  }, []);
  useEffect(() => {
    const generation = ++previewGeneration.current;
    const requestedContent = content;
    const requestedSprite = spriteBase64;
    const requestedLocale = contentLocale;
    setPreview(null);
    setPreviewError(null);
    if (!requestedContent) {
      setPreviewPending(false);
      return;
    }
    setPreviewPending(true);
    void requestRef
      .current<AdminPreview>(
        `/api/admin/portfolio/preview?locale=${requestedLocale}`,
        {
          method: "POST",
          body: JSON.stringify({
            content: requestedContent,
            sprite_base64: requestedSprite,
            expected_revision: revisionRef.current,
          }),
        },
      )
      .then((result) => {
        if (
          mounted.current &&
          previewGeneration.current === generation &&
          previewInputsMatch(
            contentRef.current,
            spriteRef.current,
            requestedContent,
            requestedSprite,
          ) &&
          contentLocaleRef.current === requestedLocale
        ) {
          setPreview(result);
          setPreviewPending(false);
        }
      })
      .catch((error) => {
        if (
          mounted.current &&
          previewGeneration.current === generation &&
          previewInputsMatch(
            contentRef.current,
            spriteRef.current,
            requestedContent,
            requestedSprite,
          ) &&
          contentLocaleRef.current === requestedLocale
        ) {
          setPreviewError(
            () => (targetLocale: LanguageTag) =>
              publicationErrorMessage(targetLocale, error),
          );
          setPreviewPending(false);
        }
      });
  }, [content, spriteBase64, contentLocale, previewAttempt]);
  useEffect(() => {
    let closed = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const generation = sceneGeneration.current;
      const sharingGeneration = pagesGeneration.current;
      const pollSharing = !pagesOperationPendingRef.current;
      const [statusResult, sharingResult] = await Promise.allSettled([
        request<PublicationStatus>("/api/admin/portfolio/status"),
        pollSharing
          ? request<PagesSharingState>("/api/admin/sharing/state")
          : Promise.resolve(null),
      ]);
      if (!closed && sceneGeneration.current === generation) {
        setStatusLoading(false);
        if (statusResult.status === "fulfilled") {
          setStatus(statusResult.value);
          onActiveSceneChangeRef.current?.(
            statusResult.value.scene_state ?? null,
          );
        } else {
          setStatus(null);
          onActiveSceneChangeRef.current?.(null);
        }
        if (
          pollSharing &&
          !pagesOperationPendingRef.current &&
          pagesGeneration.current === sharingGeneration
        ) {
          setPagesSharingState(
            sharingResult.status === "fulfilled" ? sharingResult.value : null,
          );
        }
      }
      if (!closed) timer = setTimeout(() => void poll(), 3000);
    };
    void poll();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [request]);
  useEffect(() => {
    try {
      const saved = JSON.parse(
        sessionStorage.getItem("reponpc.share.public") ?? "null",
      );
      if (saved && typeof saved === "object") {
        const safe = safeShareFields(
          typeof saved.account === "string" ? saved.account : "",
        );
        if (safe.account) setAccountOverride(safe.account);
        try {
          if (Object.keys(safe).length > 0)
            sessionStorage.setItem(
              "reponpc.share.public",
              JSON.stringify(safe),
            );
          else sessionStorage.removeItem("reponpc.share.public");
        } catch {
          /* Optional public-field cleanup. */
        }
      }
    } catch {
      /* Optional public-field continuity. */
    }
  }, []);
  function remember(nextAccount: string) {
    const safe = safeShareFields(nextAccount);
    try {
      if (Object.keys(safe).length > 0)
        sessionStorage.setItem("reponpc.share.public", JSON.stringify(safe));
      else sessionStorage.removeItem("reponpc.share.public");
    } catch {
      /* Optional. */
    }
  }
  async function run(scope: "local" | "share", operation: () => Promise<void>) {
    if (operationPending.current) return;
    operationPending.current = true;
    setPending(true);
    setNotice(null);
    try {
      await operation();
    } catch (error) {
      if (mounted.current)
        setNotice({
          scope,
          error: true,
          message: (targetLocale) =>
            publicationErrorMessage(
              targetLocale,
              error,
              null,
              Boolean(status?.index_ready),
            ),
        });
    } finally {
      operationPending.current = false;
      if (mounted.current) setPending(false);
    }
  }
  const body = {
    content,
    sprite_base64: spriteBase64,
    expected_revision: revision,
  };
  const doneWithMissing =
    status?.state === "ready" &&
    status.description_progress?.state === "done" &&
    status.description_progress.missing > 0;
  const lastDescriptionError = status?.activity
    ?.slice()
    .reverse()
    .find(
      (entry) =>
        entry.timed_out != null ||
        entry.status != null ||
        entry.provider_message != null,
    );
  const prepareLabelFor = (targetLocale: LanguageTag) =>
    prepareNpcLabel(targetLocale, Boolean(status?.index_ready));
  const prepareLabel = prepareLabelFor(locale);
  async function save(prepare: boolean) {
    draftSavePendingRef.current = true;
    syncNavigationLock();
    try {
      const saved = await request<LocalDraftBody>("/api/admin/portfolio", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      if (!mounted.current) return;
      onStored(saved);
      if (prepare) {
        try {
          const result = await request<PublicationStatus>(
            "/api/admin/portfolio/prepare",
            {
              method: "POST",
              body: JSON.stringify({
                expected_revision: saved.revision,
                selection_generation: selection?.selection.generation,
                confirmed: true,
              }),
            },
          );
          if (mounted.current) setStatus(result);
        } catch (error) {
          if (mounted.current)
            setNotice({
              scope: "local",
              error: true,
              message: (targetLocale) =>
                copyFor(
                  targetLocale,
                  "草稿已儲存在本機，但尚無法確認 NPC 準備結果。",
                  "The draft was saved locally, but NPC preparation could not be confirmed. ",
                ) +
                publicationErrorMessage(
                  targetLocale,
                  error,
                  null,
                  Boolean(status?.index_ready),
                ),
            });
        }
      } else
        setNotice({
          scope: "local",
          message: (locale) =>
            chromeLocale(locale) === "zh-TW"
              ? adminTemplate(
                  locale,
                )`已儲存在本機。訪客內容尚未變更。要更新訪客內容，按「${prepareLabelFor(locale)}」。接著完成${sectionRef("zh-TW", "pages")}（Pages）。再完成${sectionRef("zh-TW", "profile")}（README）。`
              : `Saved locally. Visitor content has not changed. To update visitor content, select ${prepareLabelFor(locale)}. Then complete ${sectionRef("en", "pages")} (Pages). Next, complete ${sectionRef("en", "profile")} (README).`,
        });
    } finally {
      draftSavePendingRef.current = false;
      syncNavigationLock();
    }
  }
  async function checkProfile() {
    const chosen = githubAccount(account);
    if (!chosen)
      throw new Error(
        copyFor(locale, "請填 GitHub 帳號", "Enter a GitHub account"),
      );
    const result = await request<ShareMetadata>(
      "/api/admin/portfolio/github-profile",
      {
        method: "POST",
        body: JSON.stringify({ account: chosen, filename: CARD_FILENAME }),
      },
    );
    if (mounted.current && githubAccount(accountRef.current) === chosen) {
      setMetadata(result);
      if (accountOverride !== null) {
        setAccountOverride(chosen);
        remember(chosen);
      }
    }
  }
  const selectedCard = preview?.cards?.[`light-${contentLocale}`];
  async function download() {
    if (!verifiedPagesUrl || !selectedCard?.gif_base64) return;
    let image: Blob;
    if (selectedCard.gif_url) {
      const parsed = new URL(selectedCard.gif_url, window.location.href);
      if (
        parsed.origin !== window.location.origin ||
        !parsed.pathname.startsWith("/api/admin/assets/previews/")
      )
        throw new Error("Unexpected preview URL");
      const response = await fetch(parsed.href, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Preview asset is unavailable");
      image = await response.blob();
    } else {
      const bytes = Uint8Array.from(atob(selectedCard.gif_base64), (c) =>
        c.charCodeAt(0),
      );
      image = new Blob([bytes], { type: "image/gif" });
    }
    const url = URL.createObjectURL(image);
    const link = document.createElement("a");
    link.href = url;
    link.download = CARD_FILENAME;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice({
      scope: "share",
      message: (locale) =>
        chromeLocale(locale) === "zh-TW"
          ? adminTemplate(
              locale,
            )`已交給瀏覽器下載 ${CARD_FILENAME}；請確認下載完成。`
          : `Browser download requested: ${CARD_FILENAME}. Check that it completed.`,
    });
  }
  const chosen = githubAccount(account);
  const verifiedPagesUrl = pagesSharingState?.verified
    ? pagesSharingState.pages_url
    : null;
  const readmeKey = `${contentLocale}|${verifiedPagesUrl ?? ""}|${pagesSharingState?.verified_content_sha256 ?? ""}|${status?.active_bundle_id ?? ""}|${status?.scene_state?.character_revision ?? ""}`;
  const readmeKeyRef = useRef(readmeKey);
  readmeKeyRef.current = readmeKey;
  async function refreshSharingState() {
    const generation = ++pagesGeneration.current;
    try {
      const next = await request<PagesSharingState>("/api/admin/sharing/state");
      if (mounted.current && pagesGeneration.current === generation) {
        pagesGeneration.current += 1;
        setPagesSharingState(next);
      }
    } catch {
      if (mounted.current && pagesGeneration.current === generation) {
        pagesGeneration.current += 1;
        setPagesSharingState(null);
      }
    }
  }
  async function loadReadme(previewOnly: boolean) {
    if (!previewOnly && !verifiedPagesUrl) return;
    const requestedKey = readmeKey;
    if (previewOnly && !verifiedPagesUrl) {
      const preview = await request<{
        markdown: string;
        card_png_base64: string;
        label: string;
        local_preview: boolean;
      }>(`/api/admin/sharing/readme-preview?locale=${contentLocale}`);
      if (
        !preview.local_preview ||
        typeof preview.markdown !== "string" ||
        typeof preview.card_png_base64 !== "string" ||
        typeof preview.label !== "string"
      )
        throw new Error("SHARING_EXPORT_INVALID");
      if (!mounted.current || readmeKeyRef.current !== requestedKey) return;
      setReadmePreview({
        key: requestedKey,
        text: preview.markdown,
        card: preview.card_png_base64,
        label: preview.label,
      });
      setTimeout(() => {
        if (mounted.current && readmeKeyRef.current === requestedKey)
          document.getElementById("github-share-readme-preview")?.focus();
      }, 0);
      return;
    }
    if (!previewOnly) {
      readmeDownloadPendingRef.current = true;
      syncNavigationLock();
    }
    try {
      const response = await fetch(
        `/api/admin/sharing/readme?locale=${contentLocale}`,
        {
          credentials: "same-origin",
          cache: "no-store",
        },
      );
      if (!response.ok) {
        const failure = await response.json();
        throw new Error(failure?.error?.code ?? "SHARING_EXPORT_UNAVAILABLE");
      }
      if (
        response.headers.get("content-type") !==
          "text/markdown; charset=utf-8" ||
        response.headers.get("content-disposition") !==
          'attachment; filename="README.md"'
      )
        throw new Error("SHARING_EXPORT_INVALID");
      const file = await response.blob();
      if (!mounted.current || readmeKeyRef.current !== requestedKey) return;
      if (previewOnly) {
        const text = await file.text();
        if (!mounted.current || readmeKeyRef.current !== requestedKey) return;
        setReadmePreview({ key: requestedKey, text });
        setTimeout(() => {
          if (mounted.current && readmeKeyRef.current === requestedKey)
            document.getElementById("github-share-readme-preview")?.focus();
        }, 0);
        return;
      }
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "README.md";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice({
        scope: "share",
        message: (locale) =>
          copyFor(
            locale,
            "等候 README.md 下載完成。開啟下方的 GitHub 個人頁專案連結。上傳到專案最外層。已有 README 時，先比較內容。保留原有介紹。",
            "Wait for README.md to finish downloading. Open the GitHub profile repository link below. Upload it outside all folders. Compare any existing README first. Keep your existing introduction.",
          ),
      });
    } finally {
      if (!previewOnly) {
        readmeDownloadPendingRef.current = false;
        syncNavigationLock();
      }
    }
  }
  const links = chosen
    ? {
        repository: `https://github.com/${chosen}/${chosen}`,
        profile: `https://github.com/${chosen}`,
        create: `https://github.com/new?name=${encodeURIComponent(chosen)}&visibility=public`,
      }
    : null;
  const profiles = preview?.profile;
  const profile =
    profiles && typeof (profiles as PreviewProfile).display_name === "string"
      ? (profiles as PreviewProfile)
      : (
          profiles as Partial<Record<LanguageTag, PreviewProfile>> | undefined
        )?.[contentLocale];
  const preparing = status?.state === "preparing";
  const prepareReason = pending
    ? copyFor(
        locale,
        "正在處理，請稍候。",
        "An operation is in progress. Please wait.",
      )
    : preparing
      ? copyFor(
          locale,
          "正在準備 NPC，完成後才能再次更新。",
          "The NPC preparation must finish before you can update it again.",
        )
      : !content
        ? copyFor(
            locale,
            "先從已確認內容建立草稿。",
            "Create a draft from confirmed content first.",
          )
        : !selection?.eligible
          ? copyFor(
              locale,
              "先設定並測試兩種模型，再返回準備 NPC。預覽及儲存草稿仍可使用。",
              "Set up and test both models, then return to prepare the NPC. Preview and saving a draft remain available.",
            )
          : null;
  const publicationMessage =
    status === null
      ? statusLoading
        ? copyFor(
            locale,
            "正在讀取本機發布狀態…",
            "Loading local publication status…",
          )
        : copyFor(
            locale,
            "目前無法確認本機發布狀態；請稍後重新檢查。",
            "The local publication status is unknown right now; check again shortly.",
          )
      : preparing
        ? zh
          ? status.index_ready
            ? chromeText(
                locale,
                "正在本機準備，可離開此頁再回來。舊版本仍可使用。",
              )
            : chromeText(
                locale,
                "正在本機準備，可離開此頁再回來。完成後就能試聊。",
              )
          : status.index_ready
            ? "Preparing locally. You can return later; the previous version remains available."
            : "Preparing locally. You can return later and try chatting once it is ready."
        : status.state === "failed"
          ? copyFor(
              locale,
              "本次準備未完成；目前訪客版本仍維持不變。",
              "This preparation did not complete; the current visitor version is unchanged.",
            )
          : status.draft_changed
            ? copyFor(
                locale,
                "本機草稿已變更，但尚未套用到目前訪客版本。",
                "The local draft changed, but it has not been applied to the current visitor version.",
              )
            : status.index_ready
              ? copyFor(
                  locale,
                  "已有可試聊的本機版本。",
                  "A local version is available to try.",
                )
              : copyFor(
                  locale,
                  "尚未準備本機 NPC。",
                  "Local NPC has not been prepared.",
                );
  const prepareNotice =
    !pending && !preparing && content && !selection?.eligible
      ? (prepareReason ?? "") +
        copyFor(locale, "", " ") +
        copyFor(
          locale,
          "內容草稿會保留，完成後可返回準備 NPC。",
          "RepoNPC keeps your content draft. Return here after setup to prepare the NPC.",
        )
      : prepareReason;
  return (
    <div className="local-publication" lang={locale}>
      <header className="local-publication__heading">
        <p className="px-display">
          {copyFor(locale, "工作區／分享", "WORKSHOP / SHARE")}
        </p>
        <h1>{copyFor(locale, "預覽與分享", "Preview & share")}</h1>
        <nav
          aria-label={copyFor(
            locale,
            "預覽與分享步驟",
            "Preview and sharing steps",
          )}
        >
          <a
            aria-current={
              activeSection === "#local-publication-heading"
                ? "step"
                : undefined
            }
            className="px-chip"
            href="#local-publication-heading"
            onClick={() => selectNavSection("#local-publication-heading")}
          >
            {`${sectionNumber("prepare")} ${copyFor(locale, "預覽與試聊", "Preview & try")}`}
          </a>
          <a
            aria-current={
              activeSection === "#publication-appearance" ? "step" : undefined
            }
            className="px-chip"
            href="#publication-appearance"
            onClick={() =>
              openOptionalSection(
                "#publication-appearance",
                "publication-appearance",
              )
            }
          >
            {copyFor(locale, "外觀（選填）", "Appearance (optional)")}
          </a>
          <a
            aria-current={
              activeSection === "#visitor-questions-heading"
                ? "step"
                : undefined
            }
            className="px-chip"
            href="#visitor-questions-heading"
            onClick={() => selectNavSection("#visitor-questions-heading")}
          >
            {copyFor(
              locale,
              "訪客問答（選填）",
              "Visitor questions (optional)",
            )}
          </a>
          <a
            aria-current={
              activeSection === "#pages-share-panel-heading"
                ? "step"
                : undefined
            }
            className="px-chip"
            href="#pages-share-panel-heading"
            onClick={() => selectNavSection("#pages-share-panel-heading")}
          >
            {`${sectionNumber("pages")} Pages`}
          </a>
          <a
            aria-current={
              activeSection === "#github-share-guide-heading"
                ? "step"
                : undefined
            }
            className="px-chip"
            href="#github-share-guide-heading"
            onClick={() => selectNavSection("#github-share-guide-heading")}
          >
            {`${sectionNumber("profile")} README`}
          </a>
          <a
            aria-current={
              activeSection === "#visitor-gateway-heading" ? "step" : undefined
            }
            className="px-chip"
            href="#visitor-gateway-heading"
            onClick={() =>
              openOptionalSection(
                "#visitor-gateway-heading",
                "publication-live-chat",
              )
            }
          >
            {`${sectionNumber("liveChat")} ${copyFor(locale, "即時聊天（選填）", "Live chat (optional)")}`}
          </a>
        </nav>
      </header>
      <label htmlFor="publication-content-language">
        {copyFor(
          locale,
          "預覽與 README 的語言",
          "Language of the preview and README",
        )}
      </label>
      <select
        id="publication-content-language"
        className="px-field"
        value={contentLocale}
        onChange={(event) =>
          setSelectedLocale(event.target.value as LanguageTag)
        }
      >
        {siteLanguages.map((tag) => (
          <option value={tag} key={tag}>
            {endonym(tag)}
          </option>
        ))}
      </select>
      <section
        className="publication-local px-panel"
        aria-labelledby="local-publication-heading"
      >
        <h2 id="local-publication-heading">
          {sectionTitle(
            "prepare",
            copyFor(locale, "本機準備與試聊", "Prepare and try locally"),
          )}
        </h2>
        <p>
          {zh
            ? adminTemplate(
                locale,
              )`下方會自動預覽名片與內容。確認後按「${prepareLabel}」。`
            : `Your card and content preview automatically below. When ready, select ${prepareLabel}.`}
        </p>
        {!content && (
          <p>
            {copyFor(
              locale,
              "尚未建立內容草稿。先確認基本資料，再開始預覽。",
              "No content draft yet. Confirm your basic profile before previewing.",
            )}
          </p>
        )}
        {!content && (
          <button
            className="px-button px-button--primary"
            type="button"
            onClick={onCreateDraft}
          >
            {copyFor(
              locale,
              "從已確認內容建立草稿",
              "Create draft from confirmed content",
            )}
          </button>
        )}
        <div className="publication-actions publication-local__actions">
          <button
            className={`px-button px-button--${content ? "primary" : "secondary"}`}
            type="button"
            aria-describedby={
              prepareReason ? "local-prepare-reason" : undefined
            }
            disabled={pending || preparing || !content || !selection?.eligible}
            onClick={() => void run("local", () => save(true))}
          >
            {prepareLabel}
          </button>
          <button
            className="px-button px-button--secondary"
            type="button"
            disabled={!content}
            aria-disabled={pending || !content}
            onClick={() => {
              if (content) void run("local", () => save(false));
            }}
          >
            {saveDraftOnlyLabel(locale)}
          </button>
          {preparing && (
            <button
              className="px-button px-button--secondary"
              type="button"
              disabled={pending}
              onClick={() =>
                void run("local", async () =>
                  setStatus(
                    await request<PublicationStatus>(
                      "/api/admin/portfolio/prepare",
                      { method: "DELETE" },
                    ),
                  ),
                )
              }
            >
              {copyFor(locale, "取消準備", "Cancel preparation")}
            </button>
          )}
        </div>
        <p className="px-meta">
          {copyFor(
            locale,
            "會把草稿存在這台電腦，再用你選的 AI 整理專案，讓 NPC 能回答問題。雲端 AI 可能收費。還不會上傳到 GitHub。",
            "Saves your draft on this computer, then uses your chosen AI to prepare the projects so the NPC can answer questions. Cloud AI providers may charge fees. Nothing is uploaded to GitHub yet.",
          )}
        </p>
        {notice?.scope === "local" && (
          <p
            className={notice.error ? "publication-notice" : undefined}
            role={notice.error ? "alert" : "status"}
          >
            {notice.message(locale)}
          </p>
        )}
        {(prepareNotice || !selection?.eligible) && (
          <div className="publication-status px-panel px-panel--inset">
            <p id="local-prepare-reason">{prepareNotice}</p>
            {!selection?.eligible && !preparing && onConfigureModels && (
              <button
                className="px-button px-button--secondary"
                type="button"
                onClick={onConfigureModels}
              >
                {copyFor(locale, "前往設定模型", "Set up models")}
              </button>
            )}
          </div>
        )}
        <p role="status">{publicationMessage}</p>
        {status?.description_progress && (
          <p role="status">
            {status.description_progress.state === "unavailable"
              ? copy.unavailable
              : status.description_progress.state === "running"
                ? copy.running(
                    status.description_progress.done_batches,
                    status.description_progress.total_batches,
                  )
                : status.description_progress.missing > 0
                  ? copy.missing(
                      status.description_progress.missing,
                      new Intl.NumberFormat(locale, {
                        style: "percent",
                        maximumFractionDigits: 1,
                      }).format(
                        status.description_progress.missing /
                          ((status.description_progress.described ?? 0) +
                            status.description_progress.missing),
                      ),
                    )
                  : null}
          </p>
        )}
        {doneWithMissing && lastDescriptionError && (
          <p>
            <PublishProviderDiagnostic
              copy={copy.live}
              entry={lastDescriptionError}
            />
          </p>
        )}
        {status?.description_progress?.state === "done" &&
          status.description_progress.missing > 0 && (
            <MissingDescriptionMessage
              locale={locale}
              minutes={remainingDescriptionMinutes(
                status.activity ?? [],
                status.description_progress.missing,
              )}
            />
          )}
        {status?.activity && status.activity.length > 0 && (
          <PublishActivityFeed
            copy={copy}
            locale={locale}
            entries={status.activity}
            running={preparing}
            elapsedSeconds={status.elapsed_seconds ?? null}
            progress={status.description_progress ?? null}
          />
        )}
        {status?.error_code && (
          <p role="alert">
            {copyFor(locale, "上次準備未完成", "Last preparation failed")}:{" "}
            {publicationErrorMessage(
              locale,
              new Error(status.error_code),
              status.retry_at,
              Boolean(status.index_ready),
            )}
          </p>
        )}
        {status?.index_ready && (
          <a
            className="px-button px-button--quiet publication-current-version"
            href="/"
            target="_blank"
            rel="noreferrer"
          >
            {copyFor(
              locale,
              "開啟目前版本並試聊",
              "Open current version and try chatting",
            )}
          </a>
        )}
        <p className="publication-impact">
          {copyFor(
            locale,
            "準備完成後，這台電腦上的訪客頁才會換成新內容。",
            "The visitor page on this computer changes only after preparation finishes.",
          )}
        </p>
        <details className="px-info publication-impact-details">
          <summary>
            ⓘ{" "}
            {copyFor(
              locale,
              "試聊與一般預覽的模型",
              "Models used by try-chat and preview",
            )}
          </summary>
          <p>
            {copyFor(
              locale,
              "試聊會使用已選模型。一般預覽不會使用模型。",
              "Chat uses your selected models. Preview does not use models.",
            )}
          </p>
        </details>
        {previewError && (
          <div className="publication-preview-error">
            <p className="publication-notice" role="alert">
              {previewError(locale)}
            </p>
            <button
              className="px-button px-button--secondary"
              type="button"
              disabled={previewPending}
              onClick={() => setPreviewAttempt((count) => count + 1)}
            >
              {copyFor(locale, "重新預覽", "Retry preview")}
            </button>
          </div>
        )}
        {selectedCard?.png_base64 && (
          <Base64PngCanvas
            width={600}
            height={180}
            pngBase64={selectedCard.png_base64}
            pngUrl={selectedCard.png_url}
            label={copyFor(
              locale,
              "GitHub 卡片靜態預覽（下載為 GIF）",
              "Static GitHub card preview (GIF download)",
            )}
            failureText={copyFor(locale, "卡片預覽失敗", "Card preview failed")}
          />
        )}
        {content && (
          <div className="publication-character">
            {preview?.character?.png_base64 && (
              <Base64PngCanvas
                width={64}
                height={64}
                state="idle"
                pngBase64={preview.character.png_base64}
                pngUrl={preview.character.png_url}
                label={copyFor(
                  locale,
                  "目前草稿角色動畫",
                  "Current draft character animation",
                )}
                failureText={copyFor(
                  locale,
                  "角色預覽失敗",
                  "Character preview failed",
                )}
              />
            )}
            <div>
              <strong>
                {preview?.character?.mode === "builtin"
                  ? copyFor(locale, "內建角色", "Built-in character")
                  : preview?.character?.mode === "custom"
                    ? copyFor(locale, "自訂角色", "Custom character")
                    : copyFor(locale, "名片角色", "Card character")}
              </strong>
              <p>
                {copyFor(
                  locale,
                  "可用範例提示詞生圖，或上傳自己的角色圖。",
                  "Try a prompt in your image generator or upload your own art.",
                )}
              </p>
            </div>
            <button
              className="px-button px-button--secondary"
              type="button"
              disabled={pending || !onOpenCharacter}
              onClick={onOpenCharacter}
            >
              {copyFor(locale, "製作或更換角色", "Create or change character")}
            </button>
          </div>
        )}
        {profile && (
          <article>
            <h3>{profile.display_name}</h3>
            <p lang={contentLocale}>{profile.headline}</p>
            <p lang={contentLocale}>{profile.bio}</p>
            <p lang={contentLocale}>{profile.greeting}</p>
          </article>
        )}
        {preview?.repositories?.map((repository) => (
          <article key={repository.slug}>
            <h3>{repository.slug}</h3>
            <p lang={contentLocale}>{repository.role[contentLocale]}</p>
            <p lang={contentLocale}>{repository.summary[contentLocale]}</p>
            {repository.claims.map((claim) => (
              <p key={claim.id} lang={contentLocale}>
                {claim.statement[contentLocale]}
              </p>
            ))}
          </article>
        ))}
      </section>
      <details
        id="publication-appearance"
        className="publication-optional px-panel"
        open={appearanceOpen}
        onToggle={(event) => setAppearanceOpen(event.currentTarget.open)}
      >
        <summary>
          {copyFor(
            locale,
            "選填：調整訪客外觀",
            "Optional: customize visitor appearance",
          )}
        </summary>
        {notice?.scope === "appearance" && (
          <p className="publication-notice" role="alert">
            {notice.message(locale)}
          </p>
        )}
        {status?.scene_state ? (
          <AppearancePanel
            contentLocale={contentLocale}
            locale={locale}
            initialState={status.scene_state}
            request={request}
            applyDisabled={
              draftUnsaved || revision !== status.scene_state.draft_revision
            }
            onStateChange={(updated) => {
              sceneGeneration.current += 1;
              pagesGeneration.current += 1;
              setPagesSharingState(null);
              setStatus((current) =>
                current ? { ...current, scene_state: updated } : current,
              );
              onActiveSceneChangeRef.current?.(updated);
              const contentAtApply = contentRef.current;
              const spriteAtApply = spriteRef.current;
              void request<LocalDraftBody>("/api/admin/portfolio")
                .then((saved) => {
                  if (!mounted.current) return;
                  if (
                    previewInputsMatch(
                      contentRef.current,
                      spriteRef.current,
                      contentAtApply,
                      spriteAtApply,
                    )
                  ) {
                    onStored(saved);
                  } else {
                    setNotice({
                      scope: "appearance",
                      message: (locale) =>
                        copyFor(
                          locale,
                          "外觀已套用；草稿在讀回期間有新編輯，請重新載入並核對草稿後再儲存。",
                          "Appearance applied. The draft changed during refresh; reload and review it before saving.",
                        ),
                    });
                  }
                })
                .catch(() => {
                  if (mounted.current)
                    setNotice({
                      scope: "appearance",
                      message: (locale) =>
                        copyFor(
                          locale,
                          "外觀已套用，但草稿版本讀回失敗；請重新載入後再儲存。",
                          "Appearance applied, but the saved draft could not be refreshed. Reload before saving.",
                        ),
                    });
                });
            }}
          />
        ) : (
          <section
            className="publication-local px-panel"
            aria-labelledby="scene-appearance-title"
          >
            <h2 id="scene-appearance-title">
              {copyFor(locale, "訪客外觀", "Visitor appearance")}
            </h2>
            <p>
              {copyFor(
                locale,
                "先準備本機 NPC，再預覽及套用外觀。",
                "Prepare the local NPC before previewing and applying appearance.",
              )}
            </p>
          </section>
        )}
      </details>
      <VisitorQuestionsStep
        siteLanguages={siteLanguages}
        locale={locale}
        request={request}
        repositories={repositories}
        bundleId={status?.active_bundle_id ?? null}
        onApprovedCountChange={setApprovedQuestionsCount}
      />
      <PagesSharePanel
        account={account}
        npcPrepared={Boolean(status?.active_bundle_id)}
        locale={locale}
        request={request}
        observedState={pagesSharingState}
        approvedQuestionsCount={approvedQuestionsCount}
        liveChatActive={Boolean(pagesSharingState?.live_chat_origin)}
        onStateChange={(updated) => {
          pagesGeneration.current += 1;
          setPagesSharingState(updated);
        }}
        onOperationPendingChange={(value) => {
          pagesOperationPendingRef.current = value;
          if (value) pagesGeneration.current += 1;
          syncNavigationLock();
        }}
        onPendingUrlChange={setPendingPagesUrl}
      />
      <GitHubShareGuide
        locale={locale}
        contentLocale={contentLocale}
        account={account}
        verifiedPagesUrl={verifiedPagesUrl}
        pendingPagesUrl={pendingPagesUrl}
        profileStatus={metadata?.profile_status ?? "unchecked"}
        imageStatus={metadata?.image_status ?? "unchecked"}
        repositoryUrl={metadata?.repository_url ?? links?.repository ?? null}
        profileUrl={metadata?.profile_url ?? links?.profile ?? null}
        readmeUrl={metadata?.readme_url ?? links?.repository ?? null}
        createUrl={metadata?.create_url ?? links?.create ?? null}
        filename={CARD_FILENAME}
        cardReady={!!selectedCard?.gif_base64}
        busy={pending}
        pagesConfigured={!!pagesSharingState?.configured}
        liveChatOrigin={
          pagesSharingState
            ? (pagesSharingState.live_chat_origin ?? null)
            : undefined
        }
        notice={notice?.scope === "share" ? notice.message(locale) : ""}
        onAccountChange={(value) => {
          setAccountOverride(value);
          setMetadata(null);
          remember(value);
        }}
        onCheckProfile={() => void run("share", checkProfile)}
        onCheckImage={() => void run("share", checkProfile)}
        onDownload={() => void run("share", download)}
        onDownloadReadme={() => void run("share", () => loadReadme(false))}
        npcPrepared={Boolean(status?.active_bundle_id)}
        onPreviewReadme={() => void run("share", () => loadReadme(true))}
        readmePreview={
          readmePreview?.key === readmeKey ? readmePreview.text : null
        }
        localPreviewCard={
          readmePreview?.key === readmeKey ? readmePreview.card : undefined
        }
        localPreviewLabel={
          readmePreview?.key === readmeKey ? readmePreview.label : undefined
        }
        onCopy={(markdown) =>
          void run("share", async () => {
            await navigator.clipboard.writeText(markdown);
            setNotice({
              scope: "share",
              message: (locale) =>
                copyFor(
                  locale,
                  "已複製。按「開啟 GitHub 個人頁專案」。打開 README.md。按鉛筆按鈕。貼上文字。預覽後儲存。再點擊個人頁上的名片，確認網站能正常開啟。",
                  "Copied. Select Open GitHub profile repository. Open README.md. Select the pencil button. Paste the text. Preview it. Save it. Select the card on your profile and check that your website opens.",
                ),
            });
          })
        }
      />
      <details className="publication-optional px-panel">
        <summary>
          {copyFor(
            locale,
            "進階：逐題管理問答",
            "Advanced: manage questions and answers one by one",
          )}
        </summary>
        <CoverageFaqPanel
          contentLocale={contentLocale}
          locale={locale}
          request={request}
          repositories={repositories}
          bundleId={status?.active_bundle_id ?? null}
          draftChanged={status?.draft_changed ?? false}
          onAddClaim={onAddClaim}
        />
      </details>
      <details
        className="publication-optional px-panel"
        id="publication-live-chat"
        open={liveChatOpen}
        onToggle={(event) => setLiveChatToggled(event.currentTarget.open)}
      >
        <summary>
          {copyFor(locale, "即時聊天（選填）", "Live chat (optional)")}
        </summary>
        <VisitorGatewayPanel
          locale={locale}
          request={request}
          onSharingChanged={() => void refreshSharingState()}
          pagesOrigin={
            pagesSharingState?.pages_origin ??
            pagesUrlOrigin(pagesSharingState?.pages_url)
          }
        />
      </details>
      <details
        className="publication-optional px-panel"
        id="publication-chat-usage"
      >
        <summary>
          {copyFor(
            locale,
            "訪客提問上限與用量（選填）",
            "Visitor question limit and usage (optional)",
          )}
        </summary>
        <ChatUsagePanel locale={locale} request={request} />
      </details>
      <details
        className="publication-optional px-panel"
        id="publication-chat-answer"
      >
        <summary>
          {copyFor(
            locale,
            "進階：調整回答的詳細程度與速度",
            "Advanced: adjust answer detail and speed",
          )}
        </summary>
        <ChatAnswerPanel locale={locale} request={request} />
      </details>
    </div>
  );
}
