import * as T from 'three'
import { bake, box, cyl, group, mesh, plane, tex } from './art.js'
import { finish as m } from './materials.js'
import { reflectSky } from './lighting.js'

// A ribbon of curtain wall wraps around each slab. Follow the length
// of the curve to keep the bays evenly spaced on the corners.
function outline(w, d, r) {
  const shape = new T.Shape()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const x = (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r)
    const z = (i < 2 ? 1 : -1) * (d / 2 - r)
    shape.absarc(x, z, r, a, a + Math.PI / 2, false)
  }
  shape.closePath()
  return shape
}
function slab(g, mat, x, y, z, w, d, r, h) {
  const geo = new T.ExtrudeGeometry(outline(w, d, r), {
    depth: h,
    bevelEnabled: false,
    curveSegments: 5,
  })
  geo.rotateX(-Math.PI / 2)
  mesh(g, geo, mat, x, y, z)
}
function glazing(g, mat, x, y, z, w, d, r, h, level) {
  const pts = outline(w, d, r).getPoints(6)
  let len = 0
  const dist = [0]
  for (let i = 1; i < pts.length; i++) {
    len += pts[i].distanceTo(pts[i - 1])
    dist.push(len)
  }
  const a = [],
    uv = [],
    indices = []
  const panels = Math.round(len / 1.56)
  for (let i = 0; i < pts.length; i++) {
    const u = ((dist[i] * panels) / len + ((level * 3) % 16)) / 16,
      v = (level % 6) / 6
    const p = pts[i],
      j = i * 2
    a.push(p.x, 0, -p.y, p.x, h, -p.y)
    uv.push(u, v, u, v + 1 / 6)
    if (i) indices.push(j - 2, j, j + 1, j - 2, j + 1, j - 1)
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(a, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  mesh(g, geom, mat, x, y, z)
}
function glass() {
  // Static mullions, recessed ceilings, blinds and desks. A separate night
  // mask illuminates only occupied offices, without adding point lights.
  function paint(c, night) {
    let seed = 132
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 6; j++) {
        const x = i * 64,
          y = j * 128,
          occupied = rand() > 0.61,
          blind = rand(),
          a = rand()
        const glow = night && occupied
        const grad = c.createLinearGradient(0, y, 0, y + 128)
        grad.addColorStop(0, night ? (glow ? '#ffe0a5' : '#020408') : '#6ba8bf')
        grad.addColorStop(0.57, night ? (glow ? '#9a633e' : '#060b0f') : '#30637b')
        grad.addColorStop(1, night ? (glow ? '#211815' : '#010205') : '#11364d')
        c.fillStyle = grad
        c.fillRect(x, y, 64, 128)
        c.fillStyle = glow ? '#fff8cf' : night ? '#0d121a' : '#87b5ba'
        c.fillRect(x + 6, y + 12, 46, 3)
        c.fillStyle = glow ? '#6c4535' : night ? '#000' : '#193446'
        c.fillRect(x, y + 82, 64, 5)
        c.fillRect(x + 5 + a * 24, y + 63, 25, 18)
        c.fillRect(x + 16 + a * 24, y + 76, 4, 9)
        if (blind > 0.39) {
          c.fillStyle = night ? (glow ? '#e9b976' : '#16202a') : '#73a1ab'
          c.fillRect(x, y, 64, blind * 71)
          c.fillStyle = '#08161e55'
          for (let k = 1; k < blind * 71; k += 3) c.fillRect(x, y + k, 64, 1)
        }
        c.fillStyle = night ? '#000' : '#0f2634'
        c.fillRect(x, y, 3, 128)
        c.fillRect(x, y + 99, 64, 4)
        c.fillStyle = night ? '#060d0f' : '#2d5566'
        c.fillRect(x, y + 106, 64, 22)
      }
  }
  const map = tex(1024, 768, (c) => paint(c, false)),
    glow = tex(1024, 768, (c) => paint(c, true))
  map.wrapS = glow.wrapS = T.RepeatWrapping
  const mat = new T.MeshStandardMaterial({
    map,
    emissiveMap: glow,
    emissive: 0xffffff,
    metalness: 0.3,
    roughness: 0.24,
  })
  return reflectSky(mat, m.sky, 0.38, 1.5)
}

export function melleOffice(root, game) {
  const g = group(root, 0, 0, 0)
  const wall = glass(),
    ivory = '#ece6d9',
    shadow = '#24333d',
    bronze = '#b97743'
  const strip = new T.MeshBasicMaterial({ color: '#ffe3a4' })
  // These two foundations run along the two closed street ends and
  // meet behind the corner. Neither projects into the playable lanes.
  box(g, m.kerb, 132, -6.43, -112.82, 45, 13.16, 24.2)
  box(g, m.kerb, 142.6, -6.43, -90, 24.2, 13.16, 21.44)
  function wing(x, z, w, d, n) {
    const r = d * 0.386
    glazing(g, wall, x, 0.15, z, w - 2.5, d - 2.5, r - 1, 4.18, 5)
    for (let i = 0; i < n; i++) {
      const y = 4.33 + i * 3.22
      const inset = i >= n - 2 ? 1.55 : 0,
        width = w - 2 * inset,
        depth = d - inset
      slab(g, shadow, x, y, z, width + 0.21, depth + 0.21, r, 0.155)
      slab(g, ivory, x, y + 0.155, z, width + 0.47, depth + 0.47, r + 0.13, 0.32)
      slab(g, strip, x, y + 0.475, z, width + 0.09, depth + 0.09, r, 0.042)
      glazing(g, wall, x, y + 0.517, z, width - 0.69, depth - 0.69, r - 0.36, 2.703, i)
    }
    const top = 4.33 + n * 3.22
    slab(g, ivory, x, top, z, w - 2.46, d - 1.06, r, 0.536)
    slab(g, shadow, x, top + 0.536, z, w * 0.57, d * 0.56, 3, 1.85)
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++)
        cyl(g, bronze, x + (w / 2 - 1) * s, 2.244, z + 1.36 * i, 0.158, 4.18)
      for (let i = -2; i <= 2; i++)
        cyl(g, shadow, x + i * 2.2, 2.244, z + s * (d / 2 - 0.97), 0.158, 4.18)
    }
  }
  wing(131.65, -113.1, 39.7, 18.94, 7)
  wing(142.65, -91.74, 18.86, 21.28, 4)
  // Bronze brise-soleil screens beside the double-height lobby.
  for (let i = 0; i < 12; i++) {
    const x = 132.6 + i * 0.458
    box(g, bronze, x, 12.81, -103.012, 0.141, 16.94, 0.312).rotation.y = -0.24
  }
  slab(g, shadow, 124.82, 3.13, -103.31, 12.8, 4.41, 1.77, 0.38)
  slab(g, strip, 124.82, 3.51, -103.31, 12.64, 4.26, 1.74, 0.061)
  for (let s of [-1, 1]) {
    cyl(g, bronze, 124.82 + s * 4.5, 1.64, -102, 0.142, 2.98)
    box(g, shadow, 124.82 + s * 1.9, 1.63, -104.61, 0.134, 2.96, 0.28)
    box(g, m.gold, 124.82 + s * 0.164, 1.52, -104.39, 0.048, 1.49, 0.06)
  }
  const sign = tex(768, 128, (c) => {
    c.fillStyle = '#162d35'
    c.fillRect(0, 0, 768, 128)
    c.fillStyle = '#ffdd99'
    c.font = 'bold 77px sans-serif'
    c.textAlign = 'center'
    c.fillText('01   /   M E L L E', 384, 91)
  })
  plane(g, new T.MeshBasicMaterial({ map: sign }), 124.82, 3.45, -101.077, 5.3, 0.88, 0)
  bake(g)
  return () => {
    wall.emissiveIntensity = 0.07 + 1.32 * m.shopNight.value
    g.visible = game.p.z < 100 && game.p.z > -295
  }
}
