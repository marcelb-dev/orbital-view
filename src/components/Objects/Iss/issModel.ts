export interface IssMarker {
  lat: number
  lng: number
  alt: number
  labelLat: number
  labelLng: number
  labelAlt: number
}

export const issLook = {
  pointColor: '#fff4cc',
  pointRadius: 2.2,
  ringColor: '#e6b15a',
  ringMaxRadius: 4,
  ringPropagationSpeed: 1.2,
  ringRepeatPeriod: 900,
  labelText: 'ISS',
  labelColor: '#fff4cc',
  labelSize: 6,
} as const
