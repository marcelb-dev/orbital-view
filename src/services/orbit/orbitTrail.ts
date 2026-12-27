import type { IssGpData } from '../celestrak.ts'
import { sampleIssGeodetic, type TrackPoint } from './orbitModel.ts'

/** Past revolutions drawn when the extended orbit trail is on. */
export const PAST_ORBIT_COUNT = 10
/** Future revolutions drawn ahead of the live position. */
export const FUTURE_ORBIT_COUNT = 1.5
export const ORBIT_TRAIL_STEP_MINUTES = 1
export const PAST_ORBIT_MIN_OPACITY = 0.16
export const PAST_ORBIT_MAX_OPACITY = 0.88
export const FUTURE_TRAIL_OPACITY = 0.95
export const DEFAULT_ORBIT_PATH_COLOR = '#d8fff6'
export const DEFAULT_ORBIT_PATH_STROKE = 2.5
export const PAST_ORBIT_STROKE = 1.7
export const FUTURE_TRAIL_STROKE = 2.3

const PAST_ORBIT_RGB = '216, 255, 246'
const FUTURE_TRAIL_RGB = '230, 177, 90'

export type OrbitTrailKind = 'past' | 'future'

export interface OrbitTrailPath {
  kind: OrbitTrailKind
  /** 0 is the oldest past orbit; future uses 0. */
  orbitIndex: number
  opacity: number
  color: string
  stroke: number
  points: TrackPoint[]
}

export function orbitPeriodMinutes(gp: IssGpData): number {
  return 1440 / gp.meanMotion
}

export function pastOrbitOpacity(orbitIndex: number, orbitCount = PAST_ORBIT_COUNT): number {
  if (orbitCount <= 1) return PAST_ORBIT_MAX_OPACITY
  const t = orbitIndex / (orbitCount - 1)
  return PAST_ORBIT_MIN_OPACITY + t * (PAST_ORBIT_MAX_OPACITY - PAST_ORBIT_MIN_OPACITY)
}

export function pastOrbitColor(opacity: number): string {
  return `rgba(${PAST_ORBIT_RGB}, ${opacity.toFixed(3)})`
}

export function futureTrailColor(opacity = FUTURE_TRAIL_OPACITY): string {
  return `rgba(${FUTURE_TRAIL_RGB}, ${opacity.toFixed(3)})`
}

function wrappedLngDelta(from: number, to: number): number {
  let delta = to - from
  if (delta > 180) delta -= 360
  if (delta < -180) delta += 360
  return delta
}

function interpolateCrossing(prev: TrackPoint, next: TrackPoint): {
  leave: TrackPoint
  enter: TrackPoint
} {
  const deltaLng = wrappedLngDelta(prev.lng, next.lng)
  const unwrappedNext = prev.lng + deltaLng
  const boundary = deltaLng >= 0 ? 180 : -180
  const span = unwrappedNext - prev.lng
  const t = span === 0 ? 0 : (boundary - prev.lng) / span
  const lat = prev.lat + (next.lat - prev.lat) * t
  const altitudeKm = prev.altitudeKm + (next.altitudeKm - prev.altitudeKm) * t
  return {
    leave: { lat, lng: boundary, altitudeKm },
    enter: { lat, lng: -boundary, altitudeKm },
  }
}

/**
 * Split a ground track wherever longitude jumps across ±180°.
 * Each returned segment stays on one side of the antimeridian so a renderer
 * cannot draw a chord across the globe.
 */
export function splitTrackAtAntimeridian(points: readonly TrackPoint[]): TrackPoint[][] {
  if (points.length === 0) return []

  const first = points[0]
  if (!first) return []

  const segments: TrackPoint[][] = []
  let current: TrackPoint[] = [first]

  for (let index = 1; index < points.length; index += 1) {
    const prev = points[index - 1]
    const next = points[index]
    if (!prev || !next) throw new Error('missing track point')

    if (Math.abs(next.lng - prev.lng) > 180) {
      const crossing = interpolateCrossing(prev, next)
      current.push(crossing.leave)
      if (current.length >= 2) segments.push(current)
      current = [crossing.enter, next]
    } else {
      current.push(next)
    }
  }

  if (current.length >= 2) segments.push(current)
  else if (current.length === 1 && segments.length === 0) segments.push(current)
  return segments
}

function sampleGroundTrack(
  gp: IssGpData,
  startMs: number,
  durationMinutes: number,
  stepMinutes: number,
): TrackPoint[] {
  const points: TrackPoint[] = []
  const stepMs = stepMinutes * 60_000
  const endMs = startMs + durationMinutes * 60_000
  for (let at = startMs; at < endMs; at += stepMs) {
    points.push(sampleIssGeodetic(gp, new Date(at)))
  }
  points.push(sampleIssGeodetic(gp, new Date(endMs)))
  return points
}

function pathsFromTrack(
  kind: OrbitTrailKind,
  orbitIndex: number,
  opacity: number,
  color: string,
  stroke: number,
  points: readonly TrackPoint[],
): OrbitTrailPath[] {
  return splitTrackAtAntimeridian(points).map((segment) => ({
    kind,
    orbitIndex,
    opacity,
    color,
    stroke,
    points: segment,
  }))
}

/**
 * Last `pastOrbitCount` Earth-fixed revolutions ending at `at`, plus a future
 * ground track. Oldest past orbits are faintest; the future path uses a
 * distinct colour.
 */
export function computeExtendedOrbitTrail(
  gp: IssGpData,
  at: Date,
  pastOrbitCount = PAST_ORBIT_COUNT,
  futureOrbitCount = FUTURE_ORBIT_COUNT,
  stepMinutes = ORBIT_TRAIL_STEP_MINUTES,
): OrbitTrailPath[] {
  const periodMinutes = orbitPeriodMinutes(gp)
  const periodMs = periodMinutes * 60_000
  const nowMs = at.getTime()
  const paths: OrbitTrailPath[] = []

  for (let orbitIndex = 0; orbitIndex < pastOrbitCount; orbitIndex += 1) {
    const startMs = nowMs - (pastOrbitCount - orbitIndex) * periodMs
    const opacity = pastOrbitOpacity(orbitIndex, pastOrbitCount)
    const points = sampleGroundTrack(gp, startMs, periodMinutes, stepMinutes)
    paths.push(
      ...pathsFromTrack(
        'past',
        orbitIndex,
        opacity,
        pastOrbitColor(opacity),
        PAST_ORBIT_STROKE,
        points,
      ),
    )
  }

  const futurePoints = sampleGroundTrack(
    gp,
    nowMs,
    periodMinutes * futureOrbitCount,
    stepMinutes,
  )
  paths.push(
    ...pathsFromTrack(
      'future',
      0,
      FUTURE_TRAIL_OPACITY,
      futureTrailColor(),
      FUTURE_TRAIL_STROKE,
      futurePoints,
    ),
  )

  return paths
}
