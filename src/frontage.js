import { windowDisplay, fascia } from './shops.js'
import * as T from 'three'
import { group, mesh, box, plane, tex } from './art.js'
import { finish as m } from './materials.js'
import { X, Z } from './layout.js'

// Upper floors use a single shared atlas. Select complete storeys, so
// changing the roof line never stretches a window or cuts off a balcony.
const podium = 3.7,
  storey = 3.22
function upperFloors(root, w, type, n, index) {
  const geometry = new T.BoxGeometry(w, n * storey, 16)
  const uv = geometry.attributes.uv
  const top = Math.floor(type / 3) * 832 + 12 + (index % (10 - n)) * 90
  for (let i = 0; i < uv.count; i++) {
    const side = i < 8
    const x = (type % 3) * 768 + (side ? 126 : 5) + uv.getX(i) * (side ? 516 : 758)
    const y = top + (1 - uv.getY(i)) * (n * 90 - 2)
    uv.setXY(i, x / 2304, 1 - y / 1664)
  }
  mesh(root, geometry, m.frontage, 0, podium + (n * storey) / 2, 0)
}

function marker() {
  const map = tex(128, 1024, (c) => {
    c.fillStyle = '#173242'
    c.fillRect(0, 0, 128, 1024)
    c.fillStyle = '#ffc049'
    c.fillRect(0, 0, 128, 134)
    c.fillRect(0, 1000, 128, 24)
    c.textAlign = 'center'
    c.font = '900 76px sans-serif'
    c.fillStyle = '#152c3c'
    c.fillText('17', 64, 94)
    c.fillStyle = '#fffae9'
    for (const [j, ch] of Array.from('MELLE').entries()) c.fillText(ch, 64, 299 + j * 146)
  })
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.52,
    emissiveMap: map,
    emissive: '#896439',
    emissiveIntensity: 0.28,
  })
}

// A street block is a specific sequence of neighbouring designs.
// Numbers in each tuple are style, storeys, setback and gap in metres.
const melle = [
  [3, 6, 1.1, 1.9],
  [4, 9, 3.65, 3.1],
  [0, 4, 0, 1.05],
  [1, 7, 2.3, 2.7],
  [2, 5, 0, 1.75],
  [5, 3, 1.65, 3.2],
]
const bertha = [
  [2, 5, 1.4, 1.6],
  [1, 8, 3.2, 3.1],
  [5, 4, 0.5, 1.45],
  [4, 7, 2, 2.2],
  [0, 5, 0.26, 1.3],
  [3, 3, 1.6, 2.8],
]
const jorissen = [
  [0, 3, 0.36, 2.7],
  [3, 7, 2.6, 1.5],
  [1, 6, 1.2, 1.5],
  [4, 9, 1.8, 3.1],
  [2, 4, 0.5, 1.2],
  [5, 5, 0, 1.7],
  [0, 6, 2.8, 2.2],
  [1, 4, 1.7, 2.5],
]
// Keep the viaduct approach and the views over the tracks open.
const juta = [
  null,
  null,
  [2, 3, 0, 2.1],
  [0, 5, 2.4, 2.8],
  [3, 6, 1.5, 1.2],
  null,
  [1, 4, 0.6, 1.8],
  [4, 8, 3.3, 2.8],
]

