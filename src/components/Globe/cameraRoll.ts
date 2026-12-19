import type { GlobeInstance } from 'globe.gl'
import { Vector3, type Camera } from 'three'

const WORLD_UP = new Vector3(0, 1, 0)
const _view = new Vector3()
const _expectedUp = new Vector3()
const _expectedRight = new Vector3()
const _cameraUp = new Vector3()

interface RotateStart {
  x: number
  y: number
  set(x: number, y: number): void
}

interface RollAwareControls {
  update: (deltaTime?: number | null) => boolean
  _rotateStart?: RotateStart
  _pointers?: { length: number }
  _handleMouseMoveRotate?: (event: { clientX: number; clientY: number }) => void
  _handleTouchMoveRotate?: (event: { pageX: number; pageY: number }) => void
}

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

/**
 * OrbitControls reads drag deltas in north-up screen axes. After the camera
 * rolls, rotate that delta back into the unrolled frame so a leftward swipe
 * still orbits as a leftward swipe on screen.
 */
export function rolledDragDelta(
  dx: number,
  dy: number,
  roll: number,
): { x: number; y: number } {
  if (roll === 0) return { x: dx, y: dy }
  const cos = Math.cos(roll)
  const sin = Math.sin(roll)
  return {
    x: dx * cos + dy * sin,
    y: -dx * sin + dy * cos,
  }
}

function bindRolledRotate(
  controls: RollAwareControls,
  readRoll: () => number,
): () => void {
  const rotateStart = controls._rotateStart
  const originalMouseRotate = controls._handleMouseMoveRotate
  const originalTouchRotate = controls._handleTouchMoveRotate
  if (!rotateStart) return () => {}

  if (typeof originalMouseRotate === 'function') {
    controls._handleMouseMoveRotate = (event) => {
      const startX = rotateStart.x
      const startY = rotateStart.y
      const mapped = rolledDragDelta(event.clientX - startX, event.clientY - startY, readRoll())
      originalMouseRotate.call(controls, {
        clientX: startX + mapped.x,
        clientY: startY + mapped.y,
      })
      rotateStart.set(event.clientX, event.clientY)
    }
  }

  if (typeof originalTouchRotate === 'function') {
    controls._handleTouchMoveRotate = (event) => {
      if ((controls._pointers?.length ?? 1) !== 1) {
        originalTouchRotate.call(controls, event)
        return
      }
      const startX = rotateStart.x
      const startY = rotateStart.y
      const mapped = rolledDragDelta(event.pageX - startX, event.pageY - startY, readRoll())
      originalTouchRotate.call(controls, {
        pageX: startX + mapped.x,
        pageY: startY + mapped.y,
      })
      rotateStart.set(event.pageX, event.pageY)
    }
  }

  return () => {
    if (typeof originalMouseRotate === 'function') {
      controls._handleMouseMoveRotate = originalMouseRotate
    }
    if (typeof originalTouchRotate === 'function') {
      controls._handleTouchMoveRotate = originalTouchRotate
    }
  }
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

  const unbindRotate = bindRolledRotate(controls as RollAwareControls, readRoll)
  applyCameraRoll(camera, readRoll())

  return () => {
    unbindRotate()
    controls.update = originalUpdate
  }
}
