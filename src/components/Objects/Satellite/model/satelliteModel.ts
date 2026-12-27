export type SatelliteConstellation = 'starlink' | 'amazon-leo' | 'oneweb' | 'stations' | 'other'

export interface SatelliteMarker {
  noradId: number
  name: string
  constellation: SatelliteConstellation
  lat: number
  lng: number
  altitudeKm: number
  velocityKmS: number
  color: string
}

export interface SatellitePositionInput {
  noradId: number
  name: string
  constellation: SatelliteConstellation
  lat: number
  lng: number
  altitudeKm: number
  velocityKmS: number
  color?: string
}

export const SATELLITE_CONSTELLATIONS = [
  'starlink',
  'amazon-leo',
  'oneweb',
  'stations',
  'other',
] as const satisfies readonly SatelliteConstellation[]

const CONSTELLATION_COLORS: Record<SatelliteConstellation, string> = {
  starlink: '#7ec8ff',
  'amazon-leo': '#f0a35e',
  oneweb: '#c9a0ff',
  stations: '#fff4cc',
  other: '#d7e3ea',
}

const CONSTELLATION_LABELS: Record<SatelliteConstellation, string> = {
  starlink: 'Starlink',
  'amazon-leo': 'Amazon Leo',
  oneweb: 'OneWeb',
  stations: 'Stations',
  other: 'Other',
}

/** Earth radius used to convert catalog altitude into globe units. */
export const SATELLITE_EARTH_RADIUS_KM = 6371

/** Longest axis of the detailed satellite mesh, in globe units. Earth radius is 100. */
export const SATELLITE_TARGET_SIZE = 2.4

export const satelliteLook = {
  defaultColor: CONSTELLATION_COLORS.other,
  busColor: '#c5d0d8',
  panelColor: '#1c4d8c',
  accentColor: '#e6b15a',
  labelColor: '#e8f4ff',
  swarmPointSize: 1.35,
  ringMaxRadius: 3.2,
  ringPropagationSpeed: 0.75,
  ringRepeatPeriod: 2600,
} as const

/** Compact bus, twin solar wings, mast, and dish, in globe units. */
export const SATELLITE_MESH = {
  bus: { x: 0.42, y: 0.32, z: 0.55 },
  wing: { x: 0.91, y: 0.04, z: 0.28 },
  wingGap: 0.08,
  mast: { radius: 0.035, height: 0.22 },
  dish: { radius: 0.12, height: 0.04 },
} as const

export function constellationColor(constellation: SatelliteConstellation): string {
  return CONSTELLATION_COLORS[constellation]
}

export function constellationLabel(constellation: SatelliteConstellation): string {
  return CONSTELLATION_LABELS[constellation]
}

export function satelliteAltitude(altitudeKm: number): number {
  return altitudeKm / SATELLITE_EARTH_RADIUS_KM
}

export function satelliteMarkerFromPosition(position: SatellitePositionInput): SatelliteMarker {
  return {
    noradId: position.noradId,
    name: position.name,
    constellation: position.constellation,
    lat: position.lat,
    lng: position.lng,
    altitudeKm: position.altitudeKm,
    velocityKmS: position.velocityKmS,
    color: position.color ?? constellationColor(position.constellation),
  }
}
