import type { IssPosition, TrackPoint } from '../../services/orbit.ts'
import type { IssMarker } from '../Objects/Iss/issModel.ts'

export interface GlobeState {
  position: IssPosition | null
  marker: IssMarker | null
  /** Instantaneous closed orbital ring at the current time. */
  track: readonly TrackPoint[][]
}
