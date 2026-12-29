import {
  adminCopy,
  adminTemplate,
  chromeText,
  copyFor,
} from "../../i18n/adminChrome";
import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";

import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";

import "./guidedAnalysis.css";
import "../../p4-w1.css";
import "../../p4-w2.css";
import "./profileTranslation.css";
import "./realUseFlow.css";

import { messages } from "../../i18n/messages";
import {
  chromeLocale,
  deriveConverter,
  endonym,
  type LanguageTag as Locale,
} from "../../i18n/languages";
import {
  activeAnalysisHeading,
  formatRepositorySize,
  guidedErrorMessage,
  normalizeGithubAccount,
  profileIsComplete,
  localizedFor,
  contributionIsComplete,
  contributionSuggestionTargets,
  selectionAlreadyAnalyzed,
  type ContributionProposal,
  type GuidedOnboardingState,
  type GuidedProfile,
  type GuidedRepository,
  type GuidedStep,
  type LocalizedText,
  type ModelInference,
  type RepositoryFact,
} from "./guidedOnboarding";
import type { GuidedOnboardingViewProps } from "./guidedOnboarding";
import {
  contributionBatchStopMessage,
  contributionFailureMessage,
  type ContributionFailure,
} from "./contributionFailures";
import {
  AdminStatusCards,
  type AdminWorkspaceStatus,
} from "./AdminStatusCards";
import { ConfirmButton } from "./ConfirmDialog";
import { CheckboxField } from "./CheckboxField";
import type { ClaimKind } from "./ClaimEditor";
import { DraftValidation } from "./AdminWorkspace";
import { SiteLanguages } from "./SiteLanguages";
import { Base64PngCanvas } from "./Base64PngCanvas";
import { CharacterPrompt } from "./CharacterPrompt";
import { localPreviewLabel } from "./localPreview";
import { guidedFieldTarget } from "./guidedValidation";
import {
  formatAnalysisRunTime,
  type AnalysisRunTime,
} from "./analysisRunTimes";
import { ContributionTranslate } from "./ContributionTranslate";
import { withoutModelDigest } from "./EmbeddingProfilePanel";
import { ProfileTranslationFields } from "./ProfileTranslationFields";
import {
  operationErrorMessage,
  repositoryErrorMessage,
  type BatchOperationError,
} from "./BatchAnalysisPanel";
import {
  emptyProfileTranslationItems,
  profileLanguages,
  PROFILE_FIELDS,
  useProfileTranslation,
  type ContributionField,
  type TranslateProfile,
} from "./profileTranslation";

const EMPTY_WORKSPACE_STATUS: AdminWorkspaceStatus = {
  chat: {
    model: null,
    connection: null,
    provider: null,
    state: "unconfigured",
  },
  embedding: {
    model: null,
    connection: null,
    provider: null,
    state: "unconfigured",
  },
  publicBundleId: null,
};

type Copy = {
  product: string;
  title: string;
  introTitle: string;
  introBody: string;
  outcome: string;
  outcomeItems: string[];
  start: string;
  startAi: string;
  startManual: string;
  startAiHelp: string;
  startManualHelp: string;
  modelsHeading: string;
  returnWithoutSetup: string;
  modelReturnHelp: string;
  advanced: string;
  advancedDescription: string;
  progress: string;
  steps: Record<GuidedStep, string>;
  accountHeading: string;
  accountLabel: string;
  accountHelp: string;
  invalidAccount: string;
  discover: string;
  sourcesSummary: string;
  discoverAgain: string;
  searchLabel: string;
  noMatches: string;
  discoveryComplete: string;
  manualHeading: string;
  repositoryLabel: string;
  repositoryHelp: string;
  refLabel: string;
  refOptional: string;
  resolve: string;
  repositoryHeading: string;
  repositoryCount: (selected: number, total: number) => string;
  repositoryDescription: string;
  selected: string;
  archived: string;
  archivedCannotSelect: string;
  fork: string;
  languageLabel: string;
  defaultBranchLabel: string;
  sizeLabel: string;
  emptyRepositoryHint: string;
  githubLabel: string;
  optionsLegend: string;
  includeLabel: string;
  excludeLabel: string;
  noRepositories: string;
  analyzeSelected: (count: number) => string;
  analyzeSelectedNote: string;
  continueUnchanged: string;
  selectionRequired: string;
  selectionLocked: string;
  analysisHeading: string;
  analysisResultsHeading: string;
  providerHeading: string;
  chatModel: string;
  searchModel: string;
  modelTested: string;
  modelsNotSelected: string;
  modelReasons: Record<string, string>;
  providerUnknown: string;
  refreshProvider: string;
  checkingProvider: string;
  analyze: string;
  analyzing: string;
  analyzed: string;
  unavailable: string;
  analysisRequired: string;
  analysisRunning: string;
  analysisComplete: string;
  retryAnalysis: string;
  createBatch: string;
  createBatchAgain: string;
  detailsHeading: string;
  batchPreflightRequired: string;
  batchPreflightLoading: string;
  batchPreflightFailed: string;
  batchPreflightBlocked: string;
  batchPreflightExpired: string;
  batchActionPending: string;
  batchStatusUnknown: string;
  batchCreationPending: string;
  continueContributions: string;
  continueManually: string;
  back: string;
  startOver: string;
  startOverTitle: string;
  startOverDescription: string;
  navigationBlockedByBatch: string;
  factsHeading: string;
  inferenceHeading: string;
  inferenceDescription: string;
  inferencePrivacyLabel: string;
  inferencePrivacy: string;
  noInferences: string;
  p4Help: string;
  p4Required: string;
  p4Actions: string;
  contributionsHeading: string;
  contributionsDescription: string;
  ownerStatementLabel: string;
  ownerStatementHelp: string;
  statementPrompt: string;
  suggest: string;
  suggesting: string;
  manualEntry: string;
  manualEntryHelp: string;
  statementRequired: string;
  defaultStatementLabel: string;
  defaultStatementHelp: string;
  defaultStatementApply: string;
  defaultStatementNeedsText: string;
  defaultStatementNoEmpty: string;
  generateAll: string;
  generateAllHelp: string;
  generateAllProgress: (current: number, total: number) => string;
  generateAllRetry: (retry: number) => string;
  generateAllNone: string;
  sharedRoleLabel: string;
  sharedRoleHelp: string;
  proposalHeading: string;
  manualProposalHeading: string;
  manualProposalDescription: string;
  confirmManualSelection: string;
  proposalDescription: string;
  originalStatement: string;
  proposedAssertionsHeading: string;
  proposedAssertionsDescription: string;
  roleLabel: string;
  summaryLabel: string;
  tagsLabel: string;
  tagsHelp: string;
  invalidTags: string;
  claimsHeading: string;
  claimLabel: (kind: string) => string;
  accept: string;
  saveEditsAndAccept: string;
  editConfirmed: string;
  restorePrevious: string;
  reject: string;
  proposalRequired: string;
  assertionConfirmed: string;
  confirmationRequired: string;
  profileHeading: string;
  profileDescription: string;
  displayNameLabel: string;
  githubLoginLabel: string;
  githubLoginHelp: string;
  aliasesLabel: string;
  headlineLabel: string;
  bioLabel: string;
  optionalMark: string;
  greetingLabel: string;
  profileRequired: string;
  translateEmpty: string;
  translatingProfile: string;
  translatingField: string;
  translationSkipped: string;
  nothingToTranslate: string;
  translationSourceRequired: string;
  retranslateDescription: string;
  translationUnreviewed: string;
  conversionUnreviewed: string;
  markTranslationReviewed: string;
  restoreTranslation: string;
  translationReviewed: string;
  translationRestored: string;
  translationComplete: (applied: number, discarded: number) => string;
  unreviewedTranslations: (count: number) => string;
  confirmProfile: string;
  incompleteContributions: (slugs: string[]) => string;
  goBackToContributions: string;
  confirmed: string;
  notConfirmed: string;
  draftOverviewHeading: string;
  openPublication: string;
  editContent: string;
  draftHeading: string;
  draftDescription: string;
  copyDraft: string;
  downloadDraft: string;
  draftReady: string;
  advancedMode: string;
  guidedMode: string;
  rawYamlWarning: string;
  busy: string;
  errorHeading: string;
  disabledBusy: string;
  disabledNeedsAccount: string;
  disabledSelectionConfirmed: string;
  disabledNoSelection: string;
  disabledAnalysisRunning: string;
  disabledNeedsAnalysis: string;
  disabledNeedsStatement: string;
  disabledNeedsProposal: string;
  disabledNeedsBilingualContribution: string;
  disabledNeedsConfirmation: string;
};

