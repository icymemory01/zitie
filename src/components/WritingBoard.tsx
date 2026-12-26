import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { resolveBrushCssWidth } from '../lib/adjustments';
import { BRUSH_MAP } from '../lib/brushes';
import {
  BOARD_SIZE,
  clampBoardPoint,
  GRID_RECT,
  isInsideGrid,
} from '../lib/board';
import { ensureFontLoaded } from '../lib/fontLoader';
import { getFont } from '../lib/fonts';
import { getMedianPolylines } from '../lib/hanzi';
import { armGestureBackGuard, disarmGestureBackGuard } from '../lib/gestureBackGuard';
import { createId } from '../lib/id';
import { paintMedian, drawGlyphCentered, createCanvas } from '../lib/scoring/raster';
import type { BrushId, Point, PracticeMode, Stroke } from '../lib/types';
import type { UnitPoint } from '../lib/board';
import { paintStrokeRecord } from '../lib/ink';

export interface WritingBoardHandle {
  playStrokeOrder: () => void;
}

interface WritingBoardProps {
  char: string;
  fontId: string;
  brush: BrushId;
  /** Longest visible side of the reference glyph in centimeters (2–12). */
  guideSize?: number;
  /** Fit the reference glyph to the cell instead of using the centimetre size. */
  guideFitToCell?: boolean;
  /** Thickness percentage for new strokes (60–180, default 100). */
  brushThickness?: number;
  mode: PracticeMode;
  strokes: Stroke[];
  /** Draw the sample under the ink (描红 / peek). */
  guideVisible?: boolean;
  /** Draw the sample above the ink (叠看范字 comparison). */
  overlayGuide?: boolean;
  /** When false the canvas is a scroll-through preview: no strokes can start. */
  interactive?: boolean;
  disabled?: boolean;
  onStrokeComplete: (stroke: Stroke) => void;
}

const PAPER_COLOR = '#ab3a2d';
const CM_TO_CSS_PIXELS = 96 / 2.54;
const GUIDE_FIT_RATIO = 0.94;

let paperBaseCache: HTMLCanvasElement | null = null;
let guideCache: { key: string; canvas: HTMLCanvasElement } | null = null;

