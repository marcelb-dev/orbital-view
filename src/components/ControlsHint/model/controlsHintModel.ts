export const CONTROLS_HINT_SEEN_KEY = 'orbital-view:controls-hint-seen'
export const CONTROLS_HINT_AUTO_HIDE_MS = 6000
export const CONTROLS_HINT_PULSE_MS = 1800
export const CONTROLS_HINT_HIGHLIGHT_MS = 700

export const MOUSE_CONTROLS_HINTS = [
  'Drag to spin',
  'Scroll to zoom',
  'Click a satellite for details',
] as const

export const TOUCH_CONTROLS_HINTS = [
  'Drag to spin',
  'Pinch to zoom',
  'Tap a satellite for details',
] as const

export type ControlsHintAttention = 'pulse' | 'highlight' | null

function browserStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readControlsHintSeen(storage: Storage | null = browserStorage()): boolean {
  try {
    return storage?.getItem(CONTROLS_HINT_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function writeControlsHintSeen(storage: Storage | null = browserStorage()): void {
  try {
    storage?.setItem(CONTROLS_HINT_SEEN_KEY, '1')
  } catch {
    // Private mode and blocked storage still let the hint run for this visit.
  }
}

export function isTouchControls(
  matchMedia: typeof window.matchMedia | undefined = typeof window !== 'undefined'
    ? window.matchMedia?.bind(window)
    : undefined,
  maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
): boolean {
  try {
    if (matchMedia?.('(pointer: coarse)')?.matches) return true
  } catch {
    // Ignore a missing or blocked matchMedia implementation.
  }
  return maxTouchPoints > 0
}

export function controlsHintLines(touch = isTouchControls()): readonly string[] {
  return touch ? TOUCH_CONTROLS_HINTS : MOUSE_CONTROLS_HINTS
}

export function prefersReducedMotion(
  matchMedia: typeof window.matchMedia | undefined = typeof window !== 'undefined'
    ? window.matchMedia?.bind(window)
    : undefined,
): boolean {
  try {
    return Boolean(matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  } catch {
    return false
  }
}
