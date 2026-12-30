import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { finish as m, pbr } from './materials.js'
import { tex, rng, group, mesh, plane, box, cyl, ring, stick, V, shadow } from './art.js'

const rounded = new Map()
function mould(g, material, x, y, z, w, h, d, r = 0.013) {
  const id = [w, h, d, r].join()
  if (!rounded.has(id)) rounded.set(id, new RoundedBoxGeometry(w, h, d, 1, r))
  return mesh(g, rounded.get(id), material, x, y, z)
}
function grain(g, w, h, color) {
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  const film = g.createLinearGradient(0, 0, 0, h)
  for (const [y, c] of [
    [0, '#fffbdc28'],
    [0.1, '#40271212'],
    [0.5, '#ffffff03'],
    [0.92, '#31190913'],
    [1, '#21130e49'],
  ])
    film.addColorStop(y, c)
  g.fillStyle = film
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 10000; i++) {
    const x = rng() * w,
      y = Math.sqrt(rng()) * h
    g.fillStyle = i % 3 ? '#4127182d' : '#fff5de3e'
    g.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 2)
    if (i % 53 === 0) {
      g.strokeStyle = i % 2 ? '#fff8d63b' : '#32170936'
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + rng() * 45, y - 4 + rng() * 12)
      g.stroke()
    }
  }
}
export function fixtureMaterials() {
  m.bin = pbr(
    tex(512, 512, (g, w, h) => grain(g, w, h, '#14623c')),
    0.48,
    0.0025,
  )
  m.lid = pbr(
    tex(512, 512, (g, w, h) => grain(g, w, h, '#1e7548')),
    0.42,
    0.0017,
  )
  m.recycle = pbr(
    tex(256, 288, (c, w, h) => {
      c.fillStyle = '#225938'
      c.fillRect(0, 0, w, h)
      c.lineWidth = 9
      c.fillStyle = c.strokeStyle = '#e5e3c4'
      c.beginPath()
      c.roundRect(12, 10, 232, 265, 19)
      c.stroke()
      c.beginPath()
      c.arc(85, 59, 19, 0, 7)
      c.fill()
      c.lineCap = 'round'
      for (const [x, y, u, v, t] of [
        [85, 96, 75, 152, 33],
        [75, 150, 49, 235, 18],
        [78, 150, 105, 235, 18],
        [83, 90, 169, 124, 14],
        [135, 150, 215, 150, 8],
        [143, 155, 155, 240, 8],
        [207, 155, 197, 240, 8],
        [155, 240, 197, 240, 8],
        [161, 155, 168, 240, 6],
        [188, 155, 184, 240, 6],
      ]) {
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(u, v)
        c.lineWidth = t
        c.stroke()
      }
      c.fillRect(171, 131, 13, 10)
      for (let k = 0; k < 1300; k++) {
        c.fillStyle = '#22473482'
        c.fillRect(rng() * w, rng() * h, 1 + rng() * 4, 1 + rng() * 2)
      }
    }),
    0.67,
    0.0004,
  )
  m.plastic = pbr(
    tex(768, 512, (g, w, h) => grain(g, w, h, '#f5b52b')),
    0.54,
    0.002,
  )
  m.form = m.plastic.clone()
  m.form.vertexColors = true
  // Preserve the three moulded recesses at distance without drawing their
  // high-resolution bevels. Equal silhouettes avoid a jump at the LOD seam.
  m.farGuard = m.form.clone()
  m.farGuard.map = tex(384, 224, (g, w, h) => {
    g.drawImage(m.form.map.image, 0, 0, w, h)
    for (const x of [75, 192, 309]) {
      const edge = g.createLinearGradient(x - 17, 0, x + 17, 0)
      for (const [at, col] of [
        [0, '#54240600'],
        [0.13, '#542406aa'],
        [0.34, '#80451175'],
        [0.82, '#74330244'],
        [0.91, '#ffec9299'],
        [1, '#ffec9200'],
      ])
        edge.addColorStop(at, col)
      g.fillStyle = edge
      g.fillRect(x - 17, 35, 34, 143)
    }
  })
  m.iron = pbr(
    tex(256, 256, (g, w, h) => grain(g, w, h, '#483e3a')),
    0.47,
    0.003,
    '#dad5d8',
    0.67,
  )
  m.ironEdge = pbr(
    tex(256, 256, (g, w, h) => grain(g, w, h, '#745e50')),
    0.39,
    0.002,
    '#f0e3d6',
    0.61,
  )
}