function seededRandomFactory(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/** Paper and 田字格 are static; build once and reuse on every frame. */
function getPaperBase(): HTMLCanvasElement {
  if (paperBaseCache) return paperBaseCache;
  const canvas = createCanvas(BOARD_SIZE, BOARD_SIZE);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const random = seededRandomFactory(20261017);
  const g = GRID_RECT;

  const wash = ctx.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
  wash.addColorStop(0, '#fcf8ef');
  wash.addColorStop(0.55, '#faf5e9');
  wash.addColorStop(1, '#f4ecdc');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  const glow = ctx.createRadialGradient(150, 110, 20, 150, 110, 560);
  glow.addColorStop(0, 'rgba(255,255,255,0.5)');
  glow.addColorStop(0.55, 'rgba(255,255,255,0.1)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  for (let i = 0; i < 520; i += 1) {
    const x = random() * BOARD_SIZE;
    const y = random() * BOARD_SIZE;
    const radius = 0.4 + random() * 1.2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle =
      random() > 0.45
        ? `rgba(94,70,39,${0.018 + random() * 0.03})`
        : `rgba(255,255,255,${0.1 + random() * 0.16})`;
    ctx.fill();
  }
  for (let i = 0; i < 46; i += 1) {
    const x = random() * BOARD_SIZE;
    const y = random() * BOARD_SIZE;
    const length = 3 + random() * 12;
    const angle = random() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.strokeStyle = `rgba(94,70,39,${0.025 + random() * 0.025})`;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  // Outer frame of the 田字格.
  ctx.strokeStyle = 'rgba(165,64,51,0.46)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(g.x + 0.75, g.y + 0.75, g.size - 1.5, g.size - 1.5);

  // Dashed diagonals.
  ctx.save();
  ctx.strokeStyle = 'rgba(165,64,51,0.18)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 9]);
  ctx.beginPath();
  ctx.moveTo(g.x, g.y);
  ctx.lineTo(g.x + g.size, g.y + g.size);
  ctx.moveTo(g.x + g.size, g.y);
  ctx.lineTo(g.x, g.y + g.size);
  ctx.stroke();

  // The cross that makes it a 田字格.
  ctx.strokeStyle = 'rgba(165,64,51,0.3)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([2, 7]);
  ctx.beginPath();
  ctx.moveTo(g.x + g.size / 2, g.y);
  ctx.lineTo(g.x + g.size / 2, g.y + g.size);
  ctx.moveTo(g.x, g.y + g.size / 2);
  ctx.lineTo(g.x + g.size, g.y + g.size / 2);
  ctx.stroke();
  ctx.restore();

  // Tiny corner ticks for an album-leaf feeling.
  ctx.save();
  ctx.strokeStyle = 'rgba(88,68,40,0.24)';
  ctx.lineWidth = 1;
  const tick = 7;
  const inset = 11;
  const corners: [number, number, number, number][] = [
    [inset, inset, 1, 1],
    [BOARD_SIZE - inset, inset, -1, 1],
    [inset, BOARD_SIZE - inset, 1, -1],
    [BOARD_SIZE - inset, BOARD_SIZE - inset, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + dx * tick, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * tick);
    ctx.stroke();
  }
  ctx.restore();

  paperBaseCache = canvas;
  return canvas;
}

function measureInkRatio(
  ctx: CanvasRenderingContext2D,
  char: string,
  family: string,
): number {
  const reference = 200;
  ctx.save();
  ctx.font = `400 ${reference}px "${family}"`;
  const metrics = ctx.measureText(char);
  ctx.restore();
  const inkWidth = (metrics.actualBoundingBoxLeft ?? 0) + (metrics.actualBoundingBoxRight ?? 0);
  const inkHeight = (metrics.actualBoundingBoxAscent ?? 0) + (metrics.actualBoundingBoxDescent ?? 0);
  const ratio = Math.max(inkWidth, inkHeight) / reference;
  return ratio > 0.05 ? ratio : 0.88;
}

/**
 * Render the reference glyph so that its longest visible side matches the
 * requested physical size (CSS centimeters), capped to the current grid.
 * The cache depends on the board's CSS width, so resizing the workspace or a
 * small sheet cell recalculates the logical font size instead of distorting it.
 */
function getGuideCanvas(
  char: string,
  fontId: string,
  guideSize: number,
  canvasCssWidth: number,
  fitToCell: boolean,
): HTMLCanvasElement {
  const font = getFont(fontId);
  const cssWidth = canvasCssWidth > 0 ? canvasCssWidth : BOARD_SIZE;
  const widthKey = Math.round(cssWidth * 10) / 10;
  const key = `${char}|${font.family}|${guideSize}|${widthKey}|${fitToCell ? 'fit' : 'cm'}`;
  if (guideCache?.key === key) return guideCache.canvas;
  const canvas = createCanvas(BOARD_SIZE, BOARD_SIZE);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = PAPER_COLOR;
    const scale = cssWidth / BOARD_SIZE;
    const gridCssWidth = GRID_RECT.size * scale;
    const targetCss = fitToCell
      ? gridCssWidth * GUIDE_FIT_RATIO
      : Math.min(guideSize * CM_TO_CSS_PIXELS, gridCssWidth * GUIDE_FIT_RATIO);
    const inkRatio = measureInkRatio(ctx, char, font.family);
    const fontSize = Math.max(1, targetCss / (Math.max(scale, 0.001) * inkRatio));
    drawGlyphCentered(
      ctx,
      char,
      font.family,
      fontSize,
      GRID_RECT.center,
      GRID_RECT.center,
    );
  }
  guideCache = { key, canvas };
  return canvas;
}

function partialPolyline(points: UnitPoint[], progress: number): UnitPoint[] {
  if (progress <= 0 || points.length === 0) return [];
  if (progress >= 1) return points;
  if (points.length === 1) return points;
  let total = 0;
  const lengths: number[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    lengths.push(length);
    total += length;
  }
  if (total <= 1e-9) return [points[0]];
  let remaining = total * progress;
  const result: UnitPoint[] = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    const length = lengths[i - 1];
    if (remaining >= length) {
      result.push(points[i]);
      remaining -= length;
    } else {
      const ratio = length === 0 ? 0 : remaining / length;
      result.push({
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * ratio,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * ratio,
      });
      break;
    }
  }
  return result;
}

const ANIMATION_STROKE_MS = 260;
const ANIMATION_GAP_MS = 80;
const ANIMATION_HOLD_MS = 620;

