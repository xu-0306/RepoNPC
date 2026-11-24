import { adminTemplate, copyFor } from "../../i18n/adminChrome";
import { chromeLocale } from "../../i18n/languages";
import type { LanguageTag as Locale } from "../../i18n/languages";

export function githubRateLimitLabel(locale: Locale): string {
  return copyFor(
    locale,
    "為了避免被 GitHub 擋下，RepoNPC 先暫停需要新資料的工作",
    "RepoNPC paused work that needs new data to avoid being blocked by GitHub",
  );
}

export function githubRateLimitMessage(
  locale: Locale,
  retryAfterSeconds?: number,
): string {
  if (locale === "es") {
    const label =
      "RepoNPC pausó las tareas que necesitan datos nuevos para evitar un bloqueo de GitHub.";
    return retryAfterSeconds !== undefined && retryAfterSeconds > 0
      ? `${label} Inténtalo de nuevo en unos ${formatDuration(retryAfterSeconds, locale)}.`
      : label;
  }
  const label = githubRateLimitLabel(locale);
  return retryAfterSeconds !== undefined && retryAfterSeconds > 0
    ? `${label}${copyFor(locale, "；", ". ")}${retryAfter(retryAfterSeconds, locale)}`
    : `${label}${copyFor(locale, "。", ".")}`;
}

export function retryAfter(seconds: number, locale: Locale): string {
  return chromeLocale(locale) === "zh-TW"
    ? adminTemplate(locale)`請在約 ${formatDuration(seconds, locale)} 後再試。`
    : `Try again in about ${formatDuration(seconds, locale)}.`;
}

export function formatDuration(seconds: number, locale: Locale): string {
  const boundedSeconds = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(boundedSeconds / 60);
  const remainder = boundedSeconds % 60;
  if (chromeLocale(locale) === "zh-TW") {
    return minutes > 0
      ? adminTemplate(locale)`${minutes} 分 ${remainder} 秒`
      : adminTemplate(locale)`${remainder} 秒`;
  }
  return minutes > 0 ? `${minutes}m ${remainder}s` : `${remainder}s`;
}
