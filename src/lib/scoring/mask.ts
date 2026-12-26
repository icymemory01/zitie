import type { InkMask } from './raster';

const INF = 1e9;

/**
 * Two-pass chamfer distance transform (3–4 weights). The result is in
 * approximate pixels: each foreground pixel has distance 0, background
 * pixels know how far they are from the nearest ink.
 */
export function distanceField(mask: InkMask): Float32Array {
  const { size, pixels } = mask;
  const distances = new Float32Array(size * size);
  for (let i = 0; i < distances.length; i += 1) distances[i] = pixels[i] ? 0 : INF;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = y * size + x;
      let best = distances[index];
      if (x > 0) best = Math.min(best, distances[index - 1] + 3);
      if (y > 0) {
        best = Math.min(best, distances[index - size] + 3);
        if (x > 0) best = Math.min(best, distances[index - size - 1] + 4);
        if (x < size - 1) best = Math.min(best, distances[index - size + 1] + 4);
      }
      distances[index] = best;
    }
  }

  for (let y = size - 1; y >= 0; y -= 1) {
    for (let x = size - 1; x >= 0; x -= 1) {
      const index = y * size + x;
      let best = distances[index];
      if (x < size - 1) best = Math.min(best, distances[index + 1] + 3);
      if (y < size - 1) {
        best = Math.min(best, distances[index + size] + 3);
        if (x > 0) best = Math.min(best, distances[index + size - 1] + 4);
        if (x < size - 1) best = Math.min(best, distances[index + size + 1] + 4);
      }
      distances[index] = best;
    }
  }

  for (let i = 0; i < distances.length; i += 1) distances[i] /= 3;
  return distances;
}

/**
 * Intersection-over-union after both masks are expanded by `tolerance`
 * pixels. Expansion is realised through the distance fields, so no
 * morphology buffer is allocated and a little mouse/hand tremor is forgiven.
 */
export function tolerantIoU(a: InkMask, b: InkMask, tolerance = 6): number {
  if (a.count === 0 || b.count === 0) return 0;
  const da = distanceField(a);
  const db = distanceField(b);
  let intersection = 0;
  let union = 0;
  for (let i = 0; i < da.length; i += 1) {
    const inA = a.pixels[i] === 1 || da[i] <= tolerance;
    const inB = b.pixels[i] === 1 || db[i] <= tolerance;
    if (inA && inB) intersection += 1;
    if (inA || inB) union += 1;
  }
  return union === 0 ? 0 : intersection / union;
}

/**
 * Fraction of the reference glyph's ink covered by the learner's ink within
 * `tolerance` pixels. Unlike tolerant IoU, extra user ink is ignored: this
 * measures whether the target shape has been filled in, independent of how
 * many strokes the learner used to get there.
 */
export function tolerantCoverage(reference: InkMask, user: InkMask, tolerance = 6): number {
  if (reference.count === 0 || user.count === 0) return 0;
  const userDistance = distanceField(user);
  let covered = 0;
  for (let i = 0; i < reference.pixels.length; i += 1) {
    if (reference.pixels[i] === 1 && userDistance[i] <= tolerance) covered += 1;
  }
  return covered / reference.count;
}

/**
 * Tolerant precision/recall F1. Each stroke mask's ink only needs to fall
 * within `tolerance` pixels of the other mask's ink. Used for matching a
 * learner to typeface skeletons, where exact IoU would mostly measure line
 * weight rather than shape affinity.
 */
export function tolerantF1(a: InkMask, b: InkMask, tolerance = 10): number {
  if (a.count === 0 || b.count === 0) return 0;
  const da = distanceField(a);
  const db = distanceField(b);
  let aNearB = 0;
  let bNearA = 0;
  for (let i = 0; i < a.pixels.length; i += 1) {
    if (a.pixels[i] && db[i] <= tolerance) aNearB += 1;
    if (b.pixels[i] && da[i] <= tolerance) bNearA += 1;
  }
  const precision = aNearB / a.count;
  const recall = bNearA / b.count;
  return precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
}
