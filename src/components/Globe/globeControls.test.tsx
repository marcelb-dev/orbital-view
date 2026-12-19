/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecenterButton, RefreshButton } from './globeControls.tsx'

afterEach(() => {
  cleanup()
})

describe('RecenterButton', () => {
  it('exposes a Recenter on ISS control with a crosshair icon', () => {
    const onClick = vi.fn()
    render(<RecenterButton disabled={false} onClick={onClick} />)

    const button = screen.getByRole('button', { name: 'Recenter on ISS' })
    expect(button.textContent).toContain('Recenter')
    expect(button.querySelector('svg')).toBeTruthy()

    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('RefreshButton', () => {
  it('reloads through the provided handler', () => {
    const onReload = vi.fn()
    render(<RefreshButton onReload={onReload} />)

    fireEvent.click(screen.getByRole('button', { name: 'Refresh page' }))
    expect(onReload).toHaveBeenCalledTimes(1)
  })
})
