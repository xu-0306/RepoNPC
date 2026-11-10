import type { LanguageTag } from "../../i18n/languages";

export function localPreviewLabel(locale: LanguageTag): string {
  return {
    "zh-TW": "本機預覽・尚未上線",
    "zh-CN": "本机预览・尚未上线",
    en: "Local preview · not published",
    es: "Vista previa local · sin publicar",
  }[locale];
}
