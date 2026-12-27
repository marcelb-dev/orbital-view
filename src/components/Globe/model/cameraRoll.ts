import type { GlobeInstance } from 'globe.gl'
import { Quaternion, Vector3, type Camera } from 'three'
import {
  applyNorthUp,
  applyTrackballRotation,
  applyViewAxisRoll,
  consumeDampedMotion,
  easeTowardNorthUp,
  rollAngleFromDrag,
  trackballAngles,
  trackballMotionSpent,
  trackballSmoothAlpha,
  type TrackballMotion,
} from './trackball.ts'

const WORLD_UP = new Vector3(0, 1, 0)
const ORIGIN = new Vector3(0, 0, 0)
const _view = new Vector3()
const _expectedUp = new Vector3()
const _expectedRight = new Vector3()
const _cameraUp = new Vector3()
const _savedPosition = new Vector3()
const _savedUp = new Vector3()
const _direction = new Vector3()

interface TrackballControls {
  update: (deltaTime?: number | null) => boolean
  enableDamping?: boolean
  enablePan?: boolean
  enableRotate?: boolean
  rotateSpeed?: number
  dampingFactor?: number
  mouseButtons?: { LEFT: number; MIDDLE: number; RIGHT: number }
  domElement?: HTMLElement
}

interface NorthUpReset {
  from: Quaternion
  started: number
  duration: number
}

interface TrackballSession {
  dragging: boolean
  rolling: boolean
  lastX: number
  lastY: number
  pending: TrackballMotion
  pointers: number
  northUp: NorthUpReset | null
}

function emptyMotion(): TrackballMotion {
  return { yaw: 0, pitch: 0, roll: 0 }
}

const sessions = new WeakMap<Camera, TrackballSession>()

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
 * Kept so older roll tests and any remaining north-up path can still twist the
 * camera after a lookAt rebuild.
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

function sessionFor(camera: Camera): TrackballSession {
  const existing = sessions.get(camera)
  if (existing) return existing
  const created: TrackballSession = {
    dragging: false,
    rolling: false,
    lastX: 0,
    lastY: 0,
    pending: emptyMotion(),
    pointers: 0,
    northUp: null,
  }
  sessions.set(camera, created)
  return created
}

export function cancelTrackballInertia(camera: Camera): void {
  const session = sessions.get(camera)
  if (!session) return
  session.pending = emptyMotion()
}

export function cancelNorthUpReset(camera: Camera): void {
  const session = sessions.get(camera)
  if (!session) return
  session.northUp = null
}

export function beginNorthUpReset(camera: Camera, durationMs: number, now = performance.now()): void {
  const session = sessionFor(camera)
  session.pending = emptyMotion()
  if (durationMs <= 0) {
    session.northUp = null
    applyNorthUp(camera)
    return
  }
  session.northUp = {
    from: camera.quaternion.clone(),
    started: now,
    duration: durationMs,
  }
}

export function advanceNorthUpReset(camera: Camera, now: number): void {
  const session = sessions.get(camera)
  const reset = session?.northUp
  if (!session || !reset) return
  easeTowardNorthUp(camera, reset.from, now - reset.started, reset.duration)
  if (now - reset.started >= reset.duration) session.northUp = null
}

export function applyTrackballTwist(camera: Camera, angle: number): void {
  const session = sessionFor(camera)
  session.pending.yaw = 0
  session.pending.pitch = 0
  session.pending.roll += angle
}

function applyPendingTrackballMotion(
  camera: Camera,
  session: TrackballSession,
  deltaTime?: number | null,
): void {
  if (session.northUp || trackballMotionSpent(session.pending)) return
  const { applied, remaining } = consumeDampedMotion(
    session.pending,
    trackballSmoothAlpha(deltaTime),
  )
  applyTrackballRotation(camera, applied.yaw, applied.pitch)
  applyViewAxisRoll(camera, applied.roll)
  session.pending = trackballMotionSpent(remaining) ? emptyMotion() : remaining
}

function preserveTrackballPose(camera: Camera, distance: number): void {
  _direction.copy(_savedPosition)
  if (_direction.lengthSq() < 1e-12) return
  camera.position.copy(_direction.normalize().multiplyScalar(distance))
  camera.up.copy(_savedUp)
  camera.lookAt(ORIGIN)
  camera.updateMatrixWorld()
}

function isRollGesture(event: PointerEvent): boolean {
  return event.button === 2 || (event.button === 0 && event.shiftKey)
}

export function bindGlobeTrackball(globe: GlobeInstance): () => void {
  const camera = globe.camera()
  const controls = globe.controls() as TrackballControls | undefined
  if (!isGlobeCamera(camera) || typeof controls?.update !== 'function') {
    return () => {}
  }

  const canvas = controls.domElement
  const session = sessionFor(camera)
  controls.enablePan = false
  controls.enableRotate = false
  if (controls.mouseButtons) controls.mouseButtons.RIGHT = -1

  const originalUpdate = controls.update.bind(controls)
  controls.update = ((deltaTime?: number | null) => {
    applyPendingTrackballMotion(camera, session, deltaTime)

    _savedPosition.copy(camera.position)
    _savedUp.copy(camera.up)
    const changed = originalUpdate(deltaTime)
    const distance = camera.position.length()
    preserveTrackballPose(camera, distance > 0 ? distance : _savedPosition.length())
    return changed
  }) as typeof controls.update

  const rotateSpeed = () => controls.rotateSpeed ?? 0.3
  const viewHeight = () => canvas?.clientHeight || 1

  const onPointerDown = (event: PointerEvent) => {
    session.pointers += 1
    session.pending = emptyMotion()
    session.northUp = null
    if (session.pointers !== 1) {
      session.dragging = false
      session.rolling = false
      return
    }
    session.lastX = event.clientX
    session.lastY = event.clientY
    session.rolling = isRollGesture(event)
    session.dragging = !session.rolling && (event.button === 0 || event.pointerType !== 'mouse')
  }

  const onPointerMove = (event: PointerEvent) => {
    if (session.pointers !== 1) return
    const dx = event.clientX - session.lastX
    const dy = event.clientY - session.lastY
    session.lastX = event.clientX
    session.lastY = event.clientY
    if (session.rolling) {
      session.pending.roll += rollAngleFromDrag(dx, viewHeight(), rotateSpeed())
      return
    }
    if (!session.dragging) return
    const delta = trackballAngles(dx, dy, viewHeight(), rotateSpeed())
    session.pending.yaw += delta.yaw
    session.pending.pitch += delta.pitch
  }

  const onPointerUp = () => {
    session.pointers = Math.max(0, session.pointers - 1)
    if (session.pointers === 0) {
      session.dragging = false
      session.rolling = false
    }
  }

  const onContextMenu = (event: Event) => {
    event.preventDefault()
  }

  canvas?.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  canvas?.addEventListener('contextmenu', onContextMenu)

  return () => {
    controls.update = originalUpdate
    canvas?.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    canvas?.removeEventListener('contextmenu', onContextMenu)
    sessions.delete(camera)
  }
}
