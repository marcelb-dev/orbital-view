import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { CatalogSyncView } from '../../MissionShell/viewmodel/missionViewModel.ts'
import { useDismissOnOutsidePointer } from '../viewmodel/useDismissOnOutsidePointer.ts'
import './CatalogSync.css'

function statusLabel(catalog: CatalogSyncView): string {
  if (catalog.kind === 'loading') return 'Loading'
  if (catalog.kind === 'error') return 'Error'
  return catalog.freshness
}

export function CatalogSync({ catalog }: { catalog: CatalogSyncView }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const headingId = useId()
  const status = statusLabel(catalog)
  const dismiss = useCallback(() => setOpen(false), [])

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
    <div className="catalog" ref={rootRef}>
      <button
        type="button"
        className="catalog__toggle"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        Catalog sync
        <span className="sync__badge" data-freshness={status}>
          {status}
        </span>
      </button>
      {open ? (
        <section
          id={panelId}
          className="catalog__panel"
          aria-labelledby={headingId}
          aria-live="polite"
        >
          <div className="catalog__head">
            <h2 id={headingId}>Catalog sync</h2>
            <p>CelesTrak · every 6h</p>
          </div>
          {catalog.kind === 'ready' ? (
            <>
              {catalog.refreshLabel ? (
                <p className="sync__refresh">{catalog.refreshLabel}</p>
              ) : null}
              <p className="sync__meta">
                <span>{catalog.ageLabel}</span>
                <span className="sync__badge" data-freshness={catalog.freshness}>
                  {catalog.freshness}
                </span>
              </p>
              <p className="sync__orbit">{catalog.orbitSummary}</p>
              <p className="sync__note">
                Live position is calculated every second from CelesTrak's latest orbital
                snapshot (published every ~6–12h, accurate for 24h+).
              </p>
            </>
          ) : (
            <p className="sync__message" role={catalog.kind === 'error' ? 'alert' : undefined}>
              {catalog.kind === 'error' ? catalog.message : 'Loading elements.'}
            </p>
          )}
          <p className="sync__note">Lighting shows real day and night for the current time.</p>
        </section>
      ) : null}
    </div>
  )
}
