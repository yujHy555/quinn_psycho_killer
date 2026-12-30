import * as T from 'three'
import { box, cyl, tex, plane, basic, group, bake, stick, V, mesh } from './art.js'
import { finish as m } from './materials.js'
import { viaduct, deckY, yardDrop } from './layout.js'

// Vector artwork rasterised once at the physical aspect ratio of each panel.
function artwork(i, portrait = false) {
  const [lead, main, detail, a, b, accent] = [
    ['JOHANNESBURG', 'GOLDEN', 'HOUR   /   CITY TOURS', '#391945', '#f66c47', '#ffe276'],
    ['LIVE ON AIR', '94.6 FM', 'BRAAM   •   RADIO', '#201130', '#743fcd', '#59f7da'],
    ['SATURDAY', 'JUTA ST', 'NIGHT MARKET', '#081836', '#126879', '#ffae4c'],
    ['ROASTED IN JOZI', 'KOFFIE', 'DE KORTE   /   06 – 18', '#25142a', '#9f3834', '#ffcf85'],
  ][i]
  return tex(portrait ? 512 : 1024, portrait ? 800 : 480, (c, w, h) => {
    const grad = c.createLinearGradient(w * 0.4, 0, w * 0.84, h)
    grad.addColorStop(0, a)
    grad.addColorStop(1, b)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    const circle = (x, y, r, col) => {
      c.fillStyle = col
      c.beginPath()
      c.arc(x, y, r, 0, 6.29)
      c.fill()
    }
    const line = (x, y, u, v, width, color) => {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    }
    const cx = w * (portrait ? 0.58 : 0.789),
      cy = h * (portrait ? 0.65 : 0.48)
    const r = portrait ? 163 : 174
    circle(cx, cy, r, accent)
    if (i === 1) {
      for (let n = 0; n < 7; n++) circle(cx, cy, r - 16 - 17 * n, n % 2 ? accent : '#28203a')
      circle(cx, cy, 68, '#f45877')
      circle(cx, cy, 11, '#29193e')
      for (let j = 0; j < 43; j++) {
        const x = cx - 215 + j * 10,
          amp = 8 + 42 * Math.sin(j * 2.73) ** 2
        line(x, cy + 96 - amp, x, cy + 96 + amp, 5, '#f9d871')
      }
    } else if (i === 3) {
      c.save()
      c.translate(cx, cy)
      c.rotate(-0.31)
      c.strokeStyle = '#fdf5e9'
      c.lineWidth = 34
      c.beginPath()
      c.ellipse(111, 0, 47, 25, 0, 0, 7)
      c.stroke()
      for (const [n, col] of [
        [126, '#d8a37a'],
        [119, '#fffbeb'],
        [105, '#3f170d'],
        [94, '#b16629'],
        [84, '#e7ae5a'],
      ])
        circle(0, 0, n, col)
      for (let j = 0; j < 5; j++)
        for (const d of [-1, 1]) {
          c.beginPath()
          c.ellipse(d * (24 - j * 2), 44 - j * 19, 27 - j * 1.1, 7, -d * 0.41, 0, 7)
          c.fillStyle = '#fff2cd'
          c.fill()
        }
      line(0, -56, 0, 66, 5, '#fff2cd')
      c.restore()
    } else {
      for (let j = 0; j < 7; j++) line(cx - r, cy + 22 * j, cx + r, cy + 22 * j, j * 1.9, b)
      for (let j = 0; j < 55; j++) {
        const x = j * 22 - 10
        const y =
          h -
          (29 +
            Math.sin(j * 117) ** 2 * 62 +
            Math.max(0, 1 - Math.abs(x - cx) / 186) * 127 * Math.cos(j * 13) ** 2)
        c.fillStyle = '#211934'
        c.fillRect(x, y, 23, h - y)
        for (let col = 0; col < 3; col++)
          for (let k = y + 8; k < h; k += 12) {
            if (Math.sin(col * 37 + j * 4 + k) > 0) {
              c.fillStyle = accent
              c.fillRect(x + col * 6 + 3, k, 3, 5)
            }
          }
      }
      const t = cx - 38
      line(t, cy - 76, t, h, 14, '#231734')
      line(t, cy - 145, t, cy - 66, 4, '#231734')
      for (const [dy, l] of [
        [-80, 47],
        [-67, 65],
        [-55, 61],
        [-36, 35],
      ])
        line(t - l / 2, cy + dy, t + l / 2, cy + dy, 11, '#231734')
    }
    c.fillStyle = accent
    c.font = '900 27px sans-serif'
    c.fillText(lead, 43, portrait ? 82 : 105, w - 75)
    c.fillRect(44, portrait ? 103 : 128, 65, 6)
    c.fillStyle = '#fff9e5'
    c.font = 'italic 1000 ' + (portrait ? 108 : 144) + 'px sans-serif'
    c.fillText(main, 29, portrait ? 230 : 271, portrait ? w - 70 : 577)
    c.fillStyle = accent
    c.font = 'bold ' + (portrait ? 29 : 39) + 'px sans-serif'
    c.fillText(detail, 43, portrait ? 282 : 337, portrait ? w - 81 : 526)
    // Overlapping pools from the hood-mounted floods. No per-pixel light list.
    for (let k = 0; k < 3; k++) {
      const x = (w * (k + 0.5)) / 3
      const lamp = c.createRadialGradient(x, 0, 0, x, 0, h * 0.69)
      lamp.addColorStop(0, '#fff4c948')
      lamp.addColorStop(1, '#fff4c900')
      c.fillStyle = lamp
      c.fillRect(0, 0, w, h)
    }
    c.fillStyle = '#11111e24'
    for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1)
  })
}
export function adMaterials() {
  m.panels = Array.from({ length: 4 }, (_, i) => artwork(i))
  m.ads = [0, 1, 2, 3].map((i) => basic('#fff', { map: m.panels[i] }))
  m.led = new T.MeshStandardMaterial({ emissive: '#ffefc9', color: '#fff6d8', roughness: 0.23 })
}
// Local origin is the centre of the cabinet's rear face. Bolted edge
// channels surround the exposed face without running through the artwork.
function cabinet(g, w, h, depth, sign) {
  const lip = Math.min(0.135, w * 0.016)
  box(g, m.beam, 0, 0, depth / 2, w, h, depth)
  for (const side of [-1, 1]) {
    box(g, m.black, 0, (side * (h - lip)) / 2, depth + 0.028, w, lip, 0.056)
    box(g, m.black, (side * (w - lip)) / 2, 0, depth + 0.028, lip, h - 2 * lip, 0.056)
    box(g, m.aluminium, (side * (w + 0.024)) / 2, 0, depth / 2, 0.024, h, depth)
  }
  plane(g, sign, 0, 0, depth + 0.018, w - 2 * lip, h - 2 * lip, 0)
  for (let k = -1; k <= 1; k++) {
    const x = (w * k) / 3,
      y = h / 2
    box(g, m.iron, x, y + 0.048, depth + 0.254, 0.056, 0.096, 0.714)
    const light = group(g, x, y + 0.011, depth + 0.69)
    light.rotation.x = -0.52
    box(light, m.black, 0, 0, 0, w * 0.105, 0.127, 0.239)
    box(light, m.led, 0, -0.075, 0, w * 0.092, 0.023, 0.186)
  }
}
export function wallBoard(root, z, index) {
  const frame = group(root, 5.94, 5.29, z)
  for (let d of [-1, 1]) {
    const x = d * 2.06
    box(frame, m.iron, x, 0, 0.056, 0.124, 2.61, 0.112)
    for (const s of [-1, 1]) box(frame, m.aluminium, x, s * 0.99, 0.215, 0.097, 0.099, 0.206)
  }
  cabinet(group(frame, 0, 0, 0.318), 5.59, 2.73, 0.207, m.ads[index])
}
export function railBoard(scene) {
  // In the service strip halfway between tracks, clear of train loading gauges.
  const z = 192.825,
    ad = group(scene, viaduct(z) + 18.64, deckY(z), z)
  const y0 = -13.99 - yardDrop - deckY(z)
  box(ad, m.kerb, 0, y0 + 0.66, 0, 3.54, 1.32, 2.74)
  cyl(ad, m.iron, 0, (y0 + 1.32 + 3.78) / 2, 0, 0.478, 3.78 - y0 - 1.32, 0.394, 16)
  for (let y of [-9.51, -2.8, 3.46]) cyl(ad, m.aluminium, 0, y, 0, 0.488, 0.095, 0.488, 16)
  const bottom = 3.78
  box(ad, m.iron, 0, bottom + 0.163, 0, 14.51, 0.326, 0.704)
  for (let k = -3; k <= 3; k++) {
    box(ad, m.aluminium, k * 2.24, 7.736, 0, 0.128, 7.26, 0.344)
    if (k < 3)
      for (let j = 0; j < 3; j++)
        stick(
          ad,
          m.beam,
          V(k * 2.24, 4.23 + 2.37 * j, 0),
          V((k + 1) * 2.24, 6.54 + 2.37 * j, 0),
          0.051,
          0.051,
          5,
        )
  }
  for (const side of [-1, 1]) {
    const face = group(ad, 0, 7.74, side * 0.172)
    face.rotation.y = side === 1 ? 0 : Math.PI
    cabinet(face, 15.21, 7.26, 0.204, m.ads[side === 1 ? 2 : 3])
    box(face, m.aluminium, 0, -3.96, 0.616, 15.3, 0.09, 0.77)
    for (let k = -4; k <= 4; k++) box(face, m.iron, k * 1.8, -4.077, 0.641, 0.089, 0.144, 0.941)
  }
  bake(ad, false)
  return ad
}

