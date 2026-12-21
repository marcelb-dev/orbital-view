/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobeState } from './globeModel.ts'
import {
  DEFAULT_ALTITUDE,
  FOLLOW_MS,
  LOCK_ALTITUDE,
  LOCK_ON_MS,
  RECENTER_MS,
  RETURN_MS,
} from './cameraLock.ts'
import { CatalogSync } from '../Hud/catalogSync.tsx'
import { TOOLTIP_LINGER_MS } from '../Hud/objectNameTooltip.ts'
import { resetIssHtmlDatum, resetIssRingDatum } from '../Objects/Iss/issMarker.ts'
import { issIdentity } from '../Objects/Iss/issModel.ts'
import { GlobeView } from './globeView.tsx'

const pointOfView = vi.fn()
const ringsData = vi.fn()
const htmlElementsData = vi.fn()
const globeMount = vi.hoisted(() => ({
  webglAvailable: true,
  throwOnInit: false,
}))
const htmlLayer = vi.hoisted(() => ({
  host: null as HTMLElement | null,
  factory: null as null | (() => HTMLElement),
  datum: null as unknown,
  node: null as HTMLElement | null,
}))

vi.mock('./webgl.ts', () => ({
  isWebGlAvailable: () => globeMount.webglAvailable,
}))

vi.mock('globe.gl', () => {
  function digestHtml(data: unknown) {
    htmlElementsData(data)
    const next = Array.isArray(data) ? data[0] : null
    if (!next) {
      htmlLayer.node?.remove()
      htmlLayer.node = null
      htmlLayer.datum = null
      return
    }
    if (htmlLayer.datum !== next) {
      htmlLayer.node?.remove()
      htmlLayer.node = htmlLayer.factory?.() ?? null
      if (htmlLayer.node && htmlLayer.host) htmlLayer.host.append(htmlLayer.node)
      htmlLayer.datum = next
    }
  }

  function createGlobe(host: HTMLElement) {
    htmlLayer.host = host
    const globe: Record<string | symbol, unknown> = {}
    const proxy: typeof globe = new Proxy(globe, {
      get(_target, prop) {
        if (prop === 'pointOfView') {
          return (...args: unknown[]) => {
            if (args.length === 0) return { lat: 12.5, lng: 40, altitude: 2.2 }
            return pointOfView(...args)
          }
        }
        if (prop === 'ringsData') {
          return (data: unknown) => {
            ringsData(data)
            return proxy
          }
        }
        if (prop === 'htmlElement') {
          return (factory: () => HTMLElement) => {
            htmlLayer.factory = factory
            return proxy
          }
        }
        if (prop === 'htmlElementsData') {
          return (data: unknown) => {
            digestHtml(data)
            return proxy
          }
        }
        if (prop === '_destructor') {
          return () => {
            htmlLayer.node?.remove()
            htmlLayer.node = null
            htmlLayer.datum = null
            htmlLayer.factory = null
            htmlLayer.host = null
          }
        }
        if (prop === 'width' || prop === 'height') return vi.fn()
        if (prop === 'scene') {
          return () => ({
            add: vi.fn(),
            remove: vi.fn(),
          })
        }
        if (prop === 'getCoords') return () => ({ x: 0, y: 0, z: 0 })
        return () => proxy
      },
    })
    return proxy
  }

  return {
    default: vi.fn(function Globe(host: HTMLElement) {
      if (globeMount.throwOnInit) throw new Error('WebGL init failed')
      return createGlobe(host)
    }),
  }
})

vi.mock('../Objects/Iss/issMesh.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../Objects/Iss/issMesh.ts')>()
  return {
    ...actual,
    ensureIssModelLoaded: () => Promise.resolve(null),
    disposeIssResources: () => {},
  }
})

const globeState: GlobeState = {
  position: null,
  marker: null,
  track: [],
}

vi.mock('./globeViewModel.ts', () => ({
  useGlobeViewModel: () => globeState,
}))

function setStation(lat: number, lng: number) {
  globeState.position = {
    lat,
    lng,
    altitudeKm: 420,
    velocityKmS: 7.66,
    timestampIso: '2026-12-18T12:00:00.000Z',
  }
  globeState.marker = { lat, lng, alt: 420 / 6371 }
}

