import type { Point } from './types';

/** The board is internally 640 × 640 and scales down with CSS. */
export const BOARD_SIZE = 640;
export const GRID_PADDING = 32;
export const GRID_SIZE = BOARD_SIZE - GRID_PADDING * 2;
export const GRID_RECT = {
  x: GRID_PADDING,
  y: GRID_PADDING,
  size: GRID_SIZE,
  center: GRID_PADDING + GRID_SIZE / 2,
} as const;

export interface UnitPoint {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export function boardToUnit(point: Point | UnitPoint): UnitPoint {
  return {
    x: (point.x - GRID_RECT.x) / GRID_RECT.size,
    y: (point.y - GRID_RECT.y) / GRID_RECT.size,
  };
}

export function unitToBoard(point: UnitPoint): UnitPoint {
  return {
    x: GRID_RECT.x + point.x * GRID_RECT.size,
    y: GRID_RECT.y + point.y * GRID_RECT.size,
  };
}

export function clampBoardPoint(point: UnitPoint): UnitPoint {
  return {
    x: Math.min(GRID_RECT.x + GRID_RECT.size, Math.max(GRID_RECT.x, point.x)),
    y: Math.min(GRID_RECT.y + GRID_RECT.size, Math.max(GRID_RECT.y, point.y)),
  };
}

export function isInsideGrid(point: UnitPoint, margin = 6): boolean {
  return (
    point.x >= GRID_RECT.x - margin &&
    point.x <= GRID_RECT.x + GRID_RECT.size + margin &&
    point.y >= GRID_RECT.y - margin &&
    point.y <= GRID_RECT.y + GRID_RECT.size + margin
  );
}

export function boundsOfPoints(points: UnitPoint[]): Bounds {
  if (points.length === 0) {
    return { minX: 0.5, minY: 0.5, maxX: 0.5, maxY: 0.5, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.y > maxY) maxY = point.y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

/**
 * Centre a stroke set on an abstract unit square and scale its longer side
 * to 1. This is the geometric basis of shape comparison: neither absolute
 * position nor absolute size leaks into the structure score.
 */
export function normalizeStrokes(points: UnitPoint[][]): UnitPoint[][] {
  const all = points.flat();
  if (all.length === 0) return points;
  const bounds = boundsOfPoints(all);
  const span = Math.max(bounds.width, bounds.height, 0.04);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  return points.map((stroke) =>
    stroke.map((point) => ({
      x: 0.5 + (point.x - cx) / span,
      y: 0.5 + (point.y - cy) / span,
    })),
  );
}
