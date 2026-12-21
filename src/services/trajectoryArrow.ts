import type { IssGpData } from './celestrak.ts'
import { sampleIssGeodetic } from './orbit/orbitModel.ts'

/** Earth radius used by globe.gl; altitude is stored in kilometres. */
export const GLOBE_RADIUS = 100
export const EARTH_RADIUS_KM = 6371

/** Start of the directional pulse, just ahead of the station. */
export const TRAJECTORY_PULSE_START_MINUTES = 0.4
/** End of the directional pulse, still close to the ISS. */
export const TRAJECTORY_PULSE_END_MINUTES = 1.5
/** Matches the ISS position-ping repeat period. */
export const TRAJECTORY_PULSE_PERIOD_MS = 2600
export const TRAJECTORY_PULSE_FADE_IN = 0.15
export const TRAJECTORY_PULSE_FADE_OUT = 0.45
export const TRAJECTORY_PULSE_PEAK_OPACITY = 0.9
export const TRAJECTORY_PULSE_REDUCED_OPACITY = 0.55
/** Mid-travel lead used by reduced-motion fallback and default pose samples. */
export const TRAJECTORY_LEAD_MINUTES =
  (TRAJECTORY_PULSE_START_MINUTES + TRAJECTORY_PULSE_END_MINUTES) / 2
/** Seconds between the arrow sample and the next SGP4 point used for the tangent. */
export const TRAJECTORY_TANGENT_STEP_SECONDS = 20

export interface TrajectoryPulsePhase {
  progress: number
  leadMinutes: number
  opacity: number
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** Map elapsed pulse time onto forward travel and ping-like fade in/out. */
export function trajectoryPulsePhase(elapsedMs: number, reducedMotion = false): TrajectoryPulsePhase {
  if (reducedMotion) {
    const progress = 0.5
    return {
      progress,
      leadMinutes:
        TRAJECTORY_PULSE_START_MINUTES +
        (TRAJECTORY_PULSE_END_MINUTES - TRAJECTORY_PULSE_START_MINUTES) * progress,
      opacity: TRAJECTORY_PULSE_REDUCED_OPACITY,
    }
  }

  const period = TRAJECTORY_PULSE_PERIOD_MS
  const wrapped = ((elapsedMs % period) + period) % period
  const progress = wrapped / period
  const leadMinutes =
    TRAJECTORY_PULSE_START_MINUTES +
    (TRAJECTORY_PULSE_END_MINUTES - TRAJECTORY_PULSE_START_MINUTES) * progress

  let opacity = TRAJECTORY_PULSE_PEAK_OPACITY
  if (progress < TRAJECTORY_PULSE_FADE_IN) {
    opacity = TRAJECTORY_PULSE_PEAK_OPACITY * (progress / TRAJECTORY_PULSE_FADE_IN)
  } else if (progress >= 1 - TRAJECTORY_PULSE_FADE_OUT) {
    const fade = (progress - (1 - TRAJECTORY_PULSE_FADE_OUT)) / TRAJECTORY_PULSE_FADE_OUT
    opacity = TRAJECTORY_PULSE_PEAK_OPACITY * (1 - fade)
  }

  return { progress, leadMinutes, opacity: clamp01(opacity) }
}

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface TrajectoryArrowPose {
  lat: number
  lng: number
  altitudeKm: number
  position: Vec3
  issPosition: Vec3
  forward: Vec3
  up: Vec3
  right: Vec3
}

export function geodeticToGlobeCartesian(lat: number, lng: number, altitudeKm: number): Vec3 {
  const relAltitude = altitudeKm / EARTH_RADIUS_KM
  const phi = ((90 - lat) * Math.PI) / 180
  const theta = ((90 - lng) * Math.PI) / 180
  const radius = GLOBE_RADIUS * (1 + relAltitude)
  const phiSin = Math.sin(phi)
  return {
    x: radius * phiSin * Math.cos(theta),
    y: radius * Math.cos(phi),
    z: radius * phiSin * Math.sin(theta),
  }
}

export function vecLength(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z)
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }
}

export function vecNormalize(v: Vec3): Vec3 {
  const length = vecLength(v)
  if (length === 0) throw new Error('cannot normalize a zero vector')
  return { x: v.x / length, y: v.y / length, z: v.z / length }
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

function cartesianAt(
  gp: IssGpData,
  at: Date,
  frameAt: Date,
): { point: ReturnType<typeof sampleIssGeodetic>; position: Vec3 } {
  const point = sampleIssGeodetic(gp, at, frameAt)
  return {
    point,
    position: geodeticToGlobeCartesian(point.lat, point.lng, point.altitudeKm),
  }
}

/**
 * Pose of a direction chevron ahead of the ISS on the instantaneous SGP4 ring.
 * Forward is the 3D tangent from two later samples, so ±180° crossings stay continuous.
 */
export function computeTrajectoryArrowPose(
  gp: IssGpData,
  at: Date,
  leadMinutes = TRAJECTORY_LEAD_MINUTES,
): TrajectoryArrowPose {
  const leadAt = new Date(at.getTime() + leadMinutes * 60_000)
  const tangentAt = new Date(leadAt.getTime() + TRAJECTORY_TANGENT_STEP_SECONDS * 1000)
  const iss = cartesianAt(gp, at, at)
  const arrow = cartesianAt(gp, leadAt, at)
  const ahead = cartesianAt(gp, tangentAt, at)

  const up = vecNormalize(arrow.position)
  const rawForward = vecSub(ahead.position, arrow.position)
  const tangent = vecSub(rawForward, {
    x: up.x * vecDot(rawForward, up),
    y: up.y * vecDot(rawForward, up),
    z: up.z * vecDot(rawForward, up),
  })
  const forward = vecNormalize(tangent)
  const right = vecNormalize(vecCross(forward, up))
  const orthonormalUp = vecNormalize(vecCross(right, forward))

  return {
    lat: arrow.point.lat,
    lng: arrow.point.lng,
    altitudeKm: arrow.point.altitudeKm,
    position: arrow.position,
    issPosition: iss.position,
    forward,
    up: orthonormalUp,
    right,
  }
}
