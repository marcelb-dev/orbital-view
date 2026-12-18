/** @vitest-environment jsdom */
import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useMissionViewModel } from './missionViewModel.ts'

describe('useMissionViewModel', () => {
  it('presents the starter mission the shell renders', () => {
    const { result } = renderHook(() => useMissionViewModel())

    expect(result.current.title).toBe('Orbital View')
    expect(result.current.targetLabel).toBe('ISS (ZARYA) · NORAD 25544')
    expect(result.current.activePhase).toMatchObject({
      id: 'catalog',
      label: 'Satellite catalog',
      status: 'active',
    })
    expect(result.current.phases.map((phase) => [phase.id, phase.status])).toEqual([
      ['scaffold', 'complete'],
      ['catalog', 'active'],
      ['propagation', 'upcoming'],
      ['globe', 'upcoming'],
      ['hud', 'upcoming'],
    ])
  })
})
