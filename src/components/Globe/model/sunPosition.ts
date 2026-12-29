import { gstime } from 'satellite.js'

const DEG2RAD = Math.PI / 180
const RAD2DEG = 180 / Math.PI
const MS_PER_DAY = 86_400_000
const JULIAN_UNIX_EPOCH = 2_440_587.5
const JULIAN_J2000 = 2_451_545

/** Refresh the sun direction about once a minute. */
export const SUN_LIGHTING_UPDATE_MS = 60_000

export interface SubsolarPoint {
  lat: number
  lng: number
  declinationDeg: number
  equationOfTimeMinutes: number
}

export interface GlobeSunDirection {
  x: number
  y: number
  z: number
}

function wrapDegrees(value: number, min: number, max: number): number {
  const span = max - min
  let wrapped = value
  while (wrapped < min) wrapped += span
  while (wrapped >= max) wrapped -= span
  return wrapped
}

function julianDate(at: Date): number {
  return at.getTime() / MS_PER_DAY + JULIAN_UNIX_EPOCH
}

function julianCentury(at: Date): number {
  return (julianDate(at) - JULIAN_J2000) / 36_525
}

/**
 * NOAA low-precision solar position: geometric mean longitude, anomaly,
 * equation of centre, apparent longitude, and corrected obliquity.
 * Accurate to well under 1° for current dates.
 */
function solarApparent(at: Date): {
  meanLongitudeDeg: number
  meanAnomalyDeg: number
  eccentricity: number
  apparentLongitudeDeg: number
  obliquityDeg: number
} {
  const t = julianCentury(at)
  const meanLongitudeDeg = wrapDegrees(280.46646 + t * (36_000.76983 + t * 0.0003032), 0, 360)
  const meanAnomalyDeg = 357.52911 + t * (35_999.05029 - 0.0001537 * t)
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const anomalyRad = meanAnomalyDeg * DEG2RAD
  const equationOfCentre =
    Math.sin(anomalyRad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * anomalyRad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * anomalyRad) * 0.000289
  const trueLongitudeDeg = meanLongitudeDeg + equationOfCentre
  const omegaDeg = 125.04 - 1934.136 * t
  const apparentLongitudeDeg = trueLongitudeDeg - 0.00569 - 0.00478 * Math.sin(omegaDeg * DEG2RAD)
  const meanObliquityDeg =
    23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60
  const obliquityDeg = meanObliquityDeg + 0.00256 * Math.cos(omegaDeg * DEG2RAD)
  return {
    meanLongitudeDeg,
    meanAnomalyDeg,
    eccentricity,
    apparentLongitudeDeg,
    obliquityDeg,
  }
}

export function solarDeclinationDeg(at: Date): number {
  const solar = solarApparent(at)
  const declination = Math.asin(
    Math.sin(solar.obliquityDeg * DEG2RAD) * Math.sin(solar.apparentLongitudeDeg * DEG2RAD),
  )
  return declination * RAD2DEG
}

export function equationOfTimeMinutes(at: Date): number {
  const solar = solarApparent(at)
  const y = Math.tan((solar.obliquityDeg * DEG2RAD) / 2) ** 2
  const l0 = solar.meanLongitudeDeg * DEG2RAD
  const m = solar.meanAnomalyDeg * DEG2RAD
  const e = solar.eccentricity
  const eqRad =
    y * Math.sin(2 * l0) -
    2 * e * Math.sin(m) +
    4 * e * y * Math.sin(m) * Math.cos(2 * l0) -
    0.5 * y * y * Math.sin(4 * l0) -
    1.25 * e * e * Math.sin(2 * m)
  return 4 * eqRad * RAD2DEG
}

function solarRightAscensionRad(at: Date): number {
  const solar = solarApparent(at)
  const obliquity = solar.obliquityDeg * DEG2RAD
  const lambda = solar.apparentLongitudeDeg * DEG2RAD
  return Math.atan2(Math.cos(obliquity) * Math.sin(lambda), Math.cos(lambda))
}

function wrapLongitudeDeg(lng: number): number {
  return wrapDegrees(lng + 180, 0, 360) - 180
}

/**
 * Subsolar latitude and longitude in the same Earth-fixed frame as the ISS:
 * solar declination, and right ascension minus Greenwich sidereal time.
 */
export function subsolarPoint(at: Date): SubsolarPoint {
  const declinationDeg = solarDeclinationDeg(at)
  const lng = wrapLongitudeDeg((solarRightAscensionRad(at) - gstime(at)) * RAD2DEG)
  return {
    lat: declinationDeg,
    lng,
    declinationDeg,
    equationOfTimeMinutes: equationOfTimeMinutes(at),
  }
}

/** Unit sun vector in the globe.gl / three-globe frame: +Y north, +Z Greenwich. */
export function globeSunDirection(lat: number, lng: number): GlobeSunDirection {
  const phi = (90 - lat) * DEG2RAD
  const theta = (90 - lng) * DEG2RAD
  const phiSin = Math.sin(phi)
  return {
    x: phiSin * Math.cos(theta),
    y: Math.cos(phi),
    z: phiSin * Math.sin(theta),
  }
}

export function sunDirectionAt(at: Date): GlobeSunDirection {
  const point = subsolarPoint(at)
  return globeSunDirection(point.lat, point.lng)
}

export function startSunLightingUpdates(
  onUpdate: (at: Date) => void,
  intervalMs = SUN_LIGHTING_UPDATE_MS,
): () => void {
  onUpdate(new Date())
  const id = setInterval(() => onUpdate(new Date()), intervalMs)
  return () => clearInterval(id)
}
