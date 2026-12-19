/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { CatalogSyncView } from '../MissionShell/missionViewModel.ts'
import { CatalogSync } from './catalogSync.tsx'

const ready: CatalogSyncView = {
  kind: 'ready',
  identity: 'ISS (ZARYA) · NORAD 25544',
  epochUtc: '2026-12-18T05:21:43.628832 UTC',
  ageLabel: '6.6 h',
  freshness: 'Fresh',
  elements:
    'Mean motion 15.4991 revs/day · Inclination 51.6314° · Eccentricity 0.00069578 · Rev 60028',
}

afterEach(() => {
  cleanup()
})

function toggle() {
  return screen.getByRole('button', { name: /Catalog sync/ })
}

describe('CatalogSync', () => {
  it('starts collapsed and hides the orbital elements', () => {
    render(<CatalogSync catalog={ready} />)

    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(toggle().textContent).toContain('Fresh')
    expect(screen.queryByRole('heading', { name: 'Catalog sync' })).toBeNull()
    expect(screen.queryByText(/Mean motion 15.4991 revs\/day/)).toBeNull()
    expect(screen.queryByText('CelesTrak GP · 6h sync')).toBeNull()
  })

  it('expands on click, then closes on a second click and on Escape', () => {
    render(<CatalogSync catalog={ready} />)

    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Catalog sync' })).toBeTruthy()
    expect(screen.getByText('CelesTrak GP · 6h sync')).toBeTruthy()
    expect(screen.getByText('ISS (ZARYA) · NORAD 25544')).toBeTruthy()
    expect(screen.getByText('Epoch 2026-12-18T05:21:43.628832 UTC')).toBeTruthy()
    expect(screen.getByText('6.6 h')).toBeTruthy()
    expect(screen.getByText(/Mean motion 15.4991 revs\/day/)).toBeTruthy()
    expect(screen.getByText(/Inclination 51.6314°/)).toBeTruthy()
    expect(screen.getByText(/Eccentricity 0.00069578/)).toBeTruthy()
    expect(screen.getByText(/Rev 60028/)).toBeTruthy()

    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText(/Mean motion 15.4991 revs\/day/)).toBeNull()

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
