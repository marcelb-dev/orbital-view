const MINUTES_PER_DAY = 1440
const MINUTES_PER_HOUR = 60
const HOURS_PER_DAY = 24

const ORBIT_UNAVAILABLE = 'ISS orbit: unavailable'

/** Plain-English ISS period from CelesTrak MEAN_MOTION (revs/day). */
export function formatIssOrbitSummary(meanMotion: number): string {
  if (!Number.isFinite(meanMotion) || meanMotion <= 0) return ORBIT_UNAVAILABLE

  const periodMinutes = Math.round(MINUTES_PER_DAY / meanMotion)
  if (!Number.isFinite(periodMinutes) || periodMinutes <= 0) return ORBIT_UNAVAILABLE

  return `ISS orbit: ~${periodMinutes} min (~${meanMotion.toFixed(1)}/day)`
}

function formatCompactAge(ageHours: number): string {
  const safeHours = Number.isFinite(ageHours) ? Math.max(0, ageHours) : 0

  if (safeHours < 1) {
    return `${Math.round(safeHours * MINUTES_PER_HOUR)}m`
  }
  if (safeHours < HOURS_PER_DAY) {
    return `${safeHours.toFixed(1)}h`
  }
  return `${(safeHours / HOURS_PER_DAY).toFixed(1)}d`
}

/** Compact age from the existing element-age hours, using minutes, hours, or days. */
export function formatSyncAge(ageHours: number): string {
  return `CelesTrak data: ${formatCompactAge(ageHours)} old`
}

/** Compact relative age of our last catalog refresh, using the same units as CelesTrak age. */
export function formatRefreshAge(ageHours: number): string {
  return `Last refresh: ${formatCompactAge(ageHours)} ago`
}
