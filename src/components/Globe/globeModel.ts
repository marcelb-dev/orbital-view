import type { IssPosition, TrackPoint } from '../../services/orbit.ts'

export interface GlobeState {
  position: IssPosition | null
  /** One-orbit ground track, split where it crosses ±180° longitude. */
  track: readonly TrackPoint[][]
}
