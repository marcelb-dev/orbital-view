import { useEffect, useRef, type ReactNode } from 'react'
import Globe, { type GlobeInstance } from 'globe.gl'
import type { IssGpData } from '../../../services/celestrak.ts'
import type { IssPosition } from '../../../services/orbit/orbitModel.ts'
import { computeTrajectoryArrowPose, trajectoryPulsePhase } from '../../../services/trajectoryArrow.ts'
import {
  applyIssLook,
  issHtmlElementsData,
  issLayerData,
  issRingsData,
} from '../../Objects/Iss/view/issMarker.ts'
import { disposeIssResources } from '../../Objects/Iss/view/issMesh.ts'
import {
  disposeTrajectoryArrow,
  createTrajectoryArrow,
  hideTrajectoryArrow,
  setTrajectoryArrowOpacity,
  updateTrajectoryArrow,
} from '../../Objects/Iss/view/trajectoryArrowMesh.ts'
import { ControlsHintView, useControlsHintViewModel } from '../../ControlsHint/index.ts'
import { GithubLink } from '../../Hud/index.ts'
import { OrbitTrailView, useOrbitTrailViewModel } from '../../OrbitTrail/index.ts'
import { bindGlobeTrackball, isGlobeCamera, measureCameraRoll } from '../model/cameraRoll.ts'
import { EARTH_RADIUS_KM, formatIssSpeed, type GlobePath } from '../model/globeModel.ts'
import { useGlobeViewModel, type GlobeViewModel } from '../viewmodel/globeViewModel.ts'
import { GlobeControls } from './GlobeControls.tsx'
import { applyGlobeSunLighting } from './globeSunLighting.ts'
import './GlobeView.css'

const DAY_TEXTURE_URL = `${import.meta.env.BASE_URL}textures/earth-blue-marble.jpg`
const NIGHT_TEXTURE_URL = `${import.meta.env.BASE_URL}textures/earth-night.jpg`

const ISS_LABEL_REVEAL_MS = [400, 900, 1400]
let issLabelRevealArmed = false
const issLabelRevealTimers = new Set<number>()

function clearIssLabelRevealTimers() {
  for (const id of issLabelRevealTimers) window.clearTimeout(id)
  issLabelRevealTimers.clear()
  issLabelRevealArmed = false
}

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
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(refresh)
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
    .globeImageUrl(DAY_TEXTURE_URL)
    .atmosphereColor('#8fd0c6')
    .atmosphereAltitude(0.2)
  applyIssLook(globe)
  return globe
    .pathPoints('points')
    .pathPointLat('lat')
    .pathPointLng('lng')
    .pathPointAlt('alt')
    .pathColor((path: object) => globePathColor(path))
    .pathStroke((path: object) => globePathStroke(path))
    .pathTransitionDuration(0)
}

function globePathColor(path: object): string {
  return 'color' in path && typeof path.color === 'string' ? path.color : '#d8fff6'
}

function globePathStroke(path: object): number {
  return 'stroke' in path && typeof path.stroke === 'number' ? path.stroke : 2.5
}

function pathData(track: readonly GlobePath[]) {
  return track.map((segment) => ({
    color: segment.color,
    stroke: segment.stroke,
    points: segment.points.map((point) => ({
      lat: point.lat,
      lng: point.lng,
      alt: point.altitudeKm / EARTH_RADIUS_KM,
    })),
  }))
}

type GlobeStageModel = Pick<
  GlobeViewModel,
  | 'hostRef'
  | 'globeRef'
  | 'arrowRef'
  | 'aimed'
  | 'onUnavailable'
  | 'onPointerDown'
  | 'onPointerMove'
  | 'onPointerEnd'
  | 'onWheel'
>

function GlobeStage({ model }: { model: GlobeStageModel }) {
  const {
    hostRef,
    globeRef,
    arrowRef,
    aimed,
    onUnavailable,
    onPointerDown,
    onPointerMove,
    onPointerEnd,
    onWheel,
  } = model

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
    const unbindRoll = bindGlobeTrackball(globe)
    const stopSunLighting = applyGlobeSunLighting(globe, {
      day: DAY_TEXTURE_URL,
      night: NIGHT_TEXTURE_URL,
    })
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
      stopSunLighting()
      globe.scene().remove(arrow)
      disposeTrajectoryArrow(arrow)
      arrowRef.current = null
      globe._destructor()
      disposeIssResources()
      globeRef.current = null
      aimed.current = false
      clearIssLabelRevealTimers()
    }
  }, [aimed, arrowRef, globeRef, hostRef, onUnavailable])

  return (
    <div
      ref={hostRef}
      className="globe__stage"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onWheel={onWheel}
      onContextMenu={(event) => event.preventDefault()}
    />
  )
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
  const trail = useOrbitTrailViewModel()
  const hint = useControlsHintViewModel()
  const model = useGlobeViewModel(gp, trail.active, trail.pastOrbits, trail.futureOrbits)
  const {
    position,
    marker,
    track,
    globeRef,
    arrowRef,
    hostRef,
    aimed,
    interactingRef,
    webglBlocked,
    locked,
    onUnavailable,
    syncCamera,
    advanceRollReset,
  } = model
  const positionRef = useRef<IssPosition | null>(position)
  const gpRef = useRef<IssGpData | null>(gp)

  useEffect(() => {
    positionRef.current = position
  }, [position])

  useEffect(() => {
    gpRef.current = gp
  }, [gp])

  useEffect(() => {
    if (webglBlocked) return
    let frame = 0
    let running = true
    const started = performance.now()
    const tick = (now: number) => {
      if (!running || typeof window === 'undefined') return
      advanceRollReset(now)
      const globe = globeRef.current
      const arrow = arrowRef.current
      const live = positionRef.current
      const elements = gpRef.current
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
  }, [advanceRollReset, arrowRef, globeRef, hostRef, webglBlocked])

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
    syncCamera(position)
    revealIssHtmlLabel(globe, interactingRef)
  }, [position, marker, track, gp, globeRef, arrowRef, syncCamera, interactingRef])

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
            model={{
              hostRef,
              globeRef,
              arrowRef,
              aimed,
              onUnavailable,
              onPointerDown: (event) => {
                hint.onGlobeInteract()
                model.onPointerDown(event)
              },
              onPointerMove: model.onPointerMove,
              onPointerEnd: model.onPointerEnd,
              onWheel: () => {
                hint.onGlobeInteract()
                model.onWheel()
              },
            }}
          />
        )}
        <GlobeControls
          locked={locked}
          disabled={!position || webglBlocked}
          onToggleLock={model.toggleLock}
          onRecenter={model.recenterOnIss}
          onReload={reloadPage}
          hintAttention={hint.attention}
          onShowHint={hint.reopenCard}
        />
        <GithubLink />
        <ControlsHintView hint={hint} />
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
          <OrbitTrailView trail={trail} disabled={!position} />
        </div>
      </div>
    </section>
  )
}
