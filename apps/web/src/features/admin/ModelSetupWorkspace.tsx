import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { adminCopy } from "../../i18n/adminChrome";
import type { LanguageTag as Locale } from "../../i18n/languages";
import type { AnalysisSelectionView } from "./analysisSelection";
import type { BuiltinDevice } from "./BuiltinModelPanel";
import {
  chatConnectionName,
  type ChatProfileDraft,
  type ChatProfileView,
} from "./ChatProfilePanel";
import { CheckboxField } from "./CheckboxField";
import {
  connectionLabel as embeddingConnectionLabel,
  embeddingModelName,
  type EmbeddingProfileView,
} from "./EmbeddingProfilePanel";
import { GpuRuntimeSupport } from "./GpuRuntimeSupport";
import type {
  ModelConnectionDraft,
  ModelConnectionView,
} from "./ModelConnectionPanel";
import { embeddingProfileErrorMessage } from "./embeddingProfileError";
import { modelProbeError } from "./modelProbeError";
import {
  analysisConfirmLabel,
  eligibleChatProfiles,
  eligibleEmbeddingProfiles,
  formatCompactBytes,
  publicBuiltinSource,
  resolveDisplayedProfile,
  useBuiltinModel,
  validBuiltinBytes,
  type AdminRequest,
  type BuiltinModelController,
} from "./modelSetupChecklist";

const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434";
const OLLAMA_DOWNLOAD_URL = "https://ollama.com/download";

type ChatSource = "" | "ollama" | "key" | "none";
type RowNumber = 1 | 2;

export interface ModelSetupWorkspaceProps {
  locale: Locale;
  connections: ModelConnectionView[];
  chatProfiles: ChatProfileView[];
  embeddingProfiles: EmbeddingProfileView[];
  analysisSelection: AnalysisSelectionView | null;
  analysisSelectionPending: boolean;
  analysisSelectionError: string;
  returning?: boolean;
  busy?: boolean;
  chatPending: boolean;
  chatConnectionPending: boolean;
  chatConnectionError: string;
  chatError: string;
  embeddingPending: boolean;
  embeddingError: string;
  lastTestedChatId?: string | null;
  lastTestedEmbeddingId?: string | null;
  request?: AdminRequest;
  builtinOverride?: BuiltinModelController;
  onProfilesChanged?: () => Promise<void>;
  onSaveConnection: (
    draft: ModelConnectionDraft,
    connectionId?: string,
  ) => Promise<ModelConnectionView | null>;
  onLoadInstalled: (
    connection: ModelConnectionView,
  ) => Promise<{ status: "loaded" | "failed"; models: string[] }>;
  onSaveChatProfile: (
    draft: ChatProfileDraft,
    profileId?: string,
  ) => Promise<ChatProfileView | null>;
  onProbeChatProfile: (profileId: string) => Promise<ChatProfileView | null>;
  onProbeEmbeddingProfile: (
    profileId: string,
  ) => Promise<EmbeddingProfileView | null>;
  onSelectAnalysis: (
    chatProfileId: string,
    embeddingProfileId: string,
    generation: number,
  ) => void;
  onContinue?: () => void;
  onStartManual: () => void;
  chatConnectionView: ReactNode;
  chatView: ReactNode;
  embeddingConnectionView: ReactNode;
  embeddingView: ReactNode;
  guidanceView?: ReactNode;
}

