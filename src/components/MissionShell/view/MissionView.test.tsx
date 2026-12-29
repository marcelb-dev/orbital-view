/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { issIdentity } from '../../Objects/Iss/index.ts'
import { useState, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IssGpData } from '../../../services/celestrak.ts'
import type { IssGpMeta } from '../../../services/issGpMeta.ts'
import { ISS_GP_REFRESH_INTERVAL_MS } from '../../../services/issGpRefresh.ts'
import { MissionView } from './MissionView.tsx'
import { useMissionViewModel, type RefreshIssGpCatalog } from '../viewmodel/missionViewModel.ts'

vi.mock('../../Globe/index.ts', () => ({
  GlobeView: ({ gp, catalog }: { gp: IssGpData | null; catalog?: ReactNode }) => {
    const [locked, setLocked] = useState(false)
    return (
      <section aria-label="Live ISS" data-epoch={gp?.epoch ?? ''}>
        {gp ? 'Live globe' : 'Waiting for the element set.'}
        <button type="button" onClick={() => setLocked(true)}>
          {locked ? 'Following ISS' : 'Lock on ISS'}
        </button>
        {catalog}
      </section>
    )
  },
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

const skipRefresh: RefreshIssGpCatalog = async () => null

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function Shell({
  loadGp,
  loadMeta = async () => null,
  refreshCatalog = skipRefresh,
}: {
  loadGp: () => Promise<IssGpData>
  loadMeta?: () => Promise<IssGpMeta | null>
  refreshCatalog?: RefreshIssGpCatalog
}) {
  const mission = useMissionViewModel(loadGp, loadMeta, refreshCatalog)
  return <MissionView mission={mission} />
}

describe('MissionView', () => {
  it('renders the globe and a collapsed catalog sync without the mission status placeholder', async () => {
    render(<Shell loadGp={async () => iss} />)

    expect(screen.queryByRole('heading', { name: 'Mission status' })).toBeNull()
    expect(screen.queryByText(/Active phase/)).toBeNull()
    expect(screen.queryByText('Ground systems')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Orbital View' })).toBeTruthy()
    expect(screen.getByText('Real-time 3D satellite tracker')).toBeTruthy()
    expect(document.querySelector('.shell__target')?.textContent).toBe('ISS (ZARYA) · NORAD 25544')
    expect(screen.getByLabelText('Live ISS')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Catalog sync/ }).getAttribute('aria-expanded')).toBe(
      'false',
    )
    expect(screen.getByRole('button', { name: /Catalog sync/ }).textContent).toContain('Loading')
    expect(screen.queryByText('Loading elements.')).toBeNull()

    await waitFor(() => {
      expect(screen.getByText('Live globe')).toBeTruthy()
    })
    expect(screen.getByRole('button', { name: /Catalog sync/ }).textContent).toMatch(
      /Current|Aging|Stale/,
    )
    expect(screen.queryByRole('heading', { name: 'Mission status' })).toBeNull()
    expect(screen.queryByText('ISS orbit: ~93 min (~15.5/day)')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Catalog sync/ }))
    expect(screen.getByText('CelesTrak · every 6h')).toBeTruthy()
    expect(screen.getByText(/^CelesTrak data: .+ old$/)).toBeTruthy()
    expect(screen.queryByText(/^Last refresh:/)).toBeNull()
    expect(screen.getByText('ISS orbit: ~93 min (~15.5/day)')).toBeTruthy()
    expect(
      screen.getByText(
        "Live position is calculated every second from CelesTrak's latest orbital snapshot (published every ~6–12h, accurate for 24h+).",
      ),
    ).toBeTruthy()
    expect(screen.getAllByText(/^(Current|Aging|Stale)$/).length).toBeGreaterThan(0)
    expect(screen.queryByText('ISS (ZARYA) · NORAD 25544', { selector: '.sync__identity' })).toBeNull()
    expect(screen.queryByText(/Epoch /)).toBeNull()
    expect(screen.queryByText(/Mean motion/)).toBeNull()
    expect(screen.queryByText(/Inclination/)).toBeNull()
    expect(screen.queryByText(/Eccentricity/)).toBeNull()
    expect(screen.queryByText(/Rev /)).toBeNull()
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
      expect(screen.getByRole('button', { name: /Catalog sync/ }).textContent).toContain('Error')
    })
    fireEvent.click(screen.getByRole('button', { name: /Catalog sync/ }))
    expect(screen.getByRole('alert').textContent).toBe('Catalog sync failed')
    expect(screen.queryByRole('heading', { name: 'Mission status' })).toBeNull()
    expect(screen.getByLabelText('Live ISS').textContent).toContain('Waiting for the element set.')
  })

  it('reveals the ISS full name when the HUD object name is hovered or focused', () => {
    render(<Shell loadGp={async () => iss} />)

    const name = screen.getByText(issIdentity.label)
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.mouseEnter(name)
    expect(screen.getByRole('tooltip').textContent).toBe('International Space Station')
    fireEvent.mouseLeave(name)
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.pointerUp(name, { pointerType: 'touch' })
    expect(screen.getByRole('tooltip').textContent).toBe('International Space Station')
    fireEvent.pointerUp(name, { pointerType: 'touch' })
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.focus(name)
    expect(screen.getByRole('tooltip').textContent).toBe(issIdentity.fullName)
    fireEvent.blur(name)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('shows Current on the catalog sync badge for a 12.3h-old orbital snapshot', async () => {
    const recentIss = {
      ...iss,
      epoch: new Date(Date.now() - 12.3 * 60 * 60 * 1000).toISOString(),
    }
    render(<Shell loadGp={async () => recentIss} />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Catalog sync/ }).textContent).toContain('Current')
    })
    fireEvent.click(screen.getByRole('button', { name: /Catalog sync/ }))
    expect(screen.getByText(/^CelesTrak data: .+ old$/)).toBeTruthy()
    expect(screen.getAllByText('Current').length).toBeGreaterThan(0)
    expect(screen.queryByText('Valid')).toBeNull()
    expect(screen.queryByText('Aging')).toBeNull()
    expect(screen.queryByText('Fresh')).toBeNull()
  })

  it('shows last refresh time and CelesTrak data age together in the catalog popover', async () => {
    const recentIss = {
      ...iss,
      epoch: new Date(Date.now() - 19.3 * 60 * 60 * 1000).toISOString(),
    }
    render(
      <Shell
        loadGp={async () => recentIss}
        loadMeta={async () => ({
          syncedAt: new Date(Date.now() - 1.3 * 60 * 60 * 1000).toISOString(),
        })}
      />,
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Catalog sync/ }).textContent).toContain('Current')
    })
    expect(screen.getByRole('button', { name: /Catalog sync/ }).textContent).not.toMatch(
      /Last refresh|CelesTrak data/,
    )

    fireEvent.click(screen.getByRole('button', { name: /Catalog sync/ }))
    expect(screen.getByText(/^Last refresh: .+ ago$/)).toBeTruthy()
    expect(screen.getByText(/^CelesTrak data: .+ old$/)).toBeTruthy()
    expect(screen.getAllByText('Current').length).toBeGreaterThan(0)
  })

  it('swaps in newer catalog data without closing the popover or resetting globe controls', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
    const agingIss = {
      ...iss,
      epoch: '2026-12-21T06:00:00.000Z',
    }
    const freshIss = {
      ...iss,
      epoch: '2026-12-22T10:00:00.000Z',
    }
    const refreshCatalog = vi.fn<RefreshIssGpCatalog>(async () => ({
      gp: freshIss,
      meta: { syncedAt: '2026-12-22T11:50:00Z' },
    }))

    render(
      <Shell
        loadGp={async () => agingIss}
        loadMeta={async () => ({ syncedAt: '2026-12-21T08:00:00Z' })}
        refreshCatalog={refreshCatalog}
      />,
    )

    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByRole('button', { name: /Catalog sync/ }).textContent).toContain('Aging')

    fireEvent.click(screen.getByRole('button', { name: /Catalog sync/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Lock on ISS' }))
    expect(screen.getByRole('button', { name: /Catalog sync/ }).getAttribute('aria-expanded')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: 'Following ISS' })).toBeTruthy()
    expect(screen.getByText('Last refresh: 1.2d ago')).toBeTruthy()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    })

    expect(refreshCatalog).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Live ISS').getAttribute('data-epoch')).toBe(freshIss.epoch)
    expect(screen.getByRole('button', { name: /Catalog sync/ }).getAttribute('aria-expanded')).toBe(
      'true',
    )
    expect(screen.getByRole('heading', { name: 'Catalog sync' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Following ISS' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Catalog sync/ }).textContent).toContain('Current')
    expect(screen.getByText('Last refresh: 20m ago')).toBeTruthy()
    expect(screen.getByText('CelesTrak data: 2.2h old')).toBeTruthy()
  })
})
