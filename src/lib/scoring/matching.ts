import { idleSlice, ensureFontsLoaded } from '../fontLoader';
import { FONTS } from '../fonts';
import type { Attempt, FontMatch, MatchReport, Stroke } from '../types';
import { tolerantF1 } from './mask';
import { rasterizeUserStrokes, referenceMask } from './raster';

export const MATCH_THRESHOLD = 50;
/** Ink-to-ink tolerance in the 200px normalised mask. */
const MATCH_INK_TOLERANCE = 3;

export interface CharSample {
  char: string;
  strokes: Stroke[];
}

/**
 * Compare each test character with the same character in every typeface.
 * The score is the tolerant F1 of ink coverage, which ignores exact stroke
 * weight while remaining sensitive to proportion and structure.
 */
export async function computeFontMatches(
  samples: CharSample[],
  onProgress?: (done: number, total: number, fontName: string) => void,
): Promise<FontMatch[]> {
  await ensureFontsLoaded(FONTS, samples.map((sample) => sample.char).join(''));
  const totals = new Map<string, { sum: number; chars: Record<string, number> }>();
  for (const font of FONTS) totals.set(font.id, { sum: 0, chars: {} });

  let done = 0;
  const total = samples.length * FONTS.length;

  for (const sample of samples) {
    const userMask = rasterizeUserStrokes(sample.strokes);
    for (const font of FONTS) {
      const ref = referenceMask(sample.char, font.family);
      const similarity = 100 * tolerantF1(userMask, ref, MATCH_INK_TOLERANCE);
      const bucket = totals.get(font.id);
      if (bucket) {
        bucket.sum += similarity;
        bucket.chars[sample.char] = Math.round(similarity * 100) / 100;
      }
      done += 1;
      onProgress?.(done, total, font.name);
    }
    // Keep the main thread responsive while 100 local comparisons run.
    await idleSlice();
  }

  return FONTS.map((font) => {
    const bucket = totals.get(font.id) ?? { sum: 0, chars: {} };
    const similarity = samples.length === 0 ? 0 : bucket.sum / samples.length;
    return {
      fontId: font.id,
      similarity: Math.round(similarity),
      charSimilarities: bucket.chars,
    };
  }).sort((a, b) => b.similarity - a.similarity);
}

export function qualifiedMatches(matches: FontMatch[]): FontMatch[] {
  return matches.filter((match) => match.similarity > MATCH_THRESHOLD);
}

export interface BuildReportInput {
  samples: CharSample[];
  attempts: Attempt[];
  sessionId: string;
  avgStructure: number;
}

export async function buildMatchReport(
  input: BuildReportInput,
  onProgress?: (done: number, total: number, fontName: string) => void,
): Promise<MatchReport> {
  const matches = await computeFontMatches(input.samples, onProgress);
  const qualified = qualifiedMatches(matches);
  return {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    sessionId: input.sessionId,
    testChars: input.samples.map((sample) => sample.char),
    avgStructure: Math.round(input.avgStructure),
    matches,
    topFontId: qualified[0]?.fontId ?? null,
    attemptIds: input.attempts.map((attempt) => attempt.id),
  };
}
