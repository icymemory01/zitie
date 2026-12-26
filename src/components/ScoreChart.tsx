import { formatShortDate } from '../lib/format';
import type { Attempt } from '../lib/types';

interface ScoreChartProps {
  attempts: Attempt[];
}

interface ChartPoint {
  x: number;
  y: number;
  value: number;
  timestamp: number;
  char: string;
}

const WIDTH = 720;
const HEIGHT = 238;
const MARGIN = { left: 38, right: 18, top: 18, bottom: 30 };

export function ScoreChart({ attempts }: ScoreChartProps) {
  const scored = attempts
    .filter((attempt) => attempt.score)
    .sort((a, b) => a.updatedAt - b.updatedAt)
    .slice(-18);

  if (scored.length === 0) return null;

  const values = scored.map((attempt) => attempt.score?.total ?? 0);
  const domainMin = Math.min(40, Math.floor(Math.min(...values) / 20) * 20);
  const domainMax = 100;
  const ticks: number[] = [];
  for (let tick = domainMin; tick <= domainMax; tick += 20) ticks.push(tick);

  const innerWidth = WIDTH - MARGIN.left - MARGIN.right;
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const points: ChartPoint[] = scored.map((attempt, index) => {
    const value = attempt.score?.total ?? 0;
    const x =
      scored.length === 1
        ? MARGIN.left + innerWidth / 2
        : MARGIN.left + (index / (scored.length - 1)) * innerWidth;
    const y =
      MARGIN.top + innerHeight - ((value - domainMin) / (domainMax - domainMin)) * innerHeight;
    return { x, y, value, timestamp: attempt.updatedAt, char: attempt.char };
  });

  const linePath = points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const controlX = (previous.x + point.x) / 2;
    return `${path} C ${controlX} ${previous.y}, ${controlX} ${point.y}, ${point.x} ${point.y}`;
  }, '');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${HEIGHT - MARGIN.bottom} L ${
    points[0].x
  } ${HEIGHT - MARGIN.bottom} Z`;

  return (
    <svg
      className="score-chart"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`最近 ${scored.length} 次练习的规范分趋势`}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="score-area-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--cinnabar)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="var(--cinnabar)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {ticks.map((tick) => {
        const y =
          MARGIN.top +
          innerHeight -
          ((tick - domainMin) / (domainMax - domainMin)) * innerHeight;
        return (
          <g key={tick}>
            <line
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={y}
              y2={y}
              className="score-chart__grid"
            />
            <text x={MARGIN.left - 10} y={y + 4} textAnchor="end" className="score-chart__label">
              {tick}
            </text>
          </g>
        );
      })}

      <line
        x1={MARGIN.left}
        x2={WIDTH - MARGIN.right}
        y1={HEIGHT - MARGIN.bottom}
        y2={HEIGHT - MARGIN.bottom}
        className="score-chart__axis"
      />
      <text x={MARGIN.left} y={HEIGHT - 8} className="score-chart__label">
        {formatShortDate(scored[0].updatedAt)}
      </text>
      {scored.length > 1 && (
        <text x={WIDTH - MARGIN.right} y={HEIGHT - 8} textAnchor="end" className="score-chart__label">
          {formatShortDate(scored[scored.length - 1].updatedAt)}
        </text>
      )}

      <path d={areaPath} fill="url(#score-area-fill)" />
      <path d={linePath} className="score-chart__line" />

      {points.map((point, index) => (
        <g key={`${point.timestamp}-${index}`} className="score-chart__point">
          <title>
            {point.char} · {point.value} 分
          </title>
          <circle cx={point.x} cy={point.y} r="7" className="score-chart__halo" />
          <circle cx={point.x} cy={point.y} r="3.2" className="score-chart__dot" />
        </g>
      ))}
    </svg>
  );
}
