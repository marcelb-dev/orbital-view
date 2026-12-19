export interface IssMarker {
  lat: number
  lng: number
  alt: number
}

export const issLook = {
  placeholderColor: '#fff4cc',
  ringColor: '#e6b15a',
  ringMaxRadius: 4,
  ringPropagationSpeed: 0.4,
  ringRepeatPeriod: 11000,
  labelText: 'ISS',
  labelColor: '#fff4cc',
} as const

/** Longest axis of the station, in globe units. Earth radius is 100. */
export const ISS_TARGET_SIZE = 7

export function issModelUrl(baseUrl = import.meta.env.BASE_URL): string {
  return `${baseUrl}models/iss.glb`
}
