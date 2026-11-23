import {
  chromeLocale,
  endonym,
  LANGUAGES,
  type LanguageTag,
} from "./languages";

const catalogs = {
  "zh-TW": {
    title: "認識熟悉你程式碼的 NPC",
    subtitle: "了解專案做什麼、怎麼運作。回答附上可查看的來源。",
    profileTitle: "作品集導覽",
    profileLoading: "正在載入作品集…",
    profileUnavailable: "作品集目前無法載入，請稍後再試。",
    projectsTitle: "精選專案",
    emptyRepositoryHint: "此專案看起來是空的，分析可能失敗。",
    tagsLabel: "技術標籤",
    demoLink: "開啟示範",
    linksTitle: "相關連結",
    chatTitle: "詢問作品集",
    statusReady: "聊天目前可以使用。",
    statusUnavailable: "聊天目前休息中，作品集仍可瀏覽。",
    statusLoading: "正在確認聊天狀態…",
    npcOnline: "NPC 線上",
    npcResting: "NPC 休息中",
    recheckStatus: "重新檢查聊天狀態",
    inputLabel: "你的問題",
    inputPlaceholder: "例如：這些專案能幫我做什麼？",
    send: "送出問題",
    sending: "正在查看專案資料…",
    citations: "來源",
    citationClass: "來源類型",
    citationLocation: "來源位置",
    citationOwner: (owner: string) => `${owner} 自述`,
    citationOwnerFallback: "作品集擁有者",
    citationParticipation: "GitHub 參與紀錄",
    citationProject: "專案文件與程式碼",
    citationInference: "推論",
    citationOther: "引用來源",
    suggested: "建議問題",
    languageLabel: "選擇語言",
    languageName: endonym("zh-TW"),
    characterIdle: "角色待機中",
    characterWalk: "角色正在行走",
    characterListen: "角色正在聆聽",
    characterThink: "角色正在查看專案資料",
    characterTalk: "角色正在回答",
    characterSuccess: "回答完成",
    characterOffline: "聊天目前離線",
    offlineFaqNoMatch:
      "這個問題沒有足夠接近的已核准問答。可以試試這些建議問題。",
    offlineFaqNoMatchWithoutSuggestions: "這個問題沒有足夠接近的已核准問答。",
    genericError: "目前無法完成回答，請稍後再試。",
    visitorLimit: "你今天的提問次數已達上限。請明天再試。",
    dailyBudget: "今天的聊天額度已用完。請明天再試。",
    retry: "重試這個問題",
    askAgain: "再問一次",
    rephraseQuestion: "可以換個說法再問。",
    retryProfile: "重新載入作品集",
    avatarLink: "查看頭像",
    streamingAnswer: "正在接收回答…",
    processingDetails: "展開或收起處理過程",
    processingConnecting: "正在連線…",
    processingSending: "處理中…",
    processingCancel: "停止回答",
    processingCancelled: "已停止這次回答。",
    processingDuration: (minutes: number, seconds: number) =>
      minutes > 0 ? `${minutes} 分鐘 ${seconds} 秒` : `${seconds} 秒`,
    processingFor: (duration: string) => `處理中・已等待 ${duration}`,
    processedFor: (duration: string) => `處理了 ${duration}`,
    processingStatus: {
      complete: "回答完成",
      unanswered: "這次沒有答出來",
      notInPortfolio: "作品集裡沒有這項資訊",
      outsideScope: "這題不在介紹範圍內",
      failed: "這次回答未完成",
      cancelled: "已停止處理",
    },
    processingStages: {
      searching: "搜尋作品集資料",
      evidence_ready: "已找到相關資料",
      waiting_model: "等待模型回應",
      thinking: "模型正在思考",
      generating: "模型正在產生回答",
      validating: "核對回答與引用",
    },
    processingPrivacy: "這裡記錄實際處理階段；模型的原始思考文字不會公開。",
    processingSummary: "模型公開摘要",
    processingSummaryNote:
      "這是模型提供的處理說明，尚未核對；請以完成後的答案與引用為準。",
    modeSystem: "系統",
    modeLight: "淺色",
    modeDark: "深色",
    modeLabel: "顯示模式",
    appearance: "外觀",
    appearanceClose: "關閉外觀",
    schemeChoiceLabel: "配色方案",
    projectsButton: "專案",
    projectsClose: "關閉專案",
    noProjects: "目前沒有公開專案。",
    sceneTitle: "像素場景",
    dialogueAvailable: "歡迎來到這個作品集。",
    dialoguePrompt: "選一個問題，或直接輸入你想了解的內容。",
    dialogueThinking: "我正在查看相關資料。",
    dialogueResting: "我正在休息。",
    dialogueFaq: "先查看已核准的常見問答。",
    dialogueFaqLabel: "已核准問答",
    statusAvailable: "可用",
    statusThinking: "查找中",
    restingBadge: "休息中",
    menuOpen: "開啟導覽",
    menuClose: "收起導覽",
    about: "關於",
    languageMetadata: "語言",
    starsMetadata: "星標",
    forksMetadata: "分支",
    visitorPreview: "訪客頁面預覽・範例內容",
    visitorWelcome: "嗨，我可以幫你認識這份作品集",
    visitorWelcomeText:
      "從下方問題開始，或直接輸入你想了解的內容。回答會附上可查證的來源。",
    questionEvidenceHint: "RepoNPC 會根據這裡的專案資料回答。",
    questionKeyboardHint: "按 Enter 送出，按 Shift+Enter 換行。",
    suggestionItems: [
      "這些專案解決了哪些問題？",
      "哪些專案用了 Python？它幫忙做什麼？",
    ],
  },
  // generated, do not edit (scripts/generate_zh_cn_catalog.py)
  "zh-CN": {
    title: "认识熟悉你代码的 NPC",
    subtitle: "了解项目做什么、怎么运作。回答附上可查看的来源。",
    profileTitle: "作品集导览",
    profileLoading: "正在加载作品集…",
    profileUnavailable: "作品集目前无法加载，请稍后再试。",
    projectsTitle: "精选项目",
    emptyRepositoryHint: "此项目看起来是空的，分析可能失败。",
    tagsLabel: "技术标签",
    demoLink: "打开示范",
    linksTitle: "相关链接",
    chatTitle: "询问作品集",
    statusReady: "聊天目前可以使用。",
    statusUnavailable: "聊天目前休息中，作品集仍可浏览。",
    statusLoading: "正在确认聊天状态…",
    npcOnline: "NPC 在线",
    npcResting: "NPC 休息中",
    recheckStatus: "重新检查聊天状态",
    inputLabel: "你的问题",
    inputPlaceholder: "例如：这些项目能帮我做什么？",
    send: "送出问题",
    sending: "正在查看项目数据…",
    citations: "来源",
    citationClass: "来源类型",
    citationLocation: "来源位置",
    citationOwner: (owner: string) => `${owner} 自述`,
    citationOwnerFallback: "作品集拥有者",
    citationParticipation: "GitHub 参与纪录",
    citationProject: "项目文档与代码",
    citationInference: "推论",
    citationOther: "引用来源",
    suggested: "建议问题",
    languageLabel: "选择语言",
    languageName: endonym("zh-CN"),
    characterIdle: "角色待机中",
    characterWalk: "角色正在行走",
    characterListen: "角色正在聆听",
    characterThink: "角色正在查看项目数据",
    characterTalk: "角色正在回答",
    characterSuccess: "回答完成",
    characterOffline: "聊天目前脱机",
    offlineFaqNoMatch:
      "这个问题没有足够接近的已核准问答。可以试试这些建议问题。",
    offlineFaqNoMatchWithoutSuggestions: "这个问题没有足够接近的已核准问答。",
    genericError: "目前无法完成回答，请稍后再试。",
    visitorLimit: "你今天的提问次数已达上限。请明天再试。",
    dailyBudget: "今天的聊天额度已用完。请明天再试。",
    retry: "重试这个问题",
    askAgain: "再问一次",
    rephraseQuestion: "可以换个说法再问。",
    retryProfile: "重新加载作品集",
    avatarLink: "查看头像",
    streamingAnswer: "正在接收回答…",
    processingDetails: "展开或收起处理过程",
    processingConnecting: "正在连接…",
    processingSending: "处理中…",
    processingCancel: "停止回答",
    processingCancelled: "已停止这次回答。",
    processingDuration: (minutes: number, seconds: number) =>
      minutes > 0 ? `${minutes} 分钟 ${seconds} 秒` : `${seconds} 秒`,
    processingFor: (duration: string) => `处理中・已等待 ${duration}`,
    processedFor: (duration: string) => `处理了 ${duration}`,
    processingStatus: {
      complete: "回答完成",
      unanswered: "这次没有答出来",
      notInPortfolio: "作品集里没有这项信息",
      outsideScope: "这题不在介绍范围内",
      failed: "这次回答未完成",
      cancelled: "已停止处理",
    },
    processingStages: {
      searching: "搜索作品集数据",
      evidence_ready: "已找到相关数据",
      waiting_model: "等待模型回应",
      thinking: "模型正在思考",
      generating: "模型正在产生回答",
      validating: "核对回答与引用",
    },
    processingPrivacy: "这里记录实际处理阶段；模型的原始思考文本不会公开。",
    processingSummary: "模型公开摘要",
    processingSummaryNote:
      "这是模型提供的处理说明，尚未核对；请以完成后的答案与引用为准。",
    modeSystem: "系统",
    modeLight: "浅色",
    modeDark: "深色",
    modeLabel: "显示模式",
    appearance: "外观",
    appearanceClose: "关闭外观",
    schemeChoiceLabel: "配色方案",
    projectsButton: "项目",
    projectsClose: "关闭项目",
    noProjects: "目前没有公开项目。",
    sceneTitle: "像素场景",
    dialogueAvailable: "欢迎来到这个作品集。",
    dialoguePrompt: "选一个问题，或直接输入你想了解的内容。",
    dialogueThinking: "我正在查看相关数据。",
    dialogueResting: "我正在休息。",
    dialogueFaq: "先查看已核准的常见问答。",
    dialogueFaqLabel: "已核准问答",
    statusAvailable: "可用",
    statusThinking: "查找中",
    restingBadge: "休息中",
    menuOpen: "打开导览",
    menuClose: "收起导览",
    about: "关于",
    languageMetadata: "语言",
    starsMetadata: "星标",
    forksMetadata: "分支",
    visitorPreview: "访客页面预览・范例内容",
    visitorWelcome: "嗨，我可以帮你认识这份作品集",
    visitorWelcomeText:
      "从下方问题开始，或直接输入你想了解的内容。回答会附上可查证的来源。",
    questionEvidenceHint: "RepoNPC 会根据这里的项目数据回答。",
    questionKeyboardHint: "按 Enter 送出，按 Shift+Enter 换行。",
    suggestionItems: [
      "这些项目解决了哪些问题？",
      "哪些项目用了 Python？它帮忙做什么？",
    ],
  },
  // end generated catalog
  en: {
    title: "Meet the NPC who knows your code",
    subtitle:
      "Find out what the projects do and how they work. Answers include sources you can open.",
    profileTitle: "Portfolio guide",
    profileLoading: "Loading portfolio…",
    profileUnavailable:
      "The portfolio could not be loaded. Please try again later.",
    projectsTitle: "Featured projects",
    emptyRepositoryHint: "This project looks empty. Analysis may fail.",
    tagsLabel: "Technology tags",
    demoLink: "Open demo",
    linksTitle: "Related links",
    chatTitle: "Ask about the portfolio",
    statusReady: "Chat is available.",
    statusUnavailable: "Chat is resting. The portfolio remains available.",
    statusLoading: "Checking chat status…",
    npcOnline: "NPC online",
    npcResting: "NPC resting",
    recheckStatus: "Recheck chat status",
    inputLabel: "Your question",
    inputPlaceholder: "For example: What can these projects help me do?",
    send: "Ask question",
    sending: "Reading project information…",
    citations: "Sources",
    citationClass: "Source type",
    citationLocation: "Source location",
    citationOwner: (owner: string) => `${owner}'s own words`,
    citationOwnerFallback: "Portfolio owner",
    citationParticipation: "GitHub participation",
    citationProject: "Project documents and code",
    citationInference: "Inference",
    citationOther: "Cited source",
    suggested: "Suggested questions",
    languageLabel: "Choose language",
    languageName: endonym("en"),
    characterIdle: "Character is idle",
    characterWalk: "Character is walking",
    characterListen: "Character is listening",
    characterThink: "Character is reading project information",
    characterTalk: "Character is answering",
    characterSuccess: "Answer complete",
    characterOffline: "Chat is offline",
    offlineFaqNoMatch:
      "No approved answer is close enough to this question. Try one of these suggestions.",
    offlineFaqNoMatchWithoutSuggestions:
      "No approved answer is close enough to this question.",
    genericError: "The answer could not be completed. Please try again later.",
    visitorLimit:
      "You have reached today's question limit. Please try again tomorrow.",
    dailyBudget:
      "Today's chat budget has been used up. Please try again tomorrow.",
    retry: "Retry this question",
    askAgain: "Ask again",
    rephraseQuestion: "Try asking in different words.",
    retryProfile: "Reload portfolio",
    avatarLink: "Open avatar",
    streamingAnswer: "Receiving the answer…",
    processingDetails: "Expand or collapse processing details",
    processingConnecting: "Connecting…",
    processingSending: "Processing…",
    processingCancel: "Stop answer",
    processingCancelled: "This answer was stopped.",
    processingDuration: (minutes: number, seconds: number) =>
      minutes > 0 ? `${minutes} min ${seconds} sec` : `${seconds} sec`,
    processingFor: (duration: string) => `Processing · waited ${duration}`,
    processedFor: (duration: string) => `Processed for ${duration}`,
    processingStatus: {
      complete: "Answer complete",
      unanswered: "No answer this time",
      notInPortfolio: "Not in this portfolio",
      outsideScope: "This site doesn’t cover this question",
      failed: "This answer could not be completed",
      cancelled: "Processing stopped",
    },
    processingStages: {
      searching: "Searching portfolio material",
      evidence_ready: "Relevant information found",
      waiting_model: "Waiting for the model",
      thinking: "The model is thinking",
      generating: "The model is generating an answer",
      validating: "Checking the answer and citations",
    },
    processingPrivacy:
      "This records actual processing stages; private model reasoning text is not published.",
    processingSummary: "Model public summary",
    processingSummaryNote:
      "This is an unverified model explanation. Refer to the completed answer and citations for checked information.",
    modeSystem: "System",
    modeLight: "Light",
    modeDark: "Dark",
    modeLabel: "Display mode",
    appearance: "Appearance",
    appearanceClose: "Close appearance",
    schemeChoiceLabel: "Colour scheme",
    projectsButton: "Projects",
    projectsClose: "Close projects",
    noProjects: "No public projects are available yet.",
    sceneTitle: "Pixel scene",
    dialogueAvailable: "Welcome to this portfolio.",
    dialoguePrompt: "Choose a question or ask in your own words.",
    dialogueThinking: "I’m reading the relevant information.",
    dialogueResting: "I’m taking a short break.",
    dialogueFaq: "Start with the approved questions below.",
    dialogueFaqLabel: "Approved questions",
    statusAvailable: "Available",
    statusThinking: "Reading project information",
    restingBadge: "Resting",
    menuOpen: "Open navigation",
    menuClose: "Close navigation",
    about: "About",
    languageMetadata: "Language",
    starsMetadata: "Stars",
    forksMetadata: "Forks",
    visitorPreview: "Visitor page preview · example content",
    visitorWelcome: "Hi, I can help you explore this portfolio",
    visitorWelcomeText:
      "Choose a question below or ask in your own words. Answers include sources you can check.",
    questionEvidenceHint: "RepoNPC answers using the project information here.",
    questionKeyboardHint: "Press Enter to send or Shift+Enter for a new line.",
    suggestionItems: [
      "What problems do these projects solve?",
      "Which projects use Python, and what does it help them do?",
    ],
  },
} as const;