// Rail-facing street foundations. Map complete brick bays to each block
// instead of stretching a pavement material down a 26 m high wall.
function railMasonry() {
  const map = tex(256, 512, (c, w, h) => {
    for (let row = 0; row < 8; row++)
      for (let col = 0; col < 4; col++) c.drawImage(m.brick.map.image, col * 64, row * 64, 64, 64)
    c.fillStyle = '#38281f54'
    c.fillRect(0, 0, w, h)
    // Recessed brick arches and louvred ventilation grilles.
    for (const x of [65, 191]) {
      c.beginPath()
      c.arc(x, 235, 50, Math.PI, 2 * Math.PI)
      c.lineTo(x + 50, h)
      c.lineTo(x - 50, h)
      c.closePath()
      c.lineWidth = 10
      c.strokeStyle = '#604538'
      c.stroke()
      c.fillStyle = '#1e151295'
      c.fill()
      c.fillStyle = '#251f21'
      c.fillRect(x - 36, 244, 72, 109)
      c.fillStyle = '#645754'
      for (let y = 248; y < 353; y += 9) c.fillRect(x - 33, y, 66, 3)
    }
    for (const x of [0, 126, 244]) {
      c.fillStyle = '#31242488'
      c.fillRect(x + 8, 0, 9, h)
      c.fillStyle = '#66534b'
      c.fillRect(x, 0, 12, h)
      c.fillStyle = '#a68a71'
      c.fillRect(x, 0, 3, h)
    }
    for (const y of [0, 152, 405]) {
      c.fillStyle = '#332627a6'
      c.fillRect(0, y + 11, w, 12)
      c.fillStyle = '#846e5a'
      c.fillRect(0, y, w, 11)
      c.fillStyle = '#c0af9a'
      c.fillRect(0, y, w, 4)
    }
    const shade = c.createLinearGradient(0, 0, 0, h)
    shade.addColorStop(0, '#24101422')
    shade.addColorStop(0.7, '#20151111')
    shade.addColorStop(1, '#231813bd')
    c.fillStyle = shade
    c.fillRect(0, 0, w, h)
  })
  map.wrapS = T.RepeatWrapping
  return new T.MeshLambertMaterial({ map })
}
function baseBlock(root, material, y, z, w, h, d) {
  const block = new T.BoxGeometry(w, h, d)
  const { uv } = block.attributes
  for (let i = 0; i < uv.count; i++) {
    const repeats = Math.max(1, Math.round((i < 8 ? d : w) / 13))
    if (i >= 8 && i < 16) uv.setXY(i, 0.5, 0.998)
    else uv.setX(i, uv.getX(i) * repeats)
  }
  mesh(root, block, material, 0, y, z)
}

