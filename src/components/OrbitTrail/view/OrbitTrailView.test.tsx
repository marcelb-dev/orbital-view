/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useOrbitTrailViewModel } from '../viewmodel/orbitTrailViewModel.ts'
import { OrbitTrailView } from './OrbitTrailView.tsx'

afterEach(() => {
  cleanup()
})

function Harness({ disabled = false }: { disabled?: boolean }) {
  const trail = useOrbitTrailViewModel()
  return <OrbitTrailView trail={trail} disabled={disabled} />
}

describe('OrbitTrailView', () => {
  it('renders an accessible off switch and a settings control', () => {
    render(<Harness />)

    const toggle = screen.getByRole('switch', { name: 'Show past orbits and the upcoming path' })
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('button', { name: 'Orbit trail settings' }).textContent).toContain(
      'Orbit trail',
    )
    expect(screen.queryByRole('heading', { name: 'Orbit trail' })).toBeNull()
  })

  it('turns the trail on with the default 3 past and 1 future badge', () => {
    render(<Harness />)

    fireEvent.click(screen.getByRole('switch', { name: 'Show past orbits and the upcoming path' }))
    expect(
      screen.getByRole('switch', { name: 'Show past orbits and the upcoming path' }).getAttribute(
        'aria-checked',
      ),
    ).toBe('true')
    expect(screen.getByRole('button', { name: 'Orbit trail settings' }).textContent).toContain(
      '3 · 1',
    )
  })

  it('opens the settings popover and applies past-only, future-only, and both counts', () => {
    render(<Harness />)

    fireEvent.click(screen.getByRole('button', { name: 'Orbit trail settings' }))
    expect(screen.getByRole('heading', { name: 'Orbit trail' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Past orbits' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Future orbits' })).toBeTruthy()

    const past = screen.getByRole('group', { name: 'Past orbits' })
    const future = screen.getByRole('group', { name: 'Future orbits' })
    fireEvent.click(past.querySelector('input[value="6"]') as HTMLInputElement)
    fireEvent.click(future.querySelector('input[value="0"]') as HTMLInputElement)

    expect(
      screen.getByRole('switch', { name: 'Show past orbits and the upcoming path' }).getAttribute(
        'aria-checked',
      ),
    ).toBe('true')
    expect(screen.getByRole('button', { name: 'Orbit trail settings' }).textContent).toContain(
      '6 · Off',
    )

    fireEvent.click(past.querySelector('input[value="0"]') as HTMLInputElement)
    fireEvent.click(future.querySelector('input[value="10"]') as HTMLInputElement)
    expect(screen.getByRole('button', { name: 'Orbit trail settings' }).textContent).toContain(
      'Off · 10',
    )

    fireEvent.click(past.querySelector('input[value="3"]') as HTMLInputElement)
    fireEvent.click(future.querySelector('input[value="1"]') as HTMLInputElement)
    expect(screen.getByRole('button', { name: 'Orbit trail settings' }).textContent).toContain(
      '3 · 1',
    )
  })

  it('closes the settings popover on Escape', () => {
    render(<Harness />)

    fireEvent.click(screen.getByRole('button', { name: 'Orbit trail settings' }))
    expect(screen.getByRole('heading', { name: 'Orbit trail' })).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('heading', { name: 'Orbit trail' })).toBeNull()
  })
})
