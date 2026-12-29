import { useEffect, useRef, useState } from 'react'
import {
  getElementAgeHours,
  getSyncFreshness,
  type IssGpData,
} from '../../../services/celestrak.ts'
import { fetchIssGp, fetchIssGpMeta } from '../../../services/issGpCatalog.ts'
import { getRefreshAgeHours, type IssGpMeta } from '../../../services/issGpMeta.ts'
import {
  refreshIssGpCatalogIfNewer,
  type LoadedIssGpCatalog,
  type IssGpRefreshResult,
} from '../../../services/issGpRefresh.ts'
import {
  formatIssOrbitSummary,
  formatRefreshAge,
  formatSyncAge,
} from '../../Hud/model/catalogSyncFormat.ts'
import { missionTarget, missionTitle, type SatelliteTarget } from '../model/missionModel.ts'
import { startIssGpRefreshLoop } from './issGpRefreshLoop.ts'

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
      refreshLabel: string | null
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

function readyCatalog(iss: IssGpData, meta: IssGpMeta | null): CatalogSyncView {
  const ageHours = getElementAgeHours(iss.epoch)
  let refreshLabel: string | null = null
  if (meta) {
    try {
      refreshLabel = formatRefreshAge(getRefreshAgeHours(meta.syncedAt))
    } catch {
      refreshLabel = null
    }
  }

  return {
    kind: 'ready',
    ageLabel: formatSyncAge(ageHours),
    refreshLabel,
    freshness: FRESHNESS_LABEL[getSyncFreshness(ageHours)],
    orbitSummary: formatIssOrbitSummary(iss.meanMotion),
  }
}

async function loadRefreshMeta(
  loadMeta: () => Promise<IssGpMeta | null>,
): Promise<IssGpMeta | null> {
  try {
    return await loadMeta()
  } catch {
    return null
  }
}

export type RefreshIssGpCatalog = (
  loaded: LoadedIssGpCatalog,
) => Promise<IssGpRefreshResult | null>

export function useMissionViewModel(
  loadGp: () => Promise<IssGpData> = fetchIssGp,
  loadMeta: () => Promise<IssGpMeta | null> = fetchIssGpMeta,
  refreshCatalog: RefreshIssGpCatalog = refreshIssGpCatalogIfNewer,
): MissionViewState {
  const [catalog, setCatalog] = useState<CatalogSyncView>({ kind: 'loading' })
  const [gp, setGp] = useState<IssGpData | null>(null)
  const loadedRef = useRef<LoadedIssGpCatalog>({ gp: null, meta: null })
  const loadGpRef = useRef(loadGp)
  const loadMetaRef = useRef(loadMeta)
  const refreshCatalogRef = useRef(refreshCatalog)

  useEffect(() => {
    let cancelled = false
    let stopRefresh: (() => void) | undefined

    Promise.all([loadGpRef.current(), loadRefreshMeta(loadMetaRef.current)])
      .then(([iss, meta]) => {
        if (cancelled) return
        loadedRef.current = { gp: iss, meta }
        setCatalog(readyCatalog(iss, meta))
        setGp(iss)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'Catalog sync failed'
        setCatalog({ kind: 'error', message })
      })
      .finally(() => {
        if (cancelled) return
        stopRefresh = startIssGpRefreshLoop({
          check: async () => {
            try {
              const next = await refreshCatalogRef.current(loadedRef.current)
              if (cancelled || !next) return
              loadedRef.current = { gp: next.gp, meta: next.meta }
              setGp(next.gp)
              setCatalog(readyCatalog(next.gp, next.meta))
            } catch (error: unknown) {
              console.warn('Could not refresh ISS catalog data.', error)
            }
          },
        })
      })

    return () => {
      cancelled = true
      stopRefresh?.()
    }
  }, [])

  return {
    title: missionTitle,
    targetLabel: formatTarget(missionTarget),
    objectLabel: missionTarget.label,
    fullName: missionTarget.fullName,
    catalog,
    gp,
  }
}
