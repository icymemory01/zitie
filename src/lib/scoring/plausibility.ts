import { boardToUnit, clampBoardPoint, normalizeStrokes, type UnitPoint } from '../board';
import { getNormalizedMedians, getStandardStrokeCount } from '../hanzi';
import type { Attempt, Stroke } from '../types';
import { pathLength } from './geometry';

export interface CharacterShapeCheckInput {
  /** Number of strokes the learner has drawn. */
  userCount: number;
  /** Standard stroke count of the target character. */
  referenceCount: number;
  /** Structure score, 0–100. */
  structure: number;
  /** Stroke completeness, 0–1 (the raw match fraction used by computeScore). */
  completeness: number;
  /** Standard stroke-order agreement, 0–100 (defaults to 100 for old callers). */
  order?: number;
  /**
   * Total normalised ink path length divided by the reference's total median
   * length. A dense scribble has far more ink than the character needs even if
   * its blurred mask happens to cover the reference area.
   */
  inkRatio?: number;
}

export interface CharacterShapeCheck {
  needsRewrite: boolean;
  reason?: string;
}

const referenceLengthCache = new Map<string, number>();

function referenceInkLength(char: string): number {
  const cached = referenceLengthCache.get(char);
  if (cached !== undefined) return cached;
  const reference = getNormalizedMedians(char);
  const length = reference.reduce((sum, points) => sum + pathLength(points), 0);
  referenceLengthCache.set(char, length);
  return length;
}

function userUnitStrokes(strokes: Stroke[]): UnitPoint[][] {
  return strokes.map((stroke) =>
    stroke.points.map((point) => boardToUnit(clampBoardPoint(point))),
  );
}

/** Compare the learner's normalised ink length with the reference ink length. */
export function measureInkRatio(char: string, strokes: Stroke[]): number | null {
  if (strokes.length === 0) return null;
  const referenceLength = referenceInkLength(char);
  if (!Number.isFinite(referenceLength) || referenceLength <= 0) return null;
  const userLength = normalizeStrokes(userUnitStrokes(strokes)).reduce(
    (sum, points) => sum + pathLength(points),
    0,
  );
  return Number.isFinite(userLength) ? userLength / referenceLength : null;
}

/**
 * Overall shape check carried out before the final score is weighted. It never
 * blocks scoring; it only attaches a "建议重写" hint. The thresholds are
 * deliberately aimed at obvious scribbles:
 * - clearly more strokes than the standard character;
 * - far more ink than a character needs (back-and-forth scribbling);
 * - enough strokes written, yet both contour overlap and stroke matching are
 *   very poor;
 * - a recognisable, nearly complete glyph whose strokes are clearly written in
 *   the wrong order.
 */
export function assessCharacterShape(input: CharacterShapeCheckInput): CharacterShapeCheck {
  const { userCount, referenceCount, structure, completeness, order = 100, inkRatio } = input;
  if (userCount <= 0 || referenceCount <= 0) return { needsRewrite: false };

  if (userCount > referenceCount + 2) {
    return {
      needsRewrite: true,
      reason: '笔画数明显多于范字，可能不是这个字，建议重写。',
    };
  }

  const enoughToJudge = Math.max(2, Math.ceil(referenceCount * 0.5));
  const lowShape =
    userCount >= enoughToJudge && structure < 35 && completeness < 0.35;
  const veryPoorMatch = userCount >= enoughToJudge && completeness < 0.2;
  const overInk =
    inkRatio !== undefined &&
    inkRatio > 2.2 &&
    (completeness < 0.55 || structure < 45);
  const denseShort = inkRatio !== undefined && userCount <= 2 && inkRatio > 2.8;
  const majorOrderInversion =
    userCount >= enoughToJudge && completeness >= 0.75 && order <= 50;

  if (overInk || denseShort) {
    return {
      needsRewrite: true,
      reason: '笔画反复涂画、墨迹明显多于范字，看起来不太像这个字，建议重写。',
    };
  }

  if (majorOrderInversion) {
    return {
      needsRewrite: true,
      reason: '字形基本写出来了，但前后笔顺与范字差异较大，建议按笔顺重写。',
    };
  }

  if (lowShape || veryPoorMatch) {
    return {
      needsRewrite: true,
      reason: '整体轮廓与范字差异很大，看起来不太像这个字，建议重写。',
    };
  }

  return { needsRewrite: false };
}

/**
 * Re-evaluate an already stored attempt so old records (whose saved score has
 * no `needsRewrite` field) are still analysed by the current, stronger rules.
 */
export function attemptNeedsRewrite(
  attempt: Pick<Attempt, 'char' | 'strokes' | 'score'>,
): boolean {
  if (!attempt.score) return false;
  const shapeCheck = assessCharacterShape({
    userCount: attempt.strokes.length,
    referenceCount: getStandardStrokeCount(attempt.char),
    structure: attempt.score.structure,
    completeness: attempt.score.completeness / 100,
    order: attempt.score.order,
    inkRatio: measureInkRatio(attempt.char, attempt.strokes) ?? undefined,
  });
  return shapeCheck.needsRewrite || Boolean(attempt.score.needsRewrite);
}
