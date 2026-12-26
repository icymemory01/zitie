import type { UnitPoint } from '../board';
import { lcsLength } from '../ink';

export interface StrokeMatchResult {
  completeness: number;
  order: number;
  matchedCount: number;
  userCount: number;
  referenceCount: number;
  firstOrderMismatch: number | null;
  assigned: Map<number, number>;
}

export interface StabilityMetrics {
  tiltDegrees: number;
  tiltSource: 'horizontal' | 'vertical' | 'none';
  jitterRatio: number;
  retracePairs: number;
}

export function pathLength(points: UnitPoint[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return length;
}

function distanceToSegment(point: UnitPoint, a: UnitPoint, b: UnitPoint): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lengthSquared = abx * abx + aby * aby;
  if (lengthSquared <= 1e-12) return Math.hypot(point.x - a.x, point.y - a.y);
  const t = Math.max(
    0,
    Math.min(1, ((point.x - a.x) * abx + (point.y - a.y) * aby) / lengthSquared),
  );
  return Math.hypot(point.x - (a.x + abx * t), point.y - (a.y + aby * t));
}

export function distanceToPolyline(point: UnitPoint, polyline: UnitPoint[]): number {
  if (polyline.length === 0) return Infinity;
  if (polyline.length === 1) {
    return Math.hypot(point.x - polyline[0].x, point.y - polyline[0].y);
  }
  let best = Infinity;
  for (let i = 1; i < polyline.length; i += 1) {
    const distance = distanceToSegment(point, polyline[i - 1], polyline[i]);
    if (distance < best) best = distance;
  }
  return best;
}

/** Mean nearest-polyline distance from every point in `source` to `target`. */
export function directedDistance(source: UnitPoint[], target: UnitPoint[]): number {
  if (source.length === 0 || target.length === 0) return Infinity;
  let total = 0;
  for (const point of source) total += distanceToPolyline(point, target);
  return total / source.length;
}

/** Symmetric chamfer-like distance between two stroke centre lines. */
export function strokeDistance(a: UnitPoint[], b: UnitPoint[]): number {
  if (a.length === 0 || b.length === 0) return Infinity;
  return (directedDistance(a, b) + directedDistance(b, a)) / 2;
}

/**
 * Greedy one-to-one matching by geometric distance. The curated characters
 * have at most twelve strokes, so an optimal assignment is unnecessary;
 * sorting all candidate pairs still guarantees that no stroke is used twice.
 */
export function matchStandardStrokes(
  reference: UnitPoint[][],
  user: UnitPoint[][],
  threshold = 0.14,
): StrokeMatchResult {
  const pairs: { refIndex: number; userIndex: number; distance: number }[] = [];
  for (let r = 0; r < reference.length; r += 1) {
    for (let u = 0; u < user.length; u += 1) {
      const distance = strokeDistance(reference[r], user[u]);
      if (distance <= threshold) pairs.push({ refIndex: r, userIndex: u, distance });
    }
  }
  pairs.sort((a, b) => a.distance - b.distance);
  const assigned = new Map<number, number>();
  const usedRefs = new Set<number>();
  for (const pair of pairs) {
    if (assigned.has(pair.userIndex) || usedRefs.has(pair.refIndex)) continue;
    assigned.set(pair.userIndex, pair.refIndex);
    usedRefs.add(pair.refIndex);
  }

  const matched = assigned.size;
  const completeness =
    reference.length + user.length === 0
      ? 0
      : (2 * matched) / (reference.length + user.length);

  // Pairs are ordered by the learner's stroke sequence: [userIndex, refIndex].
  const orderedPairs = [...assigned.entries()].sort(([a], [b]) => a - b);
  const orderedMappedRefs = orderedPairs.map(([, refIndex]) => refIndex);
  const standardOrder = reference.map((_, index) => index);
  const order = reference.length === 0 ? 0 : lcsLength(orderedMappedRefs, standardOrder) / reference.length;

  // Only an actual inversion (writing a later standard stroke before an
  // earlier one) earns an "order" tip. Missing strokes already get their own,
  // more accurate completeness advice.
  let firstOrderMismatch: number | null = null;
  outer: for (let i = 0; i < orderedPairs.length; i += 1) {
    for (let j = i + 1; j < orderedPairs.length; j += 1) {
      if (orderedPairs[i][1] > orderedPairs[j][1]) {
        firstOrderMismatch = orderedPairs[i][0];
        break outer;
      }
    }
  }

  return {
    completeness,
    order,
    matchedCount: matched,
    userCount: user.length,
    referenceCount: reference.length,
    firstOrderMismatch,
    assigned,
  };
}

