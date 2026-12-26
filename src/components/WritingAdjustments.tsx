import {
  BRUSH_THICKNESS_MAX,
  BRUSH_THICKNESS_MIN,
  BRUSH_THICKNESS_STEP,
  GUIDE_SIZE_DEFAULT,
  GUIDE_SIZE_MAX,
  GUIDE_SIZE_MIN,
  GUIDE_SIZE_STEP,
  normalizeBrushThickness,
  normalizeGuideSize,
  resolveBrushCssWidth,
} from '../lib/adjustments';
import { BRUSH_MAP, BRUSHES } from '../lib/brushes';
import { SHEET_CELL_MAX_PCT, SHEET_CELL_MIN_PCT } from '../lib/sheetLayout';
import type { BrushId } from '../lib/types';

interface WritingAdjustmentsProps {
  guideSize: number;
  brush: BrushId;
  brushThickness: number;
  onGuideSizeChange: (value: number) => void;
  onBrushThicknessChange: (value: number) => void;
  /**
   * 'guide': legacy cm-based glyph size control.
   * 'frame': page practice; scales visible cells together with their glyphs.
   * 'cell': match page; directly controls one empty mi-grid; when a guide is
   * visible it stays centred and scales with that grid.
   */
  guideMode?: 'guide' | 'frame' | 'cell';
  guideDisabled?: boolean;
}

export function WritingAdjustments({
  guideSize,
  brush,
  brushThickness,
  onGuideSizeChange,
  onBrushThicknessChange,
  guideMode = 'guide',
  guideDisabled = false,
}: WritingAdjustmentsProps) {
  const frameMode = guideMode === 'frame';
  const cellMode = guideMode === 'cell';
  const activeBrush = BRUSH_MAP[brush] ?? BRUSHES[0];
  const dotDiameter = resolveBrushCssWidth(activeBrush.width, brushThickness);
  const scale = guideSize / GUIDE_SIZE_DEFAULT;
  const guideLabel = cellMode ? '米字格大小' : frameMode ? '字与框大小' : '范字大小';
  const guideTitle = cellMode
    ? '调整米字格大小；有范字时，范字会在格内居中并随米字格一起缩放'
    : frameMode
      ? guideDisabled
        ? '先选本页字，再调整字与框大小'
        : '范字与格子框一起缩放；也可拖格子右下角单独调整'
      : '调整范字的可见大小（2–12 cm）；超过格子时自动贴合，不改变评分参考';
  const guideHint = cellMode
    ? '调整米字格大小；有范字时，范字会居中并随米字格缩放。拖右下角也会同步。'
    : frameMode
      ? guideDisabled
        ? '先选本页字，再调整字与框大小。'
        : '调整时当前页的字格和范字一起变大缩小；拖格子右下角也会同步。'
      : '范字最小 2 cm，只改范字显示；笔触粗细只影响之后的新笔画。';

  return (
    <div className="writing-adjustments" data-testid="writing-adjustments" role="group" aria-label="书写调节">
      <label
        className={`adjust-control${(frameMode || cellMode) && guideDisabled ? ' is-disabled' : ''}`}
        title={guideTitle}
      >
        <span className="adjust-control__label">{guideLabel}</span>
        <input
          className="adjust-control__range"
          data-testid="guide-size-range"
          type="range"
          min={cellMode ? SHEET_CELL_MIN_PCT : GUIDE_SIZE_MIN}
          max={cellMode ? SHEET_CELL_MAX_PCT : GUIDE_SIZE_MAX}
          step={cellMode ? 1 : GUIDE_SIZE_STEP}
          value={guideSize}
          disabled={guideDisabled}
          onChange={(event) => {
            const next = Number(event.target.value);
            onGuideSizeChange(cellMode ? next : normalizeGuideSize(next));
          }}
          aria-valuetext={
            cellMode
              ? `米字格大小为纸宽的 ${Math.round(guideSize)}%`
              : frameMode
                ? `当前页字与框大小为 ${scale.toFixed(2)} 倍`
                : `${guideSize.toFixed(1)} 厘米`
          }
        />
        <span className="adjust-control__value">
          {cellMode
            ? `${Math.round(guideSize)}%`
            : frameMode
              ? `×${scale.toFixed(2)}`
              : `${guideSize.toFixed(1)} cm`}
        </span>
      </label>
      <label className="adjust-control" title="只影响之后写下的新笔画；已写笔迹保持原来的宽度">
        <span className="adjust-control__label">笔触粗细</span>
        <input
          className="adjust-control__range"
          data-testid="brush-thickness-range"
          type="range"
          min={BRUSH_THICKNESS_MIN}
          max={BRUSH_THICKNESS_MAX}
          step={BRUSH_THICKNESS_STEP}
          value={brushThickness}
          onChange={(event) =>
            onBrushThicknessChange(normalizeBrushThickness(Number(event.target.value)))
          }
          aria-valuetext={`${brushThickness}%`}
        />
        <span className="adjust-control__value">{brushThickness}%</span>
        <span
          className="brush-preview-dot"
          data-testid="brush-preview-dot"
          role="img"
          aria-label={`当前笔触预览：${activeBrush.name}，${brushThickness}%`}
          title={`当前笔触预览 · ${activeBrush.name} ${brushThickness}%`}
          style={{ width: dotDiameter, height: dotDiameter }}
        />
      </label>
      <p className="writing-adjustments__hint">{guideHint}</p>
    </div>
  );
}
