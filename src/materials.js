import { asset } from './asset.js'
import * as T from 'three'
import { repeat, tex, basic, plane } from './art.js'
export const finish = {}
const city = ['fan', 'carton', 'brick', 'planter', 'facade', 'stone', 'flowers']
const canyon = ['moss', 'wing', 'flora', 'cliff', 'grass', 'path', 'stem', 'cap']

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
  const surfaces = ['zinc', 'oak', 'timber', ...(id ? canyon : city)]
  await Promise.all(
    surfaces.map(async (name) => {
      const map = await loader.loadAsync(asset('/art/surfaces/' + name + '.webp'))
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      finish[name] = new T.MeshLambertMaterial({ map })
    }),
  )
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
  if (id) {
    for (let key of ['wing', 'flora']) {
      const mat = finish[key]
      mat.emissive.set('#ffffff')
      mat.emissiveMap = mat.map
      mat.emissiveIntensity = key === 'wing' ? 0.46 : 0.24
      mat.side = T.DoubleSide
      mat.alphaTest = 0.47
    }
    for (const name of ['path', 'cliff', 'grass', 'moss'])
      finish[name].map.wrapT = finish[name].map.wrapS = T.MirroredRepeatWrapping
    for (const name of ['stem', 'cap']) finish[name].map.flipY = false
    finish.stem = pbr(finish.stem.map, 0.73, 0.029, '#eeddf2')
    finish.cap = pbr(finish.cap.map, 0.46, 0.034, '#ffe3eb')
    finish.cap.side = finish.stem.side = T.DoubleSide
    finish.gills = new T.MeshStandardMaterial({
      color: '#53c6ba',
      roughness: 0.64,
      emissive: '#26797d',
      side: T.DoubleSide,
    })
    finish.veins = basic('#89fff3')
    finish.rock = pbr(finish.moss.map, 0.69, 0.037, '#d7e6ff')
    finish.cliff = pbr(finish.cliff.map, 0.83, 0.09, '#e3d7ff')
    finish.path = pbr(finish.path.map, 0.77, 0.041, '#ffead5')
    finish.grass = pbr(finish.grass.map, 0.92, 0.043, '#99debd')
    finish.amethyst = new T.MeshStandardMaterial({
      map: finish.zinc.map,
      color: '#cc75fa',
      emissive: '#68195b',
      roughness: 0.21,
      metalness: 0.17,
    })
    finish.crystal = new T.MeshStandardMaterial({
      map: finish.zinc.map,
      color: '#30ebfe',
      emissive: '#227287',
      roughness: 0.19,
      metalness: 0.15,
    })
    return
  }
  finish.rubber = finish.tread = null
  finish.stone.map.wrapT = finish.stone.map.wrapS = T.MirroredRepeatWrapping
  finish.stone = pbr(finish.stone.map, 0.68, 0.023)
  finish.oak = pbr(finish.oak.map, 0.77, 0.029)
  finish.zinc = pbr(finish.zinc.map, 0.46, 0.016, '#ffffff', 0.28)
  finish.flowers.alphaTest = 0.45
  finish.flowers.side = T.DoubleSide
  finish.flowers.emissive.set('#141308')
  finish.building = new T.MeshLambertMaterial({ map: repeat(finish.facade.map, 1, 3) })
  finish.wall = new T.MeshLambertMaterial({ map: repeat(finish.facade.map, 3, 3) })
  finish.bricks = new T.MeshStandardMaterial({ map: repeat(finish.brick.map, 1, 1), roughness: 0.91 })
  finish.bricks.userData.meters = 2.32
  finish.capstone = new T.MeshStandardMaterial({
    map: repeat(finish.stone.map, 1, 1),
    roughness: 0.67,
    color: '#ffe3be',
  })
  finish.capstone.userData.meters = 3.8
  finish.wall.userData.meters = 7.7
  finish.wall.map.repeat.set(1, 1)
  finish.building.userData.meters = 8
  finish.building.map.repeat.set(1, 1)
  finish.tank = new T.MeshLambertMaterial({ map: repeat(finish.oak.map, 1, 3), color: '#c57856' })
  finish.tank.map.rotation = Math.PI / 2
  finish.blade = new T.MeshLambertMaterial({ map: finish.zinc.map, color: '#557680' })
  finish.beam = new T.MeshLambertMaterial({ map: finish.zinc.map, color: '#3e424f' })
  const occlusion = tex(128, 128, (c) => {
    for (let i = 0; i < 32; i++) {
      c.fillStyle = 'rgba(255,255,255,' + (0.011 + i * 0.0024) + ')'
      c.beginPath()
      c.roundRect(i, i, 128 - i * 2, 128 - i * 2, 14)
      c.fill()
    }
  })
  finish.ao = basic('#240e25', { map: occlusion, opacity: 0.83, transparent: true, depthWrite: false })
}
export function contact(g, w, d) {
  plane(g, finish.ao, 0, 0.022, 0, w * 1.9, d * 1.9)
}
