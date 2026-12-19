const TOOLTIP_CLASS = 'object-tooltip'

/** Keep the globe tooltip readable after the ISS drifts out from under a stationary cursor. */
export const TOOLTIP_LINGER_MS = 2000

interface TrackedTrigger {
  trigger: HTMLElement
  fullName: string
  tooltip: HTMLDivElement | null
  hideTimer: number | null
}

const tracked = new Map<HTMLElement, TrackedTrigger>()
let listening = false
let tooltipSeq = 0

export function isGlobeDismissTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return Boolean(target.closest('.globe, .globe__stage, canvas'))
}

export function createObjectTooltip(fullName: string, id?: string): HTMLDivElement {
  const tooltip = document.createElement('div')
  tooltip.className = TOOLTIP_CLASS
  tooltip.setAttribute('role', 'tooltip')
  tooltip.textContent = fullName
  tooltip.style.pointerEvents = 'none'
  if (id) tooltip.id = id
  return tooltip
}

function pointInRect(x: number, y: number, rect: DOMRectReadOnly): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}

function cancelHide(entry: TrackedTrigger) {
  if (entry.hideTimer === null) return
  window.clearTimeout(entry.hideTimer)
  entry.hideTimer = null
}

function hideEntry(entry: TrackedTrigger) {
  cancelHide(entry)
  entry.tooltip?.remove()
  entry.tooltip = null
  entry.trigger.removeAttribute('aria-describedby')
}

function showEntry(entry: TrackedTrigger) {
  cancelHide(entry)
  if (entry.tooltip) return
  tooltipSeq += 1
  const tooltip = createObjectTooltip(entry.fullName, `object-tooltip-${tooltipSeq}`)
  entry.trigger.setAttribute('aria-describedby', tooltip.id)
  const host = entry.trigger.parentElement ?? entry.trigger
  host.append(tooltip)
  entry.tooltip = tooltip
}

function scheduleHide(entry: TrackedTrigger) {
  if (!entry.tooltip || entry.hideTimer !== null) return
  entry.hideTimer = window.setTimeout(() => {
    entry.hideTimer = null
    hideEntry(entry)
  }, TOOLTIP_LINGER_MS)
}

function pruneDisconnected() {
  for (const [trigger, entry] of tracked) {
    if (trigger.isConnected) continue
    hideEntry(entry)
    tracked.delete(trigger)
  }
}

function hideAll() {
  for (const entry of tracked.values()) hideEntry(entry)
}

function onPointerMove(event: PointerEvent) {
  pruneDisconnected()
  for (const entry of tracked.values()) {
    if (pointInRect(event.clientX, event.clientY, entry.trigger.getBoundingClientRect())) {
      showEntry(entry)
    } else {
      scheduleHide(entry)
    }
  }
}

function onPointerDown(event: PointerEvent) {
  if (isGlobeDismissTarget(event.target)) hideAll()
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') hideAll()
}

function ensureListening() {
  if (listening) return
  listening = true
  document.addEventListener('pointermove', onPointerMove)
  document.addEventListener('pointerdown', onPointerDown, { capture: true })
  window.addEventListener('keydown', onKeyDown)
}

/**
 * Show `fullName` while the pointer is over `trigger`. The globe ISS label keeps
 * `pointer-events: none` so dragging still hits the canvas, so hover is detected
 * from pointer coordinates as well as mouseenter. Leaving the label starts a
 * short linger so a moving ISS does not snatch the name away mid-read.
 */
export function bindObjectNameTooltip(trigger: HTMLElement, fullName: string): () => void {
  const entry: TrackedTrigger = { trigger, fullName, tooltip: null, hideTimer: null }
  tracked.set(trigger, entry)
  ensureListening()

  function show() {
    showEntry(entry)
  }

  function hideSoon() {
    scheduleHide(entry)
  }

  trigger.addEventListener('mouseenter', show)
  trigger.addEventListener('mouseleave', hideSoon)
  trigger.addEventListener('focus', show)
  trigger.addEventListener('blur', hideSoon)

  return () => {
    hideEntry(entry)
    tracked.delete(trigger)
    trigger.removeEventListener('mouseenter', show)
    trigger.removeEventListener('mouseleave', hideSoon)
    trigger.removeEventListener('focus', show)
    trigger.removeEventListener('blur', hideSoon)
  }
}