// The mould flares towards the lid. The narrow base leaves room for two
// separate rubber wheels, each resting on the pavement on its own axle.
const binBody = new RoundedBoxGeometry(0.632, 1.033, 0.65, 3, 0.055)
{
  const a = binBody.attributes.position
  for (let i = 0; i < a.count; i++) {
    const t = a.getY(i) / 1.033 + 0.5
    a.setXYZ(i, a.getX(i) * (0.795 + 0.205 * t), a.getY(i), a.getZ(i) * (0.826 + 0.174 * t))
  }
  binBody.computeVertexNormals()
}
export function wheelie(g, cast = true) {
  mesh(g, binBody, m.bin, 0, 0.547, 0)
  if (cast) shadow(g, 0, -0.012, 0, 1.5, 1.47)
  mould(g, m.bin, 0, 0.034, 0.202, 0.462, 0.068, 0.094, 0.019)
  mould(g, m.bin, 0, 1.013, 0, 0.672, 0.072, 0.694)
  mould(g, m.black, 0, 1.066, 0, 0.68, 0.012, 0.694, 0.005)
  mould(g, m.lid, 0, 1.093, 0, 0.723, 0.047, 0.752, 0.019)
  mould(g, m.lid, 0, 1.13, -0.008, 0.679, 0.055, 0.69, 0.026)
  mould(g, m.bin, 0, 1.153, 0.008, 0.428, 0.022, 0.51, 0.011)
  mould(g, m.lid, 0, 1.072, 0.362, 0.322, 0.042, 0.066)
  mould(g, m.bin, 0, 1.016, 0.344, 0.419, 0.067, 0.049)
  for (let i = -3; i <= 3; i++) box(g, m.lid, 0.064 * i, 1.016, 0.367, 0.009, 0.067, 0.016)
  for (let s of [-1, 1]) {
    mould(g, m.lid, s * 0.256, 1.153, -0.027, 0.043, 0.056, 0.576, 0.021)
    mould(g, m.bin, s * 0.295, 1.095, -0.33, 0.067, 0.143, 0.112, 0.025)
    for (const z of [-0.29, -0.19, 0.19, 0.29]) {
      mould(g, m.bin, s * 0.318, 0.957, z, 0.028, 0.119, 0.017, 0.007)
    }
    stick(g, m.bin, V(0.302 * s, 0.993, 0.018), V(0.314 * s, 1.126, -0.361), 0.02)
    cyl(g, m.bin, s * 0.261, 1.123, -0.37, 0.048, 0.124, 0.048, 16).rotation.z = Math.PI / 2
    cyl(g, m.black, s * 0.315, 0.114, -0.244, 0.114, 0.079, 0.114, 24).rotation.z = Math.PI / 2
    cyl(g, m.bin, s * 0.355, 0.114, -0.244, 0.073, 0.006, 0.073, 20).rotation.z = Math.PI / 2
    ring(g, m.black, s * 0.359, 0.114, -0.244, 0.084, 0.008, 20).rotation.y = Math.PI / 2
    cyl(g, m.black, s * 0.362, 0.114, -0.244, 0.027, 0.012, 0.027, 16).rotation.z = Math.PI / 2
    cyl(g, m.aluminium, s * 0.369, 0.114, -0.244, 0.012, 0.005, 0.012, 6).rotation.z = Math.PI / 2
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3
      box(
        g,
        m.lid,
        s * 0.359,
        0.114 + 0.046 * Math.cos(a),
        -0.244 + 0.046 * Math.sin(a),
        0.006,
        0.048,
        0.007,
      ).rotation.x = a
    }
  }
  stick(g, m.black, V(-0.316, 0.114, -0.244), V(0.316, 0.114, -0.244), 0.021)
  stick(g, m.bin, V(-0.337, 1.123, -0.37), V(0.337, 1.123, -0.37), 0.026, 0.026, 14)
  plane(g, m.recycle, 0, 0.766, 0.3108, 0.199, 0.219, 0.0547).receiveShadow = true
}

