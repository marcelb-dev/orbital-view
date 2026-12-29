import { parseIssGpCsv, type IssGpData } from './celestrak.ts'
import {
  ISS_GP_REMOTE_CSV_URL,
  ISS_GP_REMOTE_META_URL,
  ISS_GP_REMOTE_TIMEOUT_MS,
} from './issGpCatalog.ts'
import { parseIssGpMeta, type IssGpMeta } from './issGpMeta.ts'

export const ISS_GP_REFRESH_INTERVAL_MS = 10 * 60 * 1000

export interface LoadedIssGpCatalog {
  gp: IssGpData | null
  meta: IssGpMeta | null
}

export interface IssGpRefreshResult {
  gp: IssGpData
  meta: IssGpMeta
}

function epochToMs(epochIso: string): number {
  const trimmed = epochIso.trim()
  const iso = /Z|[+-]\d{2}:\d{2}$/.test(trimmed) ? trimmed : `${trimmed}Z`
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) throw new Error(`Invalid epoch: ${epochIso}`)
  return ms
}

function syncedAtToMs(syncedAt: string): number {
  const ms = Date.parse(syncedAt.trim())
  if (Number.isNaN(ms)) throw new Error(`Invalid syncedAt: ${syncedAt}`)
  return ms
}

export function isNewerIssGpMeta(
  loaded: IssGpMeta | null,
  incoming: IssGpMeta,
): boolean {
  if (!loaded) return true
  return syncedAtToMs(incoming.syncedAt) > syncedAtToMs(loaded.syncedAt)
}

export function isNewerIssGpEpoch(loaded: IssGpData | null, incoming: IssGpData): boolean {
  if (!loaded) return true
  return epochToMs(incoming.epoch) > epochToMs(loaded.epoch)
}

async function fetchRemoteText(url: string, timeoutMs: number): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort()
  }, timeoutMs)

  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) throw new Error(`ISS GP request failed: ${response.status}`)
    return await response.text()
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchRemoteIssGpMeta(
  timeoutMs = ISS_GP_REMOTE_TIMEOUT_MS,
): Promise<IssGpMeta> {
  return parseIssGpMeta(await fetchRemoteText(ISS_GP_REMOTE_META_URL, timeoutMs))
}

export async function fetchRemoteIssGpCsv(
  timeoutMs = ISS_GP_REMOTE_TIMEOUT_MS,
): Promise<IssGpData> {
  return parseIssGpCsv(await fetchRemoteText(ISS_GP_REMOTE_CSV_URL, timeoutMs))
}

export async function refreshIssGpCatalogIfNewer(
  loaded: LoadedIssGpCatalog,
  timeoutMs = ISS_GP_REMOTE_TIMEOUT_MS,
): Promise<IssGpRefreshResult | null> {
  const meta = await fetchRemoteIssGpMeta(timeoutMs)
  const metaIsNewer = isNewerIssGpMeta(loaded.meta, meta)
  if (!metaIsNewer && loaded.gp) return null

  const gp = await fetchRemoteIssGpCsv(timeoutMs)
  if (loaded.gp && !isNewerIssGpEpoch(loaded.gp, gp) && !metaIsNewer) return null
  if (loaded.gp && epochToMs(gp.epoch) < epochToMs(loaded.gp.epoch)) return null

  return { gp, meta }
}