const COPY = {
  "zh-TW": {
    subtitle: "這一步只需要做一次，不會公開任何內容。",
    row1Title: "選一個 AI 幫你寫介紹、回答訪客",
    row2Title: "讓 NPC 找得到你的專案內容",
    expand: "展開",
    collapse: "收合",
    change: "更換",
    notReady: "尚未設定",
    chooseOneReady: "請選擇一個已通過測試的模型",
    working: "處理中…",
    testing: "正在測試…",
    downloadedUntested: "已下載，待測試",
    downloadCancelledShort: "下載已取消",
    downloadFailedShort: "下載未完成",
    testFailedShort: "測試未通過",
    downloadingShort: "下載中…",
    downloadingPercent: (pct: number) => `下載中 ${pct}%`,
    row1Done: (name: string) => `測試通過：${name}`,
    row2DoneBuiltin: (name: string) => `已下載，測試通過：${name}`,
    row2DoneExternal: (name: string) => `測試通過：${name}`,
    readyChoicesLead: "已有通過測試的模型，可以直接選用：",
    whereIsAi: "你的 AI 在哪裡？",
    srcOllama: "這台電腦的 Ollama",
    srcOllamaDesc: "免費，在你的電腦上執行",
    srcKey: "雲端 AI 的 API key",
    srcKeyDesc: "可能收費，專案文字會送到該服務",
    srcNone: "我都沒有",
    srcNoneDesc: "先看看可以做什麼",
    ollamaIntro: "請先打開 Ollama，再按下面的按鈕。",
    ollamaConnectList: "連接 Ollama，列出我的模型",
    ollamaConnecting: "正在連接 Ollama 並列出模型…",
    ollamaWillConnect: "會連到",
    ollamaUseOtherUrl: "改用其他網址",
    ollamaUrlLabel: "Ollama 網址",
    ollamaExistingLead: "已儲存的 Ollama 服務，請選一個使用：",
    ollamaListModels: "列出我的模型",
    ollamaPickLead: "你的 Ollama 裡有這些模型，選一個：",
    ollamaChatHint:
      "選一個能聊天的模型。不確定就先選，下一步會測試。名稱有 cloud 的在 Ollama 的雲端執行，專案文字會送過去。",
    ollamaUseAndTest: "使用這個模型並測試",
    ollamaRelist: "重新列出模型",
    ollamaEmpty:
      "這個 Ollama 目前沒有已安裝的模型。請先在 Ollama 下載一個聊天模型再重試，或直接輸入模型名稱。",
    ollamaListFailed:
      "連不上這個 Ollama 服務。請確認 Ollama 已經打開，且網址正確，再重試；或直接輸入模型名稱。",
    ollamaRetry: "重試",
    manualModelLabel: "手動輸入模型名稱",
    manualModelPlaceholder: "例如 qwen3.5:9b",
    cloudIntro: "這三項都能在服務商的 API 設定頁找到。",
    cloudUrlLabel: "服務網址（API 位址）",
    cloudUrlPlaceholder: "https://…",
    cloudKeyLabel: "API key",
    cloudKeyPlaceholder: "儲存後不會再顯示",
    cloudKeySavedHint: "服務已儲存；若不換金鑰可留空直接重試。",
    cloudKeyClearedNote:
      "為保護金鑰，剛輸入的 API key 已清除。若要換新金鑰，請重新輸入。",
    cloudModelLabel: "模型名稱",
    cloudModelPlaceholder: "照服務商頁面貼上",
    cloudWarning:
      "測試會送出一小段測試文字，服務商可能收費；之後你選的專案文字也會送到這個服務。",
    cloudSaveAndTest: "儲存並測試",
    cloudServiceName: "雲端 AI",
    noneTitle: "可以先手動寫草稿。",
    noneBody:
      "你能選專案、寫介紹、預覽名片。但要下載網站、放上 GitHub，還是需要先準備一個 AI。",
    noneStartManual: "先手動寫草稿",
    noneOllamaLink: "怎麼安裝免費的 Ollama？",
    row1NextStep: "已儲存的設定仍保留。修正後再按一次即可重試。",
    row1Advanced: "進階：管理已儲存的服務、vLLM 或查看裝置建議",
    row2Intro1: "訪客發問時，NPC 要先從你的專案裡找出相關段落，才能回答。",
    row2Intro2: "負責「找」的是另一個免費模型，需要下載到這台電腦一次。",
    row2LicenseSuffix: "授權",
    row2SourceLink: "查看來源與授權",
    row2Unavailable: "尚未取得下載資訊。請重新整理後再試。",
    row2Consent: "我同意下載到這台電腦，也看過授權",
    row2DownloadAndTest: (size: string) => `下載並測試（${size}）`,
    row2ResumeAndTest: (size: string) => `同意續傳並測試（${size}）`,
    row2RetryAndTest: (size: string) => `同意重試下載並測試（${size}）`,
    row2DownloadAndTestNoSize: "下載並測試",
    row2TestExisting: "測試",
    row2UntestedHint: "模型已在這台電腦上，按「測試」確認可用。",
    row2ProgressLabel: "模型下載進度",
    row2Cancel: "取消下載",
    row2WaitingProgress: "等待下載進度資訊…",
    row2Queued: "下載已排入佇列…",
    row2Running: "正在下載並驗證模型檔案…",
    row2Cancelled: "下載已取消。請重新勾選同意後再續傳並測試。",
    row2Failed: "下載未完成。請確認網路與磁碟空間，重新勾選同意後再重試。",
    row2ProbeNextStep: "請確認磁碟空間與設定後，再按一次「測試」重試。",
    row2Advanced: "進階：改用外部服務或顯示卡加速",
    deviceHeading: "顯示卡加速（選用）",
    deviceLabel: "運算裝置",
    deviceCpu: "CPU（預設，每台電腦都能用）",
    deviceGpu: "GPU（NVIDIA 顯示卡，通常較快）",
    deviceReady:
      "選擇 GPU 前會先實際載入模型確認。失敗時會保持使用 CPU，不會自動切換。",
    deviceNeedsModel:
      "下載本機模型後，就能在這裡切換 CPU／GPU 或安裝顯示卡支援。",
    refreshStatus: "更新狀態",
    confirmReadyHint: "還不會讀取或公開你的專案。",
    confirmWaitHint: "兩項都打勾後就能繼續。",
    staleReason: "服務設定已變更。請重新測試對應模型，再繼續。",
    unavailableReason:
      "模型使用的服務目前無法讀取。請在進階設定檢查服務，或重新設定。",
  },
  en: {
    subtitle: "You only need to do this once. Nothing is published.",
    row1Title: "Choose an AI to write descriptions and answer visitors",
    row2Title: "Let your NPC find content in your projects",
    expand: "Expand",
    collapse: "Collapse",
    change: "Change",
    notReady: "Not set up yet",
    chooseOneReady: "Choose one of your tested models",
    working: "Working…",
    testing: "Testing…",
    downloadedUntested: "Downloaded, needs test",
    downloadCancelledShort: "Download cancelled",
    downloadFailedShort: "Download failed",
    testFailedShort: "Test failed",
    downloadingShort: "Downloading…",
    downloadingPercent: (pct: number) => `Downloading ${pct}%`,
    row1Done: (name: string) => `Test passed: ${name}`,
    row2DoneBuiltin: (name: string) => `Downloaded, test passed: ${name}`,
    row2DoneExternal: (name: string) => `Test passed: ${name}`,
    readyChoicesLead: "Tested models ready to use:",
    whereIsAi: "Where is your AI?",
    srcOllama: "Ollama on this computer",
    srcOllamaDesc: "Free, runs on your computer",
    srcKey: "Cloud AI API key",
    srcKeyDesc: "May incur charges; project text is sent to that service",
    srcNone: "I don't have either",
    srcNoneDesc: "See what you can do first",
    ollamaIntro: "Start Ollama first, then select the button below.",
    ollamaConnectList: "Connect to Ollama and list my models",
    ollamaConnecting: "Connecting to Ollama and listing models…",
    ollamaWillConnect: "Connects to",
    ollamaUseOtherUrl: "Use another URL",
    ollamaUrlLabel: "Ollama URL",
    ollamaExistingLead: "Saved Ollama services. Choose one to use:",
    ollamaListModels: "List my models",
    ollamaPickLead: "These models are in your Ollama. Choose one:",
    ollamaChatHint:
      "Pick a model that can chat. If you're not sure, pick one and the next step will test it. Models with “cloud” in the name run on Ollama's servers, so project text is sent there.",
    ollamaUseAndTest: "Use this model and test",
    ollamaRelist: "Refresh model list",
    ollamaEmpty:
      "No models are installed in this Ollama service yet. Download a chat model in Ollama and retry, or enter a model name below.",
    ollamaListFailed:
      "Could not reach this Ollama service. Check that Ollama is running and the URL is right, then retry, or enter a model name below.",
    ollamaRetry: "Retry",
    manualModelLabel: "Enter model name manually",
    manualModelPlaceholder: "For example, qwen3.5:9b",
    cloudIntro: "You can find all three on your provider's API settings page.",
    cloudUrlLabel: "Service URL (API address)",
    cloudUrlPlaceholder: "https://…",
    cloudKeyLabel: "API key",
    cloudKeyPlaceholder: "Not shown again after saving",
    cloudKeySavedHint:
      "Service saved. Leave the key blank to reuse it when retrying.",
    cloudKeyClearedNote:
      "For security, the API key you entered was cleared. Re-enter it if you need to replace it.",
    cloudModelLabel: "Model name",
    cloudModelPlaceholder: "Paste from your provider's page",
    cloudWarning:
      "Testing sends a short test message and your provider may charge for it. Later, text from the projects you choose will also be sent to this service.",
    cloudSaveAndTest: "Save and test",
    cloudServiceName: "Cloud AI",
    noneTitle: "You can write a draft manually first.",
    noneBody:
      "You can choose projects, write descriptions, and preview your card. To download the website and put it on GitHub, you still need to prepare an AI first.",
    noneStartManual: "Write a draft manually first",
    noneOllamaLink: "How to install free Ollama?",
    row1NextStep:
      "Your saved settings are kept. Adjust what failed and try again.",
    row1Advanced: "Advanced: manage saved services, vLLM, or device guidance",
    row2Intro1:
      "When a visitor asks a question, your NPC first finds the relevant parts of your projects before answering.",
    row2Intro2:
      "Another free model handles finding those passages. It downloads to this computer once.",
    row2LicenseSuffix: "license",
    row2SourceLink: "View source and license",
    row2Unavailable:
      "Download details are not available yet. Refresh status and try again.",
    row2Consent:
      "I agree to download it to this computer and have checked the license",
    row2DownloadAndTest: (size: string) => `Download and test (${size})`,
    row2ResumeAndTest: (size: string) => `Agree, resume and test (${size})`,
    row2RetryAndTest: (size: string) =>
      `Agree, retry download and test (${size})`,
    row2DownloadAndTestNoSize: "Download and test",
    row2TestExisting: "Test",
    row2UntestedHint:
      "The model is already on this computer. Select Test to verify it works.",
    row2ProgressLabel: "Model download progress",
    row2Cancel: "Cancel download",
    row2WaitingProgress: "Waiting for download progress…",
    row2Queued: "Download queued…",
    row2Running: "Downloading and verifying model files…",
    row2Cancelled:
      "Download cancelled. Tick the consent box again to resume and test.",
    row2Failed:
      "Download did not finish. Check your network and disk space, then tick the consent box again to retry.",
    row2ProbeNextStep:
      "Check disk space and settings, then select Test to retry.",
    row2Advanced:
      "Advanced: use an external service or graphics card acceleration",
    deviceHeading: "Graphics card acceleration (optional)",
    deviceLabel: "Compute device",
    deviceCpu: "CPU (default, works on every computer)",
    deviceGpu: "GPU (NVIDIA graphics card, usually faster)",
    deviceReady:
      "Before choosing the GPU, RepoNPC loads the model on it to check. If that fails it keeps using the CPU; nothing switches automatically.",
    deviceNeedsModel:
      "After downloading the local model, you can switch between CPU and GPU or install graphics card support here.",
    refreshStatus: "Refresh status",
    confirmReadyHint: "This does not read or publish your projects yet.",
    confirmWaitHint: "Complete both items to continue.",
    staleReason: "A service changed. Retest its model before continuing.",
    unavailableReason:
      "A model's service is unavailable. Check it under Advanced or set it up again.",
  },
} as const;

function isChatProfileReady(profile: ChatProfileView | null): boolean {
  return Boolean(
    profile &&
      profile.status === "ready" &&
      profile.last_probed_at !== null &&
      !profile.last_error_code,
  );
}

