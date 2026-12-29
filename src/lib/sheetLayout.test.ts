import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clampSheetPosition,
  defaultSheetPositions,
  loadSheetPositions,
  quickSheetPositions,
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

  it('packs a page into a centred grid and shrinks when the paper cannot fit', () => {
    const five = quickSheetPositions(5, SHEET_CELL_WIDTH_PCT);
    expect(five).toHaveLength(5);
    expect(five[0].size).toBe(SHEET_CELL_WIDTH_PCT);
    // Incomplete last row of two is centred; rows are vertically balanced.
    expect(five[3].x).toBeCloseTo(34, 5);
    expect(five[4].x).toBeCloseTo(66, 5);
    expect(five[0].y).toBeCloseTo(five[1].y, 5);

    const ten = quickSheetPositions(10, SHEET_CELL_WIDTH_PCT);
    expect(ten).toHaveLength(10);
    expect(ten[9].x).toBeCloseTo(50, 5);
    expect(ten[9].y).toBeGreaterThan(ten[0].y);

    const large = quickSheetPositions(10, SHEET_CELL_MAX_PCT);
    expect(large[0].size).toBeLessThan(SHEET_CELL_MAX_PCT);
    expect(large.every((position) => position.x > 0 && position.x < 100)).toBe(true);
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