const COPY: Record<ReturnType<typeof chromeLocale>, Copy> = {
  "zh-TW": {
    product: "RepoNPC",
    title: "引導式作品集設定",
    introTitle: "讓 RepoNPC 認識你的作品",
    introBody:
      "選幾個公開的 GitHub 專案，確認系統找到的內容，再寫下你做了什麼。完成後會得到一張名片，放在你的 GitHub 個人頁。訪客點名片，就能看你的作品和你核准的問答。想讓訪客直接打字聊天，之後可以另外開啟，你的電腦需要開著。",
    outcome: "你會得到",
    outcomeItems: [
      "一張放在 GitHub 個人頁的名片",
      "一個公開網站，有你的作品和你核准的問答",
      "你的貢獻只寫你確認過的內容",
    ],
    start: "開始引導設定",
    startAi: "製作 GitHub 名片",
    startManual: "先不用 AI，自己寫草稿",
    startAiHelp:
      "第一步是準備 AI。需要下載檔案時，會先告訴你大小，你同意才下載。內容不會自動公開。",
    startManualHelp:
      "不用 AI 也能撰寫、預覽和備份草稿。要把名片放上網站時，還是需要準備 AI。",
    modelsHeading: "準備 AI",
    returnWithoutSetup: "返回準備 NPC",
    modelReturnHelp: "內容草稿已保留。完成模型設定後可返回準備 NPC。",
    advanced: "編輯設定檔",
    advancedDescription: "熟悉設定格式時，可直接編輯 reponpc.yml。",
    progress: "引導設定進度",
    steps: {
      intro: "歡迎",
      models: "準備 AI",
      repositories: "探索與選擇",
      analysis: "分析",
      contributions: "確認貢獻",
      profile: "基本資料",
      draft: "草稿完成",
    },
    accountHeading: "探索公開專案",
    accountLabel: "GitHub 使用者名稱或個人檔案 URL",
    accountHelp: "只會讀取公開專案資訊；勾選並確認前不會下載程式碼或呼叫模型。",
    invalidAccount: "請填 GitHub 帳號或 github.com 的個人頁網址。",
    discover: "探索專案",
    sourcesSummary: "找專案或手動加入",
    discoverAgain: "載入下一頁",
    searchLabel: "篩選已載入的專案",
    noMatches: "沒有符合篩選條件的專案。",
    discoveryComplete: "已完成最多五頁的探索，或沒有更多公開專案。",
    manualHeading: "手動加入專案",
    repositoryLabel: "專案的 GitHub 網址，或 帳號/專案名稱",
    repositoryHelp: "格式為 owner/name。也可用 https://github.com/owner/name。",
    refLabel: "版本（分支、標籤或 commit）",
    refOptional: "可選",
    resolve: "加入專案",
    repositoryHeading: "公開專案",
    repositoryCount: (selected, total) => `已選 ${selected} 個，共 ${total} 個`,
    repositoryDescription: "使用鍵盤勾選你想呈現的專案。",
    selected: "已選取",
    archived: "已封存",
    archivedCannotSelect: "已封存，不能選",
    fork: "fork",
    languageLabel: "語言",
    defaultBranchLabel: "預設分支",
    sizeLabel: "大小",
    emptyRepositoryHint: messages["zh-TW"].emptyRepositoryHint,
    githubLabel: "GitHub",
    optionsLegend: "專案選項",
    includeLabel: "包含路徑（逗號分隔）",
    excludeLabel: "排除路徑（逗號分隔）",
    noRepositories: "目前沒有專案資訊。請先探索或手動加入。",
    analyzeSelected: (count) =>
      count > 0 ? `分析這 ${count} 個專案` : "分析已選專案",
    analyzeSelectedNote:
      "會從 GitHub 讀取這些公開專案，交給你選的 AI 整理。雲端 AI 可能收費。",
    continueUnchanged: "繼續",
    selectionRequired: "至少勾選一個專案後才能繼續。",
    selectionLocked: "選取已確認；你可以在後續步驟返回編輯。",
    analysisHeading: "分析已選專案",
    analysisResultsHeading: "先看專案內容，再描述你的貢獻",
    providerHeading: "分析模型",
    chatModel: "分析與回答模型",
    searchModel: "找專案內容的模型",
    modelTested: "已測試",
    modelsNotSelected: "尚未選擇",
    modelReasons: {
      CHAT_MODEL_NOT_SELECTED: "尚未選擇回答模型",
      SEARCH_MODEL_NOT_SELECTED: "尚未選擇找專案內容的模型",
      CHAT_MODEL_NOT_READY: "回答模型尚未通過測試",
      SEARCH_MODEL_NOT_READY: "找專案內容的模型尚未通過測試",
      CHAT_MODEL_REVISION_STALE: "回答模型設定已變更，請重新測試及選用",
      SEARCH_MODEL_REVISION_STALE:
        "找專案內容的模型設定已變更，請重新測試及選用",
      MODEL_CONNECTION_UNAVAILABLE: "模型服務目前無法使用",
    },
    providerUnknown: "無法取得分析模型狀態",
    refreshProvider: "檢查模型狀態",
    checkingProvider: "正在檢查分析模型…",
    analyze: "分析專案",
    analyzing: "分析中…",
    analyzed: "分析完成",
    unavailable: "分析不可用",
    analysisRequired: "請先確認專案選取。",
    analysisRunning: "此專案正在分析；完成後才可再次操作。",
    analysisComplete: "已取得分析結果；如需更新可明確重新分析。",
    retryAnalysis: "重新分析",
    createBatch: "開始分析",
    createBatchAgain: "檢查更新並再分析",
    detailsHeading: "詳細資訊",
    batchPreflightRequired: "開始分析前，請先完成檢查。",
    batchPreflightLoading: "正在檢查分析條件，請稍候。",
    batchPreflightFailed: "分析前檢查未完成，請重新檢查。",
    batchPreflightBlocked: "請先處理分析前檢查列出的問題。",
    batchPreflightExpired: "上次檢查已過期。開始分析時會自動重新檢查。",
    batchActionPending: "正在處理目前的分析，請稍候。",
    batchStatusUnknown: "請先重新檢查目前的分析狀態。",
    batchCreationPending: "正在開始分析。",
    continueContributions: "描述我的貢獻",
    continueManually: "略過分析，手動填寫貢獻",
    back: "返回",
    startOver: "重新開始",
    startOverTitle: "重新開始？",
    startOverDescription: "這會清除目前尚未儲存的引導內容。",
    navigationBlockedByBatch:
      "分析尚未結束。下方可查看進度或取消分析。分析結束後即可返回、編輯選擇或重新開始。",
    factsHeading: "專案中可確認的資訊",
    inferenceHeading: "專案重點",
    inferenceDescription: "AI 整理，僅供你參考",
    inferencePrivacyLabel: "隱私說明",
    inferencePrivacy: "不會公開，也不會自動寫進作品集。",
    noInferences: "沒有 AI 推論。",
    p4Help: "填寫說明",
    p4Required: "必填",
    p4Actions: "其他操作",
    contributionsHeading: "描述你的貢獻",
    contributionsDescription:
      "請用自己的話描述工作與不應歸屬給你的內容。AI 建議只是草稿，必須由你確認或編輯。",
    ownerStatementLabel: "你的貢獻說明",
    ownerStatementHelp:
      "原文會一直顯示在建議旁邊；專案內容無法證明你的身分或角色。",
    statementPrompt: "你做了哪一部分？有和別人分工嗎？",
    suggest: "產生可編輯建議",
    suggesting: "產生建議中…",
    manualEntry: "手動輸入貢獻",
    manualEntryHelp:
      "不用 AI 也可以：先在上面寫下你做了哪一部分，再按「手動輸入貢獻」，自己填寫每種網站語言的內容。",
    statementRequired: "先填寫你的貢獻說明才能請求建議。",
    defaultStatementLabel: "共用的貢獻說明",
    defaultStatementHelp:
      "寫一次，套用到下方還沒填寫的專案。已填寫的專案不會被改動，每個專案仍可單獨修改。",
    defaultStatementApply: "套用到尚未填寫的專案",
    defaultStatementNeedsText: "先填寫共用的貢獻說明。",
    defaultStatementNoEmpty: "每個專案都已經有貢獻說明。",
    sharedRoleLabel: "共用的角色名稱（選填）",
    sharedRoleHelp:
      "新產生的建議，角色直接用這裡寫的名稱，不由模型決定。留空的語言仍由模型提議。已經產生的建議不會改動。",
    generateAll: "一次產生全部建議",
    generateAllHelp:
      "依序為每個已有貢獻說明、但還沒有建議的專案產生建議。每個專案仍要由你確認。",
    generateAllProgress: (current, total) => `產生建議中 ${current}/${total}…`,
    generateAllRetry: (retry) => `（第 ${retry} 次重試）`,
    generateAllNone:
      "沒有需要產生建議的專案。專案要先有貢獻說明，已經有建議的不會重新產生。",
    proposalHeading: "AI 建議（尚未確認）",
    manualProposalHeading: "手動填寫的貢獻",
    manualProposalDescription:
      "編輯所有網站語言的內容後，請明確確認。修改已確認內容後需要重新確認。",
    confirmManualSelection: "確認專案並填寫貢獻",
    proposalDescription:
      "以下欄位可以編輯；只有你明確確認或編輯後接受，才會成為你已確認的個人貢獻。",
    originalStatement: "你的原始貢獻說明",
    proposedAssertionsHeading: "待你確認的個人貢獻",
    proposedAssertionsDescription: "這些內容還是草稿，確認後才會使用。",
    roleLabel: "角色",
    summaryLabel: "專案描述",
    tagsLabel: "標籤",
    tagsHelp: "每行填一個標籤。請標明是技術或用途。",
    invalidTags: "請移除空白標籤。每個標籤最多 64 個字。",
    claimsHeading: "貢獻描述",
    claimLabel: (kind) =>
      ({
        role: "角色",
        responsibility: "負責內容",
        achievement: "成果",
        context: "背景",
      })[kind] ?? kind,
    accept: "確認這份貢獻",
    saveEditsAndAccept: "儲存編輯並接受",
    editConfirmed: "編輯已確認內容",
    restorePrevious: "還原上一個已確認版本",
    reject: "拒絕並重新填寫",
    proposalRequired: "請按「產生可編輯建議」，或按「手動輸入貢獻」自己填寫。",
    assertionConfirmed: "此專案的貢獻已由你確認。",
    confirmationRequired:
      "每個已選專案都需要確認貢獻後才能繼續。拒絕建議後，請重新填寫並確認。",
    profileHeading: "填寫基本資料",
    profileDescription:
      "這些公開文字會成為完整設定草稿的一部分。可以先填寫任一語言，再翻譯或轉換並檢視其他欄位；請勿讓模型猜測個人資料。確認前仍需填妥必填欄位。",
    displayNameLabel: "顯示名稱",
    githubLoginLabel: "你的 GitHub 帳號",
    githubLoginHelp:
      "請確認這是你的帳號。只會比對 GitHub 可見且連結到此帳號的提交。",
    aliasesLabel: "其他稱呼（選填，每行一個）",
    headlineLabel: "一句話介紹自己",
    bioLabel: "簡介",
    optionalMark: "（選填）",
    greetingLabel: "問候語",
    profileRequired: "完成所有網站語言的必填基本資料後才能繼續。",
    translateEmpty: "補齊空白欄位",
    translatingProfile: "正在翻譯；你仍可編輯欄位。",
    translatingField: "翻譯中，請稍候…",
    translationSkipped:
      "翻譯期間這一欄或來源欄被修改，已略過這次結果。請再按一次翻譯。",
    nothingToTranslate: "沒有可補齊的欄位；同一項目需有一欄已填、另一欄空白。",
    translationSourceRequired: "另一欄需有內容才能翻譯。",
    retranslateDescription:
      "翻譯會取代這一欄目前的文字。完成後仍可編輯，或按「還原翻譯前」恢復。",
    translationUnreviewed: "自動翻譯，尚未檢視",
    conversionUnreviewed: "自動轉換，尚未檢視",
    markTranslationReviewed: "標示為已檢視",
    restoreTranslation: "還原翻譯前",
    translationReviewed: "已標示為已檢視。",
    translationRestored: "已還原翻譯前的文字。",
    translationComplete: (applied, discarded) =>
      discarded
        ? `已翻譯 ${applied} 個欄位；因內容已變更而略過 ${discarded} 個欄位。請檢視翻譯。`
        : `已翻譯 ${applied} 個欄位。請檢視翻譯。`,
    unreviewedTranslations: (count) => `尚未檢視的自動填寫：${count} 個欄位。`,
    confirmProfile: "確認資料，看名片",
    incompleteContributions: (slugs) =>
      `這些專案的貢獻尚未確認或尚未填完：${slugs.join("、")}。`,
    goBackToContributions: "回去確認貢獻",
    confirmed: "已確認",
    notConfirmed: "尚未確認",
    draftOverviewHeading: "檢視已確認內容",
    openPublication: "預覽與分享",
    editContent: "修改內容",
    draftHeading: "草稿已準備好",
    draftDescription:
      "草稿保存在你的主機，套用後才會更新 NPC。GitHub 只需放上卡片。",
    copyDraft: "複製 YAML",
    downloadDraft: "備份設定（YAML）",
    draftReady: "內容已完成，可前往「預覽與分享」準備 NPC。",
    advancedMode: "進階設定檔編輯",
    guidedMode: "返回引導模式",
    rawYamlWarning:
      "設定檔有手動修改，這裡的表單無法顯示。請到「進階：編輯設定檔」處理。",
    busy: "正在處理；目前操作可能暫時停用。",
    errorHeading: "引導設定錯誤",
    disabledBusy: "目前操作進行中，請稍候。",
    disabledNeedsAccount: "輸入 GitHub 使用者名稱或 URL 後才能探索。",
    disabledSelectionConfirmed: "選取已確認；不能在此步驟再修改。",
    disabledNoSelection: "至少選取一個專案後才能繼續。",
    disabledAnalysisRunning: "等待目前分析完成。",
    disabledNeedsAnalysis: "完成所有已選專案的分析後才能繼續。",
    disabledNeedsStatement: "填寫原始貢獻說明後才能產生建議。",
    disabledNeedsProposal: "先產生一份模型建議，或完成可確認的貢獻文字。",
    disabledNeedsBilingualContribution:
      "請完成所有網站語言的角色、摘要及貢獻描述後才能接受。",
    disabledNeedsConfirmation:
      "請確認每個專案的貢獻；拒絕建議後仍需重新填寫並確認。",
  },
  en: {
    product: "RepoNPC",
    title: "Guided portfolio setup",
    introTitle: "Let RepoNPC understand your work",
    introBody:
      "Choose a few public GitHub projects, check what RepoNPC found in them, and write what you did. When you finish, you get a card for your GitHub profile. Visitors select the card to see your work and the questions and answers you approved. If you want visitors to type live chat questions, you can turn that on separately later while your computer stays on.",
    outcome: "You will get",
    outcomeItems: [
      "A card for your GitHub profile",
      "A public website with your work and the questions and answers you approved",
      "Your contribution includes only what you confirmed",
    ],
    start: "Start guided setup",
    startAi: "Make my GitHub card",
    startManual: "Draft without AI first",
    startAiHelp:
      "Step 1 prepares AI. Before any file downloads, RepoNPC shows its size and waits for your consent. Nothing is published automatically.",
    startManualHelp:
      "You can write, preview, and back up a draft without AI. Preparing AI is still required before putting the card on a website.",
    modelsHeading: "Prepare AI",
    returnWithoutSetup: "Return to prepare NPC",
    modelReturnHelp:
      "Your content draft is kept. Return to prepare the NPC after model setup.",
    advanced: "Edit the settings file",
    advancedDescription: "Experienced owners can edit reponpc.yml directly.",
    progress: "Guided setup progress",
    steps: {
      intro: "Welcome",
      models: "Prepare AI",
      repositories: "Discover and select",
      analysis: "Analyze",
      contributions: "Confirm contribution",
      profile: "Basic profile",
      draft: "Draft ready",
    },
    invalidAccount: "Enter a GitHub username or a github.com profile URL.",
    accountHeading: "Discover public projects",
    accountLabel: "GitHub username or profile URL",
    accountHelp:
      "RepoNPC reads only public project information. It downloads no code and makes no model calls before you confirm the checkboxes.",
    discover: "Discover projects",
    sourcesSummary: "Find or add projects",
    discoverAgain: "Load next page",
    searchLabel: "Filter loaded projects",
    noMatches: "No loaded project matches this filter.",
    discoveryComplete:
      "Discovery reached five pages or GitHub has no more public projects.",
    manualHeading: "Add a project manually",
    repositoryLabel: "Project GitHub URL, or account/project",
    repositoryHelp: "Use owner/name or https://github.com/owner/name.",
    refLabel: "Version (branch, tag, or commit)",
    refOptional: "optional",
    resolve: "Add project",
    repositoryHeading: "Public projects",
    repositoryCount: (selected, total) => `${selected} selected of ${total}`,
    repositoryDescription:
      "Use the keyboard to choose the projects you want to present.",
    selected: "Selected",
    archived: "archived",
    archivedCannotSelect: "Archived, can't be selected",
    fork: "fork",
    languageLabel: "Language",
    defaultBranchLabel: "Default branch",
    sizeLabel: "Size",
    emptyRepositoryHint: messages.en.emptyRepositoryHint,
    githubLabel: "GitHub",
    optionsLegend: "Project options",
    includeLabel: "Include paths (comma separated)",
    excludeLabel: "Exclude paths (comma separated)",
    noRepositories:
      "No project information yet. Discover an account or add one manually.",
    analyzeSelected: (count) =>
      count === 1
        ? "Analyze this project"
        : count > 1
          ? `Analyze these ${count} projects`
          : "Analyze selected projects",
    analyzeSelectedNote:
      "RepoNPC will read these public projects from GitHub and send them to your chosen AI. Cloud AI providers may charge fees.",
    continueUnchanged: "Continue",
    selectionRequired: "Select at least one project before continuing.",
    selectionLocked:
      "You confirmed the selection. You can return and edit it from later steps.",
    analysisHeading: "Analyze selected projects",
    analysisResultsHeading:
      "Review the projects, then describe your contribution",
    providerHeading: "Analysis models",
    chatModel: "Analysis and chat",
    searchModel: "Content finder",
    modelTested: "Tested",
    modelsNotSelected: "Not selected",
    modelReasons: {
      CHAT_MODEL_NOT_SELECTED: "Chat model not selected",
      SEARCH_MODEL_NOT_SELECTED: "Content finder not selected",
      CHAT_MODEL_NOT_READY: "Chat model has not passed testing",
      SEARCH_MODEL_NOT_READY: "Content finder has not passed testing",
      CHAT_MODEL_REVISION_STALE:
        "Chat model settings changed; retest and select again",
      SEARCH_MODEL_REVISION_STALE:
        "Content finder settings changed; retest and select again",
      MODEL_CONNECTION_UNAVAILABLE: "Model service unavailable",
    },
    providerUnknown: "Analysis model status unavailable",
    refreshProvider: "Check model status",
    checkingProvider: "Checking analysis models…",
    analyze: "Analyze project",
    analyzing: "Analyzing…",
    analyzed: "Analysis complete",
    unavailable: "Analysis unavailable",
    analysisRequired: "Confirm your project selection first.",
    analysisRunning: "This project is being analyzed; wait for it to finish.",
    analysisComplete:
      "Analysis is complete; explicitly retry if you want a fresh result.",
    retryAnalysis: "Analyze again",
    createBatch: "Start analysis",
    createBatchAgain: "Check for updates and analyze again",
    detailsHeading: "Details",
    batchPreflightRequired: "Finish the checks before starting analysis.",
    batchPreflightLoading: "Checking analysis conditions; please wait.",
    batchPreflightFailed:
      "The checks before analysis didn’t finish. Run them again.",
    batchPreflightBlocked:
      "Fix the problems listed in the checks before starting analysis.",
    batchPreflightExpired:
      "The last check expired. It runs again automatically when you start analysis.",
    batchActionPending: "Updating the current analysis; please wait.",
    batchStatusUnknown: "Check the current analysis status first.",
    batchCreationPending: "Starting analysis.",
    continueContributions: "Describe my contribution",
    continueManually: "Skip analysis and enter contribution manually",
    back: "Back",
    startOver: "Start over",
    startOverTitle: "Start over?",
    startOverDescription: "This clears the unsaved guided setup.",
    navigationBlockedByBatch:
      "Analysis is still running. Check its progress or cancel it below. When it ends, you can go back, edit the selection, or start over.",
    factsHeading: "Project information you can verify",
    inferenceHeading: "Highlights",
    inferenceDescription: "AI summary, for your reference",
    inferencePrivacyLabel: "Privacy details",
    inferencePrivacy:
      "Never public, never added to your portfolio automatically.",
    noInferences: "No AI inferences.",
    p4Help: "Field guidance",
    p4Required: "Required",
    p4Actions: "Other actions",
    contributionsHeading: "Describe your contribution",
    contributionsDescription:
      "Describe your work and boundaries in your own words. AI suggestions are drafts that require explicit confirmation or editing.",
    ownerStatementLabel: "Your contribution description",
    ownerStatementHelp:
      "The original text stays beside every suggestion. The project content cannot establish your identity or role.",
    statementPrompt:
      "Which part did you do? Did you share the work with others?",
    suggest: "Generate editable suggestion",
    suggesting: "Generating suggestion…",
    manualEntry: "Enter contribution manually",
    manualEntryHelp:
      "You can also do this without AI: describe your part above, then select Enter contribution manually and fill in each site language yourself.",
    statementRequired:
      "Enter your contribution description before requesting a suggestion.",
    defaultStatementLabel: "Shared contribution description",
    defaultStatementHelp:
      "Write it once and apply it to the projects below that are still empty. Projects you already filled in are not changed, and you can still edit each one.",
    defaultStatementApply: "Apply to projects still empty",
    defaultStatementNeedsText: "Enter a shared contribution description first.",
    defaultStatementNoEmpty:
      "Every project already has a contribution description.",
    sharedRoleLabel: "Shared role name (optional)",
    sharedRoleHelp:
      "New suggestions use the name written here as the role, instead of one proposed by the model. A language left empty still gets the model's proposal. Existing suggestions are not changed.",
    generateAll: "Generate all suggestions",
    generateAllHelp:
      "Generates a suggestion, one project at a time, for every project that has a contribution description but no suggestion yet. You still confirm each project yourself.",
    generateAllProgress: (current, total) =>
      `Generating suggestions ${current}/${total}…`,
    generateAllRetry: (retry) => ` (retry ${retry} of 2)`,
    generateAllNone:
      "No project needs a suggestion. A project needs a contribution description first, and ones that already have a suggestion are not regenerated.",
    proposalHeading: "AI suggestion (unconfirmed)",
    manualProposalHeading: "Manually entered contribution",
    manualProposalDescription:
      "Edit every site language, then explicitly confirm. Changes to confirmed content require confirmation again.",
    confirmManualSelection: "Confirm projects and enter contributions",
    proposalDescription:
      "You can edit these fields. Only explicit confirmation makes this your confirmed contribution.",
    originalStatement: "Your original contribution description",
    proposedAssertionsHeading:
      "Personal contribution awaiting your confirmation",
    proposedAssertionsDescription:
      "These are still drafts and will only be used after you confirm.",
    roleLabel: "Role",
    summaryLabel: "Project description",
    tagsLabel: "Tags",
    tagsHelp: "Enter one tag per line. Mark it as a technology or a purpose.",
    invalidTags: "Remove empty tags. Each tag can have up to 64 characters.",
    claimsHeading: "Contribution descriptions",
    claimLabel: (kind) =>
      ({
        role: "Role",
        responsibility: "Responsibilities",
        achievement: "Achievement",
        context: "Context",
      })[kind] ?? kind,
    accept: "Confirm contribution",
    saveEditsAndAccept: "Save edits and accept",
    editConfirmed: "Edit confirmed content",
    restorePrevious: "Restore previous confirmed version",
    reject: "Reject and rewrite",
    proposalRequired:
      "Select Generate editable suggestion, or Enter contribution manually to write it yourself.",
    assertionConfirmed: "You confirmed this project's contribution.",
    confirmationRequired:
      "Confirm a contribution for every selected project. After rejecting a suggestion, rewrite and confirm it before continuing.",
    profileHeading: "Add your basic profile",
    profileDescription:
      "These public fields become part of the complete YAML draft. Start in any site language, then translate or convert and review the other columns. Do not ask the model to guess personal details. Complete every required field before confirming.",
    displayNameLabel: "Display name",
    githubLoginLabel: "Your GitHub login",
    githubLoginHelp:
      "Confirm this is your account. RepoNPC matches only visible commits linked to it.",
    aliasesLabel: "Other names (optional, one per line)",
    headlineLabel: "One-line introduction",
    bioLabel: "Bio",
    optionalMark: " (optional)",
    greetingLabel: "Greeting",
    profileRequired:
      "Complete every required profile field in every site language before continuing.",
    translateEmpty: "Fill empty fields",
    translatingProfile: "Translating; you can still edit the fields.",
    translatingField: "Translating, please wait…",
    translationSkipped:
      "This column or its source changed while translating, so the result was skipped. Translate again.",
    nothingToTranslate:
      "No empty fields to fill. A field needs text in one column and an empty other column.",
    translationSourceRequired: "The other column needs text to translate from.",
    retranslateDescription:
      "Translating replaces this column's current text. You can edit the result or restore the previous text afterwards.",
    translationUnreviewed: "Machine translated, not reviewed yet",
    conversionUnreviewed: "Converted automatically, not reviewed yet",
    markTranslationReviewed: "Mark as reviewed",
    restoreTranslation: "Restore previous text",
    translationReviewed: "Marked as reviewed.",
    translationRestored: "Restored the previous text.",
    translationComplete: (applied, discarded) =>
      discarded
        ? `Translated ${englishFields(applied)}; skipped ${englishFields(discarded)} whose text changed. Review the translations.`
        : `Translated ${englishFields(applied)}. Review the translations.`,
    unreviewedTranslations: (count) =>
      `Automatically filled fields not reviewed yet: ${englishFields(count)}.`,
    confirmProfile: "Confirm and see my card",
    incompleteContributions: (slugs) =>
      `Contributions are not confirmed or incomplete for: ${slugs.join(", ")}.`,
    goBackToContributions: "Go back to contributions",
    confirmed: "Confirmed",
    notConfirmed: "Not confirmed",
    draftOverviewHeading: "Review confirmed content",
    openPublication: "Preview & share",
    editContent: "Edit content",
    draftHeading: "Draft ready",
    draftDescription:
      "The draft stays on your host. It updates your NPC only after you apply it. GitHub only needs the card.",
    copyDraft: "Copy YAML",
    downloadDraft: "Back up settings (YAML)",
    draftReady: "Content is ready. Open Preview & share to prepare the NPC.",
    advancedMode: "Advanced settings editor",
    guidedMode: "Return to guided mode",
    rawYamlWarning:
      "The settings file has manual edits that this form cannot display. Open “Advanced: edit the settings file” to manage them.",
    busy: "Working. Some actions may be temporarily disabled.",
    errorHeading: "Guided setup error",
    disabledBusy: "An operation is in progress; wait a moment.",
    disabledNeedsAccount:
      "Enter a GitHub username or URL before discovering projects.",
    disabledSelectionConfirmed:
      "You confirmed the selection and cannot edit it at this step.",
    disabledNoSelection: "Select at least one project before continuing.",
    disabledAnalysisRunning: "Wait for the current analysis to finish.",
    disabledNeedsAnalysis:
      "Complete analysis for every selected project before continuing.",
    disabledNeedsStatement:
      "Enter your contribution description before generating a suggestion.",
    disabledNeedsProposal:
      "Generate a proposal first, or finish contribution text that can be confirmed.",
    disabledNeedsBilingualContribution:
      "Complete the role, summary, and contribution descriptions in every site language before accepting.",
    disabledNeedsConfirmation:
      "Confirm each project's contribution. Rejected suggestions must be rewritten and confirmed before continuing.",
  },
};

