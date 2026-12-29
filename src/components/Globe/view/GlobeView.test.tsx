/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GlobeView } from './GlobeView.tsx'

const viewModel = vi.hoisted(() => ({
  position: null as null | {
    lat: number
    lng: number
    altitudeKm: number
    velocityKmS: number
    timestampIso: string
  },
  locked: false,
  webglBlocked: true,
  toggleLock: vi.fn(),
  recenterOnIss: vi.fn(),
}))

vi.mock('../viewmodel/globeViewModel.ts', () => ({
  useGlobeViewModel: () => ({
    ...viewModel,
    marker: null,
    track: [],
    hostRef: { current: null },
    globeRef: { current: null },
    arrowRef: { current: null },
    aimed: { current: false },
    rollRef: { current: 0 },
    onUnavailable: vi.fn(),
    onPointerDown: vi.fn(),
    onPointerMove: vi.fn(),
    onPointerEnd: vi.fn(),
    onWheel: vi.fn(),
  }),
}))

beforeEach(() => {
  viewModel.position = null
  viewModel.locked = false
  viewModel.webglBlocked = true
  viewModel.toggleLock.mockClear()
  viewModel.recenterOnIss.mockClear()
})

afterEach(() => {
  cleanup()
})

describe('GlobeView', () => {
  it('renders fallback and waiting telemetry when WebGL and position are unavailable', () => {
    render(<GlobeView gp={null} />)

    expect(screen.getByRole('status').textContent).toContain('3D WebGL is unavailable')
    expect(document.querySelector('.globe__readout')?.textContent).toBe(
      'Waiting for the element set.',
    )
    expect(screen.getByRole('button', { name: /Lock on ISS/ })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Recenter on ISS' })).toHaveProperty(
      'disabled',
      true,
    )
    expect(screen.getByRole('button', { name: 'Globe controls' })).toBeTruthy()
    expect(document.querySelectorAll('.globe__help-toggle')).toHaveLength(1)
    expect(document.querySelectorAll('.controls-hint__info')).toHaveLength(0)
    expect(
      screen.getByRole('switch', { name: 'Show past orbits and the upcoming path' }),
    ).toHaveProperty('disabled', true)
  })

  it('renders telemetry and passes control actions to the view-model', () => {
    viewModel.webglBlocked = false
    viewModel.position = {
      lat: 12.5,
      lng: 40,
      altitudeKm: 420,
      velocityKmS: 7.66,
      timestampIso: '2026-12-18T12:00:00.000Z',
    }
    const reloadPage = vi.fn()
    render(<GlobeView gp={null} reloadPage={reloadPage} />)

    const readout = document.querySelector('.globe__readout')
    expect(readout?.textContent).toContain('12.50°')
    expect(readout?.textContent).toContain('40.00°')
    expect(readout?.textContent).toContain('420.0 km')
    expect(readout?.textContent).toContain('27,576 km/h (7.66 km/s)')

    fireEvent.click(screen.getByRole('button', { name: /Lock on ISS/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Recenter on ISS' }))
    fireEvent.click(screen.getByRole('button', { name: 'Refresh page' }))

    expect(viewModel.toggleLock).toHaveBeenCalledOnce()
    expect(viewModel.recenterOnIss).toHaveBeenCalledOnce()
    expect(reloadPage).toHaveBeenCalledOnce()

    const trail = screen.getByRole('switch', {
      name: 'Show past orbits and the upcoming path',
    })
    expect(trail.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(trail)
    expect(trail.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Orbit trail settings' }))
    expect(screen.getByRole('heading', { name: 'Orbit trail' })).toBeTruthy()
  })

  it('shows the GitHub project link in the HUD', () => {
    render(<GlobeView gp={null} />)
    const link = screen.getByRole('link', { name: 'GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/marcelb-dev/orbital-view')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })
})
