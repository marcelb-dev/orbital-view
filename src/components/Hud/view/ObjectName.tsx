import { useEffect, useId, useRef, useState } from 'react'
import { keepTooltipOnScreen } from '../model/objectNameTooltip.ts'
import './ObjectNameTooltip.css'

function HudTooltip({ id, fullName }: { id: string; fullName: string }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (ref.current) keepTooltipOnScreen(ref.current)
  }, [])

  return (
    <span
      ref={ref}
      id={id}
      className="object-tooltip"
      role="tooltip"
      style={{ pointerEvents: 'none' }}
    >
      {fullName}
    </span>
  )
}

export function ObjectName({ label, fullName }: { label: string; fullName: string }) {
  const tooltipId = useId()
  const rootRef = useRef<HTMLSpanElement>(null)
  const tapPinned = useRef(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return

    function hide() {
      tapPinned.current = false
      setOpen(false)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') hide()
    }

    function onPointerDown(event: PointerEvent) {
      const root = rootRef.current
      const target = event.target
      if (root && target instanceof Node && root.contains(target)) return
      hide()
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
      ref={rootRef}
      className="object-name"
      tabIndex={0}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!tapPinned.current) setOpen(false)
      }}
      onFocus={() => setOpen(true)}
      onBlur={() => {
        if (!tapPinned.current) setOpen(false)
      }}
      onPointerUp={(event) => {
        if (event.pointerType === 'mouse') return
        event.preventDefault()
        if (tapPinned.current && open) {
          tapPinned.current = false
          setOpen(false)
          return
        }
        tapPinned.current = true
        setOpen(true)
      }}
    >
      {label}
      {open ? (
        <HudTooltip id={tooltipId} fullName={fullName} />
      ) : null}
    </span>
  )
}
