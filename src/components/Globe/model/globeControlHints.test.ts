import { describe, expect, it } from 'vitest'
import {
  DESKTOP_CONTROL_HINTS,
  RESET_CONTROL_HINT,
  TOUCH_CONTROL_HINTS,
  controlsHintLines,
} from './globeControlHints.ts'

describe('globe control hints', () => {
  it('shares one desktop and touch list with the first-visit card', () => {
    expect(controlsHintLines(false).map((line) => line.text)).toEqual([
      'Drag to spin',
      'Right-drag or Shift + drag to twist',
      'Scroll to zoom',
      'Recenter puts north back on top',
    ])
    expect(controlsHintLines(true).map((line) => line.text)).toEqual([
      'One finger to spin',
      'Two fingers to pinch-zoom or twist',
      'Recenter puts north back on top',
    ])
    expect(DESKTOP_CONTROL_HINTS[1]?.emphasize).toEqual(['Right-drag', 'Shift + drag'])
    expect(TOUCH_CONTROL_HINTS).toHaveLength(2)
    expect(RESET_CONTROL_HINT.text).toBe('Recenter puts north back on top')
  })
})
