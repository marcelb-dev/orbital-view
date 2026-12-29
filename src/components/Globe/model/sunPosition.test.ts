import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SUN_LIGHTING_UPDATE_MS,
  equationOfTimeMinutes,
  globeSunDirection,
  startSunLightingUpdates,
  subsolarPoint,
  sunDirectionAt,
} from './sunPosition.ts'

function longitudeDeltaDeg(actual: number, expected: number): number {
  let delta = actual - expected
  while (delta > 180) delta -= 360
  while (delta < -180) delta += 360
  return Math.abs(delta)
}

function directionDelta(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

describe('subsolarPoint', () => {
  it('puts the June solstice sun near +23.44° declination', () => {
    const point = subsolarPoint(new Date('2026-06-21T12:00:00Z'))
    expect(point.declinationDeg).toBeGreaterThan(23.3)
    expect(point.declinationDeg).toBeLessThan(23.5)
    expect(point.lat).toBeCloseTo(point.declinationDeg, 10)
  })

  it('puts the December solstice sun near −23.44° declination', () => {
    const point = subsolarPoint(new Date('2026-12-21T12:00:00Z'))
    expect(point.declinationDeg).toBeLessThan(-23.3)
    expect(point.declinationDeg).toBeGreaterThan(-23.5)
  })

  it('puts an equinox sun near 0° declination', () => {
    const march = subsolarPoint(new Date('2026-03-20T12:00:00Z'))
    const september = subsolarPoint(new Date('2026-09-23T00:00:00Z'))
    expect(Math.abs(march.declinationDeg)).toBeLessThan(0.4)
    expect(Math.abs(september.declinationDeg)).toBeLessThan(0.4)
  })

  it('keeps the 12:00 UTC subsolar longitude close to 0° after the equation of time', () => {
    for (const iso of [
      '2026-03-20T12:00:00Z',
      '2026-06-21T12:00:00Z',
      '2026-09-23T12:00:00Z',
      '2026-12-21T12:00:00Z',
    ]) {
      const at = new Date(iso)
      const point = subsolarPoint(at)
      const expectedLng = -equationOfTimeMinutes(at) / 4
      expect(longitudeDeltaDeg(point.lng, expectedLng)).toBeLessThan(0.35)
      expect(Math.abs(point.lng)).toBeLessThan(5)
    }
  })

  it('moves the subsolar longitude west as UTC hours advance', () => {
    const noon = subsolarPoint(new Date('2026-06-21T12:00:00Z'))
    const later = subsolarPoint(new Date('2026-06-21T18:00:00Z'))
    expect(longitudeDeltaDeg(later.lng, noon.lng - 90)).toBeLessThan(1)
  })
})

describe('globeSunDirection', () => {
  it('uses the globe.gl Earth-fixed frame: +Y north, +Z Greenwich', () => {
    const north = globeSunDirection(90, 0)
    expect(north.x).toBeCloseTo(0, 6)
    expect(north.y).toBeCloseTo(1, 6)
    expect(north.z).toBeCloseTo(0, 6)

    const greenwich = globeSunDirection(0, 0)
    expect(greenwich.x).toBeCloseTo(0, 6)
    expect(greenwich.y).toBeCloseTo(0, 6)
    expect(greenwich.z).toBeCloseTo(1, 6)

    const east = globeSunDirection(0, 90)
    expect(east.x).toBeCloseTo(1, 6)
    expect(east.y).toBeCloseTo(0, 6)
    expect(east.z).toBeCloseTo(0, 6)
  })
})

describe('startSunLightingUpdates', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('refreshes the sun direction on the update interval', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-21T12:00:00Z'))
    const seen: Array<{ x: number; y: number; z: number }> = []
    const stop = startSunLightingUpdates((at) => {
      seen.push(sunDirectionAt(at))
    })

    expect(seen).toHaveLength(1)
    vi.advanceTimersByTime(SUN_LIGHTING_UPDATE_MS - 1)
    expect(seen).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(seen).toHaveLength(2)
    expect(directionDelta(seen[0], seen[1])).toBeGreaterThan(0.001)

    stop()
    vi.advanceTimersByTime(SUN_LIGHTING_UPDATE_MS)
    expect(seen).toHaveLength(2)
  })
})
