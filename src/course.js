import { fencing, radioTower } from './structures.js'
import { plank, post } from './timber.js'
import { east, deckPosts, signpost, masts, hPost, crossbarLength } from './layout.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import {
  mesh,
  bake,
  box,
  cyl,
  stick,
  pipe,
  group,
  plane,
  ring,
  repeat,
  tex,
  V,
  basic,
  ball,
} from './art.js'
import { finish as m, contact } from './materials.js'
import { TAU } from './sim.js'

const rope = '#c99d69',
  ink = '#51302c',
  brass = '#be8045'
function net(g, w, h, rotation = 0) {
  const panel = group(g)
  panel.rotation.x = rotation
  const n = Math.ceil(w / 0.365),
    k = Math.ceil(h / 0.365)
  for (let i = 0; i <= n; i++) {
    const x = w * (i / n - 0.5)
    stick(panel, rope, V(x, 0, 0), V(x, h, 0), 0.027)
    for (let j = 1; j < k; j++) ball(panel, '#976031', x, (h * j) / k, 0, 0.057, 0.045, 0.048, 0)
  }
  for (let j = 0; j <= k; j++)
    stick(panel, rope, V(-w * 0.5, (h * j) / k, 0), V(w * 0.5, (h * j) / k, 0), 0.027)
}
function dispatch(g) {
  const sign = tex(600, 240, (c, w, h) => {
    c.fillStyle = '#572c1c'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#edbd79'
    c.fillRect(10, 10, w - 20, h - 20)
    c.fillStyle = '#48261d'
    c.font = '900 74px Nunito Sans'
    c.textAlign = 'center'
    c.fillText('NEXT ROOF', 300, 103)
    c.beginPath()
    c.moveTo(168, 152)
    c.lineTo(373, 152)
    c.lineTo(373, 129)
    c.lineTo(437, 169)
    c.lineTo(373, 210)
    c.lineTo(373, 185)
    c.lineTo(168, 185)
    c.fill()
    for (let x of [30, w - 30])
      for (let y of [30, h - 30]) {
        c.beginPath()
        c.arc(x, y, 8, 0, TAU)
        c.fill()
      }
  })
  const post = group(g, signpost.x, 1, signpost.z)
  box(post, m.oak, 0, 0.55, 0, 0.16, 1.1, 0.17)
  box(post, m.oak, 0, 1.32, 0, 1.81, 0.72, 0.145)
  plane(post, sign, 0, 1.32, 0.076, 1.81, 0.72, 0)
}
export function parkour(scene, game) {
  const g = group(scene)
  for (let [index, r] of game.decks.entries()) {
    const { x, z, d, w, south, north } = r
    let base = z < -62 ? 1.3 : z < -18 ? 1 : 0
    const ramp = group(g, x, (south + north) / 2, z)
    ramp.rotation.x = Math.atan2(north - south, d)
    const len = Math.hypot(d, north - south),
      n = Math.ceil(len / 0.357)
    const elevated = z < -6 && z > -18
    for (let i = 0; i < n; i++) {
      let center = len * ((i + 0.5) / n - 0.5)
      plank(ramp, 0, -0.056, center, w, 0.112, len / n - 0.012, index * 41 + i)
      if (i % 2 === 0 && Math.abs(north - south) > 1.3)
        plank(ramp, 0, 0.021, center, w * 0.89, 0.042, 0.089, i * 17 + index)
      for (let sign of [-1, 1])
        cyl(ramp, m.beam, sign * (w * 0.5 - 0.134), 0.004, center, 0.031, 0.015, 0.029, 6)
    }
    for (let s of [-1, 1]) {
      let side = s * (w * 0.5 - 0.135)
      plank(ramp, side, -0.155, 0, len, 0.187, 0.12, index * 5 + 3).rotation.y = Math.PI / 2
    }
    for (const o of deckPosts(r, index)) {
      const { x, z, base, top, s, dy, dz } = o,
        y = top - base
      if (o.legs) {
        const foot = group(g, x, base, z)
        plank(foot, 0, y * 0.5, 0, 0.163, y - 0.23, 0.163, index * 18 + 4, true)
        box(foot, m.beam, 0, 0.066, 0, 0.35, 0.132, 0.35)
        contact(foot, 0.41, 0.39)
        const span = Math.min(0.7, w * 0.36, y * 0.42)
        stick(foot, m.oak, V(0, y - 0.19 - span, 0), V(-s * span, y - 0.16, 0), 0.067, 0.067, 5)
        for (const dir of [-1, 1]) cyl(foot, m.gold, 0.12 * dir, 0.139, 0.116, 0.028, 0.032, 0.028, 6)
      }
      if (o.rails) {
        post(g, x, top + 0.5, z, 0.064, 1, index * 64 + Math.floor(-z * 3) + s + 30)
        cyl(g, m.beam, x, top + 0.044, z, 0.089, 0.088)
        cyl(g, m.gold, x, top + 1, z, 0.075, 0.043)
        for (let k of [0.72, 0.78, 0.84]) cyl(g, m.cord, x, top + k, z, 0.094, 0.06)
        if (dz)
          pipe(
            g,
            m.cord,
            [
              V(x, top + 0.78, z),
              V(x, top + 0.685 + 0.5 * dy, z + dz * 0.5),
              V(x, top + 0.78 + dy, z + dz),
            ],
            0.039,
            12,
          )
      }
    }
  }
  for (let side of [-1, 1]) {
    const x = 4 + 1.96 * side
    for (let z of [-43.31, -46.9]) {
      cyl(g, m.beam, x, 2.61, z, 0.069, 0.92)
      cyl(g, m.gold, x, 2.22, z, 0.11, 0.129)
    }
    pipe(g, m.beam, [V(x, 3.07, -43.31), V(x, 3.07, -46.9)], 0.064, 4)
  }
  const wire = fencing(g, game).map
  const ladder = group(g, east - 1.4, 0, -4)
  ladder.rotation.y = -Math.PI * 0.5
  net(ladder, 2.6, 2.5, -0.05)
  const fence = group(g, east, 2.5, -3.18)
  for (let s of [-1, 1]) {
    const screen = group(fence, s * 1.28, 0, 0)
    screen.rotation.y = Math.PI * 0.5
    for (let j of [-1, 1]) plank(screen, 2.36 * j, 1.36, 0, 0.13, 2.73, 0.14, 37 + s * 2 + j, true)
    plank(screen, 0, 2.68, 0, 4.99, 0.16, 0.17, 42 + s)
    plane(
      screen,
      new T.MeshLambertMaterial({ map: repeat(wire, 15, 8), side: T.DoubleSide, alphaTest: 0.41 }),
      0,
      1.34,
      0,
      4.73,
      2.62,
      0,
    )
  }
  for (let s of [-1, 1]) plank(fence, 0, 2.68, 2.34 * s, 2.7, 0.16, 0.2, 51 + s)
  for (let i = 0; i < 12; i++) plank(fence, 0, 2.81, i * 0.424 - 2.33, 2.86, 0.105, 0.411, 57 + i)
  for (let [x, z] of masts) radioTower(g, x, z)
  dispatch(g)
  bake(g)
}
export function tyre(g) {
  const profile = [
    [0.341, -0.125],
    [0.359, -0.162],
    [0.381, -0.184],
    [0.42, -0.195],
    [0.485, -0.2],
    [0.547, -0.191],
    [0.597, -0.163],
    [0.608, -0.126],
    [0.608, 0.126],
    [0.597, 0.163],
    [0.547, 0.191],
    [0.485, 0.2],
    [0.42, 0.195],
    [0.381, 0.184],
    [0.359, 0.162],
    [0.341, 0.125],
    [0.341, -0.125],
  ]
  const rubber = (m.rubber ??= new T.MeshStandardMaterial({
    map: m.zinc.map,
    color: '#433b3f',
    roughness: 0.84,
  }))
  const relief = (m.tread ??= new T.MeshStandardMaterial({
    map: m.zinc.map,
    color: '#393235',
    roughness: 0.76,
  }))
  const tyre = mesh(
    g,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      36,
    ),
    rubber,
    0,
    0,
    0,
  )
  tyre.rotation.x = Math.PI / 2
  for (const side of [-1, 1]) {
    for (let radius of [0.384, 0.396, 0.55, 0.569])
      ring(g, relief, 0, 0, side * (radius > 0.53 ? 0.18 : 0.187), radius, 0.007, 36)
    const wall = group(g)
    if (side < 0) wall.rotation.y = Math.PI
    for (let j = 0; j < 24; j++) {
      const a = ((j + 0.5) * TAU) / 24
      box(
        wall,
        relief,
        0.573 * Math.sin(a),
        0.573 * Math.cos(a),
        0.179,
        0.069,
        0.023,
        0.01,
      ).rotation.z = -a
    }
  }
  // Chevron cuts across two shoulder rows with staggered centre blocks.
  for (let j = 0; j < 32; j++)
    for (let s of [-1, 0, 1]) {
      const part = group(g)
      part.rotation.z = ((j + (s === 0 ? 0.5 : s * 0.093)) * TAU) / 32
      box(part, relief, 0, 0.623, s * 0.106, 0.107, 0.035, 0.094).rotation.y = s * 0.33
    }
}

