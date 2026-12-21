/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest'
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import {
  createIssObject,
  createIssPlaceholder,
  disposeIssResources,
  ensureIssModelLoaded,
  issScaleForSize,
  normalizeIssScene,
  orientIssObject,
  updateIssObject,
  type IssGltfLoader,
} from './issMesh.ts'
import { ISS_TARGET_SIZE, issLook } from '../model/issModel.ts'

function stationScene(): Group {
  const scene = new Group()
  const mesh = new Mesh(new BoxGeometry(20, 4, 6), new MeshStandardMaterial({ color: '#cbcbcb' }))
  mesh.position.set(3, 1, -2)
  scene.add(mesh)
  return scene
}

function loaderFromScene(scene: Group): IssGltfLoader {
  return {
    load(_url, onLoad) {
      onLoad({ scene: scene.clone(true) })
    },
  }
}

afterEach(() => {
  disposeIssResources()
})

describe('issScaleForSize', () => {
  it('scales the longest axis to the target size', () => {
    expect(issScaleForSize({ x: 25.6, y: 16, z: 15.4 })).toBeCloseTo(ISS_TARGET_SIZE / 25.6)
    expect(issScaleForSize({ x: 0, y: 0, z: 0 })).toBe(1)
  })
})

describe('normalizeIssScene', () => {
  it('centers the mesh and fits it to the globe-scale target', () => {
    const wrapper = normalizeIssScene(stationScene())
    wrapper.updateMatrixWorld(true)
    const box = new Box3().setFromObject(wrapper)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())

    expect(wrapper.name).toBe('iss-model')
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(ISS_TARGET_SIZE, 5)
    expect(center.length()).toBeLessThan(1e-5)
  })
})

describe('orientIssObject', () => {
  it('aligns the station Y axis with the radial normal', () => {
    const obj = new Group()
    orientIssObject(obj, 0, 100, 0)
    const up = new Vector3(0, 1, 0).applyQuaternion(obj.quaternion)
    expect(up.x).toBeCloseTo(0)
    expect(up.y).toBeCloseTo(1)
    expect(up.z).toBeCloseTo(0)

    orientIssObject(obj, 80, 0, 0)
    const east = new Vector3(0, 1, 0).applyQuaternion(obj.quaternion)
    expect(east.x).toBeCloseTo(1)
    expect(east.y).toBeCloseTo(0)
    expect(east.z).toBeCloseTo(0)
  })
})

describe('updateIssObject', () => {
  it('places the object at globe coordinates for the marker', () => {
    const obj = new Group()
    updateIssObject(
      {
        getCoords: (lat, lng, alt) => ({ x: lat, y: lng, z: alt ?? 0 }),
      },
      obj,
      { lat: 12.5, lng: 40, alt: 0.066 },
    )
    expect(obj.position.toArray()).toEqual([12.5, 40, 0.066])
  })
})

describe('createIssPlaceholder', () => {
  it('uses the cream ISS marker color', () => {
    const placeholder = createIssPlaceholder()
    expect(placeholder).toBeInstanceOf(Mesh)
    const material = placeholder.material as MeshStandardMaterial
    expect(`#${material.color.getHexString()}`).toBe(issLook.placeholderColor)
  })
})

describe('ISS model load', () => {
  it('starts with a placeholder, then swaps in the loaded NASA mesh', async () => {
    const group = createIssObject()
    expect(group.getObjectByName('iss-placeholder')).toBeTruthy()
    expect(group.getObjectByName('iss-model')).toBeFalsy()

    await ensureIssModelLoaded(loaderFromScene(stationScene()), '/orbital-view/models/iss.glb')

    expect(group.getObjectByName('iss-placeholder')).toBeFalsy()
    expect(group.getObjectByName('iss-model')).toBeTruthy()
  })

  it('keeps the placeholder when the GLB fails to load', async () => {
    const group = createIssObject()
    const loader: IssGltfLoader = {
      load(_url, _onLoad, _onProgress, onError) {
        onError?.(new Error('missing iss.glb'))
      },
    }

    await expect(ensureIssModelLoaded(loader, '/orbital-view/models/iss.glb')).resolves.toBeNull()
    expect(group.getObjectByName('iss-placeholder')).toBeTruthy()
    expect(group.getObjectByName('iss-model')).toBeFalsy()
  })

  it('ignores a load that finishes after cleanup', async () => {
    let finish: ((gltf: { scene: Group }) => void) | undefined
    const loader: IssGltfLoader = {
      load(_url, onLoad) {
        finish = onLoad
      },
    }

    const group = createIssObject()
    const pending = ensureIssModelLoaded(loader, '/orbital-view/models/iss.glb')
    disposeIssResources()
    finish?.({ scene: stationScene() })
    await pending

    expect(group.getObjectByName('iss-placeholder')).toBeTruthy()
    expect(group.getObjectByName('iss-model')).toBeFalsy()
  })
})
