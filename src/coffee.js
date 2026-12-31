import * as T from 'three'
import { bake, box, cyl, group, mesh, plane, ring, stick, tex, V } from './art.js'
import { finish as m } from './materials.js'
import { ra } from './coffeeStop.js'
import { windowDisplay } from './shops.js'

const jade = '#073c3e',
  onyx = '#191722',
  ochre = '#c68844',
  sand = '#e8b976'
const gold = '#ffd178',
  cream = '#fff1be',
  blue = '#11848a'
const PI = Math.PI

// All the illuminated lettering and the winged sun share one transparent atlas.
function artwork() {
  const map = tex(1536, 1024, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    function text(str, font, color, x, y) {
      c.font = font
      c.fillStyle = color
      c.fillText(str, x, y)
    }
    function circle(x, y, r, col) {
      c.fillStyle = col
      c.beginPath()
      c.arc(x, y, r, 0, 2 * PI)
      c.fill()
    }
    function poly(points, fill) {
      c.beginPath()
      for (const [x, y] of points) c.lineTo(x, y)
      c.closePath()
      c.fillStyle = fill
      c.fill()
      c.strokeStyle = '#512919'
      c.lineWidth = 3
      c.stroke()
    }
    // Enamel feathers taper to follow the leading edge of each wing.
    for (const s of [-1, 1]) {
      c.save()
      c.translate(768, 0)
      c.scale(s, 1)
      poly(
        [
          [0, 104],
          [280, 76],
          [740, 29],
          [606, 211],
          [144, 330],
          [0, 244],
        ],
        gold,
      )
      for (let i = 0; i < 15; i++) {
        const x = 90 + i * 41,
          y = 138 - 5.9 * i
        poly(
          [
            [x, y],
            [x + 41, y - 6],
            [x - 39, 309 - i * 7.3],
            [x - 83, 322 - i * 7.3],
          ],
          i % 4 === 3 ? gold : i % 2 ? '#10848a' : '#0f626f',
        )
        poly(
          [
            [x - 5, y - 36],
            [x + 36, y - 42],
            [x + 18, y + 28],
            [x - 23, y + 38],
          ],
          i % 2 ? '#0b414a' : '#133054',
        )
      }
      poly(
        [
          [30, 101],
          [732, 34],
          [705, 67],
          [40, 148],
        ],
        gold,
      )
      c.restore()
    }
    for (const [r, color] of [
      [168, '#542516'],
      [161, gold],
      [146, jade],
      [134, gold],
      [118, '#9f381c'],
    ])
      circle(768, 185, r, color)
    const sun = c.createLinearGradient(0, 74, 0, 303)
    sun.addColorStop(0, '#fff385')
    sun.addColorStop(0.54, '#ffa725')
    sun.addColorStop(1, '#e05516')
    circle(768, 185, 111, sun)
    // A rising sun above an espresso cup.
    c.strokeStyle = cream
    c.lineWidth = 11
    c.beginPath()
    c.arc(818, 198, 21, -PI / 2, PI / 2)
    c.stroke()
    c.fillStyle = cream
    c.beginPath()
    c.arc(764, 174, 55, 0, PI)
    c.fill()
    c.fillRect(699, 236, 132, 7)
    for (let i = -1; i < 2; i++) {
      const x = 765 + i * 27
      c.lineWidth = 8
      c.beginPath()
      c.moveTo(x, 160)
      c.bezierCurveTo(x + 17, 144, x - 15, 131, x + 6, 112)
      c.stroke()
    }
    c.fillStyle = jade
    c.fillRect(0, 380, 1536, 210)
    c.fillStyle = gold
    for (const y of [391, 575]) c.fillRect(0, y, 1536, 4)
    for (const x of [76, 1460]) {
      for (const t of [-1, 0, 1]) {
        const a = x + t * 38
        poly(
          [
            [a, 443],
            [a + 17, 484],
            [a, 525],
            [a - 17, 484],
          ],
          t ? blue : gold,
        )
      }
    }
    text('R A   C O F F E E', 'bold 134px Georgia,serif', cream, 768, 494)
    c.fillStyle = jade
    c.fillRect(0, 610, 1016, 178)
    text('DRIVE THRU', 'bold 66px sans-serif', gold, 260, 702)
    text('EXIT   →', 'bold 76px sans-serif', gold, 789, 702)
    c.fillStyle = onyx
    c.fillRect(1036, 610, 500, 414)
    text('RA  /  MENU', 'bold 51px Georgia,serif', gold, 1286, 667)
    for (const [i, str] of [
      'ESPRESSO      24',
      'FLAT WHITE    32',
      'ICED LATTE    38',
      'SUN BREW     42',
    ].entries())
      text(str, 'bold 34px monospace', cream, 1286, 746 + i * 69)
    c.fillStyle = jade
    c.fillRect(0, 806, 1016, 218)
    text('P I C K   U P', 'bold 114px sans-serif', cream, 508, 922)
  })
  const material = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: '#ffd597',
    emissiveIntensity: 0.28,
    alphaTest: 0.45,
    roughness: 0.47,
  })
  material.userData.unshadowed = true
  return material
}

