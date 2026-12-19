import type { IssPosition, TrackPoint } from '../../services/orbit.ts'
import type { IssMarker } from '../Objects/Iss/issModel.ts'

export interface GlobeState {
  position: IssPosition | null
  marker: IssMarker | null
  /** One-orbit ground track, split where it crosses ±180° longitude. */
  track: readonly TrackPoint[][]
}
