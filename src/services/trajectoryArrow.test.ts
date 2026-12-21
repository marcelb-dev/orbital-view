import { describe, expect, it } from 'vitest'
import { parseIssGpCsv } from './celestrak.ts'
import { issGpFixtureCsv } from './issGpFixture.ts'
import { computeOrbitRing, sampleIssGeodetic } from './orbit/orbitModel.ts'
import {
  TRAJECTORY_LEAD_MINUTES,
  TRAJECTORY_PULSE_END_MINUTES,
  TRAJECTORY_PULSE_FADE_IN,
  TRAJECTORY_PULSE_FADE_OUT,
  TRAJECTORY_PULSE_PEAK_OPACITY,
  TRAJECTORY_PULSE_PERIOD_MS,
  TRAJECTORY_PULSE_REDUCED_OPACITY,
  TRAJECTORY_PULSE_START_MINUTES,
  TRAJECTORY_TANGENT_STEP_SECONDS,
  computeTrajectoryArrowPose,
  geodeticToGlobeCartesian,
  trajectoryPulsePhase,
  vecCross,
  vecDot,
  vecLength,
  vecNormalize,
  vecSub,
  type Vec3,
} from './trajectoryArrow.ts'

// Pose, tangent, and antimeridian checks stay on this snapshot so a live GP refresh cannot move the crossing.
const gp = parseIssGpCsv(issGpFixtureCsv)
const epoch = new Date(`${gp.epoch}Z`)

function cartesianFromSample(lat: number, lng: number, altitudeKm: number): Vec3 {
  return geodeticToGlobeCartesian(lat, lng, altitudeKm)
}

function expectOrthonormal(forward: Vec3, up: Vec3, right: Vec3): void {
  expect(vecLength(forward)).toBeCloseTo(1, 6)
  expect(vecLength(up)).toBeCloseTo(1, 6)
  expect(vecLength(right)).toBeCloseTo(1, 6)
  expect(vecDot(forward, up)).toBeCloseTo(0, 6)
  expect(vecDot(forward, right)).toBeCloseTo(0, 6)
  expect(vecDot(up, right)).toBeCloseTo(0, 6)
  const handed = vecCross(forward, up)
  expect(handed.x).toBeCloseTo(right.x, 6)
  expect(handed.y).toBeCloseTo(right.y, 6)
  expect(handed.z).toBeCloseTo(right.z, 6)
}

describe('computeTrajectoryArrowPose', () => {
  it('places the chevron on the instantaneous orbit ring across the pulse travel', () => {
    expect(TRAJECTORY_PULSE_START_MINUTES).toBeCloseTo(0.4)
    expect(TRAJECTORY_PULSE_END_MINUTES).toBeCloseTo(1.5)
    expect(TRAJECTORY_LEAD_MINUTES).toBeCloseTo(0.95)

    const pose = computeTrajectoryArrowPose(gp, epoch)
    const leadAt = new Date(epoch.getTime() + TRAJECTORY_LEAD_MINUTES * 60_000)
    const lead = sampleIssGeodetic(gp, leadAt, epoch)
    const ring = computeOrbitRing(gp, epoch)
    const nearby = ring[1]
    if (!nearby) throw new Error('missing one-minute ring sample')

    expect(pose.lat).toBeCloseTo(lead.lat, 8)
    expect(pose.lng).toBeCloseTo(lead.lng, 8)
    expect(pose.altitudeKm).toBeCloseTo(lead.altitudeKm, 8)
    expect(pose.altitudeKm).toBeGreaterThan(380)
    expect(pose.altitudeKm).toBeLessThan(460)
    expect(Math.abs(pose.lat - nearby.lat)).toBeLessThan(5)
  })

  it('sits strictly ahead of the current ISS along the forward SGP4 track', () => {
    const pose = computeTrajectoryArrowPose(gp, epoch, TRAJECTORY_PULSE_START_MINUTES)
    const later = computeTrajectoryArrowPose(gp, epoch, TRAJECTORY_PULSE_END_MINUTES)
    const stepSample = sampleIssGeodetic(gp, new Date(epoch.getTime() + 20_000), epoch)
    const forwardStep = vecSub(
      cartesianFromSample(stepSample.lat, stepSample.lng, stepSample.altitudeKm),
      pose.issPosition,
    )
    const ahead = vecSub(pose.position, pose.issPosition)
    const farther = vecSub(later.position, pose.issPosition)

    expect(vecDot(ahead, forwardStep)).toBeGreaterThan(0)
    expect(vecDot(farther, forwardStep)).toBeGreaterThan(vecDot(ahead, forwardStep))
    expect(vecLength(farther)).toBeGreaterThan(8)
    expect(vecLength(farther)).toBeLessThan(13)
  })

  it('builds an orthonormal basis whose tangent points forward, not backward', () => {
    const pose = computeTrajectoryArrowPose(gp, epoch)
    expectOrthonormal(pose.forward, pose.up, pose.right)

    const leadAt = new Date(epoch.getTime() + TRAJECTORY_LEAD_MINUTES * 60_000)
    const next = sampleIssGeodetic(
      gp,
      new Date(leadAt.getTime() + TRAJECTORY_TANGENT_STEP_SECONDS * 1000),
      epoch,
    )
    const prev = sampleIssGeodetic(
      gp,
      new Date(leadAt.getTime() - TRAJECTORY_TANGENT_STEP_SECONDS * 1000),
      epoch,
    )
    const ahead = vecSub(cartesianFromSample(next.lat, next.lng, next.altitudeKm), pose.position)
    const behind = vecSub(cartesianFromSample(prev.lat, prev.lng, prev.altitudeKm), pose.position)

    expect(vecDot(pose.forward, vecNormalize(ahead))).toBeGreaterThan(0.99)
    expect(vecDot(pose.forward, vecNormalize(behind))).toBeLessThan(-0.99)
    expect(vecDot(pose.up, vecNormalize(pose.position))).toBeGreaterThan(0.999)
  })

  it('keeps a smooth forward vector across the antimeridian with no 180° flip', () => {
    let crossingAt: Date | null = null
    // A 20-second tangent step spans ~1.3° of longitude, so search by seconds.
    for (let second = 0; second < 3 * 60 * 60; second += 1) {
      const at = new Date(epoch.getTime() + second * 1000)
      const pose = computeTrajectoryArrowPose(gp, at)
      const leadAt = new Date(at.getTime() + TRAJECTORY_LEAD_MINUTES * 60_000)
      const next = sampleIssGeodetic(
        gp,
        new Date(leadAt.getTime() + TRAJECTORY_TANGENT_STEP_SECONDS * 1000),
        at,
      )
      if (Math.abs(next.lng - pose.lng) > 180) {
        crossingAt = at
        break
      }
    }
    expect(crossingAt).not.toBeNull()
    if (!crossingAt) throw new Error('no antimeridian crossing found')

    const pose = computeTrajectoryArrowPose(gp, crossingAt)
    const leadAt = new Date(crossingAt.getTime() + TRAJECTORY_LEAD_MINUTES * 60_000)
    const next = sampleIssGeodetic(
      gp,
      new Date(leadAt.getTime() + TRAJECTORY_TANGENT_STEP_SECONDS * 1000),
      crossingAt,
    )
    const naiveLngDelta = next.lng - pose.lng
    expect(Math.abs(naiveLngDelta)).toBeGreaterThan(180)
    expect(Math.abs(pose.lng)).toBeGreaterThan(178)
    expect(Math.abs(next.lng)).toBeGreaterThan(178)
    expect(Math.sign(pose.lng)).not.toBe(Math.sign(next.lng))

    const cartesianStep = vecSub(
      cartesianFromSample(next.lat, next.lng, next.altitudeKm),
      pose.position,
    )
    expect(vecDot(pose.forward, vecNormalize(cartesianStep))).toBeGreaterThan(0.99)
    expectOrthonormal(pose.forward, pose.up, pose.right)

    const later = computeTrajectoryArrowPose(gp, new Date(crossingAt.getTime() + 1000))
    expect(vecDot(pose.forward, later.forward)).toBeGreaterThan(0.99)
  })
})

