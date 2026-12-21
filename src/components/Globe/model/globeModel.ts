import type { IssPosition, TrackPoint } from '../../../services/orbit/orbitModel.ts'

export const EARTH_RADIUS_KM = 6371

export interface GlobeMarker {
  lat: number
  lng: number
  alt: number
}

export interface GlobeState {
  position: IssPosition | null
  marker: GlobeMarker | null
  /** Instantaneous closed orbital ring at the current time. */
  track: readonly TrackPoint[][]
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
