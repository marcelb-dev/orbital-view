import type { GlobeInstance } from 'globe.gl'
import type { IssPosition } from '../../../services/orbit.ts'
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
  points: IssMarker[]
  rings: IssMarker[]
  labels: IssMarker[]
} {
  const data = marker ? [marker] : []
  return { points: data, rings: data, labels: data }
}

export function applyIssLook(globe: GlobeInstance): GlobeInstance {
  return globe
    .pointLat('lat')
    .pointLng('lng')
    .pointAltitude('alt')
    .pointColor(() => issLook.pointColor)
    .pointRadius(issLook.pointRadius)
    .pointsTransitionDuration(0)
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
}
