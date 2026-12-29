import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { asset } from './asset.js'
import { V, mesh, group, ball, glow, bake, rng, plane, pick, pipe, basic } from './art.js'
import { finish as m } from './materials.js'
import { altitude, trail } from './trail.js'
import { TAU, mix, clamp } from './sim.js'

let model
export function preloadCanopy() {
  return (model ??= new GLTFLoader().loadAsync(asset('/art/lantern.glb')))
}

// The repeated trees share a single GPU mesh per surface, down to the dew tips.
export function lanterns(scene, props, glb) {
  const palette = {
    Stem: m.stem,
    Crown: m.cap,
    Gills: m.gills,
    Ribs: m.stem,
    Roots: m.stem,
    Veins: m.veins,
    Dew: m.veins,
  }
  const sets = new Map(),
    forms = props.filter((p) => p.kind === 'shroom')
  glb.scene.updateMatrixWorld()
  glb.scene.traverse((o) => {
    if (!o.isMesh) return
    const material = palette[o.name] || m.stem
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld)
    if (!sets.has(material)) sets.set(material, [])
    sets.get(material).push(geo)
  })
  const transforms = forms.map((p, i) => {
    const f = new T.Object3D(),
      h = p.y - p.base
    f.position.set(p.x, p.base - 0.106, p.z)
    f.rotation.y = i * 2.6 + 0.68
    f.scale.set(h * (1 + 0.17 * Math.sin(i * 5)), h, h * (1 + 0.14 * Math.cos(i * 3)))
    f.updateMatrix()
    glow(scene, '#51ffed', p.x, p.base + h * 0.66, p.z, h * 0.96, 0.49)
    return f.matrix
  })
  for (const [mat, parts] of sets) {
    const trees = new T.InstancedMesh(mergeGeometries(parts), mat, forms.length)
    transforms.forEach((matrix, i) => {
      trees.setMatrixAt(i, matrix)
      if (mat === m.cap)
        trees.setColorAt(i, new T.Color(['#ffb8eb', '#ffdf87', '#ce93ff', '#ffb683'][i % 4]))
    })
    trees.castShadow = mat === m.stem || mat === m.cap
    trees.receiveShadow = mat !== m.veins
    scene.add(trees)
  }
}

// Sample a continuous surface as a grid with shared vertices and UVs.
function grid(root, material, cols, rows, surface, flip = false) {
  const pos = [],
    uv = [],
    indices = [],
    tints = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const [x, y, z, u, v, tint] = surface(i / cols, j / rows, i, j)
      pos.push(x, y, z)
      uv.push(u, v)
      if (tint) tints.push(...tint)
      if (i * j) {
        const k = pos.length / 3 - 1,
          a = k - cols - 2,
          b = a + 1,
          c = k - 1
        if (flip) indices.push(a, c, b, b, c, k)
        else indices.push(a, b, c, b, k, c)
      }
    }
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (tints.length) geo.setAttribute('color', new T.Float32BufferAttribute(tints, 4))
  geo.computeVertexNormals()
  return mesh(root, geo, material, 0, 0, 0)
}
const iris = basic('#68ffea'),
  pollen = basic('#ffe39c')
