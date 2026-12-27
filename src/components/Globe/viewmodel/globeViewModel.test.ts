/** @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobeInstance } from 'globe.gl'
import { parseIssGpCsv } from '../../../services/celestrak.ts'
import { issGpFixtureCsv } from '../../../services/issGpFixture.ts'
import {
  DEFAULT_ALTITUDE,
  FOLLOW_MS,
  LOCK_ON_MS,
  LOCK_ALTITUDE,
  RECENTER_MS,
  RETURN_MS,
  followView,
} from '../model/cameraLock.ts'
import { useGlobeViewModel } from './globeViewModel.ts'

// Ring geometry and the dateline crossing stay on this snapshot so a live GP refresh cannot move them.
const gp = parseIssGpCsv(issGpFixtureCsv)

vi.mock('../model/webgl.ts', () => ({
  isWebGlAvailable: () => true,
}))

const pointOfView = vi.fn((...args: unknown[]) =>
  args.length === 0 ? { lat: 12.5, lng: 40, altitude: 2.2 } : undefined,
)

const fakeGlobe = {} as Record<string, unknown>
Object.assign(fakeGlobe, {
  camera: () => undefined,
  pointOfView,
  customLayerData: () => fakeGlobe,
  ringsData: () => fakeGlobe,
  htmlElementsData: () => fakeGlobe,
  pathsData: () => fakeGlobe,
})

function pointer(pointerId: number, x: number, y: number) {
  return {
    pointerId,
    clientX: x,
    clientY: y,
    currentTarget: { setPointerCapture: vi.fn() },
  } as unknown as React.PointerEvent<HTMLDivElement>
}

function renderGlobeViewModel() {
  const hook = renderHook(() => useGlobeViewModel(gp))
  act(() => {
    hook.result.current.globeRef.current = fakeGlobe as unknown as GlobeInstance
    vi.advanceTimersByTime(1000)
  })
  pointOfView.mockClear()
  return hook
}

describe('useGlobeViewModel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'Date'] })
    vi.setSystemTime(new Date('2026-12-18T12:00:00Z'))
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }))
    pointOfView.mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('computes a position and a full track, then moves one second later', () => {
    const { result, unmount } = renderHook(() => useGlobeViewModel(gp))
    const first = result.current.position

    expect(first?.timestampIso).toBe('2026-12-18T12:00:00.000Z')
    expect(first?.altitudeKm).toBeGreaterThan(380)
    expect(first?.altitudeKm).toBeLessThan(460)
    const track = result.current.track[0]?.points ?? []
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
      const ring = result.current.track[0]?.points ?? []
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

  it('moves camera locking and recenter actions behind the view-model', () => {
    const { result, unmount } = renderGlobeViewModel()
    const position = result.current.position
    if (!position) throw new Error('missing ISS position')

    act(() => result.current.syncCamera(position))
    expect(pointOfView).toHaveBeenCalledWith(
      { lat: position.lat, lng: position.lng, altitude: DEFAULT_ALTITUDE },
      0,
    )
    pointOfView.mockClear()

    act(() => result.current.toggleLock())
    expect(result.current.locked).toBe(true)
    expect(pointOfView).toHaveBeenCalledWith(
      { lat: position.lat, lng: position.lng, altitude: LOCK_ALTITUDE },
      LOCK_ON_MS,
    )

    pointOfView.mockClear()
    act(() => result.current.recenterOnIss())
    expect(pointOfView).toHaveBeenCalledWith(
      { lat: position.lat, lng: position.lng, altitude: DEFAULT_ALTITUDE },
      RECENTER_MS,
    )

    act(() => result.current.toggleLock())
    expect(result.current.locked).toBe(false)
    pointOfView.mockClear()
    act(() => result.current.syncCamera(position))
    expect(pointOfView).not.toHaveBeenCalled()
    unmount()
  })

  it('follows the latest position after a meaningful drag, but not after a click-sized drag', () => {
    const { result, unmount } = renderGlobeViewModel()
    const initialPosition = result.current.position
    if (!initialPosition) throw new Error('missing initial ISS position')
    act(() => result.current.syncCamera(initialPosition))
    act(() => result.current.toggleLock())
    pointOfView.mockClear()

    act(() => {
      result.current.onPointerDown(pointer(1, 40, 40))
      result.current.onPointerMove(pointer(1, 52, 40))
      vi.advanceTimersByTime(1000)
    })
    const latest = result.current.position
    if (!latest) throw new Error('missing updated ISS position')
    expect(pointOfView.mock.calls.filter(([target]) => target !== undefined)).toHaveLength(0)
    act(() => result.current.syncCamera(latest))
    expect(pointOfView.mock.calls.filter(([target]) => target !== undefined)).toHaveLength(0)

    act(() => result.current.onPointerEnd(pointer(1, 52, 40)))
    expect(pointOfView).toHaveBeenCalledWith(followView(latest), RETURN_MS)
    expect(result.current.locked).toBe(true)

    pointOfView.mockClear()
    act(() => {
      result.current.onPointerDown(pointer(2, 40, 40))
      result.current.onPointerMove(pointer(2, 43, 41))
      result.current.onPointerEnd(pointer(2, 43, 41))
    })
    expect(pointOfView.mock.calls.filter(([target]) => target !== undefined)).toHaveLength(0)

    act(() => result.current.onWheel())
    expect(pointOfView).toHaveBeenCalledWith(followView(latest), FOLLOW_MS)
    unmount()
  })

  it('snaps recenter to north-up when reduced motion is enabled', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }))
    const { result, unmount } = renderGlobeViewModel()
    const position = result.current.position
    if (!position) throw new Error('missing ISS position')

    act(() => result.current.recenterOnIss())
    expect(pointOfView).toHaveBeenCalledWith(
      { lat: position.lat, lng: position.lng, altitude: DEFAULT_ALTITUDE },
      0,
    )
    unmount()
  })

  it('follows new positions while locked', () => {
    const { result, unmount } = renderGlobeViewModel()
    const initialPosition = result.current.position
    if (!initialPosition) throw new Error('missing initial ISS position')
    act(() => result.current.syncCamera(initialPosition))
    act(() => result.current.toggleLock())
    pointOfView.mockClear()
    act(() => vi.advanceTimersByTime(1000))

    const position = result.current.position
    if (!position) throw new Error('missing updated ISS position')
    act(() => result.current.syncCamera(position))
    expect(pointOfView).toHaveBeenCalledWith(followView(position), FOLLOW_MS)
    unmount()
  })

  it('keeps the default ring until the extended trail is enabled', () => {
    const { result, unmount } = renderHook(() => useGlobeViewModel(gp, false))
    expect(result.current.track).toHaveLength(1)
    expect(result.current.track[0]?.color).toBe('#d8fff6')
    unmount()
  })

  it('draws 3 faded past orbits and 1 future trajectory when the trail is on', () => {
    const { result, unmount } = renderHook(() => useGlobeViewModel(gp, true, 3, 1))
    const pastColors = [
      ...new Set(
        result.current.track
          .filter((path) => path.color.startsWith('rgba(216, 255, 246'))
          .map((path) => path.color),
      ),
    ]
    const future = result.current.track.filter((path) => path.color.startsWith('rgba(230, 177, 90'))

    expect(pastColors).toHaveLength(3)
    expect(future.length).toBeGreaterThan(0)
    expect(result.current.track.some((path) => path.points.length > 1)).toBe(true)
    unmount()
  })

  it('draws past-only and future-only trails from the selected counts', () => {
    const pastOnly = renderHook(() => useGlobeViewModel(gp, true, 6, 0))
    expect(
      pastOnly.result.current.track.some((path) => path.color.startsWith('rgba(216, 255, 246')),
    ).toBe(true)
    expect(
      pastOnly.result.current.track.some((path) => path.color.startsWith('rgba(230, 177, 90')),
    ).toBe(false)
    pastOnly.unmount()

    const futureOnly = renderHook(() => useGlobeViewModel(gp, true, 0, 3))
    expect(
      futureOnly.result.current.track.some((path) => path.color.startsWith('rgba(216, 255, 246')),
    ).toBe(false)
    expect(
      [
        ...new Set(
          futureOnly.result.current.track
            .filter((path) => path.color.startsWith('rgba(230, 177, 90'))
            .map((path) => path.color),
        ),
      ],
    ).toHaveLength(3)
    futureOnly.unmount()
  })

  it('returns to the default ring when both past and future counts are off', () => {
    const { result, unmount } = renderHook(() => useGlobeViewModel(gp, true, 0, 0))
    expect(result.current.track).toHaveLength(1)
    expect(result.current.track[0]?.color).toBe('#d8fff6')
    unmount()
  })
})
