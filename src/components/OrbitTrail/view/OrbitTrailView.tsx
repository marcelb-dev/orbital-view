import type { OrbitTrailViewModel } from '../viewmodel/orbitTrailViewModel.ts'
import './OrbitTrailView.css'

export function OrbitTrailView({
  trail,
  disabled = false,
}: {
  trail: OrbitTrailViewModel
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="orbit-trail"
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
      {trail.label}
    </button>
  )
}
