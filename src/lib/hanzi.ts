import rawHanzi from '../data/hanzi.json';
import { GRID_RECT, normalizeStrokes, type UnitPoint } from './board';
import type { HanziStrokeData } from './types';

const HANZI = rawHanzi as unknown as Record<string, HanziStrokeData>;

/** The Make Me a Hanzi data is drawn in a y-up 1024-unit em square. */
const HANZI_EM = 1024;
const HANZI_VERTICAL_CENTER = 450;
const HANZI_BOARD_RATIO = 0.8;

export function getHanziData(char: string): HanziStrokeData | null {
  return HANZI[char] ?? null;
}

export function getStandardStrokeCount(char: string): number {
  return HANZI[char]?.medians.length ?? 0;
}

/**
 * Convert a Make Me a Hanzi point (1024 em square, y-up) to grid-relative
 * unit coordinates (y-down). The whole glyph is placed like a standard
 * calligraphy model: centred, occupying roughly 80% of the field.
 */
export function hanziPointToUnit(x: number, y: number): UnitPoint {
  const scale = HANZI_BOARD_RATIO / HANZI_EM;
  return {
    x: 0.5 + (x - HANZI_EM / 2) * scale,
    y: 0.5 + (HANZI_VERTICAL_CENTER - y) * scale,
  };
}

export function hanziPointToBoard(x: number, y: number): UnitPoint {
  const unit = hanziPointToUnit(x, y);
  return {
    x: GRID_RECT.x + unit.x * GRID_RECT.size,
    y: GRID_RECT.y + unit.y * GRID_RECT.size,
  };
}

export function getMedianPolylines(char: string): UnitPoint[][] {
  const data = getHanziData(char);
  if (!data) return [];
  return data.medians.map((stroke) => stroke.map(([x, y]) => hanziPointToUnit(x, y)));
}

/**
 * Standard stroke medians, normalised in exactly the same way as the
 * learner's strokes before stroke-level matching.
 */
export function getNormalizedMedians(char: string): UnitPoint[][] {
  const medians = getMedianPolylines(char);
  if (medians.length === 0) return [];
  return normalizeStrokes(medians);
}
