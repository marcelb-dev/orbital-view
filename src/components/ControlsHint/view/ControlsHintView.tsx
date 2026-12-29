import { useId, type PointerEvent } from 'react'
import type { ControlsHintViewModel } from '../viewmodel/controlsHintViewModel.ts'
import './ControlsHintView.css'

function keepHintClicks(event: PointerEvent<HTMLButtonElement>) {
  event.stopPropagation()
}

function InfoGlyph() {
  return (
    <svg
      className="controls-hint__icon"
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

export function ControlsHintView({ hint }: { hint: ControlsHintViewModel }) {
  const headingId = useId()
  const attentionClass =
    hint.attention === 'pulse'
      ? ' controls-hint__info--pulse'
      : hint.attention === 'highlight'
        ? ' controls-hint__info--highlight'
        : ''

  return (
    <div className="controls-hint">
      {hint.cardOpen ? (
        <div
          className="controls-hint__card"
          role="dialog"
          aria-modal="false"
          aria-labelledby={headingId}
        >
          <div className="controls-hint__head">
            <h2 id={headingId}>How to move the globe</h2>
            <button
              type="button"
              className="controls-hint__close"
              aria-label="Close"
              onPointerDown={keepHintClicks}
              onClick={hint.closeCard}
            >
              ×
            </button>
          </div>
          <ul className="controls-hint__list">
            {hint.hints.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {hint.infoVisible ? (
        <button
          type="button"
          className={`controls-hint__info${attentionClass}`}
          aria-label="Show how to move the globe"
          aria-expanded={hint.cardOpen}
          onPointerDown={keepHintClicks}
          onClick={hint.reopenCard}
        >
          <InfoGlyph />
        </button>
      ) : null}
    </div>
  )
}
