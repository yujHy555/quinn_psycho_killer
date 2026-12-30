import { visibility } from './visibility.js'
import { artwork, wiring } from './streetArt.js'
import { garden } from './garden.js'
import { urban } from './publicSpace.js'
import { avenue } from './avenue.js'
import { textile } from './finishes.js'
import { surfaces, rig, stripe, paving, robot, signals } from './street.js'
import { fixtureMaterials, divider, wheelie, balcony } from './fixtures.js'
import { fountain } from './spray.js'
import { wash, fans } from './wind.js'
import { mandela } from './span.js'
import * as T from 'three'
import {
  V,
  group,
  plane,
  put,
  box,
  stick,
  ball,
  cyl,
  pipe,
  ring,
  mesh,
  basic,
  tex,
  material,
  shadow,
  bake,
  glow,
} from './art.js'
import { finish as m, lampLens } from './materials.js'
import { plank } from './timber.js'
import { X, Z, columns, rows, asphalt, viaduct, pits } from './layout.js'
import { makeBridge, cord } from './bridge.js'
import { minibus } from './taxi.js'
import { light } from './traffic.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const iron = '#363338',
  pale = '#e3ceae',
  cream = '#e5ded0'
function batch(root, visible) {
  // Flatten static transforms, share a GPU buffer for each repeated mesh.
  const by = new Map(),
    inv = new T.Matrix4(),
    solids = []
  root.updateWorldMatrix(true, true)
  inv.copy(root.matrixWorld).invert()
  root.traverse((o) => {
    if (o.isMesh && !o.material.transparent) {
      const key =
        o.geometry.id +
        ':' +
        (!o.material.map && o.material.isMeshLambertMaterial ? 'flat' : o.material.id)
      if (!by.has(key)) by.set(key, [])
      by.get(key).push(o)
    }
  })
  const shared = new T.MeshStandardMaterial({ roughness: 0.76 })
  for (let [key, arr] of by) {
    if (arr.length < 5) continue
    const first = arr[0],
      flat = key.endsWith('flat')
    const b = new T.InstancedMesh(first.geometry, flat ? shared : first.material, arr.length)
    arr.forEach((o, i) => {
      b.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
      if (flat) b.setColorAt(i, o.material.color)
      o.removeFromParent()
    })
    b.receiveShadow = true
    b.castShadow = first.castShadow
    solids.push(b)
  }
  bake(root)
  // Discard authoring groups left behind by batching. Animated meshes
  // and transparent panes still live in their original hierarchy.
  const trim = (o) => {
    for (const b of o.children.slice())
      if (b.isGroup) {
        trim(b)
        if (!b.children.length) b.removeFromParent()
      }
  }
  trim(root)
  if (solids.length) root.add(...solids)
  if (visible) for (const mesh of solids) visible.register(mesh)
  return root
}
export const label = (str, bg = '#145042', fg = '#fff5df', font = 'bold 67px sans-serif') =>
  new T.MeshLambertMaterial({
    map: tex(512, 108, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, 512, 108)
      c.strokeStyle = fg
      c.lineWidth = 4
      c.strokeRect(6, 6, 500, 96)
      c.fillStyle = fg
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = font
      c.fillText(str, 256, 58, 465)
      for (let i = 0; i < 2200; i++) {
        c.fillStyle = i % 2 ? '#fff2' : '#2316142b'
        c.fillRect((i * 1123.39) % 512, Math.sin(i * 45.2) * 54 + 54, i % 7, 2)
      }
    }),
  })
