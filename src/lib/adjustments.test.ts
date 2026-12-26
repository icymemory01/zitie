import { describe, expect, it } from 'vitest';
import {
  normalizeBrushThickness,
  normalizeGuideSize,
  resolveBrushCssWidth,
  resolveBrushWidth,
} from './adjustments';

describe('writing adjustment preferences', () => {
  it('normalizes the reference-character size to the centimeter range', () => {
    expect(normalizeGuideSize(undefined)).toBe(6);
    expect(normalizeGuideSize(1)).toBe(2);
    expect(normalizeGuideSize(15)).toBe(12);
    expect(normalizeGuideSize(4.26)).toBe(4.3);
    // Legacy percentage preferences are migrated to an equivalent cm size.
    expect(normalizeGuideSize(100)).toBe(6);
    expect(normalizeGuideSize(70)).toBe(4.2);
    expect(normalizeGuideSize(120)).toBe(7.2);
  });

  it('normalizes pen thickness to the allowed step range', () => {
    expect(normalizeBrushThickness(undefined)).toBe(100);
    expect(normalizeBrushThickness(30)).toBe(60);
    expect(normalizeBrushThickness(185)).toBe(180);
    expect(normalizeBrushThickness(157)).toBe(160);
  });

  it('resolves a board width from the brush base and thickness percentage', () => {
    expect(resolveBrushWidth(4, 150)).toBeCloseTo(6);
    expect(resolveBrushWidth(2.8, 60)).toBeCloseTo(1.68);
    expect(resolveBrushWidth(2.8, Number.NaN)).toBeCloseTo(2.8);
    expect(resolveBrushCssWidth(4, 150)).toBeCloseTo(6);
    expect(resolveBrushCssWidth(2.8, 60)).toBeCloseTo(3);
    expect(resolveBrushCssWidth(8, 180)).toBeCloseTo(14.4);
  });
});
