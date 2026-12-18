import { useState } from 'react'
import { loadStarterMission } from '../../services/missionStatus.ts'
import type { MissionPhaseId, SatelliteTarget } from './missionModel.ts'

function phaseStatus(
  phaseId: MissionPhaseId,
  activePhaseId: MissionPhaseId,
): 'active' | 'upcoming' {
  return phaseId === activePhaseId ? 'active' : 'upcoming'
}

function formatTarget(target: SatelliteTarget): string {
  const catalog =
    target.noradId === null ? 'catalog pending' : `NORAD ${target.noradId}`
  return `${target.name} · ${catalog}`
}

export interface MissionPhaseView {
  id: MissionPhaseId
  label: string
  summary: string
  status: 'active' | 'upcoming'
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
    status: phaseStatus(phase.id, mission.activePhaseId),
  }))

  const activePhase = phases.find((phase) => phase.status === 'active')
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
