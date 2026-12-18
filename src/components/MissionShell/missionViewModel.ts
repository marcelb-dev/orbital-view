import { useEffect, useState } from 'react'
import {
  fetchIssGp,
  getElementAgeHours,
  getSyncFreshness,
  type IssGpData,
} from '../../services/celestrak.ts'
import { loadStarterMission } from '../../services/missionStatus.ts'
import type { MissionPhaseId, PhaseStatus, SatelliteTarget } from './missionModel.ts'

const FRESHNESS_LABEL = { fresh: 'Fresh', aging: 'Aging', stale: 'Stale' } as const

function formatTarget(target: SatelliteTarget): string {
  const catalog = target.noradId === null ? 'catalog pending' : `NORAD ${target.noradId}`
  return `${target.name} · ${catalog}`
}

export interface MissionPhaseView {
  id: MissionPhaseId
  label: string
  summary: string
  status: PhaseStatus
}

export type CatalogSyncView =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready'
      identity: string
      epochUtc: string
      ageLabel: string
      freshness: string
      elements: string
    }

export interface MissionViewState {
  title: string
  targetLabel: string
  activePhase: MissionPhaseView
  phases: readonly MissionPhaseView[]
  catalog: CatalogSyncView
  gp: IssGpData | null
}

function readyCatalog(iss: IssGpData): CatalogSyncView {
  const ageHours = getElementAgeHours(iss.epoch)
  return {
    kind: 'ready',
    identity: `${iss.objectName} · NORAD ${iss.noradCatId}`,
    epochUtc: `${iss.epoch} UTC`,
    ageLabel: `${ageHours.toFixed(1)} h`,
    freshness: FRESHNESS_LABEL[getSyncFreshness(ageHours)],
    elements: [
      `Mean motion ${iss.meanMotion.toFixed(4)} revs/day`,
      `Inclination ${iss.inclination.toFixed(4)}°`,
      `Eccentricity ${iss.eccentricity.toFixed(8)}`,
      `Rev ${iss.revAtEpoch}`,
    ].join(' · '),
  }
}

export function useMissionViewModel(
  loadGp: () => Promise<IssGpData> = fetchIssGp,
): MissionViewState {
  const [mission] = useState(loadStarterMission)
  const [catalog, setCatalog] = useState<CatalogSyncView>({ kind: 'loading' })
  const [gp, setGp] = useState<IssGpData | null>(null)

  useEffect(() => {
    let cancelled = false
    loadGp()
      .then((iss) => {
        if (cancelled) return
        setCatalog(readyCatalog(iss))
        setGp(iss)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'Catalog sync failed'
        setCatalog({ kind: 'error', message })
      })
    return () => {
      cancelled = true
    }
  }, [loadGp])

  const phases = mission.phases.map((phase) => ({
    id: phase.id,
    label: phase.label,
    summary: phase.summary,
    status: phase.status,
  }))
  const activePhase = phases.find((phase) => phase.id === mission.activePhaseId)
  if (!activePhase) throw new Error(`Unknown mission phase: ${mission.activePhaseId}`)

  return {
    title: mission.title,
    targetLabel: formatTarget(mission.target),
    activePhase,
    phases,
    catalog,
    gp,
  }
}
