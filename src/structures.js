import * as T from 'three'
import { V, group, stick, box, ring, cyl, mesh, plane, tex, repeat, glow, basic, bake } from './art.js'
import { finish as m, contact } from './materials.js'
import { TAU } from './sim.js'

// Each diamond alternates over and under its neighbour, with a shaded wire
// edge and a narrow zinc highlight. Mipmaps filter the pattern at a distance.
function wovenWire() {
  return tex(192, 192, (c) => {
    for (let k = -1; k <= 1; k++)
      for (let d of [-1, 1]) {
        const start = (d === 1 ? 0 : 192) + 192 * k
        c.lineJoin = 'round'
        for (const [width, color, shift] of [
          [13, '#252332', 0],
          [8, '#675963', 0],
          [3, '#ffe4b9', -2],
        ]) {
          c.lineWidth = width
          c.strokeStyle = color
          c.beginPath()
          c.moveTo(start + shift, 0)
          for (let j = 1; j <= 4; j++)
            c.lineTo(start + shift + 48 * j * d + (j % 2 ? 5 * d : 0), 48 * j)
          c.stroke()
        }
      }
  })
}
export function fencing(g, game) {
  const weave = wovenWire()
  const panelSteel = new T.MeshStandardMaterial({
    color: '#436270',
    map: m.zinc.map,
    metalness: 0.38,
    roughness: 0.42,
  })
  const wire = new T.MeshStandardMaterial({
    map: weave,
    alphaTest: 0.32,
    alphaToCoverage: true,
    side: T.DoubleSide,
    metalness: 0.29,
    roughness: 0.52,
  })
  for (const r of game.roofs) {
    const run = r.d - 0.32,
      n = Math.ceil(run / 2.64),
      len = run / n
    const meshMat = wire.clone()
    meshMat.map = repeat(weave, n * 8, 4)
    for (let s of [-1, 1]) {
      const row = group(g, s * (r.w * 0.5 - 0.26), r.y, r.z)
      const panel = plane(row, meshMat, 0, 1.22, 0, run, 1.09, 0)
      panel.rotation.y = Math.PI / 2
      for (const y of [0.682, 1.764]) {
        cyl(row, panelSteel, 0, y, 0, 0.049, run, 0.049, 10).rotation.x = Math.PI / 2
        stick(
          row,
          m.zinc,
          V(-s * 0.035, y + 0.032, -run * 0.5),
          V(-s * 0.035, y + 0.032, run * 0.5),
          0.008,
          0.008,
          4,
        )
      }
      for (let i = 0; i <= n; i++) {
        const foot = group(row, 0, 0, i * len - run * 0.5)
        box(foot, m.bands, 0, 0.611, 0, 0.285, 0.055, 0.25)
        for (const sign of [-1, 1])
          cyl(foot, m.zinc, -s * 0.091, 0.651, 0.081 * sign, 0.023, 0.027, 0.023, 6)
        cyl(foot, panelSteel, 0, 1.233, 0, 0.073, 1.197, 0.061, 10)
        for (let y of [0.694, 1.764]) {
          cyl(foot, m.bands, 0, y, 0, 0.087, 0.122, 0.087, 10)
          cyl(foot, m.zinc, -s * 0.09, y, 0, 0.032, 0.039, 0.032, 6).rotation.z = Math.PI / 2
        }
        cyl(foot, m.zinc, 0, 1.837, 0, 0.079, 0.028, 0.062, 10)
      }
    }
  }
  return wire
}

