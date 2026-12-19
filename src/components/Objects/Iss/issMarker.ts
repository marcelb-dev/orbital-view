import type { GlobeInstance } from 'globe.gl'
import type { Object3D } from 'three'
import type { IssPosition } from '../../../services/orbit.ts'
import { createIssObject, ensureIssModelLoaded, updateIssObject } from './issMesh.ts'
import { issLook, type IssMarker } from './issModel.ts'

const EARTH_RADIUS_KM = 6371

export function issMarkerFromPosition(position: IssPosition): IssMarker {
  const alt = position.altitudeKm / EARTH_RADIUS_KM
  // East of the station, so the ground track does not run through the letters.
  let labelLng = position.lng + 10
  if (labelLng > 180) labelLng -= 360
  return {
    lat: position.lat,
    lng: position.lng,
    alt,
    labelLat: position.lat + 1.5,
    labelLng,
    labelAlt: alt + 0.08,
  }
}

export function issLayerData(marker: IssMarker | null): {
  objects: IssMarker[]
  rings: IssMarker[]
  labels: IssMarker[]
} {
  const data = marker ? [marker] : []
  return { objects: data, rings: data, labels: data }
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
    .labelLat('labelLat')
    .labelLng('labelLng')
    .labelAltitude('labelAlt')
    .labelText(() => issLook.labelText)
    .labelColor(() => issLook.labelColor)
    .labelSize(issLook.labelSize)
    .labelIncludeDot(false)
    .labelsTransitionDuration(0)
    .customThreeObject(() => createIssObject())
    .customThreeObjectUpdate((obj: Object3D, data: object) => {
      updateIssObject(globe, obj, data as IssMarker)
    })
}
