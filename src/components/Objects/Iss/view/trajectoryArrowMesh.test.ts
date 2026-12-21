import { describe, expect, it } from 'vitest'
import { DoubleSide, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import {
  TRAJECTORY_CHEVRON,
  createTrajectoryArrow,
  disposeTrajectoryArrow,
  hideTrajectoryArrow,
  setTrajectoryArrowOpacity,
  trajectoryArrowLook,
  updateTrajectoryArrow,
} from './trajectoryArrowMesh.ts'
import type { TrajectoryArrowPose } from '../../../../services/trajectoryArrow.ts'
import { issLook } from '../model/issModel.ts'

const pose: TrajectoryArrowPose = {
  lat: 12.5,
  lng: 40,
  altitudeKm: 420,
  position: { x: 0, y: 0, z: 106 },
  issPosition: { x: 0, y: 0, z: 100 },
  forward: { x: 1, y: 0, z: 0 },
  up: { x: 0, y: 1, z: 0 },
  right: { x: 0, y: 0, z: 1 },
}

function chevronMesh(arrow: Group): Mesh {
  const mesh = arrow.children[0]
  if (!(mesh instanceof Mesh)) throw new Error('missing chevron mesh')
  return mesh
}

function pointInTriangle(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
): boolean {
  const v0x = cx - ax
  const v0z = cz - az
  const v1x = bx - ax
  const v1z = bz - az
  const v2x = px - ax
  const v2z = pz - az
  const dot00 = v0x * v0x + v0z * v0z
  const dot01 = v0x * v1x + v0z * v1z
  const dot02 = v0x * v2x + v0z * v2z
  const dot11 = v1x * v1x + v1z * v1z
  const dot12 = v1x * v2x + v1z * v2z
  const denom = dot00 * dot11 - dot01 * dot01
  if (Math.abs(denom) < 1e-12) return false
  const u = (dot11 * dot02 - dot01 * dot12) / denom
  const v = (dot00 * dot12 - dot01 * dot02) / denom
  return u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6
}

describe('createTrajectoryArrow', () => {
  it('builds a compact gold open chevron whose arms leave the orbit line', () => {
    const arrow = createTrajectoryArrow()
    const mesh = chevronMesh(arrow)
    expect(arrow.name).toBe('iss-trajectory-arrow')
    expect(arrow.visible).toBe(false)
    const material = mesh.material as MeshBasicMaterial
    expect(material).toBeInstanceOf(MeshBasicMaterial)
    expect(`#${material.color.getHexString()}`).toBe(trajectoryArrowLook.color)
    expect(trajectoryArrowLook.color).toBe(issLook.ringColor)
    expect(trajectoryArrowLook.color).toBe('#e6b15a')
    expect(material.opacity).toBe(0)
    expect(material.transparent).toBe(true)
    expect(material.side).toBe(DoubleSide)
    expect(material.depthWrite).toBe(false)
    expect(mesh.position.y).toBe(TRAJECTORY_CHEVRON.radialOffset)
    expect(TRAJECTORY_CHEVRON.spreadDeg).toBeGreaterThanOrEqual(65)
    expect(TRAJECTORY_CHEVRON.spreadDeg).toBeLessThanOrEqual(70)
    expect(TRAJECTORY_CHEVRON.stroke).toBeGreaterThanOrEqual(0.12)
    expect(TRAJECTORY_CHEVRON.stroke).toBeLessThanOrEqual(0.15)
    expect(TRAJECTORY_CHEVRON.armLength / 1.75).toBeGreaterThanOrEqual(0.45)
    expect(TRAJECTORY_CHEVRON.armLength / 1.75).toBeLessThanOrEqual(0.5)

    const positions = mesh.geometry.getAttribute('position')
    let maxZ = -Infinity
    let minZ = Infinity
    let maxX = -Infinity
    let minX = Infinity
    for (let index = 0; index < positions.count; index += 1) {
      maxZ = Math.max(maxZ, positions.getZ(index))
      minZ = Math.min(minZ, positions.getZ(index))
      maxX = Math.max(maxX, positions.getX(index))
      minX = Math.min(minX, positions.getX(index))
    }
    expect(maxZ).toBeGreaterThan(0.3)
    expect(minZ).toBeLessThan(-0.3)
    expect(maxX - minX).toBeGreaterThan(0.55)
    expect(maxX - minX).toBeLessThan(1.2)

    const interiorX = (maxX + minX) / 2 - 0.15
    let covered = false
    for (let index = 0; index < positions.count; index += 3) {
      if (
        pointInTriangle(
          interiorX,
          0,
          positions.getX(index),
          positions.getZ(index),
          positions.getX(index + 1),
          positions.getZ(index + 1),
          positions.getX(index + 2),
          positions.getZ(index + 2),
        )
      ) {
        covered = true
      }
    }
    expect(covered).toBe(false)
    disposeTrajectoryArrow(arrow)
  })
})

describe('updateTrajectoryArrow', () => {
  it('places the chevron on the path and aligns local +X with the forward tangent', () => {
    const arrow = new Group()
    updateTrajectoryArrow(
      {
        getCoords: (lat, lng, alt) => ({ x: lat, y: lng, z: alt ?? 0 }),
      },
      arrow,
      pose,
    )

    expect(arrow.visible).toBe(true)
    expect(arrow.position.toArray()).toEqual([12.5, 40, 420 / 6371])
    const forward = new Vector3(1, 0, 0).applyQuaternion(arrow.quaternion)
    const up = new Vector3(0, 1, 0).applyQuaternion(arrow.quaternion)
    expect(forward.x).toBeCloseTo(1)
    expect(forward.y).toBeCloseTo(0)
    expect(forward.z).toBeCloseTo(0)
    expect(up.x).toBeCloseTo(0)
    expect(up.y).toBeCloseTo(1)
    expect(up.z).toBeCloseTo(0)

    hideTrajectoryArrow(arrow)
    expect(arrow.visible).toBe(false)
  })

  it('updates chevron opacity for the directional pulse fade', () => {
    const arrow = createTrajectoryArrow()
    setTrajectoryArrowOpacity(arrow, 0.9)
    const mesh = chevronMesh(arrow)
    expect((mesh.material as MeshBasicMaterial).opacity).toBe(0.9)
    disposeTrajectoryArrow(arrow)
  })
})
