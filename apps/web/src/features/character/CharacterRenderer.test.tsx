import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  CHARACTER_STATES,
  CharacterRenderer,
  getCharacterStateRow,
  normalizeCharacterFrame,
  normalizeCharacterMovement,
} from "./CharacterRenderer";
import {
  characterFrameDelays,
  normalizeFrameDurationMs,
} from "./characterTiming";
import { analyzeStageSprite } from "./stageSprite";

describe("character timing across the visitor stage and upload preview", () => {
  it.each(CHARACTER_STATES)("paces the default %s row", (state) => {
    const expected =
      state === "idle"
        ? [2840, 120, 120, 120]
        : state === "offline"
          ? [800, 800, 800, 800]
          : [160, 160, 160, 160];
    expect(characterFrameDelays(state)).toEqual(expected);
    expect(characterFrameDelays(state, 160)).toEqual(expected);
    const markup = renderToStaticMarkup(
      <CharacterRenderer
        assetUrl="/cat.png"
        state={state}
        stateLabel={state}
        reducedMotion={false}
        frameDurationMs={160}
      />,
    );
    const duration = expected.reduce((sum, ms) => sum + ms, 0);
    expect(markup).toContain(`--character-animation-duration:${duration}ms`);
    if (state === "idle") {
      expect(markup).toContain(
        "animation-timing-function:linear(0 0% 88.75%, 0.25 88.75% 92.5%, 0.5 92.5% 96.25%, 0.75 96.25% 100%)",
      );
    } else {
      expect(markup).not.toContain("animation-timing-function:");
    }
  });

  it.each([80, 159, 161, 240, 1000])(
    "keeps custom %i ms delays uniform",
    (ms) => {
      for (const state of CHARACTER_STATES) {
        expect(characterFrameDelays(state, ms)).toEqual([ms, ms, ms, ms]);
      }
    },
  );
});

describe("stage sprite geometry", () => {
  it.each([
    [63, [63, 63, 63, 63], 0],
    [59, [46, 48, 47, 46], 11],
    [52, [56, 56, 56, 56], 0],
  ] as const)(
    "aligns a whole resting row to idle y=%i",
    (idle, rest, offset) => {
      const pixels = new Uint8ClampedArray(256 * 448 * 4);
      rest.forEach((bottom, frame) => {
        const x = frame * 64 + 32;
        pixels[4 * (idle * 256 + x) + 3] = 255;
        pixels[4 * ((384 + bottom) * 256 + x) + 3] = 255;
      });
      expect(analyzeStageSprite(pixels).offset).toBe(offset);
    },
  );

  it("detects repeated poses but keeps even a one-pixel change in the last frame", () => {
    const pixels = new Uint8ClampedArray(256 * 448 * 4);
    for (let row = 0; row < 7; row++) {
      for (let frame = 0; frame < 4; frame++) {
        pixels[(row * 64 * 256 + frame * 64) * 4 + 3] = 255;
      }
    }
    pixels[4] = 1; // hidden RGB in a fully transparent pixel
    pixels[(4 * 64 * 256 + 3 * 64) * 4] = 1;
    expect(analyzeStageSprite(pixels).still).toEqual(
      CHARACTER_STATES.filter((s) => s !== "talk"),
    );
  });
});

