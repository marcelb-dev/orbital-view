import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react'
import type { GlobeInstance } from 'globe.gl'
import type { Group } from 'three'
import type { IssGpData } from '../../../services/celestrak.ts'
import type { IssPosition } from '../../../services/orbit/orbitModel.ts'
import { computeOrbitRing, propagateIssPosition } from '../../../services/orbit/orbitModel.ts'
import { computeExtendedOrbitTrail } from '../../../services/orbit/orbitTrail.ts'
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
} from '../model/cameraLock.ts'
import {
  defaultOrbitPath,
  globePathsFromTrail,
  issMarkerFromPosition,
  type GlobeState,
} from '../model/globeModel.ts'
import {
  accumulateTwist,
  fingerAngle,
  twistRollDelta,
} from '../model/twistGesture.ts'
import {
  advanceNorthUpReset,
  applyTrackballTwist,
  beginNorthUpReset,
  cancelNorthUpReset,
  isGlobeCamera,
  measureCameraRoll,
} from '../model/cameraRoll.ts'
import { isWebGlAvailable } from '../model/webgl.ts'

function touchPair(pointers: Map<number, PointerSample>): [PointerSample, PointerSample] | null {
  if (pointers.size < 2) return null
  const points = [...pointers.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, point]) => point)
  return [points[0], points[1]]
}

export interface GlobeViewModel extends GlobeState {
  hostRef: RefObject<HTMLDivElement | null>
  globeRef: RefObject<GlobeInstance | null>
  arrowRef: RefObject<Group | null>
  aimed: RefObject<boolean>
  rollRef: RefObject<number>
  interactingRef: RefObject<boolean>
  locked: boolean
  webglBlocked: boolean
  onUnavailable: () => void
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void
  onPointerEnd: (event: PointerEvent<HTMLDivElement>) => void
  onWheel: () => void
  toggleLock: () => void
  recenterOnIss: () => void
  syncCamera: (position: IssPosition | null) => void
  advanceRollReset: (now: number) => void
}

export function useGlobeViewModel(
  gp: IssGpData | null,
  extendedTrail = false,
  pastOrbits = 3,
  futureOrbits = 1,
): GlobeViewModel {
  const [now, setNow] = useState(() => new Date())
  const [locked, setLocked] = useState(false)
  const [webglBlocked, setWebglBlocked] = useState(() => !isWebGlAvailable())
  const hostRef = useRef<HTMLDivElement>(null)
  const globeRef = useRef<GlobeInstance | null>(null)
  const arrowRef = useRef<Group | null>(null)
  const aimed = useRef(false)
  const lockedRef = useRef(false)
  const interactingRef = useRef(false)
  const draggedRef = useRef(false)
  const dragOrigin = useRef<PointerSample | null>(null)
  const positionRef = useRef<IssPosition | null>(null)
  const rollRef = useRef(0)
  const activePointers = useRef(new Map<number, PointerSample>())
  const twistLastAngle = useRef<number | null>(null)
  const twistAccumulated = useRef(0)
  const twistBaseRoll = useRef(0)

  const position = useMemo(
    () => (gp ? propagateIssPosition(gp, now) : null),
    [gp, now],
  )
  const marker = useMemo(
    () => (position ? issMarkerFromPosition(position) : null),
    [position],
  )
  const track = useMemo(() => {
    if (!gp) return []
    if (extendedTrail && (pastOrbits > 0 || futureOrbits > 0)) {
      return globePathsFromTrail(computeExtendedOrbitTrail(gp, now, pastOrbits, futureOrbits))
    }
    return [defaultOrbitPath(computeOrbitRing(gp, now))]
  }, [extendedTrail, futureOrbits, gp, now, pastOrbits])

  const onUnavailable = useCallback(() => {
    setWebglBlocked(true)
  }, [])

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    lockedRef.current = locked
  }, [locked])

  useEffect(() => {
    positionRef.current = position
  }, [position])

  function unlockTracking() {
    lockedRef.current = false
    setLocked(false)
  }

  function toggleLock() {
    if (lockedRef.current) {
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

  const syncCamera = useCallback((target: IssPosition | null) => {
    const globe = globeRef.current
    if (!globe || !target) return
    if (!aimed.current) {
      globe.pointOfView(
        { lat: target.lat, lng: target.lng, altitude: DEFAULT_ALTITUDE },
        0,
      )
      aimed.current = true
    } else if (lockedRef.current && !interactingRef.current) {
      globe.pointOfView(followView(target), FOLLOW_MS)
    }
  }, [])

  const advanceRollReset = useCallback((now: number) => {
    const camera = globeRef.current?.camera()
    if (!isGlobeCamera(camera)) return
    advanceNorthUpReset(camera, now)
    rollRef.current = measureCameraRoll(camera)
  }, [])

  function resetRollToNorth(durationMs: number) {
    const camera = globeRef.current?.camera()
    if (isGlobeCamera(camera)) {
      beginNorthUpReset(camera, durationMs)
      rollRef.current = durationMs <= 0 ? 0 : measureCameraRoll(camera)
      return
    }
    rollRef.current = 0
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
    const nextRoll = twistBaseRoll.current + twistRollDelta(twistAccumulated.current)
    const delta = nextRoll - rollRef.current
    rollRef.current = nextRoll
    const camera = globeRef.current?.camera()
    if (delta !== 0 && isGlobeCamera(camera)) applyTrackballTwist(camera, delta)
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const firstPointer = activePointers.current.size === 0
    activePointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    interactingRef.current = true
    const camera = globeRef.current?.camera()
    if (isGlobeCamera(camera)) cancelNorthUpReset(camera)
    if (firstPointer) {
      draggedRef.current = false
      dragOrigin.current = { x: event.clientX, y: event.clientY }
    } else {
      draggedRef.current = true
      syncTwistFromPointers()
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (activePointers.current.has(event.pointerId)) {
      activePointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }
    if (activePointers.current.size >= 2) {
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

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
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

  function onWheel() {
    if (!lockedRef.current || interactingRef.current) return
    followNow(FOLLOW_MS)
  }

  function recenterOnIss() {
    const globe = globeRef.current
    const target = positionRef.current
    if (!globe || !target) return
    const duration = recenterDurationMs()
    globe.pointOfView(recenterView(target), duration)
    resetRollToNorth(duration)
  }

  return {
    position,
    marker,
    track,
    hostRef,
    globeRef,
    arrowRef,
    aimed,
    rollRef,
    interactingRef,
    locked,
    webglBlocked,
    onUnavailable,
    onPointerDown,
    onPointerMove,
    onPointerEnd,
    onWheel,
    toggleLock,
    recenterOnIss,
    syncCamera,
    advanceRollReset,
  }
}
