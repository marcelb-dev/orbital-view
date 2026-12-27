import { describe, expect, it } from 'vitest'
import { parseIssGpCsv } from '../celestrak.ts'
import { issGpFixtureCsv } from '../issGpFixture.ts'
import { propagateIssPosition, type TrackPoint } from './orbitModel.ts'
import {
  FUTURE_ORBIT_COUNT,
  FUTURE_ORBIT_MAX_OPACITY,
  FUTURE_ORBIT_MIN_OPACITY,
  PAST_ORBIT_COUNT,
  PAST_ORBIT_MAX_OPACITY,
  PAST_ORBIT_MIN_OPACITY,
  computeExtendedOrbitTrail,
  futureOrbitOpacity,
  futureTrailColor,
  orbitPeriodMinutes,
  pastOrbitColor,
  pastOrbitOpacity,
  splitTrackAtAntimeridian,
} from './orbitTrail.ts'

// Ground-track geometry stays on this snapshot so a live GP refresh cannot move the samples.
const gp = parseIssGpCsv(issGpFixtureCsv)
const epoch = new Date(`${gp.epoch}Z`)
const COUNT_OPTIONS = [0, 1, 3, 6, 10] as const

function wrappedLngDelta(a: number, b: number): number {
  const delta = Math.abs(a - b)
  return Math.min(delta, 360 - delta)
}

function uniqueOrbitIndexes(
  paths: ReturnType<typeof computeExtendedOrbitTrail>,
  kind: 'past' | 'future',
) {
  return [...new Set(paths.filter((path) => path.kind === kind).map((path) => path.orbitIndex))]
}

function flattenKind(
  paths: ReturnType<typeof computeExtendedOrbitTrail>,
  kind: 'past' | 'future',
): TrackPoint[] {
  return paths.filter((path) => path.kind === kind).flatMap((path) => path.points)
}

function opacitiesFor(
  paths: ReturnType<typeof computeExtendedOrbitTrail>,
  kind: 'past' | 'future',
): number[] {
  return uniqueOrbitIndexes(paths, kind).map((orbitIndex) => {
    const path = paths.find((entry) => entry.kind === kind && entry.orbitIndex === orbitIndex)
    if (!path) throw new Error(`missing ${kind} orbit ${orbitIndex}`)
    return path.opacity
  })
}

describe('pastOrbitOpacity', () => {
  it('fades from the oldest orbit to the most recent', () => {
    expect(pastOrbitOpacity(0, 10)).toBeCloseTo(PAST_ORBIT_MIN_OPACITY, 6)
    expect(pastOrbitOpacity(9, 10)).toBeCloseTo(PAST_ORBIT_MAX_OPACITY, 6)
    for (let index = 1; index < 10; index += 1) {
      expect(pastOrbitOpacity(index, 10)).toBeGreaterThan(pastOrbitOpacity(index - 1, 10))
    }
  })

  it('keeps a single past orbit at full brightness', () => {
    expect(pastOrbitOpacity(0, 1)).toBeCloseTo(PAST_ORBIT_MAX_OPACITY, 6)
  })
})

