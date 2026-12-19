/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { CatalogSyncView } from '../MissionShell/missionViewModel.ts'
import { CatalogSync } from './catalogSync.tsx'

const ready: CatalogSyncView = {
  kind: 'ready',
  ageLabel: 'Orbit data: 10.9h old',
  freshness: 'Valid',
  orbitSummary: 'ISS orbit: ~93 min (~15.5/day)',
}

const accuracyNote =
  "Live position is calculated every second from CelesTrak's latest orbital snapshot (published every ~6–12h, accurate for 24h+)."

afterEach(() => {
  cleanup()
})

function toggle() {
  return screen.getByRole('button', { name: /Catalog sync/ })
}

describe('CatalogSync', () => {
  it('starts collapsed and hides the sync summary', () => {
    render(<CatalogSync catalog={ready} />)

    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(toggle().textContent).toContain('Valid')
    expect(screen.queryByRole('heading', { name: 'Catalog sync' })).toBeNull()
    expect(screen.queryByText('ISS orbit: ~93 min (~15.5/day)')).toBeNull()
    expect(screen.queryByText('CelesTrak · every 6h')).toBeNull()
    expect(screen.queryByText(accuracyNote)).toBeNull()
  })

  it('expands on click, then closes on a second click and on Escape', () => {
    render(<CatalogSync catalog={ready} />)

    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Catalog sync' })).toBeTruthy()
    expect(screen.getByText('CelesTrak · every 6h')).toBeTruthy()
    expect(screen.getByText('Orbit data: 10.9h old')).toBeTruthy()
    expect(screen.getByText('ISS orbit: ~93 min (~15.5/day)')).toBeTruthy()
    expect(screen.getByText(accuracyNote)).toBeTruthy()
    expect(screen.getAllByText('Valid').length).toBeGreaterThan(0)
    expect(screen.queryByText('Fresh')).toBeNull()
    expect(screen.queryByText('ISS (ZARYA) · NORAD 25544')).toBeNull()
    expect(screen.queryByText(/Epoch /)).toBeNull()
    expect(screen.queryByText(/Mean motion/)).toBeNull()
    expect(screen.queryByText(/Inclination/)).toBeNull()
    expect(screen.queryByText(/Eccentricity/)).toBeNull()
    expect(screen.queryByText(/Rev /)).toBeNull()

    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('ISS orbit: ~93 min (~15.5/day)')).toBeNull()

    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('heading', { name: 'Catalog sync' })).toBeNull()
  })

  it('shows Loading and Error badges on the collapsed toggle', () => {
    const { rerender } = render(<CatalogSync catalog={{ kind: 'loading' }} />)
    expect(toggle().textContent).toContain('Loading')
    expect(toggle().getAttribute('aria-expanded')).toBe('false')

    rerender(<CatalogSync catalog={{ kind: 'error', message: 'Catalog sync failed' }} />)
    expect(toggle().textContent).toContain('Error')
    fireEvent.click(toggle())
    expect(screen.getByRole('alert').textContent).toBe('Catalog sync failed')
  })
})
