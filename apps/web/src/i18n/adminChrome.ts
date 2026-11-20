import { ConverterFactory } from "opencc-js/core";
import fromTaiwan from "opencc-js/from/twp";
import toChina from "opencc-js/to/cn";

import { chromeLocale } from "./languages";

let convert: ((text: string) => string) | undefined;
const converted = new Map<string, string>();
const catalogs = new WeakMap<object, unknown>();

export function toSimplified(text: string): string {
  if (!/[\u3400-\u9fff]/u.test(text)) return text;
  const cached = converted.get(text);
  if (cached !== undefined) return cached;
  convert ??= ConverterFactory(fromTaiwan, toChina);
  const result = convert(text);
  converted.set(text, result);
  return result;
}

export function chromeText(locale: string, text: string): string {
  return locale === "zh-CN" ? toSimplified(text) : text;
}

export function copyFor(locale: string, chinese: string, english: string) {
  return chromeLocale(locale) === "zh-TW"
    ? chromeText(locale, chinese)
    : english;
}

export function adminTemplate(locale: string) {
  return (pieces: TemplateStringsArray, ...values: unknown[]) =>
    pieces.reduce(
      (text, piece, index) =>
        text +
        (index === 0 ? "" : String(values[index - 1])) +
        chromeText(locale, piece),
      "",
    );
}

function simplifyCopy(value: unknown): unknown {
  if (typeof value === "string") return toSimplified(value);
  if (typeof value === "function") {
    return (...args: unknown[]) => simplifyCopy(value(...args));
  }
  if (Array.isArray(value)) return value.map(simplifyCopy);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, simplifyCopy(item)]),
    );
  }
  return value;
}

type ChromeLanguage = ReturnType<typeof chromeLocale>;
type Catalog = Record<ChromeLanguage, unknown>;

export function adminCopy<T extends Catalog>(
  locale: string,
  copy: T,
): T[ChromeLanguage];
export function adminCopy<T extends Catalog>(
  locale: string,
  copy: T | undefined,
): T[ChromeLanguage] | undefined;
export function adminCopy<T extends Catalog>(
  locale: string,
  copy: T | undefined,
): T[ChromeLanguage] | undefined {
  if (!copy) return undefined;
  const value = copy[chromeLocale(locale)];
  if (locale !== "zh-CN") return value;
  if (value && typeof value === "object") {
    if (!catalogs.has(value)) catalogs.set(value, simplifyCopy(value));
    return catalogs.get(value) as T[ChromeLanguage];
  }
  return simplifyCopy(value) as T[ChromeLanguage];
}
