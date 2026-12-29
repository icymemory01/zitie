import {
  BOARD_SIZE,
  GRID_RECT,
  boardToUnit,
  boundsOfPoints,
  clampBoardPoint,
  normalizeStrokes,
  type UnitPoint,
} from '../board';
import { ensureFontLoaded } from '../fontLoader';
import { getFont } from '../fonts';
import { getNormalizedMedians } from '../hanzi';
import type { ScoreResult, ScoreTip, ScoreWeights, Stroke } from '../types';
import {
  computeStability,
  matchStandardStrokes,
  pathLength,
  type StabilityMetrics,
  type StrokeMatchResult,
} from './geometry';
import { tolerantCoverage, tolerantIoU } from './mask';
import { SHAPE_COMPLETE_THRESHOLD } from '../assessment';
import { assessCharacterShape } from './plausibility';
import {
  rasterizeNormalizedStrokes,
  rasterizeRawStrokes,
  rasterizeUserStrokes,
  rawCentroid,
  referenceMask,
} from './raster';

/**
 * Rubric from the design brief. Weights always sum to 1 and are exported so
 * the interface can display the same weighting it actually uses.
 */
export const SCORE_WEIGHTS: ScoreWeights = {
  structure: 0.35,
  completeness: 0.25,
  order: 0.15,
  centering: 0.1,
  size: 0.1,
  stability: 0.05,
};

export const SCORE_META: {
  key: keyof ScoreWeights;
  label: string;
  short: string;
  note: string;
}[] = [
  { key: 'structure', label: '结构', short: '结构', note: '轮廓与范字的重合' },
  { key: 'completeness', label: '笔画', short: '笔画', note: '标准笔画的对应与位置' },
  { key: 'order', label: '笔顺', short: '笔顺', note: '先后顺序的吻合度' },
  { key: 'centering', label: '居中', short: '居中', note: '重心是否落在格子中央' },
  { key: 'size', label: '大小', short: '大小', note: '占格是否恰到好处' },
  { key: 'stability', label: '平稳', short: '平稳', note: '横平竖直、不抖不回描' },
];

export const EMPTY_SCORE: ScoreResult = {
  total: 0,
  structure: 0,
  completeness: 0,
  order: 0,
  centering: 0,
  size: 0,
  stability: 0,
  shapeCompleteness: 0,
  tips: [],
  level: '等你落笔',
  verdict: '在格子里写下第一笔，评语会随每一笔更新。',
};

interface ScoreMetrics {
  structure: number;
  completeness: number;
  order: number;
  centering: number;
  size: number;
  stability: number;
  centerOffset: { x: number; y: number; distance: number };
  sizeRatio: number;
  stabilityMetrics: StabilityMetrics;
  match: StrokeMatchResult;
}

function levelFor(total: number): { level: string; verdict: string } {
  if (total >= 90) {
    return { level: '风骨初成', verdict: '这一字从容有度，结构与笔画都稳稳落在格子里。' };
  }
  if (total >= 80) {
    return { level: '落笔有度', verdict: '整体已经很稳，再把长短和留白收一收就更好。' };
  }
  if (total >= 70) {
    return { level: '渐入佳境', verdict: '骨架已经立住，接下来留意每一笔的距离。' };
  }
  if (total >= 60) {
    return { level: '稳中求进', verdict: '先把重心放稳，再慢慢把每一笔写准。' };
  }
  return { level: '慢慢来', verdict: '别急，先看清范字各部分的位置，一笔一笔写。' };
}

function directionWord(dx: number, dy: number): string {
  const vertical = dy < -0.022 ? '上' : dy > 0.022 ? '下' : '';
  const horizontal = dx < -0.022 ? '左' : dx > 0.022 ? '右' : '';
  return `${vertical}${horizontal}`;
}

function directionAdvice(dx: number, dy: number): string {
  const current = directionWord(dx, dy);
  const oppositeVertical = dy < -0.022 ? '下' : dy > 0.022 ? '上' : '';
  const oppositeHorizontal = dx < -0.022 ? '右' : dx > 0.022 ? '左' : '';
  const opposite = `${oppositeVertical}${oppositeHorizontal}`;
  if (current && opposite) return `重心偏${current}，向${opposite}挪一点。`;
  return '把重心再往格子中央靠一点。';
}

