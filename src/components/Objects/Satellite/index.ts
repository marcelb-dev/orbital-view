export {
  SATELLITE_CONSTELLATIONS,
  SATELLITE_EARTH_RADIUS_KM,
  SATELLITE_MESH,
  SATELLITE_TARGET_SIZE,
  constellationColor,
  constellationLabel,
  satelliteAltitude,
  satelliteLook,
  satelliteMarkerFromPosition,
} from './model/satelliteModel.ts'
export type {
  SatelliteConstellation,
  SatelliteMarker,
  SatellitePositionInput,
} from './model/satelliteModel.ts'
export {
  createSatelliteMesh,
  createSatelliteSwarm,
  disposeSatelliteResources,
  disposeSatelliteSwarm,
  orientSatelliteObject,
  updateSatelliteObject,
  updateSatelliteSwarm,
} from './view/satelliteMesh.ts'
export type { SatelliteSwarm } from './view/satelliteMesh.ts'
export {
  resetSatelliteHtmlData,
  resetSatelliteRingData,
  satelliteHtmlElementsData,
  satelliteLabelElement,
  satelliteLayerData,
  satelliteRingsData,
} from './view/satelliteMarker.ts'
export type { SatelliteSelection } from './view/satelliteMarker.ts'
