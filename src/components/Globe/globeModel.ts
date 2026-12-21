import type { IssPosition, TrackPoint } from '../../services/orbit/orbitModel.ts'
import type { IssMarker } from '../Objects/Iss/issModel.ts'

export interface GlobeState {
  position: IssPosition | null
  marker: IssMarker | null
  /** Instantaneous closed orbital ring at the current time. */
  track: readonly TrackPoint[][]
}

/** Live ISS speed as km/h, with km/s kept as a reference. */
export function formatIssSpeed(velocityKmS: number): string {
  const kmh = Math.round(velocityKmS * 3600).toLocaleString('en-US')
  return `${kmh} km/h (${velocityKmS.toFixed(2)} km/s)`
}
