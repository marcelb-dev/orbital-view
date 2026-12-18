import {
  classifySyncFreshness,
  computeElementAgeHours,
  type SatelliteGpRecord,
  type SyncFreshness,
} from '../../services/celestrakParser.ts'

export const CATALOG_SYNC_CADENCE = 'CelesTrak GP · 6h sync'

const FRESHNESS_LABEL = {
  fresh: 'Fresh',
  aging: 'Aging',
  stale: 'Stale',
} as const

export interface CatalogParameter {
  label: string
  value: string
}

export interface CatalogReady {
  identity: string
  epochUtc: string
  ageLabel: string
  freshness: SyncFreshness
  freshnessLabel: (typeof FRESHNESS_LABEL)[SyncFreshness]
  cadence: string
  parameters: readonly CatalogParameter[]
}

export type CatalogStatusState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | ({ kind: 'ready' } & CatalogReady)

function formatAge(ageHours: number): string {
  const rounded = Math.round(ageHours * 10) / 10
  const hours = Object.is(rounded, -0) ? '0.0' : rounded.toFixed(1)
  return `${hours} h since epoch`
}

function formatRev(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(4)
}

export function toCatalogReady(record: SatelliteGpRecord, nowMs: number): CatalogReady {
  const ageHours = computeElementAgeHours(record.epoch, nowMs)
  const freshness = classifySyncFreshness(ageHours)
  const epochUtc = /(?:Z|[+-]\d{2}:\d{2})$/i.test(record.epoch)
    ? record.epoch
    : `${record.epoch} UTC`

  return {
    identity: `${record.objectName} · NORAD ${record.noradCatId}`,
    epochUtc,
    ageLabel: formatAge(ageHours),
    freshness,
    freshnessLabel: FRESHNESS_LABEL[freshness],
    cadence: CATALOG_SYNC_CADENCE,
    parameters: [
      { label: 'Mean motion', value: `${record.meanMotion.toFixed(8)} revs/day` },
      { label: 'Inclination', value: `${record.inclination.toFixed(4)}°` },
      { label: 'Eccentricity', value: record.eccentricity.toFixed(8) },
      { label: 'Rev at epoch', value: formatRev(record.revAtEpoch) },
    ],
  }
}
