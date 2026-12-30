import * as T from 'three'
import { V, box, pipe, tex, plane, rng } from './art.js'

// Painted cut-outs leave the brickwork visible between splashes and type.
export function artwork(m) {
  const schemes = [
    ['JOZI', '#02bec3', '#fc6f35', '#ffe384'],
    ['BRAAM', '#ef5f87', '#4acfc6', '#ffdc7a'],
    ['JUTA', '#ef9b22', '#f04863', '#ffe99a'],
    ['MEOW!', '#685bc4', '#e24851', '#53e3cd'],
    ['EGOLI', '#387790', '#ed8833', '#ffd467'],
    ['PULSE', '#ed4975', '#ffa629', '#4dffcf'],
  ]
  m.murals = schemes.map(([word, a, b, c], n) => {
    const map = tex(1024, 512, (g) => {
      const ink = '#201d37'
      const disc = (x, y, r, paint) => {
        g.fillStyle = paint
        g.beginPath()
        g.arc(x, y, r, 0, 7)
        g.fill()
      }
      const poly = (paint, ...p) => {
        g.fillStyle = paint
        g.beginPath()
        for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
        g.closePath()
        g.fill()
      }
      for (let i = 0; i < 85; i++) {
        const x = 84 + rng() * 851,
          y = 76 + rng() * 364,
          p = [a, b, ink, c][i % 4]
        disc(x, y, rng() * 19, p)
        if (i % 4 === 1) {
          g.fillRect(x, y, 3, 38)
          disc(x + 1, y + 36, 3, p)
        }
      }
      poly(
        ink,
        21,
        375,
        228,
        100,
        386,
        135,
        522,
        42,
        541,
        119,
        976,
        68,
        876,
        234,
        999,
        286,
        732,
        411,
        631,
        381,
        213,
        470,
      )
      for (let i = 0; i < 12; i++) {
        const x = 50 + i * 68
        poly(
          [a, b, c][(i + n) % 3],
          x,
          411 - i * 5,
          x + 122,
          121 + i * 3,
          x + 162,
          83 + i * 4,
          x + 105,
          376 - i * 4,
        )
      }
      // Alley-cat stencil beside the hand-painted wordmark.
      g.save()
      if (n % 2) {
        g.translate(1024, 0)
        g.scale(-1, 1)
      }
      g.translate(224, 254)
      g.rotate(0.18 - 0.078 * n)
      disc(0, 0, 165, ink)
      disc(0, 0, 151, c)
      poly(ink, -127, 41, -130, -165, -43, -92, 52, -92, 130, -157, 120, 43, 10, 134)
      for (const s of [-1, 1]) {
        poly(a, 99 * s, -94, 109 * s, -126, 75 * s, -99)
        disc(55 * s, -8, 37, c)
        disc(53 * s, -7, 19, ink)
        disc(48 * s, -16, 6, 'white')
        for (let j = 0; j < 3; j++)
          poly(c, s * 52, 55 + j * 10, s * 159, 40 + j * 22, s * 57, 61 + j * 10)
      }
      poly(b, -19, 27, 19, 27, 0, 50)
      g.restore()
      g.translate(n % 2 ? 357 : 649, 314)
      g.rotate(-0.128)
      g.transform(1, 0, -0.23, 1, 0, 0)
      g.lineJoin = 'round'
      g.textAlign = 'center'
      g.font = '1000 220px sans-serif'
      for (const [col, width, y] of [
        [ink, 45, 23],
        [ink, 44, 0],
        [c, 25, 0],
        [ink, 10, 0],
      ]) {
        g.strokeStyle = col
        g.lineWidth = width
        g.strokeText(word, 0, y, 580)
      }
      const grad = g.createLinearGradient(0, -174, 0, 18)
      grad.addColorStop(0, '#fff7df')
      grad.addColorStop(0.51, c)
      grad.addColorStop(0.54, b)
      grad.addColorStop(1, a)
      g.fillStyle = grad
      g.fillText(word, 0, 0, 580)
      poly(c, -274, 56, 303, 36, 244, 66, 272, 52, -148, 81)
      g.resetTransform()
      g.globalCompositeOperation = 'source-atop'
      g.globalAlpha = 0.42
      g.drawImage(m.zinc.map.image, 0, 0, 1024, 512)
    })
    return new T.MeshLambertMaterial({ map, alphaTest: 0.5 })
  })
}
export function wiring(wall, m, w, h, z, k) {
  const a = w / 2 - 0.46
  for (let i = 0; i < 2; i++) {
    const y = 3.97 + 0.132 * i
    pipe(
      wall,
      m.black,
      [
        V(-a, y + 0.54, z + 0.168),
        V(-a * 0.68, y + 0.16, z + 0.23),
        V(0, y, z + 0.194),
        V(a * 0.66, y + 0.21, z + 0.169),
        V(a, y + 0.84, z + 0.146),
      ],
      0.027 + i * 0.006,
      16,
    )
    const x = a - 0.13 * i
    pipe(
      wall,
      m.black,
      [
        V(x, h - 0.66, z + 0.107),
        V(x, 5.6, z + 0.1),
        V(x, 4.73, z + 0.155),
        V(x - 0.18, 4.33, z + 0.093),
        V(x - 0.18, 3.06, z + 0.109),
      ],
      0.029,
      14,
    )
  }
  for (let y = 4.93; y < h - 0.8; y += 2.71)
    box(wall, m.aluminium, a - 0.06, y, z + 0.101, 0.26, 0.06, 0.112)
  box(wall, m.beam, a - 0.23, 2.91, z + 0.111, 0.49, 0.54, 0.219)
  box(wall, m.aluminium, a - 0.23, 2.91, z + 0.232, 0.46, 0.51, 0.036)
  box(wall, m.signal, a - 0.22, 2.96, z + 0.256, 0.146, 0.122, 0.016)
  plane(wall, m.murals[k % m.murals.length], 0, 1.89, z + 0.036, Math.min(8.96, w - 3), 3.31, 0)
}
