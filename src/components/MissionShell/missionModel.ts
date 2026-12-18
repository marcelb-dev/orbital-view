export interface SatelliteTarget {
  name: string
  noradId: number | null
}

export type MissionPhaseId =
  | 'scaffold'
  | 'catalog'
  | 'propagation'
  | 'globe'
  | 'hud'

export interface MissionPhase {
  id: MissionPhaseId
  label: string
  summary: string
}

export interface MissionStatus {
  title: string
  activePhaseId: MissionPhaseId
  target: SatelliteTarget
  phases: readonly MissionPhase[]
}
