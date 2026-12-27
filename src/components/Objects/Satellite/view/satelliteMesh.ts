import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  Vector3,
  type Material,
  type Object3D,
} from 'three'
import {
  SATELLITE_MESH,
  satelliteAltitude,
  satelliteLook,
  type SatelliteMarker,
} from '../model/satelliteModel.ts'

const Y_UP = new Vector3(0, 1, 0)

export interface SatelliteSwarm {
  points: Points
  maxCount: number
  count: number
}

interface SharedGeometries {
  bus: BoxGeometry
  wing: BoxGeometry
  mast: CylinderGeometry
  dish: CylinderGeometry
}

interface SatelliteMaterials {
  bus: MeshStandardMaterial
  wing: MeshStandardMaterial
  accent: MeshStandardMaterial
}

let sharedGeometries: SharedGeometries | null = null
const materialCache = new Map<string, SatelliteMaterials>()

function disposeMaterial(material: Material): void {
  const mapped = material as Material & { map?: { dispose: () => void } | null }
  mapped.map?.dispose()
  material.dispose()
}

function ensureSharedGeometries(): SharedGeometries {
  if (sharedGeometries) return sharedGeometries
  sharedGeometries = {
    bus: new BoxGeometry(SATELLITE_MESH.bus.x, SATELLITE_MESH.bus.y, SATELLITE_MESH.bus.z),
    wing: new BoxGeometry(SATELLITE_MESH.wing.x, SATELLITE_MESH.wing.y, SATELLITE_MESH.wing.z),
    mast: new CylinderGeometry(
      SATELLITE_MESH.mast.radius,
      SATELLITE_MESH.mast.radius,
      SATELLITE_MESH.mast.height,
      8,
    ),
    dish: new CylinderGeometry(
      SATELLITE_MESH.dish.radius,
      SATELLITE_MESH.dish.radius * 0.35,
      SATELLITE_MESH.dish.height,
      12,
    ),
  }
  return sharedGeometries
}

function materialsFor(color: string): SatelliteMaterials {
  const key = color.toLowerCase()
  const cached = materialCache.get(key)
  if (cached) return cached

  const created: SatelliteMaterials = {
    bus: new MeshStandardMaterial({
      color: satelliteLook.busColor,
      emissive: color,
      emissiveIntensity: 0.25,
      metalness: 0.35,
      roughness: 0.45,
    }),
    wing: new MeshStandardMaterial({
      color: satelliteLook.panelColor,
      emissive: color,
      emissiveIntensity: 0.18,
      metalness: 0.2,
      roughness: 0.4,
    }),
    accent: new MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.45,
      metalness: 0.15,
      roughness: 0.35,
    }),
  }
  materialCache.set(key, created)
  return created
}

export function orientSatelliteObject(obj: Object3D, x: number, y: number, z: number): void {
  const radial = new Vector3(x, y, z)
  if (radial.lengthSq() === 0) return
  obj.quaternion.setFromUnitVectors(Y_UP, radial.normalize())
}

export function createSatelliteMesh(color: string = satelliteLook.defaultColor): Group {
  const geometries = ensureSharedGeometries()
  const materials = materialsFor(color)
  const group = new Group()
  group.name = 'satellite-object'

  const bus = new Mesh(geometries.bus, materials.bus)
  bus.name = 'satellite-bus'

  const wingOffset = SATELLITE_MESH.bus.x / 2 + SATELLITE_MESH.wingGap + SATELLITE_MESH.wing.x / 2
  const leftWing = new Mesh(geometries.wing, materials.wing)
  leftWing.name = 'satellite-wing-left'
  leftWing.position.x = -wingOffset

  const rightWing = new Mesh(geometries.wing, materials.wing)
  rightWing.name = 'satellite-wing-right'
  rightWing.position.x = wingOffset

  const mast = new Mesh(geometries.mast, materials.accent)
  mast.name = 'satellite-mast'
  mast.position.y = SATELLITE_MESH.bus.y / 2 + SATELLITE_MESH.mast.height / 2

  const dish = new Mesh(geometries.dish, materials.accent)
  dish.name = 'satellite-dish'
  dish.rotation.x = Math.PI / 2
  dish.position.z = SATELLITE_MESH.bus.z / 2 + SATELLITE_MESH.dish.height / 2

  group.add(bus, leftWing, rightWing, mast, dish)
  return group
}

export function updateSatelliteObject(
  globe: { getCoords: (lat: number, lng: number, alt?: number) => { x: number; y: number; z: number } },
  obj: Object3D,
  marker: Pick<SatelliteMarker, 'lat' | 'lng' | 'altitudeKm'>,
): void {
  const { x, y, z } = globe.getCoords(marker.lat, marker.lng, satelliteAltitude(marker.altitudeKm))
  obj.position.set(x, y, z)
  orientSatelliteObject(obj, x, y, z)
}

export function disposeSatelliteResources(): void {
  if (sharedGeometries) {
    sharedGeometries.bus.dispose()
    sharedGeometries.wing.dispose()
    sharedGeometries.mast.dispose()
    sharedGeometries.dish.dispose()
    sharedGeometries = null
  }
  for (const materials of materialCache.values()) {
    disposeMaterial(materials.bus)
    disposeMaterial(materials.wing)
    disposeMaterial(materials.accent)
  }
  materialCache.clear()
}

export function createSatelliteSwarm(maxCount: number): SatelliteSwarm {
  const capacity = Math.max(0, Math.floor(maxCount))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(capacity * 3), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(capacity * 3), 3))
  geometry.setDrawRange(0, 0)

  const material = new PointsMaterial({
    size: satelliteLook.swarmPointSize,
    vertexColors: true,
    sizeAttenuation: true,
    depthWrite: false,
  })
  const points = new Points(geometry, material)
  points.name = 'satellite-swarm'
  points.frustumCulled = false
  return { points, maxCount: capacity, count: 0 }
}

export function updateSatelliteSwarm(
  swarm: SatelliteSwarm,
  items: readonly SatelliteMarker[],
  globe: { getCoords: (lat: number, lng: number, alt?: number) => { x: number; y: number; z: number } },
): void {
  const positions = swarm.points.geometry.getAttribute('position')
  const colors = swarm.points.geometry.getAttribute('color')
  const tint = new Color()
  const count = Math.min(items.length, swarm.maxCount)

  for (let i = 0; i < count; i += 1) {
    const item = items[i]
    const { x, y, z } = globe.getCoords(item.lat, item.lng, satelliteAltitude(item.altitudeKm))
    positions.setXYZ(i, x, y, z)
    tint.set(item.color)
    colors.setXYZ(i, tint.r, tint.g, tint.b)
  }

  positions.needsUpdate = true
  colors.needsUpdate = true
  swarm.points.geometry.setDrawRange(0, count)
  swarm.points.geometry.computeBoundingSphere()
  swarm.count = count
}

export function disposeSatelliteSwarm(swarm: SatelliteSwarm): void {
  swarm.points.geometry.dispose()
  const material = swarm.points.material
  if (Array.isArray(material)) {
    for (const entry of material) disposeMaterial(entry)
  } else {
    disposeMaterial(material)
  }
  swarm.count = 0
}
