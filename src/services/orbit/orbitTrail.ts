import type { IssGpData } from '../celestrak.ts'
import { sampleIssGeodetic, type TrackPoint } from './orbitModel.ts'

/** Default past revolutions when the orbit trail is first turned on. */
export const PAST_ORBIT_COUNT = 3
/** Default future revolutions when the orbit trail is first turned on. */
export const FUTURE_ORBIT_COUNT = 1
export const ORBIT_TRAIL_STEP_MINUTES = 1
export const PAST_ORBIT_MIN_OPACITY = 0.16
export const PAST_ORBIT_MAX_OPACITY = 0.88
export const FUTURE_ORBIT_MIN_OPACITY = 0.28
export const FUTURE_ORBIT_MAX_OPACITY = 0.95
export const DEFAULT_ORBIT_PATH_COLOR = '#d8fff6'
export const DEFAULT_ORBIT_PATH_STROKE = 2.5
export const PAST_ORBIT_STROKE = 1.7
export const FUTURE_TRAIL_STROKE = 2.3

const PAST_ORBIT_RGB = '216, 255, 246'
const FUTURE_TRAIL_RGB = '230, 177, 90'

export type OrbitTrailKind = 'past' | 'future'

export interface OrbitTrailPath {
  kind: OrbitTrailKind
  /** Past: 0 is the oldest orbit. Future: 0 is the nearest upcoming orbit. */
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

export function futureOrbitOpacity(orbitIndex: number, orbitCount = FUTURE_ORBIT_COUNT): number {
  if (orbitCount <= 1) return FUTURE_ORBIT_MAX_OPACITY
  const t = orbitIndex / (orbitCount - 1)
  return FUTURE_ORBIT_MAX_OPACITY - t * (FUTURE_ORBIT_MAX_OPACITY - FUTURE_ORBIT_MIN_OPACITY)
}

export function pastOrbitColor(opacity: number): string {
  return `rgba(${PAST_ORBIT_RGB}, ${opacity.toFixed(3)})`
}

export function futureTrailColor(opacity = FUTURE_ORBIT_MAX_OPACITY): string {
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

function clampOrbitCount(count: number): number {
  if (!Number.isFinite(count) || count <= 0) return 0
  return Math.floor(count)
}

/**
 * Earth-fixed past and future revolutions around `at`.
 * Oldest past orbits and later future orbits fade by opacity.
 * A zero count omits that side of the trail.
 */
export function computeExtendedOrbitTrail(
  gp: IssGpData,
  at: Date,
  pastOrbitCount = PAST_ORBIT_COUNT,
  futureOrbitCount = FUTURE_ORBIT_COUNT,
  stepMinutes = ORBIT_TRAIL_STEP_MINUTES,
): OrbitTrailPath[] {
  const pastCount = clampOrbitCount(pastOrbitCount)
  const futureCount = clampOrbitCount(futureOrbitCount)
  const periodMinutes = orbitPeriodMinutes(gp)
  const periodMs = periodMinutes * 60_000
  const nowMs = at.getTime()
  const paths: OrbitTrailPath[] = []

  for (let orbitIndex = 0; orbitIndex < pastCount; orbitIndex += 1) {
    const startMs = nowMs - (pastCount - orbitIndex) * periodMs
    const opacity = pastOrbitOpacity(orbitIndex, pastCount)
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

  for (let orbitIndex = 0; orbitIndex < futureCount; orbitIndex += 1) {
    const startMs = nowMs + orbitIndex * periodMs
    const opacity = futureOrbitOpacity(orbitIndex, futureCount)
    const points = sampleGroundTrack(gp, startMs, periodMinutes, stepMinutes)
    paths.push(
      ...pathsFromTrack(
        'future',
        orbitIndex,
        opacity,
        futureTrailColor(opacity),
        FUTURE_TRAIL_STROKE,
        points,
      ),
    )
  }

  return paths
}