// Hand-written chrome remains independent of the site's content languages.
export type Locale = ReturnType<typeof chromeLocale>;

export function messageLocale(tag: LanguageTag): keyof typeof catalogs {
  return tag in catalogs ? (tag as keyof typeof catalogs) : chromeLocale(tag);
}

export const messages = Object.fromEntries(
  LANGUAGES.map(({ tag }) => [tag, catalogs[messageLocale(tag)]]),
) as Record<LanguageTag, (typeof catalogs)[keyof typeof catalogs]>;

// Spanish uses English chrome with a localized scope-decline status.
export const outsideScopeStatus = {
  "zh-TW": catalogs["zh-TW"].processingStatus.outsideScope,
  "zh-CN": catalogs["zh-CN"].processingStatus.outsideScope,
  en: catalogs.en.processingStatus.outsideScope,
  es: "Esta pregunta queda fuera del alcance del sitio",
} satisfies Record<LanguageTag, string>;

// Activity lines hold only fixed wording and counts. Repository names, file paths and
// model-written text are rendered by the component, never passed through these
// functions, so the Simplified Chinese conversion cannot rewrite them.
export interface PublicationMessages {
  running: (done: number, total: number) => string;
  missing: (count: number) => string;
  unavailable: string;
  activityTitle: string;
  activityLastTitle: string;
  activityHint: string;
  activityLabel: string;
  activityNow: string;
  activityHistory: string;
  activityRecent: (count: number) => string;
  activityEarlier: (count: number) => string;
  activitySampleToggle: string;
  activityCount: (done: number, total: number) => string;
  activityMeter: Record<
    "batch" | "embed",
    { label: string; unit: (total: number) => string }
  >;
  elapsed: (seconds: number) => string;
  sampleLabel: string;
  activity: {
    repository: string;
    read: (files: number, passages: number) => string;
    describeBatch: (
      done: number,
      total: number,
      count: number,
      files: number,
    ) => { prefix: string; action: string; suffix: string };
    describeRetry: (count: number) => string;
    describeDone: (
      done: number,
      total: number,
      described: number,
      cached: number,
      missing: number,
    ) => string;
    embed: (done: number, total: number) => string;
    verify: string;
  };
}

