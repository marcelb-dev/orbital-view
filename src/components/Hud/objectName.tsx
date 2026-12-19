import { useEffect, useId, useState } from 'react'
import { isGlobeDismissTarget } from './objectNameTooltip.ts'
import './objectNameTooltip.css'

export function ObjectName({ label, fullName }: { label: string; fullName: string }) {
  const tooltipId = useId()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return

    function hide() {
      setOpen(false)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') hide()
    }

    function onPointerDown(event: PointerEvent) {
      if (isGlobeDismissTarget(event.target)) hide()
    }

    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, { capture: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, { capture: true })
    }
  }, [open])

  return (
    <span
      className="object-name"
      tabIndex={0}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {label}
      {open ? (
        <span
          id={tooltipId}
          className="object-tooltip"
          role="tooltip"
          style={{ pointerEvents: 'none' }}
        >
          {fullName}
        </span>
      ) : null}
    </span>
  )
}
