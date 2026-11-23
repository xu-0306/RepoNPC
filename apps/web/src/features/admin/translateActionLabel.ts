import { adminTemplate } from "../../i18n/adminChrome";
import { chromeLocale, type LanguageTag as Locale } from "../../i18n/languages";

// "把繁體中文翻成 English" / "Translate 繁體中文 to English"; without a source
// column, "翻成 English" / "Translate to English". Latin names get a space on
// each side of CJK text.
export function translateActionLabel(
  locale: Locale,
  source: string | null,
  target: string,
) {
  if (chromeLocale(locale) !== "zh-TW")
    return source
      ? `Translate ${source} to ${target}`
      : `Translate to ${target}`;
  const tpl = adminTemplate(locale);
  const gap = (name: string) => (/[A-Za-z]/.test(name) ? ` ${name} ` : name);
  return (
    source ? tpl`把${gap(source)}翻成${gap(target)}` : tpl`翻成${gap(target)}`
  ).trim();
}
