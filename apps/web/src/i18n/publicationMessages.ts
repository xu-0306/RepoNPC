import { formatDuration } from "../features/admin/githubRetry";
import { adminCopy, chromeText } from "./adminChrome";
import type { LanguageTag } from "./languages";

interface PublicationLiveMessages {
  waiting: string;
  thinking: string;
  generating: string;
  stopped: string;
  summary: string;
  timeout: string;
  noResponse: string;
  status: (status: number) => string;
  providerQuote: readonly [string, string];
  retry: (time: string, attempt: number, attempts: number) => string;
  eta: (time: string) => string;
  calculating: string;
  resume: string;
  publishAgain: string;
}

const publicationLive = {
  "zh-TW": {
    waiting: "等待 AI 回應中",
    thinking: "AI 思考中…",
    generating: "AI 正在寫說明…",
    stopped: "程式碼說明暫停了。",
    summary: "AI 的思考摘要（未經檢查）",
    timeout: "AI 服務超過 5 分鐘沒有回應",
    noResponse: "AI 服務未能完成請求",
    status: (status: number) => `AI 服務商回應 ${status}`,
    providerQuote: ["：『", "』"],
    retry: (time: string, attempt: number, attempts: number) =>
      `${time} 後重試（第 ${attempt} 次，共 ${attempts} 次）`,
    eta: (time: string) => `預估剩餘時間：${time}`,
    calculating: "計算中",
    resume: "請依上面的說明處理，再發佈一次會從中斷的地方接著做。",
    publishAgain: "再發佈一次",
  },
  en: {
    waiting: "Waiting for the AI",
    thinking: "AI is thinking…",
    generating: "AI is writing descriptions…",
    stopped: "Code descriptions paused.",
    summary: "AI reasoning summary (unverified)",
    timeout: "The AI service did not respond within 5 minutes",
    noResponse: "The AI service could not complete the request",
    status: (status: number) => `AI provider returned ${status}`,
    providerQuote: [": “", "”"],
    retry: (time: string, attempt: number, attempts: number) =>
      `Retry in ${time} (retry ${attempt} of ${attempts})`,
    eta: (time: string) => `Estimated time remaining: ${time}`,
    calculating: "Calculating",
    resume:
      "Follow the guidance above, then publish again to continue where it stopped.",
    publishAgain: "Publish again",
  },
  es: {
    waiting: "Esperando respuesta de la IA",
    thinking: "La IA está razonando…",
    generating: "La IA está redactando las descripciones…",
    stopped: "Se pausaron las descripciones del código.",
    summary: "Resumen del razonamiento de la IA (sin verificar)",
    timeout: "El servicio de IA no respondió en 5 minutos",
    noResponse: "El servicio de IA no pudo completar la solicitud",
    status: (status: number) => `El proveedor de IA respondió con ${status}`,
    providerQuote: [": «", "»"],
    retry: (time: string, attempt: number, attempts: number) =>
      `Reintento en ${time} (${attempt} de ${attempts})`,
    eta: (time: string) => `Tiempo restante estimado: ${time}`,
    calculating: "Calculando",
    resume:
      "Sigue las indicaciones anteriores y vuelve a publicar para continuar donde se interrumpió.",
    publishAgain: "Volver a publicar",
  },
} satisfies Record<Exclude<LanguageTag, "zh-CN">, PublicationLiveMessages>;

export interface PublicationMessages {
  running: (done: number, total: number) => string;
  missing: (count: number, percent: string) => string;
  live: PublicationLiveMessages;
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

const missingDescriptionZhTW = (count: number, percent: string) =>
  `有 ${percent} 的段落沒有說明（${count} 段），再發佈一次會從中斷處接著做`;
const activityHintZhTW =
  "每完成一批，下方的時間估計就會更新。你可以離開這頁再回來。";
const elapsedZhTW = (seconds: number) =>
  `已進行 ${formatDuration(seconds, "zh-TW", "elapsed")}`;

export const publicationMessages = {
  "zh-TW": {
    running: (done: number, total: number) =>
      `正在整理程式碼說明 ${done}／${total}`,
    missing: missingDescriptionZhTW,
    live: publicationLive["zh-TW"],
    unavailable: "這次沒有程式碼說明（沒有可用的分析模型）",
    activityTitle: "準備過程（即時）",
    activityLastTitle: "最近一次的準備過程",
    activityHint: activityHintZhTW,
    activityLabel: "準備過程記錄",
    elapsed: elapsedZhTW,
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
    missing: (count: number, percent: string) =>
      chromeText("zh-CN", missingDescriptionZhTW(count, percent)),
    get live() {
      return adminCopy("zh-CN", publicationLive);
    },
    unavailable: "这次没有代码说明（没有可用的分析模型）",
    activityTitle: "准备过程（即时）",
    activityLastTitle: "最近一次的准备过程",
    get activityHint() {
      return chromeText("zh-CN", activityHintZhTW);
    },
    activityLabel: "准备过程记录",
    elapsed: (seconds: number) => chromeText("zh-CN", elapsedZhTW(seconds)),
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
    missing: (count: number, percent: string) =>
      `${percent} of code passages have no description (${count} passages). Publish again to continue where it stopped.`,
    live: publicationLive.en,
    unavailable:
      "No code descriptions this time (no analysis model is available).",
    activityTitle: "Preparation progress (live)",
    activityLastTitle: "Last preparation progress",
    activityHint:
      "The estimate below updates as batches finish. You can leave this page and come back.",
    activityLabel: "Preparation progress log",
    elapsed: (seconds: number) =>
      `Elapsed ${formatDuration(seconds, "en", "elapsed")}`,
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
    missing: (count: number, percent: string) =>
      `El ${percent} de los fragmentos de código no tiene descripción (${count} fragmentos). Vuelve a publicar para continuar donde se interrumpió.`,
    live: publicationLive.es,
    unavailable:
      "Esta vez no hay descripciones del código (no hay un modelo de análisis disponible).",
    activityTitle: "Progreso de la preparación (en vivo)",
    activityLastTitle: "Progreso de la última preparación",
    activityHint:
      "La estimación de abajo se actualiza a medida que se completan los lotes. Puedes salir de esta página y volver.",
    activityLabel: "Registro del progreso de la preparación",
    elapsed: (seconds: number) =>
      `Transcurrido ${formatDuration(seconds, "es", "elapsed")}`,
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
