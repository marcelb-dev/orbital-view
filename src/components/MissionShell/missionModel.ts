export interface SatelliteTarget {
  name: string
  noradId: number | null
}

export const missionTitle = 'Orbital View'

export const missionTarget: SatelliteTarget = {
  name: 'ISS (ZARYA)',
  noradId: 25544,
}
