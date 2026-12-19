import { describe, expect, it } from 'vitest'
import type { IssPosition } from '../../../services/orbit.ts'
import { issLook } from './issModel.ts'
import { issLayerData, issMarkerFromPosition } from './issMarker.ts'

const position: IssPosition = {
  lat: 12.5,
  lng: 40,
  altitudeKm: 420,
  velocityKmS: 7.66,
  timestampIso: '2026-12-18T12:00:00.000Z',
}

describe('issMarkerFromPosition', () => {
  it('places the ISS point, ring, and label from a live position', () => {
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
    expect(layers.points).toEqual([marker])
    expect(layers.rings).toEqual([marker])
    expect(layers.labels).toEqual([marker])
  })

  it('wraps the ISS label across the dateline', () => {
    expect(issMarkerFromPosition({ ...position, lng: 175 }).labelLng).toBe(-175)
  })

  it('clears the marker, ring, and label layers when there is no position', () => {
    expect(issLayerData(null)).toEqual({ points: [], rings: [], labels: [] })
  })
})

describe('issLook', () => {
  it('keeps the live ISS point, ring, and label styling', () => {
    expect(issLook).toEqual({
      pointColor: '#fff4cc',
      pointRadius: 2.2,
      ringColor: '#e6b15a',
      ringMaxRadius: 4,
      ringPropagationSpeed: 1.2,
      ringRepeatPeriod: 900,
      labelText: 'ISS',
      labelColor: '#fff4cc',
      labelSize: 6,
    })
  })
})
