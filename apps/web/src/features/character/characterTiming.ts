import type { CharacterState } from "./CharacterRenderer";

const DEFAULT_FRAME_MS = 160;
const MIN_FRAME_MS = 80;
const MAX_FRAME_MS = 1000;

/** Returns a configuration-bounded animation duration in whole milliseconds. */
export function normalizeFrameDurationMs(frameDurationMs?: number): number {
  if (
    typeof frameDurationMs !== "number" ||
    !Number.isFinite(frameDurationMs)
  ) {
    return DEFAULT_FRAME_MS;
  }
  return Math.min(
    MAX_FRAME_MS,
    Math.max(MIN_FRAME_MS, Math.round(frameDurationMs)),
  );
}

/** Both the CSS sprite and the upload canvas play the four poses in order. */
export function characterFrameDelays(
  state: CharacterState,
  frameDurationMs?: number,
) {
  const ms = normalizeFrameDurationMs(frameDurationMs);
  if (ms === DEFAULT_FRAME_MS) {
    if (state === "idle") return [2840, 120, 120, 120];
    if (state === "offline") return [800, 800, 800, 800];
  }
  return [ms, ms, ms, ms];
}
