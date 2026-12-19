export interface IssMarker {
  lat: number
  lng: number
  alt: number
}

/** Tracked-object identity. `label` is the short HUD/globe name; `fullName` feeds the hover tooltip. */
export interface TrackedObject {
  label: string
  name: string
  fullName: string
  noradId: number | null
}

export const issIdentity: TrackedObject = {
  label: 'ISS',
  name: 'ISS (ZARYA)',
  fullName: 'International Space Station',
  noradId: 25544,
}

export const issLook = {
  placeholderColor: '#fff4cc',
  ringColor: '#e6b15a',
  ringMaxRadius: 4,
  ringPropagationSpeed: 0.75,
  ringRepeatPeriod: 2600,
  labelText: issIdentity.label,
  labelColor: '#fff4cc',
} as const

/** Longest axis of the station, in globe units. Earth radius is 100. */
export const ISS_TARGET_SIZE = 7

export function issModelUrl(baseUrl = import.meta.env.BASE_URL): string {
  return `${baseUrl}models/iss.glb`
}
