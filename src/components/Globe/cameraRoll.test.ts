import { PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'
import { applyCameraRoll, measureCameraRoll } from './cameraRoll.ts'

function northUpCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(50, 1, 0.1, 2000)
  camera.up.set(0, 1, 0)
  camera.position.set(0, 0, 400)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

describe('camera roll', () => {
  it('starts north-up and reports a near-zero measured roll', () => {
    expect(measureCameraRoll(northUpCamera())).toBeCloseTo(0, 5)
  })

  it('keeps the applied roll after lookAt rebuilds the north-up pose', () => {
    const camera = northUpCamera()
    const roll = 0.45
    camera.lookAt(0, 0, 0)
    applyCameraRoll(camera, roll)
    expect(measureCameraRoll(camera)).toBeCloseTo(roll, 5)

    camera.lookAt(0, 0, 0)
    expect(measureCameraRoll(camera)).toBeCloseTo(0, 5)

    applyCameraRoll(camera, roll)
    expect(measureCameraRoll(camera)).toBeCloseTo(roll, 5)
  })
})
