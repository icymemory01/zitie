interface ScoreRingProps {
  total: number;
  active: boolean;
}

const RADIUS = 49;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ScoreRing({ total, active }: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, total));
  const offset = CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className={`score-ring${active ? '' : ' is-empty'}`} aria-label={active ? `规范总分 ${total} 分` : '尚未评分'}>
      <svg viewBox="0 0 120 120" className="score-ring__svg" aria-hidden="true">
        <circle cx="60" cy="60" r="56" className="score-ring__ticks" />
        <circle cx="60" cy="60" r={RADIUS} className="score-ring__track" />
        <circle
          cx="60"
          cy="60"
          r={RADIUS}
          className="score-ring__progress"
          transform="rotate(-90 60 60)"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={active ? offset : CIRCUMFERENCE}
          style={{ opacity: active && clamped > 0 ? 1 : 0 }}
        />
      </svg>
      <div className="score-ring__center">
        <span className="score-ring__value">{active ? total : '—'}</span>
        <span className="score-ring__denom">{active ? '规范分' : '尚未落笔'}</span>
      </div>
    </div>
  );
}
