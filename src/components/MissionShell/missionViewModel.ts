import { useEffect, useState } from 'react'
import {
  fetchIssGp,
  getElementAgeHours,
  getSyncFreshness,
  type IssGpData,
} from '../../services/celestrak.ts'
import { formatIssOrbitSummary, formatSyncAge } from '../Hud/catalogSyncFormat.ts'
import { missionTarget, missionTitle, type SatelliteTarget } from './missionModel.ts'

const FRESHNESS_LABEL = { fresh: 'Current', aging: 'Aging', stale: 'Stale' } as const

function formatTarget(target: SatelliteTarget): string {
  const catalog = target.noradId === null ? 'catalog pending' : `NORAD ${target.noradId}`
  return `${target.name} · ${catalog}`
}

export type CatalogSyncView =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ready'
      ageLabel: string
      freshness: string
      orbitSummary: string
    }

export interface MissionViewState {
  title: string
  targetLabel: string
  objectLabel: string
  fullName: string
  catalog: CatalogSyncView
  gp: IssGpData | null
}

function readyCatalog(iss: IssGpData): CatalogSyncView {
  const ageHours = getElementAgeHours(iss.epoch)
  return {
    kind: 'ready',
    ageLabel: formatSyncAge(ageHours),
    freshness: FRESHNESS_LABEL[getSyncFreshness(ageHours)],
    orbitSummary: formatIssOrbitSummary(iss.meanMotion),
  }
}

export function useMissionViewModel(
  loadGp: () => Promise<IssGpData> = fetchIssGp,
): MissionViewState {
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

  return {
    title: missionTitle,
    targetLabel: formatTarget(missionTarget),
    objectLabel: missionTarget.label,
    fullName: missionTarget.fullName,
    catalog,
    gp,
  }
}
