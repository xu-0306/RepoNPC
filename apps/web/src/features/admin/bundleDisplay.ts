import type { LanguageTag as Locale } from "../../i18n/languages";

const BUNDLE_TIMESTAMP =
  /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z(?:[-_].+)?$/;

export interface BundleDisplay {
  label: string;
  iso: string | null;
  raw: string;
  formatted: boolean;
}

export function formatBundleDisplay(
  bundleId: string,
  locale: Locale,
): BundleDisplay {
  const match = BUNDLE_TIMESTAMP.exec(bundleId);
  if (!match) {
    return { label: bundleId, iso: null, raw: bundleId, formatted: false };
  }
  const [, yr, mo, dy, hr, mi, sc] = match;
  const year = Number(yr);
  const month = Number(mo);
  const day = Number(dy);
  const hour = Number(hr);
  const minute = Number(mi);
  const second = Number(sc);
  const timestamp = Date.UTC(year, month - 1, day, hour, minute, second);
  const date = new Date(timestamp);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    return { label: bundleId, iso: null, raw: bundleId, formatted: false };
  }
  return {
    label: new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date),
    iso: date.toISOString(),
    raw: bundleId,
    formatted: true,
  };
}