export function perimeter(root, lease) {
  const retaining = railMasonry()
  // Keep the concrete cap below the deepest depression and the base at -26.41.
  baseBlock(root, retaining, -13.38, 0, 308.98, 26.06, 226.99)
  const nameplate = marker()
  let number = 0
  for (const [blocks, axis, base, rot] of [
    [melle, Z, 140, -Math.PI / 2],
    [bertha, Z, -145, Math.PI / 2],
    [jorissen, X, -111, 0],
    [juta, X, 114, Math.PI],
  ]) {
    const count = blocks.length / 2
    blocks.forEach((lot, i) => {
      if (!lot) return
      const seg = Math.floor(i / count)
      const width = (axis[seg + 1] - axis[seg] - 16) / count
      const along = axis[seg] + 8 + ((i % count) + 0.5) * width
      const [type, n, setback, gap] = lot
      const across = base + Math.sign(base) * setback
      const b = axis === Z ? group(root, across, 0, along) : group(root, along, 0, across)
      b.rotation.y = rot
      const w = width - gap,
        h = podium + n * storey
      const facing = ['#743e2b', '#e8ddca', '#9c6448', '#cfc6b7', '#253640', '#dfceb3'][type]
      // The ground floor and pavement share a lip below the shop entrances.
      if (blocks === juta)
        baseBlock(b, retaining, -13.11, (1 + setback) * 0.5, w, 26.52, 17 + setback)
      else box(b, m.kerb, 0, -13.11, (1 + setback) * 0.5, w, 26.52, 17 + setback)
      box(b, facing, 0, (podium + 0.15) / 2, 0, w, podium - 0.15, 16)
      upperFloors(b, w, type, n, number)
      box(b, m.tile, 0, h + 0.12, 0, w + 0.18, 0.24, 16.16)
      if (type !== 2) {
        box(b, m.plaster, w * (number % 2 ? -0.22 : 0.23), h + 1.14, 0.84, 4.7, 1.8, 3.68)
        box(b, m.beam, 0, h + 0.67, -1, 2.3, 0.86, 1.24)
      }
      if (type === 0 || type === 1 || type === 5) {
        for (let k = 0; k < n; k++) {
          const bottom = podium + k * storey
          if (type === 0) {
            for (const s of [-1, 1]) {
              const mid = 0.257 * w * s
              box(b, '#87bda2', mid, bottom + 0.48, 8.26, w * 0.471, 0.96, 0.52)
              box(b, '#c9dec7', mid, bottom + 1.005, 8.29, w * 0.471, 0.09, 0.58)
            }
          } else if (type === 1) box(b, '#e2dbcf', 0, bottom + 0.335, 8.17, w, 0.67, 0.34)
          else box(b, '#eccf95', 0, bottom + 0.78, 8.19, w, 0.13, 0.38)
        }
      }
      if (type === 3) {
        for (let j = 0; j <= 9; j++)
          box(
            b,
            '#ddd4c2',
            (w - 0.39) * (j / 9 - 0.5),
            podium + 0.5 * n * storey,
            8.235,
            0.39,
            n * storey,
            0.47,
          )
      }
      if (type === 4) {
        for (let sign of [-1, 1])
          box(
            b,
            '#cbc6bf',
            sign * (w / 2 - 0.52),
            podium + n * storey * 0.5,
            8.225,
            1.04,
            n * storey,
            0.45,
          )
        if (blocks === melle) {
          box(b, '#254251', -w / 2 + 0.52, 15.5, 8.61, 1.28, 10.24, 0.32)
          plane(b, nameplate, -w / 2 + 0.52, 15.5, 8.78, 1.27, 10.21, 0)
        }
      }
      const tenants = [4, 4, 4, 4, 3, 4][type]
      const unit = w / tenants
      for (let j = 0; j < tenants; j++) {
        const a = unit * (j + 0.5) - w / 2
        const index = number * 7 + j
        const preferred =
          blocks === melle && i < 3
            ? [
                [0, 1, 2, 30],
                [7, 8, 10],
                [9, 25, 11, 16],
              ][i][j]
            : index
        const shop = lease(
          b.position.x + Math.cos(rot) * a + 8 * Math.sin(rot),
          b.position.z - Math.sin(rot) * a + 8 * Math.cos(rot),
          preferred,
        )
        // Recessed entry, painted jambs, transom and a clear pane with
        // the lower sill restricted to the display side of the entrance.
        const lintel = type === 4 ? '#1a3139' : '#372f2a'
        const door = a + unit / 2 - 0.837
        const span = unit - 1.72
        windowDisplay(b, shop, a - 0.676, 1.49, 8.047, span, 2.28)
        plane(b, m.glass[shop % 5], door, 1.39, 8.033, 1.154, 2.47, 0)
        box(b, lintel, door - 0.62, 1.39, 8.109, 0.084, 2.48, 0.218)
        box(b, lintel, door, 0.269, 8.076, 1.15, 0.219, 0.09)
        box(b, lintel, door, 2.242, 8.077, 1.15, 0.048, 0.087)
        box(b, m.gold, door - 0.422, 1.27, 8.106, 0.038, 0.51, 0.065)
        box(b, lintel, a - 0.676, 0.249, 8.089, span, 0.198, 0.178)
        box(b, lintel, a, 2.736, 8.09, unit - 0.34, 0.212, 0.18)
        box(b, '#25313a', a, 3.17, 8.115, unit - 0.34, 0.67, 0.23)
        fascia(b, shop, a - 0.6, 3.17, 8.245, unit - 1.67, 0.603)
        if (type === 2 || (type === 5 && j !== 1))
          box(b, m.blinds[index % 3], a, 2.59, 8.91, unit - 0.38, 0.075, 1.46).rotation.x = 0.266
      }
      for (let j = 0; j <= tenants; j++)
        box(b, facing, (w - 0.32) * (j / tenants - 0.5), 1.83, 8.18, 0.32, 3.36, 0.36)
      box(b, type === 4 ? '#23313c' : '#d3c2ac', 0, 3.605, 8.47, w, 0.19, 0.94)
      number++
    })
  }
}
