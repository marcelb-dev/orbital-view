import { describe, expect, it } from 'vitest'
import { parseIssGpCsv } from '../celestrak.ts'
import { issGpFixtureCsv } from '../issGpFixture.ts'
import {
  computeOrbitRing,
  computeOrbitTrack,
  propagateIssPosition,
  type TrackPoint,
} from './orbitModel.ts'

// Orbital coordinates and dateline crossings stay on this snapshot so a live GP refresh cannot move them.
const gp = parseIssGpCsv(issGpFixtureCsv)
const epoch = new Date(`${gp.epoch}Z`)

describe('propagateIssPosition', () => {
  const position = propagateIssPosition(gp, epoch)

  it('reports latitude and longitude in degrees', () => {
    expect(position.lat).toBeGreaterThan(-52)
    expect(position.lat).toBeLessThan(52)
    expect(position.lng).toBeGreaterThanOrEqual(-180)
    expect(position.lng).toBeLessThanOrEqual(180)
    expect(position.timestampIso).toBe(epoch.toISOString())
  })

  it('reports a low-Earth altitude and orbital speed', () => {
    expect(position.altitudeKm).toBeGreaterThan(380)
    expect(position.altitudeKm).toBeLessThan(460)
    expect(position.velocityKmS).toBeGreaterThan(7.4)
    expect(position.velocityKmS).toBeLessThan(7.9)
  })
})

describe('computeOrbitTrack', () => {
  const track = computeOrbitTrack(gp, epoch)

  it('samples one 93-minute revolution once a minute', () => {
    expect(track).toHaveLength(94)
    expect(track.every((point) => point.lat > -52 && point.lat < 52)).toBe(true)
    expect(track.every((point) => point.lng >= -180 && point.lng <= 180)).toBe(true)
    expect(track.every((point) => point.altitudeKm > 380 && point.altitudeKm < 460)).toBe(true)
  })

  it('reaches past 40° north and south, which radians cannot', () => {
    const lats = track.map((point) => point.lat)
    const lngs = track.map((point) => Math.abs(point.lng))
    expect(Math.max(...lats)).toBeGreaterThan(40)
    expect(Math.min(...lats)).toBeLessThan(-40)
    expect(Math.max(...lngs)).toBeGreaterThan(20)
  })

  it('keeps each minute of the ground track continuous', () => {
    for (let index = 1; index < track.length; index += 1) {
      const prev = track[index - 1]
      const next = track[index]
      if (!prev || !next) throw new Error('missing track point')
      expect(Math.abs(next.lat - prev.lat)).toBeLessThan(5)
      const deltaLng = Math.abs(next.lng - prev.lng)
      expect(Math.min(deltaLng, 360 - deltaLng)).toBeLessThan(6)
    }
  })
})

function wrappedLngDelta(a: number, b: number): number {
  const delta = Math.abs(a - b)
  return Math.min(delta, 360 - delta)
}

function ringCrossesDateline(points: readonly TrackPoint[]): boolean {
  for (let index = 1; index < points.length; index += 1) {
    const prev = points[index - 1]
    const next = points[index]
    if (prev && next && Math.abs(next.lng - prev.lng) > 180) return true
  }
  return false
}

describe('computeOrbitRing', () => {
  const at = epoch
  const ring = computeOrbitRing(gp, at)
  const live = propagateIssPosition(gp, at)

  it('closes on the live ISS position', () => {
    const first = ring[0]
    const last = ring[ring.length - 1]
    expect(first).toEqual({ lat: live.lat, lng: live.lng, altitudeKm: live.altitudeKm })
    expect(last).toEqual(first)
    expect(ring.length).toBeGreaterThan(90)
  })

  it('keeps consecutive samples continuous, including the close', () => {
    for (let index = 1; index < ring.length; index += 1) {
      const prev = ring[index - 1]
      const next = ring[index]
      if (!prev || !next) throw new Error('missing ring point')
      expect(Math.abs(next.lat - prev.lat)).toBeLessThan(5)
      // Instantaneous rings keep the full orbital longitude rate; 8° still rejects a ~23° Earth-rotation gap.
      expect(wrappedLngDelta(prev.lng, next.lng)).toBeLessThan(8)
    }
  })

  it('crosses ±180° without dropping the connecting step', () => {
    let crossingRing = ring
    for (let minute = 0; minute < 120 && !ringCrossesDateline(crossingRing); minute += 1) {
      crossingRing = computeOrbitRing(gp, new Date(at.getTime() + minute * 60_000))
    }
    expect(ringCrossesDateline(crossingRing)).toBe(true)

    const crossings: Array<{ prev: TrackPoint; next: TrackPoint }> = []
    for (let index = 1; index < crossingRing.length; index += 1) {
      const prev = crossingRing[index - 1]
      const next = crossingRing[index]
      if (prev && next && Math.abs(next.lng - prev.lng) > 180) {
        crossings.push({ prev, next })
      }
    }
    expect(crossings.length).toBeGreaterThan(0)
    for (const { prev, next } of crossings) {
      expect(wrappedLngDelta(prev.lng, next.lng)).toBeLessThan(8)
      expect(Math.abs(next.lat - prev.lat)).toBeLessThan(5)
    }
  })
})