function lockButton() {
  return screen.getByRole('button', { name: /Lock on ISS|Following ISS/ })
}

function recenterButton() {
  return screen.getByRole('button', { name: 'Recenter on ISS' })
}

function refreshButton() {
  return screen.getByRole('button', { name: 'Refresh page', hidden: true })
}

function globeStage() {
  const stage = document.querySelector('.globe__stage')
  if (!(stage instanceof HTMLElement)) throw new Error('missing globe stage')
  return stage
}

function setPageVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  })
}

beforeEach(() => {
  pointOfView.mockReset()
  ringsData.mockReset()
  htmlElementsData.mockReset()
  htmlLayer.host = null
  htmlLayer.factory = null
  htmlLayer.datum = null
  htmlLayer.node = null
  resetIssRingDatum()
  resetIssHtmlDatum()
  setPageVisibility('visible')
  globeMount.webglAvailable = true
  globeMount.throwOnInit = false
  globeState.position = null
  globeState.marker = null
  globeState.track = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('GlobeView telemetry', () => {
  it('shows live ISS speed in km/h with km/s as a reference', () => {
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)

    const readout = document.querySelector('.globe__readout')
    expect(readout?.textContent).toContain('Lat')
    expect(readout?.textContent).toContain('12.50°')
    expect(readout?.textContent).toContain('Lng')
    expect(readout?.textContent).toContain('40.00°')
    expect(readout?.textContent).toContain('Alt')
    expect(readout?.textContent).toContain('420.0 km')
    expect(readout?.textContent).toContain('Speed')
    expect(readout?.textContent).toContain('27,576 km/h (7.66 km/s)')
    expect(readout?.textContent).not.toMatch(/Speed\s+7\.66 km\/s/)
  })

  it('waits for the element set before showing speed', () => {
    render(<GlobeView gp={null} />)

    const readout = document.querySelector('.globe__readout')
    expect(readout?.textContent).toBe('Waiting for the element set.')
    expect(readout?.textContent).not.toContain('km/h')
  })
})

describe('GlobeView lock-on', () => {
  it('renders a disabled lock toggle until the ISS position is loaded', () => {
    render(<GlobeView gp={null} />)

    const button = lockButton()
    expect(button.textContent).toBe('Lock on ISS')
    expect(button).toHaveProperty('disabled', true)
    expect(button.getAttribute('aria-pressed')).toBe('false')
  })

  it('toggles aria-pressed and the button label when clicked', () => {
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)

    const button = lockButton()
    expect(button).toHaveProperty('disabled', false)
    expect(button.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.textContent).toBe('Following ISS')

    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.textContent).toBe('Lock on ISS')
  })

  it('centers and zooms in on the ISS when lock-on is enabled', () => {
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)
    pointOfView.mockClear()

    fireEvent.click(lockButton())

    expect(pointOfView).toHaveBeenCalledWith(
      { lat: 12.5, lng: 40, altitude: LOCK_ALTITUDE },
      LOCK_ON_MS,
    )
  })

  it('follows later ISS positions with an instant recenter that leaves zoom alone', () => {
    setStation(12.5, 40)
    const { rerender } = render(<GlobeView gp={null} />)
    fireEvent.click(lockButton())
    pointOfView.mockClear()

    setStation(13.1, 41.4)
    rerender(<GlobeView gp={null} />)

    expect(FOLLOW_MS).toBe(0)
    expect(pointOfView).toHaveBeenCalledTimes(1)
    expect(pointOfView).toHaveBeenCalledWith({ lat: 13.1, lng: 41.4 }, 0)
    expect(pointOfView.mock.calls[0]?.[0]).not.toHaveProperty('altitude')
  })

  it('stops tracking after the toggle is turned off', () => {
    setStation(12.5, 40)
    const { rerender } = render(<GlobeView gp={null} />)
    fireEvent.click(lockButton())
    fireEvent.click(lockButton())
    pointOfView.mockClear()

    setStation(13.1, 41.4)
    rerender(<GlobeView gp={null} />)

    expect(pointOfView).not.toHaveBeenCalled()
    expect(lockButton().getAttribute('aria-pressed')).toBe('false')
  })

  it('keeps lock-on during a drag, pauses tracking, then returns without changing altitude', () => {
    setStation(12.5, 40)
    const { rerender } = render(<GlobeView gp={null} />)
    fireEvent.click(lockButton())
    const stage = globeStage()

    fireEvent.pointerDown(stage, { clientX: 40, clientY: 40, pointerId: 1 })
    fireEvent.pointerMove(stage, { clientX: 52, clientY: 40, pointerId: 1 })
    expect(lockButton().getAttribute('aria-pressed')).toBe('true')

    pointOfView.mockClear()
    setStation(13.1, 41.4)
    rerender(<GlobeView gp={null} />)
    expect(pointOfView).not.toHaveBeenCalled()

    fireEvent.pointerUp(stage, { clientX: 52, clientY: 40, pointerId: 1 })
    expect(lockButton().getAttribute('aria-pressed')).toBe('true')
    expect(pointOfView).toHaveBeenCalledWith({ lat: 13.1, lng: 41.4 }, RETURN_MS)
    expect(pointOfView.mock.calls[0]?.[0]).not.toHaveProperty('altitude')
  })

  it('returns to the ISS after pointercancel without dropping lock-on', () => {
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)
    fireEvent.click(lockButton())
    const stage = globeStage()

    fireEvent.pointerDown(stage, { clientX: 40, clientY: 40, pointerId: 1 })
    fireEvent.pointerMove(stage, { clientX: 52, clientY: 48, pointerId: 1 })
    pointOfView.mockClear()
    fireEvent.pointerCancel(stage, { clientX: 52, clientY: 48, pointerId: 1 })

    expect(lockButton().getAttribute('aria-pressed')).toBe('true')
    expect(pointOfView).toHaveBeenCalledWith({ lat: 12.5, lng: 40 }, RETURN_MS)
    expect(pointOfView.mock.calls[0]?.[0]).not.toHaveProperty('altitude')
  })

  it('does not recenter on a click-sized pointer move, and cancels a glide on wheel zoom', () => {
    setStation(12.5, 40)
    const { rerender } = render(<GlobeView gp={null} />)
    fireEvent.click(lockButton())
    const stage = globeStage()

    fireEvent.pointerDown(stage, { clientX: 40, clientY: 40, pointerId: 1 })
    fireEvent.pointerMove(stage, { clientX: 43, clientY: 41, pointerId: 1 })
    pointOfView.mockClear()
    fireEvent.pointerUp(stage, { clientX: 43, clientY: 41, pointerId: 1 })
    expect(pointOfView).not.toHaveBeenCalled()
    expect(lockButton().getAttribute('aria-pressed')).toBe('true')

    fireEvent.wheel(stage, { deltaY: 80 })
    expect(pointOfView).toHaveBeenCalledWith({ lat: 12.5, lng: 40 }, FOLLOW_MS)
    expect(pointOfView.mock.calls[0]?.[0]).not.toHaveProperty('altitude')

    pointOfView.mockClear()
    setStation(13.1, 41.4)
    rerender(<GlobeView gp={null} />)
    expect(pointOfView).toHaveBeenCalledWith({ lat: 13.1, lng: 41.4 }, FOLLOW_MS)
  })
})

