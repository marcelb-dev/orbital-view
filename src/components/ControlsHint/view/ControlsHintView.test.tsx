/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
    expect(screen.getByText('Scroll to zoom')).toBeTruthy()
    expect(screen.getByText('Click a satellite for details')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Show how to move the globe' })).toBeNull()
  })

  it('uses touch wording on a coarse pointer', () => {
    stubMatchMedia({ coarse: true })
    render(<Harness />)

    expect(screen.getByText('Drag to spin')).toBeTruthy()
    expect(screen.getByText('Pinch to zoom')).toBeTruthy()
    expect(screen.getByText('Tap a satellite for details')).toBeTruthy()
    expect(screen.queryByText('Scroll to zoom')).toBeNull()
    expect(screen.queryByText('Click a satellite for details')).toBeNull()
  })

  it('closes on the first globe interaction and remembers the visit', () => {
    render(<Harness />)

    fireEvent.pointerDown(screen.getByTestId('globe-stage'))
    expect(screen.queryByRole('dialog', { name: 'How to move the globe' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Show how to move the globe' })).toBeTruthy()
    expect(localStorage.getItem(CONTROLS_HINT_SEEN_KEY)).toBe('1')
  })

  it('closes after the timeout or Escape', () => {
    const { unmount } = render(<Harness />)

    act(() => {
      vi.advanceTimersByTime(6000)
    })
    expect(screen.queryByRole('dialog', { name: 'How to move the globe' })).toBeNull()
    unmount()

    localStorage.clear()
    render(<Harness />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'How to move the globe' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Show how to move the globe' })).toBeTruthy()
  })

  it('pulses the info button once, and skips the pulse when motion is reduced', () => {
    const { unmount } = render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    const info = screen.getByRole('button', { name: 'Show how to move the globe' })
    expect(info.className).toContain('controls-hint__info--pulse')
    expect(info.className).not.toContain('controls-hint__info--highlight')

    act(() => {
      vi.advanceTimersByTime(1800)
    })
    expect(info.className).not.toContain('controls-hint__info--pulse')

    fireEvent.click(info)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(
      screen.getByRole('button', { name: 'Show how to move the globe' }).className,
    ).not.toContain('controls-hint__info--pulse')
    unmount()

    localStorage.clear()
    stubMatchMedia({ reducedMotion: true })
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    const reducedInfo = screen.getByRole('button', { name: 'Show how to move the globe' })
    expect(reducedInfo.className).toContain('controls-hint__info--highlight')
    expect(reducedInfo.className).not.toContain('controls-hint__info--pulse')
  })

  it('skips the auto card when the visit is already marked seen', () => {
    localStorage.setItem(CONTROLS_HINT_SEEN_KEY, '1')
    render(<Harness />)

    expect(screen.queryByRole('dialog', { name: 'How to move the globe' })).toBeNull()
    const info = screen.getByRole('button', { name: 'Show how to move the globe' })
    expect(info.className).not.toContain('controls-hint__info--pulse')
  })

  it('reopens the card from the info button', () => {
    localStorage.setItem(CONTROLS_HINT_SEEN_KEY, '1')
    render(<Harness />)

    fireEvent.click(screen.getByRole('button', { name: 'Show how to move the globe' }))
    expect(screen.getByRole('dialog', { name: 'How to move the globe' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Show how to move the globe' })).toHaveProperty(
      'tabIndex',
      0,
    )
  })
})
