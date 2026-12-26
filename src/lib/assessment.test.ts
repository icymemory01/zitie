import { describe, expect, it } from 'vitest';
import { assessUnit, summarizeAssessment } from './assessment';

describe('final handwriting assessment', () => {
  it('leaves unwritten units out instead of scoring them zero', () => {
    const unit = assessUnit({ baseScore: null, shapeCompleteness: 0, hasStrokes: false });
    expect(unit.started).toBe(false);
    expect(unit.complete).toBe(false);
    expect(unit.finalScore).toBeNull();
  });

  it('discounts an incomplete glyph by its shape coverage', () => {
    const unit = assessUnit({ baseScore: 80, shapeCompleteness: 50, hasStrokes: true });
    expect(unit.shapeCompleteness).toBe(50);
    expect(unit.factor).toBeCloseTo(0.85);
    expect(unit.finalScore).toBe(68);
    expect(unit.complete).toBe(false);
  });

  it('keeps a shape-complete character score unchanged regardless of stroke count', () => {
    const unit = assessUnit({ baseScore: 80, shapeCompleteness: 80, hasStrokes: true });
    expect(unit.complete).toBe(true);
    expect(unit.factor).toBe(1);
    expect(unit.finalScore).toBe(80);
    expect(assessUnit({ baseScore: 80, shapeCompleteness: 79, hasStrokes: true }).complete).toBe(false);
  });

  it('averages the started cells and reports completion counts', () => {
    const units = [
      assessUnit({ baseScore: 80, shapeCompleteness: 90, hasStrokes: true }),
      assessUnit({ baseScore: 80, shapeCompleteness: 50, hasStrokes: true }),
      assessUnit({ baseScore: null, shapeCompleteness: 0, hasStrokes: false }),
    ];
    expect(summarizeAssessment(units)).toEqual({
      total: 74,
      startedCount: 2,
      completeCount: 1,
      partialCount: 1,
      unwrittenCount: 1,
    });
  });
});
