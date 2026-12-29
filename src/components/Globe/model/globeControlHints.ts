export interface GlobeControlHint {
  text: string
  emphasize?: readonly string[]
}

export const DESKTOP_CONTROL_HINTS: readonly GlobeControlHint[] = [
  { text: 'Drag to spin' },
  {
    text: 'Right-drag or Shift + drag to twist',
    emphasize: ['Right-drag', 'Shift + drag'],
  },
  { text: 'Scroll to zoom' },
]

export const TOUCH_CONTROL_HINTS: readonly GlobeControlHint[] = [
  { text: 'One finger to spin' },
  { text: 'Two fingers to pinch-zoom or twist' },
]

export const RESET_CONTROL_HINT: GlobeControlHint = {
  text: 'Recenter puts north back on top',
}

export function controlsHintLines(touch: boolean): readonly GlobeControlHint[] {
  return [...(touch ? TOUCH_CONTROL_HINTS : DESKTOP_CONTROL_HINTS), RESET_CONTROL_HINT]
}
