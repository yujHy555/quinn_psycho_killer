import * as T from 'three'
import { Garland } from './cloth.js'
import { mesh, group, tex, bake } from './art.js'
const paint = ['#dc462e', '#eda632', '#1f898d', '#fff1bd']
function fabric(color) {
  const map = tex(192, 192, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 192, 192)
    c.lineWidth = 1
    for (let i = 0; i < 192; i += 3) {
      c.fillStyle = '#33160716'
      c.fillRect(i, 0, 1, 192)
      c.fillStyle = '#fff7d826'
      c.fillRect(0, i, 192, 1)
    }
    for (let k of [1, -1]) {
      c.strokeStyle = '#87350b80'
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(96 + k * 94, 0)
      c.lineTo(96, 192)
      c.stroke()
      c.strokeStyle = '#ffe4ab'
      c.setLineDash([6, 4])
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(96 + 84 * k, 6)
      c.lineTo(96, 179)
      c.stroke()
    }
    c.fillStyle = '#5d270444'
    c.fillRect(0, 0, 192, 14)
    c.strokeStyle = '#ffebad'
    c.beginPath()
    c.moveTo(0, 11)
    c.lineTo(192, 11)
    c.stroke()
  })
  return new T.MeshPhongMaterial({ map, side: T.DoubleSide, specular: 0x31230f, shininess: 14 })
}
const fabrics = paint.map(fabric)
export function flags(root, a, b, phase) {
  const garland = new Garland(a, b, 7, phase)
  const { cord, flags } = garland
  const cableMat = new T.MeshLambertMaterial({ color: '#4e332a' })
  const geo = new T.BufferGeometry(),
    indices = [],
    sides = 6
  const data = new T.BufferAttribute(new Float32Array(cord.length * sides * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  geo.setAttribute('position', data)
  for (let i = 1; i < cord.length; i++)
    for (let j = 0; j < sides; j++) {
      let k = (i - 1) * sides + j,
        l = (i - 1) * sides + ((j + 1) % sides)
      indices.push(k, k + sides, l, l, k + sides, l + sides)
    }
  geo.setIndex(indices)
  const cable = mesh(root, geo, cableMat, 0, 0, 0)
  cable.frustumCulled = false
  for (let f = 0; f < flags.length; f++) {
    let flag = flags[f],
      g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.BufferAttribute(new Float32Array(3 * flag.pts.length), 3).setUsage(T.DynamicDrawUsage),
    )
    g.setAttribute('uv', new T.Float32BufferAttribute(flag.uv, 2))
    g.setIndex(flag.faces)
    const panel = mesh(root, g, fabrics[(phase + f) % 4], 0, 0, 0)
    panel.frustumCulled = false
    flag.geo = g
  }
  const direction = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    v = new T.Vector3()
  return (dt) => {
    garland.advance(dt)
    for (let i = 0; i < cord.length; i++) {
      direction
        .subVectors(cord[Math.min(i + 1, cord.length - 1)].pos, cord[Math.max(0, i - 1)].pos)
        .normalize()
      side.set(-direction.y, direction.x, 0).normalize()
      up.crossVectors(side, direction)
      for (let j = 0; j < sides; j++) {
        let r = (j * 2 * Math.PI) / sides
        v.copy(cord[i].pos)
          .addScaledVector(side, 0.025 * Math.cos(r))
          .addScaledVector(up, 0.025 * Math.sin(r))
        data.setXYZ(i * sides + j, v.x, v.y, v.z)
      }
    }
    data.needsUpdate = true
    geo.computeVertexNormals()
    for (const flag of flags) {
      const attr = flag.geo.attributes.position
      for (let i = 0; i < flag.pts.length; i++) {
        const { x, y, z } = flag.pts[i].pos
        attr.setXYZ(i, x, y, z)
      }
      attr.needsUpdate = true
      flag.geo.computeVertexNormals()
    }
  }
}
