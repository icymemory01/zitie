import { describe, expect, it } from 'vitest';
import type { UnitPoint } from '../board';
import { lcsLength } from '../ink';
import {
  computeStability,
  jitterRatio,
  matchStandardStrokes,
  strokeDistance,
} from './geometry';

function line(x1: number, y1: number, x2: number, y2: number, steps = 12): UnitPoint[] {
  const points: UnitPoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    points.push({ x: x1 + ((x2 - x1) * i) / steps, y: y1 + ((y2 - y1) * i) / steps });
  }
  return points;
}

describe('lcsLength', () => {
  it('keeps the longest common order rather than exact position', () => {
    expect(lcsLength([1, 2, 3], [1, 3, 2])).toBe(2);
    expect(lcsLength([2, 1], [1, 2])).toBe(1);
    expect(lcsLength([], [1, 2])).toBe(0);
  });
});

describe('stroke matching', () => {
  const horizontal = line(0.15, 0.3, 0.85, 0.3);
  const vertical = line(0.5, 0.1, 0.5, 0.9);

  it('gives full marks for the standard two strokes', () => {
    const match = matchStandardStrokes([horizontal, vertical], [horizontal, vertical]);
    expect(match.completeness).toBe(1);
    expect(match.order).toBe(1);
    expect(match.matchedCount).toBe(2);
    expect(match.firstOrderMismatch).toBeNull();
  });

  it('detects an order inversion while still matching both strokes', () => {
    const match = matchStandardStrokes([horizontal, vertical], [vertical, horizontal]);
    expect(match.completeness).toBe(1);
    expect(match.order).toBe(0.5);
    expect(match.firstOrderMismatch).toBe(0);
  });

  it('penalises a missing stroke without claiming a wrong order', () => {
    const match = matchStandardStrokes([horizontal, vertical], [horizontal]);
    expect(match.completeness).toBeCloseTo(2 / 3);
    expect(match.order).toBe(0.5);
    expect(match.firstOrderMismatch).toBeNull();
  });

  it('does not match two strokes that are far apart', () => {
    const far = line(0.75, 0.75, 0.95, 0.95);
    expect(strokeDistance(horizontal, far)).toBeGreaterThan(0.14);
    const match = matchStandardStrokes([horizontal, vertical], [horizontal, far]);
    expect(match.matchedCount).toBeLessThanOrEqual(1);
  });
});

describe('stability metrics', () => {
  it('flags a slanted horizontal as tilt', () => {
    const slanted = line(0.15, 0.2, 0.85, 0.49);
    const metrics = computeStability([slanted]);
    expect(metrics.tiltSource).toBe('horizontal');
    expect(metrics.tiltDegrees).toBeGreaterThan(18);
  });

  it('treats a clean horizontal as stable', () => {
    const metrics = computeStability([line(0.15, 0.5, 0.85, 0.5), line(0.5, 0.15, 0.5, 0.85)]);
    expect(metrics.tiltDegrees).toBeLessThan(1);
    expect(metrics.jitterRatio).toBeLessThan(0.01);
    expect(metrics.retracePairs).toBe(0);
  });

  it('reports jitter on a zig-zag path', () => {
    const zigzag: UnitPoint[] = Array.from({ length: 18 }, (_, index) => ({
      x: 0.1 + index * 0.04,
      y: 0.5 + (index % 2 === 0 ? 0.035 : -0.035),
    }));
    expect(jitterRatio(zigzag)).toBeGreaterThan(0.05);
  });
});
