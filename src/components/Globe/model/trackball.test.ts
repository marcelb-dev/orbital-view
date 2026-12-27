import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { measureCameraRoll } from './cameraRoll.ts'
import {
  applyNorthUp,
  applyTrackballDrag,
  applyTrackballRotation,
  applyViewAxisRoll,
  cameraIsCentered,
  consumeDampedMotion,
  decayTrackballDelta,
  easeTowardNorthUp,
  rollAngleFromDrag,
  TRACKBALL_DAMPING,
  TRACKBALL_FRAME_DT,
  TRACKBALL_MAX_DT,
  trackballAngles,
  trackballDeltaTime,
  trackballSmoothAlpha,
} from './trackball.ts'

const VIEW_HEIGHT = 400
const DRAG_PX = 40
const EARTH_RADIUS = 100
const FRONT_SURFACE = new Vector3(0, 0, EARTH_RADIUS)

function northUpCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(50, 1, 0.1, 2000)
  camera.up.set(0, 1, 0)
  camera.position.set(0, 0, 400)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

function projectFront(camera: PerspectiveCamera): { x: number; y: number } {
  const projected = FRONT_SURFACE.clone().project(camera)
  return { x: projected.x, y: projected.y }
}

describe('trackballAngles', () => {
  it('maps a leftward drag to a positive yaw and an upward drag to a positive pitch', () => {
    const left = trackballAngles(-DRAG_PX, 0, VIEW_HEIGHT, 1)
    const up = trackballAngles(0, -DRAG_PX, VIEW_HEIGHT, 1)
    expect(left.yaw).toBeGreaterThan(0)
    expect(left.pitch).toBeCloseTo(0, 10)
    expect(up.pitch).toBeGreaterThan(0)
    expect(up.yaw).toBeCloseTo(0, 10)
  })
})

describe('applyTrackballDrag', () => {
  it('moves the front surface left on a leftward drag', () => {
    const camera = northUpCamera()
    const before = projectFront(camera)
    applyTrackballDrag(camera, -DRAG_PX, 0, VIEW_HEIGHT, 1)
    const after = projectFront(camera)
    expect(after.x - before.x).toBeLessThan(0)
    expect(Math.abs(after.x - before.x)).toBeGreaterThan(Math.abs(after.y - before.y))
    expect(cameraIsCentered(camera)).toBe(true)
  })

  it('moves the front surface up on an upward drag', () => {
    const camera = northUpCamera()
    const before = projectFront(camera)
    applyTrackballDrag(camera, 0, -DRAG_PX, VIEW_HEIGHT, 1)
    const after = projectFront(camera)
    expect(after.y - before.y).toBeGreaterThan(0)
    expect(Math.abs(after.y - before.y)).toBeGreaterThan(Math.abs(after.x - before.x))
    expect(cameraIsCentered(camera)).toBe(true)
  })

  it('keeps screen-aligned dragging after a 90° roll', () => {
    const camera = northUpCamera()
    applyViewAxisRoll(camera, Math.PI / 2)
    const before = projectFront(camera)
    applyTrackballDrag(camera, -DRAG_PX, 0, VIEW_HEIGHT, 1)
    const after = projectFront(camera)
    expect(after.x - before.x).toBeLessThan(0)
    expect(Math.abs(after.x - before.x)).toBeGreaterThan(Math.abs(after.y - before.y))
  })

  it('crosses the north pole without clamping or reversing the drag', () => {
    const camera = northUpCamera()
    let crossedPole = false
    let previousY = camera.position.y
    for (let step = 0; step < 12; step += 1) {
      applyTrackballDrag(camera, 0, -DRAG_PX, VIEW_HEIGHT, 1)
      if (previousY <= 0 && camera.position.y > 0) crossedPole = true
      previousY = camera.position.y
      expect(cameraIsCentered(camera)).toBe(true)
      expect(camera.position.length()).toBeCloseTo(400, 5)
    }
    expect(crossedPole).toBe(true)
    const before = camera.position.clone()
    applyTrackballDrag(camera, 0, -DRAG_PX, VIEW_HEIGHT, 1)
    expect(camera.position.distanceTo(before)).toBeGreaterThan(1)
    expect(Math.abs(camera.position.y)).toBeLessThan(399)
  })

  it('continues past the south pole instead of sticking at the limit', () => {
    const camera = northUpCamera()
    for (let step = 0; step < 18; step += 1) {
      applyTrackballDrag(camera, 0, DRAG_PX, VIEW_HEIGHT, 1)
    }
    expect(camera.position.y).toBeLessThan(0)
    const before = camera.position.clone()
    applyTrackballDrag(camera, 0, DRAG_PX, VIEW_HEIGHT, 1)
    expect(camera.position.distanceTo(before)).toBeGreaterThan(1)
    expect(cameraIsCentered(camera)).toBe(true)
  })
})

