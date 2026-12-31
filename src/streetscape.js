import * as T from 'three'
import { box, cyl, group, mesh, plane, tex } from './art.js'
import { asphalt, X, Z } from './layout.js'
import { coffeeEdges } from './coffeeStop.js'
import { finish as m } from './materials.js'

function paint(g, points) {
  const geo = new T.BufferGeometry(),
    vertices = [],
    uv = [],
    indices = []
  const t = new T.Vector2()
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    t.subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize()
    for (const s of [-0.0575, 0.0575]) {
      const x = p.x - s * t.y,
        z = p.y + s * t.x
      vertices.push(x, 0.029 + asphalt(x, z), z)
      uv.push(x / 6.34, z / 6.34)
    }
    const j = i * 2
    if (j) indices.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mesh(g, geo, m.yellow, 0, 0, 0).castShadow = false
}

function tactile() {
  const map = tex(384, 128, (c, w, h) => {
    c.fillStyle = '#7c5b38'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#e6ac50', '#edb34f', '#e7a645'][i]
      c.fillRect(i * 128 + 1, 1, 126, 126)
    }
    for (let j = 8; j < h; j += 16)
      for (let i = 8; i < w; i += 16) {
        const d = c.createLinearGradient(i, j - 5, i, j + 5)
        d.addColorStop(0, '#ffeaa0')
        d.addColorStop(0.4, '#f9bd52')
        d.addColorStop(1, '#935a25')
        c.fillStyle = d
        c.beginPath()
        c.arc(i, j, 4.92, 0, 2 * Math.PI)
        c.fill()
      }
  })
  return new T.MeshStandardMaterial({ map, roughness: 0.83 })
}
export function streetscape(g, city) {
  for (const side of [-1, 1]) for (const edge of coffeeEdges(side)) paint(g, edge)
  const yellow = tactile()
  for (const r of city.robots) {
    const x = X[r.i],
      z = Z[r.j]
    // Place tactile paving behind the kerbs at real crossing ends only.
    if (r.i + r.s >= 0 && r.i + r.s < 3)
      plane(g, yellow, x + r.s * 8.28, 0.158, z + r.t * 6.6, 1.68, 0.56)
    if (r.j + r.t >= 0 && r.j + r.t < 3 && !(r.i === 0 && r.s < 0))
      plane(g, yellow, x + r.s * 6.6, 0.158, z + r.t * 8.28, 1.68, 0.56).rotateZ(Math.PI / 2)
  }
  for (const r of city.solids) {
    if (r.kind !== 'refugePost') continue
    const post = group(g, r.x, r.base, r.z)
    cyl(post, m.iron, 0, 0.041, 0, 0.115, 0.082, 0.113, 12)
    cyl(post, m.iron, 0, 0.446, 0, 0.082, 0.745, 0.076, 12)
    cyl(post, m.aluminium, 0, 0.835, 0, 0.078, 0.035, 0.068, 12)
    for (const y of [0.632, 0.73]) cyl(post, m.signal, 0, y, 0, 0.08, 0.048, 0.08, 12)
  }
  // Inset brass bands and a dark stone strip frame the cafe refuge.
  box(g, m.iron, 0, 0.153, -95.967, 16.32, 0.006, 0.44)
  for (const s of [-1, 1]) {
    box(g, m.gold, 0, 0.158, -95.967 + s * 0.166, 16.24, 0.006, 0.025)
    for (let i = 1; i < 11; i++)
      box(g, m.gold, s * 0.725 * i, 0.158, -95.967, 0.105, 0.006, 0.105).rotation.y = Math.PI / 4
  }
}
