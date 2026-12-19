import { describe, expect, it } from 'vitest'
import { parseIssGpCsv } from './celestrak.ts'
import {
  ISS_GP_CSV_MAX_BYTES,
  issGpCsvByteLength,
  validateIssGpCsvForCommit,
} from './issGpCsvGuard.ts'

const validCsv = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
ISS (ZARYA),1998-067A,2026-12-19T03:01:34.896576,15.49920572,.00069193,51.6317,104.7647,144.0649,216.0806,0,U,25544,999,60042,.70952265E-4,.3584E-4,0`

describe('validateIssGpCsvForCommit', () => {
  it('accepts a two-line ISS GP CSV that parseIssGpCsv can read', () => {
    const parsed = validateIssGpCsvForCommit(validCsv)
    expect(parsed).toEqual(parseIssGpCsv(validCsv))
    expect(parsed.noradCatId).toBe(25544)
    expect(issGpCsvByteLength(validCsv)).toBeLessThan(ISS_GP_CSV_MAX_BYTES)
  })

  it('rejects CSV at or above the 4096 byte cap', () => {
    const oversized = `${validCsv}\n${'x'.repeat(ISS_GP_CSV_MAX_BYTES)}`
    expect(issGpCsvByteLength(oversized)).toBeGreaterThanOrEqual(ISS_GP_CSV_MAX_BYTES)
    expect(() => validateIssGpCsvForCommit(oversized)).toThrow(
      `ISS GP CSV exceeds ${ISS_GP_CSV_MAX_BYTES} byte cap`,
    )
  })

  it('rejects CSV that does not have exactly two non-empty lines', () => {
    expect(() => validateIssGpCsvForCommit(`${validCsv}\nISS (ZARYA),extra`)).toThrow(
      'ISS GP CSV must contain exactly 2 non-empty lines, got 3',
    )
    expect(() => validateIssGpCsvForCommit(validCsv.split('\n')[0] ?? '')).toThrow(
      'ISS GP CSV must contain exactly 2 non-empty lines, got 1',
    )
  })

  it('rejects malformed orbital data through parseIssGpCsv', () => {
    expect(() => validateIssGpCsvForCommit(validCsv.replace('.00069193', 'nope'))).toThrow(
      'Bad ECCENTRICITY',
    )
    expect(() => validateIssGpCsvForCommit(validCsv.replace(',25544,', ',99999,'))).toThrow(
      'ISS GP CSV is missing NORAD 25544',
    )
  })
})