const steel = '#71717a'
function house(root, b) {
  const g = group(root, b.x, 0, b.z),
    { w, d, top: h, sign: s, style: k } = b
  g.rotation.y = s < 0 ? Math.PI : 0
  const z = d / 2
  const brick = k !== 3 && k !== 1 && !b.office
  box(g, brick ? m.brick : m.plaster, 0, h / 2 - 0.1, 0, w, h - 0.2, d)
  box(g, m.pavers, 0, h - 0.098, 0, w + 0.2, 0.195, d + 0.2)
  for (let [y, r, t, col] of [
    [h - 0.34, 0.15, 0.22, pale],
    [h - 0.52, 0.14, 0.15, cream],
    [3.66, 0.17, 0.21, m.plaster],
  ]) {
    box(g, col, 0, y, 0, w + t, r, d + t)
  }
  if (brick)
    for (let i = -w / 2 + 0.4; i < w / 2; i += 0.84)
      box(g, pale, i, h - 0.71, z + 0.056, 0.215, 0.25, 0.16)
  for (let side = 0; side < 4; side++) {
    let wall = group(g)
    wall.rotation.y = (side * Math.PI) / 2
    const width = side % 2 ? d : w,
      edge = side % 2 ? w / 2 : z
    const n = Math.max(4, Math.round(width / 3.5)),
      pitch = width / n
    if (b.office) {
      // Strip glazing set behind projecting fins and individual concrete spandrels.
      const w = width / 8
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * w
        box(
          wall,
          i % 4 === 0 ? m.plaster : m.beam,
          x,
          h / 2 + 1.79,
          edge + 0.242,
          i % 4 === 0 ? 0.48 : 0.072,
          h - 3.72,
          0.44,
        )
      }
      for (let floor = 1; floor < Math.round(h / 3.3); floor++) {
        const y = floor * 3.3 + 1.952
        box(wall, m.plaster, 0, y - 1.53, edge + 0.205, width, 0.557, 0.597)
        box(wall, m.beam, 0, y - 1.195, edge + 0.246, width, 0.088, 0.551)
        for (let i = 0; i < 8; i++) {
          const x = (i - 3.5) * w
          plane(
            wall,
            m.glass[(floor * 29 + i * 7 + side * 13 + Math.abs(Math.floor(b.x))) % 5],
            x,
            y,
            edge + 0.061,
            w - 0.01,
            2.438,
            0,
          )
          box(wall, iron, x, y + 0.51, edge + 0.084, w, 0.042, 0.073)
        }
      }
      if (side !== 0)
        for (let i = 0; i < 8; i++)
          plane(wall, m.glass[i % 5], (i - 3.5) * w, 1.86, edge + 0.05, w - 0.09, 3.37, 0)
      continue
    }
    const tag = Math.abs(Math.floor(17 * b.x + 29 * b.z)) + side
    const painted = side % 2 === 1 && (side === 1 || tag % 3 === 0)
    if (painted) wiring(wall, m, width, h, edge, tag)
    for (let f = 0; f < Math.round(h / 3.3); f++) {
      if (painted && f === 0) continue
      const y = f * 3.3 + 1.88
      if (side === 0 && f === 0) continue
      if (side === 0 && f > 0 && !b.escape) {
        const sill = f * 3.3 + 0.15
        plane(
          wall,
          m.windows[(f + k) % m.windows.length],
          0,
          sill + 1.244,
          edge + 0.039,
          1.52,
          2.451,
          0,
        )
        for (let q of [-1, 1]) {
          box(wall, m.beam, 0.794 * q, sill + 1.237, edge + 0.064, 0.092, 2.481, 0.127)
          box(wall, m.beam, 0.034 * q, sill + 1.22, edge + 0.073, 0.04, 2.411, 0.09)
        }
        box(wall, m.plaster, 0, sill + 2.52, edge + 0.037, 1.932, 0.172, 0.158)
        box(wall, m.gold, 0.104, sill + 0.98, edge + 0.144, 0.036, 0.214, 0.048)
      }
      for (let j = 0; j < n; j++) {
        const x = (j + 0.5 - n / 2) * pitch,
          wide = brick ? 1.49 : 2.47
        if (side === 0 && !b.escape && Math.abs(x) < 2.82) continue
        if (side === 0 && Math.abs(x + 3.28) < 1.48) continue
        const room =
          Math.abs(Math.floor(Math.sin(j * 3 + f * 7 + b.x * 77 + side + k) * 3387)) %
          m.windows.length
        if (side === 0 || side === 2) {
          for (let q of [-1, 1])
            box(
              wall,
              k === 2 ? m.beam : m.plaster,
              x + q * (wide / 2 + 0.073),
              y,
              edge + 0.083,
              0.155,
              2.1,
              0.205,
            )
          if ((k === 1 || k === 4) && f > 0)
            box(
              wall,
              k === 1 ? '#7c9c8b' : '#b5a394',
              x,
              y - 1.355,
              edge + 0.165,
              pitch - 0.015,
              0.49,
              0.31,
            )
          if (k === 3) box(wall, '#938679', x - pitch * 0.5, y, edge + 0.142, 0.24, 3.29, 0.324)
        }
        plane(wall, m.windows[room], x, y, edge + 0.025, wide, 2.07, 0)
        for (let t of [-1, 1])
          box(
            wall,
            t < 0 ? cream : pale,
            x,
            y + 1.06 * t,
            edge + 0.07,
            wide + 0.24,
            t < 0 ? 0.115 : 0.205,
            0.17,
          )
        if (!brick) box(wall, cream, x, y, edge + 0.063, 0.06, 2.06, 0.08)
        if (f === 0)
          for (let i = -3; i < 4; i++)
            box(wall, iron, x + i * 0.16, y, edge + 0.1, 0.029, 2.16, 0.03)
      }
    }
    if (side % 2 === 0)
      for (let sign of [-1, 1]) {
        let x = sign * (width / 2 - 0.34)
        cyl(wall, iron, x, h / 2, edge + 0.08, 0.056, h)
        for (let i = 1; i < h; i += 2.7) cyl(wall, steel, x, i, edge + 0.08, 0.075, 0.09)
      }
  }
  if (k === 1 || k === 3 || k === 4)
    for (let t of [-1, 1]) {
      box(g, m.plaster, t * (w / 2 - 0.37), h / 2, z + 0.083, 0.49, h, 0.264)
      box(g, m.beam, t * (w / 2 - 0.37), h / 2, z + 0.23, 0.083, h, 0.042)
    }
  // The service pier holds ducts and air-conditioning, leaving each entrance open.
  box(g, m.plaster, -3.28, 1.8, z + 0.029, 1.55, 3.31, 0.09)
  if (!b.office && !b.escape) {
    // Put the front stencil on the blank masonry pier above the condenser.
    plane(
      g,
      m.murals[Math.abs(Math.floor(b.x * 0.7 + b.z)) % 6],
      -3.28,
      2.349,
      z + 0.089,
      1.43,
      0.962,
      0,
    )
  }
  const under = !b.office && !b.escape
  if (under)
    for (let side of [-1, 1]) box(g, m.beam, 1.778 * side, 1.684, z + 0.117, 0.32, 3.08, 0.234)
  const windows = under
    ? [
        [-w / 2 + 0.39, -4.12],
        [-1.62, 1.62],
        [1.95, w / 2 - 0.39],
      ]
    : [
        [-w / 2 + 0.39, -4.12],
        [-2.43, w / 2 - 0.39],
      ]
  for (let [left, right] of windows) {
    const shops = Math.max(1, Math.round((right - left) / 4.54))
    const span = (right - left) / shops
    for (let i = 0; i < shops; i++) {
      const x = left + (i + 0.5) * span,
        ww = span - 0.13
      const seed =
        Math.abs(Math.floor(b.x * 7 + b.z * 3)) + i * 11 + (left < -3 ? 0 : left < 0 ? 5 : 14)
      const timber = ['#224339', '#584233', '#22272a', '#673c26', '#53636d'][seed % 5]
      const entry = x + ww * 0.5 - 0.61
      // A recessed, glazed door with transom, brass pull and display windows.
      plane(g, m.shops[seed % m.shops.length], x - 0.55, 1.49, z + 0.051, ww - 1.12, 2.66, 0)
      plane(g, m.windows[seed % m.windows.length], entry, 1.446, z + 0.054, 1.08, 2.55, 0)
      for (let a of [x - ww * 0.5, entry - 0.55, entry + 0.55])
        box(g, timber, a, 1.55, z + 0.134, 0.098, 2.8, 0.193)
      box(g, timber, x, 2.41, z + 0.148, ww, 0.113, 0.162)
      box(g, timber, x - 0.55, 0.34, z + 0.147, ww - 1.16, 0.38, 0.19)

      box(g, m.gold, entry - 0.349, 1.21, z + 0.199, 0.036, 0.47, 0.058)
      if (ww > 3.55) box(g, timber, x - 0.55, 1.46, z + 0.078, 0.055, 2.38, 0.075)
      const height = under && Math.abs(x) < 2 ? 2.99 : 3.088
      box(g, timber, x, height, z + 0.083, ww, height < 3 ? 0.457 : 0.634, 0.166)
      plane(
        g,
        m.signs[seed % m.signs.length],
        x,
        height,
        z + 0.168,
        ww - 0.08,
        height < 3 ? 0.401 : 0.539,
        0,
      )
      if (!b.escape && Math.abs(x) > 4.6) box(g, timber, x, 3.41, z + 0.24, ww, 0.15, 0.51)
    }
  }
  if ((b.z === -20.7 && b.x < -88) || (b.z === 20.7 && b.x > -60 && b.x < -38)) {
    const x = 5.9
    box(g, m.beam, x, 5.31, z + 0.327, 5.55, 2.77, 0.284)
    plane(g, m.ads[b.z < 0 ? 0 : 1], x, 5.31, z + 0.489, 5.41, 2.6, 0)
    for (let i of [-1, 1]) box(g, iron, x + 2.22 * i, 5.29, z + 0.13, 0.11, 3.17, 0.36)
  }
}
function ramp(root, r, i) {
  const g = group(root, r.x, r.base, r.z),
    L = r.len,
    w = r.width
  g.rotation.y = Math.atan2(-r.dx, -r.dz)
  const count = Math.round(L / 0.345),
    height = (u) => r.rise * (0.37 * u + 0.63 * u * u)
  for (let j = 0; j < count; j++) {
    let a = height(j / count),
      b = height((j + 1) / count),
      z = L * (0.5 - (j + 0.5) / count)
    plank(
      g,
      0,
      (a + b) * 0.5 - 0.056,
      z,
      w,
      0.12,
      Math.hypot(L / count, b - a) - 0.012,
      17 * i + j,
    ).rotation.x = Math.atan2(b - a, L / count)
    for (let s of [-1, 1])
      cyl(g, iron, s * (w / 2 - 0.124), (a + b) * 0.5 + 0.009, z, 0.026, 0.013, 0.029, 7)
  }
  // Two curved stringers, shoe plates and through-bolted cross frames.
  const seat = (t) => height(t) - 0.172
  const beam = (x, a, h, b, k, size = 0.114) => {
    const o = box(g, m.iron, x, (h + k) * 0.5, (a + b) * 0.5, 0.121, size, Math.hypot(b - a, k - h))
    o.rotation.x = -Math.atan2(k - h, b - a)
  }
  for (let s of [-1, 1]) {
    const x = s * (w * 0.5 - 0.154)
    let prev
    for (let j = 0; j <= 10; j++) {
      const f = 0.185 + (0.797 * j) / 10,
        h = seat(f),
        z = L * (0.5 - f)
      if (prev) beam(x, prev.z, prev.h, z, h)
      prev = { z, h }
      if (j % 2 || h < 0.18) continue
      box(g, m.iron, x, h * 0.5, z, 0.126, h, 0.126)
      box(g, m.aluminium, x, 0.027, z, 0.29, 0.054, 0.32)
      if (j >= 6) beam(x - s * 0.124, z + L * 0.1594, 0.071, z, h - 0.065, 0.084)
      for (let y of [h - 0.074, 0.076])
        cyl(g, m.aluminium, x + s * 0.068, y, z, 0.032, 0.019, 0.032, 6).rotation.z = Math.PI / 2
      if (s === 1) {
        box(g, m.iron, 0, h - 0.06, z, w - 0.43, 0.091, 0.106)
        if (j === 10)
          for (let d of [-1, 1]) {
            const half = (w - 0.49) * 0.5
            box(
              g,
              m.iron,
              d * half * 0.5,
              h * 0.5,
              z - 0.105,
              Math.hypot(half, h - 0.18),
              0.091,
              0.088,
            ).rotation.z = d * Math.atan2(h - 0.18, half)
          }
      }
    }
    box(g, m.iron, x, 0.048, -L * 0.161, 0.13, 0.096, L * 0.676)
  }
}
function roads(g, city) {
  const slab = new T.PlaneGeometry(309, 227, 148, 110).rotateX(-Math.PI / 2),
    p = slab.attributes.position,
    uv = slab.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    p.setY(i, asphalt(x, z))
    uv.setXY(i, x / 6.34, z / 6.34)
  }
  slab.computeVertexNormals()
  mesh(g, slab, m.road, 0, 0, 0).castShadow = false
  for (let a of pits) {
    const geo = new T.CircleGeometry(1, 48, 0, Math.PI * 2).rotateX(-Math.PI / 2),
      pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      let x = a.x + pos.getX(i) * a.w * (0.94 + 0.095 * Math.sin(i * 17)),
        z = a.z + pos.getZ(i) * a.d * (0.94 + 0.071 * Math.cos(i * 3))
      pos.setXYZ(i, x, i === 0 ? -0.079 : 0.028, z)
    }
    mesh(g, geo, m.patch, 0, 0, 0)
  }
  for (let b of city.blocks) paving(g, b)
  for (let ew of [0, 1])
    for (let a of ew ? Z : X) {
      const limits = ew ? X : Z
      for (let j = 0; j < 2; j++) {
        let lo = limits[j] + 9,
          hi = limits[j + 1] - 9
        for (let i = lo + 2; i < hi - 1; i += 5) {
          if (!ew && city.medians.some((t) => t.x === a && Math.abs(t.z - i) < 12.83)) continue
          stripe(g, ew, a, 0, i, 0.116, 2.27, m.ivory)
        }
        for (let s of [-1, 1]) {
          stripe(g, ew, a, s * 5.51, (lo + hi) / 2, 0.115, hi - lo, m.yellow)
          for (let k = -5; k <= 5; k++)
            stripe(g, ew, a, k * 0.94, s === 1 ? hi + 1.59 : lo - 1.59, 0.493, 2.5, m.ivory)
        }
      }
    }
}
let tankGeometry
function fixture(root, r) {
  let g = group(root, r.x, r.base, r.z),
    h = r.top - r.base
  if (r.sign < 0) g.rotation.y = Math.PI
  switch (r.kind) {
    case 'balcony':
      balcony(g, r)
      break
    case 'ac':
    case 'cooler':
      box(g, r.white ? m.white : m.zinc, 0, h * 0.5, 0, r.w, h, r.d)
      for (let k of [-1, 1])
        plane(g, m.fan, k * r.w * 0.248, h / 2, r.d * 0.5 + 0.006, r.w * 0.48, h * 0.963, 0)
      for (let s of [-1, 1]) box(g, iron, s * r.w * 0.37, -0.054, 0, 0.083, 0.108, r.d)
      break
    case 'lamp':
      if (r.across) g.rotation.y += Math.PI / 2
      cyl(g, m.pole, 0, 3, 0, 0.092, 6, 0.057, 20)
      for (let y of [0.67, 0.88, 2.13, 5.78]) {
        cyl(g, m.aluminium, 0, y, 0, 0.108 - y * 0.005, 0.047, 0.108 - y * 0.005, 24)
        box(g, m.black, 0, y, 0.103 - y * 0.005, 0.042, 0.055, 0.025)
        cyl(g, m.aluminium, 0, y, 0.127 - y * 0.005, 0.016, 0.018, 0.016, 6).rotation.x = 1.57
      }
      cyl(g, m.pole, 0, 0.059, 0, 0.217, 0.111, 0.193, 20)
      for (let i = 0; i < 4; i++)
        cyl(
          g,
          m.aluminium,
          0.176 * Math.sin(i * 1.57),
          0.119,
          0.176 * Math.cos(i * 1.57),
          0.019,
          0.037,
          0.019,
          6,
        )

      cyl(g, m.poster, 0, 1.4, 0, 0.093, 1.12, 0.087, 14)
      cyl(g, iron, 0, 0.32, 0, 0.171, 0.65, 0.138)
      pipe(
        g,
        m.aluminium,
        [V(0, 5.98, 0), V(0.21, 6.43, 0), V(0.88, 6.82, 0), V(2.38, 7.1, 0)],
        0.06,
        10,
      )
      ball(g, iron, 2.44, 7.1, 0, 0.47, 0.122, 0.215)
      const seal = ring(g, m.aluminium, 2.44, 7.065, 0, 0.19, 0.017, 22)
      seal.rotation.x = Math.PI / 2
      seal.scale.x = 2.16
      ball(g, m.lamp, 2.44, 7.04, 0, 0.415, 0.129, 0.191, 2)
      break
    case 'pin':
      cyl(g, iron, 0, h / 2, 0, 0.06, h)
      break
    case 'robot':
      robot(g, r)
      break

    case 'tank': {
      const pts = [
        [0.01, 0],
        [0.94, 0],
        [1, 0.12],
      ]
      for (let i = 0; i < 6; i++) {
        let h = 0.155 + i * 0.31
        pts.push([0.97, h], [1.009, h + 0.06], [1.01, h + 0.262], [0.966, h + 0.299])
      }
      pts.push([0.96, 2.06], [0.83, 2.17], [0.45, 2.24], [0.42, 2.35], [0.01, 2.35])
      tankGeometry ??= new T.LatheGeometry(
        pts.map((p) => new T.Vector2(...p)),
        24,
      )
      mesh(g, tankGeometry, m.tank, 0, 0, 0)
      pipe(
        g,
        steel,
        [V(0.91, 1.8, 0), V(1.12, 1.8, 0), V(1.14, 0.12, 0), V(1.52, 0.08, 0)],
        0.035,
        12,
      )
      break
    }
    case 'cover':
      cyl(g, m.beam, 0, 0.028, 0, 0.37, 0.016, 0.37, 24)
      for (let i = 1; i < 6; i++) ring(g, iron, 0, 0.044, 0, i * 0.058, 0.009, 24).rotation.x = 1.57
      break
    default:
      rig(g, r)
      break
  }
}
function assets() {
  artwork(m)
  m.skyline = ['#cad2cb', '#e6b691', '#c18778', '#c7a6ac', '#a5a7ae', '#eecea8'].map((color) => {
    const material = m.distant.clone()
    material.color.set(color)
    return material
  })
  m.windows.push(
    ...[0, 1, 0, 1].map((i, j) => {
      const mat = m.windows[i].clone()
      mat.color.set(['#b48d74', '#7b98ab', '#c3a79a', '#c6ccd6'][j])
      return mat
    }),
  )
  m.glass = Array.from(
    { length: 5 },
    (_, j) =>
      new T.MeshStandardMaterial({
        map: tex(192, 192, (c) => {
          const grad = c.createLinearGradient(0, 0, 32, 192)
          grad.addColorStop(0, ['#376375', '#628996', '#355065', '#827773', '#728898'][j])
          grad.addColorStop(1, '#243140')
          c.fillStyle = grad
          c.fillRect(0, 0, 192, 192)
          c.fillStyle = '#13212e77'
          for (let i = 0; i < 8; i++) c.fillRect(i * 25, 105 + 45 * Math.sin(j + i), 26, 190)
          c.fillStyle = '#ffebbf33'
          for (let i = 0; i < 3; i++) c.fillRect(9 + 67 * i, 16, 41, 4)
          if (j === 1 || j === 3)
            for (let i = 0; i < (j === 1 ? 7 : 18); i++) c.fillRect(0, i * 6, 192, 3)
        }),
        roughness: 0.18,
        metalness: 0.38,
      }),
  )
  m.shops = [
    m.shop,
    ...['#f2ceae', '#98c2bd', '#dec2b2', '#baa498'].map((col) => {
      const mat = m.shop.clone()
      mat.color.set(col)
      return mat
    }),
  ]
  m.ads = ['BRAAM   •   RADIO', 'JOZI   ROAST'].map((text, i) =>
    basic('#fff', {
      map: tex(768, 360, (c) => {
        c.fillStyle = i ? '#4b2026' : '#112952'
        c.fillRect(0, 0, 768, 360)
        c.fillStyle = i ? '#ffa53d' : '#41e1c1'
        c.beginPath()
        c.arc(580, 177, 153, 0, 6.29)
        c.fill()
        c.fillStyle = '#191b2c'
        for (let j = 0; j < 33; j++) c.fillRect(j * 24, 292 - Math.sin(j * 53) * 43, 22, 180)
        c.fillRect(598, 55, 13, 233)
        c.fillRect(575, 88, 60, 39)
        c.fillRect(603, 23, 4, 60)
        c.fillStyle = '#fff9d8'
        c.font = '900 96px sans-serif'
        c.fillText(text, 42, 158, 474)
        c.fillStyle = i ? '#ffc467' : '#ffbf62'
        c.font = 'bold 46px sans-serif'
        c.fillText(i ? 'COFFEE  06 – 18' : '94.6  FM   /   LIVE', 43, 218)
        for (let j = 0; j < 360; j += 5) {
          c.fillStyle = '#18233733'
          c.fillRect(0, j, 768, 1)
        }
      }),
    }),
  )
  m.signs = [
    'KOTA CORNER',
    'BRAAM BIKES',
    'SUPERETTE',
    'CITY PRESS',
    'JOBURG RADIO',
    'FRESH FRUIT',
    'DE KORTE DELI',
    'VINYL & CO.',
    'SUNDAY CUTS',
    'MELLE PHARMACY',
    'SNEAKER LAB',
    'JUTA BOOKS',
    'CORNER CAFÉ',
    'JOZI OPTICS',
    'SIMBA TAILORS',
    'THE RUSK BOX',
    'ASA FLORIST',
    'QUINN CYCLES',
    'RANK TYRES',
    'THE BREAD HOUSE',
    'KASI PRINT',
    'BRAAM GALLERY',
    'SOWETO BEATS',
    'NIGHT OWL',
    'THE SPICE SHOP',
    'VUKA COFFEE',
    'MURAL STUDIO',
    'RANK RECORDS',
    'SWEET TOOTH',
    'KEYS & LOCKS',
    'EGOLI FOTO',
    'DE BEER ARTS',
    'SUNDAE',
    'PEPPER & SALT',
    'URBAN PAWS',
    'MY KITCHEN',
  ].map((s, i) =>
    label(
      s,
      [
        '#603729',
        '#164841',
        '#a73429',
        '#373e4a',
        '#ffbc33',
        '#f7e8cf',
        '#251b28',
        '#276282',
        '#98335d',
      ][i % 9],
      i % 9 === 4 || i % 9 === 5 ? '#26283d' : i % 3 ? '#fff6df' : '#ffd585',
      [
        'bold 67px sans-serif',
        'italic 800 74px serif',
        'bold 77px monospace',
        '900 70px sans-serif',
        'bold 78px serif',
      ][i % 5],
    ),
  )
  for (let i = 0; i < 4; i++) {
    const map = tex(512, 480, (c) => {
      c.fillStyle = '#241e23'
      c.fillRect(0, 0, 512, 480)
      const accent = ['#df7533', '#ffcb50', '#6eeeda', '#f7668e'][i]
      for (let j = 0; j < 3; j++) {
        const y = 173 + j * 97
        c.fillStyle = '#c8af80'
        c.fillRect(0, y, 512, 7)
        for (let k = 0; k < 22; k++) {
          const x = 3 + k * 23,
            h = 23 + 33 * Math.sin(81 * k + 23 * j) ** 2
          c.fillStyle = ['#87624d', '#d3baa2', accent, '#78433c', '#5a8882'][(k * 3 + j) % 5]
          if (i === 1) {
            c.beginPath()
            c.ellipse(x, y - 16, 13, 16, 0, 0, 7)
            c.fill()
          } else c.fillRect(x, y - h, 18, h)
          c.fillStyle = '#fafae67a'
          c.fillRect(x + 1, y - 21, 14, 6)
        }
      }
      c.fillStyle = '#66879d38'
      c.fillRect(0, 0, 512, 480)
      c.fillStyle = '#c8eaff26'
      c.beginPath()
      c.moveTo(0, 340)
      c.lineTo(157, 0)
      c.lineTo(271, 0)
      c.lineTo(65, 480)
      c.lineTo(0, 480)
      c.fill()
      c.font = 'bold 54px sans-serif'
      c.textAlign = 'center'
      c.fillStyle = accent
      c.shadowBlur = 18
      c.shadowColor = accent
      c.fillText(['OPEN', 'FRESH DAILY', 'ON AIR', 'WELCOME'][i], 256, 86)
    })
    m.shops.push(new T.MeshStandardMaterial({ map, roughness: 0.24, metalness: 0.32 }))
  }
  m.blinds = ['#346259', '#934532', '#385770'].map((col) =>
    textile(
      tex(512, 128, (c) => {
        c.fillStyle = '#dfcba8'
        c.fillRect(0, 0, 512, 128)
        c.fillStyle = col
        for (let j = 0; j < 16; j++) c.fillRect(j * 32, 0, 16, 128)
        for (let j = 0; j < 512; j += 3) {
          c.fillStyle = '#fff2'
          c.fillRect(j, 0, 1, 128)
          c.fillRect(0, j, 512, 1)
        }
      }),
    ),
  )
  m.tank = new T.MeshStandardMaterial({ map: m.zinc.map, color: '#363948', roughness: 0.47 })
  m.patch = new T.MeshStandardMaterial({ map: m.road.map, color: '#746359' })
  m.lamp = lampLens(false)
  m.chevron = label('❮  ❮  ❮  ❮', '#b03921')
  m.cord = cord()
}
function horizon(root) {
  // Street frontage across the playable perimeter. Keep the sightlines
  // down all six streets, and leave the full bridge envelope open.
  const curb = group(root)
  for (let side of [-1, 1]) {
    for (let seg of [0, 1]) {
      for (let j = 0; j < 4; j++) {
        let w = (X[seg + 1] - X[seg] - 16) / 4
        let x = X[seg] + 8 + w * (0.5 + j),
          z = side < 0 ? -111 : 114
        let h = 6.75 + Math.abs((j * 3 + seg * 5 + side * 7) % 7) * 3.3
        if (side > 0 && x < -99) continue
        backdrop(x, z, w - 0.4, h, side === 1 ? Math.PI : 0, j)
      }
      for (let j = 0; j < 3; j++) {
        let w = (Z[seg + 1] - Z[seg] - 16) / 3
        let x = side < 0 ? -145 : 140,
          z = Z[seg] + 8 + w * (0.5 + j)
        backdrop(x, z, w - 0.48, 10.05 + 3.3 * ((j * 2 + 1 + seg) % 5), (-side * Math.PI) / 2, j)
      }
    }
  }
  function backdrop(x, z, w, h, rot, index) {
    const b = group(curb, x, 0, z)
    b.rotation.y = rot
    const type = Math.abs(Math.round(x * 13 + z * 1.21)) % 6
    box(b, m.skyline[type], 0, h / 2, 0, w, h, 16)
    if (type % 2)
      for (let y = 5.82; y < h - 0.5; y += 3.35)
        box(b, type === 3 ? m.plaster : m.beam, 0, y, 8.066, w, 0.231, 0.36)
    else
      for (let i = -2; i <= 2; i++)
        box(b, m.plaster, (i * (w - 0.54)) / 4, h / 2 + 1.74, 8.05, 0.41, h - 3.5, 0.4)
    if (type > 2) box(b, m.beam, -w * 0.23, h + 0.73, 4, 3.9, 1.36, 3.78)
    box(b, m.tile, 0, h, 0, w + 0.25, 0.32, 16.2)
    box(b, m.brick, 0, 1.82, 7.93, w, 3.66, 0.24)
    for (let j = 0; j < 4; j++) {
      const a = w * ((j + 0.5) / 4 - 0.5)
      plane(b, m.shops[(type + j) % m.shops.length], a, 1.52, 8.068, w * 0.23, 2.83, 0)
      plane(
        b,
        m.signs[(index * 13 + type * 3 + j) % m.signs.length],
        a,
        3.22,
        8.075,
        w * 0.23,
        0.52,
        0,
      )
      if (j % 2)
        box(b, m.blinds[(index + j) % 3], a, 2.83, 8.81, w * 0.23, 0.11, 1.54).rotation.x = 0.19
    }
  }
  batch(curb)
  const ground = box(root, m.distant, 0, -15.7, 128, 790, 0.25, 890)
  ground.castShadow = false

  const g = group(root)
  for (let x = -12; x <= 12; x++)
    for (let z = -10; z <= 26; z++) {
      let a = x * 21 + 8,
        b = z * 21 + 7
      if (
        (b > 126 && b < 485 && Math.abs(a + 105) < 234) ||
        (Math.abs(a) < 163 && Math.abs(b) < 133) ||
        Math.abs(b) < 17 ||
        Math.abs(b - 90) < 16 ||
        Math.abs(b + 87) < 16 ||
        Math.abs(a) < 16 ||
        Math.abs(a - 117) < 17 ||
        Math.abs(a - viaduct(b)) < 26
      )
        continue
      const h = 12 + 16 * (Math.sin(x * 91.24 + z * 18.7) * 0.5 + 0.5)
      box(g, m.skyline[Math.abs(x + z * 5) % 6], a, h / 2 - 7, b, 20, h + 14, 20)
      box(g, '#918077', a, h, b, 20.45, 0.42, 20.45)
    }
  bake(g, false)
}
export function cityArt(scene, game, camera) {
  const city = game.city,
    root = group(scene),
    animated = []
  const visible = visibility(camera, game)
  animated.push(visible.update)
  assets()
  surfaces()
  fixtureMaterials()
  horizon(scene)
  animated.push(mandela(scene, game, visible))
  const streets = group(root)
  roads(streets, city)
  batch(streets)
  for (let b of city.blocks) {
    const g = group(root)
    for (let a of city.buildings)
      if (Math.abs(b.x - a.x) < b.w / 2 && Math.abs(b.z - a.z) < b.d / 2) house(g, a)
    if (g.children.length) batch(g, visible)
  }
  for (let sector of [-1, 1]) {
    let g = group(root)
    for (let r of city.props)
      if (r.kind !== 'barrier' && (r.x < 0 ? -1 : 1) === sector) fixture(g, r)
    batch(g, visible)
  }
  for (const r of city.props.filter((a) => a.kind === 'barrier')) {
    const edge = group(root),
      len = Math.max(r.w, r.d)
    edge.position.set(r.x, r.base, r.z)
    if (r.d > r.w) edge.rotation.y = Math.PI / 2
    const n = Math.ceil(len / 2)
    // Each section owns both levels of detail. Never disable the entire far fence.
    const chunks = []
    for (let start = 0; start < n; start += 10) {
      const end = Math.min(n, start + 10),
        c = (((start + end - n) / 2) * len) / n
      const part = group(edge),
        far = group(edge)
      for (let i = start; i < end; i++) {
        const q = ((i + 0.5 - n / 2) * len) / n
        divider(part, q, 0, len / n)
        divider(far, q, 0, len / n, true)
      }
      batch(part)
      batch(far)
      chunks.push({ part, far, c })
    }
    animated.push(() => {
      const x = game.p.x - r.x,
        z = game.p.z - r.z,
        long = r.d > r.w ? z : x
      for (const { part, far, c } of chunks) {
        const d = Math.hypot(long - c, r.d > r.w ? x : z)
        part.visible = d < (game.quality === 'Fast' ? 17 : game.quality === 'High' ? 34 : 25)
        far.visible = !part.visible
      }
    })
  }
  let j = 0
  for (let r of city.ramps) {
    let g = group(root)
    ramp(g, r, ++j)
    batch(g)
  }
  for (let b of game.bridges)
    animated.push(
      makeBridge(root, {
        bridge: b,
        get p() {
          return game.p
        },
      }),
    )
  const templates = {}
  for (let a of city.objects) {
    if (!templates[a.kind]) {
      const g = group(root)
      if (a.kind === 'bin') {
        const bin = group(g, 0, -0.58, 0)
        wheelie(bin, false)
      } else if (a.kind === 'divider') divider(g, 0, -0.56)
      else if (a.kind === 'box')
        mesh(g, new RoundedBoxGeometry(0.78, 0.78, 0.78, 1, 0.018), m.carton, 0, 0, 0)
      else if (a.kind === 'tyre') {
        const pts = [
          [0.222, -0.145],
          [0.329, -0.167],
          [0.38, -0.142],
          [0.395, -0.102],
          [0.395, 0.102],
          [0.38, 0.142],
          [0.329, 0.167],
          [0.222, 0.145],
          [0.222, -0.145],
        ]
        mesh(
          g,
          new T.LatheGeometry(
            pts.map((p) => new T.Vector2(...p)),
            32,
          ),
          '#242126',
          0,
          0,
          0,
        )
        for (let i = -2; i <= 2; i++)
          ring(g, '#151418', 0, 0.05 * i, 0, 0.393, 0.009, 32).rotation.x = 1.57
      } else {
        box(g, iron, 0, -0.314, 0, 0.47, 0.074, 0.47)
        cyl(g, '#ef541b', 0, 0.03, 0, 0.188, 0.65, 0.038, 20)
        cyl(g, cream, 0, 0.077, 0, 0.123, 0.16, 0.088, 20)
      }
      bake(g)
      templates[a.kind] = g
      g.removeFromParent()
    }
    const g = templates[a.kind].clone()
    root.add(g)
    const shade = shadow(root, a.x, a.y, a.z, a.kind === 'divider' ? 3.4 : 1.5, 1.45)
    animated.push(() => {
      g.position.copy(a.body.position)
      g.quaternion.copy(a.body.quaternion)
      g.visible =
        g.position.distanceToSquared(game.p) <
        (a.kind === 'divider' ? 128 : game.quality === 'Fast' ? 56 : 83) ** 2
      shade.visible = g.visible
      if (!g.visible) return
      const ground = game
        .nearby(a.x, a.z)
        .some(
          (b) =>
            b.kind === 'walk' && Math.abs(a.x - b.x) < b.w / 2 && Math.abs(a.z - b.z) < b.d / 2,
        )
        ? 0.15
        : asphalt(a.x, a.z)
      shade.visible = a.body.aabb.lowerBound.y - ground < 0.6
      shade.position.set(a.x, ground + 0.012, a.z)
      shade.rotation.order = 'YXZ'
      const v = V(1, 0, 0).applyQuaternion(g.quaternion)
      shade.rotation.y = -Math.atan2(v.z, v.x)
    })
  }
  animated.push(
    garden(root, game, camera),
    urban(root, game),
    avenue(root, game),
    signals(root, game),
    fans(root, game),
    fountain(root, game),
  )
  for (let r of city.lines) animated.push(wash(root, game, r))
  game.taxis.forEach((t, i) => {
    const show = minibus(root, i)
    animated.push(() => show(t, game.clock < 350 || game.clock > 1100))
  })
  return (dt) => {
    m.ads.forEach((a, i) => a.color.setScalar(0.95 + 0.18 * Math.cos(game.time * 2.1 + i)))
    for (let f of animated) f(dt)
  }
}
