export interface TwistPoint {
  x: number
  y: number
}

/** Ignore tiny two-finger rotation so pinch-to-zoom does not tilt the globe. */
export const TWIST_DEADZONE_RAD = (7 * Math.PI) / 180

const TWO_PI = Math.PI * 2

export function fingerAngle(a: TwistPoint, b: TwistPoint): number {
  return Math.atan2(b.y - a.y, b.x - a.x)
}

/** Shortest signed delta from `from` to `to`, in (-π, π]. */
export function wrapAngleDelta(from: number, to: number): number {
  let delta = to - from
  while (delta > Math.PI) delta -= TWO_PI
  while (delta < -Math.PI) delta += TWO_PI
  return delta
}

export function accumulateTwist(accumulated: number, lastAngle: number, nextAngle: number): number {
  return accumulated + wrapAngleDelta(lastAngle, nextAngle)
}

/**
 * Screen Y grows downward, so a decreasing atan2 is a counter-clockwise twist
 * (top finger left, bottom finger right). Camera rotateZ spins the globe the
 * opposite way on screen, so keep the accumulated sign: the globe then follows
 * the fingers.
 */
export function twistRollDelta(accumulated: number, deadzone = TWIST_DEADZONE_RAD): number {
  const magnitude = Math.abs(accumulated)
  if (magnitude < deadzone) return 0
  return Math.sign(accumulated) * (magnitude - deadzone)
}

export function northUpRoll(startRoll: number, elapsedMs: number, durationMs: number): number {
  if (durationMs <= 0 || elapsedMs >= durationMs) return 0
  if (elapsedMs <= 0) return startRoll
  const t = elapsedMs / durationMs
  const eased = t * t * (3 - 2 * t)
  return startRoll + wrapAngleDelta(startRoll, 0) * eased
}
