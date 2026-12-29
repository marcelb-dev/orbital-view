import { useId, type PointerEvent, type ReactNode } from 'react'
import type { GlobeControlHint } from '../../Globe/model/globeControlHints.ts'
import type { ControlsHintViewModel } from '../viewmodel/controlsHintViewModel.ts'
import './ControlsHintView.css'

function keepHintClicks(event: PointerEvent<HTMLButtonElement>) {
  event.stopPropagation()
}

function hintContent(line: GlobeControlHint): ReactNode {
  if (!line.emphasize?.length) return line.text
  const pattern = new RegExp(`(${line.emphasize.map(escapeRegExp).join('|')})`, 'g')
  return line.text.split(pattern).map((part, index) =>
    line.emphasize?.includes(part) ? (
      <strong key={`${part}-${index}`}>{part}</strong>
    ) : (
      part
    ),
  )
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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
          <li key={line.text}>{hintContent(line)}</li>
        ))}
      </ul>
    </div>
  )
}
