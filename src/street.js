import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  tex,
  rng,
  repeat,
  box,
  plane,
  mesh,
  group,
  stick,
  cyl,
  ball,
  ring,
  basic,
} from './art.js'
import { finish as m, pbr } from './materials.js'
import { columns, rows, asphalt } from './layout.js'
const graphite = '#302f36'
function grit(c, w, h, amount = 41) {
  const pixels = c.getImageData(0, 0, w, h),
    d = pixels.data
  for (let i = 0; i < d.length; i += 4) {
    const v = (rng() - 0.5) * amount - (rng() > 0.99 ? 52 : 0)
    for (let j = 0; j < 3; j++) d[i + j] += v
  }
  c.putImageData(pixels, 0, 0)
}
function scuff(c, w, h, scale) {
  for (let i = 0; i < w * h * scale; i++) {
    const x = rng() * w,
      y = rng() * h
    c.fillStyle = i % 3 ? '#46271655' : '#fff8dd57'
    c.fillRect(x, y, rng() * 4 + 1, 1 + rng() * 3)
    if (i % 28 === 0) {
      c.strokeStyle = '#743d238a'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x - 3, y + 8)
      c.lineTo(x - 2, y + 24 * rng())
      c.stroke()
    }
  }
  grit(c, w, h, 30)
}
function painted(col, metal, rough) {
  const map = tex(256, 256, (c, w, h) => {
    c.fillStyle = col
    c.fillRect(0, 0, w, h)
    scuff(c, w, h, 0.012)
  })
  return pbr(map, rough, 0.011, '#fff', metal)
}
export function surfaces() {
  const stone = tex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#554f50'
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < 12; j++)
      for (let i = -1; i < 6; i++) {
        const x = ((i + (j % 2) / 2) * w) / 6,
          y = (h * j) / 12
        c.fillStyle = '#d0ceca'
        c.fillRect(x + 1, y + 1, w / 6 - 2, h / 12 - 2)
        const v = 138 + rng() * 27
        c.fillStyle = 'rgb(' + v + ',' + (v - 1) + ',' + (v - 2) + ')'
        c.fillRect(x + 2, y + 2, w / 6 - 4, h / 12 - 4)
        for (let k = 0; k < 26; k++) {
          c.fillStyle = k % 2 ? '#19152109' : '#d4d2cb0c'
          c.beginPath()
          c.arc(x + rng() * 172, y + rng() * 86, rng() * 28, 0, 6.29)
          c.fill()
        }
      }
    grit(c, w, h, 52)
  })
  m.pavers = pbr(repeat(stone, 1, 1), 0.83, 0.034)
  m.pavers.userData.meters = 3.24
  m.kerb = painted('#a09e9b', 0.01, 0.86)
  m.signal = painted('#efac26', 0.33, 0.48)
  m.black = painted('#292b2c', 0.36, 0.49)
  m.aluminium = painted('#979595', 0.61, 0.43)
  m.pole = pbr(
    tex(256, 768, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0)
      for (let i = 0; i <= 20; i++) g.addColorStop(i / 20, i % 2 ? '#a4a2a0' : '#8e9091')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 160; i++) {
        const x = rng() * w,
          y = rng() ** 0.55 * h
        c.fillStyle = '#7a361e73'
        c.fillRect(x, y, 1 + rng() * 6, rng() * 7)
        c.fillStyle = '#6e371c34'
        c.fillRect(x, y, 1 + rng() * 3, rng() * 45)
      }
      scuff(c, w, h, 0.008)
    }),
    0.49,
    0.009,
    '#eeeae3',
    0.68,
  )
  m.oxide = painted('#ad7528', 0.08, 0.56)
  m.white = painted('#ebe6da', 0.27, 0.37)
  m.streetNames = [...columns, ...rows].map((name) =>
    pbr(
      tex(512, 112, (c) => {
        c.fillStyle = '#e3dbc4'
        c.fillRect(0, 0, 512, 112)
        c.strokeStyle = '#413d38'
        c.lineWidth = 6
        c.beginPath()
        c.roundRect(8, 8, 496, 96, 12)
        c.stroke()
        c.fillStyle = '#29292b'
        c.font = '900 73px sans-serif'
        c.textAlign = 'center'
        c.fillText(name.toUpperCase(), 255, 82, 415)
        for (let x of [22, 489]) {
          const rust = c.createRadialGradient(x, 65, 0, x, 65, 28)
          rust.addColorStop(0, '#793f20d5')
          rust.addColorStop(1, '#99512900')
          c.fillStyle = rust
          c.fillRect(x - 26, 38, 52, 54)
        }
        scuff(c, 512, 112, 0.012)
      }),
      0.42,
      0.008,
      '#ffffff',
      0.23,
    ),
  )
  for (const blade of m.streetNames) {
    Object.assign(blade, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 })
  }
  m.poster = pbr(
    tex(256, 512, (c) => {
      c.fillStyle = '#90887b'
      c.fillRect(0, 0, 256, 512)
      for (let i = 0; i < 5; i++) {
        c.save()
        c.translate(78, 46 + 102 * i)
        c.rotate(rng() * 0.16 - 0.08)
        c.fillStyle = ['#edc353', '#cb593b', '#ece2c5', '#cfaf6a', '#ddd1ab'][i]
        c.beginPath()
        c.moveTo(0, -46)
        c.lineTo(160, -46)
        for (let j = 160; j >= 0; j -= 4) c.lineTo(j, 59 + rng() * 32)
        c.fill()
        c.fillStyle = '#2d2430'
        c.font = '900 37px sans-serif'
        c.fillText(['TO LET', 'JAZZ', 'BRAAM', 'VINYL', 'JOZI'][i], 6, -8, 147)
        c.font = 'bold 18px sans-serif'
        c.fillText('SAT  •  18:00', 12, 20)
        c.fillRect(0, 24, 142, 4)
        c.fillText('DE KORTE ST', 12, 46)
        c.restore()
      }
      scuff(c, 256, 512, 0.039)
    }),
    0.76,
    0.02,
  )
  m.roof = basic('#fff', {
    map: tex(512, 172, (c) => {
      c.fillStyle = '#11383e'
      c.fillRect(0, 0, 512, 172)
      c.fillStyle = '#ffdc75'
      c.font = 'bold 85px sans-serif'
      c.fillText('ROOF  ➜', 39, 94, 440)
      c.font = 'bold 35px sans-serif'
      c.fillStyle = '#fff4c7'
      c.fillText('WALK  /  RIDE', 43, 146)
      scuff(c, 512, 172, 0.005)
    }),
  })
  for (let [key, col] of [
    ['ivory', '#eee8d8'],
    ['yellow', '#ebae30'],
  ]) {
    const base = m.road.map.image
    const paint = tex(base.width, base.height, (c, w, h) => {
      c.drawImage(base, 0, 0)
      c.globalCompositeOperation = 'screen'
      c.globalAlpha = 0.86
      c.fillStyle = col
      c.fillRect(0, 0, w, h)
      c.globalAlpha = 1
      c.globalCompositeOperation = 'source-over'
      for (let i = 0; i < 11200; i++) {
        let x = rng() * w,
          y = rng() * h
        c.drawImage(base, x, y, 2, 3, x, y, 2, 3)
      }
      grit(c, w, h, 39)
    })
    paint.wrapT = paint.wrapS = T.MirroredRepeatWrapping
    m[key] = m.road.clone()
    m[key].map = paint
    Object.assign(m[key], { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
    m[key].color.set('#ffffff')
  }
}
export function paving(root, b) {
  const a = b.w / 2,
    d = b.d / 2,
    r = b.round,
    pts = []
  for (let i = 0; i < 4; i++) {
    const x = (i === 0 || i === 3 ? 1 : -1) * (a - r),
      z = (i < 2 ? 1 : -1) * (d - r)
    for (let j = 0; j <= 5; j++) {
      const angle = Math.PI * 0.5 * (i + j / 5)
      pts.push(new T.Vector2(x + r * Math.cos(angle), z + r * Math.sin(angle)))
    }
  }
  const outline = new T.Shape(pts)
  for (const t of b.wells || []) {
    const u = t.x - b.x,
      v = b.z - t.z,
      w = t.w / 2,
      d = t.d / 2
    outline.holes.push(
      new T.Path(
        [
          [-w, d],
          [w, d],
          [w, -d],
          [-w, -d],
        ].map(([x, y]) => new T.Vector2(u + x, v + y)),
      ),
    )
  }
  const geo = new T.ShapeGeometry(outline).rotateX(-Math.PI / 2),
    p = geo.attributes.position
  for (let i = 0; i < p.count; i++) geo.attributes.uv.setXY(i, p.getX(i) / 3.24, p.getZ(i) / 3.24)
  mesh(root, geo, m.pavers, b.x, 0.15, b.z)
  for (let i = 0; i < pts.length; i++) {
    const u = pts[i],
      v = pts[(i + 1) % pts.length],
      length = u.distanceTo(v),
      count = Math.ceil(length / 1.02)
    const t = Math.atan2(v.y - u.y, v.x - u.x)
    for (let j = 0; j < count; j++) {
      const q = u.clone().lerp(v, (j + 0.5) / count)
      box(
        root,
        m.kerb,
        b.x + q.x,
        0.048,
        b.z + q.y,
        length / count - 0.008,
        0.23,
        0.206,
      ).rotation.y = -t
    }
  }
}
export function stripe(root, ew, a, x, z, w, d, col) {
  const geo = new T.PlaneGeometry(w, d, 1, Math.ceil(d * 1.5)).rotateX(-Math.PI / 2)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i) + x,
      v = p.getZ(i) + z
    const X = ew ? v : a + u,
      Z = ew ? a - u : v
    p.setXYZ(i, X, 0.029 + asphalt(X, Z), Z)
    geo.attributes.uv.setXY(i, X / 6.34, Z / 6.34)
  }
  mesh(root, geo, col, 0, 0, 0)
}
const round = new RoundedBoxGeometry(1, 1, 1, 1, 0.063)
function fillet(g, mat, x, y, z, w, h, d) {
  const o = mesh(g, round, mat, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function rig(g, r) {
  const h = r.top - r.base
  switch (r.kind) {
    case 'roofdeck':
      box(g, m.zinc, 0, h / 2, 0, r.w, h, r.d)
      break
    case 'strut':
      box(g, m.beam, 0, h / 2, 0, r.w, h, r.d)
      break
    case 'endstop':
      box(g, m.signal, 0, h - 0.019, 0, r.w, 0.055, r.d)
      for (let k = -7; k <= 7; k++) box(g, m.beam, 0, h / 2, k * 0.209, 0.05, h, 0.05)
      break
    case 'stairs':
    case 'landing': {
      const climb = r.kind === 'stairs',
        y = climb ? 0 : h,
        w = r.w
      if (climb)
        for (let k = 0; k < 18; k++) {
          const a = (k + 0.5) / 18
          box(g, m.beam, (a - 0.5) * w, h * a - 0.026, 0, w / 18 - 0.001, 0.062, 2.06)
          box(g, m.signal, (a - 0.5) * w - w / 36, h * a - 0.011, 0, 0.024, 0.041, 2.065)
        }
      else box(g, m.zinc, 0, h / 2, 0, w, h, 2.06)
      for (let z of [-0.96, 0.96]) {
        stick(g, m.beam, V(-w / 2, y - 0.12, z), V(w / 2, h - 0.12, z), 0.092, 0.092, 5)
        if (z < 0 && r.end) continue
        stick(g, m.beam, V(-w / 2, y + 0.95, z), V(w / 2, h + 0.95, z), 0.048)
        const steps = climb ? 17 : 7
        for (let i = 0; i < steps; i++) {
          const u = i / steps
          box(g, graphite, w * (u - 0.5), y + (h - y) * u + 0.423, z, 0.035, 1.08, 0.036)
        }
      }
      break
    }
    case 'roofsign':
      cyl(g, m.aluminium, 0, 1.23, 0, 0.061, 2.46)
      g.rotation.y = -0.76
      fillet(g, m.black, 0, 2.34, 0.111, 1.79, 0.68, 0.07)
      plane(g, m.roof, 0, 2.34, 0.151, 1.73, 0.61, 0)
      break
    case 'benchSeat':
      for (let s of [-1, 1]) {
        box(g, m.black, s * 0.86, 0.245, 0, 0.092, 0.49, 0.54)
        box(g, m.black, s * 0.86, 0.69, -0.264, 0.073, 0.558, 0.053)
      }
      for (let j = -2; j <= 2; j++) box(g, m.oak, 0, 0.479, j * 0.118, 2.16, 0.065, 0.107)
      for (let j = 0; j < 3; j++) box(g, m.oak, 0, 0.625 + j * 0.14, -0.24, 2.16, 0.124, 0.065)
      break
    case 'awning':
      box(g, m.blinds[r.style], 0, 0.282, 0, r.w, 0.056, 1.237).rotation.x = 0.298
      box(g, m.blinds[r.style], 0, 0.055, 0.604, r.w, 0.11, 0.044)
      for (let d of [-1, 1])
        stick(g, m.black, V((d * r.w) / 2, -0.12, -0.73), V((d * r.w) / 2, 0.08, 0.59), 0.028)
      break
    case 'dish': {
      cyl(g, m.aluminium, 0, 0.54, 0, 0.054, 1.08)
      cyl(g, m.black, 0, 0.076, 0, 0.246, 0.15)
      const bowl = group(g, 0, 1.06, 0)
      bowl.rotation.x = -0.57
      ball(bowl, m.white, 0, 0, 0, 0.61, 0.58, 0.088, 2)
      ring(bowl, m.aluminium, 0, 0, 0.03, 0.58, 0.021, 24)
      stick(bowl, graphite, V(0, -0.56, 0), V(0, -0.19, 0.566), 0.023)
      cyl(bowl, m.aluminium, 0, -0.18, 0.56, 0.066, 0.21).rotation.x = 1.48
      break
    }
  }
}
import { light } from './traffic.js'
const shade = new T.CylinderGeometry(0.168, 0.163, 0.214, 24, 1, true, -1.81, 3.62).rotateX(
  Math.PI / 2,
)
export function robot(g, r) {
  cyl(g, m.signal, 0, 1.82, 0, 0.082, 3.64, 0.073, 16)
  cyl(g, m.black, 0, 0.154, 0, 0.151, 0.313, 0.124)
  for (let y of [0.31, 1.17, 2.13, 3.45]) cyl(g, m.aluminium, 0, y, 0, 0.094, 0.052)
  for (let ew of [0, 1]) {
    const head = group(g, 0, 2.88, 0)
    head.rotation.y = ew ? (-r.s * Math.PI) / 2 : r.t > 0 ? Math.PI : 0
    const z = 0.361
    for (let s of [-1, 1]) {
      box(head, m.aluminium, 0, s * 0.402, 0.152, 0.091, 0.079, 0.25)
      cyl(head, m.white, 0, s * 0.36, z - 0.062, 0.243, 0.224, 0.243, 20).rotation.x = 1.571
      cyl(head, m.black, 0, s * 0.36, z + 0.046, 0.207, 0.084, 0.207, 22).rotation.x = 1.571
    }
    box(head, m.white, 0, 0, z - 0.062, 0.485, 0.72, 0.224)
    box(head, m.black, 0, 0, z + 0.046, 0.414, 0.72, 0.084)
    for (let j = -1; j <= 1; j++) {
      ring(head, m.black, 0, j * 0.36, z + 0.112, 0.143, 0.022, 13)
      mesh(head, shade, m.black, 0, j * 0.36, z + 0.204).rotation.z = Math.PI
    }
    fillet(head, m.black, 0, -0.907, 0.308, 0.374, 0.475, 0.219)
    box(head, m.aluminium, 0, -0.9, 0.124, 0.089, 0.117, 0.194)
  }
  // Separate brackets on the far side of the footway, opposite the lenses.
  const sx = r.postX - r.x,
    sz = r.t * 1.29
  const height = 3.54 + r.lift
  cyl(g, m.pole, sx, height / 2, sz, 0.062, height, 0.062, 14)
  for (let ew of [0, 1]) {
    let board = group(g, sx, r.lift + 3.265 - ew * 0.475, sz)
    board.rotation.y = ew ? 0 : Math.PI / 2
    const center = ew ? r.s * 1.023 : -r.t * 1.023
    fillet(board, m.aluminium, center, 0, 0, 1.88, 0.42, 0.059)
    for (let y of [-0.125, 0.125]) {
      cyl(board, m.black, 0, y, 0, 0.076, 0.053)
      box(board, m.aluminium, 0.069 * Math.sign(center), y, 0, 0.145, 0.046, 0.054)
    }
    for (let side of [-1, 1]) {
      const face = plane(
        board,
        m.streetNames[ew ? 3 + r.j : r.i],
        center,
        0,
        0.038 * side,
        1.85,
        0.411,
        0,
      )
      if (side < 0) face.rotation.y = Math.PI
      for (let p of [-1, 1])
        cyl(
          board,
          m.black,
          center + p * 0.842,
          0,
          0.049 * side,
          0.016,
          0.021,
          0.019,
          6,
        ).rotation.x = 1.571
    }
  }
}
export function signals(root, game) {
  const count = game.city.robots.length * 2
  const map = tex(128, 128, (c) => {
    c.fillStyle = '#aaa'
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = '#fff'
    for (let i = 0; i < 128; i += 9)
      for (let j = 0; j < 128; j += 9) {
        c.beginPath()
        c.arc(i, j, 3.46, 0, 6.3)
        c.fill()
      }
  })
  const glass = new T.MeshPhysicalMaterial({
    map,
    roughness: 0.17,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    metalness: 0.12,
  })
  glass.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `outgoingLight+=diffuseColor.rgb*1.55;
 #include <opaque_fragment>`,
    )
  }
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.14, 9, 6), glass, count * 3)
  const icons = [false, true].map((go) => {
    const map = tex(64, 96, (c) => {
      c.fillStyle = '#17151b'
      c.fillRect(0, 0, 64, 96)
      c.fillStyle = c.strokeStyle = go ? '#35ffc2' : '#ff4124'
      c.beginPath()
      c.arc(go ? 37 : 32, 16, 8, 0, 7)
      c.fill()
      c.lineWidth = 7
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(go ? 36 : 32, 31)
      c.lineTo(go ? 27 : 32, 54)
      c.lineTo(go ? 11 : 24, 82)
      c.moveTo(go ? 27 : 32, 54)
      c.lineTo(go ? 45 : 40, 82)
      c.moveTo(15, go ? 49 : 55)
      c.lineTo(32, 32)
      c.lineTo(50, go ? 46 : 55)
      c.stroke()
    })
    const icon = new T.InstancedMesh(
      new T.PlaneGeometry(0.315, 0.411),
      basic('#fff', { map }),
      count,
    )
    root.add(icon)
    icon.frustumCulled = false
    return icon
  })
  root.add(bulbs)
  bulbs.frustumCulled = false
  const o = new T.Object3D(),
    color = new T.Color()
  let last = -1,
    stageTime = -1
  return () => {
    if (Math.floor(game.time * 12) === stageTime) return
    stageTime = Math.floor(game.time * 12)
    let n = 0,
      num = [0, 0]
    for (const r of game.city.robots)
      for (let ew of [0, 1]) {
        const stage = light(game.time, r.i, r.j, ew)
        o.rotation.y = ew ? (-r.s * Math.PI) / 2 : r.t > 0 ? Math.PI : 0
        o.scale.set(1, 1, 0.41)
        for (let j = 0; j < 3; j++) {
          o.position.set(
            r.x - (ew ? 0.477 * r.s : 0),
            r.base + 2.88 + (1 - j) * 0.36,
            r.z - (ew ? 0 : 0.477 * r.t),
          )
          o.updateMatrix()
          bulbs.setMatrixAt(n, o.matrix)
          bulbs.setColorAt(
            n++,
            color.set(stage === j ? ['#ff2516', '#ffad04', '#06f494'][j] : '#1c1119'),
          )
        }
        const green = +(stage === 2)
        o.position.set(r.x - (ew ? 0.424 * r.s : 0), r.base + 1.973, r.z - (ew ? 0 : 0.424 * r.t))
        o.updateMatrix()
        icons[green].setMatrixAt(num[green]++, o.matrix)
        if (
          green &&
          game.p.y < 3 &&
          Math.hypot(r.x - game.p.x, r.z - game.p.z) < 9 &&
          game.time - last > 0.77
        ) {
          game.send('signal')
          last = game.time
        }
      }
    icons.forEach((o, i) => {
      o.count = num[i]
      o.instanceMatrix.needsUpdate = true
    })
    bulbs.instanceMatrix.needsUpdate = bulbs.instanceColor.needsUpdate = true
  }
}
