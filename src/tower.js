import * as T from 'three'
import { finish as m, contact } from './materials.js'
import { V, group, stick, box, ring, cyl, ball, pipe, mesh, plane, tex, repeat, shadow } from './art.js'
import { TAU } from './sim.js'
import { plank } from './timber.js'

export function tankMaterials() {
  m.bands = new T.MeshStandardMaterial({
    map: m.zinc.map,
    color: '#4d4852',
    roughness: 0.49,
    metalness: 0.49,
  })
  m.copper = new T.MeshStandardMaterial({
    map: m.zinc.map,
    color: '#dd8144',
    metalness: 0.36,
    roughness: 0.43,
  })
  m.patina = new T.MeshStandardMaterial({
    map: repeat(m.zinc.map, 7, 1),
    color: '#427575',
    roughness: 0.53,
    metalness: 0.35,
  })
  const plaque = tex(512, 300, (c) => {
    c.fillStyle = '#273f4b'
    c.fillRect(0, 0, 512, 300)
    c.strokeStyle = '#fbd59d'
    c.lineWidth = 7
    c.strokeRect(12, 12, 488, 276)
    c.textAlign = 'center'
    c.fillStyle = '#fff2c9'
    c.font = '900 66px Nunito Sans'
    c.fillText('MERIDIAN', 256, 94)
    c.font = '88px Lilita One'
    c.fillText('WATER', 256, 186)
    c.font = '900 36px Nunito Sans'
    c.fillText('—  EST.  1898  —', 256, 248)
  })
  m.plaque = new T.MeshLambertMaterial({ map: plaque })
}
export function tower(root, h, detail = true) {
  const frame = m.beam,
    band = m.bands,
    brass = m.gold,
    H = h - 4.09
  const g = group(root)
  if (!detail) {
    for (let s of [-1, 1])
      for (let d of [-1, 1]) {
        box(g, frame, s, 1.5, d, 0.19, 3, 0.19)
        stick(g, frame, V(s, 0.3, d), V(-s, 2.81, d), 0.048)
      }
    cyl(g, m.tank, 0, 3 + H * 0.5, 0, 1.47, H, 1.47, 24)
    for (let y of [3.08, 3.39, 3 + H - 0.18]) cyl(g, band, 0, y, 0, 1.52, 0.09, 1.52, 24)
    cyl(g, m.patina, 0, 3.41 + H, 0, 1.66, 0.87, 0.084, 24)
    return
  }
  const level = 3.07,
    top = level + H
  // Flanged steel support legs on masonry shoes, with cross braces and gussets.
  for (let s of [-1, 1])
    for (let d of [-1, 1]) {
      const foot = group(g, s * 1.029, 0, d * 1.029)
      contact(foot, 0.89, 0.89)
      box(foot, m.capstone, 0, 0.09, 0, 0.567, 0.18, 0.567)
      box(foot, band, 0, 0.213, 0, 0.456, 0.071, 0.452)
      box(foot, frame, 0, 1.53, 0, 0.061, 2.62, 0.196)
      for (let k of [-1, 1]) {
        box(foot, frame, 0, 1.53, k * 0.102, 0.213, 2.62, 0.041)
        for (let l of [-1, 1]) cyl(foot, m.copper, l * 0.16, 0.258, k * 0.161, 0.031, 0.031, 0.031, 6)
      }
      for (let y of [0.46, 2.53]) {
        box(foot, band, 0, y, d * 0.136, 0.28, 0.339, 0.025)
        for (let t of [-1, 1])
          cyl(foot, brass, 0, y + 0.105 * t, d * 0.16, 0.034, 0.032, 0.034, 6).rotation.x = Math.PI / 2
      }
      stick(g, frame, V(s * 1.029, 0.45, d * 1.029), V(-s * 1.029, 2.62, d * 1.029), 0.053, 0.053, 5)
      stick(g, frame, V(d * 1.029, 0.45, s * 1.029), V(d * 1.029, 2.62, -s * 1.029), 0.053, 0.053, 5)
    }
  for (let side of [-1, 1]) {
    box(g, frame, side * 1.035, 2.827, 0, 0.206, 0.218, 3.61)
    box(g, m.copper, 0, 2.889, side * 1.64, 3.61, 0.147, 0.116)
  }
  for (let k = 0; k < 12; k++) plank(g, 0, 3, k * 0.302 - 1.661, 3.65, 0.14, 0.297, 2 * k)
  const count = 38
  cyl(g, band, 0, level + H * 0.5, 0, 1.435, H, 1.435, 48)
  for (let i = 0; i < count; i++) {
    const angle = (i * TAU) / count,
      radial = group(g)
    radial.rotation.y = angle
    plank(radial, 0, level + H * 0.5, 1.446, 0.236, H, 0.098, i + 9, true)
    if (i % 3 === 0) {
      for (let t of [0.085, 0.915]) {
        box(radial, band, 0, level + t * H, 1.542, 0.116, 0.135, 0.033)
        cyl(radial, m.copper, 0, level + t * H, 1.578, 0.036, 0.047, 0.036, 6).rotation.x = Math.PI / 2
      }
    }
  }
  for (let t of [0.085, 0.25, 0.76, 0.915]) cyl(g, band, 0, level + t * H, 0, 1.528, 0.068, 1.528, 48)
  // Standing seam copper roof and rolled eave.
  cyl(g, band, 0, top, 0, 1.748, 0.106, 1.748, 48)
  cyl(g, m.patina, 0, top + 0.448, 0, 1.728, 0.867, 0.104, 48)
  ring(g, m.copper, 0, top + 0.014, 0, 1.733, 0.036, 56).rotation.x = Math.PI / 2
  for (let i = 0; i < 16; i++) {
    const angle = (i * TAU) / 16
    stick(
      g,
      m.bands,
      V(1.73 * Math.sin(angle), top + 0.049, 1.73 * Math.cos(angle)),
      V(0, top + 0.976, 0),
      0.015,
      0.012,
      5,
    )
  }
  cyl(g, m.copper, 0, top + 0.915, 0, 0.212, 0.142, 0.136, 18)
  ball(g, brass, 0, top + 1.02, 0, 0.109)
  // Riser, flanges, shutoff wheel and access ladder.
  pipe(
    g,
    m.copper,
    [
      V(0.44, 3.04, 0),
      V(0.44, 1.25, 0),
      V(0.44, 0.49, 0.16),
      V(0.44, 0.39, 0.91),
      V(0.44, 0.3, 1.47),
      V(0.44, 0, 1.53),
    ],
    0.129,
    28,
  )
  for (let y of [0.77, 1.06, 2.56]) cyl(g, band, 0.44, y, 0, 0.194, 0.087, 0.194, 16)
  stick(g, brass, V(0.44, 1.22, 0.09), V(0.44, 1.22, 0.39), 0.048)
  ring(g, m.copper, 0.44, 1.22, 0.39, 0.229, 0.034, 28)
  for (let i = 0; i < 5; i++)
    stick(
      g,
      m.copper,
      V(0.44, 1.22, 0.39),
      V(0.44 + 0.228 * Math.sin((i * TAU) / 5), 1.22 + 0.228 * Math.cos((i * TAU) / 5), 0.39),
      0.019,
    )
  const ladder = group(g)
  ladder.rotation.y = 0.897
  for (let x of [-0.253, 0.253]) {
    pipe(
      ladder,
      frame,
      [V(x, 0.28, 1.9), V(x, 2.65, 1.9), V(x, 3.72, 1.9), V(x, 3.81, 1.754), V(x, 3.65, 1.58)],
      0.041,
    )
    for (let y of [1.03, 2.73]) stick(ladder, frame, V(x, y, 1.9), V(x, y, 1.19), 0.034)
  }
  for (let y = 0.39; y < 3.31; y += 0.325)
    stick(ladder, m.copper, V(-0.252, y, 1.9), V(0.252, y, 1.9), 0.031)
  const label = group(g)
  label.rotation.y = root.position.x < 0 ? 0.375 : -0.375
  box(label, band, 0, level + H * 0.505, 1.515, 1.254, 0.744, 0.092)
  plane(label, m.plaque, 0, level + H * 0.505, 1.566, 1.235, 0.722, 0)
}
