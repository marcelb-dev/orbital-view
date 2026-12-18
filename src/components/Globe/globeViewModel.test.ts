/** @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import csv from '../../../public/data/iss-gp.csv?raw'
import { parseIssGpCsv } from '../../services/celestrak.ts'
import { useGlobeViewModel } from './globeViewModel.ts'

const gp = parseIssGpCsv(csv)

describe('useGlobeViewModel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'Date'] })
    vi.setSystemTime(new Date('2026-12-18T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('computes a position and a full track, then moves one second later', () => {
    const { result, unmount } = renderHook(() => useGlobeViewModel(gp))
    const first = result.current.position

    expect(first?.timestampIso).toBe('2026-12-18T12:00:00.000Z')
    expect(first?.altitudeKm).toBeGreaterThan(380)
    expect(first?.altitudeKm).toBeLessThan(460)
    expect(result.current.track.flat()).toHaveLength(94)

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(result.current.position?.timestampIso).toBe('2026-12-18T12:00:01.000Z')
    expect(result.current.position?.lat).not.toBe(first?.lat)
    unmount()
  })
})
