import { useCallback, useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { useDismissOnOutsidePointer } from '../../Hud/viewmodel/useDismissOnOutsidePointer.ts'
import {
  DESKTOP_CONTROL_HINTS,
  RESET_CONTROL_HINT,
  TOUCH_CONTROL_HINTS,
} from '../model/globeControlHints.ts'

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

function InfoIcon() {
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
      <path
        d="M8 7.1v4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="8" cy="5.05" r="0.85" fill="currentColor" />
    </svg>
  )
}

export function GlobeControls({
  locked,
  disabled,
  onToggleLock,
  onRecenter,
  onReload,
  hintAttention = null,
  onShowHint,
}: {
  locked: boolean
  disabled: boolean
  onToggleLock: () => void
  onRecenter: () => void
  onReload?: () => void
  hintAttention?: 'pulse' | 'highlight' | null
  onShowHint?: () => void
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
      <ControlsHelpButton attention={hintAttention} onShowHint={onShowHint} />
      <div className="globe__camera-actions">
        <RecenterButton disabled={disabled} onClick={onRecenter} />
        <RefreshButton onReload={onReload} />
      </div>
    </div>
  )
}

export function ControlsHelpButton({
  attention = null,
  onShowHint,
}: {
  attention?: 'pulse' | 'highlight' | null
  onShowHint?: () => void
} = {}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const headingId = useId()
  const dismiss = useCallback(() => setOpen(false), [])
  const attentionClass =
    attention === 'pulse'
      ? ' globe__help-toggle--pulse'
      : attention === 'highlight'
        ? ' globe__help-toggle--highlight'
        : ''

  useDismissOnOutsidePointer(open, rootRef, dismiss)

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  return (
    <div className="globe__help" ref={rootRef}>
      <button
        type="button"
        className={`globe__help-toggle${attentionClass}`}
        aria-label="Globe controls"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onPointerDown={keepGlobeGestures}
        onClick={() => setOpen((value) => !value)}
      >
        <InfoIcon />
      </button>
      {open ? (
        <section id={panelId} className="globe__help-panel" aria-labelledby={headingId}>
          <div className="globe__help-head">
            <h2 id={headingId}>Globe controls</h2>
            <p>How to move the view</p>
          </div>
          {onShowHint ? (
            <div className="globe__help-group">
              <button
                type="button"
                className="globe__help-hint"
                onClick={() => {
                  setOpen(false)
                  onShowHint()
                }}
              >
                How to move the globe
              </button>
            </div>
          ) : null}
          <div className="globe__help-group">
            <h3>Desktop</h3>
            <ul>
              {DESKTOP_CONTROL_HINTS.map((line) => (
                <li key={line.text}>{line.text}</li>
              ))}
            </ul>
          </div>
          <div className="globe__help-group">
            <h3>Touch</h3>
            <ul>
              {TOUCH_CONTROL_HINTS.map((line) => (
                <li key={line.text}>{line.text}</li>
              ))}
            </ul>
          </div>
          <div className="globe__help-group">
            <h3>Reset</h3>
            <ul>
              <li>{RESET_CONTROL_HINT.text}</li>
            </ul>
          </div>
        </section>
      ) : null}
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
