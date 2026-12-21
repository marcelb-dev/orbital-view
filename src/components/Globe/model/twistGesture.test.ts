import { describe, expect, it } from 'vitest'
import {
  TWIST_DEADZONE_RAD,
  accumulateTwist,
  fingerAngle,
  northUpRoll,
  twistRollDelta,
  wrapAngleDelta,
} from './twistGesture.ts'

describe('wrapAngleDelta', () => {
  it('returns the short step across the ±π seam', () => {
    const from = Math.PI - 0.05
    const to = -Math.PI + 0.04
    const delta = wrapAngleDelta(from, to)
    expect(delta).toBeCloseTo(0.09, 5)
    expect(Math.abs(delta)).toBeLessThan(0.2)
  })

  it('keeps ordinary deltas unchanged', () => {
    expect(wrapAngleDelta(0.2, 0.5)).toBeCloseTo(0.3, 10)
    expect(wrapAngleDelta(-0.4, -0.1)).toBeCloseTo(0.3, 10)
  })
})

describe('twistRollDelta', () => {
  it('holds roll at 0 inside the activation deadzone', () => {
    expect(TWIST_DEADZONE_RAD).toBeGreaterThanOrEqual((6 * Math.PI) / 180)
    expect(TWIST_DEADZONE_RAD).toBeLessThanOrEqual((8 * Math.PI) / 180)
    expect(twistRollDelta(TWIST_DEADZONE_RAD * 0.5)).toBe(0)
    expect(twistRollDelta(-TWIST_DEADZONE_RAD * 0.9)).toBe(0)
  })

  it('starts applying roll only after the deadzone, without a jump', () => {
    const extra = (4 * Math.PI) / 180
    expect(twistRollDelta(TWIST_DEADZONE_RAD + extra)).toBeCloseTo(extra, 10)
    expect(twistRollDelta(-(TWIST_DEADZONE_RAD + extra))).toBeCloseTo(-extra, 10)
  })

  it('maps top-finger-left and bottom-finger-right to a globe-following counter-clockwise roll', () => {
    const top = { x: 0, y: -40 }
    const bottom = { x: 0, y: 40 }
    const start = fingerAngle(top, bottom)
    const twistedTop = { x: -18, y: -40 }
    const twistedBottom = { x: 18, y: 40 }
    const next = fingerAngle(twistedTop, twistedBottom)
    const accumulated = accumulateTwist(0, start, next)
    expect(accumulated).toBeLessThan(-TWIST_DEADZONE_RAD)
    // Negative camera roll rotates the globe counter-clockwise on screen.
    expect(twistRollDelta(accumulated)).toBeLessThan(0)
  })

  it('maps top-finger-right and bottom-finger-left to a globe-following clockwise roll', () => {
    const top = { x: 0, y: -40 }
    const bottom = { x: 0, y: 40 }
    const start = fingerAngle(top, bottom)
    const twistedTop = { x: 18, y: -40 }
    const twistedBottom = { x: -18, y: 40 }
    const next = fingerAngle(twistedTop, twistedBottom)
    const accumulated = accumulateTwist(0, start, next)
    expect(accumulated).toBeGreaterThan(TWIST_DEADZONE_RAD)
    // Positive camera roll rotates the globe clockwise on screen.
    expect(twistRollDelta(accumulated)).toBeGreaterThan(0)
  })
})

describe('pinch without twist', () => {
  it('keeps roll at 0 when two fingers only spread apart', () => {
    const startA = { x: -30, y: 0 }
    const startB = { x: 30, y: 0 }
    const endA = { x: -80, y: 2 }
    const endB = { x: 80, y: -2 }
    const accumulated = accumulateTwist(0, fingerAngle(startA, startB), fingerAngle(endA, endB))
    expect(Math.abs(accumulated)).toBeLessThan(TWIST_DEADZONE_RAD)
    expect(twistRollDelta(accumulated)).toBe(0)
  })
})

describe('northUpRoll', () => {
  it('eases roll back to 0 over the reset duration', () => {
    const start = Math.PI / 3
    expect(northUpRoll(start, 0, 700)).toBeCloseTo(start, 10)
    const mid = northUpRoll(start, 350, 700)
    expect(Math.abs(mid)).toBeLessThan(Math.abs(start))
    expect(Math.abs(mid)).toBeGreaterThan(0)
    expect(northUpRoll(start, 700, 700)).toBe(0)
  })

  it('snaps to north-up immediately when duration is 0', () => {
    expect(northUpRoll(1.2, 0, 0)).toBe(0)
    expect(northUpRoll(-0.8, 16, 0)).toBe(0)
  })

  it('takes the short way home across the wrap', () => {
    const start = Math.PI - 0.2
    const mid = northUpRoll(start, 350, 700)
    expect(Math.abs(wrapAngleDelta(mid, 0))).toBeLessThan(Math.abs(wrapAngleDelta(start, 0)))
  })
})
