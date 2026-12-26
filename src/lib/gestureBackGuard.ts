const GUARD_KEY = 'jianziGestureGuard';

function stateHasGuard(state: unknown): boolean {
  return Boolean(
    state &&
      typeof state === 'object' &&
      (state as Record<string, unknown>)[GUARD_KEY] === true,
  );
}

/**
 * Mobile browsers (notably WeChat's in-app browser) treat a right swipe as a
 * history back action. While a touch stroke is in progress, push one identical
 * history entry so that gesture pops a harmless copy of the current page
 * instead of leaving the app. Mouse input is intentionally not guarded.
 */
export function armGestureBackGuard(): void {
  if (typeof window === 'undefined') return;
  if (stateHasGuard(window.history.state)) return;
  try {
    const current = window.history.state;
    const base =
      current && typeof current === 'object'
        ? (current as Record<string, unknown>)
        : {};
    window.history.pushState({ ...base, [GUARD_KEY]: true }, '', window.location.href);
  } catch {
    // History throttling or disabled History API: drawing must still work.
  }
}

/**
 * Remove the temporary entry once the finger leaves the board. If a back
 * gesture already consumed the guard, stateHasGuard() is false and nothing is
 * done; the page is already back at its original same-URL entry.
 */
export function disarmGestureBackGuard(): void {
  if (typeof window === 'undefined') return;
  if (!stateHasGuard(window.history.state)) return;
  try {
    window.history.back();
  } catch {
    // Ignore; a stale guard only costs one extra harmless back press.
  }
}
