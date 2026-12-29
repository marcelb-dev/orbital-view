/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ControlsHelpButton } from '../../Globe/view/GlobeControls.tsx'
import { CONTROLS_HINT_SEEN_KEY } from '../model/controlsHintModel.ts'
import { useControlsHintViewModel } from '../viewmodel/controlsHintViewModel.ts'
import { ControlsHintView } from './ControlsHintView.tsx'

function Harness() {
  const hint = useControlsHintViewModel()
  return (
    <>
      <div
        data-testid="globe-stage"
        onPointerDown={hint.onGlobeInteract}
        onWheel={hint.onGlobeInteract}
      />
      <ControlsHelpButton attention={hint.attention} onShowHint={hint.reopenCard} />
      <ControlsHintView hint={hint} />
    </>
  )
}

function stubMatchMedia({
  coarse = false,
  reducedMotion = false,
}: {
  coarse?: boolean
  reducedMotion?: boolean
} = {}) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches:
        (query === '(pointer: coarse)' && coarse) ||
        (query === '(prefers-reduced-motion: reduce)' && reducedMotion),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
      onchange: null,
    })),
  )
}

function infoButtons() {
  return screen.getAllByRole('button').filter((button) => button.querySelector('svg'))
}

beforeEach(() => {
  localStorage.clear()
  stubMatchMedia()
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 0 })
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('ControlsHintView', () => {
  it('shows the mouse hint card on first load', () => {
    render(<Harness />)

    const card = screen.getByRole('dialog', { name: 'How to move the globe' })
    expect(card).toBeTruthy()
    expect(screen.getByText('Drag to spin')).toBeTruthy()
    expect(
      screen.getByText((_, node) => node?.textContent === 'Right-drag or Shift + drag to twist'),
    ).toBeTruthy()
    expect(screen.getByText('Scroll to zoom')).toBeTruthy()
    expect(screen.getByText('Recenter puts north back on top')).toBeTruthy()
    expect(screen.getByText('Right-drag').tagName).toBe('STRONG')
    expect(screen.getByText('Shift + drag').tagName).toBe('STRONG')
    expect(screen.queryByText('Click the ISS for its name')).toBeNull()
    expect(screen.getByRole('button', { name: 'Globe controls' })).toBeTruthy()
    expect(infoButtons()).toHaveLength(1)
  })

  it('uses touch wording on a coarse pointer', () => {
    stubMatchMedia({ coarse: true })
    render(<Harness />)

    expect(screen.getByText('One finger to spin')).toBeTruthy()
    expect(screen.getByText('Two fingers to pinch-zoom or twist')).toBeTruthy()
    expect(screen.getByText('Recenter puts north back on top')).toBeTruthy()
    expect(screen.queryByText('Scroll to zoom')).toBeNull()
    expect(
      screen.queryByText((_, node) => node?.textContent === 'Right-drag or Shift + drag to twist'),
    ).toBeNull()
    expect(screen.queryByText('Tap the ISS for its name')).toBeNull()
  })

  it('closes on the first globe interaction and remembers the visit', () => {
    render(<Harness />)

    fireEvent.pointerDown(screen.getByTestId('globe-stage'))
    expect(screen.queryByRole('dialog', { name: 'How to move the globe' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Globe controls' })).toBeTruthy()
    expect(infoButtons()).toHaveLength(1)
    expect(localStorage.getItem(CONTROLS_HINT_SEEN_KEY)).toBe('1')
  })

  it('closes after the timeout or Escape', () => {
    const { unmount } = render(<Harness />)

    act(() => {
      vi.advanceTimersByTime(9999)
    })
    expect(screen.getByRole('dialog', { name: 'How to move the globe' })).toBeTruthy()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.queryByRole('dialog', { name: 'How to move the globe' })).toBeNull()
    unmount()

    localStorage.clear()
    render(<Harness />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'How to move the globe' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Globe controls' })).toBeTruthy()
  })

  it('pulses the info button once, and skips the pulse when motion is reduced', () => {
    const { unmount } = render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    const info = screen.getByRole('button', { name: 'Globe controls' })
    expect(info.className).toContain('globe__help-toggle--pulse')
    expect(info.className).not.toContain('globe__help-toggle--highlight')

    act(() => {
      vi.advanceTimersByTime(1800)
    })
    expect(info.className).not.toContain('globe__help-toggle--pulse')

    fireEvent.click(info)
    fireEvent.click(screen.getByRole('button', { name: 'How to move the globe' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByRole('button', { name: 'Globe controls' }).className).not.toContain(
      'globe__help-toggle--pulse',
    )
    unmount()

    localStorage.clear()
    stubMatchMedia({ reducedMotion: true })
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    const reducedInfo = screen.getByRole('button', { name: 'Globe controls' })
    expect(reducedInfo.className).toContain('globe__help-toggle--highlight')
    expect(reducedInfo.className).not.toContain('globe__help-toggle--pulse')
  })

  it('skips the auto card when the visit is already marked seen', () => {
    localStorage.setItem(CONTROLS_HINT_SEEN_KEY, '1')
    render(<Harness />)

    expect(screen.queryByRole('dialog', { name: 'How to move the globe' })).toBeNull()
    const info = screen.getByRole('button', { name: 'Globe controls' })
    expect(info.className).not.toContain('globe__help-toggle--pulse')
    expect(infoButtons()).toHaveLength(1)
  })

  it('reopens the card from the existing info button popover', () => {
    localStorage.setItem(CONTROLS_HINT_SEEN_KEY, '1')
    render(<Harness />)

    const info = screen.getByRole('button', { name: 'Globe controls' })
    fireEvent.click(info)
    fireEvent.click(screen.getByRole('button', { name: 'How to move the globe' }))
    expect(screen.getByRole('dialog', { name: 'How to move the globe' })).toBeTruthy()
    expect(info).toHaveProperty('tabIndex', 0)
    expect(infoButtons()).toHaveLength(1)
  })
})