describe('view-axis roll', () => {
  it('changes measured camera roll without shifting the look target', () => {
    const camera = northUpCamera()
    expect(measureCameraRoll(camera)).toBeCloseTo(0, 5)
    applyViewAxisRoll(camera, 0.45)
    expect(measureCameraRoll(camera)).toBeCloseTo(0.45, 5)
    expect(cameraIsCentered(camera)).toBe(true)
    expect(camera.position.x).toBeCloseTo(0, 5)
    expect(camera.position.y).toBeCloseTo(0, 5)
  })

  it('maps a rightward roll drag to a positive twist', () => {
    expect(rollAngleFromDrag(DRAG_PX, VIEW_HEIGHT, 1)).toBeGreaterThan(0)
  })
})

describe('north-up restore', () => {
  it('snaps a rolled camera back to north-up', () => {
    const camera = northUpCamera()
    applyViewAxisRoll(camera, 0.8)
    applyTrackballRotation(camera, 0.3, -0.2)
    applyNorthUp(camera)
    expect(measureCameraRoll(camera)).toBeCloseTo(0, 5)
    expect(camera.up.y).toBeGreaterThan(0.99)
  })

  it('eases toward north-up and finishes exactly on time', () => {
    const camera = northUpCamera()
    applyViewAxisRoll(camera, Math.PI / 3)
    const from = camera.quaternion.clone()
    easeTowardNorthUp(camera, from, 350, 700)
    expect(Math.abs(measureCameraRoll(camera))).toBeLessThan(Math.PI / 3)
    expect(Math.abs(measureCameraRoll(camera))).toBeGreaterThan(0)
    easeTowardNorthUp(camera, from, 700, 700)
    expect(measureCameraRoll(camera)).toBeCloseTo(0, 5)
  })

  it('snaps immediately when duration is 0', () => {
    const camera = northUpCamera()
    applyViewAxisRoll(camera, 1.1)
    easeTowardNorthUp(camera, camera.quaternion.clone(), 0, 0)
    expect(measureCameraRoll(camera)).toBeCloseTo(0, 5)
  })
})

describe('decayTrackballDelta', () => {
  it('keeps most of the last drag so release still glides', () => {
    const decayed = decayTrackballDelta({ yaw: 0.2, pitch: -0.1 }, 0.1)
    expect(decayed.yaw).toBeCloseTo(0.18, 10)
    expect(decayed.pitch).toBeCloseTo(-0.09, 10)
  })
})

describe('trackball smoothing', () => {
  it('falls back to a 60 Hz step when deltaTime is omitted or invalid', () => {
    expect(trackballDeltaTime()).toBe(TRACKBALL_FRAME_DT)
    expect(trackballDeltaTime(null)).toBe(TRACKBALL_FRAME_DT)
    expect(trackballDeltaTime(0)).toBe(TRACKBALL_FRAME_DT)
    expect(trackballDeltaTime(-0.2)).toBe(TRACKBALL_FRAME_DT)
    expect(trackballDeltaTime(Number.NaN)).toBe(TRACKBALL_FRAME_DT)
  })

  it('clamps a long hitch so one update cannot dump the whole pending turn', () => {
    expect(trackballDeltaTime(1)).toBe(TRACKBALL_MAX_DT)
    expect(trackballSmoothAlpha(1)).toBeCloseTo(trackballSmoothAlpha(TRACKBALL_MAX_DT), 10)
    expect(trackballSmoothAlpha(1)).toBeLessThan(1)
  })

  it('matches OrbitControls-style damping at 60 Hz and stays frame-rate independent', () => {
    expect(trackballSmoothAlpha(TRACKBALL_FRAME_DT)).toBeCloseTo(TRACKBALL_DAMPING, 10)
    const half = trackballSmoothAlpha(TRACKBALL_FRAME_DT / 2)
    const full = trackballSmoothAlpha(TRACKBALL_FRAME_DT)
    const remainAfterTwoHalves = (1 - half) * (1 - half)
    expect(remainAfterTwoHalves).toBeCloseTo(1 - full, 10)
  })

  it('consumes only a damped fraction of yaw, pitch, and roll', () => {
    const pending = { yaw: 0.4, pitch: -0.2, roll: 0.3 }
    const { applied, remaining } = consumeDampedMotion(pending, TRACKBALL_DAMPING)
    expect(applied.yaw).toBeCloseTo(0.04, 10)
    expect(applied.pitch).toBeCloseTo(-0.02, 10)
    expect(applied.roll).toBeCloseTo(0.03, 10)
    expect(remaining.yaw).toBeCloseTo(0.36, 10)
    expect(remaining.pitch).toBeCloseTo(-0.18, 10)
    expect(remaining.roll).toBeCloseTo(0.27, 10)
  })
})