function reflector(mast, y, angle, size) {
  const az = group(mast, 0, y, 0)
  az.rotation.y = angle
  const dish = group(az, 0, 0, 0.465)
  dish.rotation.x = -0.245
  dish.scale.setScalar(size)
  stick(az, m.bands, V(0, 0, 0.07), V(0, 0, 0.454), 0.091)
  // Revolve a shallow parabolic bowl, with a rolled lip and a separate
  // enamel back. The receiver is suspended on a three-point spider.
  const curve = []
  for (let j = 0; j <= 18; j++) {
    const r = (j / 18) * 0.57
    curve.push(new T.Vector2(r, 0.52 * r * r))
  }
  const enamel = new T.MeshStandardMaterial({
    map: m.zinc.map,
    color: '#eee9d9',
    metalness: 0.24,
    roughness: 0.41,
    side: T.DoubleSide,
  })
  const bowl = mesh(dish, new T.LatheGeometry(curve, 36), enamel, 0, 0, 0)
  bowl.rotation.x = Math.PI / 2
  ring(dish, m.copper, 0, 0, 0.17, 0.57, 0.029, 36)
  for (let i = 0; i < 9; i++) {
    const a = (TAU * i) / 9,
      x = Math.cos(a),
      v = Math.sin(a)
    if (i % 3 === 0) stick(dish, m.beam, V(x * 0.52, v * 0.52, 0.134), V(0, 0, 0.42), 0.014)
    stick(dish, m.bands, V(x * 0.071, v * 0.071, -0.036), V(x * 0.55, v * 0.55, 0.149), 0.019)
  }
  cyl(dish, m.bands, 0, 0, 0.412, 0.077, 0.183, 0.053).rotation.x = Math.PI / 2
  cyl(dish, m.copper, 0, 0, 0.513, 0.049, 0.034).rotation.x = Math.PI / 2
}
export function radioTower(parent, x, z) {
  const mast = group(parent, x, z < -62 ? 1.3 : 1, z)
  const red = new T.MeshStandardMaterial({
    color: '#c65338',
    map: m.zinc.map,
    roughness: 0.5,
    metalness: 0.25,
  })
  const steel = m.beam
  function corner(i, row) {
    const r = 0.518 - row * 0.055
    return V(i === 1 || i === 2 ? r : -r, 0.21 + 0.88 * row, i >= 2 ? r : -r)
  }
  for (let i = 0; i < 4; i++) {
    const { x, z } = corner(i, 0)
    const shoe = group(mast, x, 0, z)
    contact(shoe, 0.53, 0.53)
    box(shoe, m.capstone, 0, 0.079, 0, 0.4, 0.158, 0.4)
    box(shoe, steel, 0, 0.191, 0, 0.346, 0.076, 0.346)
    for (let s of [-1, 1])
      for (let t of [-1, 1]) cyl(shoe, m.zinc, s * 0.124, 0.242, t * 0.124, 0.029, 0.05, 0.029, 6)
    for (let row = 0; row < 7; row++) {
      const a = corner(i, row),
        b = corner((i + 1) % 4, row),
        c = corner(i, row + 1),
        d = corner((i + 1) % 4, row + 1)
      const paint = row === 2 || row === 3 || row === 6 ? red : steel
      stick(mast, paint, a, c, 0.054, 0.05, 6)
      stick(mast, paint, a, b, 0.035, 0.035, 5)
      stick(mast, m.zinc, a, d, 0.026, 0.026, 5)
      stick(mast, m.bands, b, c, 0.027, 0.027, 5)
      box(mast, paint, a.x, a.y, a.z, 0.137, 0.172, 0.137)
      cyl(mast, m.copper, a.x, a.y, a.z + Math.sign(a.z) * 0.071, 0.024, 0.026, 0.024, 6).rotation.x =
        Math.PI / 2
    }
  }
  // Fixed access ladder terminating at the maintenance grate.
  for (let s of [-1, 1]) stick(mast, steel, V(s * 0.191, 0.38, 0.68), V(s * 0.191, 4.51, 0.418), 0.026)
  for (let i = 0; i < 14; i++)
    stick(
      mast,
      m.zinc,
      V(-0.196, 0.42 + 0.29 * i, 0.68 - i * 0.0185),
      V(0.196, 0.42 + 0.29 * i, 0.68 - i * 0.0185),
      0.019,
    )
  for (let s of [-1, 1])
    for (let y of [0.55, 2.84, 4.48])
      stick(mast, m.beam, V(s * 0.191, y, 0.7 - y * 0.062), V(s * 0.191, y, 0.51 - y * 0.062), 0.019)
  box(mast, steel, 0, 4.6, 0, 1.26, 0.118, 1.12)
  for (let i = 0; i < 11; i++) box(mast, m.zinc, 0.106 * i - 0.53, 4.678, 0, 0.061, 0.035, 1.1)
  reflector(mast, 5.48, x > 0 ? -1.03 : 1.03, 1.09)
  reflector(mast, 6.19, x > 0 ? 1.67 : -1.67, 0.71)
  cyl(mast, red, 0, 6.87, 0, 0.083, 1.22, 0.037)
  for (let i = 0; i < 4; i++) cyl(mast, m.zinc, 0, 6.74 + i * 0.08, 0, 0.104, 0.047)
  cyl(mast, m.bands, 0, 7.48, 0, 0.123, 0.085)
  cyl(mast, basic('#ff6144'), 0, 7.601, 0, 0.082, 0.168, 0.071)
  cyl(mast, m.zinc, 0, 7.696, 0, 0.095, 0.032, 0.066)
  glow(mast, '#ff512c', 0, 7.615, 0, 0.83, 0.84)
}

// Low-contrast streets give the spaces below the bridges a floor even when
// looking straight down. A single draw covers the entire district.
export function streets(scene) {
  const texture = tex(1024, 1024, (c) => {
    let k = 391
    const rand = () => (k = (k * 16807) % 2147483647) / 2147483647
    c.fillStyle = '#525671'
    c.fillRect(0, 0, 1024, 1024)
    for (let y = 0; y < 1024; y += 256)
      for (let x = 0; x < 1024; x += 256) {
        c.fillStyle = '#9596a5'
        c.fillRect(x + 18, y + 18, 220, 220)
        for (let a of [0, 1])
          for (let b of [0, 1]) {
            const i = x + 25 + a * 104,
              j = y + 25 + b * 104
            c.fillStyle = '#474760'
            c.fillRect(i + 8, j + 9, 98, 97)
            c.fillStyle = ['#888094', '#796977', '#706f83', '#676782'][Math.floor(rand() * 4)]
            c.fillRect(i, j, 98, 96)
            c.strokeStyle = '#b7a4a1'
            c.lineWidth = 3
            c.strokeRect(i, j, 98, 96)
            for (let n = 0; n < 3; n++) {
              const m = i + 12 + rand() * 56,
                l = j + 9 + rand() * 62
              c.fillStyle = '#56536e'
              c.fillRect(m + 5, l + 5, 17, 15)
              c.fillStyle = '#b2a8ae'
              c.fillRect(m, l, 17, 15)
            }
          }
        for (let i = 24; i < 229; i += 28) {
          c.fillStyle = '#d3bbb1'
          c.fillRect(x + i, y, 13, 1)
          c.fillRect(x, y + i, 1, 13)
          if (rand() < 0.58) {
            c.fillStyle = rand() < 0.4 ? '#ffd077' : '#b0a5ac'
            c.fillRect(x + i, y + 6, 18, 8)
          }
        }
      }
  })
  const mat = new T.MeshBasicMaterial({ map: repeat(texture, 4, 4) })
  plane(scene, mat, 0, -18, -46, 310, 310)
}
