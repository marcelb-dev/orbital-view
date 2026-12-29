/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ControlsHelpButton, RecenterButton, RefreshButton } from './GlobeControls.tsx'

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

describe('ControlsHelpButton', () => {
  it('starts collapsed and opens a concise controls popover', () => {
    render(<ControlsHelpButton />)

    const toggle = screen.getByRole('button', { name: 'Globe controls' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.querySelector('svg')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Globe controls' })).toBeNull()

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.getAttribute('aria-controls')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Globe controls' })).toBeTruthy()
    expect(screen.getByText('Drag to spin freely')).toBeTruthy()
    expect(screen.getByText('Right-drag or Shift + drag to roll/twist')).toBeTruthy()
    expect(screen.getByText('Scroll to zoom')).toBeTruthy()
    expect(screen.getByText('One finger to spin')).toBeTruthy()
    expect(screen.getByText('Two fingers to pinch-zoom or twist')).toBeTruthy()
    expect(screen.getByText('Recenter or Lock snaps north back to the top')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'How to move the globe' })).toBeNull()
  })

  it('pulses after a first visit and can reopen the short hint from the popover', () => {
    const onShowHint = vi.fn()
    const { rerender } = render(
      <ControlsHelpButton attention="pulse" onShowHint={onShowHint} />,
    )

    const toggle = screen.getByRole('button', { name: 'Globe controls' })
    expect(toggle.className).toContain('globe__help-toggle--pulse')

    rerender(<ControlsHelpButton attention="highlight" onShowHint={onShowHint} />)
    expect(toggle.className).toContain('globe__help-toggle--highlight')
    expect(toggle.className).not.toContain('globe__help-toggle--pulse')

    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: 'How to move the globe' }))
    expect(onShowHint).toHaveBeenCalledOnce()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes on a second click, Escape, and an outside pointer', () => {
    render(
      <>
        <canvas data-testid="globe-canvas" />
        <ControlsHelpButton />
      </>,
    )

    const toggle = screen.getByRole('button', { name: 'Globe controls' })
    fireEvent.click(toggle)
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggle)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('heading', { name: 'Globe controls' })).toBeNull()

    fireEvent.click(toggle)
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'Globe controls' }))
    expect(toggle.getAttribute('aria-expanded')).toBe('true')

    fireEvent.pointerDown(screen.getByTestId('globe-canvas'))
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })
})
