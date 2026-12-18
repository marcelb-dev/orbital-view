import { useEffect, useState } from 'react'
import type { IssGpData } from '../../services/celestrak.ts'
import { computeOrbitTrack, propagateIssPosition, type TrackPoint } from '../../services/orbit.ts'
import type { GlobeState } from './globeModel.ts'

function splitOnDateline(points: readonly TrackPoint[]): TrackPoint[][] {
  const segments: TrackPoint[][] = []
  let current: TrackPoint[] = []
  for (const point of points) {
    const prev = current[current.length - 1]
    if (prev && Math.abs(point.lng - prev.lng) > 180) {
      segments.push(current)
      current = []
    }
    current.push(point)
  }
  if (current.length > 0) segments.push(current)
  return segments
}

export function useGlobeViewModel(gp: IssGpData | null): GlobeState {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  if (!gp) return { position: null, track: [] }

  // One revolution centered on now, so the station sits on the path.
  const minutes = 93
  const start = new Date(now.getTime() - Math.floor(minutes / 2) * 60_000)
  return {
    position: propagateIssPosition(gp, now),
    track: splitOnDateline(computeOrbitTrack(gp, start, minutes)),
  }
}
