/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IssGpData } from '../../services/celestrak.ts'
import { MissionView } from './missionView.tsx'
import { useMissionViewModel } from './missionViewModel.ts'

vi.mock('../Globe/globeView.tsx', () => ({
  GlobeView: ({ gp }: { gp: IssGpData | null }) => (
    <section aria-label="Live ISS">{gp ? 'Live globe' : 'Waiting for the element set.'}</section>
  ),
}))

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

afterEach(() => {
  cleanup()
})

function Shell({ loadGp }: { loadGp: () => Promise<IssGpData> }) {
  const mission = useMissionViewModel(loadGp)
  return <MissionView mission={mission} />
}

describe('MissionView', () => {
  it('renders the globe and catalog sync without the mission status placeholder', async () => {
    render(<Shell loadGp={async () => iss} />)

    expect(screen.queryByRole('heading', { name: 'Mission status' })).toBeNull()
    expect(screen.queryByText(/Active phase/)).toBeNull()
    expect(screen.queryByText('Ground systems')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Catalog sync' })).toBeTruthy()
    expect(screen.getByLabelText('Live ISS')).toBeTruthy()
    expect(screen.getByText('Loading elements.')).toBeTruthy()

    await waitFor(() => {
      expect(screen.getByText('ISS (ZARYA) · NORAD 25544', { selector: '.sync__identity' })).toBeTruthy()
    })
    expect(screen.getByText('Live globe')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Mission status' })).toBeNull()
  })

  it('shows a catalog error and still omits mission status', async () => {
    render(
      <Shell
        loadGp={async () => {
          throw new Error('Catalog sync failed')
        }}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Catalog sync failed')
    })
    expect(screen.queryByRole('heading', { name: 'Mission status' })).toBeNull()
    expect(screen.getByLabelText('Live ISS').textContent).toBe('Waiting for the element set.')
  })
})