describe('GlobeView ISS ring visibility', () => {
  it('does not clear or remount the ISS ring when the tab is hidden and shown again', () => {
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)
    const firstRing = ringsData.mock.calls.at(-1)?.[0]?.[0]
    expect(firstRing).toEqual({ lat: 12.5, lng: 40, alt: 420 / 6371 })

    ringsData.mockClear()
    setPageVisibility('hidden')
    fireEvent(document, new Event('visibilitychange'))
    setPageVisibility('visible')
    fireEvent(document, new Event('visibilitychange'))
    setPageVisibility('hidden')
    fireEvent(document, new Event('visibilitychange'))
    setPageVisibility('visible')
    fireEvent(document, new Event('visibilitychange'))

    expect(ringsData).not.toHaveBeenCalledWith([])
    expect(ringsData).not.toHaveBeenCalled()
    expect(firstRing).toEqual({ lat: 12.5, lng: 40, alt: 420 / 6371 })
  })

  it('keeps the same ring datum when the live ISS position updates', () => {
    setStation(12.5, 40)
    const { rerender } = render(<GlobeView gp={null} />)
    const firstRing = ringsData.mock.calls.at(-1)?.[0]?.[0]
    expect(firstRing).toEqual({ lat: 12.5, lng: 40, alt: 420 / 6371 })

    setStation(13.1, 41.4)
    rerender(<GlobeView gp={null} />)
    const nextRing = ringsData.mock.calls.at(-1)?.[0]?.[0]

    expect(nextRing).toBe(firstRing)
    expect(nextRing).toEqual({ lat: 13.1, lng: 41.4, alt: 420 / 6371 })
  })
})

