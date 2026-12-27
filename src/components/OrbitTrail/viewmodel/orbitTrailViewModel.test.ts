/** @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ORBIT_TRAIL_ENABLED,
  ORBIT_TRAIL_LABEL,
  ORBIT_TRAIL_TOOLTIP,
} from '../model/orbitTrailModel.ts'
import { useOrbitTrailViewModel } from './orbitTrailViewModel.ts'

describe('useOrbitTrailViewModel', () => {
  it('starts off so the default single-orbit view stays clean', () => {
    const { result } = renderHook(() => useOrbitTrailViewModel())

    expect(DEFAULT_ORBIT_TRAIL_ENABLED).toBe(false)
    expect(result.current.enabled).toBe(false)
    expect(result.current.label).toBe(ORBIT_TRAIL_LABEL)
    expect(result.current.tooltip).toBe(ORBIT_TRAIL_TOOLTIP)
  })

  it('turns the extended trail on and back off', () => {
    const { result } = renderHook(() => useOrbitTrailViewModel())

    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(true)

    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(false)
  })
})
