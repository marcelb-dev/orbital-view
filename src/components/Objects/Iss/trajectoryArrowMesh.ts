import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type Object3D,
} from 'three'
import { EARTH_RADIUS_KM, type TrajectoryArrowPose } from '../../../services/trajectoryArrow.ts'

export const trajectoryArrowLook = {
  color: '#d8fff6',
  opacity: 0.8,
} as const

const ARROW_NAME = 'iss-trajectory-arrow'

function createChevronGeometry(): BufferGeometry {
  const geometry = new BufferGeometry()
  // Flat chevron in the local tangent plane: +X forward, +Y radial up.
  const vertices = new Float32Array([
    2.15, 0, 0, -1.35, 0, 0.78, -0.32, 0, 0, 2.15, 0, 0, -0.32, 0, 0, -1.35, 0, -0.78,
  ])
  geometry.setAttribute('position', new BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()
  return geometry
}

export function createTrajectoryArrow(): Group {
  const group = new Group()
  group.name = ARROW_NAME
  const mesh = new Mesh(
    createChevronGeometry(),
    new MeshBasicMaterial({
      color: trajectoryArrowLook.color,
      transparent: true,
      opacity: trajectoryArrowLook.opacity,
      side: DoubleSide,
      depthWrite: false,
    }),
  )
  mesh.name = `${ARROW_NAME}-mesh`
  mesh.renderOrder = 2
  group.add(mesh)
  group.visible = false
  return group
}

export function updateTrajectoryArrow(
  globe: { getCoords: (lat: number, lng: number, alt?: number) => { x: number; y: number; z: number } },
  obj: Object3D,
  pose: TrajectoryArrowPose,
): void {
  const { x, y, z } = globe.getCoords(pose.lat, pose.lng, pose.altitudeKm / EARTH_RADIUS_KM)
  obj.position.set(x, y, z)
  const basis = new Matrix4().makeBasis(
    new Vector3(pose.forward.x, pose.forward.y, pose.forward.z),
    new Vector3(pose.up.x, pose.up.y, pose.up.z),
    new Vector3(pose.right.x, pose.right.y, pose.right.z),
  )
  obj.quaternion.setFromRotationMatrix(basis)
  obj.visible = true
}

export function hideTrajectoryArrow(obj: Object3D): void {
  obj.visible = false
}

export function disposeTrajectoryArrow(root: Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    obj.geometry.dispose()
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const material of materials) material.dispose()
  })
}
