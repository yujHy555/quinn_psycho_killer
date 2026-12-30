import * as T from 'three'
import { tex, rng } from './art.js'

// Roughness and normal textures are linear data. Keep the broad wipe marks,
// nicks and fine milling scratches spatially correlated across channels.
let library
export function finishes() {
  if (library) return library
  const size = 512
  const wear = tex(size, size, (c) => {
    c.fillStyle = '#c8c8c8'
    c.fillRect(0, 0, size, size)
    for (let j = 0; j < 130; j++) {
      const x = rng() * size,
        y = rng() * size,
        r = 9 + rng() * 77,
        g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, j % 3 ? '#1111113e' : '#ffffff92')
      g.addColorStop(1, '#88888800')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    for (let j = 0; j < 3200; j++) {
      const x = rng() * size,
        y = rng() * size
      c.lineWidth = 0.29 + rng() * 1.31
      c.strokeStyle = j % 7 ? '#ffffff66' : '#1c1c1c56'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + rng() * 44, y + (rng() - 0.5) * (j % 9 ? 4 : 31))
      c.stroke()
    }
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = '#ffffffb0'
      c.fillRect(rng() * size, rng() * size, rng() * 2, rng() * 3)
    }
  })
  wear.colorSpace = T.NoColorSpace
  wear.anisotropy = 4
  const bytes = wear.image.getContext('2d').getImageData(0, 0, size, size).data
  const normals = new Uint8Array(bytes.length),
    n = size * size
  for (let i = 0; i < n; i++) {
    const value = (k) => bytes[((i + k + n) % n) * 4]
    normals[i * 4] = 128 + (value(-1) - value(1)) * 0.48
    normals[i * 4 + 1] = 128 + (value(size) - value(-size)) * 0.48
    normals[i * 4 + 2] = 255
    normals[i * 4 + 3] = 255
  }
  const micro = new T.DataTexture(normals, size, size)
  micro.flipY = true
  micro.generateMipmaps = true
  micro.minFilter = T.LinearMipmapLinearFilter
  micro.magFilter = T.LinearFilter
  micro.needsUpdate = true
  const patina = tex(size, size, (c) => {
    c.fillStyle = '#d1cbc1'
    c.fillRect(0, 0, size, size)
    for (let j = 0; j < 200; j++) {
      const x = rng() * size,
        y = rng() * size,
        r = 8 + 8 * rng()
      for (let k = 0; k < 15; k++) {
        c.fillStyle = k % 2 ? '#814d2c86' : '#8a796c88'
        c.fillRect(x + rng() * r, y + rng() * r, rng() * 5, rng() * 6)
      }
    }
    for (let j = 0; j < 800; j++) {
      c.fillStyle = '#f4efd869'
      c.fillRect(rng() * size, rng() * size, rng() * 12, 0.85)
    }
  })
  library = { wear, micro, patina }
  return library
}
export function metal(kind) {
  const { wear, micro, patina } = finishes(),
    gold = kind === 'gold'
  const mat = new T.MeshPhysicalMaterial({
    color: gold ? 0xffd46b : 0xe3e3de,
    map: gold ? null : patina,
    metalness: gold ? 0.988 : 0.88,
    roughness: gold ? 0.285 : 0.49,
    roughnessMap: wear,
    normalMap: micro,
    normalScale: new T.Vector2().setScalar(gold ? 0.096 : 0.21),
    clearcoat: gold ? 0.27 : 0.062,
    clearcoatRoughnessMap: wear,
    clearcoatRoughness: gold ? 0.218 : 0.37,
  })
  mat.userData.polish = true
  return mat
}
export function textile(map, extra = {}) {
  const { wear } = finishes()
  return new T.MeshPhysicalMaterial({
    map,
    roughness: 0.96,
    roughnessMap: wear,
    bumpMap: map,
    bumpScale: 0.004,
    sheen: 0.52,
    sheenColor: 0xe7d8c8,
    sheenRoughness: 0.87,
    side: T.DoubleSide,
    ...extra,
  })
}

// The prefiltered HDR environment handles roughness. Add city highlights
// in the metal shader without six city redraws or in-flight PMREM rebuilds.
import { reflectSky } from './lighting.js'
export function reflections(view, sky) {
  const seen = new Set()
  view.foreground.traverse(({ material: m }) => {
    if (!m?.userData.polish || seen.has(m)) return
    seen.add(m)
    reflectSky(m, sky, m.metalness > 0.95 ? 0.115 : 0.185, 2.4)
  })
}
