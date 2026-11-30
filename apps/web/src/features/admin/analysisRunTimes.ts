// Which earlier or current analysis run produced each repository's visible result.
// Kept out of the persisted guided state: this is per page session, never stored.

export interface AnalysisRunItem {
  item_id: string;
  slug: string;
  state: string;
  superseded_at?: string | null;
  cache_reused?: boolean;
  cached_result_at?: string | null;
  finished_at?: string | null;
}

export type AnalysisRunKind = "reused" | "this_run" | "earlier";

export interface AnalysisRunTime {
  kind: AnalysisRunKind;
  at: string;
}

const TERMINAL_ITEM_STATES = [
  "complete",
  "failed",
  "cancelled",
  "needs_retry_confirmation",
];

// Records item ids that this page session saw while they were still running.
export function noteActiveItemIds(
  items: readonly AnalysisRunItem[],
  seenActive: Set<string>,
): void {
  for (const item of items) {
    if (item.superseded_at) continue;
    if (!TERMINAL_ITEM_STATES.includes(item.state)) {
      seenActive.add(item.item_id);
    }
  }
}

// Later items for the same repository win. Superseded items are ignored, and a
// repository with no usable time gets no entry, so it shows no line.
export function analysisRunTimes(
  items: readonly AnalysisRunItem[],
  seenActive: ReadonlySet<string>,
): Map<string, AnalysisRunTime> {
  const times = new Map<string, AnalysisRunTime>();
  for (const item of items) {
    if (item.superseded_at) continue;
    const entry = analysisRunTime(item, seenActive);
    if (entry) times.set(item.slug, entry);
    else times.delete(item.slug);
  }
  return times;
}

function analysisRunTime(
  item: AnalysisRunItem,
  seenActive: ReadonlySet<string>,
): AnalysisRunTime | null {
  if (item.cache_reused && item.cached_result_at) {
    return { kind: "reused", at: item.cached_result_at };
  }
  if (!item.finished_at) return null;
  return {
    kind: seenActive.has(item.item_id) ? "this_run" : "earlier",
    at: item.finished_at,
  };
}

// Month/day hour:minute in the page locale, e.g. "11/29 23:49".
export function formatAnalysisRunTime(at: string, locale: string): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return at;
  return new Intl.DateTimeFormat(locale, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}
