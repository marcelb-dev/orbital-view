import {
  DirectionalLight,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  type Light,
  type Material,
  type Texture,
} from 'three'
import type { GlobeInstance } from 'globe.gl'
import {
  startSunLightingUpdates,
  sunDirectionAt,
} from '../model/sunPosition.ts'

const SUN_LIGHT_DISTANCE = 400
const TWILIGHT_COS = 0.09

const vertexShader = `
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main() {
  vUv = uv;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPosition.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`

const fragmentShader = `
uniform sampler2D dayTexture;
uniform sampler2D nightTexture;
uniform vec3 sunDirection;
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main() {
  vec3 normal = normalize(vWorldNormal);
  vec3 sun = normalize(sunDirection);
  float ndotl = dot(normal, sun);
  float dayAmount = smoothstep(-${TWILIGHT_COS.toFixed(2)}, ${TWILIGHT_COS.toFixed(2)}, ndotl);
  vec3 dayColor = texture(dayTexture, vUv).rgb;
  vec3 nightColor = texture(nightTexture, vUv).rgb * 1.28 + vec3(0.012, 0.016, 0.028);
  vec3 color = mix(nightColor, dayColor, dayAmount);

  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  vec3 halfDir = normalize(sun + viewDir);
  float spec = pow(max(dot(normal, halfDir), 0.0), 64.0) * dayAmount * 0.08;
  color += vec3(spec);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function createDayNightMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      dayTexture: { value: null },
      nightTexture: { value: null },
      sunDirection: { value: new Vector3(0, 1, 0) },
    },
    vertexShader,
    fragmentShader,
  })
}

export function aimSunLight(lights: readonly Light[], sunDirection: Vector3): void {
  for (const light of lights) {
    if (light instanceof DirectionalLight) {
      light.position.copy(sunDirection).multiplyScalar(SUN_LIGHT_DISTANCE)
    }
  }
}

function loadTexture(loader: TextureLoader, url: string): Promise<Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (texture) => {
        texture.colorSpace = SRGBColorSpace
        texture.needsUpdate = true
        resolve(texture)
      },
      undefined,
      reject,
    )
  })
}

export function applyGlobeSunLighting(
  globe: GlobeInstance,
  urls: { day: string; night: string },
): () => void {
  const material = createDayNightMaterial()
  const previous = globe.globeMaterial()
  const sunDirection = material.uniforms.sunDirection.value as Vector3
  const applyAt = (at: Date) => {
    const next = sunDirectionAt(at)
    sunDirection.set(next.x, next.y, next.z)
    aimSunLight(globe.lights(), sunDirection)
  }
  const stopUpdates = startSunLightingUpdates(applyAt)

  const loader = new TextureLoader()
  let dayTexture: Texture | null = null
  let nightTexture: Texture | null = null
  let disposed = false

  void Promise.all([loadTexture(loader, urls.day), loadTexture(loader, urls.night)])
    .then(([day, night]) => {
      if (disposed) {
        day.dispose()
        night.dispose()
        return
      }
      dayTexture = day
      nightTexture = night
      material.uniforms.dayTexture.value = day
      material.uniforms.nightTexture.value = night
      globe.globeMaterial(material)
    })
    .catch(() => {
      // Keep the default globe material if a texture fails to load.
    })

  return () => {
    disposed = true
    stopUpdates()
    dayTexture?.dispose()
    nightTexture?.dispose()
    material.dispose()
    if (globe.globeMaterial() === material) {
      globe.globeMaterial(previous as Material)
    }
  }
}