function tendril(g, x, y, z, len, mirror) {
  const sway = 0.12 + 0.22 * rng(),
    p = V(x, y, z),
    tip = V(x + mirror * sway * 0.5, y - len, z + 0.2)
  pipe(
    g,
    '#295453',
    [
      p,
      V(x + sway * mirror, y - 0.27 * len, z + 0.24),
      V(x - mirror * sway * 0.6, y - 0.78 * len, z + 0.12),
      tip,
    ],
    0.018 + len * 0.007,
    10,
  )
  if (rng() > 0.32) {
    ball(g, iris, tip.x, tip.y, tip.z, 0.069, 0.13, 0.067)
    ball(g, '#3a7367', tip.x, tip.y + 0.1, tip.z, 0.077, 0.05, 0.07)
  }
}
function garden(g, r, x, z, d) {
  const y = altitude(trail(r, z), x, z)
  const w = d * (1 + rng() * 0.82),
    h = d * (0.54 + rng() * 0.61)
  for (let a of [-0.41, 0.89]) {
    const frond = plane(g, m.flora, x, y + h * 0.35, z, w, h, 0)
    frond.rotation.y = a + rng() * 0.64
    frond.rotation.x = 0.04 + rng() * 0.18
  }
  if (rng() < 0.64)
    for (let i = 0; i < 3; i++) {
      let rx = (rng() - 0.5) * d,
        rz = (rng() - 0.5) * d
      const h = 0.09 + rng() * 0.36
      ball(g, i ? iris : pollen, x + rx, y + h, z + rz, 0.033, 0.048, 0.033, 0)
      ball(g, '#418b8a', x + rx, y + h * 0.5, z + rz, 0.011, h * 0.51, 0.011, 0)
    }
}
function mossBank(g, x, y, z, size) {
  const a = ball(g, m.grass, x, y - size * 0.23, z, size * 0.72, size * 0.32, size * 0.66, 1)
  a.rotation.z = 0.13 * Math.sin(z * 2.6)
}
function escarpment(g, r, perimeter) {
  let len = 0
  for (let i = 0; i < perimeter.length; i++) {
    const p = perimeter[i],
      q = perimeter[(i + 1) % perimeter.length],
      prev = perimeter[(i + perimeter.length - 1) % perimeter.length]
    const d = Math.hypot(q.x - prev.x, q.z - prev.z) || 1
    p.dx = (prev.z - q.z) / d
    p.dz = (q.x - prev.x) / d
    p.u = len / 5
    len += Math.hypot(q.x - p.x, q.z - p.z)
    if (i % 3 === 1) {
      const size = 0.32 + rng() * 0.66
      mossBank(g, p.x, p.y - 0.032, p.z, size)
      if (i % 4 === 1)
        tendril(g, p.x + p.dx * size * 0.62, p.y - 0.04, p.z + p.dz * size * 0.62, 1 + rng() * 3, p.dx)
    }
  }
  const steps = [0, 0.16, 0.38, 0.78, 1.9, 2.8, 3.9, 5.3, 7.8, 10.1, 14, 21]
  grid(
    g,
    m.cliff,
    perimeter.length,
    steps.length - 1,
    (a, b, i, j) => {
      const q = perimeter[i % perimeter.length]
      const h = steps[j],
        wrinkle =
          Math.sin(q.x * 2.74 + q.z * 2.13 - h * 0.34) +
          0.45 * Math.cos(q.x * 4.34 - q.z * 0.74 + h * 0.8)
      const depth =
        [0, 0.08, 0.13, 0.17, -0.06, -0.17, 0.055, -0.39, -0.28, -0.97, -1.46, -1.66][j] +
        Math.min(h, 1.5) * 0.265 * wrinkle
      return [
        q.x + depth * q.dx,
        q.y - h * (1 + 0.046 * wrinkle),
        q.z + depth * q.dz,
        i === perimeter.length ? len / 5 : q.u,
        1 - h / 5,
      ]
    },
    true,
  )
}

