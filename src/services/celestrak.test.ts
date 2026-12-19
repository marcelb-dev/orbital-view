import { describe, expect, it } from 'vitest'
import csv from '../../public/data/iss-gp.csv?raw'
import { getElementAgeHours, getSyncFreshness, parseIssGpCsv } from './celestrak.ts'

describe('parseIssGpCsv', () => {
  it('reads the ISS snapshot, including .70952265E-4', () => {
    const iss = parseIssGpCsv(csv.replaceAll('\n', '\r\n'))
    expect(iss).toMatchObject({
      objectName: 'ISS (ZARYA)',
      objectId: '1998-067A',
      noradCatId: 25544,
      epoch: '2026-12-19T03:01:34.896576',
      elementSetNo: 999,
      revAtEpoch: 60042,
    })
    expect(iss.eccentricity).toBeCloseTo(0.00069193, 8)
    expect(iss.meanMotion).toBeCloseTo(15.49920572, 6)
    expect(iss.raOfAscNode).toBeCloseTo(104.7647, 3)
    expect(iss.argOfPericenter).toBeCloseTo(144.0649, 4)
    expect(iss.meanAnomaly).toBeCloseTo(216.0806, 4)
    expect(iss.bstar).toBeCloseTo(7.0952265e-5, 12)
    expect(iss.meanMotionDot).toBeCloseTo(3.584e-5, 10)
    expect(iss.meanMotionDdot).toBe(0)
  })

  it('throws on an empty file, a bad number, or a bad epoch', () => {
    expect(() => parseIssGpCsv(' \n')).toThrow('ISS GP CSV is empty')
    expect(() => parseIssGpCsv(csv.replace('.00069193', 'nope'))).toThrow('Bad ECCENTRICITY')
    expect(() => parseIssGpCsv(csv.replace('2026-12-19T03:01:34.896576', 'yesterday'))).toThrow(
      'Invalid epoch: yesterday',
    )
  })
})

describe('getSyncFreshness', () => {
  it('counts hours from a zoneless UTC epoch', () => {
    const now = new Date(Date.UTC(2026, 11, 18, 17, 21, 43, 628))
    expect(getElementAgeHours('2026-12-18T05:21:43.628832', now)).toBeCloseTo(12)
  })

  it('treats 12h as fresh and 24h as aging', () => {
    expect(getSyncFreshness(12)).toBe('fresh')
    expect(getSyncFreshness(12.01)).toBe('aging')
    expect(getSyncFreshness(24)).toBe('aging')
    expect(getSyncFreshness(24.01)).toBe('stale')
  })
})
