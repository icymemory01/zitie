import type { BrushConfig, Point, Stroke } from './types';
import { BRUSH_MAP } from './brushes';

/**
 * Draw a smooth, constant-width ink path through a series of points.
 * Quadratic mid-point smoothing removes mouse jitter without inventing
 * pressure or calligraphic width variations.
 */
export function tracePath(ctx: CanvasRenderingContext2D, points: Point[]): void {
  if (points.length === 0) return;
  if (points.length === 1) {
    ctx.moveTo(points[0].x, points[0].y);
    ctx.lineTo(points[0].x + 0.01, points[0].y + 0.01);
    return;
  }
  ctx.moveTo(points[0].x, points[0].y);
  if (points.length === 2) {
    ctx.lineTo(points[1].x, points[1].y);
    return;
  }
  for (let i = 1; i < points.length - 1; i += 1) {
    const current = points[i];
    const next = points[i + 1];
    const midX = (current.x + next.x) / 2;
    const midY = (current.y + next.y) / 2;
    ctx.quadraticCurveTo(current.x, current.y, midX, midY);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
}

export function paintStroke(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  width: number,
  alpha = 1,
): void {
  if (points.length === 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (points.length === 1) {
    ctx.arc(points[0].x, points[0].y, Math.max(width / 2, 0.6), 0, Math.PI * 2);
    ctx.fill();
  } else {
    tracePath(ctx, points);
    ctx.stroke();
  }
  ctx.restore();
}

export function paintStrokeRecord(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  brushOverride?: BrushConfig,
  widthOverride?: number,
): void {
  const brush = brushOverride ?? BRUSH_MAP[stroke.brush];
  if (!brush) return;
  const width =
    typeof widthOverride === 'number' && Number.isFinite(widthOverride)
      ? Math.max(0.6, widthOverride)
      : typeof stroke.width === 'number' && Number.isFinite(stroke.width)
        ? Math.min(48, Math.max(0.6, stroke.width))
        : brush.width;
  paintStroke(ctx, stroke.points, brush.color, width, brush.alpha);
}

/** Longest common subsequence length for two short numeric sequences. */
export function lcsLength(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const previous = new Array<number>(b.length + 1).fill(0);
  const current = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = a[i - 1] === b[j - 1] ? previous[j - 1] + 1 : Math.max(previous[j], current[j - 1]);
    }
    for (let j = 0; j <= b.length; j += 1) previous[j] = current[j];
  }
  return previous[b.length];
}
