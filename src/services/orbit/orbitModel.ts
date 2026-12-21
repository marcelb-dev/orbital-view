import {
  degreesLat,
  degreesLong,
  eciToGeodetic,
  gstime,
  json2satrec,
  propagate,
  type SatRec,
} from 'satellite.js'
import type { IssGpData } from '../celestrak.ts'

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

function geodeticAt(satrec: SatRec, at: Date, gmst: number): TrackPoint {
  const state = propagate(satrec, at)
  if (!state) throw new Error('SGP4 propagation failed')
  const geo = eciToGeodetic(state.position, gmst)
  return {
    lat: degreesLat(geo.latitude),
    lng: degreesLong(geo.longitude),
    altitudeKm: geo.height,
  }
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

/**
 * Geodetic sample at `at`, with longitude in the Earth frame of `frameAt`.
 * Freezing GMST to the live instant keeps later samples on the instantaneous orbit ring.
 */
export function sampleIssGeodetic(gp: IssGpData, at: Date, frameAt: Date = at): TrackPoint {
  return geodeticAt(satrecFrom(gp), at, gstime(frameAt))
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

/** Instantaneous closed orbit in the Earth frame at `at`, starting on the live position. */
export function computeOrbitRing(gp: IssGpData, at: Date, stepMinutes = 1): TrackPoint[] {
  const satrec = satrecFrom(gp)
  const periodMinutes = 1440 / gp.meanMotion
  const gmst = gstime(at)
  const points: TrackPoint[] = []
  for (let minutes = 0; minutes < periodMinutes; minutes += stepMinutes) {
    const sampleTime = new Date(at.getTime() + minutes * 60_000)
    points.push(geodeticAt(satrec, sampleTime, gmst))
  }
  const first = points[0]
  if (!first) throw new Error('empty orbit ring')
  points.push({ ...first })
  return points
}
