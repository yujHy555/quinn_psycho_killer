import * as T from 'three'
import { mesh, tex } from './art.js'
import { finish as m } from './materials.js'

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
  m.shops = [m.displays, m.retail].map(
    ({ map }) =>
      new T.MeshStandardMaterial({
        map,
        roughness: 0.215,
        metalness: 0.145,
        envMapIntensity: 0.75,
      }),
  )
  m.shops.push(m.fascia)
}

const panels = new Map()
function sheet(g, mat, n, cols, rows, x, y, z, w, h, crop = 1) {
  const key = [cols, n, crop].join('/')
  let geo = panels.get(key)
  if (!geo) {
    geo = new T.PlaneGeometry()
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const u = ((n % cols) + 0.5 + (uv.getX(i) - 0.5) * crop * (cols === 6 ? 0.99 : 0.96)) / cols
      const v =
        1 - (Math.floor(n / cols) + 0.5 + (0.5 - uv.getY(i)) * (cols === 6 ? 0.96 : 0.966)) / rows
      uv.setXY(i, u, v)
    }
    panels.set(key, geo)
  }
  const panel = mesh(g, geo, mat, x, y, z)
  panel.scale.set(w, h, 1)
  panel.castShadow = false
}
export function windowDisplay(g, id, x, y, z, w, h) {
  const photo = tenants[id % tenants.length][1]
  // Crop only the sides of narrow bays to keep circular products round.
  const fraction = Math.max(0.65, Math.min(1, Math.round((20 * w) / h / 1.5) / 20))
  sheet(g, m.shops[Math.floor(photo / 9)], photo % 9, 3, 3, x, y, z, w, h, fraction)
}
export function fascia(g, id, x, y, z, w, h) {
  sheet(g, m.fascia, id % tenants.length, 6, 6, x, y, z, Math.min(w, h * 8.45), h)
}
