import {
  AmbientLight,
  Box3,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type Material,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ISS_TARGET_SIZE, issLook, issModelUrl } from '../model/issModel.ts'

const Y_UP = new Vector3(0, 1, 0)

export interface IssGltf {
  scene: Group
}

export interface IssGltfLoader {
  load(
    url: string,
    onLoad: (gltf: IssGltf) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ): void
}

let prototype: Group | null = null
let loadGeneration = 0
let loadPromise: Promise<Group | null> | null = null
const liveGroups = new Set<Group>()

export function issScaleForSize(
  size: { x: number; y: number; z: number },
  targetSize = ISS_TARGET_SIZE,
): number {
  const longest = Math.max(size.x, size.y, size.z)
  return longest > 0 ? targetSize / longest : 1
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material]
}

function brightenIssMaterials(root: Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    for (const material of materialsOf(obj)) {
      if (material instanceof MeshStandardMaterial) {
        material.emissive.copy(material.color).multiplyScalar(0.22)
        material.emissiveIntensity = 0.65
      }
    }
  })
}

export function normalizeIssScene(scene: Object3D, targetSize = ISS_TARGET_SIZE): Group {
  scene.updateMatrixWorld(true)
  const box = new Box3().setFromObject(scene)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  scene.position.sub(center)

  const wrapper = new Group()
  wrapper.name = 'iss-model'
  wrapper.add(scene)
  wrapper.scale.setScalar(issScaleForSize(size, targetSize))
  brightenIssMaterials(wrapper)
  return wrapper
}

export function orientIssObject(obj: Object3D, x: number, y: number, z: number): void {
  const radial = new Vector3(x, y, z)
  if (radial.lengthSq() === 0) return
  obj.quaternion.setFromUnitVectors(Y_UP, radial.normalize())
}

export function createIssPlaceholder(): Mesh {
  const mesh = new Mesh(
    new SphereGeometry(1.15, 16, 12),
    new MeshStandardMaterial({
      color: issLook.placeholderColor,
      emissive: issLook.placeholderColor,
      emissiveIntensity: 0.4,
    }),
  )
  mesh.name = 'iss-placeholder'
  return mesh
}

function disposeMaterial(material: Material): void {
  const mapped = material as Material & { map?: { dispose: () => void } | null }
  mapped.map?.dispose()
  material.dispose()
}

export function disposeObject3D(root: Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    obj.geometry.dispose()
    for (const material of materialsOf(obj)) disposeMaterial(material)
  })
}

function swapInModel(group: Group, model: Group): void {
  const placeholder = group.getObjectByName('iss-placeholder')
  if (placeholder) {
    group.remove(placeholder)
    disposeObject3D(placeholder)
  }
  const existing = group.getObjectByName('iss-model')
  if (existing) group.remove(existing)
  group.add(model.clone(true))
}

export function createIssObject(): Group {
  const group = new Group()
  group.name = 'iss-object'
  group.add(createIssPlaceholder())
  // Extra fill so the station stays readable on Earth's night side.
  group.add(new AmbientLight(0xfff4cc, 0.85))
  liveGroups.add(group)
  if (prototype) swapInModel(group, prototype)
  return group
}

export function updateIssObject(
  globe: { getCoords: (lat: number, lng: number, alt?: number) => { x: number; y: number; z: number } },
  obj: Object3D,
  marker: { lat: number; lng: number; alt: number },
): void {
  const { x, y, z } = globe.getCoords(marker.lat, marker.lng, marker.alt)
  obj.position.set(x, y, z)
  orientIssObject(obj, x, y, z)
}

export function ensureIssModelLoaded(
  loader: IssGltfLoader = new GLTFLoader(),
  url = issModelUrl(),
): Promise<Group | null> {
  if (prototype) return Promise.resolve(prototype)
  if (loadPromise) return loadPromise

  const generation = loadGeneration
  loadPromise = new Promise((resolve) => {
    // NASA 3D Resources, public domain.
    loader.load(
      url,
      (gltf) => {
        if (generation !== loadGeneration) {
          disposeObject3D(gltf.scene)
          resolve(null)
          return
        }
        prototype = normalizeIssScene(gltf.scene)
        for (const group of liveGroups) swapInModel(group, prototype)
        resolve(prototype)
      },
      undefined,
      () => {
        if (generation === loadGeneration) loadPromise = null
        resolve(null)
      },
    )
  })
  return loadPromise
}

export function disposeIssResources(): void {
  loadGeneration += 1
  loadPromise = null
  for (const group of liveGroups) {
    const placeholder = group.getObjectByName('iss-placeholder')
    if (placeholder) disposeObject3D(placeholder)
  }
  liveGroups.clear()
  if (prototype) {
    disposeObject3D(prototype)
    prototype = null
  }
}
