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
    expect(formatSyncAge(0)).toBe('Updated 0m ago')
    expect(formatSyncAge(0.2)).toBe('Updated 12m ago')
    expect(formatSyncAge(10.9)).toBe('Updated 10.9h ago')
    expect(formatSyncAge(36)).toBe('Updated 1.5d ago')
  })

  it('treats invalid or negative ages as just updated', () => {
    expect(formatSyncAge(-3)).toBe('Updated 0m ago')
    expect(formatSyncAge(Number.NaN)).toBe('Updated 0m ago')
  })
})
