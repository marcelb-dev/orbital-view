import { afterEach, describe, expect, it } from 'vitest'
import {
  Box3,
  Group,
  Mesh,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  Vector3,
} from 'three'
import {
  SATELLITE_MESH,
  SATELLITE_TARGET_SIZE,
  constellationColor,
  satelliteLook,
  satelliteMarkerFromPosition,
  type SatelliteMarker,
} from '../model/satelliteModel.ts'
import {
  createSatelliteMesh,
  createSatelliteSwarm,
  disposeSatelliteResources,
  disposeSatelliteSwarm,
  orientSatelliteObject,
  updateSatelliteObject,
  updateSatelliteSwarm,
} from './satelliteMesh.ts'

const globe = {
  getCoords: (lat: number, lng: number, alt = 0) => ({ x: lat, y: lng, z: alt }),
}

function meshByName(root: Group, name: string): Mesh {
  const found = root.getObjectByName(name)
  if (!(found instanceof Mesh)) throw new Error(`missing ${name}`)
  return found
}

function swarmItems(count: number): SatelliteMarker[] {
  return Array.from({ length: count }, (_, index) =>
    satelliteMarkerFromPosition({
      noradId: 40_000 + index,
      name: `SAT-${index}`,
      constellation: index % 2 === 0 ? 'starlink' : 'oneweb',
      lat: index,
      lng: index * 2,
      altitudeKm: 500 + index,
      velocityKmS: 7.5,
    }),
  )
}

afterEach(() => {
  disposeSatelliteResources()
})

describe('createSatelliteMesh', () => {
  it('builds a compact bus, twin solar wings, and accent detail', () => {
    const group = createSatelliteMesh(constellationColor('starlink'))
    expect(group.name).toBe('satellite-object')
    expect(meshByName(group, 'satellite-bus')).toBeInstanceOf(Mesh)
    expect(meshByName(group, 'satellite-wing-left')).toBeInstanceOf(Mesh)
    expect(meshByName(group, 'satellite-wing-right')).toBeInstanceOf(Mesh)
    expect(meshByName(group, 'satellite-mast')).toBeInstanceOf(Mesh)
    expect(meshByName(group, 'satellite-dish')).toBeInstanceOf(Mesh)

    const left = meshByName(group, 'satellite-wing-left')
    const right = meshByName(group, 'satellite-wing-right')
    expect(left.position.x).toBeLessThan(0)
    expect(right.position.x).toBeGreaterThan(0)
    expect(left.position.x).toBeCloseTo(-right.position.x)

    group.updateMatrixWorld(true)
    const size = new Box3().setFromObject(group).getSize(new Vector3())
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(SATELLITE_TARGET_SIZE, 5)
  })

  it('tints accent detail with the requested color and defaults to the other-constellation color', () => {
    const tinted = createSatelliteMesh('#7ec8ff')
    const accent = meshByName(tinted, 'satellite-mast').material as MeshStandardMaterial
    expect(`#${accent.color.getHexString()}`).toBe('#7ec8ff')

    const fallback = createSatelliteMesh()
    const fallbackAccent = meshByName(fallback, 'satellite-mast').material as MeshStandardMaterial
    expect(`#${fallbackAccent.color.getHexString()}`).toBe(satelliteLook.defaultColor)
  })

  it('reuses shared geometries and cached materials across repeated meshes', () => {
    const first = createSatelliteMesh('#7ec8ff')
    const second = createSatelliteMesh('#7ec8ff')
    const other = createSatelliteMesh('#c9a0ff')

    expect(meshByName(first, 'satellite-bus').geometry).toBe(meshByName(second, 'satellite-bus').geometry)
    expect(meshByName(first, 'satellite-wing-left').geometry).toBe(
      meshByName(second, 'satellite-wing-right').geometry,
    )
    expect(meshByName(first, 'satellite-bus').material).toBe(meshByName(second, 'satellite-bus').material)
    expect(meshByName(first, 'satellite-mast').material).toBe(meshByName(second, 'satellite-dish').material)
    expect(meshByName(first, 'satellite-bus').material).not.toBe(meshByName(other, 'satellite-bus').material)
  })
})

