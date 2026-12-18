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

export type PhaseStatus = 'complete' | 'active' | 'upcoming'

export interface MissionPhase {
  id: MissionPhaseId
  label: string
  summary: string
  status: PhaseStatus
}

export interface MissionStatus {
  title: string
  activePhaseId: MissionPhaseId
  target: SatelliteTarget
  phases: readonly MissionPhase[]
}
