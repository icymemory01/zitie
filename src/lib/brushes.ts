import type { BrushConfig, BrushId } from './types';

export const BRUSHES: BrushConfig[] = [
  {
    id: 'pencil',
    name: '铅笔',
    enName: 'PENCIL',
    width: 2.8,
    color: '#55534d',
    alpha: 0.7,
    darkenBase: true,
    defaultMode: 'trace',
    guideOpacity: 0.24,
    hint: '墨色轻，适合先看范字打稿',
  },
  {
    id: 'pen',
    name: '钢笔',
    enName: 'FOUNTAIN',
    width: 4,
    color: '#1a1a1a',
    alpha: 1,
    darkenBase: false,
    defaultMode: 'dictation',
    guideOpacity: 0.2,
    hint: '粗细适中，适合日常练字',
  },
  {
    id: 'ballpoint',
    name: '圆珠笔',
    enName: 'BALLPOINT',
    width: 3.2,
    color: '#1c3faa',
    alpha: 1,
    darkenBase: false,
    defaultMode: 'dictation',
    guideOpacity: 0.2,
    hint: '带一点青蓝，笔迹利落',
  },
  {
    id: 'gel',
    name: '中性笔',
    enName: 'GEL PEN',
    width: 4,
    color: '#000000',
    alpha: 1,
    darkenBase: false,
    defaultMode: 'dictation',
    guideOpacity: 0.18,
    hint: '针管般清晰，最适合看结构',
  },
  {
    id: 'marker',
    name: '马克笔',
    enName: 'MARKER',
    width: 8,
    color: '#222222',
    alpha: 0.9,
    darkenBase: false,
    defaultMode: 'dictation',
    guideOpacity: 0.12,
    hint: '笔幅最宽，写大字更有气势',
  },
];

export const BRUSH_MAP = Object.fromEntries(BRUSHES.map((brush) => [brush.id, brush])) as Record<
  BrushId,
  BrushConfig
>;