describe('futureOrbitOpacity', () => {
  it('fades later future orbits while keeping the nearest pass brightest', () => {
    expect(futureOrbitOpacity(0, 10)).toBeCloseTo(FUTURE_ORBIT_MAX_OPACITY, 6)
    expect(futureOrbitOpacity(9, 10)).toBeCloseTo(FUTURE_ORBIT_MIN_OPACITY, 6)
    for (let index = 1; index < 10; index += 1) {
      expect(futureOrbitOpacity(index, 10)).toBeLessThan(futureOrbitOpacity(index - 1, 10))
    }
  })

  it('keeps a single future orbit at full brightness', () => {
    expect(futureOrbitOpacity(0, 1)).toBeCloseTo(FUTURE_ORBIT_MAX_OPACITY, 6)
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
  const live = propagateIssPosition(gp, epoch)
  const periodMinutes = orbitPeriodMinutes(gp)

  it('defaults to 3 past orbits and 1 future orbit', () => {
    const trail = computeExtendedOrbitTrail(gp, epoch)
    expect(uniqueOrbitIndexes(trail, 'past')).toEqual([0, 1, 2])
    expect(uniqueOrbitIndexes(trail, 'past')).toHaveLength(PAST_ORBIT_COUNT)
    expect(uniqueOrbitIndexes(trail, 'future')).toEqual([0])
    expect(uniqueOrbitIndexes(trail, 'future')).toHaveLength(FUTURE_ORBIT_COUNT)
  })

  it.each(COUNT_OPTIONS)('draws exactly %i past orbits when future is off', (pastCount) => {
    const trail = computeExtendedOrbitTrail(gp, epoch, pastCount, 0)
    expect(uniqueOrbitIndexes(trail, 'past')).toHaveLength(pastCount)
    expect(uniqueOrbitIndexes(trail, 'future')).toHaveLength(0)
    if (pastCount === 0) expect(trail).toEqual([])
  })

  it.each(COUNT_OPTIONS)('draws exactly %i future orbits when past is off', (futureCount) => {
    const trail = computeExtendedOrbitTrail(gp, epoch, 0, futureCount)
    expect(uniqueOrbitIndexes(trail, 'future')).toHaveLength(futureCount)
    expect(uniqueOrbitIndexes(trail, 'past')).toHaveLength(0)
    if (futureCount === 0) expect(trail).toEqual([])
  })

  it.each([
    [1, 1],
    [3, 1],
    [6, 3],
    [10, 10],
  ] as const)('draws %i past and %i future orbits together', (pastCount, futureCount) => {
    const trail = computeExtendedOrbitTrail(gp, epoch, pastCount, futureCount)
    expect(uniqueOrbitIndexes(trail, 'past')).toHaveLength(pastCount)
    expect(uniqueOrbitIndexes(trail, 'future')).toHaveLength(futureCount)
  })

  it('fails a short trail that drops orbits or the future segment', () => {
    const trail = computeExtendedOrbitTrail(gp, epoch, 3, 1)
    expect(uniqueOrbitIndexes(trail, 'past')).toHaveLength(3)
    expect(trail.some((path) => path.kind === 'future')).toBe(true)
  })

  it('orders past orbits from oldest to newest and fades older ones', () => {
    const trail = computeExtendedOrbitTrail(gp, epoch, 6, 0)
    const opacities = opacitiesFor(trail, 'past')
    expect(opacities[0]).toBeCloseTo(PAST_ORBIT_MIN_OPACITY, 6)
    expect(opacities[opacities.length - 1]).toBeCloseTo(PAST_ORBIT_MAX_OPACITY, 6)
    for (let index = 1; index < opacities.length; index += 1) {
      expect(opacities[index]!).toBeGreaterThan(opacities[index - 1]!)
    }
    expect(trail[0]?.color).toBe(pastOrbitColor(trail[0]!.opacity))
  })

  it('fades later future orbits and starts the nearest pass at the live station', () => {
    const trail = computeExtendedOrbitTrail(gp, epoch, 0, 6)
    const future = trail.filter((path) => path.kind === 'future')
    const opacities = opacitiesFor(trail, 'future')

    expect(future.length).toBeGreaterThan(0)
    expect(opacities[0]).toBeCloseTo(FUTURE_ORBIT_MAX_OPACITY, 6)
    expect(opacities[opacities.length - 1]).toBeCloseTo(FUTURE_ORBIT_MIN_OPACITY, 6)
    for (let index = 1; index < opacities.length; index += 1) {
      expect(opacities[index]!).toBeLessThan(opacities[index - 1]!)
    }
    expect(future[0]?.color).toBe(futureTrailColor(future[0]!.opacity))
    expect(future[0]?.color).not.toBe(pastOrbitColor(PAST_ORBIT_MAX_OPACITY))

    const futurePoints = flattenKind(trail, 'future')
    expect(futurePoints[0]).toEqual({
      lat: live.lat,
      lng: live.lng,
      altitudeKm: live.altitudeKm,
    })
    expect(futurePoints.length).toBeGreaterThan(periodMinutes * 6)
    const last = futurePoints[futurePoints.length - 1]
    if (!last) throw new Error('missing future endpoint')
    const ahead = propagateIssPosition(gp, new Date(epoch.getTime() + periodMinutes * 6 * 60_000))
    expect(last.lat).toBeCloseTo(ahead.lat, 6)
    expect(last.lng).toBeCloseTo(ahead.lng, 6)
  })

  it('covers the requested number of past orbital periods', () => {
    const trail = computeExtendedOrbitTrail(gp, epoch, 3, 0)
    const pastPoints = flattenKind(trail, 'past')
    const oldest = pastPoints[0]
    if (!oldest) throw new Error('missing oldest past point')
    const expectedStart = propagateIssPosition(
      gp,
      new Date(epoch.getTime() - 3 * periodMinutes * 60_000),
    )
    expect(oldest.lat).toBeCloseTo(expectedStart.lat, 6)
    expect(oldest.lng).toBeCloseTo(expectedStart.lng, 6)
    expect(pastPoints.length).toBeGreaterThan(3 * periodMinutes)
  })

  it('keeps every rendered segment continuous across the antimeridian', () => {
    let crossingTrail = computeExtendedOrbitTrail(gp, epoch, 3, 1)
    for (let minute = 0; minute < 180; minute += 1) {
      const at = new Date(epoch.getTime() + minute * 60_000)
      crossingTrail = computeExtendedOrbitTrail(gp, at, 3, 1)
      const crossed = crossingTrail.some((path) =>
        path.points.some((point) => Math.abs(point.lng) === 180),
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
