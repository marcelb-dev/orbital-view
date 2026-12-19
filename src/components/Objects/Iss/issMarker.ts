import type { GlobeInstance } from 'globe.gl'
import type { Object3D } from 'three'
import type { IssPosition } from '../../../services/orbit.ts'
import { createIssObject, ensureIssModelLoaded, updateIssObject } from './issMesh.ts'
import { issLook, type IssMarker } from './issModel.ts'
import './issLabel.css'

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

export function createIssLabelElement(): HTMLDivElement {
  const label = document.createElement('div')
  label.className = 'iss-label'
  label.style.pointerEvents = 'none'
  label.style.userSelect = 'none'
  label.style.whiteSpace = 'nowrap'
  const text = document.createElement('span')
  text.className = 'iss-label__text'
  text.textContent = issLook.labelText
  label.append(text)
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
