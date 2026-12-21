import type { PointerEvent } from 'react'

function keepGlobeGestures(event: PointerEvent<HTMLButtonElement>) {
  event.stopPropagation()
}

function CrosshairIcon() {
  return (
    <svg
      className="globe__control-icon"
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="8" cy="8" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8" cy="8" r="1.35" fill="currentColor" />
      <path
        d="M8 1.4v2.3M8 12.3v2.3M1.4 8h2.3M12.3 8h2.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

function RefreshIcon() {
  return (
    <svg
      className="globe__control-icon"
      viewBox="0 0 16 16"
      width="14"
      height="14"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M13.2 8A5.2 5.2 0 1 1 11.4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M11.1 1.8v2.8h2.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function GlobeControls({
  locked,
  disabled,
  onToggleLock,
  onRecenter,
  onReload,
}: {
  locked: boolean
  disabled: boolean
  onToggleLock: () => void
  onRecenter: () => void
  onReload?: () => void
}) {
  return (
    <div className="globe__controls">
      <button
        type="button"
        className="globe__lock"
        aria-pressed={locked}
        disabled={disabled}
        onClick={onToggleLock}
      >
        {locked ? 'Following ISS' : 'Lock on ISS'}
      </button>
      <div className="globe__camera-actions">
        <RecenterButton disabled={disabled} onClick={onRecenter} />
        <RefreshButton onReload={onReload} />
      </div>
    </div>
  )
}

export function RecenterButton({
  disabled,
  onClick,
}: {
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className="globe__recenter"
      aria-label="Recenter on ISS"
      disabled={disabled}
      onPointerDown={keepGlobeGestures}
      onClick={onClick}
    >
      <CrosshairIcon />
      Recenter
    </button>
  )
}

function reloadCurrentPage() {
  window.location.reload()
}

export function RefreshButton({
  onReload = reloadCurrentPage,
}: {
  onReload?: () => void
}) {
  return (
    <button
      type="button"
      className="globe__refresh"
      aria-label="Refresh page"
      onPointerDown={keepGlobeGestures}
      onClick={onReload}
    >
      <RefreshIcon />
    </button>
  )
}
