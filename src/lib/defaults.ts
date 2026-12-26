import { BRUSH_THICKNESS_DEFAULT, GUIDE_SIZE_DEFAULT } from './adjustments';
import { BRUSH_MAP } from './brushes';
import { DEFAULT_CHAR, DEFAULT_LESSON_ID } from './characters';
import { DEFAULT_FONT_ID } from './fonts';
import { createId } from './id';
import type { Preferences } from './types';

export const STORAGE_DB_NAME = 'jianzi-db';
export const STORAGE_VERSION = 1;

export function createDefaultPrefs(): Preferences {
  return {
    fontId: DEFAULT_FONT_ID,
    brush: BRUSH_MAP.pencil.id,
    mode: 'trace',
    lessonId: DEFAULT_LESSON_ID,
    char: DEFAULT_CHAR,
    matchSessionId: createId('match'),
    guideSize: GUIDE_SIZE_DEFAULT,
    brushThickness: BRUSH_THICKNESS_DEFAULT,
    hintSeen: false,
  };
}
