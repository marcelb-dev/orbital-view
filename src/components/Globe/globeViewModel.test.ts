/** @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseIssGpCsv } from '../../services/celestrak.ts'
import { issGpFixtureCsv } from '../../services/issGpFixture.ts'
import { useGlobeViewModel } from './globeViewModel.ts'

// Ring geometry and the dateline crossing stay on this snapshot so a live GP refresh cannot move them.
const gp = parseIssGpCsv(issGpFixtureCsv)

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
    const track = result.current.track.flat()
    expect(result.current.track).toHaveLength(1)
    expect(track.length).toBeGreaterThan(90)
    expect(track[0]).toEqual({
      lat: first?.lat,
      lng: first?.lng,
      altitudeKm: first?.altitudeKm,
    })
    expect(track[track.length - 1]).toEqual(track[0])

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(result.current.position?.timestampIso).toBe('2026-12-18T12:00:01.000Z')
    expect(result.current.position?.lat).not.toBe(first?.lat)
    unmount()
  })

  it('keeps a dateline crossing on the closed ring', () => {
    let foundCrossing = false
    for (let minute = 0; minute < 120 && !foundCrossing; minute += 1) {
      vi.setSystemTime(new Date(Date.parse('2026-12-18T12:00:00Z') + minute * 60_000))
      const { result, unmount } = renderHook(() => useGlobeViewModel(gp))
      const ring = result.current.track[0] ?? []
      expect(result.current.track).toHaveLength(1)
      for (let index = 1; index < ring.length; index += 1) {
        const prev = ring[index - 1]
        const next = ring[index]
        if (!prev || !next) throw new Error('missing ring point')
        if (Math.abs(next.lng - prev.lng) > 180) {
          foundCrossing = true
          const wrapped = Math.min(Math.abs(next.lng - prev.lng), 360 - Math.abs(next.lng - prev.lng))
          expect(wrapped).toBeLessThan(8)
        }
      }
      unmount()
    }
    expect(foundCrossing).toBe(true)
  })
})
