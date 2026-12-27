/** @vitest-environment jsdom */
import { PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { describe, expect, it } from 'vitest'
import type { GlobeInstance } from 'globe.gl'
import {
  applyCameraRoll,
  bindGlobeTrackball,
  measureCameraRoll,
} from './cameraRoll.ts'
import { applyViewAxisRoll } from './trackball.ts'

const VIEW_HEIGHT = 400
const DRAG_PX = 40
const EARTH_RADIUS = 100
const FRONT_SURFACE = new Vector3(0, 0, EARTH_RADIUS)

interface TrackballControls {
  update: (deltaTime?: number | null) => boolean
  enableDamping: boolean
  enablePan: boolean
  enableRotate: boolean
  rotateSpeed: number
  dispose: () => void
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
  host.hasPointerCapture = () => false
  document.body.append(host)
  return host
}

function boundGlobe(roll = 0): {
  camera: PerspectiveCamera
  controls: TrackballControls
  host: HTMLDivElement
  unbind: () => void
} {
  const camera = northUpCamera()
  if (roll !== 0) applyViewAxisRoll(camera, roll)
  const host = pointerHost()
  const controls = new OrbitControls(camera, host) as unknown as TrackballControls
  controls.enableDamping = false
  controls.enablePan = false
  controls.rotateSpeed = 1
  controls.update()

  const globe = {
    camera: () => camera,
    controls: () => controls,
  } as unknown as GlobeInstance
  const unbind = bindGlobeTrackball(globe)
  return { camera, controls, host, unbind }
}

function projectFront(camera: PerspectiveCamera): { x: number; y: number } {
  const projected = FRONT_SURFACE.clone().project(camera)
  return { x: projected.x, y: projected.y }
}

function dispatchPointer(
  host: HTMLDivElement,
  type: string,
  init: PointerEventInit,
): void {
  host.dispatchEvent(new PointerEvent(type, { bubbles: true, ...init }))
}

function dragSurface(
  roll: number,
  dx: number,
  dy: number,
  pointerType: 'mouse' | 'touch',
): { deltaNdcX: number; deltaNdcY: number } {
  const { camera, controls, host, unbind } = boundGlobe(roll)
  const before = projectFront(camera)
  dispatchPointer(host, 'pointerdown', {
    pointerId: 1,
    pointerType,
    button: 0,
    clientX: 200,
    clientY: 200,
  })
  dispatchPointer(host, 'pointermove', {
    pointerId: 1,
    pointerType,
    clientX: 200 + dx,
    clientY: 200 + dy,
  })
  const after = projectFront(camera)
  unbind()
  controls.dispose()
  host.remove()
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

describe('trackball binding', () => {
  it('disables orbit rotate and pan so right-drag cannot shift the globe off-center', () => {
    const { camera, controls, host, unbind } = boundGlobe()
    expect(controls.enablePan).toBe(false)
    expect(controls.enableRotate).toBe(false)

    const before = camera.position.clone()
    dispatchPointer(host, 'pointerdown', {
      pointerId: 1,
      pointerType: 'mouse',
      button: 2,
      clientX: 200,
      clientY: 200,
    })
    dispatchPointer(host, 'pointermove', {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 260,
      clientY: 200,
    })
    controls.update()
    expect(camera.position.x).toBeCloseTo(before.x, 5)
    expect(camera.position.y).toBeCloseTo(before.y, 5)
    expect(camera.position.z).toBeCloseTo(before.z, 5)
    expect(Math.abs(measureCameraRoll(camera))).toBeGreaterThan(0.05)
    unbind()
    controls.dispose()
    host.remove()
  })

  it('rolls on Shift + left drag without moving the camera off the view axis', () => {
    const { camera, controls, host, unbind } = boundGlobe()
    dispatchPointer(host, 'pointerdown', {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      shiftKey: true,
      clientX: 200,
      clientY: 200,
    })
    dispatchPointer(host, 'pointermove', {
      pointerId: 1,
      pointerType: 'mouse',
      shiftKey: true,
      clientX: 250,
      clientY: 200,
    })
    expect(camera.position.x).toBeCloseTo(0, 5)
    expect(camera.position.y).toBeCloseTo(0, 5)
    expect(Math.abs(measureCameraRoll(camera))).toBeGreaterThan(0.05)
    unbind()
    controls.dispose()
    host.remove()
  })

  it('lets the camera pass the north pole after repeated upward drags', () => {
    const { camera, controls, host, unbind } = boundGlobe()
    dispatchPointer(host, 'pointerdown', {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      clientX: 200,
      clientY: 300,
    })
    let reachedPole = false
    let continuedPastPole = false
    let poleZ = 0
    for (let step = 1; step <= 24; step += 1) {
      dispatchPointer(host, 'pointermove', {
        pointerId: 1,
        pointerType: 'mouse',
        clientX: 200,
        clientY: 300 - step * 30,
      })
      controls.update()
      if (!reachedPole && Math.abs(camera.position.y) > 390) {
        reachedPole = true
        poleZ = camera.position.z
        continue
      }
      if (reachedPole && Math.abs(camera.position.y) < 360 && camera.position.z * poleZ < 0) {
        continuedPastPole = true
      }
    }
    expect(reachedPole).toBe(true)
    expect(continuedPastPole).toBe(true)
    expect(camera.position.length()).toBeCloseTo(400, 4)
    unbind()
    controls.dispose()
    host.remove()
  })

  it('holds an exact polar pose through the controls update instead of nudging off the pole', () => {
    const { camera, controls, host, unbind } = boundGlobe()
    camera.position.set(0, 400, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    controls.update()
    expect(camera.position.x).toBeCloseTo(0, 8)
    expect(camera.position.y).toBeCloseTo(400, 8)
    expect(camera.position.z).toBeCloseTo(0, 8)
    unbind()
    controls.dispose()
    host.remove()
  })

  it('suppresses the browser context menu on the globe stage', () => {
    const { controls, host, unbind } = boundGlobe()
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    host.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    unbind()
    controls.dispose()
    host.remove()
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
