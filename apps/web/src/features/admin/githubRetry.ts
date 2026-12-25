import { adminTemplate, chromeText, copyFor } from "../../i18n/adminChrome";
import { chromeLocale } from "../../i18n/languages";
import type { LanguageTag as Locale } from "../../i18n/languages";

export function githubRateLimitLabel(locale: Locale): string {
  return copyFor(
    locale,
    "為了避免被 GitHub 擋下，RepoNPC 先暫停需要新資料的工作",
    "RepoNPC paused work that needs new data to avoid being blocked by GitHub",
  );
}

/**
 * Why work is paused, what it means for the owner's progress, and when to
 * continue. Shown wherever the GitHub pause blocks the owner (ADR-118).
 */
export function githubRateLimitDetail(
  locale: Locale,
  retryAfterSeconds?: number,
  nowMs: number = Date.now(),
): string {
  const waiting = retryAfterSeconds !== undefined && retryAfterSeconds > 0;
  const why = copyFor(
    locale,
    "GitHub 對未登入的程式每小時只開放 60 次讀取，這個小時的額度快用完了。沒有任何內容遺失，已完成的進度與設定都會保留。",
    "GitHub allows apps that are not signed in only 60 reads per hour, and this hour's share is almost used up. Nothing is lost: finished progress and your settings are kept.",
  );
  if (!waiting) {
    return `${why}${copyFor(
      locale,
      "額度每小時重新計算，請稍後再試；等待期間可以先處理其他設定。",
      " The allowance resets every hour, so try again later; you can work on other settings meanwhile.",
    )}`;
  }
  const clock = clockAfter(retryAfterSeconds, locale, nowMs);
  const chinese = chromeLocale(locale) === "zh-TW";
  const separator = chinese ? "" : " ";
  const expected = chinese
    ? adminTemplate(
        locale,
      )`預計 ${clock} 左右恢復；等待期間可以先處理其他設定。`
    : `Expected back around ${clock}; you can work on other settings meanwhile.`;
  return `${why}${separator}${retryAfter(retryAfterSeconds, locale)}${separator}${expected}`;
}

export function githubRateLimitMessage(
  locale: Locale,
  retryAfterSeconds?: number,
  nowMs: number = Date.now(),
): string {
  const detail = githubRateLimitDetail(locale, retryAfterSeconds, nowMs);
  return `${githubRateLimitLabel(locale)}${copyFor(locale, "。", ". ")}${detail}`;
}

export function retryAfter(seconds: number, locale: Locale): string {
  return chromeLocale(locale) === "zh-TW"
    ? adminTemplate(locale)`請在約 ${formatDuration(seconds, locale)} 後再試。`
    : `Try again in about ${formatDuration(seconds, locale)}.`;
}

export function formatDuration(
  seconds: number,
  locale: Locale,
  style: "units" | "clock" | "estimate" | "elapsed" = "units",
): string {
  const boundedSeconds = Math.max(0, Math.round(seconds));
  const wholeMinutes = Math.floor(boundedSeconds / 60);
  const remainder = boundedSeconds % 60;
  if (style === "clock")
    return `${wholeMinutes}:${String(remainder).padStart(2, "0")}`;

  const estimate = style === "estimate";
  if (estimate && seconds < 60) {
    return copyFor(locale, "不到 1 分鐘", "less than a minute");
  }
  const totalMinutes = estimate ? Math.round(seconds / 60) : wholeMinutes;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const chinese = chromeLocale(locale) === "zh-TW";
  const [hourUnit, minuteUnit, secondUnit] = chinese
    ? [chromeText(locale, " 小時"), " 分", " 秒"]
    : style === "units"
      ? ["h", "m", "s"]
      : [" h", " min", " s"];
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}${hourUnit}`);
  if (minutes > 0 || style === "elapsed" || (!estimate && hours > 0)) {
    parts.push(`${minutes}${minuteUnit}`);
  }
  if (!estimate) parts.push(`${remainder}${secondUnit}`);
  const duration = parts.join(" ");
  if (!estimate) return duration;
  if (chinese) return adminTemplate(locale)`約 ${duration}`;
  return `about ${duration}`;
}

function clockAfter(seconds: number, locale: Locale, nowMs: number): string {
  return new Date(nowMs + seconds * 1000).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
