import { fill } from 'es-toolkit'
import type { Mesh, Raycaster } from 'three'

export const DefaultPlayerHeadTexture = {
  type: 'vanilla' as const,
  resourceLocation: 'entity/player/slim/steve',
  size: [64, 64] as [number, number],
}

export function pickPlayerHeadPixel(
  raycaster: Raycaster,
  mesh: Mesh,
  secondLayer: boolean,
) {
  const uvs = mesh.geometry.getAttribute('uv')
  for (const { uv, face } of raycaster.intersectObject(mesh, false)) {
    if (uv == null || face == null) continue
    // At a shared atlas edge, sample just inside the hit triangle's UV rectangle.
    const centerU = (uvs.getX(face.a) + uvs.getX(face.b) + uvs.getX(face.c)) / 3
    const centerV = (uvs.getY(face.a) + uvs.getY(face.b) + uvs.getY(face.c)) / 3
    const x = Math.floor((uv.x + (centerU - uv.x) * 1e-7) * 64)
    const y = Math.floor((1 - (uv.y + (centerV - uv.y) * 1e-7)) * 64)
    // Both shells can intersect the ray. Their UVs occupy separate atlas halves.
    if (x >= 0 && x < 64 && y >= 0 && y < 16 && x >= 32 === secondLayer) {
      return { x, y }
    }
  }
}

export function stripSecondHeadLayer(texturePixels: number[]) {
  // sanity check
  if (texturePixels.length !== 64 * 64 * 4) {
    throw new Error('Invalid texturePixels array length')
  }

  const arr = texturePixels.slice()

  for (let y = 0; y < 16; y++) {
    const start = y * 64 + 32
    const end = y * 64 + 64

    fill(arr, 0, start * 4, end * 4) // fill all rgba value to zero
  }

  return arr
}
