import * as T from 'three'
import { box, mesh, tex } from './art.js'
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
  // Width of each 3:2 photo in metres, calibrated to the depicted goods.
  // The bike fills 92% of its frame, one trainer spans about 28%.
  const width = [
    1.15, 1.24, 1.13, 1.53, 1.62, 2.72, 1.04, 2.53, 1.47, 1.98, 0.69, 0.56, 2.31, 1.42, 1.37, 1.89,
    0.91, 0.54,
  ][photo]
  const rows = Math.max(1, Math.floor((h - 0.04) / (width / 1.5 + 0.045)))
  const cols = Math.max(1, Math.floor(w / (width + 0.055)))
  const pw = Math.min(width, w - 0.035),
    ph = Math.min(width / 1.5, h - 0.035)
  const finish = ['#493128', '#233031', '#372523'][id % 3]
  box(g, finish, x, y, z - 0.013, w, h, 0.023)
  for (let r = 0; r < rows; r++) {
    const py = y + (r - (rows - 1) / 2) * (ph + 0.045)
    for (let j = 0; j < cols; j++) {
      const px = x + (j - (cols - 1) / 2) * (pw + 0.055)
      sheet(
        g,
        m.shops[Math.floor(photo / 9)],
        photo % 9,
        3,
        3,
        px,
        py,
        z + 0.009,
        pw,
        ph,
        pw / width,
      )
    }
    box(g, '#a07951', x, py - ph / 2 - 0.015, z + 0.014, w, 0.029, 0.045)
  }
  for (let s of [-1, 1]) {
    const edge = x + s * ((cols * pw + (cols - 1) * 0.055) / 2 + 0.012)
    box(g, '#211e1d', edge, y, z + 0.014, 0.025, h, 0.04)
  }
}
export function fascia(g, id, x, y, z, w, h) {
  sheet(g, m.fascia, id % tenants.length, 6, 6, x, y, z, Math.min(w, h * 8.45), h)
}
