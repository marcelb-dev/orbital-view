export interface IssMarker {
  lat: number
  lng: number
  alt: number
  labelLat: number
  labelLng: number
  labelAlt: number
}

export const issLook = {
  placeholderColor: '#fff4cc',
  ringColor: '#e6b15a',
  ringMaxRadius: 4,
  ringPropagationSpeed: 1.2,
  ringRepeatPeriod: 900,
  labelText: 'ISS',
  labelColor: '#fff4cc',
  labelSize: 6,
} as const

/** Longest axis of the station, in globe units. Earth radius is 100. */
export const ISS_TARGET_SIZE = 7

export function issModelUrl(baseUrl = import.meta.env.BASE_URL): string {
  return `${baseUrl}models/iss.glb`
}
