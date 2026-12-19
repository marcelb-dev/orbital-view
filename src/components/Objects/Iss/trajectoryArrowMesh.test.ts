import { describe, expect, it } from 'vitest'
import { DoubleSide, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import {
  TRAJECTORY_CHEVRON,
  createTrajectoryArrow,
  disposeTrajectoryArrow,
  hideTrajectoryArrow,
  trajectoryArrowLook,
  updateTrajectoryArrow,
} from './trajectoryArrowMesh.ts'
import type { TrajectoryArrowPose } from '../../../services/trajectoryArrow.ts'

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

describe('createTrajectoryArrow', () => {
  it('builds a subtle unlit double-sided chevron in the orbital-track color', () => {
    const arrow = createTrajectoryArrow()
    const mesh = arrow.children[0]
    expect(arrow.name).toBe('iss-trajectory-arrow')
    expect(arrow.visible).toBe(false)
    expect(mesh).toBeInstanceOf(Mesh)
    if (!(mesh instanceof Mesh)) throw new Error('missing chevron mesh')
    const material = mesh.material as MeshBasicMaterial
    expect(material).toBeInstanceOf(MeshBasicMaterial)
    expect(`#${material.color.getHexString()}`).toBe(trajectoryArrowLook.color)
    expect(material.opacity).toBe(trajectoryArrowLook.opacity)
    expect(trajectoryArrowLook.opacity).toBeGreaterThanOrEqual(0.55)
    expect(trajectoryArrowLook.opacity).toBeLessThanOrEqual(0.6)
    expect(material.transparent).toBe(true)
    expect(material.side).toBe(DoubleSide)
    expect(material.depthWrite).toBe(false)

    const length = TRAJECTORY_CHEVRON.tipX - TRAJECTORY_CHEVRON.rearX
    const previousLength = 3.5
    expect(length / previousLength).toBeGreaterThanOrEqual(0.5)
    expect(length / previousLength).toBeLessThanOrEqual(0.6)
    expect(TRAJECTORY_CHEVRON.halfWidth).toBeLessThan(0.5)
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
})
