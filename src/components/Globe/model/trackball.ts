import { Quaternion, Vector3, type Camera } from 'three'

const WORLD_UP = new Vector3(0, 1, 0)
const ORIGIN = new Vector3(0, 0, 0)
const _right = new Vector3()
const _up = new Vector3()
const _view = new Vector3()
const _yaw = new Quaternion()
const _pitch = new Quaternion()
const _spin = new Quaternion()
const _from = new Quaternion()
const _to = new Quaternion()

/** Match the previous orbit drag scale so altitude-based rotateSpeed still feels familiar. */
export const TRACKBALL_TURN = Math.PI * 2

export const TRACKBALL_DAMPING = 0.1

/** Fallback frame step when `controls.update` is called without a delta. */
export const TRACKBALL_FRAME_DT = 1 / 60

/** Cap a long frame so a hitch cannot dump the entire pending turn at once. */
export const TRACKBALL_MAX_DT = 0.1

/**
 * Exponential rate that consumes `TRACKBALL_DAMPING` of the pending turn in one
 * 60 Hz frame, matching damped OrbitControls without depending on frame rate.
 */
export const TRACKBALL_SMOOTHING_RATE = -Math.log(1 - TRACKBALL_DAMPING) / TRACKBALL_FRAME_DT

export const TRACKBALL_DELTA_EPSILON = 1e-5

export interface TrackballDelta {
  yaw: number
  pitch: number
}

export interface TrackballMotion {
  yaw: number
  pitch: number
  roll: number
}

export function trackballAngles(
  dx: number,
  dy: number,
  viewHeight: number,
  rotateSpeed: number,
): TrackballDelta {
  const height = Math.max(viewHeight, 1)
  const scale = (TRACKBALL_TURN * rotateSpeed) / height
  return {
    yaw: -dx * scale,
    pitch: -dy * scale,
  }
}

export function rollAngleFromDrag(dx: number, viewHeight: number, rotateSpeed: number): number {
  const height = Math.max(viewHeight, 1)
  return (dx / height) * TRACKBALL_TURN * rotateSpeed
}

function cameraRight(camera: Camera): Vector3 {
  return _right.setFromMatrixColumn(camera.matrixWorld, 0).normalize()
}

function cameraUp(camera: Camera): Vector3 {
  return _up.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
}

function orthonormalizeUp(camera: Camera): void {
  camera.getWorldDirection(_view)
  camera.up.addScaledVector(_view, -camera.up.dot(_view))
  if (camera.up.lengthSq() < 1e-10) {
    camera.up.copy(WORLD_UP).addScaledVector(_view, -WORLD_UP.dot(_view))
  }
  if (camera.up.lengthSq() < 1e-10) {
    camera.up.set(0, 0, 1).addScaledVector(_view, -_view.z)
  }
  camera.up.normalize()
}

/**
 * Rotate the camera around the screen's vertical (yaw) and horizontal (pitch)
 * axes so a drag stays aligned with the current view, including over the poles.
 */
export function applyTrackballRotation(camera: Camera, yaw: number, pitch: number): void {
  if (yaw === 0 && pitch === 0) return
  camera.updateMatrixWorld()
  _yaw.setFromAxisAngle(cameraUp(camera), yaw)
  _pitch.setFromAxisAngle(cameraRight(camera), pitch)
  _spin.copy(_yaw).multiply(_pitch)
  camera.position.applyQuaternion(_spin)
  camera.up.applyQuaternion(_spin)
  orthonormalizeUp(camera)
  camera.lookAt(ORIGIN)
  camera.updateMatrixWorld()
}

export function applyTrackballDrag(
  camera: Camera,
  dx: number,
  dy: number,
  viewHeight: number,
  rotateSpeed: number,
): TrackballDelta {
  const delta = trackballAngles(dx, dy, viewHeight, rotateSpeed)
  applyTrackballRotation(camera, delta.yaw, delta.pitch)
  return delta
}

