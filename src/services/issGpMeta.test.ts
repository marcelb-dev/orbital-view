import { describe, expect, it } from 'vitest'
import meta from '../../public/data/iss-gp-meta.json?raw'
import { getRefreshAgeHours, parseIssGpMeta } from './issGpMeta.ts'

describe('parseIssGpMeta', () => {
  it('reads the seeded syncedAt timestamp from the cached metadata file', () => {
    expect(parseIssGpMeta(meta)).toEqual({
      syncedAt: '2026-12-21T12:51:19Z',
    })
  })

  it('accepts a millisecond ISO-8601 UTC timestamp', () => {
    expect(parseIssGpMeta('{"syncedAt":"2026-12-21T18:04:05.123Z"}')).toEqual({
      syncedAt: '2026-12-21T18:04:05.123Z',
    })
  })

  it('throws on invalid JSON, a missing syncedAt, or an unreadable timestamp', () => {
    expect(() => parseIssGpMeta('{')).toThrow('ISS GP metadata is invalid JSON')
    expect(() => parseIssGpMeta('[]')).toThrow('ISS GP metadata is missing syncedAt')
    expect(() => parseIssGpMeta('{}')).toThrow('ISS GP metadata is missing syncedAt')
    expect(() => parseIssGpMeta('{"syncedAt":""}')).toThrow('ISS GP metadata is missing syncedAt')
    expect(() => parseIssGpMeta('{"syncedAt":"yesterday"}')).toThrow('Invalid syncedAt: yesterday')
  })
})

describe('getRefreshAgeHours', () => {
  it('counts hours from the recorded UTC refresh timestamp', () => {
    const now = new Date('2026-12-21T14:21:19Z')
    expect(getRefreshAgeHours('2026-12-21T12:51:19Z', now)).toBeCloseTo(1.5)
  })
})