function panel(g, mat, id, x, y, z, w, h, angle = 0) {
  const [a, b, c, d] = [
    [0, 0, 1536, 369],
    [2, 382, 1534, 588],
    [2, 612, 516, 786],
    [1038, 612, 1534, 1022],
    [2, 808, 1013, 1022],
    [524, 612, 1013, 786],
  ][id]
  const geo = new T.PlaneGeometry(w, h),
    uv = geo.attributes.uv
  for (let j = 0; j < 4; j++)
    uv.setXY(j, (a + (c - a) * uv.getX(j)) / 1536, 1 - (d - (d - b) * uv.getY(j)) / 1024)
  mesh(g, geo, mat, x, y, z).rotation.x = angle
}

function pyramid(g, letters) {
  // Straight horizontal masonry courses and staggered joints. Each face
  // uses triangular UVs so the stones keep their width right up to the cap.
  const stone = tex(1024, 1024, (c) => {
    let seed = 287
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    c.fillStyle = '#855129'
    c.fillRect(0, 0, 1024, 1024)
    for (let j = 0; j < 32; j++) {
      let x = -rand() * 84
      while (x < 1024) {
        const w = 48 + rand() * 56,
          y = 32 * j
        c.fillStyle = 'hsl(' + (32 + rand() * 6) + ' 65% ' + (60 + rand() * 14) + '%)'
        c.fillRect(x + 1, y + 1, w - 2, 31)
        c.fillStyle = '#fff6'
        c.fillRect(x + 2, y + 2, w - 3, 1.8)
        c.fillStyle = '#49261555'
        c.fillRect(x + 1, y + 30, w - 1, 1.5)
        x += w
      }
    }
    c.globalCompositeOperation = 'overlay'
    c.globalAlpha = 0.63
    c.drawImage(m.stone.map.image, 0, 0, 1024, 1024)
  })
  const mat = new T.MeshStandardMaterial({
    map: stone,
    color: '#bb9d89',
    roughness: 0.87,
    bumpMap: stone,
    bumpScale: 0.065,
    emissiveMap: stone,
    emissive: '#804111',
    emissiveIntensity: 0.22,
  })
  const a = 8.23,
    h = 10.43,
    y = 3.98,
    z = 3.02 - a
  for (let i = 0; i < 4; i++) {
    const face = group(g, 0, y, z)
    face.rotation.y = (i * PI) / 2
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute([-a, 0, a, a, 0, a, 0, h, 0], 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2))
    geo.computeVertexNormals()
    mesh(face, geo, mat, 0, 0, 0)
    stick(face, m.gold, V(a, 0, a), V(0, h, 0), 0.049, 0.024)
    if (i === 0) {
      const t = 0.314
      panel(face, letters, 0, 0, h * t + 0.026, a * (1 - t) + 0.034, 8.55, 2.17, -Math.atan(a / h))
    }
  }
  cyl(g, m.gold, 0, y + h - 0.605, z, 1.38, 1.25, 0, 4).rotation.y = PI / 4
  return mat
}