// A continuous shell, with the drafted flutes carried through the sloping
// shoulder. Extra loops along each crease control the specular highlights.
function jersey(simple = false) {
  const positions = [],
    uv = [],
    colors = [],
    indices = [],
    sections = []
  const xs = [
    [-0.944, 0, 0.041],
    [-0.941, 0, 0.022],
    [-0.922, 0, 0.004],
    [-0.902, 0, 0],
  ]
  for (let j of [-0.596, 0, 0.596])
    for (let [dx, q] of [
      [-0.102, 0],
      [-0.085, 0.046],
      [-0.063, 0.79],
      [-0.045, 1],
      [0.045, 1],
      [0.063, 0.79],
      [0.085, 0.046],
      [0.102, 0],
    ])
      xs.push([j + dx, q, 0])
  xs.push([0.902, 0, 0], [0.922, 0, 0.004], [0.941, 0, 0.022], [0.944, 0, 0.041])
  const shape = [
    [0.083, 0.303, 0],
    [0.094, 0.335, 0],
    [0.114, 0.348, 0],
    [0.189, 0.348, 0],
    [0.212, 0.343, 0.006],
    [0.237, 0.325, 0.075],
    [0.257, 0.309, 0.092],
    [0.418, 0.182, 0.089],
    [0.449, 0.166, 0.082],
    [0.481, 0.159, 0.075],
    [0.91, 0.144, 0.071],
    [0.93, 0.143, 0.065],
    [0.954, 0.142, 0.009],
    [0.966, 0.141, 0],
    [1.06, 0.14, 0],
    [1.086, 0.135, 0],
    [1.107, 0.109, 0],
    [1.112, 0.09, 0],
  ]
  if (simple) {
    for (let j = xs.length - 1; j >= 0; j--) if (![0, 3, 28, 31].includes(j)) xs.splice(j, 1)
    for (let j = shape.length - 1; j >= 0; j--)
      if (![0, 2, 4, 8, 10, 15, 17].includes(j)) shape.splice(j, 1)
  }
  const profile = shape.concat([...shape].reverse().map(([y, z, d]) => [y, -z, d]))
  for (const [x, f, b] of xs) {
    const section = []
    for (const [y, z, depth] of profile) {
      const v = depth * f
      const u = z - Math.sign(z) * (b + v)
      const h = y + (y < 0.21 ? b : y > 1.06 ? -b : 0)
      const light = (1 - 5.64 * v) * (y < 0.14 ? 0.69 : y < 0.23 ? 0.86 : 1)
      section.push(positions.length / 3)
      positions.push(x, h, u)
      uv.push(0.5 + x * 0.512, h / 1.12)
      colors.push(light, light, light)
    }
    const prev = sections.at(-1)
    if (prev)
      for (let i = 0; i < section.length; i++) {
        const j = (i + 1) % section.length
        indices.push(prev[i], section[i], section[j], prev[i], section[j], prev[j])
      }
    sections.push(section)
  }
  for (let side of [-1, 1]) {
    const end = sections.at(side < 0 ? 0 : -1)
    for (let i = 1; i < shape.length; i++) {
      const a = end[i - 1],
        b = end[i],
        c = end.at(-1 - i),
        d = end.at(-i)
      indices.push(...(side === -1 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]))
    }
  }
  const geo = new T.BufferGeometry()
  for (const [key, data, stride] of [
    ['position', positions, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(data, stride))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
const guard = jersey(),
  distantGuard = jersey(true)
export function divider(g, x, y, len = 1.96, simple = false) {
  const part = group(g, x, y, 0)
  part.scale.x = len / 1.96
  mesh(part, simple ? distantGuard : guard, simple ? m.farGuard : m.form, 0, 0, 0)
  for (let k = -1; k <= 1; k++) {
    const wid = k ? 0.352 : 0.431
    if (simple) box(part, m.plastic, 0.744 * k, 0.046, 0, wid, 0.092, 0.649)
    else mould(part, m.plastic, 0.744 * k, 0.049, 0, wid, 0.099, 0.656, 0.024)
  }
  if (simple) return
  for (let s of [-1, 1]) {
    for (let h of [0.196, 0.842]) {
      const y = h + 0.088 * s
      mould(part, m.plastic, s * 0.957, y, 0, 0.15, 0.076, 0.179, 0.026)
      cyl(part, m.oxide, s * 0.991, y + 0.038, 0, 0.026, 0.004, 0.026, 12)
    }
  }
  cyl(part, m.oxide, 0.617, 1.114, 0, 0.069, 0.005, 0.069, 22)
  cyl(part, m.black, 0.617, 1.124, 0, 0.047, 0.017, 0.049, 22)
  box(part, m.oxide, 0.617, 1.135, 0, 0.068, 0.011, 0.012)
}

// Riveted steel landing on two triangular wall brackets. The back plate
// terminates on the face of the brick pier. The diagonal meets the bearer
// underneath the projecting edge of the grating.
export function balcony(g, r) {
  const iron = m.iron,
    h = r.top - r.base
  for (const s of [-1, 1]) {
    const x = s * 1.778
    const face = r.base < 4 ? -0.626 : -0.86
    box(g, iron, x, -0.453, face + 0.032, 0.173, 1.148, 0.064)
    box(g, iron, x, 0.012, (face + 0.853) / 2, 0.106, 0.112, 0.853 - face)
    const foot = V(x, -0.927, face + 0.064),
      nose = V(x, -0.045, 0.685)
    const brace = box(
      g,
      iron,
      x,
      (foot.y + nose.y) / 2,
      (foot.z + nose.z) / 2,
      0.103,
      0.095,
      foot.distanceTo(nose),
    )
    brace.rotation.x = -Math.atan2(0.882, nose.z - foot.z)
    for (const y of [-0.956, -0.702, -0.162]) {
      for (const side of [-1, 1])
        cyl(g, m.ironEdge, x + side * 0.058, y, face + 0.072, 0.018, 0.019, 0.018, 6).rotation.x =
          Math.PI / 2
    }
    box(g, iron, 1.936 * s, 0.112, 0, 0.08, 0.17, 1.72)
    for (const y of [0.287, 1.035, 1.184])
      box(g, iron, 1.944 * s, y, 0, 0.052, y > 1.1 ? 0.059 : 0.027, 1.727)
    for (let j = 0; j <= 10; j++) {
      const w = j === 0 || j === 10 ? 0.059 : 0.022
      box(g, iron, 1.944 * s, 0.69, -0.8 + j * 0.163, w, 0.987, w)
    }
    box(g, iron, 1.944 * s, 1.105, -0.82, 0.104, 0.18, 0.08)
  }
  for (let i = -16; i <= 16; i++) box(g, iron, i * 0.117, 0.172, 0, 0.079, 0.086, 1.621)
  for (const z of [-0.245, 0.378]) box(g, iron, 0, 0.086, z, 3.831, 0.089, 0.055)
  for (let d of [-1, 1]) {
    box(g, iron, 0, 0.112, d * 0.834, 3.963, 0.17, 0.052)
    box(g, m.ironEdge, 0, 0.201, d * 0.832, 3.966, 0.026, 0.063)
  }
  for (let i = -13; i <= 13; i++)
    box(g, iron, i * 0.139, 0.687, 0.837, i % 7 ? 0.022 : 0.04, 0.966, 0.027)
  for (let y of [0.287, 1.035, 1.184])
    box(g, iron, 0, y, 0.831, 3.907, y > 1.1 ? 0.061 : 0.027, 0.05)
}
