import { describe, expect, it } from 'vitest'
import { parseIssGpCsv } from '../celestrak.ts'
import { issGpFixtureCsv } from '../issGpFixture.ts'
import { propagateIssPosition, type TrackPoint } from './orbitModel.ts'
import {
  FUTURE_ORBIT_COUNT,
  FUTURE_TRAIL_OPACITY,
  PAST_ORBIT_COUNT,
  PAST_ORBIT_MAX_OPACITY,
  PAST_ORBIT_MIN_OPACITY,
  computeExtendedOrbitTrail,
  futureTrailColor,
  orbitPeriodMinutes,
  pastOrbitColor,
  pastOrbitOpacity,
  splitTrackAtAntimeridian,
} from './orbitTrail.ts'

// Ground-track geometry stays on this snapshot so a live GP refresh cannot move the samples.
const gp = parseIssGpCsv(issGpFixtureCsv)
const epoch = new Date(`${gp.epoch}Z`)

function wrappedLngDelta(a: number, b: number): number {
  const delta = Math.abs(a - b)
  return Math.min(delta, 360 - delta)
}

function uniqueOrbitIndexes(paths: ReturnType<typeof computeExtendedOrbitTrail>, kind: 'past' | 'future') {
  return [...new Set(paths.filter((path) => path.kind === kind).map((path) => path.orbitIndex))]
}

function flattenKind(
  paths: ReturnType<typeof computeExtendedOrbitTrail>,
  kind: 'past' | 'future',
): TrackPoint[] {
  return paths.filter((path) => path.kind === kind).flatMap((path) => path.points)
}

describe('pastOrbitOpacity', () => {
  it('fades from the oldest orbit to the most recent', () => {
    expect(pastOrbitOpacity(0)).toBeCloseTo(PAST_ORBIT_MIN_OPACITY, 6)
    expect(pastOrbitOpacity(PAST_ORBIT_COUNT - 1)).toBeCloseTo(PAST_ORBIT_MAX_OPACITY, 6)
    for (let index = 1; index < PAST_ORBIT_COUNT; index += 1) {
      expect(pastOrbitOpacity(index)).toBeGreaterThan(pastOrbitOpacity(index - 1))
    }
  })
})

describe('splitTrackAtAntimeridian', () => {
  it('splits an eastbound dateline crossing onto ±180° without a globe-spanning step', () => {
    const points: TrackPoint[] = [
      { lat: 10, lng: 170, altitudeKm: 420 },
      { lat: 12, lng: 178, altitudeKm: 421 },
      { lat: 14, lng: -176, altitudeKm: 422 },
      { lat: 16, lng: -168, altitudeKm: 423 },
    ]

    const segments = splitTrackAtAntimeridian(points)
    expect(segments.length).toBeGreaterThan(1)
    expect(segments[0]?.at(-1)?.lng).toBe(180)
    expect(segments[1]?.[0]?.lng).toBe(-180)

    for (const segment of segments) {
      for (let index = 1; index < segment.length; index += 1) {
        const prev = segment[index - 1]
        const next = segment[index]
        if (!prev || !next) throw new Error('missing split point')
        expect(Math.abs(next.lng - prev.lng)).toBeLessThanOrEqual(180)
        expect(wrappedLngDelta(prev.lng, next.lng)).toBeLessThan(12)
      }
    }
  })

  it('splits a westbound dateline crossing onto ∓180°', () => {
    const points: TrackPoint[] = [
      { lat: -8, lng: -170, altitudeKm: 418 },
      { lat: -6, lng: -178, altitudeKm: 419 },
      { lat: -4, lng: 176, altitudeKm: 420 },
      { lat: -2, lng: 168, altitudeKm: 421 },
    ]

    const segments = splitTrackAtAntimeridian(points)
    expect(segments.length).toBeGreaterThan(1)
    expect(segments[0]?.at(-1)?.lng).toBe(-180)
    expect(segments[1]?.[0]?.lng).toBe(180)
  })

  it('leaves a track that never crosses the antimeridian as one segment', () => {
    const points: TrackPoint[] = [
      { lat: 0, lng: -20, altitudeKm: 420 },
      { lat: 4, lng: -10, altitudeKm: 420 },
      { lat: 8, lng: 5, altitudeKm: 420 },
    ]
    expect(splitTrackAtAntimeridian(points)).toEqual([points])
  })
})

