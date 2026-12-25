import type { GlobeInstance } from 'globe.gl'
import type { Object3D } from 'three'
import type { IssPosition } from '../../../../services/orbit/orbitModel.ts'
import { bindObjectNameTooltip } from '../../../Hud/model/objectNameTooltip.ts'
import { createIssObject, ensureIssModelLoaded, updateIssObject } from './issMesh.ts'
import { issIdentity, issLook, type IssMarker } from '../model/issModel.ts'
import './issLabel.css'
import '../../../Hud/view/ObjectNameTooltip.css'

const EARTH_RADIUS_KM = 6371

export function issMarkerFromPosition(position: IssPosition): IssMarker {
  return {
    lat: position.lat,
    lng: position.lng,
    alt: position.altitudeKm / EARTH_RADIUS_KM,
  }
}

export function issLayerData(marker: IssMarker | null): {
  objects: IssMarker[]
  rings: IssMarker[]
  htmlElements: IssMarker[]
} {
  const data = marker ? [marker] : []
  return { objects: data, rings: data, htmlElements: data }
}

/**
 * three-globe keys rings by object identity (`id = d => d`). A new marker every
 * second therefore creates a new ring group and immediately emits another pulse.
 * Reuse one datum so the live ISS can move without restarting the slow ring.
 */
const issRingDatum: IssMarker = { lat: 0, lng: 0, alt: 0 }

export function resetIssRingDatum(): void {
  issRingDatum.lat = 0
  issRingDatum.lng = 0
  issRingDatum.alt = 0
}

/**
 * Keep the live ISS ring mounted across tab switches. three-globe delays ring
 * removal by 30s and does not cancel in-flight tweens, so ringsData([]) plus a
 * later restore creates a second expanding pulse on top of the first.
 */
export function issRingsData(marker: IssMarker | null): IssMarker[] {
  if (!marker) return []
  issRingDatum.lat = marker.lat
  issRingDatum.lng = marker.lng
  issRingDatum.alt = marker.alt
  return [issRingDatum]
}

/**
 * three-globe keys HTML elements by object identity. A new marker every second
 * tears down the ISS label DOM node and drops an open hover tooltip with it.
 * Reuse one datum so the live ISS can move without remounting the label.
 */
const issHtmlDatum: IssMarker = { lat: 0, lng: 0, alt: 0 }

export function resetIssHtmlDatum(): void {
  issHtmlDatum.lat = 0
  issHtmlDatum.lng = 0
  issHtmlDatum.alt = 0
}

export function issHtmlElementsData(marker: IssMarker | null): IssMarker[] {
  if (!marker) return []
  issHtmlDatum.lat = marker.lat
  issHtmlDatum.lng = marker.lng
  issHtmlDatum.alt = marker.alt
  return [issHtmlDatum]
}

export function createIssLabelElement(): HTMLDivElement {
  const label = document.createElement('div')
  label.className = 'iss-label'
  label.style.pointerEvents = 'none'
  label.style.userSelect = 'none'
  label.style.whiteSpace = 'nowrap'
  const text = document.createElement('span')
  text.className = 'iss-label__text'
  text.textContent = issIdentity.label
  label.append(text)
  bindObjectNameTooltip(text, issIdentity.fullName)
  return label
}

export function applyIssLook(globe: GlobeInstance): GlobeInstance {
  void ensureIssModelLoaded()
  return globe
    .ringLat('lat')
    .ringLng('lng')
    .ringAltitude('alt')
    .ringColor(() => issLook.ringColor)
    .ringMaxRadius(issLook.ringMaxRadius)
    .ringPropagationSpeed(issLook.ringPropagationSpeed)
    .ringRepeatPeriod(issLook.ringRepeatPeriod)
    .htmlLat('lat')
    .htmlLng('lng')
    .htmlAltitude('alt')
    .htmlElement(() => createIssLabelElement())
    .htmlTransitionDuration(0)
    .customThreeObject(() => createIssObject())
    .customThreeObjectUpdate((obj: Object3D, data: object) => {
      updateIssObject(globe, obj, data as IssMarker)
    })
}
