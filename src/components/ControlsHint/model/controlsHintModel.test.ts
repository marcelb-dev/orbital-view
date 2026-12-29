/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CONTROLS_HINT_SEEN_KEY,
  MOUSE_CONTROLS_HINTS,
  TOUCH_CONTROLS_HINTS,
  controlsHintLines,
  isTouchControls,
  readControlsHintSeen,
  writeControlsHintSeen,
} from './controlsHintModel.ts'

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('controlsHintLines', () => {
  it('uses mouse wording unless the device is touch-first', () => {
    expect(controlsHintLines(false)).toEqual([...MOUSE_CONTROLS_HINTS])
    expect(controlsHintLines(true)).toEqual([...TOUCH_CONTROLS_HINTS])
  })
})

describe('isTouchControls', () => {
  it('detects a coarse pointer or touch support', () => {
    const coarse = ((query: string) => ({
      matches: query === '(pointer: coarse)',
    })) as unknown as typeof window.matchMedia
    const fine = (() => ({ matches: false })) as unknown as typeof window.matchMedia

    expect(isTouchControls(coarse, 0)).toBe(true)
    expect(isTouchControls(fine, 2)).toBe(true)
    expect(isTouchControls(fine, 0)).toBe(false)
  })
})

describe('controls hint storage', () => {
  it('reads and writes the seen flag in localStorage', () => {
    expect(readControlsHintSeen()).toBe(false)
    writeControlsHintSeen()
    expect(localStorage.getItem(CONTROLS_HINT_SEEN_KEY)).toBe('1')
    expect(readControlsHintSeen()).toBe(true)
  })

  it('treats blocked storage as unseen and still accepts a write', () => {
    const blocked = {
      getItem() {
        throw new Error('blocked')
      },
      setItem() {
        throw new Error('blocked')
      },
    } as unknown as Storage

    expect(readControlsHintSeen(blocked)).toBe(false)
    expect(() => writeControlsHintSeen(blocked)).not.toThrow()
    expect(readControlsHintSeen(null)).toBe(false)
  })
})
