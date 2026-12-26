/**
 * Visible size of the reference character (longest ink side) in centimeters.
 * 2 cm is the smallest allowed size; values above the grid size are capped when
 * drawn, which keeps a sheet of small cells usable with one global preference.
 */
export const BRUSH_CSS_WIDTH_MIN = 3;
export const BRUSH_CSS_WIDTH_MAX = 24;

export const GUIDE_SIZE_DEFAULT = 6;
export const GUIDE_SIZE_MIN = 2;
export const GUIDE_SIZE_MAX = 12;
export const GUIDE_SIZE_STEP = 0.1;

/** Pen thickness, as a percentage of the selected brush's base width. */
export const BRUSH_THICKNESS_DEFAULT = 100;
export const BRUSH_THICKNESS_MIN = 60;
export const BRUSH_THICKNESS_MAX = 180;
export const BRUSH_THICKNESS_STEP = 10;

function clampPercent(value: unknown, min: number, max: number, step: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.min(max, Math.max(min, value));
  const stepped = Math.min(max, Math.max(min, Math.round((clamped - min) / step) * step + min));
  // Remove binary floating-point dust such as 4.300000000000001.
  return Math.round(stepped * 1000) / 1000;
}

/**
 * Accept both the old percentage preference (70–120) and the new centimeter
 * preference (2–12). Values above 20 can only be the old percentage; map them
 * to a similar physical size (100% → 6cm) so existing local data migrates
 * without needing a separate schema version.
 */
export function normalizeGuideSize(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 20) {
    return clampPercent(value * 0.06, GUIDE_SIZE_MIN, GUIDE_SIZE_MAX, GUIDE_SIZE_STEP, GUIDE_SIZE_DEFAULT);
  }
  return clampPercent(value, GUIDE_SIZE_MIN, GUIDE_SIZE_MAX, GUIDE_SIZE_STEP, GUIDE_SIZE_DEFAULT);
}

export function normalizeBrushThickness(value: unknown): number {
  return clampPercent(
    value,
    BRUSH_THICKNESS_MIN,
    BRUSH_THICKNESS_MAX,
    BRUSH_THICKNESS_STEP,
    BRUSH_THICKNESS_DEFAULT,
  );
}

/** Resolve a brush's board-unit width for a new stroke. */
export function resolveBrushWidth(baseWidth: number, thicknessPercent: number): number {
  return (baseWidth * normalizeBrushThickness(thicknessPercent)) / 100;
}

/**
 * Resolve the on-screen CSS-pixel width of a new stroke. The same value is
 * used by the black thickness preview dot and the brush shelf swatches, so
 * the preview and the ink inside a cell stay visually consistent across cell
 * and viewport sizes.
 */
export function resolveBrushCssWidth(baseWidth: number, thicknessPercent: number): number {
  const width = (baseWidth * normalizeBrushThickness(thicknessPercent)) / 100;
  return Math.min(BRUSH_CSS_WIDTH_MAX, Math.max(BRUSH_CSS_WIDTH_MIN, width));
}