export function canyon(scene, r) {
  const g = group(scene),
    borders = [[], [], [], []],
    rows = r.d * 4
  const profiles = Array.from({ length: rows + 1 }, (_, j) => {
    const z = r.z + r.d / 2 - j / 4
    return { ...trail(r, z), z }
  })
  const soil = grid(scene, m.grass, 40, rows, (u, v, i, j) => {
    const p = profiles[j],
      z = p.z,
      x = mix(p.left, p.right, u),
      y = altitude(p, x, z)
    if (j === 0 && i !== 40) borders[0].push({ x, y, z })
    if (i === 40 && j !== rows) borders[1].push({ x, y, z })
    if (j === rows && i !== 0) borders[2].unshift({ x, y, z })
    if (i === 0 && j !== 0) borders[3].unshift({ x, y, z })
    return [x, y, z, x * 0.31, -z * 0.31]
  })
  soil.castShadow = false
  const path = m.path.clone()
  path.vertexColors = true
  path.transparent = true
  path.depthWrite = false
  path.polygonOffset = true
  path.polygonOffsetFactor = -1
  path.polygonOffsetUnits = -1
  const tread = grid(scene, path, 16, rows, (u, v, i, j) => {
    const p = profiles[j],
      z = p.z,
      x = clamp(
        p.center + (u - 0.5) * 2 * (p.width + 0.53) + 0.11 * Math.sin(z * 5 + u * 3),
        p.left + 0.015,
        p.right - 0.015,
      )
    const alpha = clamp((0.5 - Math.abs(u - 0.5)) * 5.2, 0, 1)
    return [x, altitude(p, x, z) + 0.014, z, x / 3.25, -z / 3.25, [1, 0.97, 0.9, alpha]]
  })
  tread.castShadow = false
  tread.renderOrder = -1
  escarpment(g, r, borders.flat())
  for (let j = 1; j < rows; j++) {
    const p = profiles[j],
      z = p.z
    for (let sign of [-1, 1]) {
      const edge = sign === -1 ? p.left : p.right
      const distance = Math.abs(p.center - edge)
      const width = distance - p.width
      if (width > 0.79 && rng() > 0.59) {
        const d = clamp(width * 0.39, 0.34, 1.09)
        garden(g, r, mix(p.center + sign * p.width, edge, 0.22 + 0.7 * rng()), z, d)
      }
      // Broken sandstone flakes embedded along the margins of the footpath.
      if (rng() > 0.26) {
        const x = p.center + sign * (p.width - 0.29 + rng() * 0.63),
          y = altitude(p, x, z)
        const l = 0.048 + 0.21 * rng(),
          rock = ball(g, rng() < 0.37 ? m.cliff : m.path, x, y + 0.008, z, l, 0.18 * l, l * 0.73, 0)
        rock.rotation.y = rng() * 6
      }
    }
  }
  bake(g)
}

