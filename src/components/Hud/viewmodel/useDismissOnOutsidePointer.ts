import { useEffect, type RefObject } from 'react'

export function useDismissOnOutsidePointer(
  open: boolean,
  rootRef: RefObject<HTMLElement | null>,
  onDismiss: () => void,
) {
  useEffect(() => {
    if (!open) return

    function onPointerDown(event: PointerEvent) {
      const root = rootRef.current
      const target = event.target
      if (root && target instanceof Node && root.contains(target)) return
      onDismiss()
    }

    // Capture so a globe canvas / OrbitControls handler cannot hide the event
    // with stopPropagation() during the bubble phase.
    document.addEventListener('pointerdown', onPointerDown, { capture: true })
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, { capture: true })
    }
  }, [open, onDismiss, rootRef])
}
