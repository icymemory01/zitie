const GUARD_FLAG = '__jianziDoubleTapGuard';
const WRITING_SURFACE = '.writing-canvas, .board-frame, .sheet-paper, .sheet-cell';
const EDITABLE_SURFACE =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

type GuardedWindow = Window & { [GUARD_FLAG]?: boolean };

function targetElement(target: EventTarget | null): Element | null {
  if (target instanceof Element) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
}

function isEditable(target: EventTarget | null): boolean {
  return Boolean(targetElement(target)?.closest(EDITABLE_SURFACE));
}

function clearTextSelection(): void {
  const selection = window.getSelection?.();
  if (!selection || selection.rangeCount === 0) return;
  // Do not clear a selection the learner deliberately made in an editable field.
  if (isEditable(selection.anchorNode)) return;
  selection.removeAllRanges();
}

/**
 * Gesture guard for pen/touch writing:
 * - a quick pair of taps inside a writing surface is a stroke, not a double-tap
 *   zoom or text selection;
 * - a palm or stylus resting on the page (long press) must not open the browser's
 *   copy / seek / translate context menu or leave blue selection handles.
 *
 * CSS `user-select: none` and `-webkit-touch-callout: none` prevent native
 * selection on iOS/Android, while the contextmenu/selectstart listeners cover
 * browsers that still try to open a menu. Editable controls stay selectable.
 * Single taps, scrolling, pinch zoom and normal buttons remain available.
 */
export function installDoubleTapGuard(): void {
  if (typeof window === 'undefined') return;
  const guardedWindow = window as GuardedWindow;
  if (guardedWindow[GUARD_FLAG]) return;

  let lastTouchEnd = 0;
  const insideWritingSurface = (target: EventTarget | null): boolean =>
    Boolean(targetElement(target)?.closest(WRITING_SURFACE));

  document.addEventListener(
    'touchend',
    (event) => {
      const now = performance.now();
      if (now - lastTouchEnd <= 350 && insideWritingSurface(event.target)) {
        event.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false },
  );

  document.addEventListener(
    'dblclick',
    (event) => {
      if (insideWritingSurface(event.target)) event.preventDefault();
    },
    { passive: false },
  );

  // Long press / right click on app chrome must not open the browser context
  // menu. Inputs, textareas, selects and contenteditable elements are exempt.
  document.addEventListener(
    'contextmenu',
    (event) => {
      if (!isEditable(event.target)) event.preventDefault();
    },
    { passive: false },
  );

  document.addEventListener(
    'selectstart',
    (event) => {
      if (!isEditable(event.target)) event.preventDefault();
    },
    { passive: false },
  );

  // Some embedded WebViews ignore CSS selection rules on a long press. Once a
  // pen/touch has been held still for a moment, clear any spontaneous range.
  // Move / up / cancel disarms the timer, so normal scrolling and dragging are
  // never blocked.
  let longPress: { timer: number; x: number; y: number } | null = null;
  const cancelLongPress = (): void => {
    if (!longPress) return;
    window.clearTimeout(longPress.timer);
    longPress = null;
  };

  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'mouse' || isEditable(event.target)) return;
      cancelLongPress();
      longPress = {
        x: event.clientX,
        y: event.clientY,
        timer: window.setTimeout(() => {
          longPress = null;
          clearTextSelection();
        }, 450),
      };
    },
    { passive: true },
  );

  document.addEventListener(
    'pointermove',
    (event) => {
      if (!longPress) return;
      if (Math.hypot(event.clientX - longPress.x, event.clientY - longPress.y) > 12) {
        cancelLongPress();
      }
    },
    { passive: true },
  );

  document.addEventListener('pointerup', cancelLongPress, { passive: true });
  document.addEventListener('pointercancel', cancelLongPress, { passive: true });
  document.addEventListener('lostpointercapture', cancelLongPress, { passive: true });

  guardedWindow[GUARD_FLAG] = true;
}
