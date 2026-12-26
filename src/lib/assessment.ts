export const SHAPE_COMPLETE_THRESHOLD = 85;

export interface UnitAssessmentInput {
  /** The live score for what has been written so far, or null if not scored. */
  baseScore: number | null;
  /** Shape-completion score: skeleton coverage × ink-length ratio, 0–100. */
  shapeCompleteness: number;
  /** Whether the learner has put at least one stroke in the cell. */
  hasStrokes: boolean;
}

export interface UnitAssessment {
  baseScore: number | null;
  finalScore: number | null;
  /** Shape-completion score: skeleton coverage × ink-length ratio, 0–100. */
  shapeCompleteness: number;
  started: boolean;
  complete: boolean;
  /** Completion credit applied to the live score in the final report. */
  factor: number;
}

export interface AssessmentSummary {
  total: number | null;
  startedCount: number;
  completeCount: number;
  partialCount: number;
  unwrittenCount: number;
}

function clampRatio(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Build the final-report view of one character. Completion is decided by the
 * shape-completion score (skeleton coverage × ink-length ratio), not by the
 * number of strokes. A finished character keeps its live score; an unfinished
 * one is discounted by `0.7 + 0.3 × shapeCompleteness`; an unwritten character
 * contributes nothing and is not treated as zero — it is simply not counted in
 * the page average.
 */
export function assessUnit(input: UnitAssessmentInput): UnitAssessment {
  const { baseScore, shapeCompleteness, hasStrokes } = input;
  const covered = Math.min(100, Math.max(0, shapeCompleteness));
  const started = hasStrokes;
  const complete = started && covered >= SHAPE_COMPLETE_THRESHOLD;
  const factor = complete ? 1 : started ? 0.7 + 0.3 * clampRatio(covered / 100) : 0;
  const finalScore =
    baseScore === null || !started ? null : Math.round(baseScore * factor);
  return {
    baseScore,
    finalScore,
    shapeCompleteness: covered,
    started,
    complete,
    factor,
  };
}

/** Average the started characters, leaving empty cells out of the total. */
export function summarizeAssessment(units: UnitAssessment[]): AssessmentSummary {
  const started = units.filter((unit) => unit.started);
  const scored = started.filter((unit) => unit.finalScore !== null);
  const total =
    scored.length === 0
      ? null
      : Math.round(scored.reduce((sum, unit) => sum + (unit.finalScore ?? 0), 0) / scored.length);
  return {
    total,
    startedCount: started.length,
    completeCount: units.filter((unit) => unit.complete).length,
    partialCount: started.filter((unit) => !unit.complete).length,
    unwrittenCount: units.filter((unit) => !unit.started).length,
  };
}

export function formatPercent(ratio: number): string {
  return `${Math.round(clampRatio(ratio) * 100 + Number.EPSILON)}%`;
}
