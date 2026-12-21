/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GlobeInstance } from 'globe.gl'
import type { IssPosition } from '../../../../services/orbit/orbitModel.ts'
import {
  applyIssLook,
  createIssLabelElement,
  issHtmlElementsData,
  issLayerData,
  issMarkerFromPosition,
  issRingsData,
  resetIssHtmlDatum,
  resetIssRingDatum,
} from './issMarker.ts'
import { disposeIssResources } from './issMesh.ts'
import { issIdentity, issLook, issModelUrl } from '../model/issModel.ts'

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
  resetIssRingDatum()
  resetIssHtmlDatum()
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
    expect(label.querySelector('.object-tooltip')).toBeNull()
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

    expect(calls.ringPropagationSpeed).toEqual([issLook.ringPropagationSpeed])
    expect(calls.ringRepeatPeriod).toEqual([issLook.ringRepeatPeriod])
    expect(calls.ringMaxRadius).toEqual([issLook.ringMaxRadius])
    expect(typeof calls.ringColor?.[0]).toBe('function')
    const ringColor = calls.ringColor?.[0] as () => string
    expect(ringColor()).toBe(issLook.ringColor)
    expect(calls).not.toHaveProperty('propagationSpeed')
    expect(calls).not.toHaveProperty('repeatPeriod')
    expect(calls).not.toHaveProperty('maxRadius')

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

describe('issRingsData', () => {
  const marker = issMarkerFromPosition(position)

  it('returns the single live ISS ring datum', () => {
    expect(issRingsData(marker)).toEqual([
      { lat: marker.lat, lng: marker.lng, alt: marker.alt },
    ])
  })

  it('reuses one ring datum so 1s ISS updates do not spawn a new three-globe ring', () => {
    const first = issRingsData(marker)
    const moved = issMarkerFromPosition({ ...position, lat: 13.1, lng: 41.4 })
    const second = issRingsData(moved)

    expect(moved).not.toBe(marker)
    expect(second[0]).toBe(first[0])
    expect(second[0]).toEqual({ lat: 13.1, lng: 41.4, alt: moved.alt })
  })

  it('keeps the same ring datum across repeated reads, as tab switches must not remount it', () => {
    const first = issRingsData(marker)
    const second = issRingsData(marker)
    const third = issRingsData(marker)

    expect(second[0]).toBe(first[0])
    expect(third[0]).toBe(first[0])
    expect(third).toHaveLength(1)
  })

  it('returns an empty rings array when there is no ISS position', () => {
    expect(issRingsData(null)).toEqual([])
  })
})

describe('issHtmlElementsData', () => {
  const marker = issMarkerFromPosition(position)

  it('reuses one HTML datum so 1s ISS updates do not remount the label node', () => {
    const first = issHtmlElementsData(marker)
    const moved = issMarkerFromPosition({ ...position, lat: 13.1, lng: 41.4 })
    const second = issHtmlElementsData(moved)

    expect(moved).not.toBe(marker)
    expect(second[0]).toBe(first[0])
    expect(second[0]).toEqual({ lat: 13.1, lng: 41.4, alt: moved.alt })
  })

  it('returns an empty HTML array when there is no ISS position', () => {
    expect(issHtmlElementsData(null)).toEqual([])
  })
})

describe('issIdentity', () => {
  it('keeps a short ISS label and the station full name for tooltips', () => {
    expect(issIdentity).toEqual({
      label: 'ISS',
      name: 'ISS (ZARYA)',
      fullName: 'International Space Station',
      noradId: 25544,
    })
    expect(issLook.labelText).toBe(issIdentity.label)
  })
})

describe('issLook', () => {
  it('keeps the live ISS ring and label styling', () => {
    expect(issLook).toEqual({
      placeholderColor: '#fff4cc',
      ringColor: '#e6b15a',
      ringMaxRadius: 4,
      ringPropagationSpeed: 0.75,
      ringRepeatPeriod: 2600,
      labelText: 'ISS',
      labelColor: '#fff4cc',
    })
  })

  it('keeps a bright gold pulse with about two calm rings visible at once', () => {
    expect(issLook.ringColor).toBe('#e6b15a')
    expect(issLook.ringPropagationSpeed).toBe(0.75)
    expect(issLook.ringRepeatPeriod).toBe(2600)
    expect(issLook.ringPropagationSpeed).toBeLessThan(1.2)
    expect(issLook.ringRepeatPeriod).toBeGreaterThan(900)
    const pulseMs = (issLook.ringMaxRadius / issLook.ringPropagationSpeed) * 1000
    const visibleRings = pulseMs / issLook.ringRepeatPeriod
    expect(visibleRings).toBeGreaterThan(1.5)
    expect(visibleRings).toBeLessThan(2.5)
  })

  it('loads the ISS model from the Vite base path', () => {
    expect(issModelUrl('/orbital-view/')).toBe('/orbital-view/models/iss.glb')
    expect(issModelUrl()).toBe(`${import.meta.env.BASE_URL}models/iss.glb`)
  })
})
