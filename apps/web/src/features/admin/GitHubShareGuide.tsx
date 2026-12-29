import { adminCopy, adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale, type LanguageTag } from "../../i18n/languages";
import { InfoParagraphs } from "./InfoParagraphs";
import "../../p4-w3.css";
import "./realUseFlow.css";
import type { ChangeEvent } from "react";

import {
  githubAccount,
  pagesSite,
  prepareNpcLabel,
  verifiedPagesMarkdown,
} from "./sharing";
import { sectionRef, sectionTitle } from "./sharingSections";
import { Base64PngCanvas } from "./Base64PngCanvas";
import { localPreviewLabel as previewLabel } from "./localPreview";

export type GitHubShareGuideProps = {
  locale: LanguageTag;
  contentLocale?: LanguageTag;
  account: string;
  verifiedPagesUrl: string | null;
  /**
   * Non-null when the Pages URL field in section 2 has unsaved edits.
   * Empty string means the field was cleared without saving.
   */
  pendingPagesUrl?: string | null;
  profileStatus:
    | "unchecked"
    | "ready"
    | "missing"
    | "missing_readme"
    | "unavailable";
  imageStatus: "unchecked" | "ready" | "missing" | "unavailable";
  repositoryUrl: string | null;
  profileUrl: string | null;
  readmeUrl: string | null;
  createUrl: string | null;
  filename: string;
  cardReady: boolean;
  busy: boolean;
  notice: string;
  /** True once a Pages URL has been saved (verified or not). */
  pagesConfigured?: boolean;
  /**
   * Where the next export sends live chat: a string when live chat is set up,
   * null when it is off. Undefined (an older server) shows no status line.
   */
  liveChatOrigin?: string | null;
  onAccountChange: (value: string) => void;
  onCheckProfile: () => void;
  onCheckImage: () => void;
  onDownload: () => void;
  onDownloadReadme: () => void;
  npcPrepared?: boolean;
  onPreviewReadme: () => void;
  readmePreview: string | null;
  localPreviewCard?: string;
  localPreviewLabel?: string;
  onCopy: (markdown: string) => void;
};

type ProfileStatus = GitHubShareGuideProps["profileStatus"];
type ImageStatus = GitHubShareGuideProps["imageStatus"];

type GuideCopy = {
  title: string;
  subtitle: string;
  downloadReadme: string;
  previewReadme: string;
  readmePreviewHelp: string;
  readmeContents: string;
  readmePlacement: string;
  readmeReady: string;
  readmeUnavailable: string;
  readmeStatus: {
    verified: string;
    notSaved: string;
    unverified: string;
  };
  liveChatStatus: { on: string; off: string };
  existingReadme: string;
  stageProfile: string;
  stageCard: string;
  stageReadme: string;
  accountLabel: string;
  accountHelp: string;
  accountPlaceholder: string;
  accountNotEntered: string;
  checkProfile: string;
  profileStatus: Record<ProfileStatus, string>;
  repositoryDetails: string;
  publicRepository: string;
  rootReadme: string;
  createProfileHeading: string;
  createProfileIntro: string;
  repositoryName: string;
  choosePublic: string;
  addReadme: string;
  createRepository: string;
  existingRepositoryReadme: string;
  openRepository: string;
  openCreatePage: string;
  openReadme: string;
  openProfile: string;
  verifyPages: string;
  cardIntro: string;
  filenameLabel: string;
  filenameMissing: string;
  cardReady: string;
  cardNotReady: string;
  downloadCard: string;
  downloadDisabled: string;
  checkImage: string;
  imageStatus: Record<ImageStatus, string>;
  imageReadyNote: string;
  uploadStepsHeading: string;
  uploadSteps: string[];
  protectedBranch: string;
  readmeIntro: string;
  existingChoiceHeading: string;
  existingChoiceBody: string;
  newChoiceHeading: string;
  newChoiceBody: string;
  markdownLabel: string;
  copyCard: string;
  preserveReadmeHeading: string;
  preserveReadmeSteps: string[];
  profileLinkPending: string;
  testHeading: string;
  testInstruction: string;
  testChecks: string[];
  busy: string;
  linkUnavailable: string;
  notCheckedAction: string;
};

