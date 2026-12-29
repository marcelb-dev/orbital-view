/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ISS_GP_REFRESH_INTERVAL_MS } from '../../../services/issGpRefresh.ts'
import { startIssGpRefreshLoop } from './issGpRefreshLoop.ts'

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  })
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => state === 'hidden',
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  setVisibility('visible')
})

afterEach(() => {
  vi.useRealTimers()
  setVisibility('visible')
})

describe('startIssGpRefreshLoop', () => {
  it('checks every 10 minutes while the tab is visible', async () => {
    const check = vi.fn(async () => undefined)
    const stop = startIssGpRefreshLoop({ check })

    expect(check).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS - 1)
    expect(check).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(check).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    expect(check).toHaveBeenCalledTimes(2)

    stop()
  })

  it('does not poll while the tab is hidden', async () => {
    const check = vi.fn(async () => undefined)
    const stop = startIssGpRefreshLoop({ check })

    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS * 3)
    expect(check).not.toHaveBeenCalled()

    stop()
  })

  it('checks once right away when the tab becomes visible again', async () => {
    const check = vi.fn(async () => undefined)
    const stop = startIssGpRefreshLoop({ check })

    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    expect(check).not.toHaveBeenCalled()

    setVisibility('visible')
    await Promise.resolve()
    expect(check).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    expect(check).toHaveBeenCalledTimes(2)

    stop()
  })

  it('never overlaps checks and never starts a second check in the same interval', async () => {
    let finish: (() => void) | undefined
    const check = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    const stop = startIssGpRefreshLoop({ check })

    await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS)
    expect(check).toHaveBeenCalledTimes(1)

    setVisibility('hidden')
    setVisibility('visible')
    await Promise.resolve()
    expect(check).toHaveBeenCalledTimes(1)

    finish?.()
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(ISS_GP_REFRESH_INTERVAL_MS - 1)
    expect(check).toHaveBeenCalledTimes(1)

    stop()
  })
})