function cup(g, x, y, z) {
  cyl(g, cream, x, y + 0.072, z, 0.043, 0.144, 0.061)
  cyl(g, jade, x, y + 0.075, z, 0.052, 0.069, 0.059)
  cyl(g, onyx, x, y + 0.15, z, 0.065, 0.019)
}
function terrace(g, x, z) {
  const table = group(g, x, 0.15, z)
  cyl(table, onyx, 0, 0.032, 0, 0.23, 0.064, 0.18)
  cyl(table, onyx, 0, 0.37, 0, 0.048, 0.64)
  cyl(table, m.gold, 0, 0.709, 0, 0.409, 0.051, 0.409, 24)
  cyl(table, m.oak, 0, 0.747, 0, 0.422, 0.044, 0.422, 24)
  cup(table, 0.18, 0.77, -0.04)
  for (const s of [-1, 1]) {
    const a = group(table, s * 0.72, 0, 0.022)
    a.rotation.y = -s * 1.35
    for (const j of [-1, 1]) {
      for (const k of [-1, 1])
        stick(a, onyx, V(0.205 * j, 0, k * 0.204), V(0.155 * j, 0.444, k * 0.155), 0.018)
      stick(a, onyx, V(0.155 * j, 0.388, -0.15), V(0.175 * j, 0.91, -0.245), 0.019)
    }
    box(a, ochre, 0, 0.45, 0, 0.434, 0.053, 0.443)
    box(a, jade, 0, 0.488, 0, 0.43, 0.042, 0.42)
    for (let i = 0; i < 3; i++)
      box(
        a,
        i === 2 ? ochre : jade,
        0,
        0.701 + i * 0.091,
        -0.19 - 0.02 * i,
        0.427,
        0.076,
        0.042,
      ).rotation.x = -0.21
  }
}
function kiosk(g, letters, lit) {
  const k = group(g, 0, 0.15, 0)
  box(k, jade, 0, 0.405, 1.44, 3.29, 0.81, 2.88)
  for (let j = -16; j <= 16; j++) box(k, ochre, j * 0.097, 0.417, 2.858, 0.058, 0.77, 0.095)
  box(k, m.gold, 0, 0.847, 1.5, 3.47, 0.075, 2.995)
  box(k, onyx, 0, 0.914, 1.5, 3.55, 0.065, 3.02)
  box(k, onyx, 0, 1.803, 0.097, 3.28, 1.82, 0.18)
  for (let j = 0; j < 3; j++) {
    const y = 1.14 + j * 0.47
    box(k, m.oak, 0, y, 0.36, 3.27, 0.05, 0.368)
    box(k, lit, 0, y - 0.028, 0.478, 3.15, 0.017, 0.035)
    for (let i = -5; i <= 5; i++) {
      const x = 0.265 * i
      cyl(k, [sand, '#b34c2b', jade][(i + j + 6) % 3], x, y + 0.178, 0.34, 0.089, 0.303, 0.078)
      cyl(k, cream, x, y + 0.203, 0.34, 0.088, 0.101)
      cyl(k, m.gold, x, y + 0.338, 0.34, 0.085, 0.033)
    }
  }
  box(k, onyx, -0.88, 1.245, 1.83, 1.08, 0.598, 0.747)
  box(k, m.zinc, -0.88, 1.412, 1.86, 1.123, 0.266, 0.82)
  for (const x of [-1.15, -0.86, -0.57]) {
    cyl(k, onyx, x, 1.365, 2.285, 0.053, 0.056).rotation.x = PI / 2
    cup(k, x, 1.546, 1.9)
  }
  cup(k, -0.125, 0.948, 2.685)
  cup(k, 0.113, 0.948, 2.772)
  for (const s of [-1, 1]) {
    box(k, jade, s * 1.537, 1.806, 2.53, 0.132, 1.714, 0.162)
    box(k, m.gold, s * 1.537, 1.806, 2.625, 0.044, 1.714, 0.034)
  }
  box(k, onyx, 1.073, 1.521, 2.474, 0.916, 0.771, 0.064)
  panel(k, letters, 3, 1.073, 1.521, 2.517, 0.88, 0.733)
  box(k, lit, 0, 2.504, 1.98, 2.94, 0.066, 0.068)
  box(k, m.gold, 0, 2.661, 2.741, 3.639, 0.52, 0.466)
  panel(k, letters, 4, 0, 2.662, 2.986, 3.58, 0.467)
}
function pullThrough(g, letters) {
  // Leave the two existing signposts in a pedestrian refuge between the
  // carriageway and the pickup lane. Entry curves around the west post.
  const lane = ra.lane - ra.front + 3
  for (const s of [-1, 1]) {
    const line = [
      [0, lane + s * 1.53],
      [8.69, lane + s * 1.53],
      [10.91 + s * 0.69, lane + 0.61 + s * 1.38],
      [12.59 + s * 1.06, lane + 1.92 + s * 1.07],
      [14.26 + s * 1.26, lane + 4.15 + s * 0.85],
    ]
    for (const side of [-1, 1]) {
      for (let j = 1; j < line.length; j++) {
        const [a, b] = line[j - 1],
          [x, z] = line[j]
        box(
          g,
          m.yellow,
          side * (x + a) * 0.5,
          0.021,
          (b + z) * 0.5,
          Math.hypot(x - a, z - b),
          0.008,
          0.092,
        ).rotation.y = -Math.atan2(z - b, side * (x - a))
      }
    }
    for (let i = 0; i < 2; i++) {
      const x = s * (5.63 + i * 1.07)
      for (const v of [-1, 1])
        box(g, m.ivory, x, 0.023, lane + v * 0.32, 0.94, 0.008, 0.215).rotation.y = v * 0.8
    }
    box(g, m.ivory, s * 1.65, 0.023, lane, 0.1, 0.008, 2.34)
    const outer = s * 5.74
    box(g, jade, outer, 3.452, 3.017, 4.32, 0.799, 0.098)
    panel(g, letters, s === -1 ? 2 : 5, outer, 3.452, 3.084, 3.54, 0.74)
  }
}
export function raCoffee(root, game) {
  const g = group(root, 0, 0, ra.front - 3)
  const letters = artwork()
  const roof = pyramid(g, letters)
  const lit = new T.MeshBasicMaterial({ color: '#ffdc89' })
  // The terrace, including the counter, ends at the same face as its collider.
  box(g, m.kerb, 0, -0.85, -5.23, 16.5, 1.992, 16.46)
  box(g, m.pavers, 0, 0.148, 1.5, 16.46, 0.004, 3)
  box(g, jade, 0, 1.57, -6.675, 16.22, 2.85, 13.35)
  box(g, jade, 0, 3.368, -5.25, 16.45, 0.933, 16.5)
  box(g, m.gold, 0, 3.91, -5.25, 16.5, 0.14, 16.5)
  box(g, m.gold, 0, 2.924, -5.25, 16.5, 0.091, 16.5)
  box(g, onyx, 0, 3.476, 3.034, 6.97, 1.059, 0.189)
  panel(g, letters, 1, 0, 3.475, 3.148, 6.893, 1.02)
  for (const s of [-1, 1]) {
    const x = s * 4.83
    windowDisplay(g, s < 0 ? 12 : 25, x, 1.534, 0.013, 5.56, 2.45)
    for (const y of [0.292, 2.79]) box(g, m.gold, x, y, 0.079, 5.63, 0.06, 0.097)
    for (const dx of [-2.79, 2.79]) box(g, m.gold, x + dx, 1.54, 0.08, 0.053, 2.5, 0.095)
    for (const dx of [1.94, 7.82]) {
      const cx = dx * s
      cyl(g, sand, cx, 1.498, 2.464, 0.224, 2.536, 0.172, 16)
      cyl(g, onyx, cx, 0.268, 2.464, 0.317, 0.235, 0.286)
      cyl(g, blue, cx, 2.69, 2.464, 0.172, 0.32, 0.351, 16)
      for (const y of [0.422, 0.516, 2.383, 2.49, 2.852])
        cyl(g, m.gold, cx, y, 2.464, y > 2.8 ? 0.38 : y > 2 ? 0.2 : 0.245, 0.051, undefined, 16)
    }
    for (const dx of [3.47, 6.18]) {
      terrace(g, s * dx, 1.421)
      cyl(g, onyx, dx * s, 2.679, 1.413, 0.019, 0.413)
      cyl(g, m.gold, dx * s, 2.428, 1.413, 0.199, 0.133, 0.074, 16)
      cyl(g, lit, dx * s, 2.35, 1.413, 0.155, 0.047, 0.177)
    }
  }
  kiosk(g, letters, lit)
  pullThrough(g, letters)
  bake(g)
  return () => {
    g.visible = game.p.z < 136 && game.p.z > -285
    if (!g.visible) return
    const night = m.shopNight.value
    letters.emissiveIntensity = 0.35 + night * 1.16
    roof.emissiveIntensity = 0.11 + 0.68 * night
  }
}