// eslint-disable-next-line react-refresh/only-export-components -- the shell reuses the guided labels
export const GUIDED_PROGRESS_COPY = {
  "zh-TW": { progress: COPY["zh-TW"].progress, steps: COPY["zh-TW"].steps },
  en: { progress: COPY.en.progress, steps: COPY.en.steps },
};

function localized(value: LocalizedText, locale: Locale): string {
  return value[locale] ?? "";
}

function selectedRepositories(
  state: GuidedOnboardingState,
): GuidedRepository[] {
  return state.repositories.filter((repository) => repository.selected);
}

function analysisReady(repository: GuidedRepository): boolean {
  return (
    repository.analysisStatus === "complete" && repository.analysis !== null
  );
}

function analysisButtonReason(
  repository: GuidedRepository,
  state: GuidedOnboardingState,
  copy: Copy,
): string | null {
  if (!state.selectionConfirmed) return copy.analysisRequired;
  if (repository.analysisStatus === "running") return copy.analysisRunning;
  return null;
}

function updateProposal(
  proposal: ContributionProposal,
  update: Partial<ContributionProposal>,
): ContributionProposal {
  return {
    ...(proposal.tags ? { tags: [...proposal.tags] } : {}),
    role: { ...proposal.role },
    summary: { ...proposal.summary },
    claims: proposal.claims.map((claim) => ({
      ...claim,
      statement: { ...claim.statement },
    })),
    ...update,
  };
}

function updateClaim(
  proposal: ContributionProposal,
  index: number,
  locale: Locale,
  value: string,
): ContributionProposal {
  return updateProposal(proposal, {
    claims: proposal.claims.map((claim, claimIndex) =>
      claimIndex === index
        ? { ...claim, statement: { ...claim.statement, [locale]: value } }
        : { ...claim, statement: { ...claim.statement } },
    ),
  });
}

function proposalWithField(
  proposal: ContributionProposal,
  field: "role" | "summary",
  locale: Locale,
  value: string,
): ContributionProposal {
  return updateProposal(proposal, {
    [field]: { ...proposal[field], [locale]: value },
  });
}

function dispatchProposal(
  onAction: GuidedOnboardingViewProps["onAction"],
  repository: GuidedRepository,
  proposal: ContributionProposal,
): void {
  onAction({
    type: "SET_CONTRIBUTION_PROPOSAL",
    slug: repository.metadata.slug,
    originalStatement: repository.ownerStatement,
    source: repository.proposalSource ?? "manual",
    proposal,
  });
}

function englishFields(count: number): string {
  return `${count} ${count === 1 ? "field" : "fields"}`;
}

function disabledReason(reason: string | null, id: string): ReactNode {
  return reason ? (
    <p className="guided-onboarding__disabled-reason" id={id} role="status">
      {reason}
    </p>
  ) : null;
}

function sourceLocation(fact: RepositoryFact): string {
  return fact.start_line === null
    ? fact.path
    : `${fact.path}:${fact.start_line}${
        fact.end_line && fact.end_line !== fact.start_line
          ? `-${fact.end_line}`
          : ""
      }`;
}

export function AnalysisHighlight({
  inference,
  locale,
  facts,
}: {
  inference: ModelInference;
  locale: Locale;
  facts: RepositoryFact[];
}) {
  const [expanded, setExpanded] = useState(false);
  const bodyId = useId();
  const firstSource = facts[0];
  const missingSources =
    facts.length < new Set(inference.supporting_evidence_ids).size;
  return (
    <li
      className="guided-analysis__highlight"
      data-evidence-class="MODEL_INFERENCE"
    >
      <div className="guided-analysis__row">
        <button
          className="guided-analysis__toggle"
          lang={chromeLocale(locale)}
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded(!expanded)}
          type="button"
        >
          {inference.title[chromeLocale(locale)]}
          {expanded && facts.length > 1 && (
            <span className="guided-analysis__more" aria-hidden="true">
              +{facts.length - 1}
            </span>
          )}
        </button>
        {firstSource && !expanded && (
          <div className="guided-analysis__source-chip">
            <a
              href={firstSource.url}
              target="_blank"
              rel="noopener noreferrer"
              title={sourceLocation(firstSource)}
            >
              {firstSource.path.split("/").pop()}{" "}
              <span aria-hidden="true">↗</span>
              <span className="visually-hidden">
                {copyFor(
                  locale,
                  "（在新分頁開啟 GitHub）",
                  " (opens GitHub in a new tab)",
                )}
              </span>
            </a>
            {facts.length > 1 && (
              <span className="guided-analysis__more">+{facts.length - 1}</span>
            )}
          </div>
        )}
      </div>
      <div className="guided-analysis__body" id={bodyId} hidden={!expanded}>
        <p lang={chromeLocale(locale)}>
          {inference.statement[chromeLocale(locale)]}
        </p>
        <ul>
          {facts.map((fact) => (
            <li key={fact.evidence_id} data-evidence-class="REPOSITORY_FACT">
              <a href={fact.url} target="_blank" rel="noopener noreferrer">
                {sourceLocation(fact)} <span aria-hidden="true">↗</span>
                <span className="visually-hidden">
                  {copyFor(
                    locale,
                    "（在新分頁開啟 GitHub）",
                    " (opens GitHub in a new tab)",
                  )}
                </span>
              </a>
            </li>
          ))}
        </ul>
        {missingSources && (
          <p className="guided-analysis__missing">
            {copyFor(
              locale,
              "部分出處不在這次結果中，請勿視為已核對。",
              "Some sources are not in this result; do not treat them as verified.",
            )}
          </p>
        )}
      </div>
    </li>
  );
}

function AnalysisRepositoryHeading({
  repository,
}: {
  repository: GuidedRepository;
}) {
  return (
    <div className="guided-analysis__repo">
      <h3>{repository.metadata.slug}</h3>
      {repository.analysis && repository.metadata.primary_language && (
        <span className="guided-analysis__chip">
          {repository.metadata.primary_language}
        </span>
      )}
      {repository.analysis && (
        <code className="guided-analysis__chip">
          {repository.analysis.repository.commit_sha.slice(0, 7)}
        </code>
      )}
    </div>
  );
}

function AnalysisStatusLine({
  repository,
  copy,
  locale,
  error,
  idleMessage,
}: {
  repository: GuidedRepository;
  copy: Copy;
  locale: Locale;
  error?: BatchOperationError | null;
  idleMessage: string;
}) {
  const unavailable = repository.analysisStatus === "unavailable";
  return (
    <p
      data-analysis-status
      tabIndex={-1}
      role={unavailable ? "alert" : "status"}
    >
      {repository.analysisStatus === "complete"
        ? copy.analyzed
        : repository.analysisStatus === "running"
          ? copy.analyzing
          : unavailable
            ? error?.slug === repository.metadata.slug
              ? operationErrorMessage(error, locale)
              : repository.analysisErrorCode
                ? repositoryErrorMessage(
                    {
                      scope: "repository",
                      code: repository.analysisErrorCode,
                    },
                    locale,
                  )
                : copy.unavailable
            : idleMessage}
    </p>
  );
}

// Shown only while the card shows a finished result or a failure, so it
// never outlives the result it describes.
function AnalysisRunTimeLine({
  repository,
  runTime,
  locale,
}: {
  repository: GuidedRepository;
  runTime?: AnalysisRunTime;
  locale: Locale;
}) {
  if (
    !runTime ||
    (repository.analysisStatus !== "complete" &&
      repository.analysisStatus !== "unavailable")
  )
    return null;
  const label =
    runTime.kind === "reused"
      ? copyFor(locale, "沿用舊結果：", "Reused earlier result: ")
      : runTime.kind === "this_run"
        ? copyFor(locale, "本次結果：", "This run: ")
        : copyFor(locale, "上次結果：", "Earlier result: ");
  return (
    <p>
      {label}
      <time dateTime={runTime.at}>
        {formatAnalysisRunTime(runTime.at, locale)}
      </time>
    </p>
  );
}

function focusAnalysisStatus(button: HTMLButtonElement) {
  button
    .closest("[data-analysis-result]")
    ?.querySelector<HTMLElement>("[data-analysis-status]")
    ?.focus({ preventScroll: true });
}

function EvidenceGroups({
  repository,
  locale,
  copy,
  heading = true,
}: {
  repository: GuidedRepository;
  locale: Locale;
  copy: Copy;
  heading?: boolean;
}) {
  const analysis = repository.analysis;
  if (!analysis) return null;
  return (
    <>
      {heading && <AnalysisRepositoryHeading repository={repository} />}
      <section
        className="guided-analysis__highlights"
        aria-labelledby={`guided-inferences-${repository.metadata.slug}`}
      >
        <h4 id={`guided-inferences-${repository.metadata.slug}`}>
          {copy.inferenceHeading}
        </h4>
        <div className="guided-analysis__note">
          <p>{copy.inferenceDescription}</p>
          <DialogTrigger>
            <Button
              className="guided-analysis__info"
              aria-label={copy.inferencePrivacyLabel}
            >
              ⓘ
            </Button>
            <Popover
              className="guided-analysis__popover"
              placement="bottom start"
            >
              <Dialog aria-label={copy.inferencePrivacyLabel} lang={locale}>
                <p>{copy.inferencePrivacy}</p>
              </Dialog>
            </Popover>
          </DialogTrigger>
        </div>
        {analysis.inferences.length > 0 ? (
          <ul className="guided-analysis__list">
            {analysis.inferences.map((inference, index) => (
              <AnalysisHighlight
                inference={inference}
                key={`${repository.metadata.slug}-inference-${index}`}
                locale={locale}
                facts={[...new Set(inference.supporting_evidence_ids)].flatMap(
                  (id) =>
                    analysis.facts.filter((fact) => fact.evidence_id === id),
                )}
              />
            ))}
          </ul>
        ) : (
          <p>{copy.noInferences}</p>
        )}
      </section>
    </>
  );
}

