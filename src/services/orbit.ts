import {
  degreesLat,
  degreesLong,
  eciToGeodetic,
  gstime,
  json2satrec,
  propagate,
  type SatRec,
} from 'satellite.js'
import type { IssGpData } from './celestrak.ts'

export interface IssPosition {
  lat: number
  lng: number
  altitudeKm: number
  velocityKmS: number
  timestampIso: string
}

export interface TrackPoint {
  lat: number
  lng: number
  altitudeKm: number
}

function satrecFrom(gp: IssGpData): SatRec {
  return json2satrec({
    OBJECT_NAME: gp.objectName,
    OBJECT_ID: gp.objectId,
    EPOCH: gp.epoch,
    MEAN_MOTION: gp.meanMotion,
    ECCENTRICITY: gp.eccentricity,
    INCLINATION: gp.inclination,
    RA_OF_ASC_NODE: gp.raOfAscNode,
    ARG_OF_PERICENTER: gp.argOfPericenter,
    MEAN_ANOMALY: gp.meanAnomaly,
    NORAD_CAT_ID: gp.noradCatId,
    ELEMENT_SET_NO: gp.elementSetNo,
    REV_AT_EPOCH: gp.revAtEpoch,
    BSTAR: gp.bstar,
    MEAN_MOTION_DOT: gp.meanMotionDot,
    MEAN_MOTION_DDOT: gp.meanMotionDdot,
  })
}

function look(satrec: SatRec, at: Date): IssPosition {
  const state = propagate(satrec, at)
  if (!state) throw new Error('SGP4 propagation failed')
  const geo = eciToGeodetic(state.position, gstime(at))
  const { x: vx, y: vy, z: vz } = state.velocity
  return {
    lat: degreesLat(geo.latitude),
    lng: degreesLong(geo.longitude),
    altitudeKm: geo.height,
    velocityKmS: Math.sqrt(vx * vx + vy * vy + vz * vz),
    timestampIso: at.toISOString(),
  }
}

export function propagateIssPosition(gp: IssGpData, at: Date): IssPosition {
  return look(satrecFrom(gp), at)
}

export function computeOrbitTrack(
  gp: IssGpData,
  start: Date,
  minutes = 93,
  stepMinutes = 1,
): TrackPoint[] {
  const satrec = satrecFrom(gp)
  const steps = Math.round(minutes / stepMinutes)
  const points: TrackPoint[] = []
  for (let step = 0; step <= steps; step += 1) {
    const at = new Date(start.getTime() + step * stepMinutes * 60_000)
    const { lat, lng, altitudeKm } = look(satrec, at)
    points.push({ lat, lng, altitudeKm })
  }
  return points
}
