/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ORBIT_TRAIL_LABEL, ORBIT_TRAIL_TOOLTIP } from '../model/orbitTrailModel.ts'
import type { OrbitTrailViewModel } from '../viewmodel/orbitTrailViewModel.ts'
import { OrbitTrailView } from './OrbitTrailView.tsx'

afterEach(() => {
  cleanup()
})

function trailState(overrides: Partial<OrbitTrailViewModel> = {}): OrbitTrailViewModel {
  return {
    enabled: false,
    label: ORBIT_TRAIL_LABEL,
    tooltip: ORBIT_TRAIL_TOOLTIP,
    toggle: vi.fn(),
    ...overrides,
  }
}

describe('OrbitTrailView', () => {
  it('renders an accessible off switch with a plain-English label', () => {
    render(<OrbitTrailView trail={trailState()} />)

    const toggle = screen.getByRole('switch', { name: ORBIT_TRAIL_TOOLTIP })
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(toggle.textContent).toContain(ORBIT_TRAIL_LABEL)
    expect(toggle.getAttribute('title')).toBe(ORBIT_TRAIL_TOOLTIP)
  })

  it('reports the on state and toggles from the control', () => {
    const trail = trailState({ enabled: true })
    render(<OrbitTrailView trail={trail} />)

    const toggle = screen.getByRole('switch', { name: ORBIT_TRAIL_TOOLTIP })
    expect(toggle.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(toggle)
    expect(trail.toggle).toHaveBeenCalledOnce()
  })
})