describe('computeExtendedOrbitTrail', () => {
  const trail = computeExtendedOrbitTrail(gp, epoch)
  const live = propagateIssPosition(gp, epoch)
  const periodMinutes = orbitPeriodMinutes(gp)

  it('returns the last 10 past orbits and a future trajectory', () => {
    expect(uniqueOrbitIndexes(trail, 'past')).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(uniqueOrbitIndexes(trail, 'past')).toHaveLength(PAST_ORBIT_COUNT)
    expect(trail.some((path) => path.kind === 'future')).toBe(true)
    expect(uniqueOrbitIndexes(trail, 'future')).toEqual([0])
  })

  it('fails a short trail that drops orbits or the future segment', () => {
    const pastOnly = trail.filter((path) => path.kind === 'past')
    expect(pastOnly.length).toBeGreaterThan(0)
    expect(trail.some((path) => path.kind === 'future')).toBe(true)
    expect(uniqueOrbitIndexes(trail, 'past').length).toBe(10)
  })

  it('orders past orbits from oldest to newest and fades older ones', () => {
    const past = trail.filter((path) => path.kind === 'past')
    const opacities = uniqueOrbitIndexes(trail, 'past').map((orbitIndex) => {
      const path = past.find((entry) => entry.orbitIndex === orbitIndex)
      if (!path) throw new Error(`missing past orbit ${orbitIndex}`)
      return path.opacity
    })

    expect(opacities[0]).toBeCloseTo(PAST_ORBIT_MIN_OPACITY, 6)
    expect(opacities[opacities.length - 1]).toBeCloseTo(PAST_ORBIT_MAX_OPACITY, 6)
    for (let index = 1; index < opacities.length; index += 1) {
      expect(opacities[index]!).toBeGreaterThan(opacities[index - 1]!)
    }
    expect(past[0]?.color).toBe(pastOrbitColor(past[0]!.opacity))
  })

  it('draws the future trajectory in a distinct colour ahead of the live station', () => {
    const future = trail.filter((path) => path.kind === 'future')
    expect(future.length).toBeGreaterThan(0)
    expect(future.every((path) => path.color === futureTrailColor())).toBe(true)
    expect(future.every((path) => path.opacity === FUTURE_TRAIL_OPACITY)).toBe(true)
    expect(future[0]?.color).not.toBe(trail.find((path) => path.kind === 'past')?.color)

    const futurePoints = flattenKind(trail, 'future')
    expect(futurePoints[0]).toEqual({
      lat: live.lat,
      lng: live.lng,
      altitudeKm: live.altitudeKm,
    })
    expect(futurePoints.length).toBeGreaterThan(periodMinutes * FUTURE_ORBIT_COUNT)
    const last = futurePoints[futurePoints.length - 1]
    if (!last) throw new Error('missing future endpoint')
    const ahead = propagateIssPosition(
      gp,
      new Date(epoch.getTime() + periodMinutes * FUTURE_ORBIT_COUNT * 60_000),
    )
    expect(last.lat).toBeCloseTo(ahead.lat, 6)
    expect(last.lng).toBeCloseTo(ahead.lng, 6)
  })

  it('covers about ten orbital periods of past ground track', () => {
    const pastPoints = flattenKind(trail, 'past')
    const oldest = pastPoints[0]
    if (!oldest) throw new Error('missing oldest past point')
    const expectedStart = propagateIssPosition(
      gp,
      new Date(epoch.getTime() - PAST_ORBIT_COUNT * periodMinutes * 60_000),
    )
    expect(oldest.lat).toBeCloseTo(expectedStart.lat, 6)
    expect(oldest.lng).toBeCloseTo(expectedStart.lng, 6)
    expect(pastPoints.length).toBeGreaterThan(PAST_ORBIT_COUNT * periodMinutes)
  })

  it('keeps every rendered segment continuous across the antimeridian', () => {
    let crossingTrail = trail
    for (let minute = 0; minute < 180; minute += 1) {
      const at = new Date(epoch.getTime() + minute * 60_000)
      crossingTrail = computeExtendedOrbitTrail(gp, at)
      const crossed = crossingTrail.some((path) =>
        path.points.some((point, index) => {
          const prev = path.points[index - 1]
          return Boolean(prev && Math.abs(point.lng) === 180)
        }),
      )
      if (crossed) break
    }

    expect(
      crossingTrail.some((path) => path.points.some((point) => Math.abs(point.lng) === 180)),
    ).toBe(true)

    for (const path of crossingTrail) {
      for (let index = 1; index < path.points.length; index += 1) {
        const prev = path.points[index - 1]
        const next = path.points[index]
        if (!prev || !next) throw new Error('missing trail point')
        expect(Math.abs(next.lng - prev.lng)).toBeLessThanOrEqual(180)
        expect(wrappedLngDelta(prev.lng, next.lng)).toBeLessThan(8)
        expect(Math.abs(next.lat - prev.lat)).toBeLessThan(5)
      }
    }
  })
})
