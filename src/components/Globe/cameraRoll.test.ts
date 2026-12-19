/** @vitest-environment jsdom */
import { PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { describe, expect, it } from 'vitest'
import type { GlobeInstance } from 'globe.gl'
import {
  applyCameraRoll,
  bindCameraRoll,
  measureCameraRoll,
  rolledDragDelta,
} from './cameraRoll.ts'

const VIEW_HEIGHT = 400
const DRAG_PX = 40
const EARTH_RADIUS = 100
const FRONT_SURFACE = new Vector3(0, 0, EARTH_RADIUS)

interface RollControls {
  update: (deltaTime?: number | null) => boolean
  enableDamping: boolean
  enablePan: boolean
  rotateSpeed: number
  _rotateStart: { set(x: number, y: number): void }
  _pointers: unknown[]
  _handleMouseMoveRotate: (event: { clientX: number; clientY: number }) => void
  _handleTouchMoveRotate: (event: { pageX: number; pageY: number; pointerId: number }) => void
  dispose?: () => void
}

function northUpCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(50, 1, 0.1, 2000)
  camera.up.set(0, 1, 0)
  camera.position.set(0, 0, 400)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

function pointerHost(): HTMLDivElement {
  const host = document.createElement('div')
  Object.defineProperty(host, 'clientHeight', { value: VIEW_HEIGHT })
  Object.defineProperty(host, 'clientWidth', { value: VIEW_HEIGHT })
  host.setPointerCapture = () => {}
  host.releasePointerCapture = () => {}
  document.body.append(host)
  return host
}

function rolledGlobe(roll: number): {
  camera: PerspectiveCamera
  controls: RollControls
  unbind: () => void
} {
  const camera = northUpCamera()
  const host = pointerHost()
  const controls = new OrbitControls(camera, host) as unknown as RollControls
  controls.enableDamping = false
  controls.enablePan = false
  controls.rotateSpeed = 1
  controls.update()

  const globe = {
    camera: () => camera,
    controls: () => controls,
  } as unknown as GlobeInstance
  const unbind = bindCameraRoll(globe, () => roll)
  return { camera, controls, unbind }
}

function projectFront(camera: PerspectiveCamera): { x: number; y: number } {
  const projected = FRONT_SURFACE.clone().project(camera)
  return { x: projected.x, y: projected.y }
}

function dragSurface(
  roll: number,
  dx: number,
  dy: number,
  pointer: 'mouse' | 'touch',
): { deltaNdcX: number; deltaNdcY: number } {
  const { camera, controls, unbind } = rolledGlobe(roll)
  const before = projectFront(camera)
  const startX = 200
  const startY = 200
  controls._rotateStart.set(startX, startY)
  if (pointer === 'mouse') {
    controls._handleMouseMoveRotate({ clientX: startX + dx, clientY: startY + dy })
  } else {
    controls._pointers = [1]
    controls._handleTouchMoveRotate({
      pageX: startX + dx,
      pageY: startY + dy,
      pointerId: 1,
    })
    controls.update()
  }
  const after = projectFront(camera)
  unbind()
  return {
    deltaNdcX: after.x - before.x,
    deltaNdcY: after.y - before.y,
  }
}

describe('camera roll', () => {
  it('starts north-up and reports a near-zero measured roll', () => {
    expect(measureCameraRoll(northUpCamera())).toBeCloseTo(0, 5)
  })

  it('keeps the applied roll after lookAt rebuilds the north-up pose', () => {
    const camera = northUpCamera()
    const roll = 0.45
    camera.lookAt(0, 0, 0)
    applyCameraRoll(camera, roll)
    expect(measureCameraRoll(camera)).toBeCloseTo(roll, 5)

    camera.lookAt(0, 0, 0)
    expect(measureCameraRoll(camera)).toBeCloseTo(0, 5)

    applyCameraRoll(camera, roll)
    expect(measureCameraRoll(camera)).toBeCloseTo(roll, 5)
  })
})

describe('rolledDragDelta', () => {
  it('leaves a north-up drag unchanged', () => {
    expect(rolledDragDelta(-40, 12, 0)).toEqual({ x: -40, y: 12 })
  })

  it('turns a leftward drag into a downward orbit delta at +90° roll', () => {
    const mapped = rolledDragDelta(-40, 0, Math.PI / 2)
    expect(mapped.x).toBeCloseTo(0, 10)
    expect(mapped.y).toBeCloseTo(40, 10)
  })

  it('inverts both axes when the globe is upside down', () => {
    const mapped = rolledDragDelta(-40, -25, Math.PI)
    expect(mapped.x).toBeCloseTo(40, 10)
    expect(mapped.y).toBeCloseTo(25, 10)
  })
})

describe('rolled single-finger drag', () => {
  const rolls = [
    { label: '0°', roll: 0 },
    { label: '90°', roll: Math.PI / 2 },
    { label: '-90°', roll: -Math.PI / 2 },
    { label: '180°', roll: Math.PI },
  ] as const

  for (const { label, roll } of rolls) {
    for (const pointer of ['mouse', 'touch'] as const) {
      it(`moves the front surface left on a leftward ${pointer} drag at ${label} roll`, () => {
        const { deltaNdcX, deltaNdcY } = dragSurface(roll, -DRAG_PX, 0, pointer)
        expect(deltaNdcX).toBeLessThan(0)
        expect(Math.abs(deltaNdcX)).toBeGreaterThan(Math.abs(deltaNdcY))
      })

      it(`moves the front surface up on an upward ${pointer} drag at ${label} roll`, () => {
        const { deltaNdcX, deltaNdcY } = dragSurface(roll, 0, -DRAG_PX, pointer)
        expect(deltaNdcY).toBeGreaterThan(0)
        expect(Math.abs(deltaNdcY)).toBeGreaterThan(Math.abs(deltaNdcX))
      })
    }
  }
})
