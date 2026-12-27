/** @vitest-environment jsdom */
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { IssGpData } from '../../../services/celestrak.ts'
import type { IssGpMeta } from '../../../services/issGpMeta.ts'
import { useMissionViewModel } from './missionViewModel.ts'

const iss: IssGpData = {
  objectName: 'ISS (ZARYA)',
  objectId: '1998-067A',
  noradCatId: 25544,
  epoch: '2026-12-18T05:21:43.628832',
  meanMotion: 15.4991342,
  eccentricity: 0.00069578,
  inclination: 51.6314,
  raOfAscNode: 109.237,
  argOfPericenter: 140.9633,
  meanAnomaly: 219.1859,
  elementSetNo: 999,
  revAtEpoch: 60028,
  bstar: 7.2265182e-5,
  meanMotionDot: 3.658e-5,
  meanMotionDdot: 0,
}

const missingMeta = async (): Promise<IssGpMeta | null> => null

afterEach(() => {
  cleanup()
})

describe('useMissionViewModel', () => {
  it('loads the ISS target and catalog sync without mission phases', async () => {
    const { result } = renderHook(() => useMissionViewModel(async () => iss, missingMeta))

    expect(result.current.title).toBe('Orbital View')
    expect(result.current.targetLabel).toBe('ISS (ZARYA) · NORAD 25544')
    expect(result.current.objectLabel).toBe('ISS')
    expect(result.current.fullName).toBe('International Space Station')
    expect(result.current).not.toHaveProperty('phases')
    expect(result.current).not.toHaveProperty('activePhase')
    expect(result.current.catalog.kind).toBe('loading')

    await waitFor(() => expect(result.current.catalog.kind).toBe('ready'))
    expect(result.current.gp).toEqual(iss)
    expect(result.current.catalog).toMatchObject({
      kind: 'ready',
      orbitSummary: 'ISS orbit: ~93 min (~15.5/day)',
    })
    expect(result.current.catalog).toEqual(
      expect.objectContaining({
        ageLabel: expect.stringMatching(/^CelesTrak data: .+ old$/),
        refreshLabel: null,
        freshness: expect.stringMatching(/^(Current|Aging|Stale)$/),
      }),
    )
    expect(result.current.catalog).not.toHaveProperty('identity')
    expect(result.current.catalog).not.toHaveProperty('epochUtc')
    expect(result.current.catalog).not.toHaveProperty('elements')
  })

  it('labels a 12.3h-old orbital snapshot as Current', async () => {
    const recentIss = {
      ...iss,
      epoch: new Date(Date.now() - 12.3 * 60 * 60 * 1000).toISOString(),
    }
    const { result } = renderHook(() => useMissionViewModel(async () => recentIss, missingMeta))

    await waitFor(() => expect(result.current.catalog.kind).toBe('ready'))
    expect(result.current.catalog).toEqual(
      expect.objectContaining({
        ageLabel: expect.stringMatching(/^CelesTrak data: .+ old$/),
        freshness: 'Current',
      }),
    )
  })

  it('shows last refresh age from metadata alongside CelesTrak orbital age', async () => {
    const recentIss = {
      ...iss,
      epoch: new Date(Date.now() - 19.3 * 60 * 60 * 1000).toISOString(),
    }
    const meta: IssGpMeta = {
      syncedAt: new Date(Date.now() - 1.3 * 60 * 60 * 1000).toISOString(),
    }
    const { result } = renderHook(() =>
      useMissionViewModel(async () => recentIss, async () => meta),
    )

    await waitFor(() => expect(result.current.catalog.kind).toBe('ready'))
    expect(result.current.catalog).toEqual(
      expect.objectContaining({
        refreshLabel: expect.stringMatching(/^Last refresh: .+ ago$/),
        ageLabel: expect.stringMatching(/^CelesTrak data: .+ old$/),
        freshness: 'Current',
      }),
    )
  })

  it('keeps tracking ready when metadata is missing or the metadata load fails', async () => {
    const { result: missing } = renderHook(() =>
      useMissionViewModel(async () => iss, missingMeta),
    )
    await waitFor(() => expect(missing.current.catalog.kind).toBe('ready'))
    expect(missing.current.gp).toEqual(iss)
    expect(missing.current.catalog).toEqual(
      expect.objectContaining({
        refreshLabel: null,
        ageLabel: expect.stringMatching(/^CelesTrak data: .+ old$/),
      }),
    )

    const { result: failed } = renderHook(() =>
      useMissionViewModel(async () => iss, async () => {
        throw new Error('metadata unavailable')
      }),
    )
    await waitFor(() => expect(failed.current.catalog.kind).toBe('ready'))
    expect(failed.current.gp).toEqual(iss)
    expect(failed.current.catalog).toEqual(
      expect.objectContaining({
        refreshLabel: null,
        freshness: expect.stringMatching(/^(Current|Aging|Stale)$/),
      }),
    )
  })

  it('keeps catalog errors on the view model when GP loading fails', async () => {
    const { result } = renderHook(() =>
      useMissionViewModel(async () => {
        throw new Error('Catalog sync failed')
      }, missingMeta),
    )

    await waitFor(() => expect(result.current.catalog.kind).toBe('error'))
    expect(result.current.catalog).toEqual({ kind: 'error', message: 'Catalog sync failed' })
    expect(result.current.gp).toBeNull()
  })
})