describe('GlobeView HUD GitHub link', () => {
  it('keeps a GitHub link with a safe rel in the HUD', () => {
    render(<GlobeView gp={null} />)

    const link = screen.getByRole('link', { name: 'GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/marcelb-dev/orbital-view')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })
})

describe('GlobeView WebGL fallback', () => {
  it('shows a fallback notice and keeps telemetry and GitHub when WebGL is unavailable', () => {
    globeMount.webglAvailable = false
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)

    expect(screen.getByRole('status').textContent).toContain('3D WebGL is unavailable')
    expect(screen.getByRole('status').textContent).toMatch(/hardware acceleration|corporate/i)
    expect(document.querySelector('.globe__stage')).toBeNull()
    expect(document.querySelector('.globe__readout')?.textContent).toContain('12.50°')
    expect(screen.getByRole('link', { name: 'GitHub' }).getAttribute('href')).toBe(
      'https://github.com/marcelb-dev/orbital-view',
    )
    expect(lockButton()).toHaveProperty('disabled', true)
    expect(recenterButton()).toHaveProperty('disabled', true)
  })

  it('shows the same fallback when globe.gl initialization throws', () => {
    globeMount.throwOnInit = true
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)

    expect(screen.getByRole('status').textContent).toContain('3D WebGL is unavailable')
    expect(document.querySelector('.globe__readout')?.textContent).toContain('40.00°')
    expect(screen.getByRole('link', { name: 'GitHub' })).toBeTruthy()
  })
})

describe('GlobeView ISS label tooltip', () => {
  it('keeps the open tooltip and the same HTML label node across 1s ISS position updates', () => {
    setStation(12.5, 40)
    const { rerender } = render(<GlobeView gp={null} />)

    const label = document.querySelector('.iss-label')
    const text = document.querySelector('.iss-label__text')
    if (!(label instanceof HTMLElement) || !(text instanceof HTMLElement)) {
      throw new Error('missing ISS label')
    }
    const firstDatum = htmlElementsData.mock.calls.at(-1)?.[0]?.[0]
    expect(firstDatum).toEqual({ lat: 12.5, lng: 40, alt: 420 / 6371 })

    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    expect(document.querySelector('.object-tooltip')?.textContent).toBe(issIdentity.fullName)

    setStation(13.1, 41.4)
    rerender(<GlobeView gp={null} />)
    setStation(13.8, 42.2)
    rerender(<GlobeView gp={null} />)

    const nextDatum = htmlElementsData.mock.calls.at(-1)?.[0]?.[0]
    expect(nextDatum).toBe(firstDatum)
    expect(nextDatum).toEqual({ lat: 13.8, lng: 42.2, alt: 420 / 6371 })
    expect(document.querySelector('.iss-label')).toBe(label)
    expect(document.querySelector('.object-tooltip')?.textContent).toBe(issIdentity.fullName)
  })

  it('lets the globe tooltip linger after the ISS drifts away, then dismisses on globe click', () => {
    vi.useFakeTimers()
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)

    const text = document.querySelector('.iss-label__text')
    if (!(text instanceof HTMLElement)) throw new Error('missing ISS label')
    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    expect(document.querySelector('.object-tooltip')?.textContent).toBe(issIdentity.fullName)

    text.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
    expect(document.querySelector('.object-tooltip')?.textContent).toBe(issIdentity.fullName)
    vi.advanceTimersByTime(TOOLTIP_LINGER_MS - 1)
    expect(document.querySelector('.object-tooltip')?.textContent).toBe(issIdentity.fullName)

    fireEvent.pointerDown(globeStage())
    expect(document.querySelector('.object-tooltip')).toBeNull()
  })
})

