import { useLayoutEffect, useRef, type CSSProperties } from "react";

import { characterFrameDelays } from "./characterTiming";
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
  const delays = characterFrameDelays(state, frameDurationMs);
  const cycle = `${delays.reduce((sum, ms) => sum + ms, 0)}ms`;
  const uneven = delays.some((ms) => ms !== delays[0]);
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
    "--character-crop-2": crop(initialFrame + 1),
    "--character-crop-3": crop(initialFrame + 2),
    "--character-crop-4": crop(initialFrame + 3),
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
      data-character-timing={uneven ? "uneven" : undefined}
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
