import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import Globe, { type GlobeInstance } from 'globe.gl'
import type { Group } from 'three'
import type { IssGpData } from '../../services/celestrak.ts'
import type { IssPosition, TrackPoint } from '../../services/orbit/orbitModel.ts'
import { computeTrajectoryArrowPose, trajectoryPulsePhase } from '../../services/trajectoryArrow.ts'
import { applyIssLook, issHtmlElementsData, issLayerData, issRingsData } from '../Objects/Iss/issMarker.ts'
import { disposeIssResources } from '../Objects/Iss/issMesh.ts'
import { GithubLink } from '../Hud/githubLink.tsx'
import { bindCameraRoll, isGlobeCamera, measureCameraRoll } from './cameraRoll.ts'
import { RecenterButton, RefreshButton } from './globeControls.tsx'
import {
  createTrajectoryArrow,
  disposeTrajectoryArrow,
  hideTrajectoryArrow,
  setTrajectoryArrowOpacity,
  updateTrajectoryArrow,
} from '../Objects/Iss/trajectoryArrowMesh.ts'
import {
  DEFAULT_ALTITUDE,
  FOLLOW_MS,
  LOCK_ON_MS,
  RETURN_MS,
  draggedPastReturn,
  followView,
  lockOnView,
  prefersReducedMotion,
  recenterDurationMs,
  recenterView,
  type PointerSample,
} from './cameraLock.ts'
import { formatIssSpeed } from './globeModel.ts'
import { useGlobeViewModel } from './globeViewModel.ts'
import {
  accumulateTwist,
  fingerAngle,
  northUpRoll,
  twistRollDelta,
} from './twistGesture.ts'
import { isWebGlAvailable } from './webgl.ts'
import './globeView.css'

const EARTH_RADIUS_KM = 6371
const ISS_LABEL_REVEAL_MS = [400, 900, 1400]
let issLabelRevealArmed = false
const issLabelRevealTimers = new Set<number>()

function clearIssLabelRevealTimers() {
  for (const id of issLabelRevealTimers) window.clearTimeout(id)
  issLabelRevealTimers.clear()
  issLabelRevealArmed = false
}

/**
 * three-globe caches the camera used to hide HTML labels behind the Earth.
 * The intro scale/rotate can freeze a stale camera, so the ISS badge stays
 * unmounted until the user drags. Re-report the current viewpoint until the
 * label node is actually in the document.
 */
function revealIssHtmlLabel(
  globe: GlobeInstance,
  interactingRef: { current: boolean },
) {
  const refresh = () => {
    if (typeof document === 'undefined') return
    if (interactingRef.current) return
    if (document.querySelector('.iss-label')) return
    const pov = globe.pointOfView()
    if (!pov || typeof pov.lat !== 'number') return
    globe.pointOfView(pov, 0)
  }
  refresh()
  if (document.querySelector('.iss-label') || issLabelRevealArmed) return
  issLabelRevealArmed = true
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(refresh)
  }
  ISS_LABEL_REVEAL_MS.forEach((delay, index) => {
    const id = window.setTimeout(() => {
      issLabelRevealTimers.delete(id)
      refresh()
      if (index === ISS_LABEL_REVEAL_MS.length - 1) issLabelRevealArmed = false
    }, delay)
    issLabelRevealTimers.add(id)
  })
}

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

function GlobeStage({
  hostRef,
  globeRef,
  arrowRef,
  aimed,
  rollRef,
  onUnavailable,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onWheel,
}: {
  hostRef: RefObject<HTMLDivElement | null>
  globeRef: RefObject<GlobeInstance | null>
  arrowRef: RefObject<Group | null>
  aimed: RefObject<boolean>
  rollRef: RefObject<number>
  onUnavailable: () => void
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void
  onPointerCancel: (event: PointerEvent<HTMLDivElement>) => void
  onWheel: () => void
}) {
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let globe: GlobeInstance
    try {
      globe = mountGlobe(host)
    } catch {
      onUnavailable()
      return
    }
    globeRef.current = globe
    const unbindRoll = bindCameraRoll(globe, () => rollRef.current)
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
      unbindRoll()
      globe.scene().remove(arrow)
      disposeTrajectoryArrow(arrow)
      arrowRef.current = null
      globe._destructor()
      disposeIssResources()
      globeRef.current = null
      aimed.current = false
      clearIssLabelRevealTimers()
    }
  }, [aimed, arrowRef, globeRef, hostRef, onUnavailable, rollRef])

  return (
    <div
      ref={hostRef}
      className="globe__stage"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onWheel={onWheel}
    />
  )
}