export function smoothPoints(points: UnitPoint[]): UnitPoint[] {
  if (points.length < 3) return points.slice();
  const result: UnitPoint[] = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    result.push({
      x: (points[i - 1].x + points[i].x + points[i + 1].x) / 3,
      y: (points[i - 1].y + points[i].y + points[i + 1].y) / 3,
    });
  }
  result.push(points[points.length - 1]);
  return result;
}

/** Ratio of raw path length to lightly smoothed path length. */
export function jitterRatio(points: UnitPoint[]): number {
  if (points.length < 4) return 0;
  const raw = pathLength(points);
  const smoothLength = pathLength(smoothPoints(points));
  if (smoothLength <= 1e-9) return 0;
  return Math.max(0, raw / smoothLength - 1);
}

function principalAxisDegrees(points: UnitPoint[]): number | null {
  if (points.length < 3) return null;
  let meanX = 0;
  let meanY = 0;
  for (const point of points) {
    meanX += point.x;
    meanY += point.y;
  }
  meanX /= points.length;
  meanY /= points.length;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const point of points) {
    const dx = point.x - meanX;
    const dy = point.y - meanY;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  if (xx + yy <= 1e-9) return null;
  // Angle of the major axis measured from the x-axis, in degrees.
  return (0.5 * Math.atan2(2 * xy, xx - yy) * 180) / Math.PI;
}

/**
 * Horizontal strokes reveal handwriting tilt directly. Characters without
 * usable horizontal segments fall back to the principal axis of the whole
 * ink cloud, but only when the character is clearly taller than wide.
 */
export function computeStability(strokes: UnitPoint[][]): StabilityMetrics {
  let weightedDeviation = 0;
  let horizontalLength = 0;
  const allPoints: UnitPoint[] = [];

  for (const stroke of strokes) {
    allPoints.push(...stroke);
    for (let i = 1; i < stroke.length; i += 1) {
      const a = stroke[i - 1];
      const b = stroke[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (length < 0.035) continue;
      if (Math.abs(dx) < 1.25 * Math.abs(dy)) continue;
      let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angle > 90) angle = 180 - angle;
      if (angle < -90) angle = -180 - angle;
      weightedDeviation += Math.abs(angle) * length;
      horizontalLength += length;
    }
  }

  let tiltDegrees = 0;
  let tiltSource: StabilityMetrics['tiltSource'] = 'none';
  if (horizontalLength >= 0.12) {
    tiltDegrees = weightedDeviation / horizontalLength;
    tiltSource = 'horizontal';
  } else {
    let height = 0;
    let width = 0;
    if (allPoints.length > 0) {
      const xs = allPoints.map((point) => point.x);
      const ys = allPoints.map((point) => point.y);
      height = Math.max(...ys) - Math.min(...ys);
      width = Math.max(...xs) - Math.min(...xs);
    }
    const axis = principalAxisDegrees(allPoints);
    if (axis !== null && height > width * 1.15) {
      tiltDegrees = Math.abs(90 - Math.abs(axis));
      tiltSource = 'vertical';
    }
  }

  let jitterTotal = 0;
  let jitterWeight = 0;
  for (const stroke of strokes) {
    const weight = Math.max(pathLength(stroke), 0.05);
    jitterTotal += jitterRatio(stroke) * weight;
    jitterWeight += weight;
  }
  const averageJitter = jitterWeight === 0 ? 0 : jitterTotal / jitterWeight;

  let retracePairs = 0;
  for (let i = 1; i < strokes.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      if (strokes[i].length < 2 || strokes[j].length < 2) continue;
      let overlapped = 0;
      for (const point of strokes[i]) {
        if (distanceToPolyline(point, strokes[j]) <= 0.022) overlapped += 1;
      }
      if (overlapped / strokes[i].length > 0.4) retracePairs += 1;
    }
  }

  return {
    tiltDegrees,
    tiltSource,
    jitterRatio: averageJitter,
    retracePairs,
  };
}
