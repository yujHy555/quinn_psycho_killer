import * as T from 'three'
import { box, group, stick, V, bake, mesh, basic, plane, tex } from './art.js'
import { viaduct, deckY, yardDrop } from './layout.js'
import { finish as m } from './materials.js'

// Cross sections share their centreline with steering limits and collectibles.
// Longitudinal subdivisions are needed only over the bends and vertical curve.
function strip(g, material, x, y, width, height, start, end, base = null) {
  const count = start >= 236.5 ? 1 : Math.ceil((end - start) / 1.21)
  const geo = new T.BoxGeometry(width, height, end - start, 1, 1, count)
  const p = geo.attributes.position,
    uv = geo.attributes.uv
  const repeat = material.userData?.meters
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) + (start + end) * 0.5
    const u = p.getX(i) + x
    const h = base !== null && p.getY(i) < 0 ? base : deckY(z) + y + p.getY(i)
    p.setXYZ(i, viaduct(z) + u, h, z)
    if (repeat) {
      const n = geo.attributes.normal
      if (n.getY(i)) uv.setXY(i, u / repeat, z / repeat)
      else uv.setXY(i, (n.getX(i) ? z : u) / repeat, h / repeat)
    }
  }
  geo.computeVertexNormals()
  mesh(g, geo, material, 0, 0, 0)
}
export function* bridgeLights() {
  for (const side of [-1, 1])
    for (let at = 113; at < 464; at += 23) {
      const z = at === 297 || at === 389 ? at + 5 : at
      yield { x: viaduct(z), y: deckY(z), z, side }
    }
}
export function approach(root, dashes) {
  const g = group(root)
  const grass = m.lawn.clone()
  grass.userData.meters = 3.3
  for (const [a, b] of [
    [105, 236.5],
    [236.5, 469.5],
  ]) {
    strip(g, m.road, 0, -0.37, 18, 0.76, a, b)
    for (const side of [-1, 1]) {
      strip(g, m.pavers, side * 7.3, 0.0725, 1.54, 0.125, a, b)
      strip(g, m.yellow, side * 6.45, 0.022, 0.128, 0.012, a, b)
      for (const h of [0.35, 0.67, 1.1]) strip(g, '#858899', side * 7.84, h, 0.09, 0.08, a, b)
    }
  }
  for (const side of [-1, 1]) {
    strip(g, m.kerb, side * 15.5, -0.46, 13, 1, 113.5, 177, -13.99 - yardDrop)
    strip(g, grass, side * 15.5, 0.057, 12, 0.034, 114, 176.6)
    for (let z = 105; z < 470; z += 2)
      box(g, '#444950', viaduct(z) + side * 7.84, deckY(z) + 0.63, z, 0.081, 1.12, 0.11)
    for (const { x, y, z, side: edge } of bridgeLights()) {
      if (edge !== side) continue
      stick(
        g,
        m.pole,
        V(x + side * 7.98, y + 0.13, z),
        V(x + side * 7.41, y + 7.15, z),
        0.116,
        0.083,
      )
      box(g, m.black, x + side * 7.38, y + 7.18, z, 0.49, 0.13, 0.84)
      box(g, m.lamp, x + side * 7.38, y + 7.106, z, 0.43, 0.045, 0.76)
    }
  }
  for (const mark of dashes) {
    if (!mark.bridge) continue
    const len = 1.19 * Math.cos(mark.yaw)
    strip(g, m.ivory, 0, 0.023, 0.131, 0.014, mark.z - len, mark.z + len)
  }
  // Reflective chevron plates at the outside of each bend.
  const arrow = basic('#ffffff', {
    map: tex(128, 156, (c, w, h) => {
      c.fillStyle = '#fff4d8'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#c62823'
      c.beginPath()
      for (const [x, y] of [
        [6, 5],
        [68, 5],
        [122, 78],
        [68, 151],
        [6, 151],
        [61, 78],
      ])
        c.lineTo(x, y)
      c.fill()
    }),
  })
  for (const side of [-1, 1]) {
    for (const z of side > 0 ? [141, 149, 157] : [191, 199, 207]) {
      const post = group(g, viaduct(z) + side * 7.85, deckY(z), z)
      box(post, m.iron, 0, 1.07, 0, 0.063, 1.89, 0.059)
      const face = group(post, 0, 1.86, 0)
      face.rotation.y = Math.PI + side * 0.34
      box(face, m.iron, 0, 0, 0.044, 0.8, 1, 0.043)
      plane(face, arrow, 0, 0, 0.067, 0.777, 0.98, 0).rotation.z = side > 0 ? 0 : Math.PI
    }
  }
  bake(g)
}
