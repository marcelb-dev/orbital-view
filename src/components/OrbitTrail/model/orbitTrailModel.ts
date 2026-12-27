export const ORBIT_TRAIL_LABEL = 'Orbit trail'
export const ORBIT_TRAIL_TOOLTIP = 'Show past orbits and the upcoming path'
export const ORBIT_TRAIL_SETTINGS_LABEL = 'Orbit trail settings'
export const DEFAULT_ORBIT_TRAIL_ENABLED = false
export const ORBIT_COUNT_OPTIONS = [0, 1, 3, 6, 10] as const
export const DEFAULT_PAST_ORBITS = 3
export const DEFAULT_FUTURE_ORBITS = 1

export type OrbitCount = (typeof ORBIT_COUNT_OPTIONS)[number]

export function isOrbitCount(value: number): value is OrbitCount {
  return (ORBIT_COUNT_OPTIONS as readonly number[]).includes(value)
}

export function formatOrbitCount(count: OrbitCount): string {
  return count === 0 ? 'Off' : String(count)
}

export function orbitTrailIsActive(
  enabled: boolean,
  pastOrbits: number,
  futureOrbits: number,
): boolean {
  return enabled && (pastOrbits > 0 || futureOrbits > 0)
}

export function orbitTrailBadge(pastOrbits: OrbitCount, futureOrbits: OrbitCount): string {
  return `${formatOrbitCount(pastOrbits)} · ${formatOrbitCount(futureOrbits)}`
}
