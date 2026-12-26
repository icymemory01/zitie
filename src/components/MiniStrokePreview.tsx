import { useEffect, useRef } from 'react';
import { BRUSH_MAP } from '../lib/brushes';
import { boardToUnit, normalizeStrokes, type UnitPoint } from '../lib/board';
import { paintStroke } from '../lib/ink';
import type { Stroke } from '../lib/types';

interface MiniStrokePreviewProps {
  strokes: Stroke[];
  label: string;
}

const SIZE = 96;
const PADDING = 15;

/** A small, honest replay of a saved attempt. */
export function MiniStrokePreview({ strokes, label }: MiniStrokePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);

    // A quiet card: thin frame + centre axes.
    ctx.strokeStyle = 'rgba(43, 36, 24, 0.13)';
    ctx.lineWidth = 1;
    ctx.strokeRect(4.5, 4.5, SIZE - 9, SIZE - 9);
    ctx.save();
    ctx.setLineDash([2, 6]);
    ctx.strokeStyle = 'rgba(43, 36, 24, 0.09)';
    ctx.beginPath();
    ctx.moveTo(SIZE / 2, 5);
    ctx.lineTo(SIZE / 2, SIZE - 5);
    ctx.moveTo(5, SIZE / 2);
    ctx.lineTo(SIZE - 5, SIZE / 2);
    ctx.stroke();
    ctx.restore();

    const unitStrokes: UnitPoint[][] = strokes.map((stroke) =>
      stroke.points.map((point) => boardToUnit(point)),
    );
    const normalized = normalizeStrokes(unitStrokes);
    const inner = SIZE - PADDING * 2;

    for (let index = 0; index < strokes.length; index += 1) {
      const source = strokes[index];
      const brush = BRUSH_MAP[source.brush];
      const points = normalized[index].map((point, pointIndex) => ({
        x: PADDING + point.x * inner,
        y: PADDING + point.y * inner,
        t: pointIndex,
      }));
      paintStroke(ctx, points, brush?.color ?? '#1a1a1a', 2.1, 0.92);
    }
  }, [strokes]);

  return (
    <canvas
      ref={canvasRef}
      className="mini-preview"
      role="img"
      aria-label={label}
    />
  );
}
