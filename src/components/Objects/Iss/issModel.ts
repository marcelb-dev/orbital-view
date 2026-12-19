export interface IssMarker {
  lat: number
  lng: number
  alt: number
}

export const issLook = {
  placeholderColor: '#fff4cc',
  ringColor: '#e6b15a',
  ringMaxRadius: 3,
  ringPropagationSpeed: 0.5,
  ringRepeatPeriod: 7000,
  ringPeakOpacity: 0.45,
  labelText: 'ISS',
  labelColor: '#fff4cc',
} as const

/** Fade the pulse as it expands so a single ring stays soft against the globe. */
export function issRingFade(t: number): string {
  const progress = Math.min(1, Math.max(0, t))
  const opacity = issLook.ringPeakOpacity * (1 - progress)
  return `rgba(230, 177, 90, ${opacity.toFixed(3)})`
}

/** Longest axis of the station, in globe units. Earth radius is 100. */
export const ISS_TARGET_SIZE = 7

export function issModelUrl(baseUrl = import.meta.env.BASE_URL): string {
  return `${baseUrl}models/iss.glb`
}
