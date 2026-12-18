/** @vitest-environment jsdom */
import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { IssGpData } from '../../services/celestrak.ts'
import { useMissionViewModel } from './missionViewModel.ts'

const iss: IssGpData = {
  objectName: 'ISS (ZARYA)',
  noradCatId: 25544,
  epoch: '2026-12-18T05:21:43.628832',
  meanMotion: 15.4991342,
  inclination: 51.6314,
  eccentricity: 0.00069578,
  revAtEpoch: 60028,
  bstar: 7.2265182e-5,
}

describe('useMissionViewModel', () => {
  it('shows catalog as the active phase and the ISS sync box', async () => {
    const { result } = renderHook(() => useMissionViewModel(async () => iss))

    expect(result.current.targetLabel).toBe('ISS (ZARYA) · NORAD 25544')
    expect(result.current.phases.map((phase) => [phase.id, phase.status])).toEqual([
      ['scaffold', 'complete'],
      ['catalog', 'active'],
      ['propagation', 'upcoming'],
      ['globe', 'upcoming'],
      ['hud', 'upcoming'],
    ])

    await waitFor(() => expect(result.current.catalog.kind).toBe('ready'))
    expect(result.current.catalog).toMatchObject({
      identity: 'ISS (ZARYA) · NORAD 25544',
      epochUtc: '2026-12-18T05:21:43.628832 UTC',
      elements:
        'Mean motion 15.4991 revs/day · Inclination 51.6314° · Eccentricity 0.00069578 · Rev 60028',
    })
  })
})