// Weathered sea stacks and spanning arches. The outer and inner contours
// have independent erosion, with a sloped green crown and exposed hanging roots.
function arch(g, x, y, z, span, rise, yaw) {
  const a = group(g, x, y, z)
  a.rotation.y = yaw
  function center(t) {
    const b = (t - 0.5) * 2
    return V(
      b * span * 0.5,
      rise * (1 - Math.pow(Math.abs(b), 2.38)) + 0.54 * Math.sin(t * 6.4),
      0.61 * Math.sin(t * 7.3),
    )
  }
  const curve = new T.CatmullRomCurve3(Array.from({ length: 31 }, (_, i) => center(i / 30)))
  const ringPos = (t, u) => {
    const cen = curve.getPoint(t),
      tan = curve.getTangent(t),
      theta = TAU * u
    const width =
      0.9 +
      0.85 * Math.pow((t - 0.5) * 2, 4) +
      0.12 * Math.sin(t * 21) +
      0.1 * Math.sin(t * 74 + theta * 2)
    return cen
      .add(V(-tan.y, tan.x, 0).multiplyScalar(Math.cos(theta) * width))
      .add(V(0, 0, Math.sin(theta) * width * 1.36))
  }
  grid(a, m.cliff, 16, 56, (u, v) => [...ringPos(v, u).toArray(), u * 1.8, v * 6])
  grid(a, m.grass, 7, 44, (u, v) => {
    const t = 0.16 + v * 0.7,
      r = ringPos(t, (u - 0.5) * 0.347),
      cen = curve.getPoint(t)
    r.sub(cen)
      .multiplyScalar(1.06 + 0.05 * Math.sin(v * 21 + u * 11))
      .add(cen)
    return [r.x, r.y, r.z, u, v * 5]
  })
  for (let i = 2; i < 36; i++) {
    const t = i / 37,
      h = ringPos(t, 0.025)
    if (t > 0.16 && t < 0.87) {
      if (i % 3 === 1) {
        const start = ringPos(t, 0.36)
        tendril(a, start.x, start.y, start.z, 1 + rng() * 3.3, 1)
        if (rng() > 0.4) {
          const end = ringPos(t + 0.091, 0.35)
          pipe(
            a,
            '#2e5452',
            [start, start.clone().add(V(0.4, -2, 0.01)), end.clone().add(V(-0.5, -1.6, 0.06)), end],
            0.051,
          )
        }
      }
    }
  }
}
export function canyonVista(scene) {
  const g = group(scene)
  m.cliff.side = T.DoubleSide
  arch(g, -10.7, -5.5, -14, 21, 12.55, 1.11)
  arch(g, 14.72, -7.5, -25, 23, 14.8, -1.08)
  arch(g, -12, -5.1, -43.7, 26, 12.8, 0.94)
  arch(g, 14.7, -5.1, -61, 25, 14.9, -1.2)
  for (let i = 0; i < 51; i++) {
    const s = i % 2 ? 1 : -1,
      d = i < 8 ? 11.9 : 16 + rng() * 21
    const x = d * s,
      z = i < 8 ? -12 - Math.floor(i / 2) * 18 : rng() * 106 - 88
    const peak = -5 + rng() * (d > 19 ? 22 : 7),
      w = 1.9 + rng() * 3.74,
      h = peak + 23
    const jag = rng() > 0.47
    grid(g, m.cliff, 12, 13, (u, v) => {
      const a = u * TAU
      const wv =
        (1.49 - v * (jag ? 1.46 : 0.94)) *
        (1 + 0.165 * Math.sin(4 * a + v * 4) + 0.131 * Math.cos(7 * a + v * 2))
      const radius = w * wv
      return [
        x + radius * Math.sin(a) + w * (v - 0.4) * 0.61,
        peak - h * (1 - v) + Math.sin(a * 3 + v * 10) * wv,
        z + radius * Math.cos(a),
        u * w,
        v * h * 0.13,
      ]
    })
    if (!jag) {
      const cap = ball(g, m.grass, x + w * 0.61, peak - 0.26, z, w * 0.74, 0.72, w * 0.68, 2)
      cap.rotation.z = 0.09
    }
  }
  bake(g, false)
}

