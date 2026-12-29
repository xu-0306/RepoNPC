import { useLayoutEffect, useRef, type CSSProperties } from "react";

import "./CharacterRenderer.css";

export const CHARACTER_STATES = [
  "idle",
  "walk",
  "listen",
  "think",
  "talk",
  "success",
  "offline",
] as const;

export type CharacterState = (typeof CHARACTER_STATES)[number];
export type CharacterMovement = "none" | "subtle";

export const CHARACTER_FRAME_SIZE = 64;
export const CHARACTER_SHEET_WIDTH = 256;
export const CHARACTER_SHEET_HEIGHT = 448;
export const CHARACTER_FRAME_COUNT = 4;
export const DEFAULT_CHARACTER_FRAME_DURATION_MS = 160;
export const MIN_CHARACTER_FRAME_DURATION_MS = 80;
export const MAX_CHARACTER_FRAME_DURATION_MS = 1000;

export interface CharacterRendererProps {
  assetUrl: string;
  state: CharacterState;
  stateLabel: string;
  reducedMotion: boolean;
  frame?: number;
  frameDurationMs?: number;
  movement?: CharacterMovement;
  className?: string;
  onSheetLoad?: (image: HTMLImageElement) => void;
}

/** Returns a valid sheet column for any runtime frame value. */
export function normalizeCharacterFrame(frame?: number): number {
  if (typeof frame !== "number" || !Number.isFinite(frame)) {
    return 0;
  }

  return Math.min(CHARACTER_FRAME_COUNT - 1, Math.max(0, Math.trunc(frame)));
}

/** Returns a configuration-bounded animation duration in whole milliseconds. */
export function normalizeFrameDurationMs(frameDurationMs?: number): number {
  if (
    typeof frameDurationMs !== "number" ||
    !Number.isFinite(frameDurationMs)
  ) {
    return DEFAULT_CHARACTER_FRAME_DURATION_MS;
  }

  return Math.min(
    MAX_CHARACTER_FRAME_DURATION_MS,
    Math.max(MIN_CHARACTER_FRAME_DURATION_MS, Math.round(frameDurationMs)),
  );
}

/** Keeps public bundle animation metadata within the supported movement contract. */
export function normalizeCharacterMovement(
  movement?: unknown,
): CharacterMovement {
  return movement === "none" ? "none" : "subtle";
}

export function getCharacterStateRow(state: CharacterState): number {
  return CHARACTER_STATES.indexOf(state);
}

export function CharacterRenderer({
  assetUrl,
  state,
  stateLabel,
  reducedMotion,
  frame,
  frameDurationMs,
  movement = "subtle",
  className,
  onSheetLoad,
}: CharacterRendererProps) {
  const sheet = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    // Restart the row before paint without replacing or reloading the images.
    for (const animation of sheet.current?.getAnimations() ?? []) {
      animation.currentTime = 0;
    }
  }, [assetUrl, state]);
  const initialFrame = reducedMotion ? 0 : normalizeCharacterFrame(frame);
  const row = getCharacterStateRow(state);
  const cycle = `${normalizeFrameDurationMs(frameDurationMs) * CHARACTER_FRAME_COUNT}ms`;
  const configuredMovement = normalizeCharacterMovement(movement);
  const rendererClassName = ["character-renderer", className]
    .filter(Boolean)
    .join(" ");
  // Clip before scaling and outlining. At fractional screen positions, viewport
  // overflow alone can leave a hairline of the neighbouring cell in the outline.
  const top = row * CHARACTER_FRAME_SIZE;
  function crop(column: number) {
    const left = column * CHARACTER_FRAME_SIZE;
    const right = 2 * CHARACTER_SHEET_WIDTH - left - CHARACTER_FRAME_SIZE;
    const bottom = CHARACTER_SHEET_HEIGHT - top - CHARACTER_FRAME_SIZE;
    return `inset(${top}px ${right}px ${bottom}px ${left}px)`;
  }
  const spriteStyle = {
    "--character-animation-duration": cycle,
    "--character-crop-start": crop(initialFrame),
    "--character-crop-end": crop(initialFrame + CHARACTER_FRAME_COUNT),
    "--character-frame-end-x": `${
      -(initialFrame + CHARACTER_FRAME_COUNT) * CHARACTER_FRAME_SIZE
    }px`,
    "--character-frame-start-x": `${-initialFrame * CHARACTER_FRAME_SIZE}px`,
    "--character-row-offset-y": `${-top}px`,
  } as CSSProperties;

  return (
    <span
      aria-label={stateLabel}
      className={rendererClassName}
      data-character-state={state}
      data-character-movement={state === "walk" ? configuredMovement : "none"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      role="img"
      style={
        state === "walk"
          ? ({ "--character-walk-duration": cycle } as CSSProperties)
          : undefined
      }
    >
      <span aria-hidden="true" className="character-renderer__viewport">
        <span
          className="character-renderer__sheet"
          ref={sheet}
          style={spriteStyle}
        >
          <img
            alt=""
            className="character-renderer__sheet-image"
            draggable={false}
            height={CHARACTER_SHEET_HEIGHT}
            onLoad={
              onSheetLoad && ((event) => onSheetLoad(event.currentTarget))
            }
            src={assetUrl}
            width={CHARACTER_SHEET_WIDTH}
          />
          <img
            alt=""
            className="character-renderer__sheet-image"
            draggable={false}
            height={CHARACTER_SHEET_HEIGHT}
            src={assetUrl}
            width={CHARACTER_SHEET_WIDTH}
          />
        </span>
      </span>
    </span>
  );
}
