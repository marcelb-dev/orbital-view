/** @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FUTURE_ORBITS,
  DEFAULT_ORBIT_TRAIL_ENABLED,
  DEFAULT_PAST_ORBITS,
  ORBIT_TRAIL_LABEL,
  ORBIT_TRAIL_TOOLTIP,
} from '../model/orbitTrailModel.ts'
import { useOrbitTrailViewModel } from './orbitTrailViewModel.ts'

describe('useOrbitTrailViewModel', () => {
  it('starts off with default past and future counts so the single-orbit view stays clean', () => {
    const { result } = renderHook(() => useOrbitTrailViewModel())

    expect(DEFAULT_ORBIT_TRAIL_ENABLED).toBe(false)
    expect(result.current.enabled).toBe(false)
    expect(result.current.active).toBe(false)
    expect(result.current.pastOrbits).toBe(DEFAULT_PAST_ORBITS)
    expect(result.current.futureOrbits).toBe(DEFAULT_FUTURE_ORBITS)
    expect(result.current.label).toBe(ORBIT_TRAIL_LABEL)
    expect(result.current.tooltip).toBe(ORBIT_TRAIL_TOOLTIP)
    expect(result.current.settingsOpen).toBe(false)
  })

  it('turns the trail on with 3 past and 1 future orbit, then back off', () => {
    const { result } = renderHook(() => useOrbitTrailViewModel())

    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(true)
    expect(result.current.active).toBe(true)
    expect(result.current.pastOrbits).toBe(3)
    expect(result.current.futureOrbits).toBe(1)

    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(false)
    expect(result.current.active).toBe(false)
    expect(result.current.pastOrbits).toBe(3)
    expect(result.current.futureOrbits).toBe(1)
  })

  it('supports past-only, future-only, and independent custom counts', () => {
    const { result } = renderHook(() => useOrbitTrailViewModel())

    act(() => result.current.setPastOrbits(6))
    act(() => result.current.setFutureOrbits(0))
    expect(result.current.enabled).toBe(true)
    expect(result.current.active).toBe(true)
    expect(result.current.pastOrbits).toBe(6)
    expect(result.current.futureOrbits).toBe(0)

    act(() => result.current.setPastOrbits(0))
    act(() => result.current.setFutureOrbits(10))
    expect(result.current.pastOrbits).toBe(0)
    expect(result.current.futureOrbits).toBe(10)
    expect(result.current.active).toBe(true)

    act(() => result.current.setPastOrbits(1))
    act(() => result.current.setFutureOrbits(3))
    expect(result.current.pastOrbits).toBe(1)
    expect(result.current.futureOrbits).toBe(3)
  })

  it('auto-enables when a non-zero count is chosen while the trail is off', () => {
    const { result } = renderHook(() => useOrbitTrailViewModel())

    expect(result.current.enabled).toBe(false)
    act(() => result.current.setPastOrbits(1))
    expect(result.current.enabled).toBe(true)
    expect(result.current.active).toBe(true)
  })

  it('turns off when both past and future are set to Off', () => {
    const { result } = renderHook(() => useOrbitTrailViewModel())

    act(() => result.current.toggle())
    act(() => result.current.setPastOrbits(0))
    act(() => result.current.setFutureOrbits(0))
    expect(result.current.enabled).toBe(false)
    expect(result.current.active).toBe(false)
  })

  it('opens and closes the settings popover', () => {
    const { result } = renderHook(() => useOrbitTrailViewModel())

    act(() => result.current.toggleSettings())
    expect(result.current.settingsOpen).toBe(true)
    act(() => result.current.closeSettings())
    expect(result.current.settingsOpen).toBe(false)
  })
})
