/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_ALTITUDE,
  RECENTER_MS,
  recenterDurationMs,
  recenterView,
} from './cameraLock.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('recenterView', () => {
  it('aims at the live ISS coordinates and restores the default overview altitude', () => {
    expect(recenterView({ lat: 12.5, lng: 40 })).toEqual({
      lat: 12.5,
      lng: 40,
      altitude: DEFAULT_ALTITUDE,
    })
    expect(DEFAULT_ALTITUDE).toBe(2.2)
  })
})

describe('recenterDurationMs', () => {
  it('uses a short glide unless the visitor prefers reduced motion', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false }),
    )
    expect(recenterDurationMs()).toBe(RECENTER_MS)

    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: true }),
    )
    expect(recenterDurationMs()).toBe(0)
  })
})
