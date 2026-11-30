import { describe, expect, it } from "vitest";
import {
  analysisRunTimes,
  formatAnalysisRunTime,
  noteActiveItemIds,
  type AnalysisRunItem,
} from "./analysisRunTimes";

function item(overrides: Partial<AnalysisRunItem>): AnalysisRunItem {
  return {
    item_id: "item-1",
    slug: "xu-0306/live-subtitle",
    state: "complete",
    ...overrides,
  };
}

describe("analysisRunTimes", () => {
  it("labels a cache reuse with the cached result time", () => {
    const times = analysisRunTimes(
      [
        item({
          cache_reused: true,
          cached_result_at: "2026-11-29T15:53:00Z",
          finished_at: "2026-11-30T10:45:00Z",
        }),
      ],
      new Set(),
    );
    expect(times.get("xu-0306/live-subtitle")).toEqual({
      kind: "reused",
      at: "2026-11-29T15:53:00Z",
    });
  });

  it("labels an item seen running in this session as this run", () => {
    const seen = new Set<string>();
    noteActiveItemIds([item({ state: "generating" })], seen);
    const times = analysisRunTimes(
      [item({ finished_at: "2026-11-30T10:45:00Z" })],
      seen,
    );
    expect(times.get("xu-0306/live-subtitle")).toEqual({
      kind: "this_run",
      at: "2026-11-30T10:45:00Z",
    });
  });

  it("labels a terminal item not seen running as earlier", () => {
    const times = analysisRunTimes(
      [item({ state: "failed", finished_at: "2026-11-29T15:49:00Z" })],
      new Set(),
    );
    expect(times.get("xu-0306/live-subtitle")).toEqual({
      kind: "earlier",
      at: "2026-11-29T15:49:00Z",
    });
  });

  it("gives no entry without a finished time and no reuse", () => {
    const times = analysisRunTimes(
      [item({ state: "generating", finished_at: null })],
      new Set(),
    );
    expect(times.has("xu-0306/live-subtitle")).toBe(false);
  });

  it("ignores superseded items", () => {
    const times = analysisRunTimes(
      [
        item({
          item_id: "old",
          superseded_at: "2026-11-30T09:00:00Z",
          finished_at: "2026-11-29T15:49:00Z",
        }),
      ],
      new Set(),
    );
    expect(times.has("xu-0306/live-subtitle")).toBe(false);
  });

  it("does not treat a reuse flag without a cached time as reused", () => {
    const times = analysisRunTimes(
      [
        item({
          cache_reused: true,
          cached_result_at: null,
          finished_at: "2026-11-29T15:49:00Z",
        }),
      ],
      new Set(),
    );
    expect(times.get("xu-0306/live-subtitle")?.kind).toBe("earlier");
  });

  it("formats month, day, hour and minute in the page locale", () => {
    const at = "2026-11-29T12:00:00Z";
    const formattedTw = formatAnalysisRunTime(at, "zh-TW");
    const formattedEn = formatAnalysisRunTime(at, "en");
    expect(formattedTw).toMatch(/11\/29/);
    expect(formattedEn).toMatch(/11\/29/);
    expect(formatAnalysisRunTime("not a time", "en")).toBe("not a time");
  });
});
