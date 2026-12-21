import { parseIssGpCsv, type IssGpData } from './celestrak.ts'
import { parseIssGpMeta, type IssGpMeta } from './issGpMeta.ts'

export const ISS_GP_REMOTE_CSV_URL =
  'https://marcelb-dev.github.io/orbital-view-data/iss-gp.csv'
export const ISS_GP_REMOTE_META_URL =
  'https://marcelb-dev.github.io/orbital-view-data/iss-gp-meta.json'
export const ISS_GP_REMOTE_TIMEOUT_MS = 8000

export type IssGpCatalogSource = 'remote' | 'local'

export interface IssGpCatalog {
  gp: IssGpData
  meta: IssGpMeta | null
  source: IssGpCatalogSource
}

export interface IssGpCatalogLoadOptions {
  timeoutMs?: number
  baseUrl?: string
}

export function localIssGpCsvUrl(baseUrl = import.meta.env.BASE_URL): string {
  return `${baseUrl}data/iss-gp.csv`
}

export function localIssGpMetaUrl(baseUrl = import.meta.env.BASE_URL): string {
  return `${baseUrl}data/iss-gp-meta.json`
}

async function fetchText(url: string, timeoutMs?: number): Promise<string> {
  const controller = timeoutMs === undefined ? undefined : new AbortController()
  const timer =
    controller === undefined
      ? undefined
      : setTimeout(() => {
          controller.abort()
        }, timeoutMs)

  try {
    const response = await fetch(url, controller ? { signal: controller.signal } : undefined)
    if (!response.ok) throw new Error(`ISS GP request failed: ${response.status}`)
    return await response.text()
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

async function loadMeta(url: string, timeoutMs?: number): Promise<IssGpMeta | null> {
  try {
    return parseIssGpMeta(await fetchText(url, timeoutMs))
  } catch {
    return null
  }
}

async function loadCatalogPair(
  csvUrl: string,
  metaUrl: string,
  source: IssGpCatalogSource,
  timeoutMs?: number,
): Promise<IssGpCatalog> {
  const [gp, meta] = await Promise.all([
    fetchText(csvUrl, timeoutMs).then(parseIssGpCsv),
    loadMeta(metaUrl, timeoutMs),
  ])
  return { gp, meta, source }
}

async function loadRemoteCatalog(timeoutMs: number): Promise<IssGpCatalog> {
  return loadCatalogPair(
    ISS_GP_REMOTE_CSV_URL,
    ISS_GP_REMOTE_META_URL,
    'remote',
    timeoutMs,
  )
}

async function loadLocalCatalog(baseUrl: string): Promise<IssGpCatalog> {
  return loadCatalogPair(localIssGpCsvUrl(baseUrl), localIssGpMetaUrl(baseUrl), 'local')
}

export async function fetchIssGpCatalog(
  options: IssGpCatalogLoadOptions = {},
): Promise<IssGpCatalog> {
  const timeoutMs = options.timeoutMs ?? ISS_GP_REMOTE_TIMEOUT_MS
  const baseUrl = options.baseUrl ?? import.meta.env.BASE_URL

  try {
    return await loadRemoteCatalog(timeoutMs)
  } catch {
    return loadLocalCatalog(baseUrl)
  }
}

let inflightCatalog: Promise<IssGpCatalog> | null = null

function sharedIssGpCatalog(): Promise<IssGpCatalog> {
  if (!inflightCatalog) {
    inflightCatalog = fetchIssGpCatalog().finally(() => {
      inflightCatalog = null
    })
  }
  return inflightCatalog
}

export async function fetchIssGp(): Promise<IssGpData> {
  return (await sharedIssGpCatalog()).gp
}

export async function fetchIssGpMeta(): Promise<IssGpMeta | null> {
  try {
    return (await sharedIssGpCatalog()).meta
  } catch {
    return null
  }
}
