import type { GlobeInstance } from 'globe.gl'
import { Vector3, type Camera } from 'three'

const WORLD_UP = new Vector3(0, 1, 0)
const _view = new Vector3()
const _expectedUp = new Vector3()
const _expectedRight = new Vector3()
const _cameraUp = new Vector3()

export function isGlobeCamera(camera: unknown): camera is Camera {
  if (!camera || typeof camera !== 'object') return false
  const candidate = camera as Camera
  const elements = candidate.matrixWorld?.elements
  return (
    typeof candidate.lookAt === 'function' &&
    typeof candidate.rotateZ === 'function' &&
    typeof candidate.getWorldDirection === 'function' &&
    !!elements &&
    typeof elements.length === 'number' &&
    typeof elements[0] === 'number'
  )
}

/**
 * OrbitControls.lookAt() rebuilds a north-up orientation from camera.up every
 * update. Apply roll afterwards, around the view axis, so orbit and pinch keep
 * working and the tilt survives the next frame.
 */
export function applyCameraRoll(camera: Camera, roll: number): void {
  if (roll !== 0) camera.rotateZ(roll)
  camera.updateMatrixWorld()
}

/** Camera twist around the look direction, relative to north-up. */
export function measureCameraRoll(camera: Camera): number {
  camera.updateMatrixWorld()
  camera.getWorldDirection(_view)
  _expectedUp.copy(WORLD_UP).addScaledVector(_view, -WORLD_UP.dot(_view))
  if (_expectedUp.lengthSq() < 1e-8) {
    _expectedUp.set(0, 0, 1).addScaledVector(_view, -_view.z)
  }
  _expectedUp.normalize()
  _expectedRight.crossVectors(_expectedUp, _view).normalize()
  _cameraUp.setFromMatrixColumn(camera.matrixWorld, 1)
  return Math.atan2(_cameraUp.dot(_expectedRight), _cameraUp.dot(_expectedUp))
}

export function bindCameraRoll(globe: GlobeInstance, readRoll: () => number): () => void {
  const camera = globe.camera()
  const controls = globe.controls()
  if (!isGlobeCamera(camera) || typeof controls?.update !== 'function') {
    return () => {}
  }

  const originalUpdate = controls.update.bind(controls)
  controls.update = ((deltaTime?: number | null) => {
    const changed = originalUpdate(deltaTime)
    applyCameraRoll(camera, readRoll())
    return changed
  }) as typeof controls.update

  applyCameraRoll(camera, readRoll())

  return () => {
    controls.update = originalUpdate
  }
}