function routeSign(j) {
  return basic('#ffffff', {
    map: tex(1024, 110, (c, w, h) => {
      c.fillStyle = '#112b37'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#ffba26'
      c.fillRect(0, 0, 142, h)
      c.fillRect(w - 17, 0, 17, h)
      c.font = '900 75px sans-serif'
      c.fillStyle = '#12202d'
      c.fillText(j ? 'B1' : 'B2', 18, 81)
      c.fillStyle = '#f6faed'
      c.font = 'bold 58px sans-serif'
      c.fillText(j ? 'DE KORTE ST' : 'JUTA STREET', 177, 75, 509)
      c.font = 'bold 25px sans-serif'
      c.fillStyle = '#ffc144'
      c.fillText('BRAAMFONTEIN', 737, 46)
      c.fillStyle = '#ddedef'
      c.fillText('Fountain Square', 737, 80)
    }),
  })
}
function timetable() {
  return basic('white', {
    map: tex(384, 640, (c, w, h) => {
      c.fillStyle = '#f5f3e7'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#173a43'
      c.fillRect(0, 0, w, 74)
      c.fillStyle = '#fff'
      c.font = 'bold 31px sans-serif'
      c.fillText('Routes & times', 22, 47)
      for (const [i, name] of [
        'Constitution Hill',
        'Jorissen Street',
        'De Korte Street',
        'Fountain Square',
        'Juta Street',
        'Park Station',
      ].entries()) {
        const y = 114 + i * 58
        c.fillStyle = '#277074'
        c.fillRect(47, Math.max(112, y - 58), 8, 58)
        c.fillStyle = i === 3 ? '#e88416' : '#16333c'
        c.beginPath()
        c.arc(50, y, 13, 0, 6.29)
        c.fill()
        c.font = 'bold 25px sans-serif'
        c.fillText(name, 89, y + 8, 267)
      }
      c.fillStyle = '#eeab28'
      c.fillRect(0, 453, w, 47)
      c.fillStyle = '#183745'
      c.font = 'bold 24px sans-serif'
      c.fillText('MONDAY – FRIDAY', 24, 486)
      for (let j = 0; j < 3; j++)
        c.fillText(
          ['05:30 – 09:00      10 min', '09:00 – 15:30      15 min', '15:30 – 19:00      10 min'][
            j
          ],
          22,
          536 + j * 39,
        )
    }),
  })
}
let schedule
export function shelter(root, t, glass) {
  const { x, z, s } = t
  const a = group(root, x, 0.15, z)
  a.rotation.y = s < 0 ? Math.PI : 0
  const bench = '#89512a',
    frame = '#203842',
    trim = '#d5d7ca',
    edge = '#fdad22'
  // Cantilever roof section with fascia, rain gutter and recessed luminaires.
  const roof = group(a, 0, 2.677, 0)
  roof.rotation.x = -0.032
  box(roof, frame, 0, 0, 0, 5.65, 0.123, 2.127)
  box(roof, trim, 0, 0.076, 0, 5.62, 0.029, 2.086)
  for (let j = -8; j <= 8; j++) box(roof, m.aluminium, j * 0.329, 0.098, 0, 0.038, 0.015, 2.05)
  box(roof, edge, 0, 0.01, 1.081, 5.66, 0.09, 0.035)
  box(roof, m.iron, 0, -0.041, -1.116, 5.64, 0.105, 0.105)
  for (const j of [-1, 1]) {
    box(roof, m.led, 1.23 * j, -0.071, -0.19, 1.98, 0.019, 0.107)
    box(roof, m.aluminium, 2.838 * j, 0.01, 0, 0.026, 0.144, 2.125)
  }
  for (const side of [-1, 1]) box(a, frame, side * 1.79, 2.637, 0.945, 0.108, 0.027, 0.061)
  const title = group(a, 0, 2.411, 0.945)
  box(title, frame, 0, 0, 0, 3.94, 0.435, 0.081)
  plane(title, routeSign(s < 0), 0, 0, 0.045, 3.87, 0.411, 0)
  // Transparent laminated rear glass with slim silicone joints and a
  // continuous high-visibility band. Keep the middle bay for the route map.
  const posts = [-2.63, -0.86, 0.86, 2.63]
  for (const x of posts) {
    box(a, frame, x, 1.301, -0.91, 0.091, 2.602, 0.102)
    box(a, trim, x - 0.013, 1.31, -0.856, 0.032, 2.582, 0.006)
    box(a, m.iron, x, 0.046, -0.91, 0.176, 0.092, 0.192)
  }
  for (let j = 0; j < 3; j++) {
    const mid = (posts[j + 1] + posts[j]) / 2,
      w = posts[j + 1] - posts[j] - 0.091
    plane(a, glass, mid, 1.363, -0.907, w, 2.336, 0)
    for (const y of [0.182, 2.544]) box(a, frame, mid, y, -0.907, w, 0.026, 0.068)
    for (const y of [1.21, 1.306]) box(a, y < 1.25 ? trim : edge, mid, y, -0.906, w, 0.025, 0.012)
  }
  schedule ??= timetable()
  box(a, frame, 0, 1.696, -0.853, 0.612, 0.992, 0.108)
  plane(a, schedule, 0, 1.696, -0.795, 0.561, 0.937, 0)
  for (const side of [-1, 1]) {
    const x = side * 2.63
    for (const v of [-1, 1]) {
      if (v > 0) {
        box(a, frame, x, 1.325, 0.91, 0.091, 2.65, 0.102)
        box(a, m.iron, x, 0.046, 0.91, 0.176, 0.092, 0.192)
      }
      box(a, m.aluminium, x, 1.336, v * 0.816, 0.108, 2.46, 0.068)
    }
    // Switch the narrow ad and transparent return at opposing stops.
    if (side === s) {
      box(a, m.black, x, 1.337, 0, 0.114, 2.448, 1.56)
      const poster = basic('#fff', { map: artwork(s > 0 ? 3 : 1, true) })
      for (const face of [-1, 1]) {
        const ad = plane(a, poster, x + face * 0.062, 1.337, 0, 1.467, 2.31, 0)
        ad.rotation.y = (face * Math.PI) / 2
      }
    } else {
      plane(a, glass, x, 1.337, 0, 1.56, 2.283, 0).rotation.y = (side * Math.PI) / 2
      for (const y of [0.166, 2.508]) box(a, frame, x, y, 0, 0.075, 0.061, 1.56)
      for (const y of [1.21, 1.306]) box(a, edge, x, y, 0, 0.018, 0.027, 1.56)
    }
  }
  // Timber seat on cast steel uprights with individual arm dividers.
  for (const x of [-1.58, 0, 1.58]) {
    box(a, m.iron, x, 0.046, -0.449, 0.177, 0.092, 0.389)
    box(a, frame, x, 0.24, -0.452, 0.09, 0.296, 0.129)
    box(a, frame, x, 0.413, -0.45, 0.082, 0.05, 0.565)
    stick(a, frame, V(x, 0.438, -0.665), V(x, 1.069, -0.822), 0.031)
    for (let z of [-0.31, -0.609]) cyl(a, m.aluminium, x, 0.628, z, 0.021, 0.252, 0.021, 8)
    stick(a, m.aluminium, V(x, 0.754, -0.61), V(x, 0.754, -0.31), 0.024)
  }
  for (let i = 0; i < 5; i++) box(a, m.oak, 0, 0.469, -0.67 + i * 0.109, 3.744, 0.062, 0.098)
  for (let i = 0; i < 3; i++)
    box(a, bench, 0, 0.721 + 0.119 * i, -0.662 - i * 0.029, 3.744, 0.102, 0.053).rotation.x = -0.23
  bake(a)
}
export function signage(root, game) {
  const rail = railBoard(root)
  let phase = -1
  return () => {
    rail.visible = game.p.z > 8 && game.p.z < 412
    const night = Math.min(1, Math.max(0, (Math.abs(game.clock - 720) - 320) / 54))
    m.led.emissiveIntensity = 0.24 + night * 3.3
    const next = Math.floor(game.time / 9)
    if (next !== phase) {
      phase = next
      m.ads.forEach((a, i) => (a.map = m.panels[(phase + i) % 4]))
    }
    m.ads.forEach((a) => a.color.setScalar(1 + night * 0.31))
  }
}
