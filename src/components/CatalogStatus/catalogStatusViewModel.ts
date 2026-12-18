import { useEffect, useState } from 'react'
import { loadIssCatalog } from '../../services/satelliteCatalog.ts'
import { toCatalogReady, type CatalogStatusState } from './catalogStatusModel.ts'

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== '') {
    return error.message
  }
  return 'Catalog sync failed'
}

export function useCatalogStatusViewModel(
  loadCatalog: typeof loadIssCatalog = loadIssCatalog,
  nowMs?: number,
): CatalogStatusState {
  const [state, setState] = useState<CatalogStatusState>({ kind: 'loading' })

  useEffect(() => {
    let cancelled = false

    loadCatalog()
      .then((record) => {
        if (cancelled) {
          return
        }
        setState({
          kind: 'ready',
          ...toCatalogReady(record, nowMs ?? Date.now()),
        })
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return
        }
        setState({ kind: 'error', message: errorMessage(error) })
      })

    return () => {
      cancelled = true
    }
  }, [loadCatalog, nowMs])

  return state
}