const COPY: Record<ReturnType<typeof chromeLocale>, GuideCopy> = {
  "zh-TW": {
    title: sectionTitle("profile", "GitHub 個人頁"),
    subtitle:
      "核對 Pages 網站後，可複製名片貼進既有 README，或下載只顯示名片的 README.md。點擊名片即可開啟作品集網站。",
    downloadReadme: "下載 README.md",
    previewReadme: "預覽 README 內容",
    readmePreviewHelp:
      "這裡顯示名片的 Markdown 原始碼。下載時會再次核對名片和連結。",
    readmeContents:
      "下載的 README.md 只顯示一張可點擊的 NPC 名片。訪客點擊後，可到 Pages 網站查看介紹和專案。",
    readmePlacement:
      "在 GitHub 建立與帳號同名的公開專案。將 README.md 上傳到該專案的最外層，即可在個人頁顯示。",
    readmeReady:
      "下載時會再次核對內容和卡片。等候下載完成。再到 GitHub 上傳 README.md。",
    readmeUnavailable:
      "先上傳 Pages 網站。再按「核對 Pages 網站」。核對成功後，即可複製名片或下載 README.md。",
    readmeStatus: {
      verified: "已核對",
      notSaved: `請先完成${sectionRef("zh-TW", "pages")}。儲存 Pages 網址。下載網站。將網站上傳到 GitHub。按「核對 Pages 網站」。`,
      unverified: `Pages 網址已儲存，但還沒核對。上傳最新網站。等候 Pages 更新。到${sectionRef("zh-TW", "pages")}按「核對 Pages 網站」。`,
    },
    liveChatStatus: {
      on: "即時聊天：已開啟。",
      off: "即時聊天未開啟。訪客可瀏覽專案，也可點選已核准的常見問題。",
    },
    existingReadme:
      "已有 README？先保留原文，直接複製上方名片貼入即可。上傳完整檔案前，先比較內容。RepoNPC 不會自動覆寫 GitHub README。",
    stageProfile: "同名 GitHub 專案",
    stageCard: "上傳卡片（選填）",
    stageReadme: "README 說明",
    accountLabel: "GitHub 帳號",
    accountHelp:
      "輸入 GitHub 帳號或個人頁網址。GitHub 專案用來存放檔案。這裡只查公開資料。不會登入帳號或建立專案。",
    accountPlaceholder: "輸入 GitHub 帳號",
    accountNotEntered: "尚未輸入帳號",
    checkProfile: "檢查同名 GitHub 專案",
    profileStatus: {
      unchecked:
        "尚未檢查同名 GitHub 專案。有 GitHub 帳號後，仍需準備個人頁的 README。",
      ready:
        "已找到同名公開專案和最外層的 README.md。可直接用上方的「複製名片」或「下載 README.md」；若想自行保留圖檔，下方也提供選填的上傳卡片步驟。",
      missing:
        "找不到同名公開專案。帳號可能仍存在，也可能有私人專案。已建立專案時，請確認名稱。再確認 Public（公開）設定。尚未建立時，請依下方步驟操作。",
      missing_readme:
        "已找到同名公開專案，但最外層沒有 README.md。開啟下方的 GitHub 專案連結。上傳下載的 README.md。",
      unavailable:
        "目前無法檢查同名專案。GitHub 可能限制存取，或暫時無法使用。請稍後重試。帳號和專案可能仍存在。",
    },
    repositoryDetails: "這一步檢查的目標",
    publicRepository: "個人頁使用的 GitHub 專案",
    rootReadme: "個人頁說明檔",
    createProfileHeading: "尚未建立同名 GitHub 專案？",
    createProfileIntro:
      "建立與帳號同名的公開 GitHub 專案。這裡用來存放 README 和卡片。",
    repositoryName: "在 Repository name（專案名稱）填入",
    choosePublic: "確認 Owner（擁有者）是你的帳號。選擇 Public（公開）。",
    addReadme: "勾選 Add a README file（新增說明檔）。",
    createRepository: "按 Create repository（建立專案）。回到這裡重新檢查。",
    existingRepositoryReadme:
      "專案已存在。開啟下方的 GitHub 專案連結。上傳下載的 README.md。",
    openRepository: "開啟 GitHub 個人頁專案",
    openCreatePage: "在 GitHub 建立個人頁專案",
    openReadme: "開啟 GitHub 個人頁 README",
    openProfile: "查看 GitHub 帳號頁",
    verifyPages: `前往${sectionRef("zh-TW", "pages")}上傳並核對 Pages 網站`,
    cardIntro:
      "這一步為選填。上方複製的名片已直接使用 Pages 網站上的圖片；只有想自行保留一份圖檔在個人頁專案最外層時，才需要下載並上傳。",
    filenameLabel: "建議上傳檔名（專案最外層）",
    filenameMissing: "尚未提供檔名",
    cardReady: "卡片已準備好，可以下載。",
    cardNotReady:
      "頁面上方的卡片預覽產生後即可下載。若預覽失敗，請按「重新預覽」。",
    downloadCard: "下載卡片",
    downloadDisabled:
      "頁面上方的卡片預覽產生後即可下載。若預覽失敗，請按「重新預覽」。",
    checkImage: "檢查圖片是否已上傳",
    imageStatus: {
      unchecked: "尚未檢查圖片。上傳到 GitHub 後，按「檢查圖片是否已上傳」。",
      ready: "已找到同名專案中的卡片圖片。最後請到個人頁確認新卡片是否出現。",
      missing:
        "尚未找到卡片圖片。確認檔名與上方相同。將圖片上傳到專案最外層。完成 GitHub 要求的審核後，再回來檢查。",
      unavailable:
        "目前無法檢查圖片。GitHub 可能限制存取，或暫時無法使用。請稍後重試。也可開啟下方的 GitHub 專案連結查看圖片。",
    },
    imageReadyNote:
      "圖片已找到。你可以直接使用上方的「複製名片」將名片加入 GitHub 個人頁介紹。",
    uploadStepsHeading: "在 GitHub 依序操作",
    uploadSteps: [
      "開啟下方的 GitHub 卡片上傳頁。",
      "選擇剛下載的圖片。保留上方顯示的檔名。",
      "按 GitHub 的 Commit changes（儲存變更）。完成 GitHub 要求的審核後，再回來檢查圖片。",
    ],
    protectedBranch:
      "GitHub 可能要求審核變更。等候變更加入主要版本後，才算完成上傳。",
    readmeIntro:
      "核對 Pages 後，請直接使用上方的「複製名片」或「下載 README.md」。以下保留既有 README 的編輯與檢查提醒。",
    existingChoiceHeading: "已經有個人頁 README",
    existingChoiceBody: "複製下方名片貼進既有 README，保留你原本的介紹。",
    newChoiceHeading: "還沒有個人頁 README",
    newChoiceBody:
      "下載只顯示名片的 README.md，上傳到與帳號同名的公開專案最外層。",
    markdownLabel: "要貼進 README 的名片文字",
    copyCard: "複製名片",
    preserveReadmeHeading: "在 README 保留原文",
    preserveReadmeSteps: [
      "按「開啟 GitHub 個人頁專案」。打開 README.md。按鉛筆按鈕。",
      "貼入上方複製的名片文字。保留原有介紹。",
      "按 Preview（預覽）。確認圖片和連結。按 Commit changes（儲存變更）。",
    ],
    profileLinkPending: "請先完成第一步。確認同名公開專案和 README.md。",
    testHeading: "從 GitHub 實際查看",
    testInstruction:
      "儲存後，開啟 GitHub 帳號頁連結。確認名片出現在個人介紹。點擊名片，確認你的作品集網站能正常開啟。",
    testChecks: [
      "圖片可見是第一個檢查。",
      "README 引用正確是第二個檢查。",
      "點擊名片後，確認作品集網站能正常開啟。只有在你另外開啟即時聊天且電腦保持運作時，訪客才能打字聊天。",
    ],
    busy: "正在處理中…",
    linkUnavailable: "填入有效 GitHub 帳號後才會顯示連結。",
    notCheckedAction: "在 GitHub 完成後，回來按「檢查同名 GitHub 專案」。",
  },
  en: {
    title: sectionTitle("profile", "GitHub profile"),
    subtitle:
      "After checking your Pages site, copy the card into an existing README or download a README.md that shows just the card. Select the card to open your portfolio.",
    downloadReadme: "Download README.md",
    previewReadme: "Preview README content",
    readmePreviewHelp:
      "This is the Markdown for your card. Downloading checks the card and link again.",
    readmeContents:
      "The downloaded README.md shows only a clickable NPC card. Visitors can select it to see your introduction and projects on Pages.",
    readmePlacement:
      "Create a public repository with the same name as your GitHub account. Upload README.md outside all folders to show it on your profile.",
    readmeReady:
      "Download checks the content and card again. Wait for the download to finish. Then upload README.md on GitHub.",
    readmeUnavailable:
      "Upload your Pages site first. Select Check Pages site. After the check succeeds, copy the card or download README.md.",
    readmeStatus: {
      verified: "Verified",
      notSaved: `Finish ${sectionRef("en", "pages")} first. Save your Pages URL. Download the site. Upload the site to GitHub. Select Check Pages site.`,
      unverified: `Your Pages URL is saved but not checked yet. Upload the latest site. Wait for Pages to update. Select Check Pages site in ${sectionRef("en", "pages")}.`,
    },
    liveChatStatus: {
      on: "Live chat: on.",
      off: "Live chat is off. Visitors can browse projects and select any approved questions.",
    },
    existingReadme:
      "Already have a README? Keep its text and paste the copied card above. Compare content before uploading a complete file. RepoNPC never overwrites your GitHub README automatically.",
    stageProfile: "Matching repository",
    stageCard: "Upload card (optional)",
    stageReadme: "README notes",
    accountLabel: "GitHub account",
    accountHelp:
      "Enter your GitHub username or profile URL. A repository is a GitHub project that stores files. This step only checks public information. It does not sign in or create a repository.",
    accountPlaceholder: "Enter a GitHub account",
    accountNotEntered: "No account entered",
    checkProfile: "Check matching repository",
    profileStatus: {
      unchecked:
        "RepoNPC has not checked the matching repository. Having a GitHub account does not mean its profile README is ready.",
      ready:
        "Found your matching public repository and README.md outside all folders. Use Copy card or Download README.md above; the manual card image upload below is optional.",
      missing:
        "No matching public repository was found. Your account or a private repository may still exist. If you created it, check its name. Then check its Public setting. Otherwise, follow the steps below.",
      missing_readme:
        "Found your matching public repository, but README.md is missing outside its folders. Open the GitHub repository link below. Upload your downloaded README.md.",
      unavailable:
        "Cannot check your matching repository now. GitHub may limit access or be temporarily unavailable. Try again later. Your account and repository may still exist.",
    },
    repositoryDetails: "What this step checks",
    publicRepository: "Repository used for your profile",
    rootReadme: "Profile README",
    createProfileHeading: "No matching repository yet?",
    createProfileIntro:
      "Create a public GitHub repository with the same name as your account. It stores your README and card.",
    repositoryName: "Enter this Repository name:",
    choosePublic: "Check that Owner shows your account. Select Public.",
    addReadme: "Select Add a README file.",
    createRepository: "Select Create repository. Return here to check again.",
    existingRepositoryReadme:
      "The repository exists. Open the GitHub repository link below. Upload your downloaded README.md.",
    openRepository: "Open GitHub profile repository",
    openCreatePage: "Create the repository on GitHub",
    openReadme: "Open GitHub profile README",
    openProfile: "View GitHub account page",
    verifyPages: `Go to ${sectionRef("en", "pages")} to upload and check your Pages site`,
    cardIntro:
      "This step is optional. Copy card above already uses the image hosted on your Pages site. Download and upload the card image outside all folders only if you want your own file copy there.",
    filenameLabel: "Suggested filename (outside all folders)",
    filenameMissing: "No filename supplied",
    cardReady: "The card is ready to download.",
    cardNotReady:
      "Download the image after the card preview appears above. If preview failed, select Retry preview.",
    downloadCard: "Download card",
    downloadDisabled:
      "Download the image after the card preview appears above. If preview failed, select Retry preview.",
    checkImage: "Check the uploaded image",
    imageStatus: {
      unchecked:
        "RepoNPC has not checked the image. After uploading it to GitHub, select Check the uploaded image.",
      ready:
        "Found the card image in your matching repository. Finally, check your profile for the updated card.",
      missing:
        "The card image was not found. Check that its filename matches the name above. Upload it outside all folders. Complete any GitHub review before checking again.",
      unavailable:
        "Cannot check the image now. GitHub may limit access or be temporarily unavailable. Try again later. You can also open the GitHub repository link below to view the image.",
    },
    imageReadyNote:
      "The image was found. You can use Copy card above to add the card to your GitHub profile introduction.",
    uploadStepsHeading: "Use these GitHub controls",
    uploadSteps: [
      "Open the GitHub card upload page below.",
      "Choose the downloaded image. Keep the filename shown above.",
      "Select Commit changes on GitHub. Complete any GitHub review before returning to check the image.",
    ],
    protectedBranch:
      "GitHub may require a review. Wait until your change joins the main version before treating the upload as complete.",
    readmeIntro:
      "After checking Pages, use Copy card or Download README.md above. The reminders below cover keeping an existing README and checking the result.",
    existingChoiceHeading: "Already have a profile README",
    existingChoiceBody:
      "Copy the card below into your existing README to keep your current introduction.",
    newChoiceHeading: "No profile README yet",
    newChoiceBody:
      "Download the card-only README.md and upload it outside all folders in the public repository matching your account.",
    markdownLabel: "Card text to paste into README",
    copyCard: "Copy card",
    preserveReadmeHeading: "Keep existing README text",
    preserveReadmeSteps: [
      "Select Open GitHub profile repository. Open README.md. Select the pencil button.",
      "Paste the copied card text from above. Keep your existing introduction.",
      "Select Preview. Check the image and link. Select Commit changes.",
    ],
    profileLinkPending:
      "Complete step one first to confirm the matching public repository and README.md.",
    testHeading: "View the result on GitHub",
    testInstruction:
      "After saving, open the GitHub account page link. Check that your card appears in your introduction. Select the card and check that your website opens.",
    testChecks: [
      "A visible image is the first check.",
      "A correct README reference is the second check.",
      "Check that your website opens after selecting the card. Visitors can type live questions only if you turn on live chat separately and keep your computer running.",
    ],
    busy: "Working…",
    linkUnavailable: "Enter a valid GitHub account to show the link.",
    notCheckedAction:
      "After finishing on GitHub, return here. Select Check matching repository.",
  },
};