// The top is a level ellipse matching the landing solver. Outcrops taper
// below the lip into a cluster of levitating quartz keystones.
export function steppingStone(g, r, index) {
  const w = r.w * 0.5,
    d = r.d * 0.5
  const top = grid(g, m.rock, 36, 5, (u, v) => {
    let a = TAU * u,
      x = w * v * Math.cos(a),
      z = d * v * Math.sin(a)
    return [x, 0, z, 0.5 + x * 0.26, 0.5 + z * 0.26]
  })
  top.castShadow = false
  const rock = grid(
    g,
    m.cliff,
    36,
    9,
    (u, v) => {
      const a = TAU * u,
        jag = 0.13 * Math.sin(7 * a + index) + 0.052 * Math.sin(13 * a)
      const scale = (1 - v ** 1.27) * (0.99 + 0.09 * Math.sin(v * 8) + jag * Math.sin(v * 5))
      return [w * scale * Math.cos(a), -v * (1.73 + jag), d * scale * Math.sin(a), u * 2, v * 0.43]
    },
    true,
  )
  for (let i = 0; i < 13; i++) {
    const a = (i * TAU) / 13 + 0.23 * index,
      x = w * Math.cos(a),
      z = d * Math.sin(a)
    ball(g, m.grass, x * 0.925, -0.127, z * 0.925, 0.42, 0.144, 0.36, 1)
    if (i % 2) {
      const h = 0.37 + 0.23 * Math.sin(a * 7)
      const sprig = plane(g, m.flora, x, 0.13, z, 0.55, h, 0)
      sprig.rotation.y = -a
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8,
      x = w * Math.cos(a) * 0.52,
      z = d * Math.sin(a) * 0.52
    const shard = ball(g, m.crystal, x, -0.82, z, 0.25, 0.58 + 0.27 * Math.sin(i + index), 0.28, 0)
    shard.rotation.z = -0.31 * Math.cos(a)
  }
  for (let r of [0.52, 0.605]) {
    const sigil = mesh(g, new T.RingGeometry(r, r + 0.018, 44), iris, 0, 0.018, 0)
    sigil.rotation.x = -Math.PI / 2
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4
    const petal = ball(g, iris, 0.321 * Math.cos(a), 0.016, 0.321 * Math.sin(a), 0.116, 0.013, 0.047, 1)
    petal.rotation.y = -a
  }
  glow(g, '#6afded', 0, -1.31, 0, 3.26, 0.72)
}

// Exposed quartz grows in tilted clusters through ledges between rock strata.
export function outcrop(j, w, d, h) {
  const phase = j.position.z * 4
  for (let k = 0; k < 3; k++) {
    grid(
      j,
      k === 2 ? m.rock : m.cliff,
      20,
      5,
      (u, v) => {
        const angle = TAU * u
        const cut =
          0.92 + 0.11 * Math.sin(phase + angle * 5 + k * 0.44) + 0.06 * Math.cos(angle * 7 + k)
        const scale = [1, 0.963, 0.873][k] * cut * [0.92, 1, 1.024, 0.98, 0.87, 0][Math.round(v * 5)]
        return [
          w * 0.49 * scale * Math.cos(angle),
          h * (-0.11 + 0.316 * k + 0.478 * v) + 0.039 * Math.sin(angle * 3 + phase) * scale,
          d * 0.49 * scale * Math.sin(angle),
          u * 2.38,
          v * 0.48,
        ]
      },
      true,
    )
  }
  for (let k = 0; k < 7; k++) {
    const a = (k * TAU) / 7
    let bush = plane(
      j,
      m.flora,
      Math.cos(a) * w * 0.53,
      0.215,
      Math.sin(a) * d * 0.53,
      1.23,
      0.68 + rng() * 0.46,
      0,
    )
    bush.rotation.y = Math.PI * 0.5 - a
  }
  for (let i = 0; i < 6; i++) {
    const a = phase + (i * TAU) / 6,
      x = Math.cos(a) * w * 0.45,
      z = Math.sin(a) * d * 0.45
    for (let k = 0; k < 3; k++) {
      const scale = (k === 0 ? 1 : 0.53) * (0.67 + 0.46 * rng()),
        L = scale * h * 0.91
      const crystal = group(j, x + k * 0.103, h * 0.24, z - k * 0.12)
      crystal.rotation.z = -(0.35 + k * 0.18) * Math.cos(a + k * 0.46)
      crystal.rotation.x = 0.43 * Math.sin(a - k * 0.38)
      const mat = (i + k) % 2 ? m.amethyst : m.crystal
      const shell = grid(crystal, mat, 6, 3, (u, v) => {
        const angle = TAU * u + i * 0.717,
          r = scale * [0.18, 0.194, 0.151, 0][Math.round(v * 3)]
        return [
          Math.sin(angle) * r,
          L * [0, 0.34, 0.73, 1][Math.round(v * 3)] + 0.38 * r * Math.sin(angle),
          Math.cos(angle) * r,
          u,
          v,
        ]
      })
      shell.geometry = shell.geometry.toNonIndexed()
      shell.geometry.computeVertexNormals()
    }
    if (i % 2 === 0) glow(j, '#8effff', x, h * 0.81, z, 0.88, 0.48)
  }
}