export const publicationMessages = {
  "zh-TW": {
    running: (done: number, total: number) =>
      `正在整理程式碼說明 ${done}／${total}`,
    missing: (count: number) =>
      `有 ${count} 段程式碼沒有說明，再發佈一次會從中斷處接著做`,
    unavailable: "這次沒有程式碼說明（沒有可用的分析模型）",
    activityTitle: "準備過程（即時）",
    activityLastTitle: "最近一次的準備過程",
    activityHint:
      "這裡會即時顯示正在讀哪個專案、請模型處理哪些檔案。大型作品集第一次可能要約一小時，可以離開這頁再回來。",
    activityLabel: "準備過程記錄",
    elapsed: (seconds: number) =>
      `已進行 ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`,
    activityNow: "現在進行中",
    activityHistory: "已發生的步驟",
    activityRecent: (count: number) => `最近 ${count} 則`,
    activityEarlier: (count: number) => `顯示更早的 ${count} 則`,
    activitySampleToggle: "看說明",
    sampleLabel: "最新寫好的說明",
    activityCount: (done: number, total: number) => `${done}／${total}`,
    activityMeter: {
      batch: { label: "正在整理程式碼說明", unit: () => "批" },
      embed: { label: "正在把內容整理成可搜尋的資料", unit: () => "段" },
    },
    activity: {
      repository: "正在從 GitHub 取得專案",
      read: (files: number, passages: number) =>
        `已讀取 ${files} 個檔案，分成 ${passages} 段`,
      describeBatch: (
        done: number,
        total: number,
        count: number,
        files: number,
      ) => ({
        prefix: `第 ${done}／${total} 批：`,
        action: `請模型替 ${count} 段程式碼寫說明`,
        suffix: `，涵蓋 ${files} 個檔案`,
      }),
      describeRetry: (count: number) =>
        `有 ${count} 段沒寫成，再請模型重寫一次`,
      describeDone: (
        done: number,
        total: number,
        described: number,
        cached: number,
        missing: number,
      ) =>
        `第 ${done}／${total} 批完成：新寫 ${described} 段、沿用先前 ${cached} 段${missing > 0 ? `、${missing} 段沒寫成` : ""}`,
      embed: (done: number, total: number) =>
        `正在把內容整理成可搜尋的資料 ${done}／${total} 段`,
      verify: "正在檢查新版本是否完整，通過後就會套用",
    },
  },
  "zh-CN": {
    running: (done: number, total: number) =>
      `正在整理代码说明 ${done}／${total}`,
    missing: (count: number) =>
      `有 ${count} 段代码没有说明，再发布一次会从中断处接着做`,
    unavailable: "这次没有代码说明（没有可用的分析模型）",
    activityTitle: "准备过程（即时）",
    activityLastTitle: "最近一次的准备过程",
    activityHint:
      "这里会即时显示正在读哪个项目、请模型处理哪些文件。大型作品集第一次可能要约一小时，可以离开这页再回来。",
    activityLabel: "准备过程记录",
    elapsed: (seconds: number) =>
      `已进行 ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`,
    activityNow: "现在进行中",
    activityHistory: "已发生的步骤",
    activityRecent: (count: number) => `最近 ${count} 则`,
    activityEarlier: (count: number) => `显示更早的 ${count} 则`,
    activitySampleToggle: "看说明",
    sampleLabel: "最新写好的说明",
    activityCount: (done: number, total: number) => `${done}／${total}`,
    activityMeter: {
      batch: { label: "正在整理代码说明", unit: () => "批" },
      embed: { label: "正在把内容整理成可搜索的数据", unit: () => "段" },
    },
    activity: {
      repository: "正在从 GitHub 取得项目",
      read: (files: number, passages: number) =>
        `已读取 ${files} 个文件，分成 ${passages} 段`,
      describeBatch: (
        done: number,
        total: number,
        count: number,
        files: number,
      ) => ({
        prefix: `第 ${done}／${total} 批：`,
        action: `请模型替 ${count} 段代码写说明`,
        suffix: `，涵盖 ${files} 个文件`,
      }),
      describeRetry: (count: number) =>
        `有 ${count} 段没写成，再请模型重写一次`,
      describeDone: (
        done: number,
        total: number,
        described: number,
        cached: number,
        missing: number,
      ) =>
        `第 ${done}／${total} 批完成：新写 ${described} 段、沿用先前 ${cached} 段${missing > 0 ? `、${missing} 段没写成` : ""}`,
      embed: (done: number, total: number) =>
        `正在把内容整理成可搜索的数据 ${done}／${total} 段`,
      verify: "正在检查新版本是否完整，通过后就会套用",
    },
  },
  en: {
    running: (done: number, total: number) =>
      `Preparing code descriptions ${done}/${total}`,
    missing: (count: number) =>
      `${count} code passages have no description. Publish again to continue where it stopped.`,
    unavailable:
      "No code descriptions this time (no analysis model is available).",
    activityTitle: "Preparation progress (live)",
    activityLastTitle: "Last preparation progress",
    activityHint:
      "This shows which project is being read and which files the model is working on. A large portfolio can take about an hour the first time; you can leave this page and come back.",
    activityLabel: "Preparation progress log",
    elapsed: (seconds: number) =>
      `Elapsed ${Math.floor(seconds / 60)} min ${seconds % 60} s`,
    activityNow: "In progress",
    activityHistory: "Steps so far",
    activityRecent: (count: number) => `Last ${count}`,
    activityEarlier: (count: number) =>
      `Show ${count} earlier ${count === 1 ? "step" : "steps"}`,
    activitySampleToggle: "Read description",
    sampleLabel: "Latest description",
    activityCount: (done: number, total: number) => `${done}/${total}`,
    activityMeter: {
      batch: {
        label: "Preparing code descriptions",
        unit: (total: number) => (total === 1 ? "batch" : "batches"),
      },
      embed: {
        label: "Making content searchable",
        unit: (total: number) => (total === 1 ? "passage" : "passages"),
      },
    },
    activity: {
      repository: "Fetching project from GitHub",
      read: (files: number, passages: number) =>
        `Read ${files} files, split into ${passages} passages`,
      describeBatch: (
        done: number,
        total: number,
        count: number,
        files: number,
      ) => ({
        prefix: `Batch ${done}/${total}: `,
        action: `asking the model to describe ${count} code passages`,
        suffix: ` across ${files} files`,
      }),
      describeRetry: (count: number) =>
        `${count} passages were not written; asking the model once more`,
      describeDone: (
        done: number,
        total: number,
        described: number,
        cached: number,
        missing: number,
      ) =>
        `Batch ${done}/${total} done: ${described} new, ${cached} reused${missing > 0 ? `, ${missing} not written` : ""}`,
      embed: (done: number, total: number) =>
        `Turning content into searchable data ${done}/${total} passages`,
      verify:
        "Checking that the new version is complete; it is applied once it passes",
    },
  },
  es: {
    running: (done: number, total: number) =>
      `Preparando descripciones del código ${done}/${total}`,
    missing: (count: number) =>
      `${count} fragmentos de código no tienen descripción. Vuelve a publicar para continuar donde se interrumpió.`,
    unavailable:
      "Esta vez no hay descripciones del código (no hay un modelo de análisis disponible).",
    activityTitle: "Progreso de la preparación (en vivo)",
    activityLastTitle: "Progreso de la última preparación",
    activityHint:
      "Aquí se ve qué proyecto se está leyendo y en qué archivos trabaja el modelo. Un portafolio grande puede tardar cerca de una hora la primera vez; puedes salir de esta página y volver.",
    activityLabel: "Registro del progreso de la preparación",
    elapsed: (seconds: number) =>
      `Transcurrido ${Math.floor(seconds / 60)} min ${seconds % 60} s`,
    activityNow: "En curso",
    activityHistory: "Pasos realizados",
    activityRecent: (count: number) =>
      `${count === 1 ? "Último paso" : `Últimos ${count} pasos`}`,
    activityEarlier: (count: number) =>
      `Mostrar ${count} ${count === 1 ? "paso anterior" : "pasos anteriores"}`,
    activitySampleToggle: "Ver descripción",
    sampleLabel: "Última descripción",
    activityCount: (done: number, total: number) => `${done}/${total}`,
    activityMeter: {
      batch: {
        label: "Preparando descripciones del código",
        unit: (total: number) => (total === 1 ? "lote" : "lotes"),
      },
      embed: {
        label: "Preparando el contenido para la búsqueda",
        unit: (total: number) => (total === 1 ? "fragmento" : "fragmentos"),
      },
    },
    activity: {
      repository: "Obteniendo el proyecto desde GitHub",
      read: (files: number, passages: number) =>
        `Leídos ${files} archivos, divididos en ${passages} fragmentos`,
      describeBatch: (
        done: number,
        total: number,
        count: number,
        files: number,
      ) => ({
        prefix: `Lote ${done}/${total}: `,
        action: `el modelo describe ${count} fragmentos de código`,
        suffix: ` de ${files} archivos`,
      }),
      describeRetry: (count: number) =>
        `${count} fragmentos no se escribieron; se pide al modelo una vez más`,
      describeDone: (
        done: number,
        total: number,
        described: number,
        cached: number,
        missing: number,
      ) =>
        `Lote ${done}/${total} listo: ${described} nuevos, ${cached} reutilizados${missing > 0 ? `, ${missing} sin escribir` : ""}`,
      embed: (done: number, total: number) =>
        `Convirtiendo el contenido en datos de búsqueda ${done}/${total} fragmentos`,
      verify:
        "Comprobando que la versión nueva esté completa; se aplica cuando pase",
    },
  },
} satisfies Record<LanguageTag, PublicationMessages>;
