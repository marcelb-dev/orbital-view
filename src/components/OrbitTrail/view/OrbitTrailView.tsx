import { useEffect, useId, useRef } from 'react'
import { useDismissOnOutsidePointer } from '../../Hud/viewmodel/useDismissOnOutsidePointer.ts'
import {
  ORBIT_COUNT_OPTIONS,
  formatOrbitCount,
  type OrbitCount,
} from '../model/orbitTrailModel.ts'
import type { OrbitTrailViewModel } from '../viewmodel/orbitTrailViewModel.ts'
import './OrbitTrailView.css'

function OrbitCountChoices({
  legend,
  name,
  value,
  disabled,
  onChange,
}: {
  legend: string
  name: string
  value: OrbitCount
  disabled: boolean
  onChange: (count: OrbitCount) => void
}) {
  return (
    <fieldset className="orbit-trail__choices" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="orbit-trail__options">
        {ORBIT_COUNT_OPTIONS.map((count) => (
          <label key={count} className="orbit-trail__option">
            <input
              type="radio"
              name={name}
              value={count}
              checked={value === count}
              onChange={() => onChange(count)}
            />
            {formatOrbitCount(count)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function OrbitTrailView({
  trail,
  disabled = false,
}: {
  trail: OrbitTrailViewModel
  disabled?: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const headingId = useId()
  const pastName = useId()
  const futureName = useId()
  const { closeSettings, settingsOpen } = trail

  useDismissOnOutsidePointer(settingsOpen, rootRef, closeSettings)

  useEffect(() => {
    if (!settingsOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeSettings()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeSettings, settingsOpen])

  return (
    <div className="orbit-trail" ref={rootRef}>
      <div
        className="orbit-trail__control"
        data-enabled={trail.enabled ? 'true' : 'false'}
        data-open={trail.settingsOpen ? 'true' : 'false'}
      >
        <button
          type="button"
          className="orbit-trail__switch-button"
          role="switch"
          aria-checked={trail.enabled}
          aria-label={trail.tooltip}
          title={trail.tooltip}
          disabled={disabled}
          onClick={trail.toggle}
        >
          <span className="orbit-trail__switch" aria-hidden="true">
            <span className="orbit-trail__thumb" />
          </span>
        </button>
        <button
          type="button"
          className="orbit-trail__settings"
          aria-expanded={trail.settingsOpen}
          aria-controls={trail.settingsOpen ? panelId : undefined}
          aria-label={trail.settingsLabel}
          disabled={disabled}
          onClick={trail.toggleSettings}
        >
          {trail.label}
          {trail.enabled ? <span className="orbit-trail__badge">{trail.badge}</span> : null}
        </button>
      </div>
      {trail.settingsOpen ? (
        <section
          id={panelId}
          className="orbit-trail__panel"
          aria-labelledby={headingId}
        >
          <div className="orbit-trail__head">
            <h2 id={headingId}>Orbit trail</h2>
            <p>Past and future orbits</p>
          </div>
          <OrbitCountChoices
            legend="Past orbits"
            name={pastName}
            value={trail.pastOrbits}
            disabled={disabled}
            onChange={trail.setPastOrbits}
          />
          <OrbitCountChoices
            legend="Future orbits"
            name={futureName}
            value={trail.futureOrbits}
            disabled={disabled}
            onChange={trail.setFutureOrbits}
          />
        </section>
      ) : null}
    </div>
  )
}