function isEmbeddingProfileReady(
  profile: EmbeddingProfileView | null,
): boolean {
  return Boolean(
    profile &&
      ["ready", "reindex_required", "last_known_good"].includes(
        profile.status,
      ) &&
      profile.last_probed_at !== null &&
      profile.last_error_code === null,
  );
}

export function ModelSetupWorkspace({
  locale,
  connections,
  chatProfiles,
  embeddingProfiles,
  analysisSelection,
  analysisSelectionPending,
  analysisSelectionError,
  returning = false,
  busy = false,
  chatPending,
  chatConnectionPending,
  chatConnectionError,
  chatError,
  embeddingPending,
  embeddingError,
  lastTestedChatId = null,
  lastTestedEmbeddingId = null,
  request,
  builtinOverride,
  onProfilesChanged,
  onSaveConnection,
  onLoadInstalled,
  onSaveChatProfile,
  onProbeChatProfile,
  onProbeEmbeddingProfile,
  onSelectAnalysis,
  onContinue,
  onStartManual,
  chatConnectionView,
  chatView,
  embeddingConnectionView,
  embeddingView,
  guidanceView,
}: ModelSetupWorkspaceProps) {
  const copy = adminCopy(locale, COPY);
  const id = useId();

  // Preferred profile IDs chosen or tested on this screen.
  const [pickedChatId, setPickedChatId] = useState<string | null>(null);
  const [pickedEmbeddingId, setPickedEmbeddingId] = useState<string | null>(
    null,
  );
  const [announcement, setAnnouncement] = useState("");

  // Row 1 state (kept mounted when collapsed so typed values survive).
  const [source, setSource] = useState<ChatSource>("");
  const [ollamaUrl, setOllamaUrl] = useState(DEFAULT_OLLAMA_URL);
  const [ollamaUrlOpen, setOllamaUrlOpen] = useState(false);
  const [ollamaNewUrlMode, setOllamaNewUrlMode] = useState(false);
  const [createdOllamaId, setCreatedOllamaId] = useState<string | null>(null);
  const [savedOllamaUrl, setSavedOllamaUrl] = useState<string | null>(null);
  const [activeOllamaId, setActiveOllamaId] = useState<string | null>(null);
  const [ollamaListStatus, setOllamaListStatus] = useState<
    "idle" | "loading" | "loaded" | "failed"
  >("idle");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [selectedOllamaModel, setSelectedOllamaModel] = useState("");
  const [manualOllamaModel, setManualOllamaModel] = useState("");
  const [row1Working, setRow1Working] = useState(false);
  const [row1ErrorSource, setRow1ErrorSource] = useState<
    null | "connection" | "chat" | "probe"
  >(null);
  const [row1ProbeFailure, setRow1ProbeFailure] = useState<{
    code: string;
    message?: string | null;
  } | null>(null);
  const lastCreatedChatProfileRef = useRef<ChatProfileView | null>(null);

  // Cloud API key state.
  const [cloudUrl, setCloudUrl] = useState("");
  const [cloudApiKey, setCloudApiKey] = useState("");
  const [cloudModel, setCloudModel] = useState("");
  const [cloudKeySubmittedOnFailure, setCloudKeySubmittedOnFailure] =
    useState(false);
  const [savedCloudConn, setSavedCloudConn] = useState<{
    id: string;
    url: string;
    displayName: string;
    keyConfigured: boolean;
  } | null>(null);
  const savedCloudProfileRef = useRef<ChatProfileView | null>(null);

  // Row 2 state.
  const [consentedModelId, setConsentedModelId] = useState<string | null>(null);
  const [row2Testing, setRow2Testing] = useState(false);
  const [row2ErrorSource, setRow2ErrorSource] = useState<
    null | "request" | "probe"
  >(null);
  const [row2ProbeFailure, setRow2ProbeFailure] = useState<{
    code: string;
    message?: string | null;
  } | null>(null);

  const readyChat = useMemo(
    () => eligibleChatProfiles(chatProfiles, connections),
    [chatProfiles, connections],
  );
  const readyEmbedding = useMemo(
    () => eligibleEmbeddingProfiles(embeddingProfiles, connections),
    [embeddingProfiles, connections],
  );

  const preferredChatId = pickedChatId ?? lastTestedChatId;
  const preferredEmbeddingId = pickedEmbeddingId ?? lastTestedEmbeddingId;
  const displayedChat = useMemo(
    () =>
      resolveDisplayedProfile(
        readyChat,
        preferredChatId,
        analysisSelection?.selection.chat_profile_id ?? null,
      ),
    [readyChat, preferredChatId, analysisSelection?.selection.chat_profile_id],
  );
  const displayedEmbedding = useMemo(
    () =>
      resolveDisplayedProfile(
        readyEmbedding,
        preferredEmbeddingId,
        analysisSelection?.selection.embedding_profile_id ?? null,
      ),
    [
      readyEmbedding,
      preferredEmbeddingId,
      analysisSelection?.selection.embedding_profile_id,
    ],
  );

  const row1Ready = displayedChat !== null;
  const row2Ready = displayedEmbedding !== null;

  // Single expanded row: first unfinished opens by default; collapsing preserves state.
  const [openRow, setOpenRow] = useState<RowNumber | null>(() =>
    !row1Ready ? 1 : !row2Ready ? 2 : null,
  );
  const userToggledRef = useRef(false);
  const prevReadyRef = useRef({ row1: row1Ready, row2: row2Ready });

  useEffect(() => {
    const prev = prevReadyRef.current;
    prevReadyRef.current = { row1: row1Ready, row2: row2Ready };
    if (!userToggledRef.current) {
      setOpenRow(!row1Ready ? 1 : !row2Ready ? 2 : null);
      return;
    }
    if (!prev.row1 && row1Ready) {
      setOpenRow((current) =>
        current === 1 ? (row2Ready ? null : 2) : current,
      );
    } else if (!prev.row2 && row2Ready) {
      setOpenRow((current) =>
        current === 2 ? (row1Ready ? null : 1) : current,
      );
    }
  }, [row1Ready, row2Ready]);

  // Clear ephemeral key on unmount (leaving step 1).
  useEffect(
    () => () => {
      setCloudApiKey("");
    },
    [],
  );

  // Sync created/active Ollama connection if it was deleted in Advanced.
  const usableOllamaConnections = useMemo(
    () =>
      connections.filter(
        (c) =>
          c.provider === "ollama" &&
          (c.source === "managed" || c.connection_id === "environment-chat"),
      ),
    [connections],
  );

  // Sync created/active Ollama or cloud connection only if a previously present connection is deleted.
  const prevConnectionIdsRef = useRef<Set<string>>(
    new Set(connections.map((c) => c.connection_id)),
  );
  useEffect(() => {
    const currentIds = new Set(connections.map((c) => c.connection_id));
    const wasDeleted = (connId: string | null) =>
      Boolean(
        connId &&
          prevConnectionIdsRef.current.has(connId) &&
          !currentIds.has(connId),
      );
    if (wasDeleted(createdOllamaId)) {
      setCreatedOllamaId(null);
      setSavedOllamaUrl(null);
    }
    if (wasDeleted(activeOllamaId)) {
      setActiveOllamaId(null);
      setOllamaListStatus("idle");
      setOllamaModels([]);
      setSelectedOllamaModel("");
    }
    if (wasDeleted(savedCloudConn?.id ?? null)) {
      setSavedCloudConn(null);
      savedCloudProfileRef.current = null;
    }
    prevConnectionIdsRef.current = currentIds;
  }, [connections, createdOllamaId, activeOllamaId, savedCloudConn]);

  const probeEmbedding = useCallback(
    async (profileId: string) => {
      setRow2Testing(true);
      setRow2ErrorSource(null);
      setRow2ProbeFailure(null);
      try {
        const probed = await onProbeEmbeddingProfile(profileId);
        if (!probed) {
          setRow2ErrorSource("request");
          setAnnouncement(copy.testFailedShort);
          return;
        }
        if (isEmbeddingProfileReady(probed)) {
          setPickedEmbeddingId(probed.profile_id);
          const name = embeddingModelName(probed);
          setAnnouncement(
            probed.provider === "builtin_onnx"
              ? copy.row2DoneBuiltin(name)
              : copy.row2DoneExternal(name),
          );
          setOpenRow((current) =>
            current === 2 ? (row1Ready ? null : 1) : current,
          );
        } else {
          setRow2ErrorSource("probe");
          setRow2ProbeFailure({
            code: probed.last_error_code ?? "EMBEDDING_PROBE_FAILED",
            message: probed.last_error_message,
          });
          setAnnouncement(copy.testFailedShort);
        }
      } finally {
        setRow2Testing(false);
      }
    },
    [onProbeEmbeddingProfile, copy, row1Ready],
  );

  const hookBuiltin = useBuiltinModel({
    locale,
    request,
    onProfilesChanged,
    onStartedDownloadSucceeded: (profileId) => {
      void probeEmbedding(profileId);
    },
    disabled: Boolean(builtinOverride),
  });
  const builtin = builtinOverride ?? hookBuiltin;

  // Built-in model status & progress.
  const info = builtin.info;
  const operation = builtin.operation;
  const gpuOperation = builtin.gpuOperation;
  const opStatus = operation?.status;
  const downloadActive = opStatus === "queued" || opStatus === "running";
  const gpuActive =
    gpuOperation?.status === "queued" || gpuOperation?.status === "running";
  const builtinBusy = downloadActive || gpuActive || builtin.pending;
  const builtinSource = info ? publicBuiltinSource(info.source_url) : undefined;
  const builtinAvailable =
    Boolean(info) &&
    validBuiltinBytes(info!.total_bytes) &&
    Boolean(builtinSource);
  const builtinSizeLabel =
    info && validBuiltinBytes(info.total_bytes)
      ? formatCompactBytes(info.total_bytes, locale)
      : "";
  const consented = Boolean(info && consentedModelId === info.model_id);
  const downloadProgress =
    operation &&
    validBuiltinBytes(operation.completed) &&
    validBuiltinBytes(operation.total) &&
    operation.total > 0
      ? { completed: operation.completed, total: operation.total }
      : null;
  const downloadPercent = downloadProgress
    ? Math.min(
        100,
        Math.round((downloadProgress.completed / downloadProgress.total) * 100),
      )
    : null;

  const builtinProfile =
    embeddingProfiles.find((p) => p.provider === "builtin_onnx") ?? null;
  const builtinProfileId =
    builtinProfile?.profile_id ?? info?.profile_id ?? null;
  const builtinPresentUntested =
    !downloadActive &&
    opStatus !== "cancelled" &&
    opStatus !== "failed" &&
    Boolean(builtinProfileId) &&
    (opStatus === "succeeded" || operation === null) &&
    !isEmbeddingProfileReady(builtinProfile);

  // Reset consent whenever a download is cancelled or fails.
  useEffect(() => {
    if (opStatus === "cancelled" || opStatus === "failed") {
      setConsentedModelId(null);
    }
  }, [opStatus]);

  function toggleRow(row: RowNumber) {
    userToggledRef.current = true;
    setOpenRow((current) => (current === row ? null : row));
  }

  function selectSource(next: ChatSource) {
    setCloudApiKey("");
    setCloudKeySubmittedOnFailure(false);
    setRow1ErrorSource(null);
    setRow1ProbeFailure(null);
    setSource(next);
  }

  // Show existing Ollama services only when there is at least one service this screen did not create.
  const preExistingOllama = useMemo(
    () =>
      usableOllamaConnections.filter(
        (c) => c.connection_id !== createdOllamaId,
      ),
    [usableOllamaConnections, createdOllamaId],
  );
  const showExistingOllamaPicker =
    preExistingOllama.length > 0 && !ollamaNewUrlMode;

  async function handleOllamaConnectAndList() {
    const trimmedUrl = ollamaUrl.trim() || DEFAULT_OLLAMA_URL;
    setRow1Working(true);
    setRow1ErrorSource(null);
    setRow1ProbeFailure(null);
    setOllamaListStatus("loading");
    setOllamaModels([]);
    setSelectedOllamaModel("");
    try {
      let targetConn: ModelConnectionView | null = null;
      if (createdOllamaId) {
        const existingCreated = connections.find(
          (c) => c.connection_id === createdOllamaId,
        );
        if (existingCreated && savedOllamaUrl === trimmedUrl) {
          targetConn = existingCreated;
        } else {
          targetConn = await onSaveConnection(
            {
              display_name: "Ollama",
              provider: "ollama",
              base_url: trimmedUrl,
              endpoint_action: "replace",
              credential_action: "remove",
            },
            createdOllamaId,
          );
          if (targetConn) setSavedOllamaUrl(trimmedUrl);
        }
      } else {
        targetConn = await onSaveConnection({
          display_name: "Ollama",
          provider: "ollama",
          base_url: trimmedUrl,
          endpoint_action: "replace",
          credential_action: "retain",
        });
        if (targetConn) {
          setCreatedOllamaId(targetConn.connection_id);
          setSavedOllamaUrl(trimmedUrl);
        }
      }
      if (!targetConn) {
        setRow1ErrorSource("connection");
        setOllamaListStatus("idle");
        return;
      }
      setActiveOllamaId(targetConn.connection_id);
      const listed = await onLoadInstalled(targetConn);
      setOllamaListStatus(listed.status);
      setOllamaModels(listed.models);
      if (listed.status === "failed") {
        setAnnouncement(copy.ollamaListFailed);
      } else if (listed.models.length === 0) {
        setAnnouncement(copy.ollamaEmpty);
      }
    } finally {
      setRow1Working(false);
    }
  }

  async function handleListExistingOllama(connection: ModelConnectionView) {
    setRow1Working(true);
    setRow1ErrorSource(null);
    setRow1ProbeFailure(null);
    setActiveOllamaId(connection.connection_id);
    setOllamaListStatus("loading");
    setOllamaModels([]);
    setSelectedOllamaModel("");
    try {
      const listed = await onLoadInstalled(connection);
      setOllamaListStatus(listed.status);
      setOllamaModels(listed.models);
      if (listed.status === "failed") {
        setAnnouncement(copy.ollamaListFailed);
      } else if (listed.models.length === 0) {
        setAnnouncement(copy.ollamaEmpty);
      }
    } finally {
      setRow1Working(false);
    }
  }

  async function handleOllamaUseAndTest(modelName: string) {
    const trimmed = modelName.trim();
    if (!trimmed || !activeOllamaId) return;
    setRow1Working(true);
    setRow1ErrorSource(null);
    setRow1ProbeFailure(null);
    try {
      // Reuse existing profile for (service, model) to avoid duplicates on retry.
      const existing =
        chatProfiles.find(
          (p) => p.connection_id === activeOllamaId && p.model_id === trimmed,
        ) ??
        (lastCreatedChatProfileRef.current &&
        lastCreatedChatProfileRef.current.connection_id === activeOllamaId &&
        lastCreatedChatProfileRef.current.model_id === trimmed
          ? lastCreatedChatProfileRef.current
          : null);
      let profile = existing;
      if (!profile) {
        profile = await onSaveChatProfile({
          connection_id: activeOllamaId,
          model_id: trimmed,
        });
        if (!profile) {
          setRow1ErrorSource("chat");
          return;
        }
        lastCreatedChatProfileRef.current = profile;
      }
      const probed = await onProbeChatProfile(profile.profile_id);
      if (!probed) {
        setRow1ErrorSource("chat");
        setAnnouncement(copy.testFailedShort);
        return;
      }
      if (isChatProfileReady(probed)) {
        setPickedChatId(probed.profile_id);
        setAnnouncement(copy.row1Done(probed.model_id));
        userToggledRef.current = true;
        setOpenRow(row2Ready ? null : 2);
      } else {
        setRow1ErrorSource("probe");
        setRow1ProbeFailure({
          code: probed.last_error_code ?? "PROVIDER_INVALID_RESPONSE",
          message: probed.last_error_message,
        });
        setAnnouncement(copy.testFailedShort);
      }
    } finally {
      setRow1Working(false);
    }
  }

  async function handleCloudSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedUrl = cloudUrl.trim();
    const trimmedModel = cloudModel.trim();
    const submittedKey = cloudApiKey;
    // Clear key immediately on submit regardless of outcome.
    setCloudApiKey("");
    setCloudKeySubmittedOnFailure(false);
    if (!trimmedUrl || !trimmedModel) return;

    setRow1Working(true);
    setRow1ErrorSource(null);
    setRow1ProbeFailure(null);
    try {
      let connectionId: string;
      if (!savedCloudConn) {
        const created = await onSaveConnection({
          display_name: copy.cloudServiceName,
          provider: "openai_compatible",
          base_url: trimmedUrl,
          endpoint_action: "replace",
          api_key: submittedKey || undefined,
          credential_action: submittedKey ? "replace" : "retain",
        });
        if (!created) {
          setRow1ErrorSource("connection");
          setCloudKeySubmittedOnFailure(Boolean(submittedKey));
          return;
        }
        setSavedCloudConn({
          id: created.connection_id,
          url: trimmedUrl,
          displayName: created.display_name,
          keyConfigured: created.key_configured,
        });
        connectionId = created.connection_id;
      } else {
        const urlChanged = trimmedUrl !== savedCloudConn.url;
        if (urlChanged || submittedKey) {
          const updated = await onSaveConnection(
            {
              display_name: savedCloudConn.displayName,
              provider: "openai_compatible",
              base_url: urlChanged ? trimmedUrl : undefined,
              endpoint_action: urlChanged ? "replace" : "retain",
              api_key: submittedKey || undefined,
              credential_action: submittedKey ? "replace" : "retain",
            },
            savedCloudConn.id,
          );
          if (!updated) {
            setRow1ErrorSource("connection");
            setCloudKeySubmittedOnFailure(Boolean(submittedKey));
            return;
          }
          setSavedCloudConn({
            id: updated.connection_id,
            url: trimmedUrl,
            displayName: updated.display_name,
            keyConfigured: updated.key_configured,
          });
          connectionId = updated.connection_id;
        } else {
          connectionId = savedCloudConn.id;
        }
      }

      // Reuse matching profile or update our non-active saved profile without creating duplicates.
      const existingMatch =
        chatProfiles.find(
          (p) =>
            p.connection_id === connectionId && p.model_id === trimmedModel,
        ) ??
        (savedCloudProfileRef.current &&
        savedCloudProfileRef.current.connection_id === connectionId &&
        savedCloudProfileRef.current.model_id === trimmedModel
          ? savedCloudProfileRef.current
          : null);
      let profile = existingMatch;
      if (!profile) {
        const editablePrevious =
          savedCloudProfileRef.current &&
          savedCloudProfileRef.current.connection_id === connectionId &&
          !savedCloudProfileRef.current.active
            ? savedCloudProfileRef.current.profile_id
            : undefined;
        profile = await onSaveChatProfile(
          { connection_id: connectionId, model_id: trimmedModel },
          editablePrevious,
        );
        if (!profile) {
          setRow1ErrorSource("chat");
          setCloudKeySubmittedOnFailure(Boolean(submittedKey));
          return;
        }
        savedCloudProfileRef.current = profile;
      }

      const probed = await onProbeChatProfile(profile.profile_id);
      if (!probed) {
        setRow1ErrorSource("chat");
        setCloudKeySubmittedOnFailure(Boolean(submittedKey));
        setAnnouncement(copy.testFailedShort);
        return;
      }
      if (isChatProfileReady(probed)) {
        setPickedChatId(probed.profile_id);
        setAnnouncement(copy.row1Done(probed.model_id));
        userToggledRef.current = true;
        setOpenRow(row2Ready ? null : 2);
      } else {
        setRow1ErrorSource("probe");
        setRow1ProbeFailure({
          code: probed.last_error_code ?? "PROVIDER_INVALID_RESPONSE",
          message: probed.last_error_message,
        });
        setCloudKeySubmittedOnFailure(Boolean(submittedKey));
        setAnnouncement(copy.testFailedShort);
      }
    } finally {
      setRow1Working(false);
    }
  }

  async function handleDownloadAndTest() {
    if (!builtinAvailable || !consented || builtinBusy || row2Testing) return;
    setConsentedModelId(null);
    setRow2ErrorSource(null);
    setRow2ProbeFailure(null);
    await builtin.download();
  }

  function chatProfileServiceLabel(profile: ChatProfileView): string {
    const conn = connections.find(
      (c) => c.connection_id === profile.connection_id,
    );
    return conn ? chatConnectionName(conn, locale) : "";
  }

  function embeddingProfileServiceLabel(profile: EmbeddingProfileView): string {
    return embeddingConnectionLabel(
      connections,
      profile.connection_reference,
      locale,
    );
  }

  // Row 1 summary text for header.
  const row1Busy = row1Working || chatPending || chatConnectionPending;
  const row1StatusText = row1Ready
    ? copy.row1Done(displayedChat.model_id)
    : row1Working
      ? ollamaListStatus === "loading"
        ? copy.working
        : copy.testing
      : readyChat.length > 1
        ? copy.chooseOneReady
        : row1ErrorSource
          ? copy.testFailedShort
          : copy.notReady;

  // Row 2 summary text for header (includes percentage when downloading).
  const row2Busy = row2Testing || embeddingPending;
  const row2StatusText = row2Ready
    ? displayedEmbedding.provider === "builtin_onnx"
      ? copy.row2DoneBuiltin(embeddingModelName(displayedEmbedding))
      : copy.row2DoneExternal(embeddingModelName(displayedEmbedding))
    : downloadActive
      ? downloadPercent !== null
        ? copy.downloadingPercent(downloadPercent)
        : copy.downloadingShort
      : row2Testing
        ? copy.testing
        : opStatus === "cancelled"
          ? copy.downloadCancelledShort
          : opStatus === "failed"
            ? copy.downloadFailedShort
            : builtinPresentUntested
              ? copy.downloadedUntested
              : readyEmbedding.length > 1
                ? copy.chooseOneReady
                : row2ErrorSource
                  ? copy.testFailedShort
                  : copy.notReady;

  // Row 1 error display text.
  const row1ErrorMessage =
    row1ErrorSource === "connection"
      ? chatConnectionError
      : row1ErrorSource === "chat"
        ? chatError
        : row1ErrorSource === "probe" && row1ProbeFailure
          ? modelProbeError(
              locale,
              row1ProbeFailure.code,
              row1ProbeFailure.message,
            )
          : "";

  // Row 2 error display text.
  const row2ErrorMessage =
    row2ErrorSource === "request"
      ? embeddingError
      : row2ErrorSource === "probe" && row2ProbeFailure
        ? row2ProbeFailure.code === "EMPTY_REPOSITORY"
          ? embeddingProfileErrorMessage(
              locale,
              new Error(row2ProbeFailure.code),
            )
          : modelProbeError(
              locale,
              row2ProbeFailure.code,
              row2ProbeFailure.message,
            )
        : builtin.error
          ? builtin.error
          : !row2Ready && builtinProfile?.last_error_code
            ? builtinProfile.last_error_code === "EMPTY_REPOSITORY"
              ? embeddingProfileErrorMessage(
                  locale,
                  new Error(builtinProfile.last_error_code),
                )
              : modelProbeError(
                  locale,
                  builtinProfile.last_error_code,
                  builtinProfile.last_error_message,
                )
            : "";

  // Confirm button state.
  const confirmLabel = analysisConfirmLabel(locale, returning);
  const bothReady = row1Ready && row2Ready;
  const canConfirm = bothReady && !analysisSelectionPending && !busy;
  const changed =
    (displayedChat?.profile_id ?? "") !==
      (analysisSelection?.selection.chat_profile_id ?? "") ||
    (displayedEmbedding?.profile_id ?? "") !==
      (analysisSelection?.selection.embedding_profile_id ?? "");
  const alreadyConfirmed = Boolean(analysisSelection?.eligible) && !changed;
  const confirmStatusText = analysisSelectionError
    ? analysisSelectionError
    : bothReady
      ? copy.confirmReadyHint
      : analysisSelection?.reason.includes("REVISION_STALE")
        ? copy.staleReason
        : analysisSelection?.reason === "MODEL_CONNECTION_UNAVAILABLE"
          ? copy.unavailableReason
          : copy.confirmWaitHint;

  const downloadButtonLabel = builtinSizeLabel
    ? opStatus === "cancelled"
      ? copy.row2ResumeAndTest(builtinSizeLabel)
      : opStatus === "failed"
        ? copy.row2RetryAndTest(builtinSizeLabel)
        : copy.row2DownloadAndTest(builtinSizeLabel)
    : copy.row2DownloadAndTestNoSize;

  const activeOllamaConnection = activeOllamaId
    ? (usableOllamaConnections.find(
        (c) => c.connection_id === activeOllamaId,
      ) ?? null)
    : null;

  return (
    <div className="model-checklist" lang={locale}>
      <header className="model-checklist__intro">
        <p className="model-checklist__subtitle">{copy.subtitle}</p>
      </header>

      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Row 1: Chat / Analysis AI */}
      <section
        aria-labelledby={`${id}-row1-heading`}
        className="model-checklist__row px-panel px-panel--raised"
        data-ready={row1Ready ? "true" : "false"}
      >
        <div className="model-checklist__head">
          <h3 id={`${id}-row1-heading`}>
            {row1Ready ? (
              <span aria-hidden="true" className="model-checklist__check">
                ✓{" "}
              </span>
            ) : (
              "1. "
            )}
            {copy.row1Title}
          </h3>
          <div className="model-checklist__head-meta">
            <span
              className={
                row1Ready
                  ? "model-checklist__state model-checklist__state--ok"
                  : "model-checklist__state"
              }
            >
              {row1StatusText}
            </span>
            <button
              aria-controls={`${id}-row1-body`}
              aria-expanded={openRow === 1}
              className="model-checklist__toggle"
              onClick={() => toggleRow(1)}
              type="button"
            >
              {openRow === 1
                ? copy.collapse
                : row1Ready
                  ? copy.change
                  : copy.expand}
            </button>
          </div>
        </div>

        <div
          className="model-checklist__body"
          hidden={openRow !== 1}
          id={`${id}-row1-body`}
        >
          {readyChat.length > 0 && (
            <div className="model-checklist__ready-picker">
              <p>{copy.readyChoicesLead}</p>
              <div className="model-checklist__choices">
                {readyChat.map((profile) => {
                  const service = chatProfileServiceLabel(profile);
                  const selected =
                    displayedChat?.profile_id === profile.profile_id;
                  return (
                    <button
                      aria-pressed={selected}
                      className="model-checklist__choice"
                      key={profile.profile_id}
                      onClick={() => {
                        setPickedChatId(profile.profile_id);
                        setAnnouncement(copy.row1Done(profile.model_id));
                        userToggledRef.current = true;
                        setOpenRow(row2Ready ? null : 2);
                      }}
                      type="button"
                    >
                      <strong>{profile.model_id}</strong>
                      {service && (
                        <span className="model-checklist__choice-desc">
                          {service}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="model-checklist__prompt">{copy.whereIsAi}</p>
          <div className="model-checklist__choices">
            <button
              aria-pressed={source === "ollama"}
              className="model-checklist__choice"
              disabled={row1Busy}
              onClick={() => selectSource("ollama")}
              type="button"
            >
              <strong>{copy.srcOllama}</strong>
              <span className="model-checklist__choice-desc">
                {copy.srcOllamaDesc}
              </span>
            </button>
            <button
              aria-pressed={source === "key"}
              className="model-checklist__choice"
              disabled={row1Busy}
              onClick={() => selectSource("key")}
              type="button"
            >
              <strong>{copy.srcKey}</strong>
              <span className="model-checklist__choice-desc">
                {copy.srcKeyDesc}
              </span>
            </button>
            <button
              aria-pressed={source === "none"}
              className="model-checklist__choice"
              disabled={row1Busy}
              onClick={() => selectSource("none")}
              type="button"
            >
              <strong>{copy.srcNone}</strong>
              <span className="model-checklist__choice-desc">
                {copy.srcNoneDesc}
              </span>
            </button>
          </div>

          {source === "ollama" && (
            <div className="model-checklist__route">
              {showExistingOllamaPicker ? (
                <>
                  <p>{copy.ollamaExistingLead}</p>
                  <div className="model-checklist__choices">
                    {preExistingOllama.map((conn) => (
                      <button
                        aria-pressed={activeOllamaId === conn.connection_id}
                        className="model-checklist__choice"
                        disabled={row1Busy}
                        key={conn.connection_id}
                        onClick={() => {
                          setActiveOllamaId(conn.connection_id);
                          setOllamaListStatus("idle");
                          setOllamaModels([]);
                          setSelectedOllamaModel("");
                          setRow1ErrorSource(null);
                          setRow1ProbeFailure(null);
                        }}
                        type="button"
                      >
                        <strong>{chatConnectionName(conn, locale)}</strong>
                      </button>
                    ))}
                  </div>
                  <div className="model-checklist__actions">
                    <button
                      className="px-button px-button--primary"
                      disabled={row1Busy || !activeOllamaConnection}
                      onClick={() => {
                        if (activeOllamaConnection)
                          void handleListExistingOllama(activeOllamaConnection);
                      }}
                      type="button"
                    >
                      {ollamaListStatus === "loading"
                        ? copy.ollamaConnecting
                        : copy.ollamaListModels}
                    </button>
                    <button
                      className="px-button px-button--secondary"
                      disabled={row1Busy}
                      onClick={() => {
                        setOllamaNewUrlMode(true);
                        setOllamaUrlOpen(true);
                        setActiveOllamaId(createdOllamaId);
                        setOllamaListStatus("idle");
                        setOllamaModels([]);
                        setSelectedOllamaModel("");
                      }}
                      type="button"
                    >
                      {copy.ollamaUseOtherUrl}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {ollamaListStatus === "idle" && (
                    <>
                      <p>{copy.ollamaIntro}</p>
                      <button
                        className="px-button px-button--primary"
                        disabled={row1Busy}
                        onClick={() => void handleOllamaConnectAndList()}
                        type="button"
                      >
                        {copy.ollamaConnectList}
                      </button>
                      <p className="model-checklist__small">
                        {copy.ollamaWillConnect} {ollamaUrl}{" "}
                        <button
                          className="model-checklist__link"
                          disabled={row1Busy}
                          onClick={() => setOllamaUrlOpen((open) => !open)}
                          type="button"
                        >
                          {copy.ollamaUseOtherUrl}
                        </button>
                      </p>
                    </>
                  )}
                  {ollamaListStatus === "loading" && (
                    <p role="status">{copy.ollamaConnecting}</p>
                  )}
                  {ollamaUrlOpen && (
                    <label
                      className="model-checklist__field"
                      htmlFor={`${id}-ollama-url`}
                    >
                      <span>{copy.ollamaUrlLabel}</span>
                      <input
                        autoComplete="off"
                        disabled={row1Busy}
                        id={`${id}-ollama-url`}
                        onChange={(event) => setOllamaUrl(event.target.value)}
                        spellCheck={false}
                        type="url"
                        value={ollamaUrl}
                      />
                    </label>
                  )}
                </>
              )}

              {ollamaListStatus === "loaded" && ollamaModels.length > 0 && (
                <div className="model-checklist__ollama-models">
                  <p>{copy.ollamaPickLead}</p>
                  <p className="model-checklist__small">
                    {copy.ollamaChatHint}
                  </p>
                  <div className="model-checklist__choices">
                    {ollamaModels.map((modelName) => (
                      <button
                        aria-pressed={selectedOllamaModel === modelName}
                        className="model-checklist__choice"
                        disabled={row1Busy}
                        key={modelName}
                        onClick={() => {
                          setSelectedOllamaModel(modelName);
                          setRow1ErrorSource(null);
                          setRow1ProbeFailure(null);
                        }}
                        type="button"
                      >
                        <strong>{modelName}</strong>
                      </button>
                    ))}
                  </div>
                  <div className="model-checklist__actions">
                    <button
                      className="px-button px-button--primary"
                      disabled={row1Busy || !selectedOllamaModel}
                      onClick={() =>
                        void handleOllamaUseAndTest(selectedOllamaModel)
                      }
                      type="button"
                    >
                      {row1Working ? copy.testing : copy.ollamaUseAndTest}
                    </button>
                    <button
                      className="px-button px-button--secondary"
                      disabled={row1Busy}
                      onClick={() => {
                        if (
                          showExistingOllamaPicker &&
                          activeOllamaConnection
                        ) {
                          void handleListExistingOllama(activeOllamaConnection);
                        } else {
                          void handleOllamaConnectAndList();
                        }
                      }}
                      type="button"
                    >
                      {copy.ollamaRelist}
                    </button>
                  </div>
                </div>
              )}

              {ollamaListStatus === "loaded" && ollamaModels.length === 0 && (
                <div className="model-checklist__ollama-fallback">
                  <p role="status">{copy.ollamaEmpty}</p>
                  <div className="model-checklist__actions">
                    <button
                      className="px-button px-button--secondary"
                      disabled={row1Busy}
                      onClick={() => {
                        if (
                          showExistingOllamaPicker &&
                          activeOllamaConnection
                        ) {
                          void handleListExistingOllama(activeOllamaConnection);
                        } else {
                          void handleOllamaConnectAndList();
                        }
                      }}
                      type="button"
                    >
                      {copy.ollamaRetry}
                    </button>
                  </div>
                  <label
                    className="model-checklist__field"
                    htmlFor={`${id}-ollama-manual-empty`}
                  >
                    <span>{copy.manualModelLabel}</span>
                    <input
                      disabled={row1Busy}
                      id={`${id}-ollama-manual-empty`}
                      maxLength={256}
                      onChange={(event) =>
                        setManualOllamaModel(event.target.value)
                      }
                      placeholder={copy.manualModelPlaceholder}
                      type="text"
                      value={manualOllamaModel}
                    />
                  </label>
                  <button
                    className="px-button px-button--primary"
                    disabled={
                      row1Busy || !manualOllamaModel.trim() || !activeOllamaId
                    }
                    onClick={() =>
                      void handleOllamaUseAndTest(manualOllamaModel)
                    }
                    type="button"
                  >
                    {row1Working ? copy.testing : copy.ollamaUseAndTest}
                  </button>
                </div>
              )}

              {ollamaListStatus === "failed" && (
                <div className="model-checklist__ollama-fallback">
                  <p role="alert">{copy.ollamaListFailed}</p>
                  <div className="model-checklist__actions">
                    <button
                      className="px-button px-button--secondary"
                      disabled={row1Busy}
                      onClick={() => {
                        if (
                          showExistingOllamaPicker &&
                          activeOllamaConnection
                        ) {
                          void handleListExistingOllama(activeOllamaConnection);
                        } else {
                          void handleOllamaConnectAndList();
                        }
                      }}
                      type="button"
                    >
                      {copy.ollamaRetry}
                    </button>
                    {!showExistingOllamaPicker && (
                      <button
                        className="px-button px-button--secondary"
                        disabled={row1Busy}
                        onClick={() => setOllamaUrlOpen(true)}
                        type="button"
                      >
                        {copy.ollamaUseOtherUrl}
                      </button>
                    )}
                  </div>
                  <label
                    className="model-checklist__field"
                    htmlFor={`${id}-ollama-manual-failed`}
                  >
                    <span>{copy.manualModelLabel}</span>
                    <input
                      disabled={row1Busy}
                      id={`${id}-ollama-manual-failed`}
                      maxLength={256}
                      onChange={(event) =>
                        setManualOllamaModel(event.target.value)
                      }
                      placeholder={copy.manualModelPlaceholder}
                      type="text"
                      value={manualOllamaModel}
                    />
                  </label>
                  <button
                    className="px-button px-button--primary"
                    disabled={
                      row1Busy || !manualOllamaModel.trim() || !activeOllamaId
                    }
                    onClick={() =>
                      void handleOllamaUseAndTest(manualOllamaModel)
                    }
                    type="button"
                  >
                    {row1Working ? copy.testing : copy.ollamaUseAndTest}
                  </button>
                </div>
              )}
            </div>
          )}

          {source === "key" && (
            <form
              className="model-checklist__route"
              onSubmit={(event) => void handleCloudSubmit(event)}
            >
              <p>{copy.cloudIntro}</p>
              <label
                className="model-checklist__field"
                htmlFor={`${id}-cloud-url`}
              >
                <span>{copy.cloudUrlLabel}</span>
                <input
                  autoComplete="off"
                  disabled={row1Busy}
                  id={`${id}-cloud-url`}
                  maxLength={2048}
                  onChange={(event) => setCloudUrl(event.target.value)}
                  placeholder={copy.cloudUrlPlaceholder}
                  required
                  spellCheck={false}
                  type="url"
                  value={cloudUrl}
                />
              </label>
              <label
                className="model-checklist__field"
                htmlFor={`${id}-cloud-key`}
              >
                <span>{copy.cloudKeyLabel}</span>
                <input
                  autoComplete="new-password"
                  disabled={row1Busy}
                  id={`${id}-cloud-key`}
                  maxLength={4096}
                  onChange={(event) => setCloudApiKey(event.target.value)}
                  placeholder={copy.cloudKeyPlaceholder}
                  type="password"
                  value={cloudApiKey}
                />
              </label>
              {savedCloudConn?.keyConfigured && (
                <p className="model-checklist__small">
                  {copy.cloudKeySavedHint}
                </p>
              )}
              <label
                className="model-checklist__field"
                htmlFor={`${id}-cloud-model`}
              >
                <span>{copy.cloudModelLabel}</span>
                <input
                  disabled={row1Busy}
                  id={`${id}-cloud-model`}
                  maxLength={256}
                  onChange={(event) => setCloudModel(event.target.value)}
                  placeholder={copy.cloudModelPlaceholder}
                  required
                  type="text"
                  value={cloudModel}
                />
              </label>
              <p className="model-checklist__small">{copy.cloudWarning}</p>
              <button
                className="px-button px-button--primary"
                disabled={row1Busy || !cloudUrl.trim() || !cloudModel.trim()}
                type="submit"
              >
                {row1Working ? copy.testing : copy.cloudSaveAndTest}
              </button>
            </form>
          )}

          {source === "none" && (
            <div className="model-checklist__route">
              <div className="model-checklist__callout">
                <strong>{copy.noneTitle}</strong>
                <p>{copy.noneBody}</p>
              </div>
              <div className="model-checklist__actions">
                <button
                  className="px-button px-button--primary"
                  disabled={busy}
                  onClick={onStartManual}
                  type="button"
                >
                  {copy.noneStartManual}
                </button>
                <a
                  className="px-button px-button--secondary"
                  href={OLLAMA_DOWNLOAD_URL}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {copy.noneOllamaLink}
                </a>
              </div>
            </div>
          )}

          {row1ErrorMessage && (
            <div className="model-checklist__error" role="alert">
              <p className="model-checklist__probe-error">{row1ErrorMessage}</p>
              {cloudKeySubmittedOnFailure && <p>{copy.cloudKeyClearedNote}</p>}
              <p>{copy.row1NextStep}</p>
            </div>
          )}

          <details className="model-checklist__advanced">
            <summary>{copy.row1Advanced}</summary>
            <div className="model-checklist__advanced-body">
              {chatConnectionView}
              {chatView}
              {guidanceView}
            </div>
          </details>
        </div>
      </section>

      {/* Row 2: Content Finder (Embedding) */}
      <section
        aria-labelledby={`${id}-row2-heading`}
        className="model-checklist__row px-panel px-panel--raised"
        data-ready={row2Ready ? "true" : "false"}
      >
        <div className="model-checklist__head">
          <h3 id={`${id}-row2-heading`}>
            {row2Ready ? (
              <span aria-hidden="true" className="model-checklist__check">
                ✓{" "}
              </span>
            ) : (
              "2. "
            )}
            {copy.row2Title}
          </h3>
          <div className="model-checklist__head-meta">
            <span
              className={
                row2Ready
                  ? "model-checklist__state model-checklist__state--ok"
                  : "model-checklist__state"
              }
            >
              {row2StatusText}
            </span>
            <button
              aria-controls={`${id}-row2-body`}
              aria-expanded={openRow === 2}
              className="model-checklist__toggle"
              onClick={() => toggleRow(2)}
              type="button"
            >
              {openRow === 2
                ? copy.collapse
                : row2Ready
                  ? copy.change
                  : copy.expand}
            </button>
          </div>
        </div>

        <div
          className="model-checklist__body"
          hidden={openRow !== 2}
          id={`${id}-row2-body`}
        >
          {readyEmbedding.length > 0 && (
            <div className="model-checklist__ready-picker">
              <p>{copy.readyChoicesLead}</p>
              <div className="model-checklist__choices">
                {readyEmbedding.map((profile) => {
                  const model = embeddingModelName(profile);
                  const service = embeddingProfileServiceLabel(profile);
                  const selected =
                    displayedEmbedding?.profile_id === profile.profile_id;
                  return (
                    <button
                      aria-pressed={selected}
                      className="model-checklist__choice"
                      key={profile.profile_id}
                      onClick={() => {
                        setPickedEmbeddingId(profile.profile_id);
                        setAnnouncement(
                          profile.provider === "builtin_onnx"
                            ? copy.row2DoneBuiltin(model)
                            : copy.row2DoneExternal(model),
                        );
                        userToggledRef.current = true;
                        setOpenRow(row1Ready ? null : 1);
                      }}
                      type="button"
                    >
                      <strong>{model}</strong>
                      {service && (
                        <span className="model-checklist__choice-desc">
                          {service}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p>{copy.row2Intro1}</p>
          <p>{copy.row2Intro2}</p>

          {info ? (
            <p className="model-checklist__small">
              {info.display_name}
              {builtinSizeLabel ? `・${builtinSizeLabel}` : ""}
              {info.license
                ? `・${info.license} ${copy.row2LicenseSuffix}`
                : ""}
              {builtinSource && (
                <>
                  {"・"}
                  <a
                    href={builtinSource}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {copy.row2SourceLink}
                  </a>
                </>
              )}
            </p>
          ) : (
            <p className="model-checklist__small" role="status">
              {copy.row2Unavailable}
            </p>
          )}

          {downloadActive ? (
            <div className="model-checklist__progress">
              <p id={`${id}-download-status`} role="status" aria-live="polite">
                {opStatus === "queued" ? copy.row2Queued : copy.row2Running}
              </p>
              <label htmlFor={`${id}-download-bar`}>
                {copy.row2ProgressLabel}
              </label>
              <progress
                aria-describedby={`${id}-download-status`}
                id={`${id}-download-bar`}
                max={downloadProgress?.total}
                value={
                  downloadProgress
                    ? Math.min(
                        downloadProgress.completed,
                        downloadProgress.total,
                      )
                    : undefined
                }
              />
              <p className="model-checklist__small">
                {downloadProgress && downloadPercent !== null
                  ? `${downloadPercent}% · ${formatCompactBytes(downloadProgress.completed, locale)} / ${formatCompactBytes(downloadProgress.total, locale)}`
                  : copy.row2WaitingProgress}
              </p>
              <button
                aria-describedby={`${id}-download-status`}
                className="px-button px-button--secondary"
                disabled={builtin.pending}
                onClick={() => void builtin.cancel()}
                type="button"
              >
                {copy.row2Cancel}
              </button>
            </div>
          ) : builtinPresentUntested && builtinProfileId ? (
            <div className="model-checklist__actions">
              <p>{copy.row2UntestedHint}</p>
              <button
                className="px-button px-button--primary"
                disabled={row2Busy || builtinBusy}
                onClick={() => void probeEmbedding(builtinProfileId)}
                type="button"
              >
                {row2Testing ? copy.testing : copy.row2TestExisting}
              </button>
            </div>
          ) : (
            !isEmbeddingProfileReady(builtinProfile) && (
              <div className="model-checklist__download-consent">
                {opStatus === "cancelled" && (
                  <p role="status">{copy.row2Cancelled}</p>
                )}
                {opStatus === "failed" && <p role="alert">{copy.row2Failed}</p>}
                {!builtinAvailable && info && (
                  <p role="status">{copy.row2Unavailable}</p>
                )}
                <CheckboxField
                  checked={consented}
                  disabled={builtinBusy || row2Busy || !builtinAvailable}
                  onChange={(event) =>
                    setConsentedModelId(
                      event.target.checked ? (info?.model_id ?? null) : null,
                    )
                  }
                >
                  {copy.row2Consent}
                </CheckboxField>
                <button
                  className="px-button px-button--primary"
                  disabled={
                    !builtinAvailable || !consented || builtinBusy || row2Busy
                  }
                  onClick={() => void handleDownloadAndTest()}
                  type="button"
                >
                  {row2Testing ? copy.testing : downloadButtonLabel}
                </button>
              </div>
            )
          )}

          {row2ErrorMessage && (
            <div className="model-checklist__error" role="alert">
              <p className="model-checklist__probe-error">{row2ErrorMessage}</p>
              {row2ErrorSource === "probe" && <p>{copy.row2ProbeNextStep}</p>}
            </div>
          )}

          <details className="model-checklist__advanced">
            <summary>{copy.row2Advanced}</summary>
            <div className="model-checklist__advanced-body">
              <section
                aria-labelledby={`${id}-device-heading`}
                className="model-checklist__device"
              >
                <h4 id={`${id}-device-heading`}>{copy.deviceHeading}</h4>
                {info?.profile_id ? (
                  <div className="builtin-device">
                    <label htmlFor={`${id}-device`}>{copy.deviceLabel}</label>
                    <select
                      aria-describedby={`${id}-device-help`}
                      disabled={builtin.pending || builtinBusy}
                      id={`${id}-device`}
                      onChange={(event) =>
                        void builtin.changeDevice(
                          event.target.value as BuiltinDevice,
                        )
                      }
                      value={info.compute_device}
                    >
                      <option value="cpu">{copy.deviceCpu}</option>
                      <option
                        disabled={
                          !info.gpu_available && info.compute_device !== "gpu"
                        }
                        value="gpu"
                      >
                        {copy.deviceGpu}
                      </option>
                    </select>
                    {info.gpu_available ? (
                      <p id={`${id}-device-help`}>{copy.deviceReady}</p>
                    ) : (
                      <GpuRuntimeSupport
                        blocked={downloadActive}
                        helpId={`${id}-device-help`}
                        locale={locale}
                        onCancel={() => void builtin.cancel()}
                        onInstall={() => void builtin.installGpu()}
                        operation={gpuOperation}
                        pending={builtin.pending}
                        runtime={info.gpu_runtime}
                      />
                    )}
                    {builtin.deviceError && (
                      <p role="alert">{builtin.deviceError}</p>
                    )}
                  </div>
                ) : (
                  <p className="model-checklist__small">
                    {copy.deviceNeedsModel}
                  </p>
                )}
                <button
                  className="px-button px-button--secondary"
                  disabled={builtin.pending}
                  onClick={() => void builtin.refresh()}
                  type="button"
                >
                  {copy.refreshStatus}
                </button>
              </section>
              <div id="embedding-external-setup">{embeddingConnectionView}</div>
              {embeddingView}
            </div>
          </details>
        </div>
      </section>

      {/* Normal block at the end of the step (never pinned). */}
      <div className="model-checklist__confirm">
        <button
          aria-describedby={`${id}-confirm-status`}
          className="px-button px-button--primary"
          disabled={!canConfirm}
          onClick={() => {
            if (!displayedChat || !displayedEmbedding) return;
            if (alreadyConfirmed && onContinue) {
              onContinue();
            } else {
              onSelectAnalysis(
                displayedChat.profile_id,
                displayedEmbedding.profile_id,
                analysisSelection?.selection.generation ?? 0,
              );
            }
          }}
          type="button"
        >
          {confirmLabel}
        </button>
        <p
          className="model-checklist__small"
          id={`${id}-confirm-status`}
          role={analysisSelectionError ? "alert" : "status"}
        >
          {confirmStatusText}
        </p>
      </div>
    </div>
  );
}
