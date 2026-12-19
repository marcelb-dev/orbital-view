/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GlobeInstance } from 'globe.gl'
import type { IssPosition } from '../../../services/orbit.ts'
import { applyIssLook, createIssLabelElement, issLayerData, issMarkerFromPosition } from './issMarker.ts'
import { disposeIssResources } from './issMesh.ts'
import { issLook, issModelUrl } from './issModel.ts'

vi.mock('./issMesh.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./issMesh.ts')>()
  return {
    ...actual,
    ensureIssModelLoaded: () => Promise.resolve(null),
  }
})

const position: IssPosition = {
  lat: 12.5,
  lng: 40,
  altitudeKm: 420,
  velocityKmS: 7.66,
  timestampIso: '2026-12-18T12:00:00.000Z',
}

afterEach(() => {
  disposeIssResources()
})

describe('issMarkerFromPosition', () => {
  it('places the ISS object, ring, and HTML label on the live station coordinates', () => {
    const marker = issMarkerFromPosition(position)
    const alt = 420 / 6371

    expect(marker).toEqual({
      lat: 12.5,
      lng: 40,
      alt,
    })
    expect(marker).not.toHaveProperty('labelLat')
    expect(marker).not.toHaveProperty('labelLng')
    expect(marker).not.toHaveProperty('labelAlt')

    const layers = issLayerData(marker)
    expect(layers.objects).toEqual([marker])
    expect(layers.rings).toEqual([marker])
    expect(layers.htmlElements).toEqual([marker])
    expect(layers).not.toHaveProperty('labels')
    expect(layers).not.toHaveProperty('points')
  })

  it('clears the object, ring, and HTML label layers when there is no position', () => {
    expect(issLayerData(null)).toEqual({ objects: [], rings: [], htmlElements: [] })
  })
})

describe('createIssLabelElement', () => {
  it('builds a compact, non-interactive ISS label', () => {
    const label = createIssLabelElement()

    expect(label).toBeInstanceOf(HTMLDivElement)
    expect(label.className).toBe('iss-label')
    expect(label.textContent).toBe('ISS')
    expect(label.querySelector('.iss-label__text')?.textContent).toBe('ISS')
    expect(label.style.pointerEvents).toBe('none')
    expect(label.style.userSelect).toBe('none')
    expect(label.style.whiteSpace).toBe('nowrap')
  })
})

describe('applyIssLook', () => {
  it('wires the screen-space HTML label and leaves 3D labels unset', () => {
    const calls: Record<string, unknown[]> = {}
    const globe = new Proxy({} as GlobeInstance, {
      get(_target, prop) {
        if (typeof prop !== 'string') return undefined
        return (...args: unknown[]) => {
          calls[prop] = args
          return globe
        }
      },
    })

    applyIssLook(globe)

    expect(calls.htmlLat).toEqual(['lat'])
    expect(calls.htmlLng).toEqual(['lng'])
    expect(calls.htmlAltitude).toEqual(['alt'])
    expect(calls.htmlTransitionDuration).toEqual([0])
    expect(typeof calls.htmlElement?.[0]).toBe('function')
    const htmlElement = calls.htmlElement?.[0] as () => HTMLElement
    expect(htmlElement().textContent).toBe('ISS')
    expect(htmlElement().className).toBe('iss-label')

    expect(calls).not.toHaveProperty('labelLat')
    expect(calls).not.toHaveProperty('labelLng')
    expect(calls).not.toHaveProperty('labelAltitude')
    expect(calls).not.toHaveProperty('labelText')
    expect(calls).not.toHaveProperty('labelColor')
    expect(calls).not.toHaveProperty('labelSize')
    expect(calls).not.toHaveProperty('labelIncludeDot')
    expect(calls).not.toHaveProperty('labelsTransitionDuration')
    expect(calls).not.toHaveProperty('labelsData')
  })
})

describe('issLook', () => {
  it('keeps the live ISS ring and label styling', () => {
    expect(issLook).toEqual({
      placeholderColor: '#fff4cc',
      ringColor: '#e6b15a',
      ringMaxRadius: 4,
      ringPropagationSpeed: 1.2,
      ringRepeatPeriod: 900,
      labelText: 'ISS',
      labelColor: '#fff4cc',
    })
  })

  it('loads the ISS model from the Vite base path', () => {
    expect(issModelUrl('/orbital-view/')).toBe('/orbital-view/models/iss.glb')
    expect(issModelUrl()).toBe(`${import.meta.env.BASE_URL}models/iss.glb`)
  })
})