describe("CharacterRenderer", () => {
  it("keeps the canonical seven state rows in sheet order", () => {
    expect(CHARACTER_STATES).toEqual([
      "idle",
      "walk",
      "listen",
      "think",
      "talk",
      "success",
      "offline",
    ]);
    expect(getCharacterStateRow("idle")).toBe(0);
    expect(getCharacterStateRow("talk")).toBe(4);
    expect(getCharacterStateRow("offline")).toBe(6);
  });

  it.each(CHARACTER_STATES)(
    "starts %s at the correct first frame for either asset",
    (state) => {
      for (const assetUrl of ["/custom.png", "/builtin.png"]) {
        const props = {
          assetUrl,
          state,
          stateLabel: state,
          reducedMotion: false,
          frameDurationMs: 240,
        };
        const markup = renderToStaticMarkup(<CharacterRenderer {...props} />);
        expect(markup).toContain(`data-character-state="${state}"`);
        expect(markup).toContain(`src="${assetUrl}"`);
        expect(markup).toContain("--character-frame-start-x:0px");
        expect(markup).toContain(
          `--character-row-offset-y:${-64 * CHARACTER_STATES.indexOf(state)}px`,
        );
        expect(markup).toContain("--character-animation-duration:960ms");
        expect(markup).not.toContain("animation-timing-function:");
        const still = renderToStaticMarkup(
          <CharacterRenderer {...props} reducedMotion frame={3} />,
        );
        expect(still).toContain("--character-frame-start-x:0px");
        expect(still).toContain('data-reduced-motion="true"');
      }
    },
  );

  it("normalizes runtime frame and duration inputs deterministically", () => {
    expect(normalizeCharacterFrame()).toBe(0);
    expect(normalizeCharacterFrame(-4)).toBe(0);
    expect(normalizeCharacterFrame(1.9)).toBe(1);
    expect(normalizeCharacterFrame(99)).toBe(3);
    expect(normalizeCharacterFrame(Number.NaN)).toBe(0);

    expect(normalizeFrameDurationMs()).toBe(160);
    expect(normalizeFrameDurationMs(79)).toBe(80);
    expect(normalizeFrameDurationMs(160.4)).toBe(160);
    expect(normalizeFrameDurationMs(1001)).toBe(1000);
    expect(normalizeFrameDurationMs(Number.POSITIVE_INFINITY)).toBe(160);
    expect(normalizeCharacterMovement()).toBe("subtle");
    expect(normalizeCharacterMovement("none")).toBe("none");
    expect(normalizeCharacterMovement("unexpected")).toBe("subtle");
  });

  it("renders an accessible label and hides the decorative sheet crop", () => {
    const markup = renderToStaticMarkup(
      <CharacterRenderer
        assetUrl="/assets/character.png"
        className="character-renderer--visitor"
        frame={2}
        frameDurationMs={120}
        reducedMotion={false}
        state="think"
        stateLabel="Thinking"
      />,
    );

    expect(markup).toContain('aria-label="Thinking"');
    expect(markup).toContain('role="img"');
    expect(markup).toContain('data-character-state="think"');
    expect(markup).toContain('data-character-movement="none"');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain(
      'class="character-renderer character-renderer--visitor"',
    );
    expect(markup).toMatch(/--character-frame-start-x:-128px/);
    expect(markup).toMatch(/--character-frame-end-x:-384px/);
    expect(markup).toMatch(/--character-row-offset-y:-192px/);
    expect(markup).toContain(
      "--character-crop-start:inset(192px 320px 192px 128px)",
    );
    expect(markup).toContain(
      "--character-crop-end:inset(192px 64px 192px 384px)",
    );
    expect(markup).toMatch(/--character-animation-duration:480ms/);
    expect(markup.match(/<img/g)).toHaveLength(2);
  });

  it("pins reduced motion to the stable first frame", () => {
    const markup = renderToStaticMarkup(
      <CharacterRenderer
        assetUrl="/assets/character.png"
        frame={3}
        frameDurationMs={20}
        reducedMotion
        state="offline"
        stateLabel="Offline"
      />,
    );

    expect(markup).toContain('data-reduced-motion="true"');
    expect(markup).toMatch(/--character-frame-start-x:0px/);
    expect(markup).toMatch(/--character-frame-end-x:-256px/);
    expect(markup).toMatch(/--character-row-offset-y:-384px/);
    expect(markup).toMatch(/--character-animation-duration:320ms/);
  });

  it("marks the walk state for bounded decorative movement", () => {
    const markup = renderToStaticMarkup(
      <CharacterRenderer
        assetUrl="/assets/character.png"
        reducedMotion={false}
        state="walk"
        stateLabel="Walking"
      />,
    );
    expect(markup).toContain('data-character-movement="subtle"');
  });

  it("honors a configured movement mode for walk", () => {
    const markup = renderToStaticMarkup(
      <CharacterRenderer
        assetUrl="/assets/character.png"
        movement="none"
        reducedMotion={false}
        state="walk"
        stateLabel="Walking"
      />,
    );
    expect(markup).toContain('data-character-movement="none"');
  });
});
