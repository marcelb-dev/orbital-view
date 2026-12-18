import { useState } from 'react'
import { loadStarterMission } from '../../services/missionStatus.ts'
import type { MissionPhaseId, PhaseStatus, SatelliteTarget } from './missionModel.ts'

function formatTarget(target: SatelliteTarget): string {
  const catalog =
    target.noradId === null ? 'catalog pending' : `NORAD ${target.noradId}`
  return `${target.name} · ${catalog}`
}

export interface MissionPhaseView {
  id: MissionPhaseId
  label: string
  summary: string
  status: PhaseStatus
}

export interface MissionViewState {
  title: string
  targetLabel: string
  activePhase: MissionPhaseView
  phases: readonly MissionPhaseView[]
}

export function useMissionViewModel(): MissionViewState {
  const [mission] = useState(loadStarterMission)

  const phases = mission.phases.map((phase) => ({
    id: phase.id,
    label: phase.label,
    summary: phase.summary,
    status: phase.status,
  }))

  const activePhase = phases.find((phase) => phase.id === mission.activePhaseId)
  if (!activePhase) {
    throw new Error(`Unknown mission phase: ${mission.activePhaseId}`)
  }

  return {
    title: mission.title,
    targetLabel: formatTarget(mission.target),
    activePhase,
    phases,
  }
}
