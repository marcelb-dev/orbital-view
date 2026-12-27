/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest'
import {
  constellationColor,
  satelliteMarkerFromPosition,
  type SatelliteMarker,
} from '../model/satelliteModel.ts'
import {
  resetSatelliteHtmlData,
  resetSatelliteRingData,
  satelliteHtmlElementsData,
  satelliteLabelElement,
  satelliteLayerData,
  satelliteRingsData,
} from './satelliteMarker.ts'

const selected: SatelliteMarker = satelliteMarkerFromPosition({
  noradId: 44713,
  name: 'STARLINK-1007',
  constellation: 'starlink',
  lat: 12.5,
  lng: 40,
  altitudeKm: 550,
  velocityKmS: 7.59,
})

const highlighted: SatelliteMarker = satelliteMarkerFromPosition({
  noradId: 56780,
  name: 'ONEWEB-0012',
  constellation: 'oneweb',
  lat: -8.2,
  lng: 101.4,
  altitudeKm: 1200,
  velocityKmS: 7.3,
})

afterEach(() => {
  resetSatelliteHtmlData()
  resetSatelliteRingData()
  document.querySelectorAll('.object-tooltip').forEach((node) => node.remove())
})

describe('satelliteLayerData', () => {
  it('places the selected satellite on the object, ring, and HTML label layers', () => {
    const layers = satelliteLayerData(selected)
    expect(layers.objects).toEqual([selected])
    expect(layers.rings).toHaveLength(1)
    expect(layers.htmlElements).toHaveLength(1)
    expect(layers.rings[0]).toMatchObject({
      noradId: selected.noradId,
      lat: selected.lat,
      lng: selected.lng,
      alt: selected.altitudeKm / 6371,
      color: constellationColor('starlink'),
    })
    expect(layers.htmlElements[0]).toMatchObject({
      noradId: selected.noradId,
      name: selected.name,
      alt: selected.altitudeKm / 6371,
    })
  })

  it('clears the object, ring, and HTML label layers when nothing is selected', () => {
    expect(satelliteLayerData(null)).toEqual({ objects: [], rings: [], htmlElements: [] })
  })

  it('keeps every highlighted satellite on the selected layers', () => {
    const layers = satelliteLayerData([selected, highlighted])
    expect(layers.objects.map((marker) => marker.noradId)).toEqual([44713, 56780])
    expect(layers.htmlElements.map((marker) => marker.noradId)).toEqual([44713, 56780])
  })
})

describe('satelliteHtmlElementsData', () => {
  it('reuses one HTML datum so 1s updates do not remount the selected label', () => {
    const first = satelliteHtmlElementsData(selected)
    const moved = satelliteMarkerFromPosition({
      ...selected,
      lat: 13.1,
      lng: 41.4,
      altitudeKm: 551,
    })
    const second = satelliteHtmlElementsData(moved)

    expect(moved).not.toBe(selected)
    expect(second[0]).toBe(first[0])
    expect(second[0]).toMatchObject({ lat: 13.1, lng: 41.4, altitudeKm: 551 })
  })

  it('returns an empty HTML array when there is no selected satellite', () => {
    expect(satelliteHtmlElementsData(null)).toEqual([])
  })
})

describe('satelliteRingsData', () => {
  it('reuses one ring datum so a moving selection does not spawn a new pulse', () => {
    const first = satelliteRingsData(selected)
    const moved = satelliteMarkerFromPosition({ ...selected, lat: 13.1, lng: 41.4 })
    const second = satelliteRingsData(moved)

    expect(second[0]).toBe(first[0])
    expect(second[0]).toMatchObject({ lat: 13.1, lng: 41.4 })
  })
})

describe('satelliteLabelElement', () => {
  it('builds a compact, non-interactive label in the satellite color', () => {
    const label = satelliteLabelElement(selected)

    expect(label).toBeInstanceOf(HTMLDivElement)
    expect(label.className).toBe('satellite-label')
    expect(label.textContent).toBe('STARLINK-1007')
    expect(label.querySelector('.satellite-label__text')?.textContent).toBe('STARLINK-1007')
    expect((label.querySelector('.satellite-label__text') as HTMLElement).style.color).toBe(
      'rgb(126, 200, 255)',
    )
    expect(label.style.pointerEvents).toBe('none')
    expect(label.style.userSelect).toBe('none')
    expect(label.style.whiteSpace).toBe('nowrap')
    expect(label.querySelector('.object-tooltip')).toBeNull()
  })

  it('reveals the satellite name when the label is hovered', () => {
    const label = satelliteLabelElement(highlighted)
    document.body.append(label)
    const text = label.querySelector('.satellite-label__text')
    if (!(text instanceof HTMLElement)) throw new Error('missing satellite label text')

    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    expect(document.querySelector('.object-tooltip')?.textContent).toBe('ONEWEB-0012')
    label.remove()
  })
})
