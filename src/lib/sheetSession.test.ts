import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearUsedChars,
  getRemainingChars,
  loadUsedChars,
  saveUsedChars,
} from './sheetSession';

function storage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    localStorage: {
      getItem: (key: string) => data[key] ?? null,
      setItem: (key: string, value: string) => {
        data[key] = value;
      },
      removeItem: (key: string) => {
        delete data[key];
      },
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('page-practice lesson sessions', () => {
  it('keeps only characters from the current lesson, ignores invalid data and preserves order', () => {
    const lesson = ['一', '二', '三', '十'];
    vi.stubGlobal('window', {
      localStorage: storage({ 'jianzi.sheet.sessions.v1': 'not-json' }).localStorage,
    });
    expect(loadUsedChars('start', lesson)).toEqual([]);

    vi.stubGlobal('window', {
      localStorage: storage({
        'jianzi.sheet.sessions.v1': JSON.stringify({ start: ['三', '秋', '一', '一'] }),
      }).localStorage,
    });
    expect(loadUsedChars('start', lesson)).toEqual(['一', '三']);
  });

  it('removes characters used on finished pages from the remaining pool', () => {
    expect(getRemainingChars(['一', '二', '三', '十'], ['二'])).toEqual(['一', '三', '十']);
  });

  it('saves and clears a lesson session', () => {
    const mock = storage();
    vi.stubGlobal('window', { localStorage: mock.localStorage });
    saveUsedChars('start', ['一', '二']);
    expect(loadUsedChars('start', ['一', '二', '三'])).toEqual(['一', '二']);
    clearUsedChars('start');
    expect(loadUsedChars('start', ['一', '二', '三'])).toEqual([]);
  });
});