function buildTips(metrics: ScoreMetrics, shapeCompleteness: number): ScoreTip[] {
  const tips: ScoreTip[] = [];
  const {
    structure,
    completeness,
    order,
    centering,
    size,
    stability,
    centerOffset,
    sizeRatio,
    stabilityMetrics,
    match,
  } = metrics;

  if (structure < 70) {
    tips.push({
      dimension: 'structure',
      text: '整体轮廓还可以再像一点：先看范字各部分的高低、宽窄，再落笔。',
    });
  } else if (structure < 83) {
    tips.push({
      dimension: 'structure',
      text: '骨架已经有了，留意笔画之间的距离与长短，让留白更均匀。',
    });
  }

  if (completeness < 85) {
    const shapeComplete = shapeCompleteness >= SHAPE_COMPLETE_THRESHOLD;
    if (match.userCount < match.referenceCount) {
      tips.push({
        dimension: 'completeness',
        text: shapeComplete
          ? `字形已经完整；范字共 ${match.referenceCount} 笔，你连写成 ${match.userCount} 笔。按标准笔顺把笔画分开写，起收会更清楚。`
          : `范字共 ${match.referenceCount} 笔，你写了 ${match.userCount} 笔，似乎少了 ${
              match.referenceCount - match.userCount
            } 笔，先把笔画补齐。`,
      });
    } else if (match.userCount > match.referenceCount) {
      tips.push({
        dimension: 'completeness',
        text: shapeComplete
          ? `字形已经完整；范字共 ${match.referenceCount} 笔，你写了 ${match.userCount} 笔。可以把多余的断笔并回去，让行笔更干净。`
          : `范字共 ${match.referenceCount} 笔，你写了 ${match.userCount} 笔，似乎多了 ${
              match.userCount - match.referenceCount
            } 笔，试着按标准笔画一笔写成。`,
      });
    } else {
      tips.push({
        dimension: 'completeness',
        text: shapeComplete
          ? '字形已经完整；标准笔画与你的笔画位置仍有偏差，留意每一笔的起收。'
          : '有几笔的位置还没有对上范字，看看每一笔分别落在哪一块。',
      });
    }
  }

  if (
    order < 85 &&
    match.referenceCount > 1 &&
    match.matchedCount >= 2 &&
    match.firstOrderMismatch !== null
  ) {
    tips.push({
      dimension: 'order',
      text: `第 ${match.firstOrderMismatch + 1} 笔的先后顺序不对，先看一遍笔顺演示。`,
    });
  }

  if (centering < 82) {
    tips.push({ dimension: 'centering', text: directionAdvice(centerOffset.x, centerOffset.y) });
  }

  if (size < 85) {
    tips.push({
      dimension: 'size',
      text:
        sizeRatio < 0.72
          ? '字偏小了一点，可以撑到格子的八成左右，四周留住呼吸。'
          : '字偏大了一点，收一收，让笔画和格子边留出一点距离。',
    });
  }

  if (stability < 78) {
    if (stabilityMetrics.retracePairs > 0) {
      tips.push({ dimension: 'stability', text: '有反复描改的地方，尽量一笔写成，字会更干净。' });
    } else if (stabilityMetrics.jitterRatio > 0.11) {
      tips.push({ dimension: 'stability', text: '线条有些抖，手腕放松一点，速度均匀地写过去。' });
    } else {
      tips.push({ dimension: 'stability', text: '整体有些斜，横画端平、竖画立直，字就稳了。' });
    }
  }

  if (tips.length === 0) {
    tips.push({
      dimension: 'structure',
      text: '结构、笔画与笔顺都很稳，可以试着把每一笔写得更从容。',
    });
  }
  return tips.slice(0, 3);
}

function weightedTotal(metrics: ScoreMetrics): number {
  return (
    metrics.structure * SCORE_WEIGHTS.structure +
    metrics.completeness * SCORE_WEIGHTS.completeness +
    metrics.order * SCORE_WEIGHTS.order +
    metrics.centering * SCORE_WEIGHTS.centering +
    metrics.size * SCORE_WEIGHTS.size +
    metrics.stability * SCORE_WEIGHTS.stability
  );
}

/** User strokes in grid-relative units, clamped to the writing field. */
export function strokesInUnit(strokes: Stroke[]): UnitPoint[][] {
  return strokes.map((stroke) =>
    stroke.points.map((point) => {
      const clamped = clampBoardPoint(point);
      return boardToUnit(clamped);
    }),
  );
}

export interface ComputeScoreOptions {
  /** Skip waiting for fonts in tests or when already loaded. */
  skipFontWait?: boolean;
}

