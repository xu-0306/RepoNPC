import {
  CHARACTER_FRAME_SIZE,
  CHARACTER_SHEET_HEIGHT,
  CHARACTER_SHEET_WIDTH,
  CHARACTER_STATES,
  getCharacterStateRow,
  type CharacterState,
} from "./CharacterRenderer";

export function analyzeStageSprite(pixels: Uint8ClampedArray) {
  const stride = CHARACTER_SHEET_WIDTH * 4;
  const rowBytes = stride * CHARACTER_FRAME_SIZE;
  function ground(state: CharacterState) {
    const start = getCharacterStateRow(state) * rowBytes;
    for (let i = rowBytes - 1; i >= 0; i -= 4) {
      if (pixels[start + i]) return Math.floor(i / stride) + 1;
    }
    return 0;
  }

  // Compare adjacent cells within each scanline. Ignore RGB under fully transparent pixels.
  const still = CHARACTER_STATES.filter((_, row) => {
    const cell = CHARACTER_FRAME_SIZE * 4;
    const end = (row + 1) * rowBytes;
    for (let line = row * rowBytes; line < end; line += stride) {
      for (let i = line + cell; i < line + stride; i += 4) {
        if (pixels[i + 3] !== pixels[i - cell + 3]) return false;
        if (
          pixels[i + 3] &&
          (pixels[i] !== pixels[i - cell] ||
            pixels[i + 1] !== pixels[i - cell + 1] ||
            pixels[i + 2] !== pixels[i - cell + 2])
        )
          return false;
      }
    }
    return true;
  });
  // Shift the whole resting row together so authored movement stays intact.
  const rest = ground("offline");
  return { offset: rest ? Math.max(0, ground("idle") - rest) : 0, still };
}

export function inspectStageSprite(image: HTMLImageElement) {
  if (
    image.naturalWidth !== CHARACTER_SHEET_WIDTH ||
    image.naturalHeight !== CHARACTER_SHEET_HEIGHT
  )
    return;
  const canvas = document.createElement("canvas");
  canvas.width = CHARACTER_SHEET_WIDTH;
  canvas.height = CHARACTER_SHEET_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return;
  try {
    context.drawImage(image, 0, 0);
    return analyzeStageSprite(
      context.getImageData(0, 0, canvas.width, canvas.height).data,
    );
  } catch {
    // Pixel reads can be unavailable. Keep showing the unmodified sheet.
    return;
  }
}
