import { damp } from './sim.js'
import * as T from 'three'
import {
  V,
  mesh,
  group,
  box,
  ball,
  ring,
  cyl,
  shadow,
  bake,
  stick,
  basic,
  plane,
  tex,
} from './art.js'
import { finish as m, lampLens } from './materials.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
// Sections traced in the reference atlas from the roof to the floor pan.
// Each cross section sweeps a rounded shoulder into the front/rear projections.
function coach() {
  const coords = [],
    uv = [],
    ix = []
  const slices = [
    [26, 490, 1110, 0.665],
    [32, 447, 1146, 0.755],
    [47, 393, 1161, 0.84],
    [65, 350, 1171, 0.88],
    [94, 310, 1180, 0.92],
    [128, 264, 1188, 0.95],
    [167, 219, 1195, 0.967],
    [222, 162, 1204, 0.986],
    [251, 128, 1209, 0.993],
    [269, 103, 1212, 0.998],
    [310, 83, 1213, 1],
    [374, 65, 1214, 1],
    [402, 56, 1214, 1],
    [447, 53, 1216, 1],
    [475, 58, 1216, 0.982],
    [494, 98, 1184, 0.951],
  ]
  const rows = []
  for (let [y, a, b, r] of slices) {
    const row = [],
      pts = []
    for (let k = 0; k < 4; k++) {
      const back = k >= 2,
        side = k === 0 || k === 3 ? 1 : -1
      for (let n = 0; n <= 4; n++) {
        const t = (-(k * 4 + n) * Math.PI) / 8
        const x = (r - 0.14) * side + 0.14 * Math.cos(t)
        const z = (back ? b - 29 : a + 29) + Math.sin(t) * 29
        pts.push({ x, z })
      }
    }
    rows.push({ pts, y })
  }
  function point({ x, z }, y, face) {
    coords.push(x, (560 - y) * 0.00455, (z - 636) * 0.00469)
    const back = face === 3
    if (face % 2)
      uv.push(
        ((back ? 934 : 322) + x * (back ? 235 : -231)) / 1254,
        1 - (597 + (y - 26) * 1.106) / 1254,
      )
    else uv.push(z / 1254, 1 - y / 1254)
    return coords.length / 3 - 1
  }
  for (let j = 1; j < rows.length; j++)
    for (let k = 0; k < 20; k++) {
      const f = Math.floor((k + 2) / 5) % 4,
        l = (k + 1) % 20,
        a = rows[j - 1],
        b = rows[j]
      let n = point(a.pts[k], a.y, f)
      point(b.pts[k], b.y, f)
      point(b.pts[l], b.y, f)
      point(a.pts[l], a.y, f)
      ix.push(n, n + 1, n + 2, n, n + 2, n + 3)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}
const dark = '#22212a',
  chrome = '#999b9d'
export function minibus(root, id) {
  const van = group(root),
    body = group(van),
    trim = group(body),
    wheels = []
  const paint = m.quantum.clone()
  paint.side = T.FrontSide
  mesh(body, coach(), paint, 0, 0, 0)
  mesh(trim, new RoundedBoxGeometry(1.475, 0.064, 3.19, 2, 0.03), '#f3f1eb', 0, 2.41, 0.73)
  for (let k = -3; k <= 3; k++) box(trim, '#d7d6d2', k * 0.16, 2.443, 0.72, 0.026, 0.011, 2.8)
  box(trim, dark, 0, 0.335, 0, 1.81, 0.165, 4.87)
  for (let s of [-1, 1]) {
    for (let z of [-1.515, 1.665]) {
      const tyre = group(van, s * 0.955, 0.363, z)
      let outer = cyl(tyre, dark, 0, 0, 0, 0.356, 0.221, 0.356, 28)
      outer.rotation.z = Math.PI / 2
      ring(tyre, '#19171d', s * 0.089, 0, 0, 0.316, 0.047, 28).rotation.y = Math.PI / 2
      cyl(tyre, chrome, 0.115 * s, 0, 0, 0.22, 0.025, 0.22, 24).rotation.z = Math.PI / 2
      ring(tyre, '#ebe3d9', 0.134 * s, 0, 0, 0.213, 0.011, 24).rotation.y = Math.PI / 2
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI) / 7
        cyl(
          tyre,
          dark,
          0.131 * s,
          0.165 * Math.cos(a),
          0.165 * Math.sin(a),
          0.024,
          0.008,
          0.024,
          6,
        ).rotation.z = Math.PI / 2
      }
      cyl(tyre, '#69646a', s * 0.147, 0, 0, 0.094, 0.054, 0.082, 16).rotation.z = Math.PI / 2
      bake(tyre)
      wheels.push(tyre)
    }
    mesh(trim, new RoundedBoxGeometry(0.21, 0.286, 0.167, 2, 0.058), dark, 1.18 * s, 1.47, -1.98)
    stick(trim, dark, V(0.924 * s, 1.36, -2.11), V(1.18 * s, 1.41, -1.978), 0.047)
    box(trim, '#e5e3db', s * 0.99, 1.44, 0.4, 0.016, 0.54, 0.023)
  }
  const brake = lampLens(true),
    lamps = lampLens(false)
  for (let s of [-1, 1]) {
    mesh(trim, new RoundedBoxGeometry(0.118, 0.31, 0.054, 1, 0.022), brake, 0.91 * s, 0.932, 2.705)
    mesh(trim, new RoundedBoxGeometry(0.281, 0.134, 0.076, 1, 0.03), lamps, 0.72 * s, 0.957, -2.683)
  }
  const reg = tex(256, 66, (c) => {
    c.fillStyle = '#eee5d1'
    c.fillRect(0, 0, 256, 66)
    c.fillStyle = '#182035'
    c.font = 'bold 44px sans-serif'
    c.fillText('JT 02 ' + (54 + id) + ' GP', 6, 50, 242)
  })
  plane(body, reg, 0, 0.755, 2.735, 0.59, 0.143, 0)
  bake(trim)
  const shade = shadow(van, 0, 0.016, 0, 3.8, 8.8)
  shade.material = shade.material.clone()
  const finishes = new Set()
  // A cached street shadow can lag a fast van by a metre on Fast. Keep
  // casting onto the road, but never project the old silhouette onto the van.
  van.traverse((o) => {
    if (!o.isMesh || o === shade) return
    o.receiveShadow = false
    o.material.transparent = true
    o.renderOrder = -2
    finishes.add(o.material)
  })
  let opacity = 1,
    pedal = 0
  return (a, night, dt) => {
    const { x, z, yaw, wheel, roll, clearance = 1 } = a.pose ?? a
    van.position.set(x, 0.014, z)
    van.rotation.y = -yaw
    const target = 0.045 + 0.955 * clearance
    opacity = damp(opacity, target, target < opacity ? 36 : 14, dt)
    if (opacity > 0.999 && target === 1) opacity = 1
    for (const mat of finishes) mat.opacity = opacity
    shade.material.opacity = 0.63 * opacity
    // Ease brake pulses into the body pitch and light output together.
    pedal = damp(pedal, a.brake ? 1 : 0, a.brake ? 19 : 10, dt)
    body.rotation.z = roll * 0.24
    body.rotation.x = -0.004 * pedal + (1 - pedal) * 0.001 * Math.sin(wheel)
    for (const w of wheels) w.rotation.x = -wheel
    brake.emissiveIntensity = 2.81 * pedal + (1 - pedal) * (night ? 0.93 : 0.05)
    lamps.emissiveIntensity = night ? 1.82 : 0.013
  }
}
