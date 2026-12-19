import { describe, expect, it } from 'vitest'
import csv from '../../public/data/iss-gp.csv?raw'
import { getElementAgeHours, getSyncFreshness, parseIssGpCsv } from './celestrak.ts'

// Exact parser checks stay on this snapshot so the six-hour GP refresh cannot
// change epoch, rev, or element values under the assertions.
const fixtureCsv = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
ISS (ZARYA),1998-067A,2026-12-19T03:01:34.896576,15.49920572,.00069193,51.6317,104.7647,144.0649,216.0806,0,U,25544,999,60042,.70952265E-4,.3584E-4,0`

describe('parseIssGpCsv', () => {
  it('reads every GP field from a fixed CelesTrak CSV, including .70952265E-4', () => {
    const iss = parseIssGpCsv(fixtureCsv.replaceAll('\n', '\r\n'))
    expect(iss).toMatchObject({
      objectName: 'ISS (ZARYA)',
      objectId: '1998-067A',
      noradCatId: 25544,
      epoch: '2026-12-19T03:01:34.896576',
      elementSetNo: 999,
      revAtEpoch: 60042,
    })
    expect(iss.meanMotion).toBeCloseTo(15.49920572, 8)
    expect(iss.eccentricity).toBeCloseTo(0.00069193, 8)
    expect(iss.inclination).toBeCloseTo(51.6317, 4)
    expect(iss.raOfAscNode).toBeCloseTo(104.7647, 4)
    expect(iss.argOfPericenter).toBeCloseTo(144.0649, 4)
    expect(iss.meanAnomaly).toBeCloseTo(216.0806, 4)
    expect(iss.bstar).toBeCloseTo(7.0952265e-5, 12)
    expect(iss.meanMotionDot).toBeCloseTo(3.584e-5, 10)
    expect(iss.meanMotionDdot).toBe(0)
  })

  it('throws on an empty file, a bad number, or a bad epoch', () => {
    expect(() => parseIssGpCsv(' \n')).toThrow('ISS GP CSV is empty')
    expect(() => parseIssGpCsv(fixtureCsv.replace('.00069193', 'nope'))).toThrow('Bad ECCENTRICITY')
    expect(() =>
      parseIssGpCsv(fixtureCsv.replace('2026-12-19T03:01:34.896576', 'yesterday')),
    ).toThrow('Invalid epoch: yesterday')
  })

  it('parses the cached ISS snapshot without pinning volatile GP values', () => {
    const iss = parseIssGpCsv(csv)
    expect(iss.noradCatId).toBe(25544)
    expect(iss.objectName.trim()).not.toBe('')
    expect(iss.epoch.trim()).not.toBe('')
    expect(Number.isNaN(Date.parse(`${iss.epoch}Z`))).toBe(false)
    for (const value of [
      iss.meanMotion,
      iss.eccentricity,
      iss.inclination,
      iss.raOfAscNode,
      iss.argOfPericenter,
      iss.meanAnomaly,
      iss.elementSetNo,
      iss.revAtEpoch,
      iss.bstar,
      iss.meanMotionDot,
      iss.meanMotionDdot,
    ]) {
      expect(Number.isFinite(value)).toBe(true)
    }
  })
})

describe('getSyncFreshness', () => {
  it('counts hours from a zoneless UTC epoch', () => {
    const now = new Date(Date.UTC(2026, 11, 18, 17, 21, 43, 628))
    expect(getElementAgeHours('2026-12-18T05:21:43.628832', now)).toBeCloseTo(12)
  })

  it('treats data under 24h as fresh, through 72h as aging, and older as stale', () => {
    expect(getSyncFreshness(12.3)).toBe('fresh')
    expect(getSyncFreshness(23.99)).toBe('fresh')
    expect(getSyncFreshness(24)).toBe('aging')
    expect(getSyncFreshness(72)).toBe('aging')
    expect(getSyncFreshness(72.01)).toBe('stale')
  })
})
