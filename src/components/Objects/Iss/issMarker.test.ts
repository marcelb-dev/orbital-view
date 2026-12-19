import { describe, expect, it } from 'vitest'
import type { IssPosition } from '../../../services/orbit.ts'
import { issLook, issModelUrl } from './issModel.ts'
import { issLayerData, issMarkerFromPosition } from './issMarker.ts'

const position: IssPosition = {
  lat: 12.5,
  lng: 40,
  altitudeKm: 420,
  velocityKmS: 7.66,
  timestampIso: '2026-12-18T12:00:00.000Z',
}

describe('issMarkerFromPosition', () => {
  it('places the ISS object, ring, and label from a live position', () => {
    const marker = issMarkerFromPosition(position)
    const alt = 420 / 6371

    expect(marker).toEqual({
      lat: 12.5,
      lng: 40,
      alt,
      labelLat: 14,
      labelLng: 50,
      labelAlt: alt + 0.08,
    })

    const layers = issLayerData(marker)
    expect(layers.objects).toEqual([marker])
    expect(layers.rings).toEqual([marker])
    expect(layers.labels).toEqual([marker])
    expect(layers).not.toHaveProperty('points')
  })

  it('wraps the ISS label across the dateline', () => {
    expect(issMarkerFromPosition({ ...position, lng: 175 }).labelLng).toBe(-175)
  })

  it('clears the object, ring, and label layers when there is no position', () => {
    expect(issLayerData(null)).toEqual({ objects: [], rings: [], labels: [] })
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
      labelSize: 6,
    })
  })

  it('loads the ISS model from the Vite base path', () => {
    expect(issModelUrl('/orbital-view/')).toBe('/orbital-view/models/iss.glb')
    expect(issModelUrl()).toBe(`${import.meta.env.BASE_URL}models/iss.glb`)
  })
})