/** Twist the camera around the look direction. Positive roll spins the globe clockwise on screen. */
export function applyViewAxisRoll(camera: Camera, angle: number): void {
  if (angle === 0) return
  camera.rotateZ(angle)
  camera.updateMatrixWorld()
  camera.up.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
  orthonormalizeUp(camera)
  camera.updateMatrixWorld()
}

export function decayTrackballDelta(delta: TrackballDelta, damping = TRACKBALL_DAMPING): TrackballDelta {
  const remain = 1 - damping
  return {
    yaw: delta.yaw * remain,
    pitch: delta.pitch * remain,
  }
}

export function trackballDeltaSpent(delta: TrackballDelta): boolean {
  return Math.abs(delta.yaw) < TRACKBALL_DELTA_EPSILON && Math.abs(delta.pitch) < TRACKBALL_DELTA_EPSILON
}

export function trackballMotionSpent(motion: TrackballMotion): boolean {
  return trackballDeltaSpent(motion) && Math.abs(motion.roll) < TRACKBALL_DELTA_EPSILON
}

/** Clamp `deltaTime` from the render loop, with a 60 Hz fallback when it is omitted. */
export function trackballDeltaTime(deltaTime?: number | null): number {
  if (typeof deltaTime !== 'number' || !Number.isFinite(deltaTime) || deltaTime <= 0) {
    return TRACKBALL_FRAME_DT
  }
  return Math.min(deltaTime, TRACKBALL_MAX_DT)
}

/** Frame-rate independent fraction of pending motion to apply this update. */
export function trackballSmoothAlpha(
  deltaTime?: number | null,
  rate = TRACKBALL_SMOOTHING_RATE,
): number {
  return 1 - Math.exp(-rate * trackballDeltaTime(deltaTime))
}

export function consumeDampedAngle(
  pending: number,
  alpha: number,
): { applied: number; remaining: number } {
  const applied = pending * alpha
  return { applied, remaining: pending - applied }
}

export function consumeDampedMotion(
  pending: TrackballMotion,
  alpha: number,
): { applied: TrackballMotion; remaining: TrackballMotion } {
  const yaw = consumeDampedAngle(pending.yaw, alpha)
  const pitch = consumeDampedAngle(pending.pitch, alpha)
  const roll = consumeDampedAngle(pending.roll, alpha)
  return {
    applied: { yaw: yaw.applied, pitch: pitch.applied, roll: roll.applied },
    remaining: { yaw: yaw.remaining, pitch: pitch.remaining, roll: roll.remaining },
  }
}

export function northUpQuaternion(camera: Camera, target = _to): Quaternion {
  const position = camera.position
  _view.copy(position).normalize()
  _up.copy(WORLD_UP).addScaledVector(_view, -WORLD_UP.dot(_view))
  if (_up.lengthSq() < 1e-10) {
    _up.set(0, 0, 1).addScaledVector(_view, -_view.z)
  }
  _up.normalize()
  _right.crossVectors(_up, _view).normalize()
  _up.crossVectors(_view, _right).normalize()
  const matrix = camera.matrixWorld.clone()
  matrix.makeBasis(_right, _up, _view)
  return target.setFromRotationMatrix(matrix)
}

export function applyNorthUp(camera: Camera): void {
  camera.up.copy(WORLD_UP)
  camera.lookAt(ORIGIN)
  camera.updateMatrixWorld()
}

export function easeTowardNorthUp(
  camera: Camera,
  from: Quaternion,
  elapsedMs: number,
  durationMs: number,
): void {
  if (durationMs <= 0 || elapsedMs >= durationMs) {
    applyNorthUp(camera)
    return
  }
  if (elapsedMs <= 0) return
  const t = elapsedMs / durationMs
  const eased = t * t * (3 - 2 * t)
  northUpQuaternion(camera, _to)
  _from.copy(from)
  camera.quaternion.copy(_from).slerp(_to, eased)
  camera.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
  orthonormalizeUp(camera)
  camera.lookAt(ORIGIN)
  camera.updateMatrixWorld()
}

export function cameraIsCentered(camera: Camera, epsilon = 1e-3): boolean {
  camera.getWorldDirection(_view)
  _up.copy(camera.position).normalize().negate()
  return _view.distanceTo(_up) <= epsilon
}
