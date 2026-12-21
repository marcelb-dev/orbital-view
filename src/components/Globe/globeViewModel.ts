import { useEffect, useState } from 'react'
import type { IssGpData } from '../../services/celestrak.ts'
import { computeOrbitRing, propagateIssPosition } from '../../services/orbit/orbitModel.ts'
import { issMarkerFromPosition } from '../Objects/Iss/issMarker.ts'
import type { GlobeState } from './globeModel.ts'

export function useGlobeViewModel(gp: IssGpData | null): GlobeState {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  if (!gp) return { position: null, marker: null, track: [] }

  const position = propagateIssPosition(gp, now)
  return {
    position,
    marker: issMarkerFromPosition(position),
    // three-globe unwraps ±180° before interpolating, so one closed path stays continuous.
    track: [computeOrbitRing(gp, now)],
  }
}
