export type BrushId = 'pencil' | 'pen' | 'ballpoint' | 'gel' | 'marker';

export type PracticeMode = 'trace' | 'dictation';

export type PageId = 'home' | 'practice' | 'sheet' | 'match' | 'fonts' | 'history';

export type FontStyleGroup = 'kai' | 'xing' | 'song' | 'hei';

export interface BrushConfig {
  id: BrushId;
  name: string;
  enName: string;
  /**
   * Base tip width. At 100% thickness it maps to this many on-screen CSS pixels
   * for new strokes; the preview dots use the same resolved value.
   */
  width: number;
  color: string;
  alpha: number;
  darkenBase: boolean;
  defaultMode: PracticeMode;
  guideOpacity: number;
  hint: string;
}

export interface Point {
  x: number;
  y: number;
  t: number;
}

export interface Stroke {
  id: string;
  points: Point[];
  brush: BrushId;
  /** Resolved width in 640-unit board coordinates. Older records omit it. */
  width?: number;
  /** On-screen CSS-pixel width, so preview dots and strokes stay consistent. */
  widthCss?: number;
  startTime: number;
  endTime: number;
}

export interface CharacterEntry {
  char: string;
  structure: string;
  tip: string;
}

export interface Lesson {
  id: string;
  ordinal: string;
  title: string;
  subtitle: string;
  characters: CharacterEntry[];
}

export interface FontMeta {
  id: string;
  name: string;
  enName: string;
  family: string;
  category: string;
  style: FontStyleGroup;
  traits: string[];
  description: string;
  license: string;
  sourceUrl: string;
  previewChar: string;
  specimen: string;
  index: string;
}

export type ScoreDimensionKey =
  | 'structure'
  | 'completeness'
  | 'order'
  | 'centering'
  | 'size'
  | 'stability';

export interface ScoreTip {
  dimension: ScoreDimensionKey;
  text: string;
}

export interface ScoreResult {
  total: number;
  structure: number;
  completeness: number;
  order: number;
  centering: number;
  size: number;
  stability: number;
  /** Shape-completion score (skeleton coverage × ink-length ratio, 0–100). */
  shapeCompleteness: number;
  tips: ScoreTip[];
  level: string;
  verdict: string;
  /** The overall shape check suggests rewriting; the numeric score is kept. */
  needsRewrite?: boolean;
  /** Human-readable reason for `needsRewrite`, shown as a tooltip. */
  rewriteReason?: string;
}

export interface ScoreWeights {
  structure: number;
  completeness: number;
  order: number;
  centering: number;
  size: number;
  stability: number;
}

export type AttemptSource = 'practice' | 'match';

export interface Attempt {
  id: string;
  char: string;
  fontId: string;
  mode: PracticeMode;
  strokes: Stroke[];
  score: ScoreResult | null;
  lessonId: string;
  source: AttemptSource;
  sessionId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface FontMatch {
  fontId: string;
  similarity: number;
  charSimilarities: Record<string, number>;
}

export interface MatchReport {
  id: string;
  createdAt: number;
  sessionId: string;
  testChars: string[];
  avgStructure: number;
  matches: FontMatch[];
  topFontId: string | null;
  attemptIds: string[];
}

export interface Preferences {
  fontId: string;
  brush: BrushId;
  mode: PracticeMode;
  lessonId: string;
  char: string;
  matchSessionId: string;
  /** Longest visible side of the reference glyph in centimeters (2–12). */
  guideSize: number;
  /** New-stroke thickness scale for every brush, as a percentage (60–180). */
  brushThickness: number;
  /** A one-time greeting is shown after the first graded stroke. */
  hintSeen: boolean;
}

export interface ExportBundle {
  app: 'jianzi';
  version: 1;
  exportedAt: string;
  attempts: Attempt[];
  reports: MatchReport[];
  prefs: Preferences;
}

export interface HanziStrokeData {
  strokes: string[];
  medians: number[][][];
}
