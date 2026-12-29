/** @vitest-environment jsdom */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IssGpData } from '../../../services/celestrak.ts'
import type { IssGpMeta } from '../../../services/issGpMeta.ts'
import { ISS_GP_REFRESH_INTERVAL_MS } from '../../../services/issGpRefresh.ts'
import { useMissionViewModel, type RefreshIssGpCatalog } from './missionViewModel.ts'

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
const skipRefresh: RefreshIssGpCatalog = async () => null

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  })
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => state === 'hidden',
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  setVisibility('visible')
})

describe('useMissionViewModel', () => {
  it('loads the ISS target and catalog sync without mission phases', async () => {
    const { result } = renderHook(() =>
      useMissionViewModel(async () => iss, missingMeta, skipRefresh),
    )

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
    const { result } = renderHook(() =>
      useMissionViewModel(async () => recentIss, missingMeta, skipRefresh),
    )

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
      useMissionViewModel(async () => recentIss, async () => meta, skipRefresh),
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
      useMissionViewModel(async () => iss, missingMeta, skipRefresh),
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
      useMissionViewModel(
        async () => iss,
        async () => {
          throw new Error('metadata unavailable')
        },
        skipRefresh,
      ),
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
      useMissionViewModel(
        async () => {
          throw new Error('Catalog sync failed')
        },
        missingMeta,
        skipRefresh,
      ),
    )

    await waitFor(() => expect(result.current.catalog.kind).toBe('error'))
    expect(result.current.catalog).toEqual({ kind: 'error', message: 'Catalog sync failed' })
    expect(result.current.gp).toBeNull()
  })

  it('swaps in newer catalog data after 10 minutes and clears Aging when the epoch is fresh', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
    const agingIss = {
      ...iss,
      epoch: '2026-12-21T06:00:00.000Z',
    }
    const freshIss = {
      ...iss,
      epoch: '2026-12-22T10:00:00.000Z',
      meanMotion: 15.51,
    }
    const loadedMeta: IssGpMeta = { syncedAt: '2026-12-21T08:00:00Z' }
    const newerMeta: IssGpMeta = { syncedAt: '2026-12-22T11:50:00Z' }
    const refreshCatalog = vi.fn<RefreshIssGpCatalog>(async () => ({
      gp: freshIss,
      meta: newerMeta,
    }))

    const loadGp = async () => agingIss
    const loadMeta = async () => loadedMeta
    const { result } = renderHook(() =>
      useMissionViewModel(loadGp, loadMeta, refreshCatalog),
    )

    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.catalog).toEqual(
      expect.objectContaining({
        kind: 'ready',
        freshness: 'Aging',
        refreshLabel: 'Last refresh: 1.2d ago',
      }),
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    })

    expect(refreshCatalog).toHaveBeenCalledTimes(1)
    expect(result.current.gp).toEqual(freshIss)
    expect(result.current.catalog).toEqual(
      expect.objectContaining({
        kind: 'ready',
        freshness: 'Current',
        refreshLabel: 'Last refresh: 20m ago',
        ageLabel: 'CelesTrak data: 2.2h old',
        orbitSummary: 'ISS orbit: ~93 min (~15.5/day)',
      }),
    )
  })

  it('keeps the loaded catalog when a refresh finds no newer data', async () => {
    vi.useFakeTimers()
    const refreshCatalog = vi.fn<RefreshIssGpCatalog>(async () => null)
    const meta: IssGpMeta = { syncedAt: '2026-12-21T14:00:00Z' }
    const loadGp = async () => iss
    const loadMeta = async () => meta
    const { result } = renderHook(() => useMissionViewModel(loadGp, loadMeta, refreshCatalog))

    await act(async () => {
      await Promise.resolve()
    })
    const loadedCatalog = result.current.catalog

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    })

    expect(refreshCatalog).toHaveBeenCalledTimes(1)
    expect(result.current.gp).toEqual(iss)
    expect(result.current.catalog).toEqual(loadedCatalog)
  })

  it('keeps the current catalog when a background refresh fails', async () => {
    vi.useFakeTimers()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const refreshCatalog = vi.fn<RefreshIssGpCatalog>(async () => {
      throw new Error('network down')
    })
    const meta: IssGpMeta = { syncedAt: '2026-12-21T14:00:00Z' }
    const loadGp = async () => iss
    const loadMeta = async () => meta
    const { result } = renderHook(() => useMissionViewModel(loadGp, loadMeta, refreshCatalog))

    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    })

    expect(result.current.gp).toEqual(iss)
    expect(result.current.catalog.kind).toBe('ready')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.[0]).toBe('Could not refresh ISS catalog data.')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    })
    expect(refreshCatalog).toHaveBeenCalledTimes(2)
    expect(result.current.gp).toEqual(iss)
  })

  it('does not refresh while hidden and checks immediately when the tab is shown again', async () => {
    vi.useFakeTimers()
    const refreshCatalog = vi.fn<RefreshIssGpCatalog>(async () => null)
    const loadGp = async () => iss
    const { result } = renderHook(() => useMissionViewModel(loadGp, missingMeta, refreshCatalog))

    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.catalog.kind).toBe('ready')

    setVisibility('hidden')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS * 2)
    })
    expect(refreshCatalog).not.toHaveBeenCalled()

    setVisibility('visible')
    await act(async () => {
      await Promise.resolve()
    })
    expect(refreshCatalog).toHaveBeenCalledTimes(1)
  })

  it('keeps an Aging badge when refreshed CelesTrak data is still old', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
    const agingIss = {
      ...iss,
      epoch: '2026-12-21T06:00:00.000Z',
    }
    const stillAgingIss = {
      ...iss,
      epoch: '2026-12-21T08:00:00.000Z',
    }
    const refreshCatalog = vi.fn<RefreshIssGpCatalog>(async () => ({
      gp: stillAgingIss,
      meta: { syncedAt: '2026-12-22T11:50:00Z' },
    }))

    const loadGp = async () => agingIss
    const loadMeta = async () => ({ syncedAt: '2026-12-21T08:00:00Z' })
    const { result } = renderHook(() => useMissionViewModel(loadGp, loadMeta, refreshCatalog))

    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.catalog).toEqual(expect.objectContaining({ freshness: 'Aging' }))

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    })

    expect(result.current.gp).toEqual(stillAgingIss)
    expect(result.current.catalog).toEqual(
      expect.objectContaining({
        freshness: 'Aging',
        refreshLabel: 'Last refresh: 20m ago',
        ageLabel: 'CelesTrak data: 1.2d old',
      }),
    )
  })
})
