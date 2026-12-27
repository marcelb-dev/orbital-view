import { bindObjectNameTooltip } from '../../../Hud/model/objectNameTooltip.ts'
import {
  satelliteAltitude,
  type SatelliteMarker,
} from '../model/satelliteModel.ts'
import './satelliteLabel.css'
import '../../../Hud/view/ObjectNameTooltip.css'

export type SatelliteSelection = SatelliteMarker | readonly SatelliteMarker[] | null

interface SatelliteHtmlMarker {
  noradId: number
  name: string
  constellation: SatelliteMarker['constellation']
  lat: number
  lng: number
  alt: number
  altitudeKm: number
  velocityKmS: number
  color: string
}

const htmlDatums = new Map<number, SatelliteHtmlMarker>()
const ringDatums = new Map<number, SatelliteHtmlMarker>()

function isMarkerList(
  selection: SatelliteMarker | readonly SatelliteMarker[],
): selection is readonly SatelliteMarker[] {
  return Array.isArray(selection)
}

function asMarkerList(selection: SatelliteSelection): readonly SatelliteMarker[] {
  if (!selection) return []
  if (isMarkerList(selection)) return selection
  return [selection]
}

function htmlMarkerFrom(marker: SatelliteMarker): SatelliteHtmlMarker {
  return {
    noradId: marker.noradId,
    name: marker.name,
    constellation: marker.constellation,
    lat: marker.lat,
    lng: marker.lng,
    alt: satelliteAltitude(marker.altitudeKm),
    altitudeKm: marker.altitudeKm,
    velocityKmS: marker.velocityKmS,
    color: marker.color,
  }
}

function reuseDatums(
  store: Map<number, SatelliteHtmlMarker>,
  selection: SatelliteSelection,
): SatelliteHtmlMarker[] {
  const markers = asMarkerList(selection)
  const next = new Map<number, SatelliteHtmlMarker>()
  const data: SatelliteHtmlMarker[] = []

  for (const marker of markers) {
    const existing = store.get(marker.noradId)
    const datum = existing ?? htmlMarkerFrom(marker)
    if (existing) {
      existing.name = marker.name
      existing.constellation = marker.constellation
      existing.lat = marker.lat
      existing.lng = marker.lng
      existing.alt = satelliteAltitude(marker.altitudeKm)
      existing.altitudeKm = marker.altitudeKm
      existing.velocityKmS = marker.velocityKmS
      existing.color = marker.color
    }
    next.set(marker.noradId, datum)
    data.push(datum)
  }

  store.clear()
  for (const [noradId, datum] of next) store.set(noradId, datum)
  return data
}

export function resetSatelliteHtmlData(): void {
  htmlDatums.clear()
}

export function resetSatelliteRingData(): void {
  ringDatums.clear()
}

export function satelliteLayerData(selection: SatelliteSelection): {
  objects: SatelliteMarker[]
  rings: SatelliteHtmlMarker[]
  htmlElements: SatelliteHtmlMarker[]
} {
  const markers = asMarkerList(selection)
  return {
    objects: [...markers],
    rings: satelliteRingsData(selection),
    htmlElements: satelliteHtmlElementsData(selection),
  }
}

/**
 * three-globe keys rings by object identity. Reuse one datum per NORAD id so a
 * selected satellite can move without restarting its pulse.
 */
export function satelliteRingsData(selection: SatelliteSelection): SatelliteHtmlMarker[] {
  return reuseDatums(ringDatums, selection)
}

/**
 * three-globe keys HTML elements by object identity. Reuse one datum per NORAD
 * id so 1s position updates do not remount the selected satellite label.
 */
export function satelliteHtmlElementsData(selection: SatelliteSelection): SatelliteHtmlMarker[] {
  return reuseDatums(htmlDatums, selection)
}

export function satelliteLabelElement(marker: Pick<SatelliteMarker, 'name' | 'color'>): HTMLDivElement {
  const label = document.createElement('div')
  label.className = 'satellite-label'
  label.style.pointerEvents = 'none'
  label.style.userSelect = 'none'
  label.style.whiteSpace = 'nowrap'
  const text = document.createElement('span')
  text.className = 'satellite-label__text'
  text.textContent = marker.name
  text.style.color = marker.color
  label.append(text)
  bindObjectNameTooltip(text, marker.name)
  return label
}
