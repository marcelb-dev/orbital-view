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
  opacity: 0.58,
} as const

/** Previous chevron length was 3.5 globe units; this is ~55% of that, with thinner wings. */
export const TRAJECTORY_CHEVRON = {
  tipX: 1.18,
  rearX: -0.74,
  halfWidth: 0.38,
  notchX: -0.18,
} as const

const ARROW_NAME = 'iss-trajectory-arrow'

function createChevronGeometry(): BufferGeometry {
  const geometry = new BufferGeometry()
  const { tipX, rearX, halfWidth, notchX } = TRAJECTORY_CHEVRON
  // Flat chevron in the local tangent plane: +X forward, +Y radial up.
  const vertices = new Float32Array([
    tipX, 0, 0, rearX, 0, halfWidth, notchX, 0, 0, tipX, 0, 0, notchX, 0, 0, rearX, 0, -halfWidth,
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
