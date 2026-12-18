import { describe, expect, it } from 'vitest'
import csv from '../../public/data/iss-gp.csv?raw'
import { parseIssGpCsv } from './celestrak.ts'
import { computeOrbitTrack, propagateIssPosition } from './orbit.ts'

const gp = parseIssGpCsv(csv)
const epoch = new Date(`${gp.epoch}Z`)

describe('propagateIssPosition', () => {
  const position = propagateIssPosition(gp, epoch)

  it('reports latitude and longitude in degrees', () => {
    expect(position.lat).toBeGreaterThan(-52)
    expect(position.lat).toBeLessThan(52)
    expect(position.lng).toBeGreaterThanOrEqual(-180)
    expect(position.lng).toBeLessThanOrEqual(180)
    expect(position.timestampIso).toBe(epoch.toISOString())
  })

  it('reports a low-Earth altitude and orbital speed', () => {
    expect(position.altitudeKm).toBeGreaterThan(380)
    expect(position.altitudeKm).toBeLessThan(460)
    expect(position.velocityKmS).toBeGreaterThan(7.4)
    expect(position.velocityKmS).toBeLessThan(7.9)
  })
})

describe('computeOrbitTrack', () => {
  const track = computeOrbitTrack(gp, epoch)

  it('samples one 93-minute revolution once a minute', () => {
    expect(track).toHaveLength(94)
    expect(track.every((point) => point.lat > -52 && point.lat < 52)).toBe(true)
    expect(track.every((point) => point.lng >= -180 && point.lng <= 180)).toBe(true)
    expect(track.every((point) => point.altitudeKm > 380 && point.altitudeKm < 460)).toBe(true)
  })

  it('reaches past 40° north and south, which radians cannot', () => {
    const lats = track.map((point) => point.lat)
    const lngs = track.map((point) => Math.abs(point.lng))
    expect(Math.max(...lats)).toBeGreaterThan(40)
    expect(Math.min(...lats)).toBeLessThan(-40)
    expect(Math.max(...lngs)).toBeGreaterThan(20)
  })

  it('keeps each minute of the ground track continuous', () => {
    for (let index = 1; index < track.length; index += 1) {
      const prev = track[index - 1]
      const next = track[index]
      if (!prev || !next) throw new Error('missing track point')
      expect(Math.abs(next.lat - prev.lat)).toBeLessThan(5)
      const deltaLng = Math.abs(next.lng - prev.lng)
      expect(Math.min(deltaLng, 360 - deltaLng)).toBeLessThan(6)
    }
  })
})
