/** True when this browser can create a WebGL 2 or WebGL 1 context. */
export function isWebGlAvailable(
  canvas: HTMLCanvasElement = document.createElement('canvas'),
): boolean {
  try {
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}
