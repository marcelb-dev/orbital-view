import { useCallback, useState } from 'react'
import {
  DEFAULT_ORBIT_TRAIL_ENABLED,
  ORBIT_TRAIL_LABEL,
  ORBIT_TRAIL_TOOLTIP,
} from '../model/orbitTrailModel.ts'

export interface OrbitTrailViewModel {
  enabled: boolean
  label: string
  tooltip: string
  toggle: () => void
}

export function useOrbitTrailViewModel(
  initialEnabled = DEFAULT_ORBIT_TRAIL_ENABLED,
): OrbitTrailViewModel {
  const [enabled, setEnabled] = useState(initialEnabled)
  const toggle = useCallback(() => {
    setEnabled((value) => !value)
  }, [])

  return {
    enabled,
    label: ORBIT_TRAIL_LABEL,
    tooltip: ORBIT_TRAIL_TOOLTIP,
    toggle,
  }
}
