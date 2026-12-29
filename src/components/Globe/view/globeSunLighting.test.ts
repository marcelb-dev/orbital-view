import { describe, expect, it } from 'vitest'
import { AmbientLight, DirectionalLight, Vector3 } from 'three'
import { aimSunLight, createDayNightMaterial } from './globeSunLighting.ts'

describe('createDayNightMaterial', () => {
  it('blends day and night textures from the sun direction', () => {
    const material = createDayNightMaterial()
    expect(material.uniforms.dayTexture).toBeTruthy()
    expect(material.uniforms.nightTexture).toBeTruthy()
    expect(material.fragmentShader).toContain('nightTexture')
    expect(material.fragmentShader).toContain('smoothstep')
    expect(material.fragmentShader).toContain('sunDirection')
    material.dispose()
  })
})

describe('aimSunLight', () => {
  it('points the directional light along the sun vector and leaves ambient light alone', () => {
    const ambient = new AmbientLight(0xcccccc, Math.PI)
    const sun = new DirectionalLight(0xffffff, 0.6 * Math.PI)
    sun.position.set(0, 1, 0)
    const direction = new Vector3(0.2, -0.3, 0.9).normalize()

    aimSunLight([ambient, sun], direction)

    expect(sun.position.x).toBeCloseTo(direction.x * 400, 6)
    expect(sun.position.y).toBeCloseTo(direction.y * 400, 6)
    expect(sun.position.z).toBeCloseTo(direction.z * 400, 6)
    expect(sun.position.y).not.toBeCloseTo(1, 2)
  })
})
