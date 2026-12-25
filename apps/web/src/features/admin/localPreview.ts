import { copyFor } from "../../i18n/adminChrome";
import type { LanguageTag } from "../../i18n/languages";

export function localPreviewLabel(locale: LanguageTag): string {
  return copyFor(locale, "本機預覽・尚未上線", "Local preview · not published");
}
