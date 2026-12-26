import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clampSheetPosition,
  defaultSheetPositions,
  loadSheetPositions,
  SHEET_CELL_MAX_PCT,
  SHEET_CELL_MIN_PCT,
  SHEET_CELL_WIDTH_PCT,
} from './sheetLayout';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sheet cell layout', () => {
  it('creates a 3×4 default layout with a square size per cell', () => {
    const positions = defaultSheetPositions(10);
    expect(positions).toHaveLength(10);
    expect(positions[0]).toEqual({ x: 18, y: 12.5, size: SHEET_CELL_WIDTH_PCT });
    expect(positions[9]).toEqual({ x: 50, y: 87.5, size: SHEET_CELL_WIDTH_PCT });
  });

  it('clamps the cell size and keeps a larger cell inside the sheet', () => {
    const clamped = clampSheetPosition({ x: 0, y: 0, size: 100 });
    expect(clamped.size).toBe(SHEET_CELL_MAX_PCT);
    expect(clamped.x).toBe(SHEET_CELL_MAX_PCT / 2);
    expect(clamped.y).toBe((SHEET_CELL_MAX_PCT / 2) * 0.72);

    const small = clampSheetPosition({ x: 50, y: 50, size: 1 });
    expect(small.size).toBe(SHEET_CELL_MIN_PCT);
    expect(small.x).toBe(50);
    expect(small.y).toBe(50);
  });

  it('migrates old layouts without a size field', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => JSON.stringify({ 'lesson:start': [{ x: 25, y: 30 }] }),
      },
    });
    expect(loadSheetPositions('lesson:start', 1)).toEqual([
      { x: 25, y: 30, size: SHEET_CELL_WIDTH_PCT },
    ]);
  });
});
