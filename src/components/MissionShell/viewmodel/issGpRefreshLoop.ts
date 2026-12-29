import { ISS_GP_REFRESH_INTERVAL_MS } from '../../../services/issGpRefresh.ts'

export interface IssGpRefreshLoopOptions {
  intervalMs?: number
  isVisible?: () => boolean
  subscribeVisibility?: (onChange: () => void) => () => void
  check: () => Promise<void>
}

function defaultIsVisible(): boolean {
  if (typeof document === 'undefined') return true
  return document.visibilityState !== 'hidden'
}

function defaultSubscribeVisibility(onChange: () => void): () => void {
  if (typeof document === 'undefined') return () => undefined
  document.addEventListener('visibilitychange', onChange)
  return () => {
    document.removeEventListener('visibilitychange', onChange)
  }
}

export function startIssGpRefreshLoop(options: IssGpRefreshLoopOptions): () => void {
  const intervalMs = options.intervalMs ?? ISS_GP_REFRESH_INTERVAL_MS
  const isVisible = options.isVisible ?? defaultIsVisible
  const subscribeVisibility = options.subscribeVisibility ?? defaultSubscribeVisibility

  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null
  let inFlight = false

  function clearTimer() {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
  }

  function schedule() {
    clearTimer()
    if (stopped || !isVisible()) return
    timer = setTimeout(() => {
      timer = null
      void runCheck()
    }, intervalMs)
  }

  async function runCheck() {
    if (stopped || inFlight || !isVisible()) return
    inFlight = true
    try {
      await options.check()
    } finally {
      inFlight = false
      if (!stopped && isVisible()) schedule()
    }
  }

  function onVisibilityChange() {
    if (stopped) return
    if (!isVisible()) {
      clearTimer()
      return
    }
    clearTimer()
    void runCheck()
  }

  if (isVisible()) schedule()
  const unsubscribe = subscribeVisibility(onVisibilityChange)

  return () => {
    stopped = true
    clearTimer()
    unsubscribe()
  }
}
