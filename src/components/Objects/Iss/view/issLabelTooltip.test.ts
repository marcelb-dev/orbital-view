/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TOOLTIP_LINGER_MS } from '../../../Hud/model/objectNameTooltip.ts'
import { createIssLabelElement } from './issMarker.ts'
import { issIdentity } from '../model/issModel.ts'

const mounted: HTMLElement[] = []

afterEach(() => {
  vi.useRealTimers()
  document.dispatchEvent(new PointerEvent('pointercancel'))
  for (const node of mounted) node.remove()
  mounted.length = 0
  document.querySelectorAll('.object-tooltip').forEach((node) => node.remove())
})

function mountLabel() {
  const label = createIssLabelElement()
  document.body.append(label)
  mounted.push(label)
  const text = label.querySelector('.iss-label__text')
  if (!(text instanceof HTMLElement)) throw new Error('missing ISS label text')
  return { label, text }
}

function tooltip() {
  return document.querySelector('.object-tooltip')
}

describe('ISS globe label tooltip', () => {
  it('reveals International Space Station when the ISS label is hovered', () => {
    const { text } = mountLabel()

    expect(tooltip()).toBeNull()
    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)
    expect(tooltip()?.getAttribute('role')).toBe('tooltip')
    expect((tooltip() as HTMLElement).style.pointerEvents).toBe('none')
  })

  it('lingers after mouse leave, and hides immediately on Escape or a globe click', () => {
    vi.useFakeTimers()
    const { text } = mountLabel()
    const canvas = document.createElement('canvas')
    canvas.className = 'globe__stage'
    document.body.append(canvas)
    mounted.push(canvas)

    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    expect(tooltip()?.textContent).toBe('International Space Station')
    text.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
    expect(tooltip()?.textContent).toBe('International Space Station')
    vi.advanceTimersByTime(TOOLTIP_LINGER_MS - 1)
    expect(tooltip()?.textContent).toBe('International Space Station')
    vi.advanceTimersByTime(1)
    expect(tooltip()).toBeNull()

    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    text.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    vi.advanceTimersByTime(TOOLTIP_LINGER_MS)
    expect(tooltip()?.textContent).toBe('International Space Station')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(tooltip()).toBeNull()

    text.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(tooltip()).toBeNull()
  })

  it('shows the full name when the pointer moves over the ISS label bounds', () => {
    vi.useFakeTimers()
    const { text } = mountLabel()
    text.getBoundingClientRect = () =>
      ({
        left: 20,
        right: 52,
        top: 10,
        bottom: 26,
        width: 32,
        height: 16,
        x: 20,
        y: 10,
        toJSON() {
          return {}
        },
      }) as DOMRect

    document.dispatchEvent(new PointerEvent('pointermove', { clientX: 30, clientY: 18 }))
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)

    document.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, clientY: 200 }))
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)
    vi.advanceTimersByTime(TOOLTIP_LINGER_MS)
    expect(tooltip()).toBeNull()
  })

  it('keeps the ISS label from capturing pointer events so globe dragging still works', () => {
    const { label, text } = mountLabel()

    expect(label.style.pointerEvents).toBe('none')
    expect(text.className).toBe('iss-label__text')
  })

  it('toggles International Space Station when the ISS label is tapped', () => {
    const { text } = mountLabel()
    text.getBoundingClientRect = () =>
      ({
        left: 20,
        right: 52,
        top: 10,
        bottom: 26,
        width: 32,
        height: 16,
        x: 20,
        y: 10,
        toJSON() {
          return {}
        },
      }) as DOMRect

    document.dispatchEvent(
      new PointerEvent('pointerdown', { clientX: 30, clientY: 18, pointerId: 1, pointerType: 'touch' }),
    )
    document.dispatchEvent(
      new PointerEvent('pointerup', { clientX: 30, clientY: 18, pointerId: 1, pointerType: 'touch' }),
    )
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)

    document.dispatchEvent(
      new PointerEvent('pointerdown', { clientX: 30, clientY: 18, pointerId: 1, pointerType: 'touch' }),
    )
    document.dispatchEvent(
      new PointerEvent('pointerup', { clientX: 30, clientY: 18, pointerId: 1, pointerType: 'touch' }),
    )
    expect(tooltip()).toBeNull()
  })

  it('dismisses a tapped globe tooltip when the pointer lands elsewhere', () => {
    const { text } = mountLabel()
    text.getBoundingClientRect = () =>
      ({
        left: 20,
        right: 52,
        top: 10,
        bottom: 26,
        width: 32,
        height: 16,
        x: 20,
        y: 10,
        toJSON() {
          return {}
        },
      }) as DOMRect

    document.dispatchEvent(
      new PointerEvent('pointerdown', { clientX: 30, clientY: 18, pointerId: 1, pointerType: 'touch' }),
    )
    document.dispatchEvent(
      new PointerEvent('pointerup', { clientX: 30, clientY: 18, pointerId: 1, pointerType: 'touch' }),
    )
    expect(tooltip()?.textContent).toBe(issIdentity.fullName)

    document.dispatchEvent(
      new PointerEvent('pointerdown', { clientX: 200, clientY: 200, pointerId: 1, pointerType: 'touch' }),
    )
    expect(tooltip()).toBeNull()
  })
})