export function hurdle(parent, w, h, pole) {
  const steel = m.beam,
    brass = m.gold
  const paint = (col) =>
    new T.MeshStandardMaterial({ map: m.zinc.map, color: col, roughness: 0.32, metalness: 0.14 })
  const enamel = paint('#ff4c32'),
    bone = paint('#fff7cd'),
    navy = paint('#456889')
  const rounded = (x, y, z, w, h, d, r, mat) =>
    mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z)
  const y = h - 0.085
  function bar(mat, x, r, len) {
    cyl(parent, mat, x, y, 0, r, len, r, 18).rotation.z = Math.PI / 2
  }
  for (const s of [-1, 1]) {
    const x = s * w * 0.5
    rounded(x, 0.075, 0, 0.362, 0.11, 1.03, 0.043, navy)
    for (const d of [-1, 1]) {
      rounded(x, 0.031, d * 0.421, 0.376, 0.062, 0.211, 0.022, steel)
      cyl(parent, brass, x, 0.14, d * 0.323, 0.048, 0.029, 0.048, 6)
    }
    cyl(parent, steel, x, 0.16, 0, 0.159, 0.06, 0.131, 20)
    cyl(parent, navy, x, (y + 0.19) / 2, 0, hPost, y - 0.19, hPost, 20)
    cyl(parent, brass, x, 0.221, 0, 0.102, 0.063, 0.102, 20)
    for (let k = 0.37; k < y - 0.16; k += 0.119)
      cyl(parent, steel, x, k, 0.083, 0.014, 0.01, 0.014, 10).rotation.x = Math.PI / 2
    rounded(x, y, 0, 0.208, 0.222, 0.226, 0.066, navy)
    cyl(parent, brass, x, y + 0.115, 0, 0.081, 0.017, 0.081, 18)
    cyl(parent, steel, x, y, 0.122, 0.045, 0.032, 0.045, 6).rotation.x = Math.PI / 2
    bar(steel, x - s * 0.125, 0.111, 0.096)
    bar(brass, x - s * 0.181, 0.096, 0.037)
  }
  const width = crossbarLength(w)
  for (let k = 0; k < 13; k++)
    cyl(
      pole,
      k % 2 ? enamel : bone,
      ((k - 6) * width) / 13,
      0,
      0,
      0.083,
      width / 13 + 0.0004,
      0.083,
      18,
    ).rotation.z = Math.PI / 2
}
