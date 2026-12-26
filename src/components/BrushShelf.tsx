import { BRUSHES } from '../lib/brushes';
import type { BrushId } from '../lib/types';
import { resolveBrushCssWidth } from '../lib/adjustments';
import { Icon } from './Icon';

interface BrushShelfProps {
  brush: BrushId;
  /** Thickness percentage used for new strokes and the brush-size swatches. */
  brushThickness?: number;
  canUndo: boolean;
  canRewrite: boolean;
  onBrushChange: (brush: BrushId) => void;
  onUndo: () => void;
  onRewrite: () => void;
  rewriteLabel?: string;
  /** Hide the right-hand undo/rewrite cluster when the host page supplies its own. */
  showTools?: boolean;
}

export function BrushShelf({
  brush,
  brushThickness = 100,
  canUndo,
  canRewrite,
  onBrushChange,
  onUndo,
  onRewrite,
  rewriteLabel = '重写',
  showTools = true,
}: BrushShelfProps) {
  const activeBrush = BRUSHES.find((item) => item.id === brush) ?? BRUSHES[0];

  return (
    <div className="brush-shelf">
      <div className="brush-shelf__main">
        <span className="brush-shelf__label">
          笔架
          <small>等宽 · 五种笔</small>
        </span>
        <div className="brush-list" role="group" aria-label="选择笔种">
          {BRUSHES.map((item) => {
            const dotSize = resolveBrushCssWidth(item.width, brushThickness);
            return (
              <button
                key={item.id}
                type="button"
                className={`brush-button${brush === item.id ? ' is-active' : ''}`}
                aria-pressed={brush === item.id}
                title={`${item.name}：${item.hint} · 建议${item.defaultMode === 'trace' ? '描红' : '默写'}`}
                onClick={() => onBrushChange(item.id)}
              >
                <span
                  className="brush-swatch"
                  style={{
                    width: dotSize,
                    height: dotSize,
                    background: item.color,
                    opacity: Math.max(0.55, item.alpha),
                  }}
                  aria-hidden="true"
                />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {showTools && (
        <div className="brush-shelf__tools">
          <span className="brush-current" title={activeBrush.hint}>
            当前 · {activeBrush.name}
          </span>
        <button
          type="button"
          className={`tool-button tool-button--undo${canUndo ? ' is-ready' : ''}`}
          onClick={onUndo}
          disabled={!canUndo}
          title="撤销上一笔"
          aria-label="撤销上一笔"
        >
          <span className="tool-button__icon" aria-hidden="true">
            <Icon name="undo" size={16} />
          </span>
          <span>撤销</span>
        </button>
        <button
          type="button"
          className={`tool-button tool-button--rewrite${canRewrite ? ' is-ready' : ''}`}
          onClick={onRewrite}
          disabled={!canRewrite}
          title="保留已写记录，重新起一张"
        >
          <span className="tool-button__icon" aria-hidden="true">
            <Icon name="refresh" size={14} />
          </span>
          {rewriteLabel}
        </button>
        </div>
      )}
    </div>
  );
}
