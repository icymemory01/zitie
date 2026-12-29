import { describe, expect, it } from 'vitest';
import { assessCharacterShape } from './plausibility';

describe('overall character-shape check', () => {
  it('does not flag a character that is still being written', () => {
    expect(
      assessCharacterShape({
        userCount: 2,
        referenceCount: 8,
        structure: 0,
        completeness: 0,
      }).needsRewrite,
    ).toBe(false);
  });

  it('flags a sufficient but completely unrelated scribble', () => {
    expect(
      assessCharacterShape({
        userCount: 5,
        referenceCount: 8,
        structure: 3,
        completeness: 0.02,
      }),
    ).toEqual({
      needsRewrite: true,
      reason: '整体轮廓与范字差异很大，看起来不太像这个字，建议重写。',
    });

    const overInk = assessCharacterShape({
      userCount: 1,
      referenceCount: 4,
      structure: 80,
      completeness: 0.2,
      inkRatio: 3.1,
    });
    expect(overInk.needsRewrite).toBe(true);
    expect(overInk.reason).toContain('反复涂画');

    // A dense patch can cover much of the contour while matching almost no
    // standard strokes; the completeness rule must still catch it.
    expect(
      assessCharacterShape({
        userCount: 6,
        referenceCount: 9,
        structure: 80,
        completeness: 0.1,
      }).needsRewrite,
    ).toBe(true);
  });

  it('keeps an ordinary partial match unflagged', () => {
    expect(
      assessCharacterShape({
        userCount: 6,
        referenceCount: 8,
        structure: 42,
        completeness: 0.35,
        inkRatio: 1.4,
      }).needsRewrite,
    ).toBe(false);
  });

  it('flags clearly too many strokes', () => {
    expect(
      assessCharacterShape({
        userCount: 12,
        referenceCount: 8,
        structure: 90,
        completeness: 0.9,
      }).reason,
    ).toContain('笔画数明显多于范字');
  });

  it('flags a well-matched glyph written in a clearly reversed stroke order', () => {
    const reversed = assessCharacterShape({
      userCount: 4,
      referenceCount: 4,
      structure: 80,
      completeness: 0.95,
      order: 25,
      inkRatio: 1,
    });
    expect(reversed.needsRewrite).toBe(true);
    expect(reversed.reason).toContain('笔顺');

    expect(
      assessCharacterShape({
        userCount: 4,
        referenceCount: 4,
        structure: 80,
        completeness: 0.95,
        order: 100,
        inkRatio: 1,
      }).needsRewrite,
    ).toBe(false);
  });
});