function BatchAnalysisResults({
  repositories,
  locale,
  copy,
  busy,
  actionError,
  idleMessage,
  onAnalyze,
  analyzeAction,
  analysisRunTimes,
}: {
  repositories: GuidedRepository[];
  locale: Locale;
  copy: Copy;
  busy: boolean;
  actionError?: BatchOperationError | null;
  idleMessage: string;
  onAnalyze: GuidedOnboardingViewProps["onAnalyze"];
  analyzeAction?: (repository: GuidedRepository) => {
    button: ReactNode;
    reason: ReactNode;
  };
  analysisRunTimes?: ReadonlyMap<string, AnalysisRunTime>;
}) {
  if (repositories.length === 0) return null;
  return (
    <section
      aria-label={copy.factsHeading}
      className="guided-analysis__results"
    >
      <ul>
        {repositories.map((repository) => {
          const action = analyzeAction?.(repository);
          return (
            <li
              className="guided-analysis__repository"
              data-analysis-result={repository.metadata.slug}
              key={repository.metadata.slug}
            >
              <div className="guided-analysis__repository-row">
                <AnalysisRepositoryHeading repository={repository} />
                {action?.button}
              </div>
              <AnalysisRunTimeLine
                repository={repository}
                runTime={analysisRunTimes?.get(repository.metadata.slug)}
                locale={locale}
              />
              <AnalysisStatusLine
                repository={repository}
                copy={copy}
                locale={locale}
                error={actionError}
                idleMessage={idleMessage}
              />
              {analysisReady(repository) && (
                <EvidenceGroups
                  heading={false}
                  copy={copy}
                  locale={locale}
                  repository={repository}
                />
              )}
              {!action && repository.analysisStatus === "unavailable" && (
                <button
                  className="px-button px-button--secondary"
                  disabled={busy}
                  onClick={(event) => {
                    focusAnalysisStatus(event.currentTarget);
                    onAnalyze(repository.metadata.slug);
                  }}
                  type="button"
                >
                  {copyFor(locale, "重試這個專案", "Retry this project")}
                </button>
              )}
              {action?.reason}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function missingContributionReason(
  proposal: ContributionProposal,
  supported: readonly Locale[],
  copy: Copy,
  locale: Locale,
  statementMissing: boolean,
): string | null {
  const chinese = chromeLocale(locale) === "zh-TW";
  const sep = chinese ? "、" : ", ";
  const items: string[] = [];
  if (statementMissing) items.push(copy.ownerStatementLabel);
  const addField = (label: string, missingTags: readonly Locale[]) => {
    if (missingTags.length === 0) return;
    if (supported.length === 1) {
      items.push(label);
    } else {
      const langs = missingTags.map(endonym).join(sep);
      items.push(chinese ? `${label}（${langs}）` : `${label} (${langs})`);
    }
  };
  addField(
    copy.roleLabel,
    supported.filter((tag) => !proposal.role[tag]?.trim()),
  );
  addField(
    copy.summaryLabel,
    supported.filter((tag) => !proposal.summary[tag]?.trim()),
  );
  addField(
    copy.claimsHeading,
    supported.filter((tag) =>
      proposal.claims.some((claim) => !claim.statement[tag]?.trim()),
    ),
  );
  if (items.length === 0) return null;
  return chinese
    ? adminTemplate(locale)`還缺少：${items.join(sep)}。`
    : `Still missing: ${items.join(sep)}.`;
}

function RepositoryRow({
  repository,
  state,
  copy,
  busy,
  onAction,
}: {
  repository: GuidedRepository;
  state: GuidedOnboardingState;
  copy: Copy;
  busy: boolean;
  onAction: GuidedOnboardingViewProps["onAction"];
}) {
  const slugId = repository.metadata.slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  const selectionLocked = state.selectionConfirmed;
  const size = formatRepositorySize(repository.metadata.size_kb);
  const checkboxDescribedBy =
    [
      repository.metadata.is_archived ? `guided-archived-${slugId}` : null,
      repository.metadata.size_kb === 0 ? `guided-empty-${slugId}` : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  function optionChange(
    field: "ref" | "include" | "exclude",
    event: ChangeEvent<HTMLInputElement>,
    normalize = false,
  ) {
    const value = event.target.value;
    const options = {
      ref: repository.ref,
      include: repository.include,
      exclude: repository.exclude,
      [field]:
        field === "ref"
          ? value || null
          : normalize
            ? value
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean)
            : value.split(","),
    };
    onAction({
      type: "SET_REPOSITORY_OPTIONS",
      slug: repository.metadata.slug,
      ref: options.ref,
      include: options.include,
      exclude: options.exclude,
    });
  }

  return (
    <li
      className="guided-onboarding__repository"
      data-slug={repository.metadata.slug}
    >
      <div className="guided-onboarding__repository-header">
        <CheckboxField
          checked={repository.selected}
          aria-describedby={checkboxDescribedBy}
          disabled={selectionLocked || busy || repository.metadata.is_archived}
          id={`guided-repository-${slugId}`}
          onChange={() => {
            if (repository.metadata.is_archived) return;
            onAction({
              type: "TOGGLE_REPOSITORY",
              slug: repository.metadata.slug,
            });
          }}
        >
          <strong>{repository.metadata.name}</strong>
          <span className="visually-hidden">{repository.metadata.slug}</span>
        </CheckboxField>
        {repository.metadata.primary_language && (
          <span className="px-badge">
            {repository.metadata.primary_language}
          </span>
        )}
        {size && <span className="px-badge">{size}</span>}
      </div>
      {repository.metadata.is_archived && (
        <p className="px-meta" id={`guided-archived-${slugId}`}>
          {copy.archivedCannotSelect}
        </p>
      )}
      {repository.metadata.size_kb === 0 && (
        <p className="px-meta" id={`guided-empty-${slugId}`}>
          {copy.emptyRepositoryHint}
        </p>
      )}
      <details className="p4-w1-repository__details px-info">
        <summary
          aria-label={`${copy.optionsLegend}: ${repository.metadata.name}`}
        >
          ⓘ
        </summary>
        <div className="p4-w1-repository__body">
          <div className="p4-w1-repository__id">
            <code>{repository.metadata.slug}</code>
            <span className="px-meta">
              {repository.selected ? copy.selected : ""}
              {repository.metadata.is_archived ? ` · ${copy.archived}` : ""}
              {repository.metadata.is_fork ? ` · ${copy.fork}` : ""}
            </span>
          </div>
          {repository.metadata.description && (
            <p>{repository.metadata.description}</p>
          )}
          <dl className="guided-onboarding__repository-meta">
            {repository.metadata.primary_language && (
              <>
                <dt>{copy.languageLabel}</dt>
                <dd>{repository.metadata.primary_language}</dd>
              </>
            )}
            <dt>{copy.defaultBranchLabel}</dt>
            <dd>{repository.metadata.default_branch}</dd>
            {size && (
              <>
                <dt>{copy.sizeLabel}</dt>
                <dd>{size}</dd>
              </>
            )}
            <dt>{copy.githubLabel}</dt>
            <dd>
              <a
                href={repository.metadata.html_url}
                rel="noopener noreferrer"
                target="_blank"
              >
                {repository.metadata.html_url}
              </a>
            </dd>
          </dl>
          {!selectionLocked && (
            <details>
              <summary>{copy.optionsLegend}</summary>
              <fieldset disabled={busy}>
                <legend>{copy.optionsLegend}</legend>
                <label htmlFor={`guided-ref-${slugId}`}>
                  {copy.refLabel} ({copy.refOptional})
                  <input
                    id={`guided-ref-${slugId}`}
                    onChange={(event) => optionChange("ref", event)}
                    value={repository.ref ?? ""}
                  />
                </label>
                <label htmlFor={`guided-include-${slugId}`}>
                  {copy.includeLabel}
                  <input
                    id={`guided-include-${slugId}`}
                    placeholder="**"
                    onChange={(event) => optionChange("include", event)}
                    onBlur={(event) => optionChange("include", event, true)}
                    value={repository.include.join(",")}
                  />
                </label>
                <label htmlFor={`guided-exclude-${slugId}`}>
                  {copy.excludeLabel}
                  <input
                    id={`guided-exclude-${slugId}`}
                    onChange={(event) => optionChange("exclude", event)}
                    onBlur={(event) => optionChange("exclude", event, true)}
                    value={repository.exclude.join(",")}
                  />
                </label>
              </fieldset>
            </details>
          )}
          {selectionLocked && <p>{copy.selectionLocked}</p>}
        </div>
      </details>
    </li>
  );
}

function ContributionEditor({
  locale,
  supported,
  defaultLocale,
  repository,
  copy,
  busy,
  contributionPendingSlug,
  failure,
  announceFailure,
  modelLabel,
  modelReason,
  translate,
  onAction,
  onConfirmClick,
  onSuggestContribution,
}: {
  locale: Locale;
  supported: Locale[];
  defaultLocale: Locale;
  repository: GuidedRepository;
  copy: Copy;
  busy: boolean;
  contributionPendingSlug?: string | null;
  failure?: ContributionFailure;
  announceFailure: boolean;
  modelLabel?: string;
  modelReason: string | null;
  translate?: TranslateProfile;
  onAction: GuidedOnboardingViewProps["onAction"];
  onConfirmClick?: (slug: string) => void;
  onSuggestContribution: GuidedOnboardingViewProps["onSuggestContribution"];
}) {
  const [newClaimKind, setNewClaimKind] = useState<ClaimKind>("responsibility");
  const [lastEdited, setLastEdited] = useState<
    Partial<Record<ContributionField, Locale>>
  >({});
  const latestProposal = useRef(repository.proposal);
  latestProposal.current = repository.proposal;
  const slugId = repository.metadata.slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  const statementMissing = repository.ownerStatement.trim().length === 0;
  const suggestDisabled =
    busy || Boolean(contributionPendingSlug) || statementMissing;
  const suggestReason = contributionPendingSlug
    ? copyFor(
        locale,
        "請等候這個專案的建議完成。一次只能產生一個專案的建議。",
        "Wait for this project’s suggestion to finish. Generate one project suggestion at a time.",
      )
    : busy
      ? copy.disabledBusy
      : statementMissing
        ? copy.disabledNeedsStatement
        : null;

  const describedBy =
    [
      suggestReason ? `guided-suggest-reason-${slugId}` : null,
      failure ? `guided-suggest-failure-${slugId}` : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  function ownerStatementChange(event: ChangeEvent<HTMLTextAreaElement>) {
    onAction({
      type: "SET_OWNER_STATEMENT",
      slug: repository.metadata.slug,
      statement: event.target.value,
    });
  }

  function confirmContribution(contribution: ContributionProposal) {
    onConfirmClick?.(repository.metadata.slug);
    onAction({
      type: "CONFIRM_CONTRIBUTION",
      slug: repository.metadata.slug,
      contribution: {
        ...contribution,
        ...(contribution.tags
          ? { tags: contribution.tags.map((tag) => tag.trim()).filter(Boolean) }
          : {}),
      },
    });
  }

  function proposalChange(next: ContributionProposal) {
    dispatchProposal(onAction, repository, next);
  }

  function editField(
    current: ContributionProposal,
    field: ContributionField,
    editedLocale: Locale,
    value: string,
  ) {
    setLastEdited((previous) => ({ ...previous, [field]: editedLocale }));
    proposalChange(proposalWithField(current, field, editedLocale, value));
  }

  // The answer arrives after an await, so build on the newest proposal, not the one at click time.
  function applyTranslation(
    field: ContributionField,
    changes: { locale: Locale; text: string }[],
  ) {
    let next = latestProposal.current;
    if (!next) return;
    for (const change of changes)
      next = proposalWithField(next, field, change.locale, change.text);
    latestProposal.current = next;
    proposalChange(next);
  }

  function translateButton(
    current: ContributionProposal,
    field: ContributionField,
    reasonShownIn?: string,
  ) {
    return (
      <ContributionTranslate
        busyReason={busy ? copy.disabledBusy : null}
        defaultLocale={defaultLocale}
        field={field}
        fieldLabel={field === "role" ? copy.roleLabel : copy.summaryLabel}
        id={`guided-translate-${field}-${slugId}`}
        lastEdited={lastEdited[field]}
        locale={locale}
        modelReason={modelReason}
        reasonShownIn={reasonShownIn}
        onApply={(changes) => applyTranslation(field, changes)}
        sourceInputId={(tag) => `guided-${field}-${slugId}-${tag}`}
        supported={supported}
        texts={Object.fromEntries(
          supported.map((tag) => [tag, localized(current[field], tag)]),
        )}
        translate={translate}
      />
    );
  }

  const proposal = repository.proposal;
  const proposalInvalidTags = (proposal?.tags ?? []).some(
    (tag) => !tag.trim() || Array.from(tag).length > 64,
  );
  const proposalLocked = repository.confirmedContribution !== null;
  const proposalMissingBilingual = proposal
    ? !contributionIsComplete(proposal, supported)
    : false;
  const proposalMissingDetail = proposal
    ? missingContributionReason(
        proposal,
        supported,
        copy,
        locale,
        statementMissing,
      )
    : null;
  const proposalDisabledReason = !proposal
    ? copy.disabledNeedsProposal
    : proposalInvalidTags
      ? copy.invalidTags
      : proposalMissingBilingual || statementMissing
        ? (proposalMissingDetail ?? copy.disabledNeedsBilingualContribution)
        : busy
          ? copy.disabledBusy
          : null;
  return (
    <article
      aria-labelledby={`guided-contribution-${slugId}`}
      className="guided-onboarding__contribution p4-w2__contribution"
      data-slug={repository.metadata.slug}
    >
      <h3 className="visually-hidden" id={`guided-contribution-${slugId}`}>
        {repository.metadata.name}
      </h3>
      <label htmlFor={`guided-owner-statement-${slugId}`}>
        {copy.ownerStatementLabel}
        <textarea
          className="px-field"
          aria-describedby={`guided-owner-statement-help-${slugId}`}
          disabled={busy}
          id={`guided-owner-statement-${slugId}`}
          onChange={ownerStatementChange}
          placeholder={copy.statementPrompt}
          rows={2}
          value={repository.ownerStatement}
        />
      </label>
      <section className="p5-contribution__suggestion px-panel px-panel--inset">
        <header className="p4-w2__tools">
          {proposal && (
            <h4 id={`guided-proposal-${slugId}`}>
              {repository.confirmedContribution
                ? copy.assertionConfirmed
                : repository.proposalSource === "model"
                  ? copy.proposalHeading
                  : copy.manualProposalHeading}
            </h4>
          )}
          <button
            className="px-button px-button--secondary"
            aria-describedby={describedBy}
            disabled={suggestDisabled}
            onClick={() => onSuggestContribution(repository.metadata.slug)}
            type="button"
          >
            {contributionPendingSlug === repository.metadata.slug
              ? copy.suggesting
              : repository.newAnalysisAvailable
                ? copyFor(
                    locale,
                    "更新建議並重新確認",
                    "Update suggestion and review again",
                  )
                : copy.suggest}
          </button>
          {disabledReason(suggestReason, `guided-suggest-reason-${slugId}`)}
        </header>

        {failure && (
          <div
            className="guided-onboarding__error p5-contribution__failure"
            id={`guided-suggest-failure-${slugId}`}
            role={announceFailure ? "alert" : undefined}
          >
            <p>{contributionFailureMessage(locale, failure)}</p>
            {modelLabel && <p>{modelLabel}</p>}
          </div>
        )}
        {repository.newAnalysisAvailable && (
          <p role="status">
            {copyFor(
              locale,
              "有新的分析可用。已確認文字會保留，按更新後再確認。",
              "New analysis is available. Your confirmed text is kept. Review and confirm after updating.",
            )}
          </p>
        )}
        {!proposal && !repository.confirmedContribution && (
          <>
            <p id={`guided-manual-help-${slugId}`}>{copy.manualEntryHelp}</p>
            <button
              className="px-button px-button--secondary"
              aria-describedby={`guided-manual-help-${slugId}`}
              disabled={busy || statementMissing}
              onClick={() =>
                onAction({
                  type: "BEGIN_MANUAL_CONTRIBUTION",
                  slug: repository.metadata.slug,
                })
              }
              type="button"
            >
              {copy.manualEntry}
            </button>
          </>
        )}

        {repository.confirmedContribution && (
          <>
            <p className="guided-onboarding__confirmed">
              {copy.assertionConfirmed}
            </p>
            <button
              className="px-button px-button--secondary"
              disabled={busy}
              onClick={() =>
                onAction({
                  type: "EDIT_CONFIRMED_CONTRIBUTION",
                  slug: repository.metadata.slug,
                })
              }
              type="button"
            >
              {copy.editConfirmed}
            </button>
          </>
        )}

        {proposal && (
          <section
            aria-labelledby={`guided-proposal-${slugId}`}
            className="guided-onboarding__proposal"
            data-evidence-class="OWNER_ASSERTION"
            data-confirmed={repository.confirmedContribution ? "true" : "false"}
          >
            <section
              aria-labelledby={`guided-proposed-assertions-${slugId}`}
              className="guided-onboarding__evidence guided-onboarding__evidence--proposed-assertions"
            >
              <h5
                className="visually-hidden"
                id={`guided-proposed-assertions-${slugId}`}
              >
                {proposalLocked
                  ? copy.confirmed
                  : copy.proposedAssertionsHeading}
              </h5>
              <div className="p4-w2__fields">
                {supported.map((proposalLocale) => (
                  <label
                    htmlFor={`guided-role-${slugId}-${proposalLocale}`}
                    key={`role-${proposalLocale}`}
                    lang={proposalLocale}
                  >
                    {copy.roleLabel} ({endonym(proposalLocale)})
                    <input
                      className="px-field"
                      disabled={busy || proposalLocked}
                      id={`guided-role-${slugId}-${proposalLocale}`}
                      onChange={(event) =>
                        editField(
                          proposal,
                          "role",
                          proposalLocale,
                          event.target.value,
                        )
                      }
                      value={localized(proposal.role, proposalLocale)}
                    />
                  </label>
                ))}
                {!proposalLocked && translateButton(proposal, "role")}
                {supported.map((proposalLocale) => (
                  <label
                    htmlFor={`guided-summary-${slugId}-${proposalLocale}`}
                    key={`summary-${proposalLocale}`}
                    lang={proposalLocale}
                  >
                    {copy.summaryLabel} ({endonym(proposalLocale)})
                    <textarea
                      className="px-field"
                      disabled={busy || proposalLocked}
                      id={`guided-summary-${slugId}-${proposalLocale}`}
                      onChange={(event) =>
                        editField(
                          proposal,
                          "summary",
                          proposalLocale,
                          event.target.value,
                        )
                      }
                      rows={3}
                      value={localized(proposal.summary, proposalLocale)}
                    />
                  </label>
                ))}
                {!proposalLocked &&
                  translateButton(
                    proposal,
                    "summary",
                    `guided-translate-role-${slugId}`,
                  )}
                <label htmlFor={`guided-tags-${slugId}`}>
                  {copy.tagsLabel}
                  <textarea
                    className="px-field"
                    disabled={busy || proposalLocked}
                    id={`guided-tags-${slugId}`}
                    aria-describedby={`guided-tags-help-${slugId}`}
                    aria-invalid={proposalInvalidTags || undefined}
                    onChange={(event) =>
                      proposalChange({
                        ...proposal,
                        tags: event.target.value.split(/\r?\n/),
                      })
                    }
                    onBlur={(event) =>
                      proposalChange({
                        ...proposal,
                        tags: event.target.value
                          .split(/\r?\n/)
                          .map((tag) => tag.trim())
                          .filter(Boolean),
                      })
                    }
                    rows={3}
                    value={(proposal.tags ?? []).join("\n")}
                  />
                  <span id={`guided-tags-help-${slugId}`}>{copy.tagsHelp}</span>
                </label>
              </div>
              <fieldset
                className="p5-contribution__claims"
                disabled={busy || proposalLocked}
              >
                <legend id={`guided-claims-heading-${slugId}`}>
                  {copy.claimsHeading}
                </legend>
                <div className="p5-contribution__add">
                  <select
                    className="px-field"
                    aria-labelledby={`guided-claims-heading-${slugId}`}
                    id={`guided-new-claim-kind-${slugId}`}
                    value={newClaimKind}
                    onChange={(event) =>
                      setNewClaimKind(event.target.value as ClaimKind)
                    }
                  >
                    {(
                      [
                        "role",
                        "responsibility",
                        "achievement",
                        "context",
                      ] as const
                    ).map((kind) => (
                      <option key={kind} value={kind}>
                        {copy.claimLabel(kind)}
                      </option>
                    ))}
                  </select>
                  <button
                    className="px-button px-button--secondary"
                    type="button"
                    onClick={() =>
                      proposalChange({
                        ...proposal,
                        claims: [
                          ...proposal.claims,
                          {
                            id: `claim_${crypto.randomUUID().replaceAll("-", "")}`,
                            kind: newClaimKind,
                            statement: localizedFor(supported),
                          },
                        ],
                      })
                    }
                  >
                    {chromeLocale(locale) === "en"
                      ? "Add my statement"
                      : chromeText(locale, "新增自述")}
                  </button>
                </div>
                {proposal.claims.map((claim, index) => (
                  <section
                    className="p5-contribution__claim px-panel px-panel--inset"
                    key={claim.id}
                  >
                    <header className="p4-w2__tools">
                      <span className="px-badge">
                        {copy.claimLabel(claim.kind)}
                      </span>
                      <button
                        className="px-button px-button--quiet"
                        type="button"
                        onClick={() =>
                          proposalChange({
                            ...proposal,
                            claims: proposal.claims.filter(
                              (_, position) => position !== index,
                            ),
                          })
                        }
                      >
                        {chromeLocale(locale) === "en"
                          ? "Remove my statement"
                          : chromeText(locale, "移除自述")}{" "}
                        {index + 1}
                      </button>
                    </header>
                    <div className="p4-w2__fields">
                      {supported.map((proposalLocale) => (
                        <label
                          htmlFor={`guided-claim-${slugId}-${index}-${proposalLocale}`}
                          key={`${claim.id}-${proposalLocale}`}
                          lang={proposalLocale}
                        >
                          {copy.claimLabel(claim.kind)} (
                          {endonym(proposalLocale)})
                          <textarea
                            className="px-field"
                            id={`guided-claim-${slugId}-${index}-${proposalLocale}`}
                            onChange={(event) =>
                              proposalChange(
                                updateClaim(
                                  proposal,
                                  index,
                                  proposalLocale,
                                  event.target.value,
                                ),
                              )
                            }
                            rows={2}
                            value={localized(claim.statement, proposalLocale)}
                          />
                        </label>
                      ))}
                    </div>
                  </section>
                ))}
              </fieldset>
            </section>
          </section>
        )}
      </section>
      {proposal && !proposalLocked && (
        <>
          <footer className="p4-w2__confirm">
            <div className="guided-onboarding__proposal-actions">
              <button
                aria-describedby={
                  proposalDisabledReason
                    ? `guided-proposal-reason-${slugId}`
                    : undefined
                }
                disabled={Boolean(proposalDisabledReason)}
                className="ux-primary px-button px-button--primary"
                onClick={() => confirmContribution(proposal)}
                type="button"
              >
                {copy.accept}
              </button>
              <details className="p4-w2__info">
                <summary>
                  <span aria-hidden="true" className="p4-w2__actions-icon">
                    ⋯
                  </span>
                  <span className="p4-w2__actions-text">{copy.p4Actions}</span>
                </summary>
                {repository.previousContribution && (
                  <button
                    className="px-button px-button--secondary"
                    disabled={busy}
                    onClick={() =>
                      onAction({
                        type: "RESTORE_PREVIOUS_CONTRIBUTION",
                        slug: repository.metadata.slug,
                      })
                    }
                    type="button"
                  >
                    {copy.restorePrevious}
                  </button>
                )}
                <button
                  className="px-button px-button--secondary"
                  disabled={busy}
                  onClick={() =>
                    onAction({
                      type: "REJECT_CONTRIBUTION",
                      slug: repository.metadata.slug,
                    })
                  }
                  type="button"
                >
                  {copy.reject}
                </button>
              </details>
            </div>
            {disabledReason(
              proposalDisabledReason,
              `guided-proposal-reason-${slugId}`,
            )}
          </footer>
        </>
      )}
      {!proposal && !repository.confirmedContribution && (
        <p>{copy.proposalRequired}</p>
      )}
    </article>
  );
}

function IntroStep({
  state,
  copy,
  busy,
  onAction,
}: {
  state: GuidedOnboardingState;
  copy: Copy;
  busy: boolean;
  onAction: GuidedOnboardingViewProps["onAction"];
}) {
  return (
    <section
      aria-labelledby="guided-intro-heading"
      className="guided-onboarding__step p4-w1-intro px-panel"
    >
      <h2 id="guided-intro-heading">{copy.introTitle}</h2>
      <p>{copy.introBody}</p>
      <div className="p4-w1-intro__route">
        <button
          className="px-button px-button--primary"
          aria-describedby="guided-start-ai-help"
          disabled={busy}
          onClick={() => onAction({ type: "START_AI" })}
          type="button"
        >
          {copy.startAi}
        </button>
        <p id="guided-start-ai-help">{copy.startAiHelp}</p>
      </div>
      <div className="p4-w1-intro__route">
        <button
          className="px-button px-button--secondary"
          aria-describedby="guided-start-manual-help"
          disabled={busy}
          onClick={() => onAction({ type: "START_MANUAL" })}
          type="button"
        >
          {copy.startManual}
        </button>
        <p id="guided-start-manual-help">{copy.startManualHelp}</p>
      </div>
      {disabledReason(busy ? copy.disabledBusy : null, "guided-start-reason")}
      <details>
        <summary>{copy.outcome}</summary>
        <ul>
          {copy.outcomeItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
      <button
        className="guided-onboarding__advanced-link px-button px-button--quiet"
        disabled={busy}
        onClick={() => onAction({ type: "SET_MODE", mode: "advanced" })}
        type="button"
      >
        {copy.advanced}
      </button>
      <p>{copy.advancedDescription}</p>
      {state.rawYamlHasUnmappedChanges && (
        <p role="alert">{copy.rawYamlWarning}</p>
      )}
    </section>
  );
}

function ModelsStep({
  copy,
  busy,
  modelSetupView,
  modelSetupReturn,
  onAction,
}: {
  copy: Copy;
  busy: boolean;
  modelSetupView?: ReactNode;
  modelSetupReturn?: boolean;
  onAction: GuidedOnboardingViewProps["onAction"];
}) {
  return (
    <section
      aria-labelledby="guided-models-heading"
      className="guided-onboarding__step guided-onboarding__step--models"
    >
      <h2 className="visually-hidden" id="guided-models-heading">
        {copy.modelsHeading}
      </h2>
      {modelSetupReturn && (
        <div className="guided-onboarding__models-intro">
          <p>{copy.modelReturnHelp}</p>
          <button
            className="px-button px-button--quiet"
            disabled={busy}
            onClick={() => onAction({ type: "START_MANUAL" })}
            type="button"
          >
            {copy.returnWithoutSetup}
          </button>
        </div>
      )}
      {modelSetupView ?? <p>{copy.providerUnknown}</p>}
    </section>
  );
}

/** One line naming the current site languages; opens to change them. */
function SiteLanguagesLine({
  className,
  locale,
  state,
  disabled,
  onAction,
}: {
  className: string;
  locale: Locale;
  state: GuidedOnboardingState;
  disabled: boolean;
  onAction: GuidedOnboardingViewProps["onAction"];
}) {
  return (
    <details className={className}>
      <summary>
        {copyFor(locale, "網站語言：", "Site languages: ")}
        {state.locales.supported.map(endonym).join(copyFor(locale, "、", ", "))}
      </summary>
      <SiteLanguages
        locale={locale}
        state={state}
        disabled={disabled}
        onChange={(locales) => onAction({ type: "SET_LOCALES", locales })}
      />
    </details>
  );
}

function RepositoriesStep({
  locale,
  state,
  copy,
  busy,
  onAction,
  onDiscover,
  onResolve,
}: {
  locale: Locale;
  state: GuidedOnboardingState;
  copy: Copy;
  busy: boolean;
  onAction: GuidedOnboardingViewProps["onAction"];
  onDiscover: GuidedOnboardingViewProps["onDiscover"];
  onResolve: GuidedOnboardingViewProps["onResolve"];
}) {
  const [search, setSearch] = useState("");
  const [accountInput, setAccountInput] = useState(state.githubAccount);
  const selectedCount = selectedRepositories(state).length;
  const alreadyAnalyzed =
    state.route === "ai" && selectionAlreadyAnalyzed(state);
  const showAnalyzeNote = state.route === "ai" && !alreadyAnalyzed;
  const accountMissing = accountInput.trim().length === 0;
  const normalizedAccount = normalizeGithubAccount(accountInput);
  const accountInvalid = !accountMissing && normalizedAccount === null;
  const discoveryFinished =
    state.discoveryPage > 0 &&
    (state.discoveryPage >= 5 || !state.discoveryHasMore);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleRepositories = normalizedSearch
    ? state.repositories.filter((repository) =>
        [
          repository.metadata.name,
          repository.metadata.slug,
          repository.metadata.description ?? "",
          repository.metadata.primary_language ?? "",
        ].some((value) => value.toLowerCase().includes(normalizedSearch)),
      )
    : state.repositories;
  const discoverReason = busy
    ? copy.disabledBusy
    : state.selectionConfirmed
      ? copy.disabledSelectionConfirmed
      : discoveryFinished
        ? copy.discoveryComplete
        : accountInvalid
          ? copy.invalidAccount
          : accountMissing
            ? copy.disabledNeedsAccount
            : null;
  const selectionReason = busy
    ? copy.disabledBusy
    : accountInvalid
      ? copy.invalidAccount
      : selectedCount === 0
        ? copy.disabledNoSelection
        : state.selectionConfirmed
          ? copy.disabledSelectionConfirmed
          : null;
  const selectionDescribedBy =
    [
      selectionReason ? "guided-selection-reason" : null,
      showAnalyzeNote ? "guided-selection-note" : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  function resolve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const repository = String(form.get("repository") ?? "").trim();
    const refValue = String(form.get("ref") ?? "").trim();
    if (repository) onResolve(repository, refValue || null);
  }

  function discover() {
    const account = normalizeGithubAccount(accountInput);
    if (account === null) return;
    onAction({ type: "SET_ACCOUNT", account });
    setAccountInput(account);
    onDiscover(account, state.discoveryPage + 1);
  }

  return (
    <section
      aria-labelledby="guided-repositories-heading"
      className="guided-onboarding__step p4-w1-repositories px-panel"
    >
      <h2 id="guided-repositories-heading">{copy.accountHeading}</h2>
      <details className="p4-w1-sources" open={state.repositories.length === 0}>
        <summary>{copy.sourcesSummary}</summary>
        <div className="p4-w1-discovery">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              discover();
            }}
          >
            <label htmlFor="guided-github-account">{copy.accountLabel}</label>
            <input
              aria-describedby="guided-account-help guided-account-error"
              aria-invalid={accountInvalid || undefined}
              disabled={state.selectionConfirmed || busy}
              id="guided-github-account"
              onChange={(event) => setAccountInput(event.target.value)}
              onBlur={() => {
                if (!accountInput.trim())
                  onAction({ type: "SET_ACCOUNT", account: "" });
                if (normalizedAccount !== null) {
                  setAccountInput(normalizedAccount);
                  onAction({ type: "SET_ACCOUNT", account: normalizedAccount });
                }
              }}
              value={accountInput}
            />
            <p id="guided-account-help">{copy.accountHelp}</p>
            <p
              id="guided-account-error"
              role={accountInvalid ? "alert" : undefined}
            >
              {accountInvalid ? copy.invalidAccount : ""}
            </p>
            <button
              className="px-button px-button--secondary"
              aria-describedby={
                discoverReason ? "guided-discover-reason" : undefined
              }
              disabled={Boolean(discoverReason)}
              type="submit"
            >
              {state.discoveryPage > 0 ? copy.discoverAgain : copy.discover}
            </button>
            {disabledReason(discoverReason, "guided-discover-reason")}
          </form>
        </div>
        <details className="p4-w1-manual">
          <summary>{copy.manualHeading}</summary>
          <form aria-labelledby="guided-manual-heading" onSubmit={resolve}>
            <h3 className="visually-hidden" id="guided-manual-heading">
              {copy.manualHeading}
            </h3>
            <label htmlFor="guided-manual-repository">
              {copy.repositoryLabel}
            </label>
            <input
              aria-describedby="guided-manual-help"
              disabled={state.selectionConfirmed || busy}
              id="guided-manual-repository"
              name="repository"
              required
            />
            <p id="guided-manual-help">{copy.repositoryHelp}</p>
            <label htmlFor="guided-manual-ref">
              {copy.refLabel} ({copy.refOptional})
            </label>
            <input
              disabled={state.selectionConfirmed || busy}
              id="guided-manual-ref"
              name="ref"
            />
            <button
              className="px-button px-button--secondary"
              disabled={state.selectionConfirmed || busy}
              type="submit"
            >
              {copy.resolve}
            </button>
          </form>
        </details>
      </details>

      <SiteLanguagesLine
        className="p4-w1-sources"
        locale={locale}
        state={state}
        disabled={state.selectionConfirmed || busy}
        onAction={onAction}
      />
      <section aria-labelledby="guided-repository-list-heading">
        <h3 className="visually-hidden" id="guided-repository-list-heading">
          {copy.repositoryHeading}
        </h3>
        <p>{copy.repositoryCount(selectedCount, state.repositories.length)}</p>
        <p className="visually-hidden">{copy.repositoryDescription}</p>
        <label htmlFor="guided-repository-search">{copy.searchLabel}</label>
        <input
          id="guided-repository-search"
          onChange={(event) => setSearch(event.target.value)}
          value={search}
        />
        {state.repositories.length > 0 ? (
          <ul aria-live="polite">
            {visibleRepositories.map((repository) => (
              <RepositoryRow
                busy={busy}
                copy={copy}
                key={repository.metadata.slug}
                onAction={onAction}
                repository={repository}
                state={state}
              />
            ))}
            {visibleRepositories.length === 0 && <li>{copy.noMatches}</li>}
          </ul>
        ) : (
          <p>{copy.noRepositories}</p>
        )}
      </section>
      <footer
        className="p4-w1-confirm"
        data-has-selection={selectedCount > 0 ? "true" : undefined}
      >
        <button
          className="px-button px-button--primary"
          aria-describedby={selectionDescribedBy}
          disabled={Boolean(selectionReason)}
          onClick={() => onAction({ type: "CONFIRM_SELECTION" })}
          type="button"
        >
          {state.route === "manual"
            ? copy.confirmManualSelection
            : alreadyAnalyzed
              ? copy.continueUnchanged
              : copy.analyzeSelected(selectedCount)}
        </button>
        {showAnalyzeNote && (
          <p className="px-meta" id="guided-selection-note">
            {copy.analyzeSelectedNote}
          </p>
        )}
        {disabledReason(selectionReason, "guided-selection-reason")}
      </footer>
    </section>
  );
}

function AnalysisModelStatusPanel({
  status,
  pending,
  copy,
  busy,
  onRefresh,
}: {
  status: GuidedOnboardingViewProps["analysisSelection"];
  pending: boolean;
  copy: Copy;
  busy: boolean;
  onRefresh: GuidedOnboardingViewProps["onRefreshAnalysisSelection"];
}) {
  const notSelected =
    status &&
    (status.selection.generation === 0 ||
      (!status.selection.chat_profile_id &&
        !status.selection.embedding_profile_id));
  const message = pending
    ? copy.checkingProvider
    : notSelected
      ? copy.modelsNotSelected
      : status
        ? (copy.modelReasons[status.reason] ?? copy.providerUnknown)
        : copy.providerUnknown;

  return (
    <div
      aria-labelledby="guided-provider-heading"
      className="guided-onboarding__provider-status p4-w1-model-status"
      role="group"
    >
      <div>
        <h3 id="guided-provider-heading">{copy.providerHeading}</h3>
        <button
          className="px-button px-button--secondary"
          disabled={busy || pending}
          onClick={onRefresh}
          type="button"
        >
          {copy.refreshProvider}
        </button>
      </div>
      <div aria-live="polite" role="status">
        {!pending && !notSelected && status?.eligible ? (
          <dl>
            <dt>{copy.chatModel}</dt>
            <dd>
              <span>{withoutModelDigest(status.chat.model_id ?? "")}</span>
              <span className="px-badge">{copy.modelTested}</span>
            </dd>
            <dt>{copy.searchModel}</dt>
            <dd>
              <span>{withoutModelDigest(status.embedding.model_id ?? "")}</span>
              <span className="px-badge">{copy.modelTested}</span>
            </dd>
          </dl>
        ) : (
          <p>{message}</p>
        )}
      </div>
    </div>
  );
}

function AnalysisStep({
  state,
  copy,
  locale,
  busy,
  analysisSelection,
  analysisSelectionPending,
  batchAnalysisView,
  analysisCleanup,
  analysisRunTimes,
  batchAnalysisTerminal = false,
  batchAnalysisActive,
  batchStatus,
  batchCreatePending = false,
  batchPreflight,
  batchActions,
  completedSingleAnalysisSlug,
  onAction,
  onAnalyze,
  onCreateBatch,
  onRefreshAnalysisSelection,
}: {
  state: GuidedOnboardingState;
  copy: Copy;
  locale: Locale;
  busy: boolean;
  analysisSelection: GuidedOnboardingViewProps["analysisSelection"];
  analysisSelectionPending: boolean;
  batchAnalysisView?: ReactNode;
  analysisCleanup?: ReactNode;
  analysisRunTimes?: ReadonlyMap<string, AnalysisRunTime>;
  batchAnalysisTerminal?: boolean;
  batchAnalysisActive?: boolean;
  batchStatus?: GuidedOnboardingViewProps["batchStatus"];
  batchCreatePending?: boolean;
  batchPreflight?: GuidedOnboardingViewProps["batchPreflight"];
  batchActions?: GuidedOnboardingViewProps["batchActions"];
  completedSingleAnalysisSlug?: string | null;
  onAction: GuidedOnboardingViewProps["onAction"];
  onAnalyze: GuidedOnboardingViewProps["onAnalyze"];
  onCreateBatch?: GuidedOnboardingViewProps["onCreateBatch"];
  onRefreshAnalysisSelection: GuidedOnboardingViewProps["onRefreshAnalysisSelection"];
}) {
  const hasBatchAnalysis = batchAnalysisView !== undefined;
  const hasActiveBatch =
    batchAnalysisActive ?? (hasBatchAnalysis && !batchAnalysisTerminal);
  const modelsReady =
    !analysisSelectionPending && Boolean(analysisSelection?.eligible);
  const idleMessage = !state.selectionConfirmed
    ? copyFor(
        locale,
        "這個專案還沒分析。",
        "This project hasn’t been analyzed yet.",
      )
    : hasActiveBatch
      ? copyFor(
          locale,
          "這個專案還沒分析。請查看上方的進度。",
          "This project hasn’t been analyzed yet. Check the progress above.",
        )
      : chromeLocale(locale) === "zh-TW"
        ? adminTemplate(locale)`這個專案還沒分析。按「${copy.analyze}」開始。`
        : `This project hasn’t been analyzed yet. Select “${copy.analyze}” to start.`;
  const repositories = selectedRepositories(state);
  const completedSingleAnalysis = repositories.find(
    (repository) =>
      repository.metadata.slug === completedSingleAnalysisSlug &&
      analysisReady(repository),
  );
  const singleAnalysisLabel = copyFor(
    locale,
    "單一專案分析結果",
    "Single-project analysis result",
  );
  const singleAnalysisResult = completedSingleAnalysis && (
    <p>
      {completedSingleAnalysis.metadata.slug} · {copy.analyzed}
    </p>
  );
  const hasRunning = repositories.some(
    (repository) => repository.analysisStatus === "running",
  );
  const allTerminal =
    repositories.length > 0 &&
    repositories.every(
      (repository) =>
        repository.analysisStatus === "complete" ||
        repository.analysisStatus === "unavailable",
    );
  const busyReasonId = "guided-analysis-busy";
  const continueReason =
    !busy && (hasActiveBatch || hasRunning)
      ? copy.disabledAnalysisRunning
      : null;
  const batchActionsBlocked =
    Boolean(batchActions?.pending) ||
    batchActions?.error?.code === "ANALYSIS_RESULT_UNKNOWN";
  const preflightExpired =
    batchPreflight?.status === "failed" &&
    batchPreflight.error.code === "ANALYSIS_PLAN_STALE";
  // One action per project, shown on that project's own row so the pinned
  // bar keeps a fixed height however many projects were selected.
  const analyzeAction = (repository: GuidedRepository) => {
    const slugId = repository.metadata.slug.replace(/[^a-zA-Z0-9_-]/g, "-");
    const disabledMessage = busy
      ? null
      : !repository.selected
        ? copy.disabledNoSelection
        : analysisButtonReason(repository, state, copy);
    const disabled =
      busy ||
      hasActiveBatch ||
      batchCreatePending ||
      batchActionsBlocked ||
      disabledMessage !== null;

    return {
      button: (
        <button
          aria-describedby={
            busy
              ? busyReasonId
              : disabledMessage
                ? `guided-analysis-reason-${slugId}`
                : undefined
          }
          className="px-button px-button--secondary"
          disabled={disabled}
          onClick={(event) => {
            focusAnalysisStatus(event.currentTarget);
            onAnalyze(repository.metadata.slug);
          }}
          type="button"
        >
          {repository.analysisStatus === "running"
            ? copy.analyzing
            : repository.analysisStatus === "complete" ||
                repository.analysisStatus === "unavailable"
              ? copy.retryAnalysis
              : copy.analyze}
        </button>
      ),
      reason: disabledReason(
        disabledMessage ?? null,
        `guided-analysis-reason-${slugId}`,
      ),
    };
  };
  const batchStartReason = busy
    ? null
    : hasActiveBatch
      ? copy.disabledAnalysisRunning
      : batchActions?.pending
        ? copy.batchActionPending
        : batchActions?.error?.code === "ANALYSIS_RESULT_UNKNOWN"
          ? copy.batchStatusUnknown
          : batchCreatePending
            ? batchPreflight?.status === "loading"
              ? copy.batchPreflightLoading
              : copy.batchCreationPending
            : batchPreflight?.status === "loading"
              ? copy.batchPreflightLoading
              : null;
  const batchStartNotice =
    batchStartReason ??
    (busy
      ? null
      : preflightExpired
        ? copy.batchPreflightExpired
        : batchPreflight?.status === "failed"
          ? copy.batchPreflightFailed
          : batchPreflight?.status === "blocked"
            ? copy.batchPreflightBlocked
            : null);
  const startBatchAction = onCreateBatch && !hasActiveBatch && (
    <div className="guided-onboarding__analysis-action">
      <button
        className={
          batchAnalysisTerminal || allTerminal
            ? "px-button px-button--secondary"
            : "px-button px-button--primary"
        }
        aria-busy={batchCreatePending || undefined}
        aria-describedby={
          busy
            ? busyReasonId
            : batchStartNotice
              ? "guided-batch-create-reason"
              : undefined
        }
        disabled={busy || batchStartReason !== null}
        onClick={onCreateBatch}
        type="button"
      >
        {batchCreatePending
          ? copy.batchCreationPending
          : batchAnalysisTerminal || allTerminal
            ? copy.createBatchAgain
            : copy.createBatch}
      </button>
      {batchStartNotice && (
        <p
          className="guided-onboarding__disabled-reason"
          id="guided-batch-create-reason"
          role="status"
          aria-live="polite"
        >
          {batchStartNotice}
        </p>
      )}
    </div>
  );
  const modelStatusPanel = (
    <AnalysisModelStatusPanel
      busy={busy}
      copy={copy}
      onRefresh={onRefreshAnalysisSelection}
      pending={analysisSelectionPending}
      status={analysisSelection}
    />
  );
  const cleanupNote = copyFor(
    locale,
    "只清除清單中已被取代的舊紀錄，不影響分析是否沿用舊結果。",
    "Only removes replaced records from the list. It does not change whether earlier results are reused.",
  );
  const headingText = hasActiveBatch
    ? activeAnalysisHeading(batchStatus, repositories.length, locale)
    : allTerminal && repositories.some(analysisReady)
      ? copy.analysisResultsHeading
      : copy.analysisHeading;

  return (
    <section
      aria-labelledby="guided-analysis-heading"
      className="guided-onboarding__step guided-analysis px-panel"
    >
      <h2 id="guided-analysis-heading">{headingText}</h2>
      {hasBatchAnalysis ? (
        <>
          {batchAnalysisTerminal && (
            <BatchAnalysisResults
              copy={copy}
              locale={locale}
              repositories={repositories}
              busy={busy || hasActiveBatch || batchActionsBlocked}
              actionError={batchActions?.error}
              idleMessage={idleMessage}
              onAnalyze={onAnalyze}
              analyzeAction={analyzeAction}
              analysisRunTimes={analysisRunTimes}
            />
          )}
          {!hasActiveBatch &&
            !batchAnalysisTerminal &&
            !modelsReady &&
            modelStatusPanel}
          {batchAnalysisView}
          {!hasActiveBatch && !batchAnalysisTerminal && (
            <BatchAnalysisResults
              copy={copy}
              locale={locale}
              repositories={repositories}
              busy={busy || batchActionsBlocked}
              actionError={batchActions?.error}
              idleMessage={idleMessage}
              onAnalyze={onAnalyze}
              analyzeAction={analyzeAction}
              analysisRunTimes={analysisRunTimes}
            />
          )}
          {singleAnalysisResult && (
            <details className="p4-w1-diagnostics">
              <summary>{singleAnalysisLabel}</summary>
              {singleAnalysisResult}
            </details>
          )}
        </>
      ) : (
        <>
          {!modelsReady && modelStatusPanel}
          {batchActions?.error && !batchActions.error.slug && (
            <p className="guided-onboarding__error" role="alert">
              {operationErrorMessage(batchActions.error, locale)}
            </p>
          )}
          {repositories.length > 0 ? (
            <ul className="guided-analysis__repositories">
              {repositories.map((repository) => {
                const action = analyzeAction(repository);
                return (
                  <li
                    className="guided-analysis__repository"
                    data-analysis-result={repository.metadata.slug}
                    key={repository.metadata.slug}
                  >
                    <div className="guided-analysis__repository-row">
                      <AnalysisRepositoryHeading repository={repository} />
                      {action.button}
                    </div>
                    <AnalysisRunTimeLine
                      repository={repository}
                      runTime={analysisRunTimes?.get(repository.metadata.slug)}
                      locale={locale}
                    />
                    <AnalysisStatusLine
                      repository={repository}
                      copy={copy}
                      locale={locale}
                      error={batchActions?.error}
                      idleMessage={idleMessage}
                    />
                    {analysisReady(repository) && (
                      <EvidenceGroups
                        heading={false}
                        copy={copy}
                        locale={locale}
                        repository={repository}
                      />
                    )}
                    {action.reason}
                  </li>
                );
              })}
            </ul>
          ) : !state.selectionConfirmed ? (
            <p>{copy.analysisRequired}</p>
          ) : null}
          {(modelsReady || singleAnalysisResult || analysisCleanup) && (
            <details className="p4-w1-diagnostics">
              <summary>{copy.detailsHeading}</summary>
              {modelsReady && modelStatusPanel}
              {singleAnalysisResult && (
                <section aria-label={singleAnalysisLabel}>
                  <h3>{singleAnalysisLabel}</h3>
                  {singleAnalysisResult}
                </section>
              )}
              {analysisCleanup && (
                <div>
                  {analysisCleanup}
                  <p>{cleanupNote}</p>
                </div>
              )}
            </details>
          )}
        </>
      )}
      {!hasActiveBatch && (
        <footer className="guided-analysis__actions">
          <p
            className={
              busy ? "guided-onboarding__disabled-reason" : "visually-hidden"
            }
            id={busyReasonId}
            role="status"
          >
            {busy && copy.disabledBusy}
          </p>
          {hasBatchAnalysis && startBatchAction}
          {!hasBatchAnalysis && onCreateBatch && repositories.length > 0 && (
            <button
              aria-busy={batchCreatePending || undefined}
              aria-describedby={busy ? busyReasonId : undefined}
              className={
                allTerminal
                  ? "px-button px-button--secondary"
                  : "px-button px-button--primary"
              }
              disabled={busy || batchCreatePending || hasActiveBatch}
              onClick={onCreateBatch}
              type="button"
            >
              {batchCreatePending
                ? copy.batchCreationPending
                : allTerminal
                  ? copy.createBatchAgain
                  : copy.createBatch}
            </button>
          )}
          <button
            aria-describedby={
              busy
                ? busyReasonId
                : continueReason
                  ? "guided-analysis-continue-reason"
                  : undefined
            }
            disabled={busy || Boolean(continueReason)}
            onClick={() => onAction({ type: "CONTINUE_TO_CONTRIBUTIONS" })}
            className={
              allTerminal || batchAnalysisTerminal
                ? "px-button px-button--primary"
                : "px-button px-button--secondary"
            }
            type="button"
          >
            {allTerminal || batchAnalysisTerminal
              ? copy.continueContributions
              : copy.continueManually}
          </button>
          {disabledReason(continueReason, "guided-analysis-continue-reason")}
        </footer>
      )}
    </section>
  );
}

function SharedContributionTools({
  copy,
  busy,
  emptyCount,
  suggestCount,
  batch,
  text,
  locales,
  roles,
  modelReason,
  onAction,
  onSuggestAll,
}: {
  modelReason: string | null;
  copy: Copy;
  busy: boolean;
  emptyCount: number;
  suggestCount: number;
  batch?: GuidedOnboardingViewProps["contributionBatch"];
  text: string;
  locales: readonly Locale[];
  roles: GuidedOnboardingState["sharedRole"];
  onAction: GuidedOnboardingViewProps["onAction"];
  onSuggestAll?: () => void;
}) {
  const reason = busy
    ? copy.disabledBusy
    : emptyCount === 0
      ? copy.defaultStatementNoEmpty
      : !text.trim()
        ? copy.defaultStatementNeedsText
        : null;
  const suggestReason = busy
    ? copy.disabledBusy
    : (modelReason ?? (suggestCount === 0 ? copy.generateAllNone : null));
  return (
    <section className="p5-contributions__default px-panel px-panel--inset">
      <label htmlFor="guided-default-statement">
        {copy.defaultStatementLabel}
      </label>
      <p className="px-meta" id="guided-default-statement-prompt">
        {copy.statementPrompt}
      </p>
      <textarea
        className="px-field"
        aria-describedby="guided-default-statement-prompt guided-default-statement-help"
        disabled={busy}
        id="guided-default-statement"
        placeholder={copy.statementPrompt}
        onChange={(event) =>
          onAction({
            type: "SET_SHARED_STATEMENT",
            statement: event.target.value,
          })
        }
        rows={2}
        value={text}
      />
      <p id="guided-default-statement-help">{copy.defaultStatementHelp}</p>
      <button
        className="px-button px-button--secondary"
        aria-describedby={
          reason ? "guided-default-statement-reason" : undefined
        }
        disabled={Boolean(reason)}
        onClick={() =>
          onAction({ type: "APPLY_DEFAULT_OWNER_STATEMENT", statement: text })
        }
        type="button"
      >
        {copy.defaultStatementApply}
      </button>
      {disabledReason(reason, "guided-default-statement-reason")}
      {onSuggestAll && (
        <>
          <div className="p4-w2__fields">
            {locales.map((tag) => (
              <label htmlFor={`guided-shared-role-${tag}`} key={tag} lang={tag}>
                {copy.sharedRoleLabel} ({endonym(tag)})
                <input
                  aria-describedby="guided-shared-role-help"
                  className="px-field"
                  disabled={busy}
                  id={`guided-shared-role-${tag}`}
                  onChange={(event) =>
                    onAction({
                      type: "SET_SHARED_ROLE",
                      locale: tag,
                      role: event.target.value,
                    })
                  }
                  value={roles[tag] ?? ""}
                />
              </label>
            ))}
          </div>
          <p id="guided-shared-role-help">{copy.sharedRoleHelp}</p>
          <p id="guided-generate-all-help">{copy.generateAllHelp}</p>
          <button
            className="px-button px-button--secondary"
            aria-describedby={
              suggestReason
                ? "guided-generate-all-reason guided-generate-all-help"
                : "guided-generate-all-help"
            }
            disabled={Boolean(suggestReason)}
            onClick={onSuggestAll}
            type="button"
          >
            {batch
              ? copy.generateAllProgress(batch.done + 1, batch.total) +
                (batch.retry ? copy.generateAllRetry(batch.retry) : "")
              : copy.generateAll}
          </button>
          {disabledReason(suggestReason, "guided-generate-all-reason")}
        </>
      )}
    </section>
  );
}

function ContributionsStep({
  locale,
  state,
  copy,
  busy,
  contributionPendingSlug,
  contributionBatch,
  contributionFeedback,
  contributionModelLabel,
  modelReason,
  translate,
  onAction,
  onSuggestContribution,
  onSuggestAllContributions,
}: {
  locale: Locale;
  state: GuidedOnboardingState;
  copy: Copy;
  busy: boolean;
  contributionPendingSlug?: string | null;
  contributionBatch?: GuidedOnboardingViewProps["contributionBatch"];
  contributionFeedback?: GuidedOnboardingViewProps["contributionFeedback"];
  contributionModelLabel?: GuidedOnboardingViewProps["contributionModelLabel"];
  modelReason: string | null;
  translate?: TranslateProfile;
  onAction: GuidedOnboardingViewProps["onAction"];
  onSuggestContribution: GuidedOnboardingViewProps["onSuggestContribution"];
  onSuggestAllContributions?: () => void;
}) {
  const repositories = selectedRepositories(state);
  const openedFailure = useRef<string | undefined>(undefined);
  const firstRepository = repositories[0];
  const [openSlugs, setOpenSlugs] = useState<ReadonlySet<string>>(() =>
    firstRepository?.confirmedContribution === null
      ? new Set([firstRepository.metadata.slug])
      : new Set(),
  );
  const projectDetailsRefs = useRef(new Map<string, HTMLDetailsElement>());
  const continueButtonRef = useRef<HTMLButtonElement>(null);
  const pendingConfirmSlug = useRef<string | null>(null);
  const [confirmAttempt, setConfirmAttempt] = useState(0);

  useEffect(() => {
    const alertSlug = contributionFeedback?.alertSlug;
    if (!alertSlug || contributionPendingSlug === alertSlug) {
      openedFailure.current = undefined;
      return;
    }
    if (openedFailure.current === alertSlug) return;
    openedFailure.current = alertSlug;
    const element = projectDetailsRefs.current.get(alertSlug);
    if (element) element.open = true;
    setOpenSlugs((current) =>
      current.has(alertSlug) ? current : new Set(current).add(alertSlug),
    );
  }, [contributionFeedback?.alertSlug, contributionPendingSlug]);

  useEffect(() => {
    const confirmedSlug = pendingConfirmSlug.current;
    if (!confirmedSlug) return;
    pendingConfirmSlug.current = null;
    const confirmedIndex = repositories.findIndex(
      (repository) => repository.metadata.slug === confirmedSlug,
    );
    if (
      confirmedIndex < 0 ||
      repositories[confirmedIndex].confirmedContribution === null
    ) {
      return;
    }
    const nextUnconfirmed =
      repositories
        .slice(confirmedIndex + 1)
        .find((repository) => repository.confirmedContribution === null) ??
      repositories
        .slice(0, confirmedIndex)
        .find((repository) => repository.confirmedContribution === null);
    setOpenSlugs((current) => {
      const next = new Set(current);
      next.delete(confirmedSlug);
      if (nextUnconfirmed) next.add(nextUnconfirmed.metadata.slug);
      return next;
    });
    const confirmedEl = projectDetailsRefs.current.get(confirmedSlug);
    if (confirmedEl) confirmedEl.open = false;
    if (nextUnconfirmed) {
      const nextEl = projectDetailsRefs.current.get(
        nextUnconfirmed.metadata.slug,
      );
      if (nextEl) {
        nextEl.open = true;
        const summary = nextEl.querySelector<HTMLElement>(":scope > summary");
        summary?.focus();
        summary?.scrollIntoView?.({ block: "nearest" });
      }
    } else {
      continueButtonRef.current?.focus();
      continueButtonRef.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [repositories, confirmAttempt]);
  const confirmationsComplete =
    repositories.length > 0 &&
    repositories.every(
      (repository) => repository.confirmedContribution !== null,
    );
  const continueReason = busy
    ? copy.disabledBusy
    : !confirmationsComplete
      ? copy.disabledNeedsConfirmation
      : null;
  return (
    <section
      aria-labelledby="guided-contributions-heading"
      className="guided-onboarding__step p4-w2 p4-w2--contributions px-panel px-panel--raised"
    >
      <header className="p4-w2__tools p5-contributions__header">
        <h2 id="guided-contributions-heading">{copy.contributionsHeading}</h2>
        <details className="p4-w2__info px-info">
          <summary>ⓘ {copy.p4Help}</summary>
          <p>{copy.contributionsDescription}</p>
          {repositories.map((repository) => {
            const slugId = repository.metadata.slug.replace(
              /[^a-zA-Z0-9_-]/g,
              "-",
            );
            return (
              <section key={repository.metadata.slug}>
                <h3>{repository.metadata.slug}</h3>
                <p id={`guided-owner-statement-help-${slugId}`}>
                  {copy.ownerStatementHelp}
                </p>
                {repository.proposal && (
                  <>
                    <p>
                      {repository.proposalSource === "model"
                        ? copy.proposalDescription
                        : copy.manualProposalDescription}
                    </p>
                    <p>
                      <strong>{copy.originalStatement}:</strong>{" "}
                      {repository.ownerStatement}
                    </p>
                    {!repository.confirmedContribution && (
                      <p>{copy.proposedAssertionsDescription}</p>
                    )}
                  </>
                )}
              </section>
            );
          })}
        </details>
        <p className="px-meta" role="status">
          {copy.confirmed}:{" "}
          {
            repositories.filter(
              (repository) => repository.confirmedContribution !== null,
            ).length
          }
          /{repositories.length}
        </p>
      </header>
      {repositories.length > 1 && (
        <SharedContributionTools
          batch={contributionBatch}
          busy={busy || Boolean(contributionPendingSlug)}
          copy={copy}
          emptyCount={
            repositories.filter(
              (repository) => !repository.ownerStatement.trim(),
            ).length
          }
          modelReason={modelReason}
          onAction={onAction}
          onSuggestAll={onSuggestAllContributions}
          suggestCount={contributionSuggestionTargets(state).length}
          text={state.sharedStatement}
          locales={state.locales.supported}
          roles={state.sharedRole}
        />
      )}
      {contributionFeedback?.batchStop && (
        <p className="guided-onboarding__error p5-contributions__batch-stop">
          {contributionBatchStopMessage(locale, contributionFeedback.batchStop)}
        </p>
      )}
      {repositories.map((repository) => {
        const slug = repository.metadata.slug;
        const failure = contributionFeedback?.failures.get(slug);
        const announce =
          contributionFeedback?.alertSlug === slug &&
          contributionPendingSlug !== slug;
        return (
          <details
            className="p5-contributions__project px-panel"
            key={slug}
            open={openSlugs.has(slug)}
            onToggle={(event) => {
              const isOpen = event.currentTarget.open;
              setOpenSlugs((current) => {
                if (current.has(slug) === isOpen) return current;
                const next = new Set(current);
                if (isOpen) next.add(slug);
                else next.delete(slug);
                return next;
              });
            }}
            ref={(element) => {
              if (element) {
                projectDetailsRefs.current.set(slug, element);
              } else {
                projectDetailsRefs.current.delete(slug);
              }
            }}
          >
            <summary className="p5-contributions__project-heading">
              <strong>{repository.metadata.slug}</strong>
              <span className="px-badge">
                {repository.confirmedContribution
                  ? copy.confirmed
                  : copy.notConfirmed}
              </span>
              <span className="p5-contributions__chevron" aria-hidden="true">
                ▶
              </span>
              {repository.confirmedContribution && (
                <span>
                  {localized(repository.confirmedContribution.summary, locale)}
                </span>
              )}
              {repository.confirmedContribution && (
                <span>
                  {repository.newAnalysisAvailable
                    ? copyFor(
                        locale,
                        "有新的分析可用",
                        "New analysis available",
                      )
                    : copy.editConfirmed}
                </span>
              )}
            </summary>
            <ContributionEditor
              locale={locale}
              supported={state.locales.supported}
              defaultLocale={state.locales.default}
              busy={busy || Boolean(contributionPendingSlug)}
              contributionPendingSlug={contributionPendingSlug}
              failure={failure}
              announceFailure={announce}
              modelLabel={contributionModelLabel?.(failure?.chat_profile_id)}
              copy={copy}
              key={repository.metadata.slug}
              modelReason={modelReason}
              onAction={onAction}
              onConfirmClick={(confirmedSlug) => {
                pendingConfirmSlug.current = confirmedSlug;
                setConfirmAttempt((count) => count + 1);
              }}
              onSuggestContribution={onSuggestContribution}
              repository={repository}
              translate={translate}
            />
          </details>
        );
      })}
      <footer
        className={confirmationsComplete ? "p4-w2__confirm" : "p4-w2__next"}
      >
        <button
          aria-describedby={
            continueReason ? "guided-contributions-continue-reason" : undefined
          }
          disabled={Boolean(continueReason)}
          onClick={() => onAction({ type: "CONTINUE_TO_PROFILE" })}
          className={`px-button ${confirmationsComplete ? "ux-primary px-button--primary" : "px-button--secondary"}`}
          ref={continueButtonRef}
          type="button"
        >
          {copy.profileHeading}
        </button>
        {disabledReason(continueReason, "guided-contributions-continue-reason")}
      </footer>
    </section>
  );
}

function ProfileStep({
  locale,
  state,
  copy,
  busy,
  onAction,
  onCreateDraft,
  translation,
  modelReason,
}: {
  locale: Locale;
  state: GuidedOnboardingState;
  copy: Copy;
  busy: boolean;
  onAction: GuidedOnboardingViewProps["onAction"];
  onCreateDraft: GuidedOnboardingViewProps["onCreateDraft"];
  translation: ReturnType<typeof useProfileTranslation>;
  modelReason: string | null;
}) {
  const profile = state.profile;
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  const invalidDisplayName =
    touched.has("guided-profile-display-name") && !profile.displayName.trim();
  const invalidGithubLogin =
    touched.has("guided-profile-github-login") && !profile.githubLogin.trim();
  const complete = profileIsComplete(profile, state.locales.supported);
  const incompleteProjects = selectedRepositories(state)
    .filter(
      (repository) =>
        !repository.confirmedContribution ||
        !contributionIsComplete(
          repository.confirmedContribution,
          state.locales.supported,
        ),
    )
    .map((repository) => repository.metadata.slug);
  const missing = [
    {
      id: "guided-profile-display-name",
      label: copy.displayNameLabel,
      value: profile.displayName,
    },
    {
      id: "guided-profile-github-login",
      label: copy.githubLoginLabel,
      value: profile.githubLogin,
    },
    ...PROFILE_FIELDS.filter((field) => field !== "bio").flatMap((field) =>
      profileLanguages(state.locales.supported).map(({ tag }) => ({
        id: `guided-profile-${field}-${tag}`,
        label: `${copy[`${field}Label`]} (${endonym(tag)})`,
        value: localized(profile[field], tag),
      })),
    ),
  ].filter((field) => !field.value.trim());
  const allTranslationItems = emptyProfileTranslationItems(
    profile,
    state.locales.supported,
  );
  const translationItems = modelReason
    ? allTranslationItems.filter((item) =>
        deriveConverter(item.source_locale, item.target_locale),
      )
    : allTranslationItems;
  const translateReason = busy
    ? copy.disabledBusy
    : translation.pending
      ? copy.translatingProfile
      : translationItems.length
        ? null
        : (modelReason ?? copy.nothingToTranslate);
  // The status line below already says "translating"; showing it twice is noise.
  const translateHint = translation.pending ? null : translateReason;
  const incompleteContributionsReason = incompleteProjects.length
    ? copy.incompleteContributions(incompleteProjects)
    : null;
  const footerReason = busy
    ? copy.disabledBusy
    : state.rawYamlHasUnmappedChanges
      ? copy.rawYamlWarning
      : !complete
        ? copy.profileRequired
        : null;
  const confirmationDisabled = Boolean(
    footerReason || incompleteContributionsReason,
  );
  const confirmationDescribedBy =
    [
      incompleteContributionsReason
        ? "guided-profile-incomplete-contributions"
        : null,
      footerReason ? "guided-profile-confirm-reason" : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  function setProfile(next: GuidedProfile) {
    onAction({ type: "SET_PROFILE", profile: next });
  }

  return (
    <section
      aria-labelledby="guided-profile-heading"
      className="guided-onboarding__step p4-w2 p4-w2--profile px-panel px-panel--raised"
    >
      <h2 id="guided-profile-heading">{copy.profileHeading}</h2>
      <CharacterPrompt locale={locale} placement="profile" />
      <SiteLanguagesLine
        className="p4-w2__info"
        locale={locale}
        state={state}
        disabled={busy}
        onAction={onAction}
      />
      <details className="p4-w2__info px-info">
        <summary>ⓘ {copy.p4Help}</summary>
        <p>{copy.profileDescription}</p>
      </details>
      {missing.length > 0 && (
        <details className="p4-w2__info">
          <summary>{copy.profileRequired}</summary>
          <aside
            className="ux-missing-fields"
            aria-label={copy.profileRequired}
          >
            <ul>
              {missing.map((field) => (
                <li key={field.id}>
                  <a
                    href={`#${field.id}`}
                    onClick={(event) => {
                      event.preventDefault();
                      document.getElementById(field.id)?.focus();
                    }}
                  >
                    {field.label}
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        </details>
      )}
      <div
        className="profile-translation__tools"
        aria-busy={translation.pending}
      >
        <button
          className="px-button px-button--secondary"
          aria-disabled={Boolean(translateReason)}
          aria-describedby={
            translateHint ? "guided-profile-translate-reason" : undefined
          }
          type="button"
          onClick={() => {
            if (!translateReason) void translation.fillEmpty();
          }}
        >
          {copy.translateEmpty}
        </button>
        {disabledReason(translateHint, "guided-profile-translate-reason")}
        <p
          className="px-meta"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {translation.errorCode
            ? guidedErrorMessage(locale, translation.errorCode, "profile")
            : translation.pending
              ? copy.translatingProfile
              : translation.status?.kind === "translated"
                ? copy.translationComplete(
                    translation.status.applied,
                    translation.status.discarded,
                  )
                : translation.status?.kind === "reviewed"
                  ? copy.translationReviewed
                  : translation.status?.kind === "restored"
                    ? copy.translationRestored
                    : ""}
        </p>
      </div>
      <div
        className="p4-w2__profile-fields p4-w2__fields"
        onBlur={(event) => {
          const id = event.target.id;
          if (
            event.target instanceof HTMLInputElement ||
            event.target instanceof HTMLTextAreaElement
          ) {
            setTouched((current) =>
              current.has(id) ? current : new Set(current).add(id),
            );
          }
        }}
      >
        <label htmlFor="guided-profile-display-name">
          {copy.displayNameLabel}
          <input
            className="px-field"
            disabled={busy}
            id="guided-profile-display-name"
            aria-invalid={invalidDisplayName || undefined}
            aria-describedby={
              invalidDisplayName
                ? "guided-profile-display-name-required"
                : undefined
            }
            required
            onChange={(event) =>
              setProfile({ ...profile, displayName: event.target.value })
            }
            value={profile.displayName}
          />
          {invalidDisplayName && (
            <span
              className="p4-w2__required"
              id="guided-profile-display-name-required"
            >
              {copy.p4Required}
            </span>
          )}
        </label>
        <label htmlFor="guided-profile-github-login">
          {copy.githubLoginLabel}
          <input
            className="px-field"
            disabled={busy}
            id="guided-profile-github-login"
            aria-invalid={invalidGithubLogin || undefined}
            aria-describedby={
              invalidGithubLogin
                ? "guided-profile-github-help guided-profile-github-login-required"
                : "guided-profile-github-help"
            }
            required
            pattern="[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?"
            onChange={(event) =>
              setProfile({ ...profile, githubLogin: event.target.value })
            }
            value={profile.githubLogin}
          />
          {invalidGithubLogin && (
            <span
              className="p4-w2__required"
              id="guided-profile-github-login-required"
            >
              {copy.p4Required}
            </span>
          )}
        </label>
        <p className="p4-w2__wide px-meta" id="guided-profile-github-help">
          {copy.githubLoginHelp}
        </p>
        <label className="p4-w2__wide" htmlFor="guided-profile-aliases">
          {copy.aliasesLabel}
          <textarea
            className="px-field"
            disabled={busy}
            id="guided-profile-aliases"
            onChange={(event) =>
              setProfile({ ...profile, aliasesText: event.target.value })
            }
            rows={2}
            value={profile.aliasesText}
          />
        </label>
        <ProfileTranslationFields
          locale={locale}
          profile={profile}
          supported={state.locales.supported}
          touched={touched}
          busy={busy}
          modelReason={modelReason}
          failureMessage={
            translation.errorCode
              ? guidedErrorMessage(locale, translation.errorCode, "profile")
              : ""
          }
          translation={translation}
          copy={copy}
        />
      </div>
      <p className="px-meta" role="status" aria-live="polite">
        {copy.unreviewedTranslations(translation.unreviewedCount)}
      </p>
      {translation.unreviewedFields.length > 0 && (
        <ul>
          {translation.unreviewedFields.map(({ field, tags }) => (
            <li key={field}>
              {copy[`${field}Label`]} ({tags.map(endonym).join(", ")})
            </li>
          ))}
        </ul>
      )}
      {incompleteContributionsReason && (
        <div className="p4-w2__incomplete-contributions">
          <p
            className="guided-onboarding__disabled-reason"
            id="guided-profile-incomplete-contributions"
          >
            {incompleteContributionsReason}
          </p>
          <button
            className="px-button px-button--secondary"
            disabled={busy}
            onClick={() => onAction({ type: "GO_BACK" })}
            type="button"
          >
            {copy.goBackToContributions}
          </button>
        </div>
      )}
      <footer className="p4-w2__confirm">
        <button
          aria-describedby={confirmationDescribedBy}
          disabled={confirmationDisabled}
          onClick={onCreateDraft}
          className="ux-primary px-button px-button--primary"
          type="button"
        >
          {copy.confirmProfile}
        </button>
        {disabledReason(footerReason, "guided-profile-confirm-reason")}
      </footer>
    </section>
  );
}

function ConfirmedContentOverview({
  state,
  copy,
}: {
  state: GuidedOnboardingState;
  copy: Copy;
}) {
  const repositories = selectedRepositories(state);
  return (
    <>
      <section
        className="p4-w2__review-profile"
        aria-labelledby="guided-draft-profile-heading"
      >
        <h3 id="guided-draft-profile-heading">{copy.profileHeading}</h3>
        <dl>
          <dt>{copy.displayNameLabel}</dt>
          <dd>{state.profile.displayName}</dd>
          <dt>{copy.githubLoginLabel}</dt>
          <dd>{state.profile.githubLogin}</dd>
          {profileLanguages(state.locales.supported).map(
            ({ tag: profileLocale }) => (
              <div key={profileLocale} lang={profileLocale}>
                <dt>
                  {copy.headlineLabel} ({endonym(profileLocale)})
                </dt>
                <dd>{localized(state.profile.headline, profileLocale)}</dd>
                {localized(state.profile.bio, profileLocale).trim() && (
                  <>
                    <dt>
                      {copy.bioLabel} ({endonym(profileLocale)})
                    </dt>
                    <dd>{localized(state.profile.bio, profileLocale)}</dd>
                  </>
                )}
                <dt>
                  {copy.greetingLabel} ({endonym(profileLocale)})
                </dt>
                <dd>{localized(state.profile.greeting, profileLocale)}</dd>
              </div>
            ),
          )}
        </dl>
      </section>
      <ul className="p4-w2__review-repositories">
        {repositories.map((repository) => (
          <li key={repository.metadata.slug}>
            <strong>{repository.metadata.slug}</strong>
            {repository.confirmedContribution ? (
              <>
                <span>{copy.confirmed}</span>
                {state.locales.supported.map((language) => (
                  <section
                    className="ux-review-item"
                    lang={language}
                    key={language}
                  >
                    <h4>{endonym(language)}</h4>
                    <dl>
                      <dt>{copy.roleLabel}</dt>
                      <dd>
                        {localized(
                          repository.confirmedContribution!.role,
                          language,
                        )}
                      </dd>
                      <dt>{copy.summaryLabel}</dt>
                      <dd>
                        {localized(
                          repository.confirmedContribution!.summary,
                          language,
                        )}
                      </dd>
                    </dl>
                    <ul>
                      {repository.confirmedContribution!.claims.map((claim) => (
                        <li key={claim.id}>
                          {localized(claim.statement, language)}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </>
            ) : (
              <span>{copy.notConfirmed}</span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function DraftStep({
  draft,
  cardPreview,
  validation,
  onOpenPublication,
  state,
  copy,
  locale,
  busy,
  onAction,
  onCopyDraft,
  onDownloadDraft,
}: {
  draft: GuidedOnboardingViewProps["draft"];
  cardPreview: GuidedOnboardingViewProps["cardPreview"];
  validation: GuidedOnboardingViewProps["validation"];
  onOpenPublication: GuidedOnboardingViewProps["onOpenPublication"];
  state: GuidedOnboardingState;
  copy: Copy;
  locale: Locale;
  busy: boolean;
  onAction: GuidedOnboardingViewProps["onAction"];
  onCopyDraft: GuidedOnboardingViewProps["onCopyDraft"];
  onDownloadDraft: GuidedOnboardingViewProps["onDownloadDraft"];
}) {
  const [copyStatus, setCopyStatus] = useState<
    "idle" | "pending" | "done" | "failed"
  >("idle");
  const card =
    cardPreview?.cards?.[
      `light-${state.locales.supported.includes(locale) ? locale : state.locales.default}`
    ];
  return (
    <section
      aria-labelledby="guided-draft-heading"
      className="guided-onboarding__step p4-w2 p4-w2--draft px-panel px-panel--raised"
    >
      <h2 className="visually-hidden" id="guided-draft-heading">
        {copy.draftHeading}
      </h2>
      <div className="p4-w2__tools">
        <DraftValidation locale={locale} validation={validation} />
        <details className="p4-w2__info px-info">
          <summary>
            ⓘ <span className="visually-hidden">{copy.p4Help}</span>
          </summary>
          <p>{copy.draftDescription}</p>
          <p>
            {copyFor(
              locale,
              "草稿已完成。按「預覽與分享」。預覽內容。準備 NPC。再取得 GitHub 卡片。下方設定檔可供備份或搬移。這份設定檔不是已上線網站。",
              "Your draft is ready. Select Preview & share. Preview the content. Prepare your NPC. Then get your GitHub card. Use the settings file below for backup or transfer. This file is not a deployed website.",
            )}
          </p>
          <p className="px-badge" role="status">
            {copy.draftReady}
          </p>
        </details>
      </div>
      <div className="publication-draft-card">
        <p className="px-badge" role="status">
          {localPreviewLabel(locale)}
        </p>
        {card?.png_base64 ? (
          <Base64PngCanvas
            width={600}
            height={180}
            pngBase64={card.png_base64}
            pngUrl={card.png_url}
            label={localPreviewLabel(locale)}
            failureText={copyFor(locale, "名片預覽失敗", "Card preview failed")}
            retryLabel={copyFor(locale, "重試預覽", "Retry preview")}
          />
        ) : (
          <p>
            {copyFor(
              locale,
              "名片預覽尚未產生。按「預覽與分享」就會重新產生。",
              "The card preview is not available yet. Select Preview & share to create it again.",
            )}
          </p>
        )}
      </div>
      <details className="p4-w2__info">
        <summary>{copy.draftOverviewHeading}</summary>
        <ConfirmedContentOverview state={state} copy={copy} />
      </details>
      <details className="p4-w2__info">
        <summary>
          {copyFor(
            locale,
            "進階：查看與備份設定檔",
            "Advanced: view and back up settings",
          )}
        </summary>
        <pre
          className="p7-draft-yaml px-field"
          role="region"
          aria-label={copyFor(
            locale,
            "設定草稿（YAML）",
            "Configuration draft (YAML)",
          )}
          tabIndex={0}
        >
          {draft}
        </pre>
        <div className="guided-onboarding__draft-actions">
          <button
            className="px-button px-button--secondary"
            disabled={busy || copyStatus === "pending"}
            onClick={async () => {
              setCopyStatus("pending");
              try {
                await onCopyDraft();
                setCopyStatus("done");
              } catch {
                setCopyStatus("failed");
              }
            }}
            type="button"
          >
            {copyStatus === "done"
              ? copyFor(locale, "已複製", "Copied")
              : copy.copyDraft}
          </button>
          <button
            className="px-button px-button--secondary"
            disabled={busy}
            onClick={onDownloadDraft}
            type="button"
          >
            {copy.downloadDraft}
          </button>
        </div>
        <button
          className="px-button px-button--secondary"
          disabled={busy}
          onClick={() => onAction({ type: "SET_MODE", mode: "advanced" })}
          type="button"
        >
          {copy.advancedMode}
        </button>
        <button
          className="px-button px-button--secondary"
          disabled={busy}
          onClick={() => onAction({ type: "SET_MODE", mode: "guided" })}
          type="button"
        >
          {copy.guidedMode}
        </button>
      </details>
      {copyStatus === "done" && (
        <p role="status">
          {copyFor(
            locale,
            "設定草稿已複製到剪貼簿。",
            "Configuration copied to clipboard.",
          )}
        </p>
      )}
      {copyStatus === "failed" && (
        <p role="alert">
          {copyFor(
            locale,
            "無法使用剪貼簿，請改用備份設定（YAML）。",
            "Clipboard unavailable. Download the YAML instead.",
          )}
        </p>
      )}
      {state.rawYamlHasUnmappedChanges && (
        <p role="alert">{copy.rawYamlWarning}</p>
      )}
      <footer className="p4-w2__confirm p4-w2__draft-confirm">
        <button
          className="px-button px-button--primary"
          disabled={busy}
          onClick={onOpenPublication}
          type="button"
        >
          {copy.openPublication}
        </button>
        <button
          className="px-button px-button--secondary"
          disabled={busy}
          onClick={() => onAction({ type: "GO_BACK" })}
          type="button"
        >
          {copy.editContent}
        </button>
      </footer>
    </section>
  );
}

export function GuidedOnboardingView({
  draft,
  cardPreview,
  validation,
  onOpenPublication,
  locale,
  state,
  busy,
  contributionPendingSlug,
  contributionBatch,
  contributionFeedback,
  contributionModelLabel,
  errorCode,
  errorFields = [],
  batchAnalysisView,
  analysisCleanup,
  analysisRunTimes,
  batchAnalysisTerminal,
  batchAnalysisActive,
  batchStatus,
  batchCreatePending,
  batchPreflight,
  batchActions,
  completedSingleAnalysisSlug,
  modelSetupView,
  modelSetupReturn,
  analysisSelection,
  analysisSelectionPending,
  onAction,
  onDiscover,
  onResolve,
  onAnalyze,
  onCreateBatch,
  onRefreshAnalysisSelection,
  onSuggestContribution,
  onSuggestAllContributions,
  onTranslateProfile,
  onCreateDraft,
  onCopyDraft,
  onDownloadDraft,
  workspaceStatus,
}: GuidedOnboardingViewProps & { workspaceStatus?: AdminWorkspaceStatus }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const previousStep = useRef(state.step);
  const interacted = useRef(false);
  const errorTargetId = errorFields
    .map((field) => guidedFieldTarget(field.path, state))
    .find((value) => value !== null)?.id;
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    if (previousStep.current !== state.step) {
      // Restoring a draft after mount is still initial loading.
      if (interacted.current)
        headingRef.current?.scrollIntoView({
          block: "start",
          behavior: "instant",
        });
      previousStep.current = state.step;
    }
  }, [state.step]);
  useEffect(() => {
    if (!errorCode) return;
    const element = errorTargetId
      ? document.getElementById(errorTargetId)
      : null;
    if (element) {
      for (
        let parent = element.parentElement;
        parent;
        parent = parent.parentElement
      )
        if (parent instanceof HTMLDetailsElement) parent.open = true;
      element.setAttribute("aria-invalid", "true");
      element.focus();
      element.scrollIntoView({ block: "center" });
    } else errorRef.current?.focus();
  }, [errorCode, errorFields, errorTargetId]);
  const copy = adminCopy(locale, COPY);
  const translationModelReason = analysisSelectionPending
    ? copy.checkingProvider
    : !analysisSelection?.selection.chat_profile_id || !onTranslateProfile
      ? copy.modelReasons.CHAT_MODEL_NOT_SELECTED
      : analysisSelection.chat.profile_id !==
            analysisSelection.selection.chat_profile_id ||
          !analysisSelection.chat.tested ||
          analysisSelection.chat.status !== "ready"
        ? (copy.modelReasons[analysisSelection.reason] ??
          copy.modelReasons.CHAT_MODEL_NOT_READY)
        : null;
  const translation = useProfileTranslation({
    profile: state.profile,
    active: state.step === "profile" && state.mode === "guided",
    reset: state.step === "intro",
    modelGeneration: analysisSelection?.selection.generation,
    enabled: !busy,
    modelEnabled: !translationModelReason,
    supported: state.locales.supported,
    translate: onTranslateProfile,
    onChange: (profile) => onAction({ type: "SET_PROFILE", profile }),
  });
  const error = errorCode
    ? guidedErrorMessage(
        locale,
        errorCode,
        state.step,
        selectedRepositories(state),
        state.step === "profile",
      )
    : "";
  const navigationBatchActive =
    batchAnalysisActive ??
    (batchAnalysisView !== undefined && !batchAnalysisTerminal);

  return (
    <section
      aria-busy={busy}
      aria-labelledby="guided-onboarding-heading"
      className="guided-onboarding"
      data-mode={state.mode}
      data-step={state.step}
      lang={locale}
      onClickCapture={() => {
        interacted.current = true;
      }}
      onKeyDownCapture={() => {
        interacted.current = true;
      }}
    >
      <header className="guided-onboarding__header">
        <h1
          className="px-display"
          id="guided-onboarding-heading"
          ref={headingRef}
          tabIndex={-1}
          onBlur={(event) => delete event.currentTarget.dataset.keyboardFocus}
          onKeyDown={(event) => {
            event.currentTarget.dataset.keyboardFocus = "true";
          }}
        >
          <span className="visually-hidden">{copy.title} · </span>
          {copy.steps[state.step]}
        </h1>
        {state.step !== "intro" && (
          <div className="guided-onboarding__navigation-actions">
            <button
              className="px-button px-button--secondary"
              aria-describedby={
                navigationBatchActive
                  ? "guided-navigation-batch-reason"
                  : undefined
              }
              disabled={busy || navigationBatchActive}
              onClick={() => onAction({ type: "GO_BACK" })}
              type="button"
            >
              {copy.back}
            </button>
            <ConfirmButton
              className="px-button px-button--quiet"
              aria-describedby={
                navigationBatchActive
                  ? "guided-navigation-batch-reason"
                  : undefined
              }
              disabled={busy || navigationBatchActive}
              locale={locale}
              title={copy.startOverTitle}
              description={copy.startOverDescription}
              confirmLabel={copy.startOver}
              destructive
              onConfirm={() => {
                if (!busy && !navigationBatchActive)
                  onAction({ type: "RESET" });
              }}
            >
              {copy.startOver}
            </ConfirmButton>
            {navigationBatchActive && (
              <p
                className="guided-onboarding__disabled-reason"
                id="guided-navigation-batch-reason"
              >
                {copy.navigationBlockedByBatch}
              </p>
            )}
          </div>
        )}
      </header>

      {navigationBatchActive &&
        (state.mode === "advanced" || state.step !== "analysis") &&
        batchAnalysisView}

      {busy && (
        <p className="guided-onboarding__busy" role="status">
          {copy.busy}
        </p>
      )}
      {error && (
        <p
          className="guided-onboarding__error"
          ref={errorRef}
          role="alert"
          tabIndex={-1}
        >
          <strong>{copy.errorHeading}</strong>{" "}
          {errorFields.length
            ? copyFor(
                locale,
                "請修正下方欄位後再試。",
                "Correct the fields below and try again.",
              )
            : error}
          {errorFields.map((field) => (
            <span key={field.path}>
              {" "}
              <a
                href={`#${guidedFieldTarget(field.path, state)?.id ?? "guided-onboarding-heading"}`}
              >
                {field.path}
              </a>{" "}
              ({field.code})
            </span>
          ))}
        </p>
      )}
      {state.rawYamlHasUnmappedChanges && (
        <p className="guided-onboarding__raw-warning" role="alert">
          {copy.rawYamlWarning}
        </p>
      )}

      {state.mode === "advanced" ? (
        <section
          aria-labelledby="guided-advanced-heading"
          className="guided-onboarding__advanced"
        >
          <h2 id="guided-advanced-heading">{copy.advancedMode}</h2>
          <p>{copy.advancedDescription}</p>
          <button
            className="px-button px-button--secondary"
            disabled={busy}
            onClick={() => onAction({ type: "SET_MODE", mode: "guided" })}
            type="button"
          >
            {copy.guidedMode}
          </button>
        </section>
      ) : (
        <>
          {state.step === "intro" && (
            <IntroStep
              busy={busy}
              copy={copy}
              onAction={onAction}
              state={state}
            />
          )}
          {state.step === "models" && (
            <ModelsStep
              busy={busy}
              copy={copy}
              modelSetupView={modelSetupView}
              modelSetupReturn={modelSetupReturn}
              onAction={onAction}
            />
          )}
          {state.step === "repositories" && (
            <RepositoriesStep
              busy={busy}
              copy={copy}
              locale={locale}
              onAction={onAction}
              onDiscover={onDiscover}
              onResolve={onResolve}
              state={state}
            />
          )}
          {state.step === "analysis" && (
            <AnalysisStep
              busy={busy}
              batchAnalysisActive={batchAnalysisActive}
              batchAnalysisTerminal={batchAnalysisTerminal}
              batchStatus={batchStatus}
              batchAnalysisView={batchAnalysisView}
              analysisCleanup={analysisCleanup}
              analysisRunTimes={analysisRunTimes}
              batchCreatePending={batchCreatePending}
              batchPreflight={batchPreflight}
              batchActions={batchActions}
              completedSingleAnalysisSlug={completedSingleAnalysisSlug}
              copy={copy}
              locale={locale}
              onAction={onAction}
              onAnalyze={onAnalyze}
              onCreateBatch={onCreateBatch}
              onRefreshAnalysisSelection={onRefreshAnalysisSelection}
              analysisSelection={analysisSelection}
              analysisSelectionPending={analysisSelectionPending}
              state={state}
            />
          )}
          {state.step === "contributions" && (
            <ContributionsStep
              locale={locale}
              busy={busy}
              contributionBatch={contributionBatch}
              contributionFeedback={contributionFeedback}
              contributionModelLabel={contributionModelLabel}
              contributionPendingSlug={contributionPendingSlug}
              copy={copy}
              modelReason={translationModelReason}
              onAction={onAction}
              onSuggestAllContributions={onSuggestAllContributions}
              onSuggestContribution={onSuggestContribution}
              state={state}
              translate={onTranslateProfile}
            />
          )}
          {state.step === "profile" && (
            <ProfileStep
              locale={locale}
              busy={busy}
              copy={copy}
              onAction={onAction}
              onCreateDraft={onCreateDraft}
              state={state}
              translation={translation}
              modelReason={translationModelReason}
            />
          )}
          {state.step === "draft" && (
            <DraftStep
              draft={draft}
              cardPreview={cardPreview}
              validation={validation}
              onOpenPublication={onOpenPublication}
              busy={busy}
              copy={copy}
              locale={locale}
              onAction={onAction}
              onCopyDraft={onCopyDraft}
              onDownloadDraft={onDownloadDraft}
              state={state}
            />
          )}
        </>
      )}
      <AdminStatusCards
        locale={locale}
        state={state}
        status={workspaceStatus ?? EMPTY_WORKSPACE_STATUS}
      />
    </section>
  );
}
