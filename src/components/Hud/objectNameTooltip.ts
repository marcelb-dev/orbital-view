const TOOLTIP_CLASS = 'object-tooltip'
const TAP_SLOP_PX = 8

/** Keep the globe tooltip readable after the ISS drifts out from under a stationary cursor. */
export const TOOLTIP_LINGER_MS = 2000

interface TrackedTrigger {
  trigger: HTMLElement
  fullName: string
  tooltip: HTMLDivElement | null
  hideTimer: number | null
  tapPinned: boolean
}

interface PointerSample {
  id: number
  x: number
  y: number
  dragged: boolean
}

const tracked = new Map<HTMLElement, TrackedTrigger>()
let listening = false
let tooltipSeq = 0
let activePointers = 0
let tapOrigin: PointerSample | null = null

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
  if (rect.width <= 0 || rect.height <= 0) return false
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}

function triggerAtPoint(x: number, y: number): TrackedTrigger | null {
  for (const entry of tracked.values()) {
    if (!entry.trigger.isConnected) continue
    if (pointInRect(x, y, entry.trigger.getBoundingClientRect())) return entry
  }
  return null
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
  entry.tapPinned = false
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
  keepTooltipOnScreen(tooltip)
  entry.tooltip = tooltip
}

export function keepTooltipOnScreen(tooltip: HTMLElement) {
  const rect = tooltip.getBoundingClientRect()
  const pad = 8
  let dx = 0
  if (rect.right > window.innerWidth - pad) dx = window.innerWidth - pad - rect.right
  if (rect.left + dx < pad) dx = pad - rect.left
  if (dx !== 0) tooltip.style.transform = `translateX(${dx}px)`
}

function scheduleHide(entry: TrackedTrigger) {
  if (entry.tapPinned || !entry.tooltip || entry.hideTimer !== null) return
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
  if (tapOrigin && event.pointerId === tapOrigin.id) {
    const dx = event.clientX - tapOrigin.x
    const dy = event.clientY - tapOrigin.y
    if (dx * dx + dy * dy > TAP_SLOP_PX * TAP_SLOP_PX) tapOrigin.dragged = true
  }
  if (event.pointerType === 'touch') return
  for (const entry of tracked.values()) {
    if (pointInRect(event.clientX, event.clientY, entry.trigger.getBoundingClientRect())) {
      showEntry(entry)
    } else {
      scheduleHide(entry)
    }
  }
}

function onPointerDown(event: PointerEvent) {
  pruneDisconnected()
  activePointers += 1
  tapOrigin = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    dragged: activePointers > 1,
  }
  const hit = triggerAtPoint(event.clientX, event.clientY)
  if (hit) return
  hideAll()
}

function onPointerUp(event: PointerEvent) {
  activePointers = Math.max(0, activePointers - 1)
  const origin = tapOrigin
  tapOrigin = null
  if (!origin || origin.dragged || origin.id !== event.pointerId) return
  const hit = triggerAtPoint(event.clientX, event.clientY)
  if (!hit) return
  if (hit.tapPinned && hit.tooltip) {
    hideEntry(hit)
    return
  }
  showEntry(hit)
  hit.tapPinned = true
}

function onPointerCancel() {
  activePointers = 0
  tapOrigin = null
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') hideAll()
}

function ensureListening() {
  if (listening) return
  listening = true
  document.addEventListener('pointermove', onPointerMove)
  document.addEventListener('pointerdown', onPointerDown, { capture: true })
  document.addEventListener('pointerup', onPointerUp)
  document.addEventListener('pointercancel', onPointerCancel)
  window.addEventListener('keydown', onKeyDown)
}

/**
 * Show `fullName` while the pointer is over `trigger`. The globe ISS label keeps
 * `pointer-events: none` so dragging still hits the canvas, so hover is detected
 * from pointer coordinates as well as mouseenter. A tap on the label toggles the
 * name; leaving the label starts a short linger so a moving ISS does not snatch
 * the name away mid-read.
 */
export function bindObjectNameTooltip(trigger: HTMLElement, fullName: string): () => void {
  const entry: TrackedTrigger = {
    trigger,
    fullName,
    tooltip: null,
    hideTimer: null,
    tapPinned: false,
  }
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
