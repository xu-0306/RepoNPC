import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

import { characterFrameDelays } from "./characterTiming";

const css = readFileSync(
  new URL("CharacterRenderer.css", import.meta.url),
  "utf8",
);

it("turns the standing cell at the same moments as the upload canvas", () => {
  const frames = css.match(
    /@keyframes character-renderer-idle-frames \{(.*?)\n\}/s,
  )[1];
  const stops = [...frames.matchAll(/^ {2}([\d.]+)%/gm)].map((m) => +m[1]);
  const delays = characterFrameDelays("idle");
  const cycle = delays.reduce((sum, ms) => sum + ms, 0);
  let elapsed = 0;
  const starts = delays.map((ms) => {
    const start = (elapsed * 100) / cycle;
    elapsed += ms;
    return start;
  });
  expect(stops).toEqual([...starts, 100]);
  expect(frames.match(/--character-crop-(?:start|\d)/g)).toEqual([
    "--character-crop-start",
    "--character-crop-2",
    "--character-crop-3",
    "--character-crop-4",
  ]);
  expect(css).toMatch(
    /\[data-character-timing="uneven"\]\s*\.character-renderer__sheet \{\s*animation-name: character-renderer-idle-frames;\s*animation-timing-function: step-end;/s,
  );
  expect(css).not.toMatch(/timing-function: linear\(/);
});
