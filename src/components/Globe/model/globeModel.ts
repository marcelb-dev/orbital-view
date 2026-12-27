import type { IssPosition, TrackPoint } from '../../../services/orbit/orbitModel.ts'
import {
  DEFAULT_ORBIT_PATH_COLOR,
  DEFAULT_ORBIT_PATH_STROKE,
  type OrbitTrailPath,
} from '../../../services/orbit/orbitTrail.ts'

export const EARTH_RADIUS_KM = 6371

export interface GlobeMarker {
  lat: number
  lng: number
  alt: number
}

export interface GlobePath {
  points: readonly TrackPoint[]
  color: string
  stroke: number
}

export interface GlobeState {
  position: IssPosition | null
  marker: GlobeMarker | null
  /** Instantaneous closed orbital ring, or the extended past/future trail. */
  track: readonly GlobePath[]
}

/** Live ISS speed as km/h, with km/s kept as a reference. */
export function formatIssSpeed(velocityKmS: number): string {
  const kmh = Math.round(velocityKmS * 3600).toLocaleString('en-US')
  return `${kmh} km/h (${velocityKmS.toFixed(2)} km/s)`
}

export function issMarkerFromPosition(position: IssPosition): GlobeMarker {
  return {
    lat: position.lat,
    lng: position.lng,
    alt: position.altitudeKm / EARTH_RADIUS_KM,
  }
}

export function defaultOrbitPath(points: readonly TrackPoint[]): GlobePath {
  return {
    points,
    color: DEFAULT_ORBIT_PATH_COLOR,
    stroke: DEFAULT_ORBIT_PATH_STROKE,
  }
}

export function globePathsFromTrail(trail: readonly OrbitTrailPath[]): GlobePath[] {
  return trail.map((path) => ({
    points: path.points,
    color: path.color,
    stroke: path.stroke,
  }))
}
