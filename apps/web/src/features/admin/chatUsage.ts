// Pure helpers for the visitor question limit and usage panel.

export interface ChatUsageSettings {
  visitor_daily_limit: number;
  global_daily_ceiling: number | null;
  input_price_per_million: number | null;
  output_price_per_million: number | null;
  price_currency: string;
}

export interface ChatUsageDay {
  usage_date: string;
  accepted_count: number;
  usage_reported_count: number;
  input_token_count: number | null;
  output_token_count: number | null;
  estimated_cost_micros: number | null;
}

export interface ChatUsageView {
  settings: ChatUsageSettings;
  environment: {
    global_daily_ceiling: number | null;
    input_price_per_million: number | null;
    output_price_per_million: number | null;
  };
  days: ChatUsageDay[];
}

export interface ChatUsageDraft {
  visitorLimit: string;
  ceiling: string;
  inputPrice: string;
  outputPrice: string;
  currency: string;
}

const text = (value: number | null): string =>
  value === null ? "" : String(value);

export function draftFromSettings(settings: ChatUsageSettings): ChatUsageDraft {
  return {
    visitorLimit: String(settings.visitor_daily_limit),
    ceiling: text(settings.global_daily_ceiling),
    inputPrice: text(settings.input_price_per_million),
    outputPrice: text(settings.output_price_per_million),
    currency: settings.price_currency,
  };
}

function wholeNumber(value: string, min: number, max: number): number | null {
  const trimmed = value.trim();
  if (!/^[0-9]{1,7}$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return parsed >= min && parsed <= max ? parsed : null;
}

// Empty means "not set"; anything else must be a plain non-negative number.
function optionalPrice(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (!/^[0-9]{1,7}(\.[0-9]{1,6})?$/.test(trimmed)) return undefined;
  const parsed = Number(trimmed);
  return parsed <= 1_000_000 ? parsed : undefined;
}

/** The request body, or null when any field is not valid. */
export function parseChatUsageDraft(
  draft: ChatUsageDraft,
): ChatUsageSettings | null {
  const visitorLimit = wholeNumber(draft.visitorLimit, 1, 10_000);
  const ceiling =
    draft.ceiling.trim() === ""
      ? null
      : wholeNumber(draft.ceiling, 1, 1_000_000);
  const inputPrice = optionalPrice(draft.inputPrice);
  const outputPrice = optionalPrice(draft.outputPrice);
  const currency = draft.currency.trim();
  if (
    visitorLimit === null ||
    (draft.ceiling.trim() !== "" && ceiling === null) ||
    inputPrice === undefined ||
    outputPrice === undefined ||
    currency.length < 1 ||
    currency.length > 8
  ) {
    return null;
  }
  return {
    visitor_daily_limit: visitorLimit,
    global_daily_ceiling: ceiling,
    input_price_per_million: inputPrice,
    output_price_per_million: outputPrice,
    price_currency: currency,
  };
}

/** Micro-units are millionths of the currency unit. */
export function formatCost(
  micros: number,
  currency: string,
  locale: string,
): string {
  const amount = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(micros / 1_000_000);
  return `${amount} ${currency}`;
}
