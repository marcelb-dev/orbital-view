import { useId, type PointerEvent } from 'react'
import type { ControlsHintViewModel } from '../viewmodel/controlsHintViewModel.ts'
import './ControlsHintView.css'

function keepHintClicks(event: PointerEvent<HTMLButtonElement>) {
  event.stopPropagation()
}

export function ControlsHintView({ hint }: { hint: ControlsHintViewModel }) {
  const headingId = useId()

  if (!hint.cardOpen) return null

  return (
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
  )
}
