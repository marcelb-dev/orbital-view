import { describe, expect, it } from 'vitest'
import csv from '../../public/data/iss-gp.csv?raw'
import { parseIssGpCsv } from './celestrak.ts'
import { computeOrbitRing, sampleIssGeodetic } from './orbit.ts'
import {
  TRAJECTORY_LEAD_MINUTES,
  TRAJECTORY_TANGENT_STEP_SECONDS,
  computeTrajectoryArrowPose,
  geodeticToGlobeCartesian,
  vecCross,
  vecDot,
  vecLength,
  vecNormalize,
  vecSub,
  type Vec3,
} from './trajectoryArrow.ts'

const gp = parseIssGpCsv(csv)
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
  it('places the chevron 1.25–1.5 minutes ahead on the instantaneous orbit ring', () => {
    expect(TRAJECTORY_LEAD_MINUTES).toBeGreaterThanOrEqual(1.25)
    expect(TRAJECTORY_LEAD_MINUTES).toBeLessThanOrEqual(1.5)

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
    const pose = computeTrajectoryArrowPose(gp, epoch)
    const stepSample = sampleIssGeodetic(gp, new Date(epoch.getTime() + 20_000), epoch)
    const forwardStep = vecSub(
      cartesianFromSample(stepSample.lat, stepSample.lng, stepSample.altitudeKm),
      pose.issPosition,
    )
    const ahead = vecSub(pose.position, pose.issPosition)

    expect(vecDot(ahead, forwardStep)).toBeGreaterThan(0)
    // ~1.4 min of ISS travel is about 10–11 globe units: outside the pulse ring, still paired with the station.
    expect(vecLength(ahead)).toBeGreaterThan(8)
    expect(vecLength(ahead)).toBeLessThan(13)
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
