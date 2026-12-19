/** @vitest-environment jsdom */
import { describe, expect, it, vi } from 'vitest'
import { isWebGlAvailable } from './webgl.ts'

function canvasWithContext(
  getContext: (type: string) => unknown,
): HTMLCanvasElement {
  return { getContext } as unknown as HTMLCanvasElement
}

describe('isWebGlAvailable', () => {
  it('returns true when a webgl2 context can be created', () => {
    const canvas = canvasWithContext((type) => (type === 'webgl2' ? {} : null))
    expect(isWebGlAvailable(canvas)).toBe(true)
  })

  it('falls back to a webgl context when webgl2 is unavailable', () => {
    const canvas = canvasWithContext((type) => (type === 'webgl' ? {} : null))
    expect(isWebGlAvailable(canvas)).toBe(true)
  })

  it('returns false when neither webgl2 nor webgl can be created', () => {
    const canvas = canvasWithContext(() => null)
    expect(isWebGlAvailable(canvas)).toBe(false)
  })

  it('returns false when creating a context throws', () => {
    const canvas = canvasWithContext(() => {
      throw new Error('WebGL is blocked')
    })
    expect(isWebGlAvailable(canvas)).toBe(false)
  })

  it('creates a canvas when none is provided', () => {
    const getContext = vi.fn(() => null)
    const createElement = vi
      .spyOn(document, 'createElement')
      .mockReturnValue({ getContext } as unknown as HTMLCanvasElement)

    expect(isWebGlAvailable()).toBe(false)
    expect(createElement).toHaveBeenCalledWith('canvas')
    expect(getContext).toHaveBeenCalledWith('webgl2')
    expect(getContext).toHaveBeenCalledWith('webgl')

    createElement.mockRestore()
  })
})