export async function computeScore(
  char: string,
  fontId: string,
  strokes: Stroke[],
  options: ComputeScoreOptions = {},
): Promise<ScoreResult> {
  if (strokes.length === 0 || strokes.every((stroke) => stroke.points.length === 0)) {
    return EMPTY_SCORE;
  }
  const font = getFont(fontId);
  if (!options.skipFontWait) await ensureFontLoaded(font.family, char);

  const userMask = rasterizeUserStrokes(strokes);
  const reference = referenceMask(char, font.family);
  const structure = 100 * tolerantIoU(userMask, reference, 6);

  const rawUnitStrokes = strokesInUnit(strokes);
  const normalisedUser = normalizeStrokes(rawUnitStrokes);
  const normalisedReference = getNormalizedMedians(char);
  const match = matchStandardStrokes(normalisedReference, normalisedUser);
  const completeness = 100 * match.completeness;
  const order = 100 * match.order;
  const referenceStrokeMask = rasterizeNormalizedStrokes(normalisedReference);
  const referenceInkLength = normalisedReference.reduce(
    (sum, points) => sum + pathLength(points),
    0,
  );
  const userInkLength = normalisedUser.reduce((sum, points) => sum + pathLength(points), 0);
  const inkRatio =
    referenceInkLength > 0 && Number.isFinite(userInkLength)
      ? userInkLength / referenceInkLength
      : undefined;
  // Completion is shape-based, not stroke-count-based. The skeleton is given a
  // generous 18px tolerance so a learner's own proportions are accepted, then
  // multiplied by the ink-length ratio so a missing inner stroke cannot hide
  // behind the tolerance (e.g. 山 without its bottom stroke).
  const shapeCoverage = tolerantCoverage(referenceStrokeMask, userMask, 18);
  const shapeCompleteness = 100 * Math.min(1, shapeCoverage * (inkRatio ?? 1));

  const rawMask = rasterizeRawStrokes(strokes);
  const centroid = rawCentroid(rawMask);
  let centerOffset = { x: 0, y: 0, distance: 0 };
  if (centroid) {
    // rawCentroid uses a 200×200 map of the full 640 board. Convert back to
    // grid-relative fractions so 0.5 is the centre of the 田字格.
    const boardX = (centroid.x / rawMask.size) * BOARD_SIZE;
    const boardY = (centroid.y / rawMask.size) * BOARD_SIZE;
    const unitX = (boardX - GRID_RECT.x) / GRID_RECT.size;
    const unitY = (boardY - GRID_RECT.y) / GRID_RECT.size;
    const dx = unitX - 0.5;
    const dy = unitY - 0.5;
    centerOffset = { x: dx, y: dy, distance: Math.hypot(dx, dy) };
  }
  const centering = 100 * Math.exp(-Math.pow(centerOffset.distance / 0.27, 2));

  const bounds = boundsOfPoints(rawUnitStrokes.flat());
  const sizeRatio = Math.max(bounds.width, bounds.height);
  let size = 100;
  if (sizeRatio < 0.75) size = 100 - (0.75 - sizeRatio) * 320;
  else if (sizeRatio > 0.9) size = 100 - (sizeRatio - 0.9) * 320;
  size = Math.max(0, Math.min(100, size));

  const stabilityMetrics = computeStability(rawUnitStrokes);
  const tiltPenalty = Math.max(0, (stabilityMetrics.tiltDegrees - 10) * 3.5);
  const jitterPenalty = Math.max(0, (stabilityMetrics.jitterRatio - 0.06) * 250);
  const retracePenalty = stabilityMetrics.retracePairs > 0 ? Math.min(24, 14 + stabilityMetrics.retracePairs * 4) : 0;
  const stability = Math.max(
    20,
    Math.min(100, 100 - Math.min(42, tiltPenalty) - Math.min(24, jitterPenalty) - retracePenalty),
  );

  const metrics: ScoreMetrics = {
    structure: Math.max(0, Math.min(100, structure)),
    completeness: Math.max(0, Math.min(100, completeness)),
    order: Math.max(0, Math.min(100, order)),
    centering: Math.max(0, Math.min(100, centering)),
    size,
    stability,
    centerOffset,
    sizeRatio,
    stabilityMetrics,
    match,
  };

  // The whole-shape plausibility check is intentionally evaluated before the
  // weighted total. It never stops the score (the learner still sees it), it
  // only attaches a "建议重写" annotation when the ink is clearly not the target.
  const shapeCheck = assessCharacterShape({
    userCount: match.userCount,
    referenceCount: match.referenceCount,
    structure: metrics.structure,
    completeness: match.completeness,
    order: metrics.order,
    inkRatio,
  });
  const total = Math.round(weightedTotal(metrics));
  const { level, verdict } = levelFor(total);
  return {
    total,
    structure: Math.round(metrics.structure),
    completeness: Math.round(metrics.completeness),
    order: Math.round(metrics.order),
    centering: Math.round(metrics.centering),
    size: Math.round(metrics.size),
    stability: Math.round(metrics.stability),
    shapeCompleteness: Math.round(shapeCompleteness),
    tips: buildTips(metrics, shapeCompleteness),
    level,
    verdict,
    needsRewrite: shapeCheck.needsRewrite,
    rewriteReason: shapeCheck.reason,
  };
}
