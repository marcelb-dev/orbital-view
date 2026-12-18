/** @vitest-environment jsdom */
import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { SatelliteGpRecord } from '../../services/celestrakParser.ts'
import { useCatalogStatusViewModel } from './catalogStatusViewModel.ts'

type CatalogLoader = typeof import('../../services/satelliteCatalog.ts').loadIssCatalog

function issRecord(): SatelliteGpRecord {
  return {
    objectName: 'ISS (ZARYA)',
    objectId: '1998-067A',
    epoch: '2026-12-18T05:21:43.628832',
    epochMs: Date.UTC(2026, 11, 18, 5, 21, 43, 628),
    meanMotion: Number('15.49913420'),
    eccentricity: Number('.00069578'),
    inclination: Number('51.6314'),
    raOfAscNode: Number('109.2370'),
    argOfPericenter: Number('140.9633'),
    meanAnomaly: Number('219.1859'),
    ephemerisType: 0,
    classificationType: 'U',
    noradCatId: 25544,
    elementSetNo: 999,
    revAtEpoch: 60028,
    bstar: Number('.72265182E-4'),
    meanMotionDot: Number('.3658E-4'),
    meanMotionDdot: 0,
  }
}

async function renderReady(ageHours: number) {
  const record = issRecord()
  const nowMs = record.epochMs + ageHours * 60 * 60 * 1000
  const loadCatalog: CatalogLoader = async () => record
  const { result } = renderHook(() => useCatalogStatusViewModel(loadCatalog, nowMs))
  await waitFor(() => {
    expect(result.current.kind).toBe('ready')
  })
  return result
}

describe('useCatalogStatusViewModel', () => {
  it('starts loading, then shows the ISS record and a fresh sync', async () => {
    const record = issRecord()
    let resolveRecord: (value: SatelliteGpRecord) => void = () => {
      throw new Error('catalog resolver was not ready')
    }
    const loadCatalog: CatalogLoader = () =>
      new Promise((resolve) => {
        resolveRecord = resolve
      })
    const nowMs = record.epochMs + 6 * 60 * 60 * 1000
    const { result } = renderHook(() => useCatalogStatusViewModel(loadCatalog, nowMs))

    expect(result.current).toEqual({ kind: 'loading' })
    resolveRecord(record)

    await waitFor(() => {
      expect(result.current).toMatchObject({
        kind: 'ready',
        identity: 'ISS (ZARYA) · NORAD 25544',
        epochUtc: '2026-12-18T05:21:43.628832 UTC',
        ageLabel: '6.0 h since epoch',
        freshness: 'fresh',
        freshnessLabel: 'Fresh',
        cadence: 'CelesTrak GP · 6h sync',
        parameters: [
          { label: 'Mean motion', value: '15.49913420 revs/day' },
          { label: 'Inclination', value: '51.6314°' },
          { label: 'Eccentricity', value: '0.00069578' },
          { label: 'Rev at epoch', value: '60028' },
        ],
      })
    })
  })

  it.each([
    [12, 'fresh', 'Fresh', '12.0 h since epoch'],
    [18, 'aging', 'Aging', '18.0 h since epoch'],
    [24, 'aging', 'Aging', '24.0 h since epoch'],
    [30, 'stale', 'Stale', '30.0 h since epoch'],
  ] as const)(
    'classifies an element %s hours old as %s',
    async (ageHours, freshness, freshnessLabel, ageLabel) => {
      const result = await renderReady(ageHours)
      expect(result.current).toMatchObject({ freshness, freshnessLabel, ageLabel })
    },
  )

  it('reports a catalog load failure', async () => {
    const loadCatalog: CatalogLoader = () =>
      Promise.reject(new Error('ISS catalog request failed: 404'))
    const { result } = renderHook(() => useCatalogStatusViewModel(loadCatalog))

    await waitFor(() => {
      expect(result.current).toEqual({
        kind: 'error',
        message: 'ISS catalog request failed: 404',
      })
    })
  })

  it('uses a fallback message when the error text is empty', async () => {
    const loadCatalog: CatalogLoader = () => Promise.reject(new Error('   '))
    const { result } = renderHook(() => useCatalogStatusViewModel(loadCatalog))

    await waitFor(() => {
      expect(result.current).toEqual({
        kind: 'error',
        message: 'Catalog sync failed',
      })
    })
  })
})
