import { describe, expect, it } from 'vitest'
import {
  SATELLITE_CONSTELLATIONS,
  SATELLITE_EARTH_RADIUS_KM,
  SATELLITE_MESH,
  SATELLITE_TARGET_SIZE,
  constellationColor,
  constellationLabel,
  satelliteAltitude,
  satelliteLook,
  satelliteMarkerFromPosition,
  type SatelliteConstellation,
  type SatellitePositionInput,
} from './satelliteModel.ts'

const starlinkFixture: SatellitePositionInput = {
  noradId: 44713,
  name: 'STARLINK-1007',
  constellation: 'starlink',
  lat: 12.5,
  lng: 40,
  altitudeKm: 550,
  velocityKmS: 7.59,
}

describe('constellationColor', () => {
  it('assigns a distinct globe color to every constellation', () => {
    const colors = SATELLITE_CONSTELLATIONS.map((constellation) => constellationColor(constellation))
    expect(colors).toEqual(['#7ec8ff', '#f0a35e', '#c9a0ff', '#fff4cc', '#d7e3ea'])
    expect(new Set(colors).size).toBe(SATELLITE_CONSTELLATIONS.length)
  })
})

describe('constellationLabel', () => {
  it('returns a short HUD label for every constellation', () => {
    const labels = SATELLITE_CONSTELLATIONS.map((constellation) => constellationLabel(constellation))
    expect(labels).toEqual(['Starlink', 'Amazon Leo', 'OneWeb', 'Stations', 'Other'])
  })
})

describe('satelliteAltitude', () => {
  it('converts catalog kilometres into globe altitude units', () => {
    expect(SATELLITE_EARTH_RADIUS_KM).toBe(6371)
    expect(satelliteAltitude(550)).toBeCloseTo(550 / 6371)
    expect(satelliteAltitude(0)).toBe(0)
  })
})

describe('satelliteMarkerFromPosition', () => {
  it('copies the live catalog fields and fills color from the constellation', () => {
    expect(satelliteMarkerFromPosition(starlinkFixture)).toEqual({
      ...starlinkFixture,
      color: constellationColor('starlink'),
    })
  })

  it('keeps an explicit marker color when one is provided', () => {
    expect(satelliteMarkerFromPosition({ ...starlinkFixture, color: '#abcdef' }).color).toBe('#abcdef')
  })
})

describe('satelliteLook', () => {
  it('keeps compact mesh, swarm, and selected-label styling', () => {
    expect(SATELLITE_TARGET_SIZE).toBe(2.4)
    expect(SATELLITE_TARGET_SIZE).toBeLessThan(7)
    expect(satelliteLook).toEqual({
      defaultColor: constellationColor('other'),
      busColor: '#c5d0d8',
      panelColor: '#1c4d8c',
      accentColor: '#e6b15a',
      labelColor: '#e8f4ff',
      swarmPointSize: 1.35,
      ringMaxRadius: 3.2,
      ringPropagationSpeed: 0.75,
      ringRepeatPeriod: 2600,
    })
    const span =
      SATELLITE_MESH.wing.x * 2 + SATELLITE_MESH.wingGap * 2 + SATELLITE_MESH.bus.x
    expect(span).toBeCloseTo(SATELLITE_TARGET_SIZE)
  })
})

describe('SATELLITE_CONSTELLATIONS', () => {
  it('lists every constellation union member once', () => {
    const expected: SatelliteConstellation[] = [
      'starlink',
      'amazon-leo',
      'oneweb',
      'stations',
      'other',
    ]
    expect([...SATELLITE_CONSTELLATIONS]).toEqual(expected)
  })
})
