const pendingFonts = new Map<string, Promise<void>>();

/**
 * Local woff2 files are loaded on demand. Canvas painting must wait for the
 * face because a fallback serif would silently change both the sample and
 * the reference mask.
 */
export function ensureFontLoaded(family: string, sample = '见字如面', weight = 400): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return Promise.resolve();
  const key = `${family}|${weight}|${sample}`;
  const existing = pendingFonts.get(key);
  if (existing) return existing;

  const load = document.fonts
    .load(`${weight} 96px "${family}"`, sample)
    .then(() => undefined)
    .catch(() => undefined);
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 2600));
  const promise = Promise.race([load, timeout]).finally(() => undefined);
  pendingFonts.set(key, promise);
  return promise;
}

export async function ensureFontsLoaded(
  fonts: { family: string }[],
  sample = '见字如面',
): Promise<void> {
  await Promise.all(fonts.map((font) => ensureFontLoaded(font.family, sample)));
}

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export function idleSlice(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (
        window as Window & {
          requestIdleCallback: (cb: () => void, options?: { timeout: number }) => number;
        }
      ).requestIdleCallback(() => resolve(), { timeout: 120 });
    } else {
      setTimeout(resolve, 0);
    }
  });
}
