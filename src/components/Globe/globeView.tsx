import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import Globe, { type GlobeInstance } from 'globe.gl'
import type { Group } from 'three'
import type { IssGpData } from '../../services/celestrak.ts'
import type { IssPosition, TrackPoint } from '../../services/orbit.ts'
import { computeTrajectoryArrowPose } from '../../services/trajectoryArrow.ts'
import { applyIssLook, issLayerData } from '../Objects/Iss/issMarker.ts'
import { disposeIssResources } from '../Objects/Iss/issMesh.ts'
import {
  createTrajectoryArrow,
  disposeTrajectoryArrow,
  hideTrajectoryArrow,
  updateTrajectoryArrow,
} from '../Objects/Iss/trajectoryArrowMesh.ts'
import {
  FOLLOW_MS,
  LOCK_ON_MS,
  RETURN_MS,
  draggedPastReturn,
  followView,
  lockOnView,
  type PointerSample,
} from './cameraLock.ts'
import { formatIssSpeed } from './globeModel.ts'
import { useGlobeViewModel } from './globeViewModel.ts'
import './globeView.css'

const EARTH_RADIUS_KM = 6371

function mountGlobe(host: HTMLDivElement): GlobeInstance {
  const globe = new Globe(host)
    .backgroundColor('#060a10')
    .globeImageUrl(`${import.meta.env.BASE_URL}textures/earth-blue-marble.jpg`)
    .atmosphereColor('#8fd0c6')
    .atmosphereAltitude(0.2)
  applyIssLook(globe)
  return globe
    .pathPoints('points')
    .pathPointLat('lat')
    .pathPointLng('lng')
    .pathPointAlt('alt')
    .pathColor(() => '#d8fff6')
    .pathStroke(2.5)
    .pathTransitionDuration(0)
}

function pathData(track: readonly TrackPoint[][]) {
  return track.map((segment) => ({
    points: segment.map((point) => ({
      lat: point.lat,
      lng: point.lng,
      alt: point.altitudeKm / EARTH_RADIUS_KM,
    })),
  }))
}

export function GlobeView({
  gp,
  catalog,
}: {
  gp: IssGpData | null
  catalog?: ReactNode
}) {
  const { position, marker, track } = useGlobeViewModel(gp)
  const hostRef = useRef<HTMLDivElement>(null)
  const globeRef = useRef<GlobeInstance | null>(null)
  const arrowRef = useRef<Group | null>(null)
  const aimed = useRef(false)
  const lockedRef = useRef(false)
  const interactingRef = useRef(false)
  const draggedRef = useRef(false)
  const dragOrigin = useRef<PointerSample | null>(null)
  const positionRef = useRef<IssPosition | null>(position)
  const [locked, setLocked] = useState(false)

  useEffect(() => {
    lockedRef.current = locked
  }, [locked])

  useEffect(() => {
    positionRef.current = position
  }, [position])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const globe = mountGlobe(host)
    globeRef.current = globe
    const arrow = createTrajectoryArrow()
    globe.scene().add(arrow)
    arrowRef.current = arrow
    const fit = () => {
      globe.width(host.clientWidth)
      globe.height(host.clientHeight)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(host)
    return () => {
      observer.disconnect()
      globe.scene().remove(arrow)
      disposeTrajectoryArrow(arrow)
      arrowRef.current = null
      globe._destructor()
      disposeIssResources()
      globeRef.current = null
      aimed.current = false
    }
  }, [])

  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return
    const arrow = arrowRef.current
    if (!position || !marker) {
      const empty = issLayerData(null)
      globe
        .customLayerData(empty.objects)
        .ringsData(empty.rings)
        .htmlElementsData(empty.htmlElements)
        .pathsData([])
      if (arrow) hideTrajectoryArrow(arrow)
      return
    }
    const layers = issLayerData(marker)
    globe
      .customLayerData(layers.objects)
      .ringsData(layers.rings)
      .htmlElementsData(layers.htmlElements)
      .pathsData(pathData(track))
    if (arrow && gp) {
      updateTrajectoryArrow(globe, arrow, computeTrajectoryArrowPose(gp, new Date(position.timestampIso)))
    } else if (arrow) {
      hideTrajectoryArrow(arrow)
    }
    if (!aimed.current) {
      globe.pointOfView({ lat: position.lat, lng: position.lng, altitude: 2.2 }, 0)
      aimed.current = true
      return
    }
    if (lockedRef.current && !interactingRef.current) {
      globe.pointOfView(followView(position), FOLLOW_MS)
    }
  }, [position, marker, track, gp])

  function unlockTracking() {
    lockedRef.current = false
    setLocked(false)
  }

  function toggleLock() {
    if (locked) {
      unlockTracking()
      return
    }
    const globe = globeRef.current
    if (!globe || !position) return
    globe.pointOfView(lockOnView(position), LOCK_ON_MS)
    lockedRef.current = true
    setLocked(true)
  }

  function followNow(transitionMs: number) {
    const globe = globeRef.current
    const target = positionRef.current
    if (!globe || !target || !lockedRef.current) return
    globe.pointOfView(followView(target), transitionMs)
  }

  function onStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    interactingRef.current = true
    draggedRef.current = false
    dragOrigin.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    const origin = dragOrigin.current
    if (!origin || draggedRef.current) return
    if (draggedPastReturn(origin, { x: event.clientX, y: event.clientY })) {
      draggedRef.current = true
    }
  }

  function onStagePointerEnd() {
    const dragged = draggedRef.current
    interactingRef.current = false
    draggedRef.current = false
    dragOrigin.current = null
    if (dragged) followNow(RETURN_MS)
  }

  function onStageWheel() {
    // End any lock-on/return tween so OrbitControls can keep the user's zoom.
    if (!lockedRef.current || interactingRef.current) return
    followNow(FOLLOW_MS)
  }

  return (
    <section className="globe" aria-label="Live ISS">
      <div className="globe__viewport">
        <div
          ref={hostRef}
          className="globe__stage"
          onPointerDown={onStagePointerDown}
          onPointerMove={onStagePointerMove}
          onPointerUp={onStagePointerEnd}
          onPointerCancel={onStagePointerEnd}
          onWheel={onStageWheel}
        />
        <button
          type="button"
          className="globe__lock"
          aria-pressed={locked}
          disabled={!position}
          onClick={toggleLock}
        >
          {locked ? 'Following ISS' : 'Lock on ISS'}
        </button>
        <div className="globe__hud">
          <p className="globe__readout">
            {position ? (
              <>
                <span>
                  Lat <strong>{position.lat.toFixed(2)}°</strong>
                </span>
                <span>
                  Lng <strong>{position.lng.toFixed(2)}°</strong>
                </span>
                <span>
                  Alt <strong>{position.altitudeKm.toFixed(1)} km</strong>
                </span>
                <span>
                  Speed <strong>{formatIssSpeed(position.velocityKmS)}</strong>
                </span>
              </>
            ) : (
              'Waiting for the element set.'
            )}
          </p>
          {catalog}
        </div>
      </div>
    </section>
  )
}
