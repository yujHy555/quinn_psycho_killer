import * as T from 'three'
import { box, group, mesh, plane, tex, stick, V, bake, cyl } from './art.js'
import { finish as m } from './materials.js'
import {
  hillX,
  hillY,
  pipe,
  summit,
  lip,
  empire,
  guideSigns,
  guidePosts,
  ridgeGrid,
  ridgeVertex,
} from './hill.js'

const navy = '#11314a',
  brass = '#e8b558',
  jade = '#137780',
  graphite = '#272f38'
function panel(g, x, y, z, w, h, copy, subtitle, color = navy, angle = 0) {
  const material = new T.MeshStandardMaterial({
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -3,
    roughness: 0.54,
    map: tex(1024, 256, (c) => {
      c.fillStyle = color
      c.fillRect(0, 0, 1024, 256)
      c.fillStyle = brass
      c.fillRect(0, 0, 19, 256)
      c.fillStyle = '#fff9e8'
      c.font = '900 115px sans-serif'
      c.fillText(copy, 54, 129, 926)
      c.font = 'bold 45px sans-serif'
      c.fillStyle = '#fbd58e'
      c.fillText(subtitle, 60, 209, 919)
    }),
  })
  material.userData.unshadowed = true
  const frame = group(g, x, y, z)
  frame.rotation.y = angle
  box(frame, graphite, 0, 0, -0.08, w + 0.08, h + 0.08, 0.14)
  plane(frame, material, 0, 0, 0.015, w, h, 0).receiveShadow = false
}
// Map a rectangular strip onto the longitudinal curve. The two kerbs,
// tactile strips, paint and the wall footings sample the same profile.
function ribbon(g, mat, a, b, width, offset, y, thickness) {
  const geo = new T.BoxGeometry(width, thickness, b - a, 1, 1, Math.ceil((b - a) * 1.5))
  const { position: p, normal: n, uv } = geo.attributes
  for (let j = 0; j < p.count; j++) {
    const z = p.getZ(j) + (a + b) * 0.5,
      x = offset + p.getX(j),
      h = hillY(z) + y + p.getY(j) - thickness / 2
    p.setXYZ(j, hillX(z) + x, h, z)
    const tile = mat.userData?.meters || 4
    uv.setXY(j, n.getX(j) ? z / tile : x / tile, n.getY(j) ? z / tile : h / tile)
  }
  geo.computeVertexNormals()
  mesh(g, geo, mat, 0, 0, 0)
}
function estate(g, a, b, s, n) {
  const x = s * 9.66
  const color = ['#cda88c', '#d7c7a8', '#aca8a0', '#cacac4'][n % 4]
  const mid = (a + b) / 2
  ribbon(g, color, a, mid - 2.45, 0.29, x, 2.29, 2.46)
  ribbon(g, color, mid + 2.45, b, 0.29, x, 2.29, 2.46)
  ribbon(g, graphite, mid - 2.45, mid + 2.45, 0.125, x, 2.01, 1.9)
  for (let k = 0; k < 9; k++)
    ribbon(
      g,
      n % 2 ? '#55565a' : '#785138',
      mid - 2.42,
      mid + 2.42,
      0.046,
      x - s * 0.093,
      0.315 + k * 0.205,
      0.159,
    )
  for (let z of [a, mid - 2.51, mid + 2.51]) {
    const pos = hillX(z) + x,
      h = hillY(z)
    box(g, m.plaster, pos, h + 1.13, z, 0.46, 2.68, 0.51)
    box(g, '#665854', pos, h + 2.485, z, 0.56, 0.09, 0.61)
    if (z > mid) {
      const face = group(g, pos - s * 0.249, h + 1.49, z)
      face.rotation.y = (-s * Math.PI) / 2
      box(face, graphite, 0, 0, 0, 0.19, 0.36, 0.056)
      box(face, '#69f0b8', 0, 0.104, 0.034, 0.12, 0.055, 0.01)
      for (let j = 0; j < 3; j++)
        for (let k = 0; k < 3; k++)
          box(face, '#d2d3ce', (k - 1) * 0.048, -0.066 + j * 0.042, 0.035, 0.027, 0.024, 0.012)
      box(face, m.lamp, 0, 0.64, 0, 0.2, 0.17, 0.18)
      box(g, graphite, hillX(z - 0.56) + x, hillY(z - 0.56) + 0.29, z - 0.56, 0.39, 0.41, 0.59)
    }
  }
  for (let z of [mid - 2.45, mid + 2.45])
    box(g, graphite, hillX(z) + x, hillY(z) + 2.49, z, 0.06, 0.62, 0.06)
  for (let j = 0; j < 2; j++) ribbon(g, graphite, a, b, 0.019, x, 2.56 + j * 0.148, 0.018)
  // Empty fenced parcels behind the sliding gates.
  box(g, color, hillX(a) + s * 23, hillY(a) + 0.6, a, 26.5, 2.66, 0.17)
}
function faculty(g) {
  const b = group(g, -156, summit, -275)
  b.rotation.y = Math.PI / 2
  box(b, '#97543c', 0, 7.75, 0, 46, 15.5, 26)
  box(b, m.plaster, 0, 15.49, 0, 46.6, 0.42, 26.6)
  box(b, '#6f5044', -8, 16.66, 0, 14, 2.4, 9)
  for (let k = 0; k < 4; k++) {
    const y = 2.24 + k * 3.65
    for (let s of [-1, 1]) {
      box(b, m.glass[(k + 3) % 5], s * 13.8, y, 13.04, 17.6, 2.47, 0.18)
      box(b, m.kerb, s * 13.8, y - 1.28, 13.21, 17.9, 0.15, 0.76)
      for (let j = 0; j < 13; j++) box(b, navy, s * (5.1 + j * 1.45), y, 13.21, 0.075, 2.5, 0.16)
      for (let j = 0; j < 5; j++)
        box(b, m.plaster, s * (5.1 + j * 4.35), y - 0.12, 13.42, 0.36, 3.65, 0.61)
      for (let j = 0; j < 8; j++)
        box(b, m.glass[j % 5], s * 23.06, y, -10.6 + j * 3.1, 0.16, 2.2, 2.29)
    }
  }
  box(b, m.glass[0], 0, 7.7, 13.19, 9.4, 15, 0.34)
  for (const x of [-4.7, -3, -1.5, 0, 1.5, 3, 4.7]) box(b, navy, x, 7.7, 13.42, 0.12, 15.4, 0.16)
  for (const x of [-4.8, 4.8]) box(b, m.plaster, x, 8.09, 13.58, 0.6, 16.18, 1.04)
  box(b, navy, 0, 3.86, 15.34, 13, 0.38, 5.4)
  for (let s of [-1, 1]) cyl(b, m.pole, s * 5.39, 1.86, 17.37, 0.112, 3.72)
  panel(b, 0, 6.09, 13.7, 8.9, 2.61, 'WITS', 'SCHOOL OF ARCHITECTURE')
  guide(g, 'wits')
}
// One sheet per side closes the case. There is no second surface behind
// the print that can win the depth test on a long downhill approach.
function guide(root, key) {
  const spec = guideSigns[key]
  const { x, yaw, z, w, h, ground, clearance } = spec
  const g = group(root, x, ground, z)
  g.rotation.y = yaw
  const mid = clearance + h * 0.5
  const casing = new T.BoxGeometry(w, h, 0.18)
  casing.setIndex(Array.from(casing.index.array.slice(0, 24)))
  mesh(g, casing, m.iron, 0, mid, 0)
  const sign = (back) => {
    const map = tex(1536, 384, (c) => {
      const gold = '#ffbd37',
        cream = '#fffbe9',
        blue = '#0c263c',
        mint = '#46debf'
      const skate = key === 'skate',
        empire = key === 'empire'
      c.fillStyle = blue
      c.fillRect(0, 0, 1536, 384)
      c.fillStyle = empire ? '#09615a' : skate ? '#104351' : '#102d52'
      c.beginPath()
      c.roundRect(10, 10, 1516, 364, 22)
      c.fill()
      c.strokeStyle = empire ? cream : skate ? mint : gold
      c.lineWidth = 5
      c.stroke()
      c.textAlign = 'center'
      c.lineCap = 'round'
      c.lineJoin = 'round'
      const arrow = (x, y, dir) => {
        c.save()
        c.translate(x, y)
        c.scale(dir, 1)
        c.strokeStyle = empire ? cream : gold
        c.lineWidth = 28
        c.beginPath()
        c.moveTo(-80, 0)
        c.lineTo(76, 0)
        c.moveTo(10, -67)
        c.lineTo(77, 0)
        c.lineTo(10, 67)
        c.stroke()
        c.restore()
      }
      c.fillStyle = cream
      if (skate) {
        const ox = back ? 1302 : 222
        c.save()
        c.translate(ox, 192)
        c.beginPath()
        c.arc(0, 0, 134, 0, Math.PI * 2)
        c.fillStyle = blue
        c.fill()
        c.lineWidth = 16
        c.strokeStyle = mint
        c.beginPath()
        c.moveTo(-98, -13)
        c.bezierCurveTo(-92, 102, 92, 102, 98, -13)
        c.stroke()
        c.rotate(-0.49)
        c.strokeStyle = gold
        c.lineWidth = 15
        c.beginPath()
        c.moveTo(-66, -42)
        c.quadraticCurveTo(-55, -25, -36, -25)
        c.lineTo(36, -25)
        c.quadraticCurveTo(55, -25, 66, -42)
        c.stroke()
        c.fillStyle = cream
        for (const dx of [-36, 36]) {
          c.beginPath()
          c.arc(dx, 0, 10, 0, Math.PI * 2)
          c.fill()
        }
        c.restore()
        arrow(back ? 195 : 1340, 192, back ? -1 : 1)
        c.fillStyle = cream
        c.font = 'italic 900 147px sans-serif'
        c.fillText('SKATE PARK', 768, 204, 806)
        c.fillStyle = mint
        c.font = 'bold 46px sans-serif'
        c.fillText('SUMMIT   /   PUBLIC ACCESS', 768, 290, 786)
      } else if (empire) {
        arrow(187, 192, -1)
        arrow(1349, 192, 1)
        c.font = '900 150px sans-serif'
        c.fillText('EMPIRE RD', 768, 194, 856)
        c.fillStyle = '#ffe68a'
        c.font = 'bold 55px sans-serif'
        c.fillText('PARKTOWN    /    M1 NORTH', 768, 302, 833)
      } else {
        c.fillStyle = gold
        c.font = 'bold 202px serif'
        c.fillText('WITS', 350, 245, 492)
        c.fillRect(649, 76, 6, 232)
        c.fillStyle = cream
        c.font = 'bold 94px sans-serif'
        c.fillText('WEST CAMPUS', 1080, 177, 707)
        c.font = 'bold 64px sans-serif'
        c.fillText('YALE ROAD', 1080, 268, 660)
      }
    })
    map.anisotropy = 4
    const material = new T.MeshStandardMaterial({
      map,
      roughness: 0.52,
      emissiveMap: map,
      emissive: 0xffffff,
      emissiveIntensity: 0.34,
    })
    material.userData.unshadowed = true
    const face = plane(g, material, 0, mid, back ? -0.09 : 0.09, w, h, 0)
    face.receiveShadow = false
    if (back) face.rotation.y = Math.PI
  }
  sign(false)
  if (key === 'skate') sign(true)
  else plane(g, m.iron, 0, mid, -0.09, w, h, 0).rotation.y = Math.PI
  for (const { local: a } of guidePosts(spec)) {
    box(g, m.kerb, a, 0.071, 0, 0.408, 0.142, 0.415)
    box(g, m.iron, a, 0.162, 0, 0.31, 0.04, 0.31)
    box(g, m.pole, a, (clearance + 0.142) / 2, 0, 0.154, clearance - 0.222, 0.154)
    box(g, m.iron, a, clearance - 0.02, 0, 0.32, 0.04, 0.18)
    for (const offset of [-1, 1])
      for (const d of [-1, 1])
        cyl(g, m.aluminium, a + offset * 0.114, 0.196, d * 0.114, 0.018, 0.028, 0.018, 6)
  }
}
function plywood() {
  const map = tex(1024, 1024, (c) => {
    let seed = 88
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const x = i * 256,
          y = j * 512
        c.fillStyle = ['#db9f5d', '#e3ac70', '#d89e63', '#dfa869'][(i + j) % 4]
        c.fillRect(x, y, 256, 512)
        c.strokeStyle = '#62442d'
        c.lineWidth = 1.6
        c.strokeRect(x, y, 256, 512)
        for (let k = 0; k < 800; k++) {
          c.fillStyle = rand() < 0.5 ? '#59462211' : '#ffddbb22'
          c.fillRect(x + 256 * rand(), y + rand() * 512, 1 + rand() * 3, rand() * 64)
        }
        for (let k = 0; k < 9; k++)
          for (const u of [8, 248]) {
            c.fillStyle = '#483832'
            c.beginPath()
            c.arc(x + u, y + 10 + k * 61, 2.2, 0, 6.3)
            c.fill()
          }
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  const wood = new T.MeshStandardMaterial({
    map,
    roughness: 0.56,
    bumpMap: map,
    bumpScale: 0.0016,
    side: T.DoubleSide,
  })
  // UVs are measured along the curve, so the safety stripes follow the
  // transition and remain part of the plywood at every view distance.
  wood.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      vec2 deck=abs(vMapUv*4.88);
      vec2 aa=max(fwidth(deck),vec2(.005));
      float side=smoothstep(13.86-aa.x,13.86+aa.x,deck.x)*smoothstep(4.8,5.0,deck.y);
      float rim=smoothstep(19.77-aa.y,19.77+aa.y,deck.y);
      float line=1.-smoothstep(.04-aa.y,.04+aa.y,abs(deck.y-19.54));
      float tick=1.-smoothstep(.035-aa.x,.035+aa.x,abs(deck.x-13.65));
      float dash=1.-smoothstep(.058-aa.y,.058+aa.y,abs(fract(deck.y+.5)-.5));
      vec3 paint=vec3(.014,.062,.112);
      vec3 ink=mix(paint,vec3(.018,.31,.34),.85*rim);
      diffuseColor.rgb=mix(diffuseColor.rgb,ink,.9*max(side,rim));
      float marks=max(line,max(tick*smoothstep(5.,5.1,deck.y),side*dash*(1.-smoothstep(14.4,14.43,deck.x))));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.57,.124),marks*.92);
    `,
    )
  }
  return wood
}
function vert(root) {
  const g = group(root, pipe.x, summit, pipe.z),
    wood = plywood()
  const { r, w, flat } = pipe
  const surface = new T.BufferGeometry(),
    verts = [],
    uv = [],
    ids = []
  let row = 0
  for (let i = -36; i <= 36; i++) {
    const side = i < 0 ? -1 : 1,
      a = ((Math.abs(i) - 0.5) * Math.PI) / 71
    if (!i) continue
    const z = side * (flat + r * Math.sin(a)),
      y = 0.014 + r * (1 - Math.cos(a))
    for (const x of [-w / 2, w / 2]) {
      verts.push(x, y, z)
      uv.push(x / 4.88, (side * (flat + r * a)) / 4.88)
    }
    if (row) ids.push(row - 2, row, row + 1, row - 2, row + 1, row - 1)
    row += 2
  }
  surface.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  surface.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  surface.setIndex(ids)
  surface.computeVertexNormals()
  mesh(g, surface, wood, 0, 0, 0)
  for (const s of [-1, 1]) {
    const z = s * lip
    box(g, navy, 0, r - 0.22, z + s * 1.25, w, 0.44, 2.5)
    box(g, jade, 0, r - 0.25, z + s * 2.52, w, 0.32, 0.045)
    stick(g, m.aluminium, V(-15, r + 0.023, z), V(15, r + 0.023, z), 0.078, 0.078, 14)
    for (let x = -15; x <= 15; x += 3) {
      box(g, graphite, x, r * 0.5, z + s * 2.31, 0.135, r, 0.135)
      box(g, graphite, x, r * 0.5, z + s * 0.33, 0.15, r, 0.15)
      stick(g, m.beam, V(x, 0.04, z + s * 2.32), V(x, r - 0.42, z + s * 0.33), 0.068)
      box(g, m.pole, x, r + 0.57, z + s * 2.31, 0.07, 1.14, 0.07)
    }
    for (let i = 0; i < 3; i++)
      box(g, m.pole, 0, r + 0.29 + i * 0.42, z + s * 2.31, w, 0.063, 0.061)
    for (const end of [-1, 1]) {
      const x = end * 14.99
      const shape = new T.Shape()
      shape.moveTo(0, 0)
      for (let j = 1; j <= 36; j++)
        shape.lineTo(r * Math.sin((j * Math.PI) / 72), r * (1 - Math.cos((j * Math.PI) / 72)))
      shape.lineTo(r, 0)
      shape.closePath()
      const cover = mesh(
        g,
        new T.ShapeGeometry(shape),
        new T.MeshStandardMaterial({ color: s * end > 0 ? jade : navy }),
        x,
        0,
        s * flat,
      )
      cover.rotation.y = (-s * Math.PI) / 2
      cover.material.side = T.DoubleSide
      for (let j = 0; j < 36; j++) {
        const point = (k) =>
          V(
            x,
            r * (1 - Math.cos((k * Math.PI) / 72)),
            s * (flat + r * Math.sin((k * Math.PI) / 72)),
          )
        stick(g, brass, point(j), point(j + 1), 0.066, 0.066, 6)
      }
    }
    panel(
      g,
      0,
      r - 1.58,
      z + s * 2.6,
      9,
      1.81,
      'SUMMIT   /   01',
      'BRAAMFONTEIN    •    SKATE PARK',
      navy,
      s === 1 ? 0 : Math.PI,
    )
  }
  // Painted roundel on the flat centre. Leave both side approaches open.
  const graphic = new T.MeshStandardMaterial({
    transparent: true,
    depthWrite: false,
    map: tex(1024, 1024, (c) => {
      c.translate(512, 512)
      c.rotate(-Math.PI / 2)
      c.globalAlpha = 0.89
      c.fillStyle = navy
      c.beginPath()
      c.arc(0, 0, 494, 0, 6.29)
      c.fill()
      c.strokeStyle = brass
      c.lineWidth = 18
      c.beginPath()
      c.arc(0, 0, 448, 0, 6.29)
      c.stroke()
      c.textAlign = 'center'
      c.fillStyle = '#ffeed0'
      c.font = 'italic 900 174px sans-serif'
      c.fillText('JOZI', 0, 54)
      c.fillStyle = brass
      c.font = '900 58px sans-serif'
      c.fillText('S U M M I T', 0, 154)
      c.beginPath()
      c.moveTo(-160, -126)
      c.lineTo(0, -298)
      c.lineTo(160, -126)
      c.lineTo(0, -207)
      c.fill()
    }),
  })
  plane(g, graphic, 0, 0.025, 0, 7, 7)
  const arrows = new T.MeshStandardMaterial({
    transparent: true,
    depthWrite: false,
    map: tex(512, 256, (c) => {
      for (let n = 0; n < 3; n++) {
        c.fillStyle = n === 1 ? jade : navy
        const x = 60 + n * 122
        c.beginPath()
        c.moveTo(x, 18)
        c.lineTo(x + 76, 18)
        c.lineTo(x + 160, 128)
        c.lineTo(x + 76, 238)
        c.lineTo(x, 238)
        c.lineTo(x + 84, 128)
        c.closePath()
        c.fill()
      }
    }),
  })
  for (const sign of [-1, 1]) {
    const mark = plane(g, arrows, sign * 12.95, 0.022, 0, 3.12, 1.56)
    if (sign < 0) mark.rotateZ(Math.PI)
  }
}
export function campusArt(scene, game) {
  const root = group(scene),
    grass = m.lawn.clone()
  grass.userData.meters = 3.6
  const sections = []
  for (const [a, b] of [
    [-528, -420],
    [-420, -315],
    [-315, -236],
    [-236, -113.5],
  ]) {
    const g = group(root),
      flat = a === -315
    ribbon(g, m.road, a, b, 14, 0, 0, 0.36)
    for (let s of [-1, 1]) {
      ribbon(g, m.yellow, a, b, 0.13, s * 6.65, 0.009, 0.008)
      if (!flat) {
        ribbon(g, m.pavers, a, b, 2.52, s * 8.26, 0.104, 0.23)
        ribbon(g, m.kerb, a, b, 0.16, s * 7.05, 0.114, 0.23)
        ribbon(g, grass, a, b, 96, s * 57.53, -0.045, 1)
        let n = 0
        for (let j = a; j + 19 <= b - 0.2; j += 19) estate(g, j, j + 19, s, n++ + (s === 1 ? 1 : 0))
        ribbon(g, '#b29a83', a + 19 * n, b, 0.29, s * 9.66, 2.29, 2.5)
      }
    }
    for (let z = a + 3; z < b - 2; z += 6)
      ribbon(g, m.ivory, z - 1.19, z + 1.19, 0.136, 0, 0.011, 0.009)
    bake(g)
    sections.push({ g, a, b })
  }
  const plaza = group(root)
  for (const [x, w] of [
    [-154.5, 51],
    [-77, 76],
  ])
    box(plaza, m.pavers, x, summit - 0.118, -275.5, w, 0.236, 79)
  for (const r of game.city.solids) {
    if (r.kind === 'lawnHill' || r.kind === 'grove') {
      box(plaza, m.kerb, r.x, summit + 0.021, r.z, r.w, r.top - summit - 0.036, r.d)
      box(plaza, grass, r.x, r.top - 0.016, r.z, r.w - 0.13, 0.032, r.d - 0.13)
    }
  }
  for (const x of [-211, -8]) box(plaza, grass, x, summit - 0.37, -275.5, 62, 0.634, 79)
  for (const z of [-236, -315])
    for (const [x, w] of [
      [-155.75, 48.5],
      [-75.75, 73.5],
    ]) {
      box(plaza, m.plaster, x, summit + 0.68, z, w, 1.54, 0.3)
      box(plaza, navy, x, summit + 1.49, z, w, 0.1, 0.41)
    }
  for (const x of [-180, -39]) {
    box(plaza, m.plaster, x, summit + 0.67, -275.5, 0.2, 1.57, 78.7)
    box(plaza, navy, x, summit + 1.5, -275.5, 0.32, 0.09, 78.59)
    for (let j = 0; j < 9; j++) {
      const z = -311.5 + j * 9
      box(plaza, m.kerb, x, summit + 0.75, z, 0.37, 1.53, 0.43)
      box(plaza, navy, x, summit + 1.589, z, 0.45, 0.088, 0.51)
    }
  }
  for (const z of [-262, -288]) {
    for (const x of [-109, -48]) {
      box(plaza, m.kerb, x, summit + 0.24, z, 3.9, 0.48, 0.77)
      box(plaza, m.oak, x, summit + 0.52, z, 4, 0.082, 0.8)
    }
  }
  faculty(plaza)
  vert(plaza)
  guide(plaza, 'skate')
  for (const s of [-1, 1])
    for (const z of [-271, -275, -279]) {
      const x = -122 + s * 4.3
      for (let j = 0; j < 5; j++)
        box(plaza, m.ivory, x, summit + 0.007, z + j * 0.74, 0.68, 0.014, 0.33)
    }
  bake(plaza)
  const end = group(root)
  // A shallow, uneven ridgeline beyond Empire hides the back edge of the
  // driveable surface from both the summit and the banking street camera.
  const grid = ridgeGrid
  const ridge = new T.PlaneGeometry(grid.width, grid.depth, grid.cols, grid.rows)
  ridge.rotateX(-Math.PI / 2)
  const { position, uv } = ridge.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + grid.x,
      z = position.getZ(i) + grid.z
    position.setY(i, ridgeVertex(x, z))
    uv.setXY(i, x / 4, z / 4)
  }
  ridge.computeVertexNormals()
  mesh(end, ridge, grass, grid.x, 0, grid.z)
  box(end, m.road, -98, -20.17, empire, 150, 0.34, 16)
  for (let x = -170; x < -26; x += 6) box(end, m.ivory, x, -19.991, empire, 2.65, 0.015, 0.14)
  box(end, m.kerb, -98, -19.54, -544, 150, 1, 0.29)
  for (let s of [-1, 1]) {
    box(end, navy, -98 + s * 75, -19.5, empire, 0.28, 1, 16)
    box(end, m.kerb, -98 + s * 42.25, -19.56, -528, 65.5, 0.91, 0.23)
  }
  guide(end, 'empire')
  bake(end)
  return () => {
    const z = game.p.z
    root.visible = z < 66
    if (!root.visible) return
    for (const { g, a, b } of sections) g.visible = z > a - 206 && z < b + 206
    plaza.visible = z < -51 && z > -488
    end.visible = z < -309
  }
}
