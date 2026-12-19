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

/** Compact age from the existing element-age hours, using minutes, hours, or days. */
export function formatSyncAge(ageHours: number): string {
  const safeHours = Number.isFinite(ageHours) ? Math.max(0, ageHours) : 0

  if (safeHours < 1) {
    return `Orbit data: ${Math.round(safeHours * MINUTES_PER_HOUR)}m old`
  }
  if (safeHours < HOURS_PER_DAY) {
    return `Orbit data: ${safeHours.toFixed(1)}h old`
  }
  return `Orbit data: ${(safeHours / HOURS_PER_DAY).toFixed(1)}d old`
}