describe('GlobeView recenter', () => {
  it('renders a disabled Recenter control until the ISS position is loaded', () => {
    render(<GlobeView gp={null} />)

    const button = recenterButton()
    expect(button).toHaveProperty('disabled', true)
    expect(button.closest('.globe__stage')).toBeNull()
    expect(button.querySelector('svg')).toBeTruthy()
  })

  it('flies the camera back to the live ISS at the default overview altitude', () => {
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)
    pointOfView.mockClear()

    fireEvent.click(recenterButton())

    expect(pointOfView).toHaveBeenCalledWith(
      { lat: 12.5, lng: 40, altitude: DEFAULT_ALTITUDE },
      RECENTER_MS,
    )
    expect(DEFAULT_ALTITUDE).toBe(2.2)
  })

  it('uses the latest ISS coordinates after the station has moved', () => {
    setStation(12.5, 40)
    const { rerender } = render(<GlobeView gp={null} />)
    setStation(-8.4, 151.2)
    rerender(<GlobeView gp={null} />)
    pointOfView.mockClear()

    fireEvent.click(recenterButton())

    expect(pointOfView).toHaveBeenCalledWith(
      { lat: -8.4, lng: 151.2, altitude: DEFAULT_ALTITUDE },
      RECENTER_MS,
    )
  })

  it('snaps instantly when the visitor prefers reduced motion', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: true }),
    )
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)
    pointOfView.mockClear()

    fireEvent.click(recenterButton())

    expect(pointOfView).toHaveBeenCalledWith(
      { lat: 12.5, lng: 40, altitude: DEFAULT_ALTITUDE },
      0,
    )
  })

  it('does not drop lock-on when recentering', () => {
    setStation(12.5, 40)
    render(<GlobeView gp={null} />)
    fireEvent.click(lockButton())
    pointOfView.mockClear()

    fireEvent.click(recenterButton())

    expect(lockButton().getAttribute('aria-pressed')).toBe('true')
    expect(pointOfView).toHaveBeenCalledWith(
      { lat: 12.5, lng: 40, altitude: DEFAULT_ALTITUDE },
      RECENTER_MS,
    )
  })

  it('dismisses an open catalog popover and ISS tooltip', () => {
    setStation(12.5, 40)
    render(
      <GlobeView
        gp={null}
        catalog={
          <CatalogSync
            catalog={{
              kind: 'ready',
              ageLabel: 'CelesTrak data: 10.9h old',
              refreshLabel: 'Last refresh: 1.3h ago',
              freshness: 'Valid',
              orbitSummary: 'ISS orbit: ~93 min (~15.5/day)',
            }}
          />
        }
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Catalog sync/ }))
    expect(screen.getByRole('heading', { name: 'Catalog sync' })).toBeTruthy()

    const text = document.querySelector('.iss-label__text')
    if (!(text instanceof HTMLElement)) throw new Error('missing ISS label')
    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    expect(document.querySelector('.object-tooltip')?.textContent).toBe(issIdentity.fullName)

    fireEvent.pointerDown(recenterButton())
    fireEvent.click(recenterButton())

    expect(screen.queryByRole('heading', { name: 'Catalog sync' })).toBeNull()
    expect(document.querySelector('.object-tooltip')).toBeNull()
  })
})

describe('GlobeView refresh', () => {
  it('reloads the page through the injectable handler', () => {
    const reloadPage = vi.fn()
    render(<GlobeView gp={null} reloadPage={reloadPage} />)

    const button = refreshButton()
    expect(button.closest('.globe__stage')).toBeNull()
    expect(button.querySelector('svg')).toBeTruthy()

    fireEvent.click(button)
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })

  it('defaults to window.location.reload when no handler is passed', () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    render(<GlobeView gp={null} />)

    fireEvent.click(refreshButton())
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