function touchPair(pointers: Map<number, PointerSample>): [PointerSample, PointerSample] | null {
  if (pointers.size < 2) return null
  const points = [...pointers.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, point]) => point)
  return [points[0], points[1]]
}

export function GlobeView({
  gp,
  catalog,
  reloadPage,
}: {
  gp: IssGpData | null
  catalog?: ReactNode
  reloadPage?: () => void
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
  const gpRef = useRef<IssGpData | null>(gp)
  const rollRef = useRef(0)
  const rollResetRef = useRef<{ from: number; started: number; duration: number } | null>(null)
  const activePointers = useRef(new Map<number, PointerSample>())
  const twistLastAngle = useRef<number | null>(null)
  const twistAccumulated = useRef(0)
  const twistBaseRoll = useRef(0)
  const [locked, setLocked] = useState(false)
  const [webglBlocked, setWebglBlocked] = useState(() => !isWebGlAvailable())
  const markWebglUnavailable = useCallback(() => {
    setWebglBlocked(true)
  }, [])

  useEffect(() => {
    lockedRef.current = locked
  }, [locked])

  useEffect(() => {
    positionRef.current = position
  }, [position])

  useEffect(() => {
    gpRef.current = gp
  }, [gp])

  useEffect(() => {
    let frame = 0
    let running = true
    const started = performance.now()
    const tick = (now: number) => {
      if (!running || typeof window === 'undefined') return
      const globe = globeRef.current
      const arrow = arrowRef.current
      const live = positionRef.current
      const elements = gpRef.current
      const reset = rollResetRef.current
      if (reset) {
        rollRef.current = northUpRoll(reset.from, now - reset.started, reset.duration)
        if (now - reset.started >= reset.duration) rollResetRef.current = null
      }
      const camera = globe?.camera()
      if (isGlobeCamera(camera) && hostRef.current) {
        hostRef.current.dataset.cameraRoll = measureCameraRoll(camera).toFixed(4)
      }
      if (globe && arrow && live && elements) {
        const reducedMotion =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const phase = trajectoryPulsePhase(now - started, reducedMotion)
        updateTrajectoryArrow(
          globe,
          arrow,
          computeTrajectoryArrowPose(elements, new Date(live.timestampIso), phase.leadMinutes),
        )
        setTrajectoryArrowOpacity(arrow, phase.opacity)
      } else if (arrow) {
        hideTrajectoryArrow(arrow)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      running = false
      cancelAnimationFrame(frame)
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
        .ringsData(issRingsData(null))
        .htmlElementsData(issHtmlElementsData(null))
        .pathsData([])
      if (arrow) hideTrajectoryArrow(arrow)
      return
    }
    const layers = issLayerData(marker)
    globe
      .customLayerData(layers.objects)
      .ringsData(issRingsData(marker))
      .htmlElementsData(issHtmlElementsData(marker))
      .pathsData(pathData(track))
    if (!arrow || !gp) {
      if (arrow) hideTrajectoryArrow(arrow)
    }
    if (!aimed.current) {
      globe.pointOfView({ lat: position.lat, lng: position.lng, altitude: DEFAULT_ALTITUDE }, 0)
      aimed.current = true
    } else if (lockedRef.current && !interactingRef.current) {
      globe.pointOfView(followView(position), FOLLOW_MS)
    }
    revealIssHtmlLabel(globe, interactingRef)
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
    resetRollToNorth(prefersReducedMotion() ? 0 : LOCK_ON_MS)
    lockedRef.current = true
    setLocked(true)
  }

  function followNow(transitionMs: number) {
    const globe = globeRef.current
    const target = positionRef.current
    if (!globe || !target || !lockedRef.current) return
    globe.pointOfView(followView(target), transitionMs)
  }

  function resetRollToNorth(durationMs: number) {
    if (durationMs <= 0) {
      rollResetRef.current = null
      rollRef.current = 0
      return
    }
    rollResetRef.current = {
      from: rollRef.current,
      started: performance.now(),
      duration: durationMs,
    }
  }

  function syncTwistFromPointers() {
    const pair = touchPair(activePointers.current)
    if (!pair) {
      twistLastAngle.current = null
      twistAccumulated.current = 0
      return
    }
    const angle = fingerAngle(pair[0], pair[1])
    if (twistLastAngle.current === null) {
      twistLastAngle.current = angle
      twistAccumulated.current = 0
      twistBaseRoll.current = rollRef.current
      return
    }
    twistAccumulated.current = accumulateTwist(
      twistAccumulated.current,
      twistLastAngle.current,
      angle,
    )
    twistLastAngle.current = angle
    rollRef.current = twistBaseRoll.current + twistRollDelta(twistAccumulated.current)
  }

  function onStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    const firstPointer = activePointers.current.size === 0
    activePointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    interactingRef.current = true
    if (firstPointer) {
      draggedRef.current = false
      dragOrigin.current = { x: event.clientX, y: event.clientY }
    } else {
      rollResetRef.current = null
      draggedRef.current = true
      syncTwistFromPointers()
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (activePointers.current.has(event.pointerId)) {
      activePointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }
    if (activePointers.current.size >= 2) {
      rollResetRef.current = null
      draggedRef.current = true
      syncTwistFromPointers()
      return
    }
    const origin = dragOrigin.current
    if (!origin || draggedRef.current) return
    if (draggedPastReturn(origin, { x: event.clientX, y: event.clientY })) {
      draggedRef.current = true
    }
  }

  function onStagePointerEnd(event: PointerEvent<HTMLDivElement>) {
    activePointers.current.delete(event.pointerId)
    if (activePointers.current.size >= 2) {
      twistLastAngle.current = null
      syncTwistFromPointers()
      return
    }
    if (activePointers.current.size === 1) {
      twistLastAngle.current = null
      twistAccumulated.current = 0
      const remaining = activePointers.current.values().next().value
      if (remaining) dragOrigin.current = remaining
      return
    }
    const dragged = draggedRef.current
    interactingRef.current = false
    draggedRef.current = false
    dragOrigin.current = null
    twistLastAngle.current = null
    twistAccumulated.current = 0
    if (dragged) followNow(RETURN_MS)
  }

  function onStageWheel() {
    // End any lock-on/return tween so OrbitControls can keep the user's zoom.
    if (!lockedRef.current || interactingRef.current) return
    followNow(FOLLOW_MS)
  }

  function recenterOnIss() {
    const globe = globeRef.current
    const target = positionRef.current
    if (!globe || !target) return
    globe.pointOfView(recenterView(target), recenterDurationMs())
    resetRollToNorth(recenterDurationMs())
  }

  return (
    <section className="globe" aria-label="Live ISS">
      <div className="globe__viewport">
        {webglBlocked ? (
          <div className="globe__fallback" role="status">
            <div className="globe__fallback-card">
              <p className="globe__fallback-title">3D WebGL is unavailable</p>
              <p>
                This browser blocked or cannot start WebGL, often because hardware
                acceleration is off or a corporate policy restricts it. Live ISS
                telemetry is still shown below.
              </p>
            </div>
          </div>
        ) : (
          <GlobeStage
            hostRef={hostRef}
            globeRef={globeRef}
            arrowRef={arrowRef}
            aimed={aimed}
            rollRef={rollRef}
            onUnavailable={markWebglUnavailable}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerEnd}
            onPointerCancel={onStagePointerEnd}
            onWheel={onStageWheel}
          />
        )}
        <div className="globe__controls">
          <button
            type="button"
            className="globe__lock"
            aria-pressed={locked}
            disabled={!position || webglBlocked}
            onClick={toggleLock}
          >
            {locked ? 'Following ISS' : 'Lock on ISS'}
          </button>
          <div className="globe__camera-actions">
            <RecenterButton disabled={!position || webglBlocked} onClick={recenterOnIss} />
            <RefreshButton onReload={reloadPage} />
          </div>
        </div>
        <GithubLink />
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
