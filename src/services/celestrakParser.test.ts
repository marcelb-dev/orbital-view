import { describe, expect, it } from 'vitest'
import issGpCsv from '../../public/data/iss-gp.csv?raw'
import {
  classifySyncFreshness,
  computeElementAgeHours,
  parseCelestrakGpCsv,
} from './celestrakParser.ts'

const HEADER =
  'OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT'

const ISS =
  'ISS (ZARYA),1998-067A,2026-12-18T05:21:43.628832,15.49913420,.00069578,51.6314,109.2370,140.9633,219.1859,0,U,25544,999,60028,.72265182E-4,.3658E-4,0'

const EPOCH_MS = Date.UTC(2026, 11, 18, 5, 21, 43, 628)

function withColumn(line: string, column: string, value: string): string {
  const names = HEADER.split(',')
  const fields = line.split(',')
  fields[names.indexOf(column)] = value
  return fields.join(',')
}

function withoutColumn(column: string): string {
  const names = HEADER.split(',')
  const fields = ISS.split(',')
  const index = names.indexOf(column)
  names.splice(index, 1)
  fields.splice(index, 1)
  return `${names.join(',')}\n${fields.join(',')}`
}

describe('parseCelestrakGpCsv', () => {
  it('parses the cached ISS snapshot', () => {
    expect(issGpCsv.includes('\r')).toBe(false)

    const [record] = parseCelestrakGpCsv(issGpCsv)

    expect(record).toMatchObject({
      objectName: 'ISS (ZARYA)',
      objectId: '1998-067A',
      epoch: '2026-12-18T05:21:43.628832',
      epochMs: EPOCH_MS,
      noradCatId: 25544,
      classificationType: 'U',
      ephemerisType: 0,
      elementSetNo: 999,
      revAtEpoch: 60028,
      meanMotionDdot: 0,
      raOfAscNode: 109.237,
      argOfPericenter: 140.9633,
      meanAnomaly: 219.1859,
    })
    expect(record.meanMotion).toBeCloseTo(15.4991342, 8)
    expect(record.eccentricity).toBeCloseTo(0.00069578, 10)
    expect(record.inclination).toBeCloseTo(51.6314, 4)
    expect(record.bstar).toBeCloseTo(7.2265182e-5, 12)
    expect(record.meanMotionDot).toBeCloseTo(3.658e-5, 12)
  })

  it('parses CRLF rows, leading-dot decimals, and scientific notation', () => {
    const debris =
      'DEB (TEST),1998-067B,2026-12-17T01:02:03.000,14.25,.01,51,10,20,30,0,U,99999,7,100,.1E-3,.2e-4,0'
    const csv = `${HEADER}\r\n${ISS}\r\n${debris}\r\n`
    const [iss, other] = parseCelestrakGpCsv(csv)

    expect(iss.objectName).toBe('ISS (ZARYA)')
    expect(iss.eccentricity).toBeCloseTo(0.00069578, 10)
    expect(iss.bstar).toBeCloseTo(7.2265182e-5, 12)
    expect(iss.meanMotionDdot).toBe(0)
    expect(other).toMatchObject({
      objectName: 'DEB (TEST)',
      objectId: '1998-067B',
      epoch: '2026-12-17T01:02:03.000',
      noradCatId: 99999,
      revAtEpoch: 100,
    })
    expect(other.bstar).toBeCloseTo(0.0001, 10)
    expect(other.meanMotionDot).toBeCloseTo(0.00002, 10)
  })

  it('trims whitespace around fields', () => {
    const padded = ISS.split(',')
      .map((field) => ` ${field} `)
      .join(',')
    const [record] = parseCelestrakGpCsv(`${HEADER}\n${padded}`)

    expect(record.objectName).toBe('ISS (ZARYA)')
    expect(record.bstar).toBeCloseTo(7.2265182e-5, 12)
  })

  it('rejects an empty file', () => {
    expect(() => parseCelestrakGpCsv('')).toThrow('CelesTrak GP CSV is empty')
    expect(() => parseCelestrakGpCsv(' \r\n\t')).toThrow('CelesTrak GP CSV is empty')
  })

  it('rejects a header that is missing a required column', () => {
    expect(() => parseCelestrakGpCsv(withoutColumn('NORAD_CAT_ID'))).toThrow(
      'Missing required columns: NORAD_CAT_ID',
    )
    expect(() => parseCelestrakGpCsv('OBJECT_NAME,EPOCH\nISS,yesterday')).toThrow(
      /Missing required columns: .*OBJECT_ID/,
    )
  })

  it('rejects a non-numeric orbital parameter', () => {
    const csv = `${HEADER}\n${withColumn(ISS, 'ECCENTRICITY', 'not-a-number')}`
    expect(() => parseCelestrakGpCsv(csv)).toThrow(
      'Non-finite ECCENTRICITY on line 2: not-a-number',
    )
  })

  it('rejects an empty orbital parameter instead of treating it as zero', () => {
    const csv = `${HEADER}\n${withColumn(ISS, 'MEAN_MOTION', '   ')}`
    expect(() => parseCelestrakGpCsv(csv)).toThrow('Empty MEAN_MOTION on line 2')
  })

  it('rejects an invalid epoch', () => {
    const csv = `${HEADER}\n${withColumn(ISS, 'EPOCH', 'not-a-date')}`
    expect(() => parseCelestrakGpCsv(csv)).toThrow('Invalid ISO epoch: not-a-date on line 2')
  })

  it('rejects a row with the wrong number of columns', () => {
    expect(() => parseCelestrakGpCsv(`${HEADER}\n${ISS},extra`)).toThrow(
      /Column count mismatch on line 2/,
    )
  })
})

describe('computeElementAgeHours', () => {
  const epoch = '2026-12-18T05:21:43.628832'

  it('measures hours from a zoneless UTC epoch', () => {
    expect(computeElementAgeHours(epoch, EPOCH_MS)).toBe(0)
    expect(computeElementAgeHours(`${epoch}Z`, EPOCH_MS)).toBe(0)
    expect(computeElementAgeHours(epoch, EPOCH_MS + 12 * 60 * 60 * 1000)).toBe(12)
    expect(computeElementAgeHours(epoch, EPOCH_MS + 90 * 60 * 1000)).toBe(1.5)
  })

  it('rejects an invalid epoch', () => {
    expect(() => computeElementAgeHours('yesterday', EPOCH_MS)).toThrow(
      'Invalid ISO epoch: yesterday',
    )
  })
})

describe('classifySyncFreshness', () => {
  it('keeps the fresh and aging boundaries inclusive', () => {
    expect(classifySyncFreshness(-1)).toBe('fresh')
    expect(classifySyncFreshness(0)).toBe('fresh')
    expect(classifySyncFreshness(12)).toBe('fresh')
    expect(classifySyncFreshness(12.01)).toBe('aging')
    expect(classifySyncFreshness(24)).toBe('aging')
    expect(classifySyncFreshness(24.01)).toBe('stale')
  })

  it('rejects a non-finite age', () => {
    expect(() => classifySyncFreshness(Number.NaN)).toThrow('Invalid element age: NaN')
  })
})
