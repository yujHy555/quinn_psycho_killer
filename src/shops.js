import * as T from 'three'
import { box, mesh, tex } from './art.js'
import { finish as m } from './materials.js'

import { interiors, roomOpening } from './interiors.js'
import { galleryPane } from './gallery.js'
import { tenants } from './tenants.js'
export function shopMaterials() {
  const map = tex(2304, 480, (c) => {
    const colours = [
      '#732e20',
      '#15433e',
      '#a82d2a',
      '#243746',
      '#ffbc33',
      '#f7e8cf',
      '#201e2b',
      '#1b566c',
      '#8c294b',
    ]
    tenants.forEach(([name], i) => {
      c.save()
      c.translate((i % 6) * 384, Math.floor(i / 6) * 80)
      c.fillStyle = colours[i % 9]
      c.fillRect(0, 0, 384, 80)
      const ink = i % 9 === 4 || i % 9 === 5 ? '#162536' : i % 3 ? '#fff7e4' : '#ffdb8a'
      c.strokeStyle = c.fillStyle = ink
      if (i % 3 === 1) {
        c.lineWidth = 2
        c.strokeRect(7, 7, 370, 66)
      }
      if (i % 3 === 0) {
        c.fillRect(9, 9, 4, 62)
        c.fillRect(371, 9, 4, 62)
      }
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = [
        '900 50px sans-serif',
        'bold 49px serif',
        'bold 51px monospace',
        'italic 900 47px sans-serif',
        'bold 49px serif',
      ][i % 5]
      c.fillText(name, 192, 43, 340)
      c.restore()
    })
  })
  m.fascia = new T.MeshStandardMaterial({ map, roughness: 0.53, metalness: 0.082 })
  m.shopNight = { value: 0 }
  m.interiors = interiors(
    [m.rooms0, m.rooms1, m.rooms2, m.rooms3].map((a) => a.map),
    m.sky,
    m.shopNight,
  )
  m.shops = [m.fascia]
  m.fascia.userData.unshadowed = true
  m.interiors.userData.unshadowed = true
  m.pools = []
  const spillTexture = tex(128, 96, (c) => {
    const data = c.createImageData(128, 96)
    for (let v = 0; v < 96; v++)
      for (let u = 0; u < 128; u++) {
        const t = v / 95,
          r = Math.abs((u - 63.5) / 63.5)
        const a = Math.min(1, Math.max(0, (0.82 + t * 0.18 - r) / (0.1 + 0.42 * t)))
        data.data.set([255, 255, 255, Math.round(255 * a * (1 - t) ** 2)], 4 * (v * 128 + u))
      }
    c.putImageData(data, 0, 0)
  })
  m.shopSpill = new T.MeshBasicMaterial({
    color: 0xffb458,
    map: spillTexture,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })

  Object.assign(m.fascia, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 })
}

const panels = new Map()
function sheet(g, mat, n, cols, rows, x, y, z, w, h) {
  const key = n
  let geo = panels.get(key)
  if (!geo) {
    geo = new T.PlaneGeometry()
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const u = ((n % cols) + 0.5 + (uv.getX(i) - 0.5) * 0.99) / cols
      const v = 1 - (Math.floor(n / cols) + 0.5 + (0.5 - uv.getY(i)) * 0.96) / rows
      uv.setXY(i, u, v)
    }
    panels.set(key, geo)
  }
  const panel = mesh(g, geo, mat, x, y, z)
  panel.scale.set(w, h, 1)
  panel.castShadow = panel.receiveShadow = false
}
export function windowDisplay(g, id, x, y, z, w, h, gallery = false) {
  // A single instanced pool per window, collected before the district
  // is baked and graded. Shorten it on the narrow perimeter pavement.
  const length = gallery ? 3.34 : h > 2 ? 1.53 : 2.37
  const matrix = new T.Matrix4().makeRotationX(-Math.PI / 2)
  matrix.scale(new T.Vector3(gallery ? 6.4 : w * 1.16, length, 1))
  matrix.setPosition(x, 0.164, z + 0.06 + length * 0.5)
  g.updateMatrix()
  m.pools.push(matrix.premultiply(g.matrix))
  if (gallery) {
    const width = w - 0.086
    m.gallery = galleryPane(m.galleryCube, m.sky, width, h)
    const pane = mesh(g, new T.PlaneGeometry(width, h), m.gallery, x, y, z + 0.013)
    pane.castShadow = pane.receiveShadow = false
    for (const side of [-1, 1]) {
      const edge = x + side * (width - 0.029) * 0.5
      box(g, '#211f1a', edge, y, z + 0.035, 0.044, h, 0.048)
      box(g, m.gold, edge - side * 0.03, y, z + 0.046, 0.012, h, 0.025)
    }
    box(g, m.gold, x, y - h * 0.5 + 0.023, z + 0.08, width, 0.037, 0.087)
    return
  }
  const pane = mesh(g, roomOpening(id, w, h, y), m.interiors, x, y, z + 0.012)
  pane.castShadow = pane.receiveShadow = false
  for (const side of [-1, 1]) {
    const edge = x + side * (w - 0.037) * 0.5
    box(g, '#262125', edge, y, z + 0.027, 0.038, h, 0.042)
  }
  box(g, '#625049', x, y - h / 2 + 0.017, z + 0.032, w, 0.034, 0.077)
}
export function shopLights(root) {
  const spill = new T.InstancedMesh(new T.PlaneGeometry(), m.shopSpill, m.pools.length)
  m.pools.forEach((matrix, i) => spill.setMatrixAt(i, matrix))
  m.pools.length = 0
  root.add(spill)
  return () => {
    spill.visible = m.shopNight.value > 0.012
  }
}
export function fascia(g, id, x, y, z, w, h) {
  sheet(g, m.fascia, id % tenants.length, 6, 6, x, y, z, Math.min(w, h * 8.45), h)
}
