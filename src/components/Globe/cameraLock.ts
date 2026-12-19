/** Closer than the 2.2 overview so the 3D station and Earth horizon share the frame. */
export const LOCK_ALTITUDE = 0.85
export const LOCK_ON_MS = 700
export const RETURN_MS = 700
/** Instant follow: a globe.gl tween rewrites altitude every frame and blocks wheel zoom. */
export const FOLLOW_MS = 0
export const DRAG_RETURN_PX = 6

export interface CameraTarget {
  lat: number
  lng: number
}

export interface PointerSample {
  x: number
  y: number
}

export function lockOnView(target: CameraTarget): CameraTarget & { altitude: number } {
  return { lat: target.lat, lng: target.lng, altitude: LOCK_ALTITUDE }
}

/** Omit altitude so a locked user can still zoom without the next tick resetting it. */
export function followView(target: CameraTarget): CameraTarget {
  return { lat: target.lat, lng: target.lng }
}

export function pointerTravelPx(start: PointerSample, current: PointerSample): number {
  return Math.hypot(current.x - start.x, current.y - start.y)
}

export function draggedPastReturn(start: PointerSample, current: PointerSample): boolean {
  return pointerTravelPx(start, current) > DRAG_RETURN_PX
}
