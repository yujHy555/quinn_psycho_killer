import * as T from 'three'
import { group, tex, box, mesh, plane, cyl } from './art.js'
import { finish as m } from './materials.js'
import { asphalt } from './layout.js'

// Each end is a semicircle tangent to the parallel kerbs. The pavers fill
// the recess inside a single cast edge, without overlapping end caps.
function outline(r, half) {
  const points = []
  for (const s of [1, -1])
    for (let j = 0; j <= 18; j++) {
      const a = (j * Math.PI) / 18
      points.push([s * Math.cos(a) * r, s * (half + Math.sin(a) * r)])
    }
  return points
}
function kerb(r, half) {
  const profile = [
    [r, -0.044],
    [r, 0.112],
    [r - 0.038, 0.165],
    [r - 0.173, 0.165],
    [r - 0.181, 0.143],
  ]
  const v = [],
    uv = [],
    index = []
  for (const [i, [radius, y]] of profile.entries()) {
    const pts = outline(radius, half)
    let length = 0
    for (let j = 0; j <= pts.length; j++) {
      const [x, z] = pts[j % pts.length]
      if (j) length += Math.hypot(x - pts[j - 1][0], z - pts[j - 1][1])
      const k = v.length / 3,
        l = k - pts.length - 1
      v.push(x, y, z)
      uv.push(length * 0.94, i * 0.167)
      if (i && j) index.push(l - 1, k - 1, l, l, k - 1, k)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

export function islands(root, city) {
  const inset = m.square_cobblestone.clone()
  inset.color.set('#bda49b')
  const rim = m.kerb.clone()
  rim.map = m.kerb.map.clone()
  rim.map.wrapS = T.RepeatWrapping
  rim.map.needsUpdate = true
  const sign = new T.MeshStandardMaterial({
    roughness: 0.44,
    metalness: 0.11,
    map: tex(256, 256, (c) => {
      c.fillStyle = '#0b56b3'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#f5f3e4'
      c.beginPath()
      for (const [x, y] of [
        [186, 43],
        [212, 69],
        [119, 162],
        [167, 162],
        [167, 199],
        [57, 199],
        [57, 89],
        [94, 89],
        [94, 135],
      ])
        c.lineTo(x, y)
      c.closePath()
      c.fill()
    }),
  })
  sign.emissiveMap = sign.map
  sign.emissive.setScalar(0.29)
  const stripes = new T.MeshStandardMaterial({
    map: tex(128, 256, (c) => {
      c.fillStyle = '#20242b'
      c.fillRect(0, 0, 128, 256)
      c.fillStyle = '#ffce37'
      for (let i = -1; i < 5; i++) {
        const y = i * 83
        c.beginPath()
        c.moveTo(0, y)
        c.lineTo(128, y - 65)
        c.lineTo(128, y - 23)
        c.lineTo(0, y + 42)
        c.fill()
      }
    }),
    roughness: 0.56,
  })
  for (const { x, z, w, d } of city.medians) {
    const g = group(root, x, 0, z),
      r = w / 2,
      half = d / 2 - r
    mesh(g, kerb(r, half), rim, 0, 0, 0)
    const shape = new T.Shape(outline(r - 0.173, half).map(([x, z]) => new T.Vector2(x, -z)))
    const deck = new T.ShapeGeometry(shape).rotateX(-Math.PI / 2)
    const uv = deck.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) / 2, uv.getY(j) / 2)
    mesh(g, deck, inset, 0, 0.152, 0)
    function paint(x1, z1, x2, z2, width) {
      const u = (x1 + x2) * 0.5,
        v = (z1 + z2) * 0.5
      const line = plane(
        g,
        m.ivory,
        u,
        0.036 + asphalt(x + u, z + v),
        v,
        width,
        Math.hypot(x1 - x2, z1 - z2),
      )
      line.rotation.order = 'YXZ'
      line.rotation.y = Math.atan2(x2 - x1, z2 - z1)
    }
    for (const s of [-1, 1]) {
      const post = group(g, 0, 0.152, s * 4.82)
      post.rotation.y = s === 1 ? 0 : Math.PI
      box(post, m.iron, 0, 0.021, 0, 0.31, 0.042, 0.26)
      for (const dx of [-1, 1])
        for (const dz of [-1, 1])
          cyl(post, m.aluminium, dx * 0.116, 0.052, dz * 0.089, 0.017, 0.02, 0.017, 6)
      cyl(post, m.pole, 0, 0.571, 0, 0.048, 1.06)
      box(post, m.beam, 0, 0.421, 0.06, 0.234, 0.666, 0.036)
      plane(post, stripes, 0, 0.421, 0.082, 0.217, 0.653, 0)
      cyl(post, m.aluminium, 0, 1.045, 0.077, 0.306, 0.044, 0.306, 40).rotation.x = Math.PI / 2
      mesh(post, new T.CircleGeometry(0.294, 40), sign, 0, 1.045, 0.102)
      for (const y of [0.296, 0.665, 1.046])
        cyl(post, m.aluminium, 0, y, 0, 0.054, 0.052, 0.054, 12)
      // The broken centre line ends before each painted taper.
      paint(s * 0.858, -half, s * 0.858, half, 0.107)
      for (const dx of [-1, 1]) {
        paint(dx * 0.858, s * half, dx * 0.058, s * (half + 6.44), 0.108)
        for (let j = 0; j < 3; j++) {
          const v = half + 1.48 + j * 1.36
          paint(0, s * (v + 0.52), dx * (0.79 - 0.117 * (v - half)), s * v, 0.151)
        }
      }
    }
  }
}
