import { signage, shelter } from './transit.js'
import { islands } from './islands.js'
import * as T from 'three'
import { group, mesh, tex, box, plane, V, rng, stick, bake, cyl, ring, basic } from './art.js'
import { finish as m, pbr } from './materials.js'
import { X, Z, asphalt, viaduct } from './layout.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

function tileSheet(bands) {
  const map = tex(768, 768, (c) => {
    c.fillStyle = '#746e67'
    c.fillRect(0, 0, 768, 768)
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 12; j++) {
        const l = (bands ? (j % 4 === 1 ? 88 : 163) : rng() < 0.11 ? 108 : 150) + rng() * 20
        c.fillStyle = 'rgb(' + l + ',' + l + ',' + (l - 4) + ')'
        c.fillRect(i * 64 + 1, j * 64 + 1, 63, 63)
        c.fillStyle = '#fff5'
        c.fillRect(i * 64 + 1, j * 64 + 1, 63, 1)
      }
    c.globalAlpha = 0.22
    c.globalCompositeOperation = 'overlay'
    c.drawImage(m.stone.map.image, 0, 0, 768, 768)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return pbr(map, 0.58, 0.016)
}
function floor(g, m, x, z, w, d, tile, y = 0.173) {
  const geo = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
  const uv = geo.attributes.uv
  for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * d) / tile)
  mesh(g, geo, m, x, y, z).castShadow = false
}
export function urban(scene, game) {
  const g = group(scene),
    park = group(scene)
  const glass = new T.MeshPhysicalMaterial({
    color: '#78bac4',
    opacity: 0.246,
    transparent: true,
    roughness: 0.13,
    clearcoat: 0.93,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const updateSigns = signage(scene, game)
  const tiles = [tileSheet(false), tileSheet(true)]

  const slab = (root, x, y, z, w, h, d) =>
    mesh(root, new RoundedBoxGeometry(w, h, d, 1, 0.031), m.kerb, x, y, z)
  const meshFence = new T.MeshStandardMaterial({
    map: tex(128, 256, (c) => {
      c.lineWidth = 2.8
      c.strokeStyle = '#9a9393'
      for (let i = -128; i < 300; i += 16)
        for (let s of [-1, 1]) {
          c.beginPath()
          c.moveTo(i, 0)
          c.lineTo(i + s * 128, 256)
          c.stroke()
        }
    }),
    alphaTest: 0.32,
    side: T.DoubleSide,
    roughness: 0.47,
    metalness: 0.68,
  })
  for (const t of game.city.solids) {
    const { x, z, w, d, index: i, s } = t
    if (t.kind === 'plaza') {
      floor(g, tiles[i % 2], x, z, w, d, 7.4)
      const mat = m.square_cobblestone
      for (let side of [-1, 1]) floor(g, mat, x + side * 31.33, z, 2.66, d, 2.81)
      if (i !== 1) floor(g, mat, x, z, w, 3.38, 2.93, 0.185)
    } else if (t.kind === 'planter') {
      slab(g, x, 0.421, z, w, 0.493, d)
      box(g, m.oak, x, 0.694, z, w - 0.19, 0.057, d - 0.18)
      for (let k of [-1, 1]) {
        box(g, m.plaster, x + (k * (w - 0.1)) / 2, 0.695, z, 0.1, 0.091, d)
        box(g, m.plaster, x, 0.695, z + (k * (d - 0.1)) / 2, w - 0.2, 0.091, 0.1)
      }
    } else if (t.kind === 'concrete') {
      slab(g, x, 0.52, z, w, 0.25, d)
      for (let k of [-1, 1]) box(g, m.beam, x + k * 1.43, 0.28, z, 0.45, 0.231, 0.57)
    } else if (t.kind === 'fence') {
      plane(g, meshFence, x, 1.21, z, 0.79, 2.04, 0)
      for (let k of [-1, 1]) {
        cyl(g, m.pole, x + k * 0.398, 1.22, z, 0.031, 2.16)
        box(g, m.aluminium, x, 1.21 + k * 1.04, z, 0.77, 0.047, 0.046)
      }
    } else if (t.kind === 'shelter') {
      shelter(park, t, glass)
    }
  }
  islands(g, game.city)
  bake(g)
  return () => {
    park.visible = Math.hypot(game.p.x - 58.5, game.p.z - 45) < 126
    updateSigns()
  }
}
