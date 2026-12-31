import * as T from 'three'
import { bake, box, cyl, group, pipe, plane, tex, V } from './art.js'
import { finish as m } from './materials.js'

function cycleStencil() {
  const map = tex(256, 512, (c) => {
    c.strokeStyle = c.fillStyle = '#fffef3'
    c.lineWidth = 10
    c.lineCap = c.lineJoin = 'round'
    for (const x of [56, 200]) {
      c.beginPath()
      c.arc(x, 371, 44, 0, Math.PI * 2)
      c.stroke()
    }
    for (const path of [
      [
        [56, 371],
        [107, 304],
        [135, 371],
        [56, 371],
      ],
      [
        [135, 371],
        [169, 304],
        [107, 304],
        [102, 287],
      ],
      [
        [200, 371],
        [159, 276],
        [184, 276],
      ],
      [
        [82, 287],
        [115, 287],
      ],
    ]) {
      c.beginPath()
      for (const [x, y] of path) c.lineTo(x, y)
      c.stroke()
    }
    c.beginPath()
    for (const [x, y] of [
      [128, 51],
      [205, 147],
      [158, 147],
      [158, 230],
      [98, 230],
      [98, 147],
      [51, 147],
    ])
      c.lineTo(x, y)
    c.fill()
  })
  return new T.MeshStandardMaterial({
    map,
    alphaTest: 0.45,
    roughness: 0.81,
    emissive: '#525849',
    emissiveIntensity: 0.58,
  })
}

export function bertha(scene, city) {
  const g = group(scene)
  const stencil = cycleStencil()
  const paint = tex(512, 512, (c) => {
    c.fillStyle = '#13816d'
    c.fillRect(0, 0, 512, 512)
    c.globalCompositeOperation = 'overlay'
    c.globalAlpha = 0.52
    c.drawImage(m.road.map.image, 0, 0, 512, 512)
  })
  paint.wrapS = paint.wrapT = T.RepeatWrapping
  const surf = new T.MeshStandardMaterial({ map: paint, roughness: 0.86 })
  surf.userData.meters = 3.1
  const beacon = new T.MeshBasicMaterial({ color: '#ffe3a4' })
  const metal = '#263944'
  for (const b of city.solids) {
    if (b.kind === 'cycleWalk') {
      box(g, m.pavers, b.x, 0.054, b.z, b.w, 0.192, b.d)
      const n = Math.ceil(b.d / 1.4)
      for (let i = 0; i < n; i++)
        box(
          g,
          m.kerb,
          b.x + b.w / 2 - 0.08,
          0.083,
          b.z + ((i + 0.5 - n / 2) * b.d) / n,
          0.16,
          0.16,
          b.d / n - 0.009,
        )
      for (const s of [-1, 1]) {
        const z = b.z + s * (b.d / 2 - 0.38)
        box(g, '#d19643', -132.93, 0.155, z, 3.35, 0.01, 0.62)
        for (let k = 0; k < 16; k++)
          box(g, '#f0b94c', -134.45 + 0.2 * k, 0.168, z, 0.054, 0.018, 0.54)
      }
    }
    if (b.kind === 'bikeRack') {
      const { x, z } = b
      pipe(
        g,
        m.aluminium,
        [
          V(x - 0.396, 0.15, z),
          V(x - 0.396, 0.827, z),
          V(x - 0.344, 0.943, z),
          V(x - 0.22, 0.967, z),
          V(x + 0.22, 0.967, z),
          V(x + 0.344, 0.943, z),
          V(x + 0.396, 0.827, z),
          V(x + 0.396, 0.15, z),
        ],
        0.033,
        17,
      )
      for (const d of [-0.396, 0.396]) cyl(g, metal, x + d, 0.174, z, 0.094, 0.048)
    }
    if (b.kind === 'separator') {
      box(g, m.kerb, b.x, 0.059, b.z, b.w, 0.161, b.d)
      for (const s of [-1, 1]) {
        const z = b.z + s * (b.d / 2 - 0.116)
        box(g, metal, b.x, 0.142, z, 0.297, 0.014, 0.182)
        box(g, beacon, b.x, 0.158, z, 0.218, 0.024, 0.091)
      }
    }
    if (b.kind === 'cycleBed') {
      box(g, surf, b.x, 0.01, b.z, b.w, 0.029, b.d)
      for (const side of [-1, 1])
        box(g, m.ivory, b.x + side * (b.w * 0.5 - 0.1), 0.03, b.z, 0.094, 0.007, b.d)
      for (const z of [-73, -46, -18, 15, 42, 62, 79.25])
        plane(g, stencil, b.x, 0.037, z, 1.56, 3.21)
    }
    if (b.kind === 'footRail') {
      box(g, m.kerb, b.x, 0.184, b.z, 0.54, 0.266, b.d)
      const count = Math.ceil(b.d / 2.53)
      for (const y of [0.61, 1.084]) box(g, metal, b.x, y, b.z, 0.071, 0.073, b.d)
      for (let i = 0; i <= count; i++) {
        const z = b.z + (i / count - 0.5) * (b.d - 0.14)
        box(g, metal, b.x, 0.716, z, 0.123, 0.806, 0.121)
        box(g, beacon, b.x, 1.13, z, 0.122, 0.027, 0.123)
      }
    }
  }
  bake(g)
}
