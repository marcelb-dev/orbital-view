/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { issIdentity } from '../../Objects/Iss/issModel.ts'
import { ObjectName } from './ObjectName.tsx'

afterEach(() => {
  cleanup()
})

function objectName() {
  return screen.getByText(issIdentity.label)
}

function tooltip() {
  return screen.queryByRole('tooltip')
}

describe('ObjectName', () => {
  it('reveals the tracked object full name on hover and hides it on mouse leave', () => {
    render(<ObjectName label={issIdentity.label} fullName={issIdentity.fullName} />)

    expect(tooltip()).toBeNull()
    fireEvent.mouseEnter(objectName())
    expect(tooltip()?.textContent).toBe('International Space Station')
    expect(tooltip()?.style.pointerEvents).toBe('none')

    fireEvent.mouseLeave(objectName())
    expect(tooltip()).toBeNull()
  })

  it('reveals the full name on focus and hides it on blur or Escape', () => {
    render(<ObjectName label={issIdentity.label} fullName={issIdentity.fullName} />)

    fireEvent.focus(objectName())
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(tooltip()).toBeNull()

    fireEvent.focus(objectName())
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)
    fireEvent.blur(objectName())
    expect(tooltip()).toBeNull()
  })

  it('hides the tooltip when the Earth globe is clicked or tapped', () => {
    render(
      <>
        <ObjectName label={issIdentity.label} fullName={issIdentity.fullName} />
        <div className="globe">
          <canvas data-testid="globe-canvas" />
        </div>
      </>,
    )

    fireEvent.mouseEnter(objectName())
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)

    fireEvent.pointerDown(screen.getByTestId('globe-canvas'))
    expect(tooltip()).toBeNull()
  })

  it('toggles the full name when the HUD ISS label is tapped', () => {
    render(<ObjectName label={issIdentity.label} fullName={issIdentity.fullName} />)

    fireEvent.pointerUp(objectName(), { pointerType: 'touch' })
    expect(tooltip()?.textContent).toBe('International Space Station')

    fireEvent.pointerUp(objectName(), { pointerType: 'touch' })
    expect(tooltip()).toBeNull()
  })

  it('dismisses a tapped HUD tooltip when the pointer lands outside the name', () => {
    render(
      <>
        <ObjectName label={issIdentity.label} fullName={issIdentity.fullName} />
        <button type="button">Elsewhere</button>
      </>,
    )

    fireEvent.pointerUp(objectName(), { pointerType: 'touch' })
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(tooltip()).toBeNull()
  })
})