export function GitHubShareGuide({
  locale,
  contentLocale,
  account,
  verifiedPagesUrl,
  pendingPagesUrl = null,
  profileStatus,
  imageStatus,
  repositoryUrl,
  profileUrl,
  readmeUrl,
  createUrl,
  filename,
  cardReady,
  busy,
  notice,
  pagesConfigured = false,
  liveChatOrigin,
  onAccountChange,
  onCheckProfile,
  onCheckImage,
  onDownload,
  onDownloadReadme,
  npcPrepared = true,
  onPreviewReadme,
  readmePreview,
  localPreviewCard,
  localPreviewLabel,
  onCopy,
}: GitHubShareGuideProps) {
  const copy = adminCopy(locale, COPY);
  const cardLocale = contentLocale ?? locale;
  const accountIsEmpty = account.trim().length === 0;
  const normalizedAccount =
    githubAccount(account) ??
    (verifiedPagesUrl ? (pagesSite(verifiedPagesUrl)?.login ?? null) : null);
  const profileRepositoryUrl = normalizedAccount
    ? `https://github.com/${normalizedAccount}/${normalizedAccount}`
    : "https://github.com/new";
  const uploadUrl = normalizedAccount
    ? `https://github.com/${normalizedAccount}/${normalizedAccount}/upload`
    : "https://github.com/new";
  const profileOpen = profileStatus !== "ready";
  const cardMarkdown = verifiedPagesUrl
    ? verifiedPagesMarkdown(verifiedPagesUrl, cardLocale)
    : "";
  const pagesReady = Boolean(cardMarkdown);
  const hasUnsavedPagesUrl = pagesReady && pendingPagesUrl !== null;
  const cardOpen =
    !pagesReady && profileStatus === "ready" && imageStatus !== "ready";
  const readmeOpen =
    !pagesReady && profileStatus === "ready" && imageStatus === "ready";

  function focusPagesHeading() {
    const heading = document.getElementById("pages-share-panel-heading");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
    }
  }

  return (
    <section
      aria-busy={busy}
      aria-labelledby="github-share-guide-heading"
      className="github-share px-panel"
      data-testid="github-share-guide"
      lang={locale}
    >
      <p className="publication-kicker px-meta">GitHub</p>
      <h2 id="github-share-guide-heading">{copy.title}</h2>
      <details className="publication-info px-info">
        <summary>ⓘ {copyFor(locale, "分享方式", "How sharing works")}</summary>
        <InfoParagraphs locale={locale} text={copy.subtitle} />
        <InfoParagraphs
          locale={locale}
          id="github-share-readme-placement"
          text={copy.readmePlacement}
        />
        <InfoParagraphs locale={locale} text={copy.existingReadme} />
      </details>

      {notice.trim().length > 0 && (
        <p className="publication-notice" role="alert">
          {notice}
        </p>
      )}

      <div className="github-share__stage">
        <details className="publication-info px-info">
          <summary>ⓘ {copyFor(locale, "檔案內容", "File contents")}</summary>
          <InfoParagraphs locale={locale} text={copy.readmeContents} />
          <InfoParagraphs
            locale={locale}
            text={pagesReady ? copy.readmeReady : copy.readmeUnavailable}
          />
        </details>
        {pagesReady ? (
          <>
            <p
              id="github-share-verified-destination"
              data-testid="github-share-verified-destination"
            >
              {copyFor(
                locale,
                "名片與 README 實際連結的已核對網址：",
                "Verified destination used by the card and README: ",
              )}
              <code>{verifiedPagesUrl}</code>
            </p>
            {hasUnsavedPagesUrl && (
              <div
                className="publication-notice"
                id="github-share-unsaved-pages-warning"
                role="alert"
              >
                <p>
                  {chromeLocale(locale) === "zh-TW"
                    ? adminTemplate(
                        locale,
                      )`${sectionRef("zh-TW", "pages")}的 Pages 網址已修改但尚未儲存。下方名片與 README.md 仍指向先前的已核對網址（${verifiedPagesUrl}），尚未換成新輸入的網址。為避免誤用舊連結，已暫停複製與下載；請先到${sectionRef("zh-TW", "pages")}儲存、上傳並重新核對，或還原已儲存網址。`
                    : `The Pages URL in ${sectionRef("en", "pages")} has unsaved edits. The card and README.md below still point to the previously verified URL (${verifiedPagesUrl}), not the new input. Copying and downloading are paused so you do not use the old link by mistake; save, upload, and check the new URL in ${sectionRef("en", "pages")}, or restore the saved URL.`}
                </p>
                <p>
                  <a
                    className="px-button px-button--secondary"
                    href="#pages-share-panel-heading"
                    onClick={focusPagesHeading}
                  >
                    {chromeLocale(locale) === "zh-TW"
                      ? adminTemplate(
                          locale,
                        )`前往${sectionRef("zh-TW", "pages")}確認 Pages 網址`
                      : `Go to ${sectionRef("en", "pages")} to check the Pages URL`}
                  </a>
                </p>
              </div>
            )}
            <section
              aria-labelledby="github-share-existing-readme-heading"
              className="publication-message"
              data-readme-choice="existing"
            >
              <h3 id="github-share-existing-readme-heading">
                {copy.existingChoiceHeading}
              </h3>
              <p>{copy.existingChoiceBody}</p>
              <label htmlFor="github-share-pages-markdown">
                {copy.markdownLabel}
              </label>
              <textarea
                className="px-field"
                id="github-share-pages-markdown"
                readOnly
                rows={3}
                value={cardMarkdown}
              />
              <div className="publication-actions">
                <button
                  aria-describedby={
                    hasUnsavedPagesUrl
                      ? "github-share-unsaved-pages-warning"
                      : "github-share-verified-destination"
                  }
                  className="px-button px-button--primary"
                  disabled={busy || !cardMarkdown || hasUnsavedPagesUrl}
                  onClick={() => {
                    if (!busy && cardMarkdown && !hasUnsavedPagesUrl)
                      onCopy(cardMarkdown);
                  }}
                  type="button"
                >
                  {copy.copyCard}
                </button>
                <ExternalLink
                  href={profileRepositoryUrl}
                  label={copy.openRepository}
                />
              </div>
            </section>
            <section
              aria-labelledby="github-share-new-readme-heading"
              className="publication-message"
              data-readme-choice="new"
            >
              <h3 id="github-share-new-readme-heading">
                {copy.newChoiceHeading}
              </h3>
              <p>{copy.newChoiceBody}</p>
              <div className="publication-actions">
                <button
                  type="button"
                  className="px-button px-button--secondary px-button--body"
                  disabled={!pagesReady || hasUnsavedPagesUrl}
                  aria-disabled={busy || !pagesReady || hasUnsavedPagesUrl}
                  aria-describedby={
                    hasUnsavedPagesUrl
                      ? "github-share-unsaved-pages-warning github-share-readme-placement github-share-readme-download-status"
                      : "github-share-readme-placement github-share-readme-download-status"
                  }
                  onClick={() => {
                    if (!busy && pagesReady && !hasUnsavedPagesUrl)
                      onDownloadReadme();
                  }}
                >
                  {copy.downloadReadme}
                </button>
                <ExternalLink
                  href={createUrl ?? "https://github.com/new"}
                  label={copyFor(
                    locale,
                    "還沒有同名專案：先建立",
                    "No matching repository: create it first",
                  )}
                />
                <ExternalLink
                  href={uploadUrl}
                  label={copyFor(
                    locale,
                    "開啟 GitHub README 上傳頁",
                    "Open the GitHub README upload page",
                  )}
                />
                <button
                  className="px-button px-button--secondary px-button--body"
                  type="button"
                  aria-disabled={busy}
                  disabled={!npcPrepared}
                  aria-describedby={
                    !npcPrepared
                      ? "github-share-readme-preview-needs-npc"
                      : hasUnsavedPagesUrl
                        ? "github-share-unsaved-pages-warning github-share-readme-download-status"
                        : "github-share-readme-download-status"
                  }
                  onClick={() => {
                    if (!busy) onPreviewReadme();
                  }}
                >
                  {copy.previewReadme}
                </button>
              </div>
            </section>
          </>
        ) : (
          <>
            <div className="publication-actions">
              <button
                type="button"
                className="px-button px-button--secondary px-button--body"
                disabled
                aria-disabled="true"
                aria-describedby="github-share-readme-placement github-share-readme-download-status"
              >
                {copy.downloadReadme}
              </button>
              <button
                className="px-button px-button--secondary px-button--body"
                type="button"
                aria-disabled={busy}
                disabled={!npcPrepared}
                aria-describedby={
                  npcPrepared
                    ? "github-share-readme-download-status"
                    : "github-share-readme-preview-needs-npc"
                }
                onClick={() => {
                  if (!busy) onPreviewReadme();
                }}
              >
                {copy.previewReadme}
              </button>
            </div>
            <div className="publication-link">
              <a
                className="px-button px-button--secondary"
                href="#pages-share-panel-heading"
                onClick={focusPagesHeading}
              >
                {copy.verifyPages}
              </a>
            </div>
          </>
        )}
        {!npcPrepared && (
          <p id="github-share-readme-preview-needs-npc" role="status">
            {chromeLocale(locale) === "zh-TW"
              ? adminTemplate(
                  locale,
                )`先按「${prepareNpcLabel(locale)}」，才能預覽 README。`
              : `Select ${prepareNpcLabel(locale)} first to preview the README.`}
          </p>
        )}
        {!pagesReady && (
          <p className="publication-preview-label" role="status">
            {localPreviewLabel ?? previewLabel(locale)}
            {copyFor(locale, "。", ". ")}
            {copyFor(
              locale,
              "先看內容。核對 Pages 後才能下載與分享。",
              "Review the content here. Verify Pages before downloading or sharing.",
            )}
          </p>
        )}
        <p id="github-share-readme-download-status" role="status">
          {hasUnsavedPagesUrl
            ? chromeLocale(locale) === "zh-TW"
              ? adminTemplate(
                  locale,
                )`目前只有舊網址已核對；${sectionRef("zh-TW", "pages")}的新網址尚未儲存。`
              : `Only the previous URL is verified; the edited URL in ${sectionRef("en", "pages")} is not saved yet.`
            : pagesReady
              ? copy.readmeStatus.verified
              : pagesConfigured
                ? copy.readmeStatus.unverified
                : copy.readmeStatus.notSaved}
        </p>
        {liveChatOrigin !== undefined && (
          <p data-testid="live-chat-status" role="status">
            {liveChatOrigin ? copy.liveChatStatus.on : copy.liveChatStatus.off}
          </p>
        )}
        {readmePreview !== null && (
          <>
            {localPreviewCard && (
              <Base64PngCanvas
                width={600}
                height={180}
                pngBase64={localPreviewCard}
                label={localPreviewLabel ?? previewLabel(locale)}
                failureText={copyFor(
                  locale,
                  "名片預覽失敗",
                  "Card preview failed",
                )}
                retryLabel={copyFor(locale, "重試預覽", "Retry preview")}
              />
            )}
            {verifiedPagesUrl && (
              <p
                className={
                  hasUnsavedPagesUrl ? "publication-notice" : undefined
                }
                data-testid="github-share-readme-preview-url"
                id="github-share-readme-preview-url"
                role={hasUnsavedPagesUrl ? "alert" : "status"}
              >
                {hasUnsavedPagesUrl ? (
                  pendingPagesUrl ? (
                    <>
                      {chromeLocale(locale) === "zh-TW"
                        ? adminTemplate(locale)`此預覽仍對應先前的已核對網址（`
                        : "This preview still uses the previously verified URL ("}
                      <code>{verifiedPagesUrl}</code>
                      {chromeLocale(locale) === "zh-TW"
                        ? adminTemplate(
                            locale,
                          )`），不是${sectionRef("zh-TW", "pages")}尚未儲存的新網址（`
                        : `), not the unsaved URL in ${sectionRef("en", "pages")} (`}
                      <code>{pendingPagesUrl}</code>
                      {copyFor(locale, "）。", ").")}
                    </>
                  ) : (
                    <>
                      {chromeLocale(locale) === "zh-TW"
                        ? adminTemplate(locale)`此預覽仍對應先前的已核對網址（`
                        : "This preview still uses the previously verified URL ("}
                      <code>{verifiedPagesUrl}</code>
                      {chromeLocale(locale) === "zh-TW"
                        ? adminTemplate(
                            locale,
                          )`）；${sectionRef("zh-TW", "pages")}的網址已清空但尚未儲存。`
                        : `); the URL in ${sectionRef("en", "pages")} was cleared without saving.`}
                    </>
                  )
                ) : (
                  <>
                    {copyFor(
                      locale,
                      "此預覽對應的已核對網址：",
                      "Verified URL shown in this preview: ",
                    )}
                    <code>{verifiedPagesUrl}</code>
                  </>
                )}
              </p>
            )}
            <label htmlFor="github-share-readme-preview">
              {copy.previewReadme}
            </label>
            <textarea
              className="px-field"
              id="github-share-readme-preview"
              aria-describedby={
                verifiedPagesUrl
                  ? "github-share-readme-preview-url github-share-readme-preview-help"
                  : "github-share-readme-preview-help"
              }
              readOnly
              rows={14}
              value={readmePreview}
            />
            <p id="github-share-readme-preview-help">
              {copy.readmePreviewHelp}
            </p>
          </>
        )}
      </div>

      <details className="github-share__alternative">
        <summary>
          {copyFor(
            locale,
            "選填：手動檢查帳號或上傳卡片圖檔",
            "Optional: check account or upload card image manually",
          )}
        </summary>
        <section
          aria-labelledby="github-share-profile-heading"
          className="github-share__stage"
          data-stage="profile"
        >
          <details open={profileOpen}>
            <summary id="github-share-profile-heading">
              <span aria-hidden="true" className="publication-kicker px-meta">
                1
              </span>{" "}
              {copy.stageProfile}
            </summary>
            <label htmlFor="github-share-account">
              {copy.accountLabel}
              <input
                className="px-field"
                aria-describedby="github-share-account-help"
                disabled={busy}
                id="github-share-account"
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  onAccountChange(event.target.value)
                }
                placeholder={copy.accountPlaceholder}
                value={account}
              />
            </label>
            <details className="publication-info px-info">
              <summary>ⓘ {copy.accountLabel}</summary>
              <InfoParagraphs
                locale={locale}
                id="github-share-account-help"
                text={copy.accountHelp}
              />
            </details>

            <div className="publication-actions" aria-label={copy.stageProfile}>
              <button
                aria-describedby={
                  accountIsEmpty ? "github-share-account-help" : undefined
                }
                className="px-button px-button--secondary"
                disabled={busy || accountIsEmpty}
                onClick={onCheckProfile}
                type="button"
              >
                {copy.checkProfile}
              </button>
            </div>

            <div
              className="publication-message"
              data-status={profileStatus}
              id="github-share-profile-status"
              role={profileStatus === "unavailable" ? "alert" : "status"}
            >
              <InfoParagraphs
                locale={locale}
                text={copy.profileStatus[profileStatus]}
              />
            </div>

            <section aria-labelledby="github-share-repository-details-heading">
              <h3 id="github-share-repository-details-heading">
                {copy.repositoryDetails}
              </h3>
              <dl>
                <div>
                  <dt>{copy.accountLabel}</dt>
                  <dd>
                    <code>{account || copy.accountNotEntered}</code>
                  </dd>
                </div>
                <div>
                  <dt>{copy.publicRepository}</dt>
                  <dd>
                    <code>
                      {normalizedAccount
                        ? `${normalizedAccount}/${normalizedAccount}`
                        : "—"}
                    </code>
                  </dd>
                </div>
                <div>
                  <dt>{copy.rootReadme}</dt>
                  <dd>
                    <code>README.md</code>
                  </dd>
                </div>
              </dl>
            </section>

            {profileStatus === "missing" && (
              <div className="publication-message">
                <h3>{copy.createProfileHeading}</h3>
                <InfoParagraphs
                  locale={locale}
                  text={copy.createProfileIntro}
                />
                <ol>
                  <li>
                    {copy.repositoryName}{" "}
                    <code>{account || copy.accountNotEntered}</code>.
                  </li>
                  <li>{copy.choosePublic}</li>
                  <li>{copy.addReadme}</li>
                  <li>{copy.createRepository}</li>
                </ol>
                <ExternalLink
                  href={createUrl ?? "https://github.com/new"}
                  label={copy.openCreatePage}
                />
              </div>
            )}

            {profileStatus === "missing_readme" && (
              <p className="publication-message">
                {copy.existingRepositoryReadme}
              </p>
            )}

            <div
              className="publication-actions"
              aria-label={copy.stageProfile}
              role="group"
            >
              <ExternalLink
                href={
                  repositoryUrl ??
                  (normalizedAccount
                    ? `https://github.com/${normalizedAccount}/${normalizedAccount}`
                    : "https://github.com/new")
                }
                label={copy.openRepository}
              />
              <ExternalLink
                href={createUrl ?? "https://github.com/new"}
                label={copy.openCreatePage}
              />
              {readmeUrl && profileStatus === "ready" && (
                <ExternalLink href={readmeUrl} label={copy.openReadme} />
              )}
              {profileUrl && (
                <ExternalLink href={profileUrl} label={copy.openProfile} />
              )}
              {profileStatus === "unchecked" && (
                <p role="status">{copy.notCheckedAction}</p>
              )}
            </div>
          </details>
        </section>

        <section
          aria-labelledby="github-share-card-heading"
          className="github-share__stage"
          data-stage="card"
        >
          <details open={cardOpen}>
            <summary id="github-share-card-heading">
              <span aria-hidden="true" className="publication-kicker px-meta">
                2
              </span>{" "}
              {copy.stageCard}
            </summary>
            <InfoParagraphs locale={locale} text={copy.cardIntro} />
            <dl>
              <div>
                <dt>{copy.filenameLabel}</dt>
                <dd>
                  <code>{filename || copy.filenameMissing}</code>
                </dd>
              </div>
            </dl>
            <div
              className="publication-actions"
              aria-label={copy.stageCard}
              role="group"
            >
              <button
                aria-describedby={
                  !cardReady ? "github-share-download-reason" : undefined
                }
                className="px-button px-button--secondary"
                disabled={busy || !cardReady || !pagesReady}
                onClick={() => {
                  if (!busy && cardReady && pagesReady) onDownload();
                }}
                type="button"
              >
                {copy.downloadCard}
              </button>
              <button
                className="px-button px-button--secondary"
                disabled={busy}
                onClick={onCheckImage}
                type="button"
              >
                {copy.checkImage}
              </button>
            </div>
            <p id="github-share-download-reason" role="status">
              {!pagesReady
                ? copy.readmeUnavailable
                : cardReady
                  ? copy.cardReady
                  : copy.downloadDisabled}
            </p>
            <p
              className="publication-message"
              data-status={imageStatus}
              id="github-share-image-status"
              role={imageStatus === "unavailable" ? "alert" : "status"}
            >
              {copy.imageStatus[imageStatus]}
            </p>
            {imageStatus === "ready" && (
              <p className="publication-message">{copy.imageReadyNote}</p>
            )}
            <h3>{copy.uploadStepsHeading}</h3>
            <ol>
              {copy.uploadSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <InfoParagraphs locale={locale} text={copy.protectedBranch} />
            <ExternalLink
              href={uploadUrl}
              label={copyFor(
                locale,
                "開啟 GitHub 卡片上傳頁",
                "Open the GitHub card upload page",
              )}
            />
          </details>
        </section>

        <section
          aria-labelledby="github-share-readme-heading"
          className="github-share__stage"
          data-stage="readme"
        >
          <details open={readmeOpen}>
            <summary id="github-share-readme-heading">
              <span aria-hidden="true" className="publication-kicker px-meta">
                3
              </span>{" "}
              {copy.stageReadme}
            </summary>
            <InfoParagraphs locale={locale} text={copy.readmeIntro} />

            <div className="publication-message">
              <h3>{copy.preserveReadmeHeading}</h3>
              <ol>
                {copy.preserveReadmeSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <div className="publication-actions">
                {readmeUrl && profileStatus === "ready" && (
                  <ExternalLink href={readmeUrl} label={copy.openReadme} />
                )}
                {profileStatus === "ready" && profileUrl ? (
                  <ExternalLink href={profileUrl} label={copy.openProfile} />
                ) : (
                  <InfoParagraphs
                    locale={locale}
                    text={copy.profileLinkPending}
                  />
                )}
              </div>
            </div>

            <div className="publication-message">
              <h3>{copy.testHeading}</h3>
              <InfoParagraphs locale={locale} text={copy.testInstruction} />
              <ExternalLink
                href={
                  normalizedAccount
                    ? `https://github.com/${normalizedAccount}`
                    : "https://github.com/new"
                }
                label={copy.openProfile}
              />
              <ul>
                {copy.testChecks.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ul>
            </div>
          </details>
        </section>
      </details>
      {busy && <p role="status">{copy.busy}</p>}
    </section>
  );
}

function ExternalLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      className="px-button px-button--secondary"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {label}
    </a>
  );
}
