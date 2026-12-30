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
function sign(text, accent) {
  return basic('#fff', {
    map: tex(768, 360, (c) => {
      c.fillStyle = '#151232'
      c.fillRect(0, 0, 768, 360)
      for (let k = 0; k < 9; k++) {
        c.beginPath()
        c.arc(616, 180, 179 - k * 18, 0, 7)
        c.fillStyle = [accent, '#31255b', '#ffb231'][k % 3]
        c.fill()
      }
      c.fillStyle = '#fff6d5'
      c.font = '900 italic 114px sans-serif'
      c.fillText(text, 31, 183, 518)
      c.font = 'bold 42px sans-serif'
      c.fillStyle = accent
      c.fillText('BRAAMFONTEIN   /   JHB', 38, 258, 462)
      c.fillStyle = '#18141938'
      for (let j = 0; j < 360; j += 4) c.fillRect(0, j, 768, 1)
    }),
  })
}
export function urban(scene, game) {
  const g = group(scene),
    park = group(scene)
  const glass = new T.MeshPhysicalMaterial({
    color: '#78bac4',
    opacity: 0.35,
    transparent: true,
    roughness: 0.13,
    clearcoat: 0.93,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const signs = [
    sign('CITY JAM', '#ff486e'),
    sign('NIGHT RIDE', '#29ddd3'),
    sign('JOZI ART', '#ffae3a'),
    sign('KOTA CLUB', '#b2f56d'),
  ]
  const tiles = [tileSheet(false), tileSheet(true)]
  const screens = []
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
      const a = group(park, x, 0.15, z)
      a.rotation.y = s < 0 ? Math.PI : 0
      slab(a, 0, 2.69, 0, 5.55, 0.15, 2.06)
      box(a, m.signal, 0, 2.67, 1.041, 5.57, 0.118, 0.043)
      for (let side of [-1, 1]) {
        for (let u of [-1, 1]) cyl(a, m.pole, 2.63 * side, 1.24, 0.91 * u, 0.054, 2.56, 0.05, 12)
        box(a, m.beam, 1.6 * side, 0.214, -0.44, 0.11, 0.434, 0.51)
        box(a, glass, 1.31 * side, 1.35, -0.9, 2.52, 2.35, 0.04)
        box(a, m.black, 2.63 * side, 1.35, 0, 0.1, 2.26, 1.76)
        for (let u of [-1, 1]) {
          const ad = plane(a, signs[0], 2.698 * side, 1.35, 0, 1.66, 2.13, 0)
          ad.position.x = side * (2.63 + u * 0.068)
          ad.rotation.y = side * u * 1.571
          screens.push(ad)
        }
      }
      for (let j = 0; j < 4; j++) box(a, m.oak, 0, 0.48, -0.67 + j * 0.14, 3.75, 0.075, 0.13)
      const header = basic('#fff', {
        map: tex(512, 90, (c) => {
          c.fillStyle = '#0f373c'
          c.fillRect(0, 0, 512, 90)
          c.font = 'bold 46px sans-serif'
          c.fillStyle = 'white'
          c.fillText(s === 1 ? 'B2   •   JUTA STREET' : 'B1   •   DE KORTE', 32, 61, 441)
        }),
      })
      plane(a, header, 0, 2.356, 0.894, 3.22, 0.491, 0)
    }
  }
  islands(g, game.city)
  // Rectangular reflectors with bevelled steel housings and prismatic glass.
  const amber = new T.MeshPhysicalMaterial({
    map: m['head-glass'].map,
    color: 0xffd069,
    roughness: 0.17,
    clearcoat: 1,
    emissive: 0xffb03d,
    emissiveMap: m['head-glass'].map,
  })
  const studs = group(scene)
  const stamp = new RoundedBoxGeometry(0.153, 0.049, 0.12, 1, 0.014)
  function stud(x, z, ew) {
    const y = asphalt(x, z) + (z > 105 ? 0.039 : 0.022)
    mesh(studs, stamp, m.aluminium, x, y + 0.024, z).rotation.y = ew ? 1.571 : 0
    for (let k of [-1, 1])
      box(
        studs,
        amber,
        x + (ew ? 0.058 * k : 0),
        y + 0.037,
        z + (ew ? 0 : 0.058 * k),
        0.103,
        0.032,
        0.018,
      ).rotation.y = ew ? 1.571 : 0
  }
  for (let a of X)
    for (let i of [0, 1])
      for (let z = Z[i] + 10; z < Z[i + 1] - 8; z += 5) {
        if (game.city.medians.some((t) => t.x === a && Math.abs(t.z - z) < 12.12)) continue
        stud(a, z, false)
      }
  for (let a of Z)
    for (let i of [0, 1]) for (let x = X[i] + 10; x < X[i + 1] - 8; x += 5) stud(x, a, true)
  for (let z = 112; z < 465; z += 6) stud(viaduct(z), z, false)
  bake(studs, false)
  bake(g)
  // Independent display surfaces avoid rebatching structures on ad changes.
  const ad = group(scene, viaduct(191) + 17.2, 0, 191)
  cyl(ad, m.pole, 0, -3, 0, 0.44, 21)
  box(ad, m.beam, 0, 7.7, 0, 15.31, 7.19, 0.61)
  for (let k of [-1, 1]) {
    const o = plane(ad, signs[2], 0, 7.7, 0.321 * k, 15, 6.94, 0)
    o.rotation.y = k === -1 ? Math.PI : 0
    screens.push(o)
  }
  let phase = -1
  return () => {
    const { p, clock, time } = game
    amber.emissiveIntensity = clock > 1070 || clock < 371 ? 1.29 : 0.047
    park.visible = Math.hypot(p.x - 58.5, p.z - 45) < 113
    ad.visible = p.z > 5
    const next = Math.floor(time / 7)
    if (next !== phase) {
      phase = next
      screens.forEach((o, k) => (o.material = signs[(k + phase) % signs.length]))
      for (let j = 0; j < m.ads.length; j++) m.ads[j].map = signs[(j + phase + 1) % 4].map
    }
  }
}