const WritingBoard = forwardRef<WritingBoardHandle, WritingBoardProps>(function WritingBoard(
  {
    char,
    fontId,
    brush,
    guideSize = 6,
    guideFitToCell = false,
    brushThickness = 100,
    mode,
    strokes,
    guideVisible = false,
    overlayGuide = false,
    interactive = true,
    disabled = false,
    onStrokeComplete,
  },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const draftRef = useRef<Stroke | null>(null);
  const pendingRef = useRef<Stroke | null>(null);
  const frameRef = useRef<number | null>(null);
  const animationRef = useRef<{ start: number } | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const backGuardTimerRef = useRef<number | null>(null);
  const drawRef = useRef<() => void>(() => undefined);

  const font = getFont(fontId);
  const brushConfig = BRUSH_MAP[brush];

  function drawFrame(): void {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = canvas.width / BOARD_SIZE || 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.drawImage(getPaperBase(), 0, 0, BOARD_SIZE, BOARD_SIZE);
    const canvasCssWidth = canvas.getBoundingClientRect().width;

    const drawGuideLayer = (alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        getGuideCanvas(char, fontId, guideSize, canvasCssWidth, guideFitToCell),
        0,
        0,
        BOARD_SIZE,
        BOARD_SIZE,
      );
      ctx.restore();
    };

    if (guideVisible && !overlayGuide) {
      // Pencil starts as a light draft, so its reference layer is a touch
      // darker; every other pen keeps the normal guide contrast.
      drawGuideLayer(
        brushConfig.darkenBase
          ? Math.min(0.32, brushConfig.guideOpacity + 0.02)
          : brushConfig.guideOpacity,
      );
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(GRID_RECT.x, GRID_RECT.y, GRID_RECT.size, GRID_RECT.size);
    ctx.clip();

    const cssToLogical = BOARD_SIZE / Math.max(canvasCssWidth, 1);
    const widthOverride = (stroke: Stroke): number | undefined =>
      typeof stroke.widthCss === 'number' && Number.isFinite(stroke.widthCss)
        ? Math.max(0.6, stroke.widthCss * cssToLogical)
        : undefined;

    const visible = strokes.slice();
    if (pendingRef.current && !visible.some((stroke) => stroke.id === pendingRef.current?.id)) {
      visible.push(pendingRef.current);
    }
    for (const stroke of visible) paintStrokeRecord(ctx, stroke, undefined, widthOverride(stroke));
    if (draftRef.current) {
      paintStrokeRecord(ctx, draftRef.current, brushConfig, widthOverride(draftRef.current));
    }
    ctx.restore();

    if (overlayGuide) drawGuideLayer(0.34);

    const animation = animationRef.current;
    if (animation) {
      const medians = getMedianPolylines(char);
      const elapsed = performance.now() - animation.start;
      ctx.save();
      ctx.globalAlpha = 0.76;
      medians.forEach((median, index) => {
        const start = index * (ANIMATION_STROKE_MS + ANIMATION_GAP_MS);
        const progress = Math.min(1, Math.max(0, (elapsed - start) / ANIMATION_STROKE_MS));
        if (progress <= 0) return;
        paintMedian(ctx, partialPolyline(median, progress), PAPER_COLOR, 10.5, 1);
      });
      ctx.restore();
    }
  }

  drawRef.current = drawFrame;

  const scheduleDraw = (): void => {
    if (frameRef.current !== null) return;
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null;
      drawRef.current();
    });
  };

  const stopAnimation = (): void => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    animationRef.current = null;
  };

  const playStrokeOrder = (): void => {
    if (disabled) return;
    const medians = getMedianPolylines(char);
    if (medians.length === 0) return;
    stopAnimation();
    animationRef.current = { start: performance.now() };
    const totalDuration =
      medians.length * (ANIMATION_STROKE_MS + ANIMATION_GAP_MS) - ANIMATION_GAP_MS + ANIMATION_HOLD_MS;

    const tick = () => {
      drawRef.current();
      const start = animationRef.current?.start;
      if (start === undefined) return;
      if (performance.now() - start < totalDuration) {
        animationFrameRef.current = requestAnimationFrame(tick);
      } else {
        animationFrameRef.current = null;
        animationRef.current = null;
        drawRef.current();
      }
    };
    animationFrameRef.current = requestAnimationFrame(tick);
  };

  useImperativeHandle(ref, () => ({ playStrokeOrder }));

  // Configure the backing store for the current device pixel ratio.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let configuredDpr = 0;
    const configure = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (dpr === configuredDpr) return;
      configuredDpr = dpr;
      canvas.width = BOARD_SIZE * dpr;
      canvas.height = BOARD_SIZE * dpr;
      drawRef.current();
    };
    configure();
    window.addEventListener('resize', configure);
    return () => window.removeEventListener('resize', configure);
  }, []);

  // The physical guide size depends on the canvas' CSS width. A ResizeObserver
  // also catches layout changes that do not come from a window resize (for
  // example the sheet cells adapting to the available viewport).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => drawRef.current());
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  // The local font may finish loading after the first paint.
  useEffect(() => {
    let cancelled = false;
    guideCache = null;
    void ensureFontLoaded(font.family, char).then(() => {
      if (cancelled) return;
      guideCache = null;
      drawRef.current();
    });
    return () => {
      cancelled = true;
    };
  }, [char, font.family]);

  useEffect(() => {
    drawRef.current();
  }, [
    strokes,
    char,
    fontId,
    mode,
    brush,
    guideSize,
    guideFitToCell,
    brushThickness,
    guideVisible,
    overlayGuide,
    interactive,
    disabled,
  ]);

  useEffect(() => {
    if (pendingRef.current) pendingRef.current = null;
    drawRef.current();
  }, [strokes]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
      if (backGuardTimerRef.current !== null) window.clearTimeout(backGuardTimerRef.current);
    };
  }, []);

  const cancelPendingGestureDisarm = (): void => {
    if (backGuardTimerRef.current === null) return;
    window.clearTimeout(backGuardTimerRef.current);
    backGuardTimerRef.current = null;
  };

  /** A tiny grace period also catches a swipe that starts right after lift-off. */
  const scheduleGestureDisarm = (): void => {
    cancelPendingGestureDisarm();
    backGuardTimerRef.current = window.setTimeout(() => {
      backGuardTimerRef.current = null;
      disarmGestureBackGuard();
    }, 400);
  };

  const boardPointFromClient = (clientX: number, clientY: number): Point => {
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    if (!rect || rect.width === 0) return { x: 0, y: 0, t: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * BOARD_SIZE,
      y: ((clientY - rect.top) / rect.height) * BOARD_SIZE,
      t: performance.now(),
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (disabled || !interactive || pointerIdRef.current !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const point = boardPointFromClient(event.clientX, event.clientY);
    if (!isInsideGrid(point, 4)) return;
    event.preventDefault();
    stopAnimation();
    pendingRef.current = null;
    pointerIdRef.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort (older Safari).
    }
    if (event.pointerType !== 'mouse') {
      cancelPendingGestureDisarm();
      armGestureBackGuard();
    }
    const now = performance.now();
    const canvasCssWidth = canvasRef.current?.getBoundingClientRect().width || BOARD_SIZE;
    const widthCss = resolveBrushCssWidth(brushConfig.width, brushThickness);
    draftRef.current = {
      id: createId('stroke'),
      points: [{ x: point.x, y: point.y, t: now }],
      brush,
      width: Math.max(0.6, (widthCss * BOARD_SIZE) / Math.max(canvasCssWidth, 1)),
      widthCss,
      startTime: now,
      endTime: now,
    };
    drawRef.current();
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    if (pointerIdRef.current !== event.pointerId || !draftRef.current) return;
    event.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const nativeEvent = event.nativeEvent;
    const coalesced =
      typeof nativeEvent.getCoalescedEvents === 'function' ? nativeEvent.getCoalescedEvents() : [];
    const samples = coalesced.length > 0 ? coalesced : [nativeEvent];
    const draft = draftRef.current;
    let changed = false;
    for (const sample of samples) {
      const raw = {
        x: ((sample.clientX - rect.left) / rect.width) * BOARD_SIZE,
        y: ((sample.clientY - rect.top) / rect.height) * BOARD_SIZE,
      };
      const point = clampBoardPoint(raw);
      const last = draft.points[draft.points.length - 1];
      const distance = Math.hypot(point.x - last.x, point.y - last.y);
      const time = performance.now();
      if (distance < 0.6 && time - last.t < 45) continue;
      draft.points.push({ x: point.x, y: point.y, t: time });
      draft.endTime = time;
      changed = true;
    }
    if (changed) scheduleDraw();
  };

  const appendPointerPoint = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const draft = draftRef.current;
    if (!draft) return;
    const point = boardPointFromClient(event.clientX, event.clientY);
    const clamped = clampBoardPoint(point);
    const last = draft.points[draft.points.length - 1];
    if (!last || Math.hypot(clamped.x - last.x, clamped.y - last.y) > 0.3) {
      draft.points.push({ x: clamped.x, y: clamped.y, t: performance.now() });
    }
    draft.endTime = performance.now();
  };

  const finishStroke = (event: ReactPointerEvent<HTMLCanvasElement>, appendPoint: boolean): void => {
    if (pointerIdRef.current !== event.pointerId) return;
    if (appendPoint) appendPointerPoint(event);
    pointerIdRef.current = null;
    if (event.pointerType !== 'mouse') scheduleGestureDisarm();
    const draft = draftRef.current;
    draftRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture was already lost.
    }
    if (!draft) {
      drawRef.current();
      return;
    }
    const finished: Stroke = { ...draft, endTime: performance.now() };
    pendingRef.current = finished;
    onStrokeComplete(finished);
    drawRef.current();
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    finishStroke(event, true);
  };

  const handlePointerCancel = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    finishStroke(event, false);
  };

  return (
    <canvas
      ref={canvasRef}
      className={`writing-canvas${disabled ? ' writing-canvas--disabled' : ''}${
        !interactive ? ' writing-canvas--idle' : ''
      }`}
      role="img"
      aria-label={`在田字格中书写「${char}」，当前笔种为${brushConfig.name}，${mode === 'trace' ? '描红模式' : '默写模式'}`}
      data-testid="writing-canvas"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onContextMenu={(event) => event.preventDefault()}
      onDoubleClick={(event) => event.preventDefault()}
    />
  );
});

export default WritingBoard;
