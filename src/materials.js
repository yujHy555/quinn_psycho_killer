import { asset } from './asset.js'
import * as T from 'three'
import { repeat, tex, basic, plane } from './art.js'
export const finish = {}
const landscapes = ['lawn', 'square_cobblestone']
const city = [
  ...landscapes.flatMap((name) => ['Diffuse', 'nor_gl', 'arm'].map((k) => name + '-' + k)),
  'bluegum-diff',
  'bluegum-nor_gl',
  'bluegum-arm',
  'head-glass',
  'tail-glass',
  'fan',
  'carton',
  'casting',
  'casting-hrm',
  'frontage',
  'rooms0',
  'rooms1',
  'rooms2',
  'rooms3',
  'stone',
  'cbd',
  'quantum',
]

// A small linear data map stores height in red and microfacet roughness in
// green. Filter macro paint variations out of the height to preserve the drawing.
export function pbr(map, roughness, height, tint = '#ffffff', metalness = 0) {
  const size = Math.min(512, map.image.width)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  ctx.drawImage(map.image, 0, 0, size, size)
  const pixels = ctx.getImageData(0, 0, size, size).data
  const n = size * size,
    field = new Float32Array(n)
  for (let i = 0; i < n; i++)
    field[i] = (pixels[i * 4] * 0.28 + pixels[i * 4 + 1] * 0.57 + pixels[i * 4 + 2] * 0.15) / 255
  for (let i = 0; i < n; i++) {
    const v = field[i],
      diff =
        v -
        (field[(i + n - 5) % n] +
          field[(i + 5) % n] +
          field[(i + 5 * size) % n] +
          field[(i + n - 5 * size) % n]) *
          0.25
    pixels[i * 4] = 127 + diff * 170
    pixels[i * 4 + 1] = 255 * (roughness + 0.16 * (0.48 - v) - 0.1 * diff)
    pixels[i * 4 + 2] = 0
  }
  const relief = new T.DataTexture(new Uint8Array(pixels.buffer), size, size)
  relief.generateMipmaps = true
  relief.minFilter = T.LinearMipmapLinearFilter
  relief.magFilter = T.LinearFilter
  relief.flipY = map.flipY
  relief.wrapS = map.wrapS
  relief.wrapT = map.wrapT
  relief.repeat.copy(map.repeat)
  relief.needsUpdate = true
  return new T.MeshStandardMaterial({
    map,
    color: tint,
    metalness,
    bumpMap: relief,
    bumpScale: height,
    roughnessMap: relief,
  })
}
export async function prepareMaterials(id) {
  const loader = new T.TextureLoader()
  const surfaces = ['zinc', 'oak', 'timber', ...city]
  await Promise.all(
    surfaces.map(async (name) => {
      const map = await loader.loadAsync(asset('/art/surfaces/' + name + '.webp'))
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      finish[name] = new T.MeshLambertMaterial({ map })
    }),
  )
  const [wood, normalMap, arm] = ['diff', 'nor_gl', 'arm'].map((k) =>
    repeat(finish['bluegum-' + k].map, 1, 1),
  )
  normalMap.colorSpace = arm.colorSpace = T.NoColorSpace
  finish.bark = new T.MeshStandardMaterial({
    map: wood,
    normalMap,
    normalScale: new T.Vector2(1.2, 1.2),
    roughnessMap: arm,
    aoMap: arm,
    aoMapIntensity: 0.68,
    color: new T.Color(1.68, 1.56, 1.45),
  })
  for (const name of landscapes) {
    const [map, normalMap, arm] = ['Diffuse', 'nor_gl', 'arm'].map((k) =>
      repeat(finish[name + '-' + k].map, 1, 1),
    )
    normalMap.colorSpace = arm.colorSpace = T.NoColorSpace
    finish[name] = new T.MeshStandardMaterial({
      map,
      normalMap,
      roughnessMap: arm,
      aoMap: arm,
      aoMapIntensity: 0.85,
    })
  }
  // The six manhole covers share one casting and one packed data map.
  const iron = finish['casting-hrm'].map
  iron.colorSpace = T.NoColorSpace
  finish.cover = new T.MeshStandardMaterial({
    map: finish.casting.map,
    bumpMap: iron,
    bumpScale: 0.007,
    roughnessMap: iron,
    metalnessMap: iron,
    metalness: 1,
  })
  finish.beam = new T.MeshStandardMaterial({
    map: finish.zinc.map,
    color: '#4b5160',
    roughness: 0.44,
    metalness: 0.32,
  })
  finish.timber = pbr(finish.timber.map, 0.68, 0.038)
  finish.gold = new T.MeshPhongMaterial({
    map: finish.zinc.map,
    color: '#ffac47',
    specular: '#ffdd8e',
    shininess: 17,
  })
  finish.stone.map.wrapT = finish.stone.map.wrapS = T.MirroredRepeatWrapping
  finish.stone = pbr(finish.stone.map, 0.68, 0.023)
  finish.oak = pbr(finish.oak.map, 0.77, 0.029)
  finish.zinc = pbr(finish.zinc.map, 0.46, 0.016, '#ffffff', 0.28)
  const patch = (x, y, w, h) =>
    tex(w, h, (ctx) => ctx.drawImage(finish.cbd.map.image, x, y, w, h, 0, 0, w, h))
  let a = patch(2, 2, 622, 622),
    b = patch(631, 1, 616, 615)
  b.wrapS = b.wrapT = a.wrapT = a.wrapS = T.MirroredRepeatWrapping
  finish.brick = pbr(b, 0.81, 0.025, '#d2c3bb')
  finish.brick.userData.meters = 2.6
  finish.road = pbr(a, 0.72, 0.027, '#d5d6df')
  finish.road.userData.meters = 6.34
  finish.windows = [patch(25, 655, 266, 538), patch(330, 655, 263, 538)].map(
    (map) => new T.MeshStandardMaterial({ map, roughness: 0.29, metalness: 0.26, color: 0xcdd8e2 }),
  )
  finish.plaster = new T.MeshLambertMaterial({
    color: '#efe1ce',
    map: repeat(finish.zinc.map, 1, 1),
  })
  finish.plaster.userData.meters = 4.7
  finish.tile = new T.MeshStandardMaterial({
    color: '#b5c1d6',
    map: repeat(finish.stone.map, 1, 1),
    roughness: 0.81,
  })
  finish.tile.userData.meters = 5.2
  finish.road.map.anisotropy = 8
  finish.quantum = new T.MeshStandardMaterial({
    map: finish.quantum.map,
    roughness: 0.34,
    metalness: 0.18,
    side: T.DoubleSide,
  })
}

export function lampLens(rear) {
  const map = finish[rear ? 'tail-glass' : 'head-glass'].map
  return new T.MeshPhysicalMaterial({
    map,
    emissive: rear ? '#ff4526' : '#fff3d3',
    emissiveMap: map,
    roughness: 0.176,
    clearcoat: 1,
    clearcoatRoughness: 0.073,
    bumpMap: map,
    bumpScale: 0.00048,
    ior: 1.51,
    specularIntensity: 1,
    metalness: 0.027,
    color: rear ? 0xefcbc7 : 0xb5bbc2,
  })
}