describe('disposeSatelliteResources', () => {
  it('releases cached geometries and materials so the next mesh allocates fresh GPU resources', () => {
    const first = createSatelliteMesh('#7ec8ff')
    const geometry = meshByName(first, 'satellite-bus').geometry
    const material = meshByName(first, 'satellite-bus').material
    disposeSatelliteResources()

    const second = createSatelliteMesh('#7ec8ff')
    expect(meshByName(second, 'satellite-bus').geometry).not.toBe(geometry)
    expect(meshByName(second, 'satellite-bus').material).not.toBe(material)
  })
})

describe('orientSatelliteObject', () => {
  it('aligns the satellite Y axis with the radial normal', () => {
    const obj = new Group()
    orientSatelliteObject(obj, 0, 100, 0)
    const up = new Vector3(0, 1, 0).applyQuaternion(obj.quaternion)
    expect(up.x).toBeCloseTo(0)
    expect(up.y).toBeCloseTo(1)
    expect(up.z).toBeCloseTo(0)

    orientSatelliteObject(obj, 80, 0, 0)
    const east = new Vector3(0, 1, 0).applyQuaternion(obj.quaternion)
    expect(east.x).toBeCloseTo(1)
    expect(east.y).toBeCloseTo(0)
    expect(east.z).toBeCloseTo(0)
  })
})

describe('updateSatelliteObject', () => {
  it('places the detailed mesh at globe coordinates for the marker altitude', () => {
    const obj = new Group()
    updateSatelliteObject(globe, obj, { lat: 12.5, lng: 40, altitudeKm: 550 })
    expect(obj.position.toArray()).toEqual([12.5, 40, 550 / 6371])
  })
})

describe('createSatelliteSwarm', () => {
  it('allocates one Points buffer that can hold 10,000 satellites', () => {
    const swarm = createSatelliteSwarm(10_000)
    expect(swarm.points).toBeInstanceOf(Points)
    expect(swarm.points.name).toBe('satellite-swarm')
    expect(swarm.maxCount).toBe(10_000)
    expect(swarm.count).toBe(0)
    expect(swarm.points.geometry.getAttribute('position').count).toBe(10_000)
    expect(swarm.points.geometry.getAttribute('color').count).toBe(10_000)
    expect(swarm.points.geometry.drawRange.count).toBe(0)

    const material = swarm.points.material as PointsMaterial
    expect(material.vertexColors).toBe(true)
    expect(material.size).toBe(satelliteLook.swarmPointSize)
    disposeSatelliteSwarm(swarm)
  })
})

describe('updateSatelliteSwarm', () => {
  it('writes per-satellite positions and colors into the shared buffers', () => {
    const swarm = createSatelliteSwarm(4)
    const items = swarmItems(3)
    updateSatelliteSwarm(swarm, items, globe)

    expect(swarm.count).toBe(3)
    expect(swarm.points.geometry.drawRange.count).toBe(3)

    const positions = swarm.points.geometry.getAttribute('position')
    const colors = swarm.points.geometry.getAttribute('color')
    expect(positions.getX(0)).toBeCloseTo(items[0].lat)
    expect(positions.getY(0)).toBeCloseTo(items[0].lng)
    expect(positions.getZ(0)).toBeCloseTo(items[0].altitudeKm / 6371)
    expect(colors.getX(0)).toBeCloseTo(new MeshStandardMaterial({ color: items[0].color }).color.r)
    expect(colors.getX(1)).toBeCloseTo(new MeshStandardMaterial({ color: items[1].color }).color.r)
    disposeSatelliteSwarm(swarm)
  })

  it('clamps updates to the allocated swarm capacity', () => {
    const swarm = createSatelliteSwarm(2)
    updateSatelliteSwarm(swarm, swarmItems(5), globe)
    expect(swarm.count).toBe(2)
    expect(swarm.points.geometry.drawRange.count).toBe(2)
    disposeSatelliteSwarm(swarm)
  })

  it('clears the draw range when there are no satellites to show', () => {
    const swarm = createSatelliteSwarm(2)
    updateSatelliteSwarm(swarm, swarmItems(2), globe)
    updateSatelliteSwarm(swarm, [], globe)
    expect(swarm.count).toBe(0)
    expect(swarm.points.geometry.drawRange.count).toBe(0)
    disposeSatelliteSwarm(swarm)
  })
})

describe('SATELLITE_MESH', () => {
  it('keeps the twin wings outside the compact bus', () => {
    expect(SATELLITE_MESH.wing.x).toBeGreaterThan(SATELLITE_MESH.bus.x)
    expect(SATELLITE_MESH.wingGap).toBeGreaterThan(0)
  })
})
