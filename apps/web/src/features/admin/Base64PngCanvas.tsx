import { useEffect, useRef, useState } from "react";

import {
  CHARACTER_FRAME_COUNT,
  CHARACTER_FRAME_SIZE,
  CHARACTER_SHEET_HEIGHT,
  CHARACTER_SHEET_WIDTH,
  getCharacterStateRow,
  type CharacterState,
} from "../character/CharacterRenderer";
import { characterFrameDelays } from "../character/characterTiming";
import { drawAlignedFrame, type FrameOffset } from "./characterFrameAlignment";

interface Base64PngCanvasProps {
  pngBase64: string;
  pngUrl?: string;
  width: number;
  height: number;
  label: string;
  failureText: string;
  /** When set, a failed draw shows a button that tries again. */
  retryLabel?: string;
  className?: string;
  state?: CharacterState;
  frameDurationMs?: number;
  frame?: number | null;
  frameOffsets?: FrameOffset[];
}

/** Draws API-provided PNG bytes without a data/blob image URL, preserving img-src 'self'. */
export function Base64PngCanvas({
  pngBase64,
  pngUrl,
  width,
  height,
  label,
  failureText,
  retryLabel,
  className,
  state,
  frameDurationMs,
  frame,
  frameOffsets,
}: Base64PngCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const sourceKey = pngUrl ?? pngBase64;
  const failed = failedSource === sourceKey;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let cancelled = false;
    let bitmap: ImageBitmap | null = null;
    let timer: number | undefined;
    let activeFrame = frame ?? 0;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const draw = () => {
      if (!bitmap) return;
      context.imageSmoothingEnabled = false;
      context.clearRect(0, 0, width, height);
      if (state) {
        const row = getCharacterStateRow(state);
        drawAlignedFrame(
          context,
          bitmap,
          row,
          activeFrame,
          frameOffsets?.[row * CHARACTER_FRAME_COUNT + activeFrame] ?? {
            x: 0,
            y: 0,
          },
          0,
          0,
        );
      } else if (frameOffsets) {
        for (
          let row = 0;
          row < CHARACTER_SHEET_HEIGHT / CHARACTER_FRAME_SIZE;
          row += 1
        ) {
          for (let column = 0; column < CHARACTER_FRAME_COUNT; column += 1) {
            drawAlignedFrame(
              context,
              bitmap,
              row,
              column,
              frameOffsets[row * CHARACTER_FRAME_COUNT + column] ?? {
                x: 0,
                y: 0,
              },
              column * CHARACTER_FRAME_SIZE,
              row * CHARACTER_FRAME_SIZE,
            );
          }
        }
      } else {
        context.drawImage(bitmap, 0, 0);
      }
    };

    const updateMotion = () => {
      window.clearTimeout(timer);
      activeFrame = frame ?? 0;
      if (!bitmap) return;
      draw();
      if (state && frame == null && !motion.matches) {
        const delays = characterFrameDelays(state, frameDurationMs);
        const advance = () => {
          activeFrame = (activeFrame + 1) % CHARACTER_FRAME_COUNT;
          draw();
          timer = window.setTimeout(advance, delays[activeFrame]);
        };
        timer = window.setTimeout(advance, delays[activeFrame]);
      }
    };

    motion.addEventListener("change", updateMotion);
    const decode = async () => {
      let blob: Blob;
      if (pngUrl) {
        const parsed = new URL(pngUrl, window.location.href);
        if (
          parsed.origin !== window.location.origin ||
          !parsed.pathname.startsWith("/api/admin/assets/previews/")
        )
          throw new Error("Unexpected preview URL");
        const response = await fetch(parsed.href, {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Preview asset is unavailable");
        blob = await response.blob();
      } else {
        const bytes = Uint8Array.from(window.atob(pngBase64), (character) =>
          character.charCodeAt(0),
        );
        blob = new Blob([bytes], { type: "image/png" });
      }
      const decoded = await createImageBitmap(blob);
      if (cancelled) {
        decoded.close();
        return;
      }
      if (
        decoded.width !== (state ? CHARACTER_SHEET_WIDTH : width) ||
        decoded.height !== (state ? CHARACTER_SHEET_HEIGHT : height)
      ) {
        decoded.close();
        throw new Error("Unexpected PNG dimensions");
      }
      bitmap = decoded;
      updateMotion();
    };
    void decode().catch(() => {
      if (!cancelled) setFailedSource(sourceKey);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      motion.removeEventListener("change", updateMotion);
      bitmap?.close();
    };
  }, [
    pngBase64,
    pngUrl,
    sourceKey,
    width,
    height,
    state,
    frameDurationMs,
    frame,
    frameOffsets,
    attempt,
  ]);

  return (
    <>
      <canvas
        aria-label={label}
        className={className}
        data-character-state={state}
        height={height}
        hidden={failed}
        ref={canvasRef}
        role="img"
        width={width}
      />
      {failed && (
        <PngFailure
          retryLabel={retryLabel}
          text={failureText}
          onRetry={() => {
            setFailedSource(null);
            setAttempt((value) => value + 1);
          }}
        />
      )}
    </>
  );
}

export function PngFailure({
  text,
  retryLabel,
  onRetry,
}: {
  text: string;
  retryLabel?: string;
  onRetry: () => void;
}) {
  return (
    <>
      <p role="alert">{text}</p>
      {retryLabel && (
        <button
          className="px-button px-button--secondary"
          onClick={onRetry}
          type="button"
        >
          {retryLabel}
        </button>
      )}
    </>
  );
}
