import { describe, expect, it } from 'vitest'
import { formatIssSpeed } from './globeModel.ts'

describe('formatIssSpeed', () => {
  it('shows km/h with en-US thousands separators and km/s as a reference', () => {
    expect(formatIssSpeed(7.66)).toBe('27,576 km/h (7.66 km/s)')
  })

  it('rounds km/h from velocityKmS * 3600', () => {
    expect(formatIssSpeed(7.661111)).toBe('27,580 km/h (7.66 km/s)')
  })

  it('keeps two decimal places on the km/s reference', () => {
    expect(formatIssSpeed(7.6)).toBe('27,360 km/h (7.60 km/s)')
    expect(formatIssSpeed(0)).toBe('0 km/h (0.00 km/s)')
  })
})
