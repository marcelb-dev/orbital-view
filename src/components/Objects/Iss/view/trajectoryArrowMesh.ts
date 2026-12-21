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
import { EARTH_RADIUS_KM, type TrajectoryArrowPose } from '../../../../services/trajectoryArrow.ts'
import { issLook } from '../model/issModel.ts'

export const trajectoryArrowLook = {
  color: issLook.ringColor,
  opacity: 0.9,
} as const

/** Compact open `>` chevron, about half the previous size, in the ping gold. */
export const TRAJECTORY_CHEVRON = {
  spreadDeg: 68,
  armLength: 0.84,
  stroke: 0.14,
  radialOffset: 0.08,
} as const

const ARROW_NAME = 'iss-trajectory-arrow'

interface PlanePoint {
  x: number
  z: number
}

function add(a: PlanePoint, b: PlanePoint): PlanePoint {
  return { x: a.x + b.x, z: a.z + b.z }
}

function scale(a: PlanePoint, s: number): PlanePoint {
  return { x: a.x * s, z: a.z * s }
}

function intersect(p: PlanePoint, d: PlanePoint, q: PlanePoint, e: PlanePoint): PlanePoint {
  const det = d.x * e.z - d.z * e.x
  if (Math.abs(det) < 1e-9) throw new Error('parallel chevron edges')
  const t = ((q.x - p.x) * e.z - (q.z - p.z) * e.x) / det
  return { x: p.x + t * d.x, z: p.z + t * d.z }
}

function createChevronGeometry(): BufferGeometry {
  const halfSpread = ((TRAJECTORY_CHEVRON.spreadDeg / 2) * Math.PI) / 180
  const halfStroke = TRAJECTORY_CHEVRON.stroke / 2
  const armLength = TRAJECTORY_CHEVRON.armLength
  const origin = { x: 0, z: 0 }

  const leftDir = { x: -Math.cos(halfSpread), z: Math.sin(halfSpread) }
  const rightDir = { x: -Math.cos(halfSpread), z: -Math.sin(halfSpread) }
  const leftOuter = { x: Math.sin(halfSpread), z: Math.cos(halfSpread) }
  const leftInner = scale(leftOuter, -1)
  const rightOuter = { x: Math.sin(halfSpread), z: -Math.cos(halfSpread) }
  const rightInner = scale(rightOuter, -1)

  const outerApex = intersect(
    add(origin, scale(leftOuter, halfStroke)),
    leftDir,
    add(origin, scale(rightOuter, halfStroke)),
    rightDir,
  )
  const innerApex = intersect(
    add(origin, scale(leftInner, halfStroke)),
    leftDir,
    add(origin, scale(rightInner, halfStroke)),
    rightDir,
  )
  const leftOuterRear = add(add(origin, scale(leftDir, armLength)), scale(leftOuter, halfStroke))
  const leftInnerRear = add(add(origin, scale(leftDir, armLength)), scale(leftInner, halfStroke))
  const rightOuterRear = add(add(origin, scale(rightDir, armLength)), scale(rightOuter, halfStroke))
  const rightInnerRear = add(add(origin, scale(rightDir, armLength)), scale(rightInner, halfStroke))

  const vertices = new Float32Array([
    outerApex.x, 0, outerApex.z, leftOuterRear.x, 0, leftOuterRear.z, leftInnerRear.x, 0, leftInnerRear.z,
    outerApex.x, 0, outerApex.z, leftInnerRear.x, 0, leftInnerRear.z, innerApex.x, 0, innerApex.z,
    outerApex.x, 0, outerApex.z, innerApex.x, 0, innerApex.z, rightInnerRear.x, 0, rightInnerRear.z,
    outerApex.x, 0, outerApex.z, rightInnerRear.x, 0, rightInnerRear.z, rightOuterRear.x, 0, rightOuterRear.z,
  ])
  const geometry = new BufferGeometry()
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
      opacity: 0,
      side: DoubleSide,
      depthWrite: false,
    }),
  )
  mesh.name = `${ARROW_NAME}-mesh`
  mesh.position.y = TRAJECTORY_CHEVRON.radialOffset
  mesh.renderOrder = 2
  group.add(mesh)
  group.visible = false
  return group
}

export function setTrajectoryArrowOpacity(root: Object3D, opacity: number): void {
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const material of materials) {
      if (material instanceof MeshBasicMaterial) material.opacity = opacity
    }
  })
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
