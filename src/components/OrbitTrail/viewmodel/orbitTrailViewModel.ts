import { useCallback, useState } from 'react'
import {
  DEFAULT_FUTURE_ORBITS,
  DEFAULT_ORBIT_TRAIL_ENABLED,
  DEFAULT_PAST_ORBITS,
  ORBIT_TRAIL_LABEL,
  ORBIT_TRAIL_SETTINGS_LABEL,
  ORBIT_TRAIL_TOOLTIP,
  isOrbitCount,
  orbitTrailBadge,
  orbitTrailIsActive,
  type OrbitCount,
} from '../model/orbitTrailModel.ts'

export interface OrbitTrailViewModel {
  enabled: boolean
  active: boolean
  pastOrbits: OrbitCount
  futureOrbits: OrbitCount
  settingsOpen: boolean
  label: string
  tooltip: string
  settingsLabel: string
  badge: string
  toggle: () => void
  toggleSettings: () => void
  closeSettings: () => void
  setPastOrbits: (count: OrbitCount) => void
  setFutureOrbits: (count: OrbitCount) => void
}

export function useOrbitTrailViewModel(
  initialEnabled = DEFAULT_ORBIT_TRAIL_ENABLED,
): OrbitTrailViewModel {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [pastOrbits, setPastOrbitsState] = useState<OrbitCount>(DEFAULT_PAST_ORBITS)
  const [futureOrbits, setFutureOrbitsState] = useState<OrbitCount>(DEFAULT_FUTURE_ORBITS)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const applyCounts = useCallback((nextPast: OrbitCount, nextFuture: OrbitCount) => {
    setPastOrbitsState(nextPast)
    setFutureOrbitsState(nextFuture)
    setEnabled(nextPast > 0 || nextFuture > 0)
  }, [])

  const toggle = useCallback(() => {
    if (enabled) {
      setEnabled(false)
      return
    }
    if (pastOrbits === 0 && futureOrbits === 0) {
      setPastOrbitsState(DEFAULT_PAST_ORBITS)
      setFutureOrbitsState(DEFAULT_FUTURE_ORBITS)
    }
    setEnabled(true)
  }, [enabled, futureOrbits, pastOrbits])

  const toggleSettings = useCallback(() => {
    setSettingsOpen((value) => !value)
  }, [])

  const closeSettings = useCallback(() => {
    setSettingsOpen(false)
  }, [])

  const setPastOrbits = useCallback(
    (count: OrbitCount) => {
      if (!isOrbitCount(count)) return
      applyCounts(count, futureOrbits)
    },
    [applyCounts, futureOrbits],
  )

  const setFutureOrbits = useCallback(
    (count: OrbitCount) => {
      if (!isOrbitCount(count)) return
      applyCounts(pastOrbits, count)
    },
    [applyCounts, pastOrbits],
  )

  return {
    enabled,
    active: orbitTrailIsActive(enabled, pastOrbits, futureOrbits),
    pastOrbits,
    futureOrbits,
    settingsOpen,
    label: ORBIT_TRAIL_LABEL,
    tooltip: ORBIT_TRAIL_TOOLTIP,
    settingsLabel: ORBIT_TRAIL_SETTINGS_LABEL,
    badge: orbitTrailBadge(pastOrbits, futureOrbits),
    toggle,
    toggleSettings,
    closeSettings,
    setPastOrbits,
    setFutureOrbits,
  }
}
