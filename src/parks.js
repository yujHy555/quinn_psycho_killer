import { pennants } from './footways.js'
import { hillY, hillX } from './hill.js'
import * as T from 'three'
import { group, box, stick, cyl, mesh, tex, V, bake } from './art.js'
import { finish as m } from './materials.js'
import { deckY, viaduct } from './layout.js'
import { bridgeLights } from './descent.js'
import { clamp } from './sim.js'

// Surface-conforming light pools and a single point sprite batch for lenses.
// The bridge deck follows a vertical curve, so a flat light card would float.
export function lamps(scene, game) {
  const fixtures = group(scene),
    night = group(scene)
  const falloff = tex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [t, a] of [
      [0, 1],
      [0.2, 0.71],
      [0.5, 0.25],
      [0.85, 0.023],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const vertices = [],
    colors = [],
    uv = [],
    index = [],
    dots = []
  function pool(x, y, z, r, amp, bridge = false) {
    const yale = bridge === 'yale'
    const centre = yale ? hillX : viaduct
    const rows = bridge ? 20 : 1
    for (let j = 0; j <= rows; j++) {
      const at = z + r * (j / rows - 0.5) * 2
      const h = yale ? hillY(at) + 0.028 : bridge ? deckY(at) + 0.053 : y + 0.017
      for (const side of [-1, 1]) {
        const i = vertices.length / 3
        const end = bridge
          ? centre(at) + clamp(x - centre(z) + side * r, -6.53, 6.53)
          : x + side * r
        vertices.push(end, h, at)
        uv.push(
          bridge ? 0.5 + (end - centre(at) - x + centre(z)) / (2 * r) : side > 0 ? 1 : 0,
          j / rows,
        )
        colors.push(amp, 0.69 * amp, 0.36 * amp)
        if (j > 0 && side === 1) index.push(i - 3, i - 1, i, i - 3, i, i - 2)
      }
    }
  }
  for (const { x, y, z, side } of bridgeLights()) {
    dots.push(x + side * 7.38, y + 7.06, z)
    pool(x + side * 3.93, y, z, 12.45, 0.52, true)
  }
  for (const a of game.city.solids) {
    if (a.kind === 'yaleLamp') {
      const { x, z, base: y, side: s } = a
      cyl(fixtures, m.iron, x, y + 0.09, z, 0.14, 0.38, 0.1)
      cyl(fixtures, m.pole, x, y + 2.63, z, 0.083, 5.22, 0.054)
      stick(fixtures, m.pole, V(x, y + 5.18, z), V(x - s * 1.7, y + 5.46, z), 0.061, 0.046)
      box(fixtures, m.iron, x - s * 1.74, y + 5.43, z, 0.83, 0.142, 0.346)
      box(fixtures, m.lamp, x - s * 1.74, y + 5.346, z, 0.69, 0.028, 0.289)
      dots.push(x - s * 1.74, y + 5.31, z)
      pool(x - s * 3.7, y, z, 8.71, 0.49, 'yale')
      continue
    }
    if (a.kind !== 'parkLamp' && a.kind !== 'pathLight') continue
    const { x, base: y, z } = a
    const short = a.kind === 'pathLight'
    if (short) {
      cyl(fixtures, m.black, x, y + 0.315, z, 0.089, 0.63)
      cyl(fixtures, m.lamp, x, y + 0.676, z, 0.081, 0.116)
      cyl(fixtures, m.aluminium, x, y + 0.751, z, 0.101, 0.036)
      dots.push(x, y + 0.684, z)
      pool(x, y, z, 2.6, 0.57)
    } else {
      const s = x < 0 ? -1 : 1
      cyl(fixtures, m.black, x, y + 0.125, z, 0.145, 0.25, 0.117)
      stick(fixtures, m.pole, V(x, y + 0.24, z), V(x + 0.33 * s, y + 4.28, z), 0.082, 0.055)
      box(fixtures, m.black, x + 0.36 * s, y + 4.29, z, 0.37, 0.106, 0.69)
      box(fixtures, m.lamp, x + 0.36 * s, y + 4.223, z, 0.324, 0.03, 0.61)
      dots.push(x + 0.36 * s, y + 4.19, z)
      pool(x, y, z, 6.56, 0.43)
    }
  }
  bake(fixtures)
  const geo = new T.BufferGeometry()
  for (const [k, data, n] of [
    ['position', vertices, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ])
    geo.setAttribute(k, new T.Float32BufferAttribute(data, n))
  geo.setIndex(index)
  const poolMat = new T.MeshBasicMaterial({
    map: falloff,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  mesh(night, geo, poolMat, 0, 0, 0)
  const lensMat = new T.PointsMaterial({
    map: falloff,
    color: 0xffe6b2,
    size: 3,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const lens = new T.BufferGeometry()
  lens.setAttribute('position', new T.Float32BufferAttribute(dots, 3))
  night.add(new T.Points(lens, lensMat))
  return () => {
    const darkness = clamp((Math.abs(game.clock - 720) - 320) / 65, 0, 1)
    night.visible = darkness > 0.001
    lensMat.opacity = darkness
    poolMat.opacity = darkness
  }
}

// Each line uses a shared strip of geometry, with pinned corner vertices.
// An approaching cart displaces air in its direction of travel.
export function bunting(scene, game) {
  const lines = [],
    posts = group(scene)
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  for (const [x, z, across, span] of pennants) {
    const y = 0.15
    const g = group(scene, x, y, z)
    if (across) g.rotation.y = Math.PI * 0.5
    const pos = [],
      colors = [],
      idx = []
    for (const side of [-1, 1]) {
      const a = x + (across ? 0 : side * span),
        b = z - (across ? side * span : 0)
      cyl(posts, m.pole, a, y + 3.22, b, 0.046, 6.46, 0.042, 8)
      cyl(posts, m.aluminium, a, y + 6.47, b, 0.073, 0.085)
    }
    const cord = (x) => 6.42 - 0.78 * (1 - (x / span) ** 2)
    const points = []
    for (let j = 0; j <= 40; j++) {
      const t = span * (j / 20 - 1)
      points.push(V(t, cord(t), 0))
    }
    g.add(
      new T.Line(
        new T.BufferGeometry().setFromPoints(points),
        new T.LineBasicMaterial({ color: '#382e29' }),
      ),
    )
    for (let i = 0; i < 16; i++) {
      const mid = (i - 7.5) * span * 0.1211,
        k = pos.length / 3
      const tint = new T.Color(
        ['#f74838', '#11b8b9', '#ffd444', '#f67a32', '#fff3c9', '#2461a5'][i % 6],
      )
      for (const [u, v] of [
        [-0.367, 0],
        [0.367, 0],
        [-0.185, 0.41],
        [0.185, 0.41],
        [0, 0.82],
      ]) {
        pos.push(mid + u, cord(mid + u) - v, 0)
        colors.push(tint.r, tint.g, tint.b)
      }
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 2, k + 4, k + 3)
    }
    const geo = new T.BufferGeometry()
    const verts = new T.Float32BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position', verts)
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    mesh(g, geo, mat, 0, 0, 0).castShadow = false
    lines.push({ g, x, z, across, verts, geo, pos })
  }
  bake(posts)
  return () => {
    const p = game.p,
      t = game.time
    for (const l of lines) {
      const dx = p.x - l.x,
        dz = p.z - l.z
      l.g.visible = dx * dx + dz * dz < 118 ** 2
      if (!l.g.visible) continue
      const cross = l.across ? dx : dz,
        along = l.across ? -dz : dx
      const gust =
        clamp(1 - Math.abs(cross) / 7, 0, 1) * clamp((l.across ? p.vx : p.vz) / 23, -1, 1)
      for (let j = 0; j < l.verts.count; j++) {
        const a = j % 5
        if (a < 2) continue
        const u = l.pos[3 * j],
          v = a === 4 ? 1 : 0.5
        const phase = t * 3.9 + u * 1.37 - v * 0.88
        const wind =
          0.16 +
          0.16 * Math.sin(phase) +
          0.08 * Math.sin(t * 7 + u) +
          0.81 * gust * Math.exp(-0.17 * (u - along) ** 2)
        l.verts.setXYZ(
          j,
          u + 0.039 * v * Math.sin(phase * 0.8),
          l.pos[3 * j + 1] + 0.79 * v * (1 - Math.cos(wind)),
          0.79 * v * Math.sin(wind),
        )
      }
      l.verts.needsUpdate = true
      l.geo.computeVertexNormals()
    }
  }
}

// Paired hinged fore- and hindwings, dark veins and marginal pearl spots.
export function butterflies(scene, game) {
  const wingMap = tex(256, 256, (c) => {
    const boundary = new Path2D(
      'M9 132 Q62 34 203 9 C262 -1 269 96 185 137 Q229 204 141 240 Q51 259 9 132',
    )
    c.fillStyle = '#141424'
    c.fill(boundary)
    c.clip(boundary)
    const shade = c.createRadialGradient(77, 152, 10, 85, 135, 165)
    shade.addColorStop(0, '#e57d29')
    shade.addColorStop(0.6, '#ffb43b')
    shade.addColorStop(1, '#8f3414')
    c.strokeStyle = '#211827'
    c.lineWidth = 4
    for (let j = 0; j < 10; j++) {
      const a = (j - 4.8) * 0.255
      const x = 101 + Math.cos(a) * 117,
        y = 124 + Math.sin(a) * 98
      c.beginPath()
      c.moveTo(18, 134)
      c.quadraticCurveTo(83, y * 0.81 + 27, x, y)
      c.lineTo(x - 8, y + 15)
      c.closePath()
      c.fillStyle = shade
      c.fill()
      c.stroke()
    }
    c.strokeStyle = '#211827'
    c.lineWidth = 24
    c.stroke(boundary)
    for (let j = 0; j < 22; j++) {
      const a = j * 0.21 - 2
      c.beginPath()
      c.arc(123 + Math.cos(a) * 113, 126 + Math.sin(a) * 108, 3.8, 0, 6.29)
      c.fillStyle = '#fffbce'
      c.fill()
    }
  })
  const wing = new T.PlaneGeometry(0.083, 0.141).rotateX(-Math.PI / 2).translate(0.0415, 0, 0)
  const wings = new T.InstancedMesh(
    wing,
    new T.MeshLambertMaterial({ map: wingMap, side: T.DoubleSide, alphaTest: 0.45 }),
    96,
  )
  const bodies = new T.InstancedMesh(
    new T.SphereGeometry(0.006, 6, 4).scale(1, 1, 6),
    new T.MeshLambertMaterial({ color: 0x241827 }),
    48,
  )
  for (const o of [wings, bodies]) {
    o.frustumCulled = false
    scene.add(o)
  }
  const obj = new T.Object3D()
  return () => {
    let n = 0
    const p = game.p,
      t = game.time
    for (let i = 0; i < 48; i++) {
      const b = i < 38 ? game.bushes[i] : { x: -109 + 13 * (i % 5), z: i < 43 ? -254 : -296 }
      if (!b || Math.abs(p.x - b.x) > 26 || Math.abs(p.z - b.z) > 26) continue
      const k = t * (0.97 + 0.27 * Math.sin(i)) + i * 2.37
      const x = b.x + Math.cos(k) * 1.75,
        z = b.z + Math.sin(2 * k) * 0.85
      const lift = clamp(1 - Math.hypot(x - p.x, z - p.z) / 2.45, 0, 1)
      const y =
        (i < 38 ? 0.94 : 27.79) + 0.18 * Math.cos(k * 3.2) + 0.104 * Math.sin(k * 5) + lift * 0.71
      obj.position.set(x, y, z)
      obj.rotation.set(
        0.16 * Math.sin(k * 3),
        Math.atan2(1.75 * Math.sin(k), 1.7 * Math.cos(2 * k)),
        0.14 * Math.cos(k),
        'YXZ',
      )
      obj.updateMatrix()
      bodies.setMatrixAt(n, obj.matrix)
      const q = obj.quaternion.clone()
      const flap = 0.43 + 0.87 * Math.sin(56 * t + k * 4)
      for (const s of [0, 1]) {
        obj.quaternion.copy(q)
        if (s) obj.rotateY(Math.PI)
        obj.rotateZ(flap)
        obj.updateMatrix()
        wings.setMatrixAt(n * 2 + s, obj.matrix)
      }
      n++
    }
    bodies.count = n
    wings.count = n * 2
    for (const o of [bodies, wings]) {
      o.visible = n > 0
      if (n) o.instanceMatrix.needsUpdate = true
    }
  }
}