describe('trajectoryPulsePhase', () => {
  it('glides forward from 0.4 to 1.5 minutes and fades like the position ping', () => {
    const start = trajectoryPulsePhase(0)
    const fadeIn = trajectoryPulsePhase(TRAJECTORY_PULSE_PERIOD_MS * (TRAJECTORY_PULSE_FADE_IN / 2))
    const hold = trajectoryPulsePhase(TRAJECTORY_PULSE_PERIOD_MS * 0.35)
    const fadeOut = trajectoryPulsePhase(TRAJECTORY_PULSE_PERIOD_MS * 0.8)
    const end = trajectoryPulsePhase(TRAJECTORY_PULSE_PERIOD_MS - 1)

    expect(start.progress).toBeGreaterThanOrEqual(0)
    expect(start.progress).toBeLessThanOrEqual(1)
    expect(start.leadMinutes).toBeCloseTo(TRAJECTORY_PULSE_START_MINUTES)
    expect(start.opacity).toBeCloseTo(0)
    expect(fadeIn.opacity).toBeGreaterThan(0)
    expect(fadeIn.opacity).toBeLessThan(TRAJECTORY_PULSE_PEAK_OPACITY)
    expect(hold.opacity).toBeCloseTo(TRAJECTORY_PULSE_PEAK_OPACITY)
    expect(hold.leadMinutes).toBeGreaterThan(start.leadMinutes)
    expect(fadeOut.opacity).toBeGreaterThan(0)
    expect(fadeOut.opacity).toBeLessThan(TRAJECTORY_PULSE_PEAK_OPACITY)
    expect(end.leadMinutes).toBeGreaterThan(hold.leadMinutes)
    expect(end.leadMinutes).toBeLessThanOrEqual(TRAJECTORY_PULSE_END_MINUTES)
    expect(end.opacity).toBeLessThan(0.05)
    expect(end.opacity).toBeGreaterThanOrEqual(0)
    expect(1 - TRAJECTORY_PULSE_FADE_OUT).toBeCloseTo(0.55)
  })

  it('holds a steady mid-travel gold chevron when motion is reduced', () => {
    const phase = trajectoryPulsePhase(1800, true)
    expect(phase.progress).toBe(0.5)
    expect(phase.leadMinutes).toBeCloseTo(TRAJECTORY_LEAD_MINUTES)
    expect(phase.opacity).toBe(TRAJECTORY_PULSE_REDUCED_OPACITY)
  })
})
