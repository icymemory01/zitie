export interface SheetPosition {
  /** Center X as a percentage of the sheet width. */
  x: number;
  /** Center Y as a percentage of the sheet height. */
  y: number;
  /** Side length of the square cell as a percentage of the sheet width. */
  size: number;
}

export const SHEET_CELL_WIDTH_PCT = 27;
export const SHEET_CELL_MIN_PCT = 18;
export const SHEET_CELL_MAX_PCT = 55;
export const SHEET_RATIO_WIDTH_OVER_HEIGHT = 0.72;
export const SHEET_MAX_CELLS = 12;

const STORAGE_KEY = 'jianzi.sheet.layouts.v1';

// A square cell occupies `size%` of width and `size% * (W/H)` of height.
const COLUMN_CENTERS = [18, 50, 82];
const ROW_CENTERS = [12.5, 37.5, 62.5, 87.5];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function safeSize(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? clamp(value, SHEET_CELL_MIN_PCT, SHEET_CELL_MAX_PCT)
    : SHEET_CELL_WIDTH_PCT;
}

function halfExtents(size: number): { x: number; y: number } {
  const actualSize = safeSize(size);
  return {
    x: actualSize / 2,
    y: (actualSize / 2) * SHEET_RATIO_WIDTH_OVER_HEIGHT,
  };
}

function clampCenter(position: SheetPosition): SheetPosition {
  const size = safeSize(position.size);
  const half = halfExtents(size);
  return {
    x: clamp(position.x, half.x, 100 - half.x),
    y: clamp(position.y, half.y, 100 - half.y),
    size,
  };
}

function sanitizePosition(value: unknown): SheetPosition | null {
  if (!value || typeof value !== 'object') return null;
  const position = value as Partial<SheetPosition>;
  if (
    typeof position.x !== 'number' ||
    typeof position.y !== 'number' ||
    !Number.isFinite(position.x) ||
    !Number.isFinite(position.y)
  ) {
    return null;
  }
  return clampCenter({
    x: position.x,
    y: position.y,
    size: safeSize(position.size),
  });
}

export function clampSheetPosition(position: SheetPosition): SheetPosition {
  return clampCenter({
    x: Number.isFinite(position.x) ? position.x : 50,
    y: Number.isFinite(position.y) ? position.y : 50,
    size: safeSize(position.size),
  });
}

/**
 * Arrange a page's characters into a compact centred grid. Existing cell
 * sizes are preserved as far as possible (the page average is used), but the
 * grid shrinks if the paper cannot hold that size without overlap. Incomplete
 * last rows are centred instead of being left-aligned.
 */
export function quickSheetPositions(
  count: number,
  preferredSize: number = SHEET_CELL_WIDTH_PCT,
): SheetPosition[] {
  const amount = Math.min(Math.max(Math.floor(count), 0), SHEET_MAX_CELLS);
  if (amount === 0) return [];
  const cols = amount === 1 ? 1 : amount === 2 || amount === 4 ? 2 : 3;
  const rows = Math.ceil(amount / cols);
  const marginX = 4;
  const marginY = 2.5;
  const gapX = 5;
  const gapY = 5;
  const maxSizeX = (100 - 2 * marginX - (cols - 1) * gapX) / cols;
  const maxSizeY =
    (100 - 2 * marginY - (rows - 1) * gapY) /
    (rows * SHEET_RATIO_WIDTH_OVER_HEIGHT);
  const maxFit = Math.max(
    SHEET_CELL_MIN_PCT,
    Math.min(SHEET_CELL_MAX_PCT, maxSizeX, maxSizeY),
  );
  const safePreferred = Number.isFinite(preferredSize)
    ? preferredSize
    : SHEET_CELL_WIDTH_PCT;
  const size = Math.min(maxFit, Math.max(SHEET_CELL_MIN_PCT, safePreferred));
  const cellHeight = size * SHEET_RATIO_WIDTH_OVER_HEIGHT;
  const gridHeight = rows * cellHeight + (rows - 1) * gapY;
  const startY = (100 - gridHeight) / 2;
  const positions: SheetPosition[] = [];

  for (let index = 0; index < amount; index += 1) {
    const row = Math.floor(index / cols);
    const rowStart = row * cols;
    const rowCount = Math.min(cols, amount - rowStart);
    const rowWidth = rowCount * size + (rowCount - 1) * gapX;
    const rowLeft = (100 - rowWidth) / 2;
    const inRow = index - rowStart;
    positions.push(
      clampSheetPosition({
        x: rowLeft + size / 2 + inRow * (size + gapX),
        y: startY + cellHeight / 2 + row * (cellHeight + gapY),
        size,
      }),
    );
  }

  return positions;
}

/** Default positions: 3 columns × 4 rows, with the tenth lesson cell centred. */
export function defaultSheetPositions(count: number): SheetPosition[] {
  const positions: SheetPosition[] = [];
  const amount = Math.min(Math.max(count, 0), SHEET_MAX_CELLS);
  for (let index = 0; index < amount; index += 1) {
    const row = Math.floor(index / 3);
    let column = index % 3;
    if (amount === 10 && index === 9) column = 1;
    positions.push({
      x: COLUMN_CENTERS[column],
      y: ROW_CENTERS[row],
      size: SHEET_CELL_WIDTH_PCT,
    });
  }
  return positions;
}

function readLayouts(): Record<string, unknown> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

function writeLayouts(layouts: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layouts));
  } catch {
    // Storage may be disabled or full; the sheet still works for this session.
  }
}

export function loadSheetPositions(layoutKey: string, count: number): SheetPosition[] | null {
  if (count <= 0 || count > SHEET_MAX_CELLS) return null;
  const stored = readLayouts()[layoutKey];
  if (!Array.isArray(stored) || stored.length !== count) return null;
  const positions = stored.map(sanitizePosition);
  return positions.every((position): position is SheetPosition => position !== null)
    ? positions
    : null;
}

export function saveSheetPositions(layoutKey: string, positions: SheetPosition[]): void {
  const sanitized = positions.map(clampSheetPosition);
  const layouts = readLayouts();
  layouts[layoutKey] = sanitized;
  writeLayouts(layouts);
}

export function resetSheetLayout(layoutKey: string): void {
  const layouts = readLayouts();
  delete layouts[layoutKey];
  writeLayouts(layouts);
}
