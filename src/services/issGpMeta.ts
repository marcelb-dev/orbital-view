export interface IssGpMeta {
  syncedAt: string
}

function syncedAtToMs(syncedAt: string): number {
  const trimmed = syncedAt.trim()
  const ms = Date.parse(trimmed)
  if (Number.isNaN(ms)) throw new Error(`Invalid syncedAt: ${syncedAt}`)
  return ms
}

export function parseIssGpMeta(raw: string): IssGpMeta {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch {
    throw new Error('ISS GP metadata is invalid JSON')
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('ISS GP metadata is missing syncedAt')
  }

  const syncedAt = (parsed as { syncedAt?: unknown }).syncedAt
  if (typeof syncedAt !== 'string' || syncedAt.trim() === '') {
    throw new Error('ISS GP metadata is missing syncedAt')
  }

  syncedAtToMs(syncedAt)
  return { syncedAt: syncedAt.trim() }
}

export function getRefreshAgeHours(syncedAt: string, now = new Date()): number {
  return (now.getTime() - syncedAtToMs(syncedAt)) / (60 * 60 * 1000)
}

export async function fetchIssGpMeta(): Promise<IssGpMeta | null> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/iss-gp-meta.json`)
    if (!response.ok) return null
    return parseIssGpMeta(await response.text())
  } catch {
    return null
  }
}
