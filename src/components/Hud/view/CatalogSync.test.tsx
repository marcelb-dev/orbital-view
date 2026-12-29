/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { CatalogSyncView } from '../../MissionShell/viewmodel/missionViewModel.ts'
import { CatalogSync } from './CatalogSync.tsx'

const ready: CatalogSyncView = {
  kind: 'ready',
  ageLabel: 'CelesTrak data: 10.9h old',
  refreshLabel: 'Last refresh: 1.3h ago',
  freshness: 'Current',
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
    expect(toggle().textContent).toContain('Current')
    expect(screen.queryByRole('heading', { name: 'Catalog sync' })).toBeNull()
    expect(screen.queryByText('ISS orbit: ~93 min (~15.5/day)')).toBeNull()
    expect(screen.queryByText('CelesTrak · every 6h')).toBeNull()
    expect(screen.queryByText('Last refresh: 1.3h ago')).toBeNull()
    expect(screen.queryByText('CelesTrak data: 10.9h old')).toBeNull()
    expect(screen.queryByText(accuracyNote)).toBeNull()
    expect(screen.queryByText('Lighting shows real day and night for the current time.')).toBeNull()
  })

  it('expands on click, then closes on a second click and on Escape', () => {
    render(<CatalogSync catalog={ready} />)

    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Catalog sync' })).toBeTruthy()
    expect(screen.getByText('CelesTrak · every 6h')).toBeTruthy()
    expect(screen.getByText('Last refresh: 1.3h ago')).toBeTruthy()
    expect(screen.getByText('CelesTrak data: 10.9h old')).toBeTruthy()
    expect(screen.getByText('ISS orbit: ~93 min (~15.5/day)')).toBeTruthy()
    expect(screen.getByText(accuracyNote)).toBeTruthy()
    expect(screen.getByText('Lighting shows real day and night for the current time.')).toBeTruthy()
    expect(screen.getAllByText('Current').length).toBeGreaterThan(0)
    expect(screen.queryByText('Valid')).toBeNull()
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

  it('stays open when the pointer goes down inside the panel', () => {
    render(<CatalogSync catalog={ready} />)

    fireEvent.click(toggle())
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'Catalog sync' }))

    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Catalog sync' })).toBeTruthy()
  })

  it('toggles closed when the trigger is pressed after the panel is open', () => {
    render(<CatalogSync catalog={ready} />)

    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')

    fireEvent.pointerDown(toggle())
    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('heading', { name: 'Catalog sync' })).toBeNull()
  })

  it('closes when the globe canvas receives pointerdown, even if the canvas stops propagation', () => {
    render(
      <>
        <canvas
          data-testid="globe-canvas"
          onPointerDown={(event) => {
            event.stopPropagation()
          }}
        />
        <CatalogSync catalog={ready} />
      </>,
    )

    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')

    const canvas = screen.getByTestId('globe-canvas')
    canvas.addEventListener('pointerdown', (event) => {
      event.stopPropagation()
    })
    fireEvent.pointerDown(canvas)

    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('heading', { name: 'Catalog sync' })).toBeNull()
  })

  it('closes on a canvas click as well as pointerdown', () => {
    render(
      <>
        <canvas data-testid="globe-canvas" />
        <CatalogSync catalog={ready} />
      </>,
    )

    fireEvent.click(toggle())
    fireEvent.pointerDown(screen.getByTestId('globe-canvas'))
    fireEvent.click(screen.getByTestId('globe-canvas'))

    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('heading', { name: 'Catalog sync' })).toBeNull()
  })

  it('still shows CelesTrak age and the freshness badge when last refresh is unavailable', () => {
    render(
      <CatalogSync
        catalog={{
          ...ready,
          refreshLabel: null,
        }}
      />,
    )

    fireEvent.click(toggle())
    expect(screen.queryByText(/^Last refresh:/)).toBeNull()
    expect(screen.getByText('CelesTrak data: 10.9h old')).toBeTruthy()
    expect(screen.getAllByText('Current').length).toBeGreaterThan(0)
    expect(screen.getByText('ISS orbit: ~93 min (~15.5/day)')).toBeTruthy()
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
