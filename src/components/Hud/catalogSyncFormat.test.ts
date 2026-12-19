import { describe, expect, it } from 'vitest'
import { formatIssOrbitSummary, formatSyncAge } from './catalogSyncFormat.ts'

describe('formatIssOrbitSummary', () => {
  it('turns live mean motion into a rounded period and daily rate', () => {
    expect(formatIssOrbitSummary(15.4991342)).toBe('ISS orbit: ~93 min (~15.5/day)')
    expect(formatIssOrbitSummary(16)).toBe('ISS orbit: ~90 min (~16.0/day)')
  })

  it('falls back when mean motion is missing or non-positive', () => {
    expect(formatIssOrbitSummary(0)).toBe('ISS orbit: unavailable')
    expect(formatIssOrbitSummary(-15.5)).toBe('ISS orbit: unavailable')
    expect(formatIssOrbitSummary(Number.NaN)).toBe('ISS orbit: unavailable')
    expect(formatIssOrbitSummary(Number.POSITIVE_INFINITY)).toBe('ISS orbit: unavailable')
  })
})

describe('formatSyncAge', () => {
  it('shows minutes under an hour, hours under a day, and days after that', () => {
    expect(formatSyncAge(0)).toBe('Orbit data: 0m old')
    expect(formatSyncAge(0.2)).toBe('Orbit data: 12m old')
    expect(formatSyncAge(10.9)).toBe('Orbit data: 10.9h old')
    expect(formatSyncAge(11.3)).toBe('Orbit data: 11.3h old')
    expect(formatSyncAge(36)).toBe('Orbit data: 1.5d old')
  })

  it('treats invalid or negative ages as just updated', () => {
    expect(formatSyncAge(-3)).toBe('Orbit data: 0m old')
    expect(formatSyncAge(Number.NaN)).toBe('Orbit data: 0m old')
  })
})
