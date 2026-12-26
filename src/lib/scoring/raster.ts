import { boardToUnit, BOARD_SIZE, normalizeStrokes, unitToBoard, type UnitPoint } from '../board';
import { paintStroke } from '../ink';
import type { Stroke } from '../types';

export const MASK_SIZE = 200;
export const MASK_INNER = 180;
export const MASK_PADDING = (MASK_SIZE - MASK_INNER) / 2;

export interface InkMask {
  size: number;
  pixels: Uint8Array;
  count: number;
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function get2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas is not available in this browser');
  return ctx;
}

/**
 * Draw a glyph so that its *ink* bounding box is centred on the given point,
 * rather than trusting a font's often asymmetric em-box metrics.
 */
export function drawGlyphCentered(
  ctx: CanvasRenderingContext2D,
  char: string,
  family: string,
  fontSize: number,
  centerX: number,
  centerY: number,
  weight = 400,
): void {
  ctx.save();
  ctx.font = `${weight} ${fontSize}px "${family}"`;
  const metrics = ctx.measureText(char);
  const left = metrics.actualBoundingBoxLeft ?? 0;
  const right = metrics.actualBoundingBoxRight ?? 0;
  const ascent = metrics.actualBoundingBoxAscent ?? 0;
  const descent = metrics.actualBoundingBoxDescent ?? 0;
  if (left === 0 && right === 0 && ascent === 0 && descent === 0) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, centerX, centerY);
  } else {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const drawX = centerX - (right - left) / 2;
    const drawY = centerY + (ascent - descent) / 2;
    ctx.fillText(char, drawX, drawY);
  }
  ctx.restore();
}

export function maskFromAlpha(canvas: HTMLCanvasElement, threshold = 42): InkMask {
  const { width, height } = canvas;
  const ctx = get2d(canvas);
  const image = ctx.getImageData(0, 0, width, height).data;
  const pixels = new Uint8Array(width * height);
  let count = 0;
  for (let i = 0; i < pixels.length; i += 1) {
    if (image[i * 4 + 3] > threshold) {
      pixels[i] = 1;
      count += 1;
    }
  }
  return { size: width, pixels, count };
}

function alphaBounds(
  alpha: Uint8ClampedArray,
  size: number,
  threshold = 32,
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = size;
  let minY = size;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (alpha[(y * size + x) * 4 + 3] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0 || maxY < 0) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Crop the ink bounding box and centre it in a 200×200 mask. The longer
 * side of the source is scaled to 180 px, leaving a 10 px quiet margin.
 */
export function cropAndNormalize(source: HTMLCanvasElement, threshold = 36): InkMask {
  const ctx = get2d(source);
  const { width, height } = source;
  const image = ctx.getImageData(0, 0, width, height).data;
  const box = alphaBounds(image, width, threshold);
  const target = createCanvas(MASK_SIZE, MASK_SIZE);
  const targetCtx = get2d(target);
  if (!box) return maskFromAlpha(target);
  const boxWidth = box.maxX - box.minX + 1;
  const boxHeight = box.maxY - box.minY + 1;
  const scale = Math.min(MASK_INNER / boxWidth, MASK_INNER / boxHeight);
  const drawWidth = boxWidth * scale;
  const drawHeight = boxHeight * scale;
  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  targetCtx.drawImage(
    source,
    box.minX,
    box.minY,
    boxWidth,
    boxHeight,
    (MASK_SIZE - drawWidth) / 2,
    (MASK_SIZE - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
  return maskFromAlpha(target, 32);
}

/** Rasterise a display font's glyph at a large size, then normalise it. */
export function rasterizeReferenceGlyph(char: string, family: string): InkMask {
  const source = createCanvas(512, 512);
  const ctx = get2d(source);
  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = '#000';
  drawGlyphCentered(ctx, char, family, 442, 256, 256);
  return cropAndNormalize(source);
}

const referenceMaskCache = new Map<string, InkMask>();

/** Reference masks are deterministic for a loaded font; cache the hot path. */
export function referenceMask(char: string, family: string): InkMask {
  const key = `${char}|${family}`;
  const existing = referenceMaskCache.get(key);
  if (existing) return existing;
  const mask = rasterizeReferenceGlyph(char, family);
  referenceMaskCache.set(key, mask);
  return mask;
}

/** Rasterise already-normalised strokes into a 200 × 200 mask. */
export function rasterizeNormalizedStrokes(normalized: UnitPoint[][], width = 5.2): InkMask {
  const canvas = createCanvas(MASK_SIZE, MASK_SIZE);
  const ctx = get2d(canvas);
  for (const stroke of normalized) {
    const mapped = stroke.map((point) => ({
      x: MASK_PADDING + point.x * MASK_INNER,
      y: MASK_PADDING + point.y * MASK_INNER,
      t: 0,
    }));
    paintStroke(ctx, mapped, '#000', width, 1);
  }
  return maskFromAlpha(canvas);
}

/** User ink, cropped to its own bounding box and normalised for shape. */
export function rasterizeUserStrokes(strokes: Stroke[], width = 5.2): InkMask {
  const unitStrokes = strokes.map((stroke) => stroke.points.map((point) => boardToUnit(point)));
  const normalised = normalizeStrokes(unitStrokes);
  return rasterizeNormalizedStrokes(normalised, width);
}

/** User ink in the original grid position, used for centring and size. */
export function rasterizeRawStrokes(strokes: Stroke[], width = 4): InkMask {
  const canvas = createCanvas(MASK_SIZE, MASK_SIZE);
  const ctx = get2d(canvas);
  const scale = MASK_SIZE / BOARD_SIZE;
  for (const stroke of strokes) {
    const mapped = stroke.points.map((point) => ({
      x: point.x * scale,
      y: point.y * scale,
      t: point.t,
    }));
    paintStroke(ctx, mapped, '#000', width, 1);
  }
  return maskFromAlpha(canvas);
}

export function rawCentroid(mask: InkMask): { x: number; y: number } | null {
  if (mask.count === 0) return null;
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let y = 0; y < mask.size; y += 1) {
    for (let x = 0; x < mask.size; x += 1) {
      if (mask.pixels[y * mask.size + x]) {
        sumX += x + 0.5;
        sumY += y + 0.5;
        count += 1;
      }
    }
  }
  return { x: sumX / count, y: sumY / count };
}

/** Paint a standard stroke median for the stroke-order demonstration. */
export function paintMedian(
  ctx: CanvasRenderingContext2D,
  median: UnitPoint[],
  color: string,
  width: number,
  alpha = 1,
): void {
  const points = median.map((point, index) => {
    const board = unitToBoard(point);
    return { x: board.x, y: board.y, t: index };
  });
  paintStroke(ctx, points, color, width, alpha);
}
