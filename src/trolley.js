import { grade } from './layout.js'
import { yaleLift } from './hill.js'
import { lampLens } from './materials.js'
import { Pennant } from './flag.js'
import { finishes, metal, textile } from './finishes.js'
import { chassis, exhaust, matTop } from './basket.js'
import * as T from 'three'
import { group, put, mesh, ring, box, cyl, stick, bake, shadow, ball, V, tex, glow } from './art.js'
import { clamp, mix, angle } from './sim.js'
// Bent steel tubes keep straight runs straight, rounding just the corners.
function bent(g, mat, radius, coords, bend = 0.055, sides = 8) {
  const path = new T.CurvePath(),
    points = coords.map((p) => V(...p))
  let start = points[0]
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]
    const a = p.clone().lerp(points[i - 1], Math.min(0.47, bend / p.distanceTo(points[i - 1])))
    const b = p.clone().lerp(points[i + 1], Math.min(0.47, bend / p.distanceTo(points[i + 1])))
    path.add(new T.LineCurve3(start, a))
    path.add(new T.QuadraticBezierCurve3(a, p, b))
    start = b
  }
  path.add(new T.LineCurve3(start, points.at(-1)))
  return mesh(
    g,
    new T.TubeGeometry(path, Math.max(10, Math.ceil(path.getLength() / 0.029)), radius, sides),
    mat,
    0,
    0,
    0,
  )
}
export function trolley(scene, game) {
  const frame = group(scene),
    g = group(frame),
    contact = group(scene),
    wheelsContact = group(contact),
    steel = metal('steel')
  // Basket wires can project to less than one pixel over Quinn. Give the
  // fine wire a broader highlight and keep the heavier frame polished.
  const wire = steel.clone()
  wire.roughness = 0.69
  wire.metalness = 0.72
  wire.clearcoat = 0.045
  wire.clearcoatRoughness = 0.54
  wire.normalScale.setScalar(0.035)
  wire.userData.polish = false
  // On the turntable the wires cover several pixels. They can carry sharp
  // highlights without the distant shimmer that requires a wider street lobe.
  if (game.polish) {
    for (const mat of [steel, wire]) {
      mat.envMap = game.polish
      mat.envMapIntensity = mat === wire ? 0.67 : 1.06
      mat.metalness = 0.977
      mat.map = null
      mat.roughness = mat === wire ? 0.346 : 0.235
      mat.normalScale.setScalar(mat === wire ? 0.039 : 0.076)
      mat.clearcoat = 0.21
      mat.clearcoatRoughness = 0.19
    }
  }
  const rubber = new T.MeshStandardMaterial({
    color: '#27242a',
    roughness: 0.93,
    roughnessMap: finishes().wear,
    normalMap: finishes().micro,
    normalScale: new T.Vector2(0.24, 0.24),
  })
  const blue = new T.MeshStandardMaterial({ color: '#192d4f', roughness: 0.35 })
  const white = new T.MeshStandardMaterial({ color: '#f7eee0', roughness: 0.34 })
  const axle = (g, m, x, y, z, r, l, n = 16) => {
    const o = cyl(g, m, x, y, z, r, l, r, n)
    o.rotation.z = Math.PI / 2
    return o
  }
  const rod = (a, b, r = 0.007, n = 5) =>
    stick(g, r < 0.012 ? wire : steel, V(...a), V(...b), Math.max(0.008, r), Math.max(0.008, r), n)
  const yWheel = 0.121,
    casters = []
  // Four separate forks, each with a bearing, offset axle, tyre, hub and locknut.
  for (let side of [-1, 1])
    for (let end of [-1, 1]) {
      const x = side * (end < 0 ? 0.386 : 0.548),
        z = end < 0 ? -0.636 : 0.693
      let pivot = group(frame, x, 0, z),
        fork = group(pivot)
      const wheel = group(pivot, 0, yWheel, 0.055)
      axle(wheel, rubber, 0, 0, 0, 0.116, 0.066, 24)
      for (let side of [-1, 1]) {
        let tyre = ring(wheel, rubber, side * 0.023, 0, 0, 0.104, 0.017, 24)
        tyre.rotation.y = Math.PI * 0.5
        axle(wheel, blue, side * 0.034, 0, 0, 0.071, 0.009, 20)
        axle(wheel, steel, side * 0.038, 0, 0, 0.059, 0.009)
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 0.4
          axle(
            wheel,
            rubber,
            side * 0.043,
            0.039 * Math.cos(a),
            0.039 * Math.sin(a),
            0.008,
            0.003,
            7,
          )
        }
        const piece = box(fork, steel, side * 0.052, 0.207, 0.027, 0.016, 0.184, 0.091)
        piece.rotation.x = -0.315
        axle(fork, steel, side * 0.052, yWheel, 0.055, 0.044, 0.016)
        axle(fork, blue, side * 0.063, yWheel, 0.055, 0.022, 0.011)
        axle(fork, steel, side * 0.071, yWheel, 0.055, 0.016, 0.013, 6)
      }
      cyl(fork, steel, 0, 0.298, 0, 0.088, 0.044)
      cyl(fork, rubber, 0, 0.327, 0, 0.078, 0.014)
      cyl(fork, steel, 0, 0.346, 0, 0.074, 0.026)
      bake(wheel)
      bake(fork)
      casters.push({ pivot, wheel, end })
      shadow(wheelsContact, x, 0.006, z, 0.38, 0.48)
    }
  // U-shaped lower rails, swept rear uprights and cantilevered braces.
  bent(
    g,
    steel,
    0.032,
    [
      [-0.548, 0.38, 0.72],
      [-0.37, 0.38, -0.776],
      [0.37, 0.38, -0.776],
      [0.548, 0.38, 0.72],
    ],
    0.14,
    10,
  )
  for (const s of [-1, 1]) {
    bent(
      g,
      steel,
      0.032,
      [
        [s * 0.548, 0.38, 0.72],
        [s * 0.52, 0.987, 0.664],
        [s * 0.448, 0.987, -0.356],
      ],
      0.145,
      10,
    )
    bent(
      g,
      steel,
      0.013,
      [
        [s * 0.418, 0.42, -0.389],
        [s * 0.441, 0.42, -0.212],
        [s * 0.48, 0.947, 0.234],
        [s * 0.502, 0.947, 0.404],
      ],
      0.051,
    )
    cyl(g, steel, s * 0.548, 0.375, 0.718, 0.042, 0.077)
    rod([s * 0.483, 0.994, -0.379], [s * 0.511, 0.994, 0.576], 0.016)
  }
  rod([-0.455, 0.989, -0.29], [0.455, 0.989, -0.29], 0.025)
  rod([-0.496, 0.989, 0.465], [0.496, 0.989, 0.465], 0.025)
  // Side walls narrow toward the nose and have a pronounced rake at the back.
  const sidePt = (s, u, t) => [
    s * (0.416 + 0.104 * u + 0.028 * t),
    1.039 + 0.056 * (1 - u) + t * (0.912 + 0.167 * u),
    mix(-0.952 - 0.023 * t, 0.588 + 0.297 * t, u),
  ]
  for (let layer of [0, 0.097, 0.395, 0.717, 0.972, 1]) {
    let a = sidePt(-1, 1, layer),
      b = sidePt(-1, 0, layer),
      c = sidePt(1, 0, layer),
      d = sidePt(1, 1, layer)
    bent(g, layer === 1 ? steel : wire, layer === 1 ? 0.016 : 0.009, [a, b, c, d], 0.071, 6)
    if (layer === 0.097) {
      for (let side of [-1, 1]) rod(sidePt(side, 1, layer), [0.23 * side, a[1], a[2]], 0.009)
    } else if (layer !== 0.972) rod(a, d, 0.009)
  }
  for (let i = 0; i <= 20; i++) {
    const u = (i + 0.47) / 21.94
    let a = sidePt(-1, u, 0),
      b = sidePt(1, u, 0)
    rod(a, b, 0.006, 5)
    for (let s of [-1, 1]) rod(sidePt(s, u, 0), sidePt(s, u, 1), i % 5 === 0 ? 0.009 : 0.0065)
  }
  for (let i = 0; i < 13; i++) {
    const u = (i + 1) / 14
    for (let v of [0, 1]) {
      const pin = (t) => sidePt(-1, v, t).map((a, k) => mix(a, sidePt(1, v, t)[k], u))
      rod(pin(v === 1 && Math.abs(u - 0.5) < 0.205 ? 0.395 : 0), pin(1), 0.0065)
    }
    const a = sidePt(1, 0, 0),
      b = sidePt(1, 1, 0)
    rod([a[0] * (2 * u - 1), a[1] - 0.012, a[2]], [b[0] * (2 * u - 1), b[1] - 0.012, b[2]], 0.007)
  }
  for (let s of [-1, 1]) {
    rod(sidePt(s, 0, 0.08), sidePt(s, 0, 1), 0.014, 8)
    bent(
      g,
      steel,
      0.022,
      [
        [s * 0.52, 1.022, 0.578],
        [s * 0.553, 2.223, 0.905],
        [s * 0.558, 2.263, 1.08],
      ],
      0.092,
      9,
    )
    bent(g, steel, 0.011, [
      [s * 0.521, 1.149, 0.584],
      [s * 0.536, 1.98, 0.8],
      [s * 0.535, 2.117, 0.82],
      [s * 0.535, 2.125, 0.921],
    ])
    axle(g, steel, s * 0.558, 2.132, 0.885, 0.039, 0.052)
    axle(g, blue, s * 0.581, 2.132, 0.885, 0.021, 0.026)
    cyl(g, blue, s * 0.555, 2.256, 1.078, 0.062, 0.238, 0.062, 16).rotation.x = 1.42
    ball(g, blue, s * 0.555, 2.274, 1.19, 0.063, 0.061, 0.058, 2)
    axle(g, blue, s * 0.486, 2.262, 1.119, 0.058, 0.104)
    axle(g, steel, s * 0.43, 2.262, 1.119, 0.048, 0.017)
    axle(g, steel, s * 0.606, 2.256, 1.078, 0.026, 0.015, 6)
  }
  axle(g, white, 0, 2.262, 1.119, 0.045, 0.91, 24)
  // A fitted liner with a flat top supported by the lower cross wires.
  box(g, rubber, 0, matTop * 2 - 0.028, -0.135, 0.795, 0.056, 1.375)
  for (let i = -5; i <= 5; i++)
    box(g, '#373238', i * 0.068, matTop * 2, -0.135, 0.019, 0.002, 1.365)
  // A squeeze bulb, clamp and flared trumpet on the left rail.
  const gold = metal('gold')
  if (game.polish) {
    gold.envMap = game.polish
    gold.envMapIntensity = 1.29
    gold.roughness = 0.222
  }
  stick(g, steel, V(-0.536, 2.076, 0.776), V(-0.68, 2.18, 0.755), 0.023)
  const horn = group(frame, -0.68, 2.18, 0.754),
    squeeze = group(horn, 0, 0, 0.024)
  ball(squeeze, rubber, 0, 0, 0.082, 0.094, 0.094, 0.131, 2)
  for (let i = -1; i <= 1; i++)
    ring(squeeze, rubber, 0, 0, 0.082 + 0.036 * i, 0.091 - Math.abs(i) * 0.005, 0.006, 24)
  const shell = [
    [0.028, 0.019],
    [0.037, 0.003],
    [0.036, -0.086],
    [0.033, -0.186],
    [0.038, -0.255],
    [0.046, -0.305],
    [0.063, -0.342],
    [0.102, -0.375],
    [0.138, -0.392],
    [0.146, -0.399],
    [0.14, -0.406],
    [0.124, -0.401],
    [0.098, -0.385],
    [0.059, -0.36],
    [0.034, -0.315],
    [0.023, -0.268],
    [0.018, -0.209],
  ]
  const bell = mesh(
    horn,
    new T.LatheGeometry(
      shell.map((p) => new T.Vector2(...p)),
      56,
    ),
    gold,
    0,
    0,
    0,
  )
  bell.rotation.x = Math.PI / 2
  gold.side = T.DoubleSide
  for (let z of [-0.015, -0.042, -0.181, -0.24]) ring(horn, gold, 0, 0, z, 0.039, 0.006, 28)
  ring(horn, gold, 0, 0, -0.399, 0.142, 0.008, 52)
  cyl(horn, rubber, 0, 0, -0.211, 0.018, 0.01, 0.018, 24).rotation.x = 1.57
  bake(squeeze)
  const soda = new T.MeshStandardMaterial({
    metalness: 0.41,
    roughness: 0.24,
    map: tex(384, 256, (c) => {
      c.fillStyle = '#bd1422'
      c.fillRect(0, 0, 384, 256)
      c.fillStyle = '#fff9de'
      for (let x = 0; x < 384; x += 192) {
        c.save()
        c.translate(x + 119, 233)
        c.rotate(-1.57)
        c.font = 'italic bold 66px serif'
        c.fillText('Fizz!', 25, 0)
        c.restore()
      }
      for (let y of [10, 230]) c.fillRect(0, y, 384, 5)
    }),
  })
  const rear = lampLens(true),
    head = lampLens(false),
    lights = []
  // Concentric loops keep the full planar UV pattern on a convex front surface.
  const capGeo = new T.SphereGeometry(0.098, 48, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(
    Math.PI / 2,
  )
  for (let i = 0; i < capGeo.attributes.position.count; i++) {
    const pt = capGeo.attributes.position
    capGeo.attributes.uv.setXY(i, 0.5 + pt.getX(i) / 0.196, 0.5 + pt.getY(i) / 0.196)
  }
  for (let side of [-1, 1]) {
    for (let [z, x, y, lamp] of [
      [-0.99, 0.374, 1.34, head],
      [0.744, 0.496, 1.43, rear],
    ]) {
      const dir = Math.sign(z)
      cyl(g, rubber, side * x, y, z, 0.128, 0.106, 0.133, 20).rotation.x = 1.571
      ring(g, steel, side * x, y, z + dir * 0.059, 0.109, 0.018, 20)
      const face = mesh(g, capGeo, lamp, side * x, y, z + dir * 0.06)
      face.scale.z = 0.336
      if (dir < 0) face.rotation.y = Math.PI
      const halo = glow(
        g,
        dir < 0 ? '#fff3c1' : '#ff260e',
        side * x,
        y,
        z + dir * 0.103,
        0.588,
        0.33,
      )
      lights.push({ halo, front: dir < 0 })
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.785
        cyl(
          g,
          steel,
          side * x + Math.cos(a) * 0.114,
          y + Math.sin(a) * 0.114,
          z + dir * 0.077,
          0.008,
          0.009,
          0.008,
          6,
        ).rotation.x = 1.571
      }
      bent(g, rubber, 0.012, [
        [side * x, y, z],
        [side * x, 1.022, z * 0.81],
        [side * 0.498, 0.95, 0.34],
        [side * 0.52, 0.61, 0.627],
      ])
    }
  }
  for (let i = 0; i < 6; i++)
    axle(g, i % 3 ? '#705442' : '#413630', -0.336 + 0.029 * i, 2.262, 1.119, 0.052, 0.032)
  const wash = shadow(contact, 0, 0.028, 0, 2.82, 3.86)
  wash.material = wash.material.clone()
  wash.material.blending = T.AdditiveBlending
  wash.material.opacity = 0.94
  const pods = group(frame),
    guard = group(frame),
    flag = group(frame)
  for (let d of [-1, 1]) {
    const x = d * 0.53
    for (let [mat, z, r, l, r2] of [
      [steel, 0.37, 0.125, 0.505, 0.125],
      [soda, 0.37, 0.13, 0.43, 0.13],
      [steel, 0.62, 0.101, 0.08, 0.078],
      [gold, 0.694, 0.079, 0.089, 0.112],
      [rubber, 0.742, 0.097, 0.008, 0.097],
    ])
      cyl(pods, mat, x, 0.581, z, r, l, r2, 24).rotation.x = Math.PI / 2
    for (let z of [0.16, 0.574]) ring(pods, steel, x, 0.581, z, 0.135, 0.011, 22)
    for (let u of [0, 1]) {
      stick(guard, gold, V(...sidePt(d, u, 0)), V(...sidePt(d, u, 1)), 0.028)
    }
  }
  bake(pods)
  bake(guard)
  const jets = [-1, 1].map((side) => {
    const root = group(frame)
    for (let [color, r, len, opacity] of [
      ['#2157ff', 0.128, 1.98, 0.38],
      ['#06d8ff', 0.091, 1.41, 0.67],
      ['#efffff', 0.057, 0.94, 0.94],
    ]) {
      const mat = new T.MeshBasicMaterial({
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        opacity,
        depthWrite: false,
      })
      const o = cyl(root, mat, 0, 0, len * 0.5, r, len, 0.005, 16)
      o.rotation.x = Math.PI * 0.5
    }
    glow(root, '#54ddff', 0, 0, 0.12, 0.81, 0.83)
    return { root, side }
  })

  const pennants = [1, 2, 3].map((style) =>
    textile(
      tex(256, 128, (c) => {
        if (style === 3) {
          c.fillStyle = '#edb334'
          c.fillRect(0, 0, 256, 128)
          c.fillStyle = '#152036'
          for (let row = 0; row < 4; row++)
            for (let k = 0; k < 8; k++) if ((k + row) % 2) c.fillRect(k * 32, row * 32, 32, 32)
          c.fillStyle = '#e22e40'
          c.fillRect(0, 0, 14, 128)
        } else if (style === 2) {
          c.fillStyle = '#d92e49'
          c.beginPath()
          c.moveTo(0, 0)
          c.lineTo(256, 64)
          c.lineTo(0, 128)
          c.fill()
          c.fillStyle = '#ffef95'
          c.fill(new Path2D('M88 23 L37 69 L67 69 L50 105 L119 51 L84 51 Z'))
        } else {
          c.fillStyle = '#168e98'
          c.beginPath()
          c.moveTo(0, 0)
          c.lineTo(256, 63)
          c.lineTo(0, 128)
          c.fill()
          c.fillStyle = '#ffdc65'
          c.beginPath()
          c.ellipse(76, 63, 38, 23, 0, 0, 7)
          c.moveTo(95, 63)
          c.lineTo(130, 84)
          c.lineTo(130, 43)
          c.fill()
          c.fillStyle = '#602e20'
          c.beginPath()
          c.arc(55, 59, 5, 0, 7)
          c.fill()
        }
        c.globalCompositeOperation = 'source-atop'
        c.fillStyle = '#fff2'
        for (let j = 0; j < 256; j += 3) {
          c.fillRect(j, 0, 1, 128)
          c.fillRect(0, j, 256, 1)
        }
      }),
      { alphaTest: 0.47 },
    ),
  )
  const spring = new Pennant(),
    cloth = mesh(flag, new T.PlaneGeometry(0.72, 0.46, 10, 4), pennants[0], 0, 0, 0)
  const points = cloth.geometry.attributes.position
  cloth.name = 'pennant'
  flag.position.set(0.556, 2.375, 1.045)
  cyl(flag, gold, 0, -0.0675, 0, 0.014, 0.135, 0.014, 9)
  const cap = ball(flag, gold, 0, 0.91, 0, 0.037)
  const segments = new T.InstancedMesh(new T.CylinderGeometry(0.014, 0.014, 1, 9), gold, 8)
  segments.frustumCulled = false
  flag.add(segments)
  const element = new T.Object3D(),
    dir = V(),
    up = V(0, 1, 0)
  for (let i = 0; i < 6; i++)
    ring(
      g,
      steel,
      0.556 + 0.004 * i,
      2.24 + 0.028 * i,
      1.045 + 0.002 * i,
      0.036,
      0.009,
      14,
    ).rotation.x = 1.57
  bake(g)
  const soft = shadow(contact, 0, 0.002, 0, 1.78, 2.49)
  soft.material = soft.material.clone()
  const upAxis = V(0, 1, 0),
    normal = V(),
    inverseFrame = new T.Quaternion()
  contact.name = 'Wheel contact'
  contact.scale.set(0.55, 0.5, 0.55)
  frame.name = 'Shopping cart'
  frame.traverse((o) => {
    o.userData.vehicle = true
    if (o.isMesh) {
      o.receiveShadow = false
      if (o.material === wire) o.castShadow = false
    }
  })
  frame.scale.set(0.55, 0.5, 0.55)

  return (cart, p, dt) => {
    const { x, y, z, yaw } = cart
    steel.color.set(['#e5e2df', '#db7754', '#525563', '#e6b13f'][game.profile.paint])
    wire.color.copy(steel.color)
    // Keep the contact patch under the vehicle during take-off, roll and
    // suspension travel. Fade over drops and avoid spanning ramp lips.
    const { floor, h: ground } = game.floorAt(x, z, y + 0.1)
    const gap = Math.max(0, y - ground)
    contact.visible = gap < 2.1 && !floor.body && (!p.skating || Math.abs(p.pitch) < 0.065)
    if (contact.visible) {
      const road = floor.kind === 'road'
      const h = road
        ? z > 104 || z < -113
          ? ground + 0.038
          : Math.max(0.026, ground + 0.021)
        : ground + 0.009
      contact.position.set(x, h, z)
      normal.copy(upAxis)
      if (road && (z > 113 || z < -113)) normal.set(0, 1, -grade(z)).normalize()
      if (floor.kind === 'ramp') {
        const slope =
          (floor.rise / floor.len) *
          (1 + (1.26 * ((x - floor.x) * floor.dx + (z - floor.z) * floor.dz)) / floor.len)
        normal.set(-slope * floor.dx, 1, -slope * floor.dz).normalize()
      } else if (floor.kind === 'stairs') normal.set(-floor.rise / floor.w, 1, 0).normalize()
      contact.quaternion.setFromUnitVectors(upAxis, normal)
      contact.rotateY(-yaw)
      const fade = Math.max(0, 1 - gap / 2.1)
      soft.material.opacity = (game.quality === 'High' ? 0.27 : 0.58) * fade * fade
      soft.scale.set(1.78 + gap * 0.4, 2.49 + gap * 0.5, 1)
      wheelsContact.visible = gap < 0.047
      wash.material.opacity = 0.84 * fade * fade
    }
    wash.visible = !!game.profile.glow && gap < 2.1
    wash.material.color.set(['#fff', '#ffab0d', '#1cf5ff', '#fd2672'][game.profile.glow])
    blue.color.set(['#192d4f', '#c23c26', '#188d92', '#faa02e', '#653188'][game.profile.grip])
    guard.visible = game.profile.basket > 0
    pods.visible = game.profile.boost > 0
    const night =
      game.lights === 'On' || (game.lights !== 'Off' && (game.clock < 360 || game.clock > 1080))
    head.emissiveIntensity = night ? 1.56 : 0.016
    rear.emissiveIntensity = p.braking ? 2.56 : night ? 0.86 : 0.07
    for (const { halo, front } of lights) {
      halo.visible = night || (!front && !!p.braking)
      halo.material.opacity = front ? 0.38 : p.braking ? 0.44 : 0.18
    }

    flag.visible = !!game.profile.flag
    if (flag.visible) {
      cloth.material = pennants[game.profile.flag - 1] || pennants[0]
      spring.step(cart, dt, game.time)
      const { pole, fabric } = spring
      cap.position.copy(pole[8])
      for (let i = 0; i < 8; i++) {
        element.position.lerpVectors(pole[i], pole[i + 1], 0.5)
        dir.subVectors(pole[i + 1], pole[i])
        element.scale.y = dir.length() + 0.003
        element.quaternion.setFromUnitVectors(up, dir.normalize())
        element.updateMatrix()
        segments.setMatrixAt(i, element.matrix)
      }
      segments.instanceMatrix.needsUpdate = true
      fabric.forEach((a, i) => points.setXYZ(i, a.x, a.y, a.z))
      points.needsUpdate = true
      cloth.geometry.computeVertexNormals()
    }
    chassis(frame, cart, p)
    const turn = p.riding ? p.turn : 0
    const h = p.riding && p.meow > 0 ? 0.68 - p.meow : 1
    const push = h < 0.37 ? Math.sin(Math.PI * Math.sqrt(h / 0.37)) : 0
    squeeze.scale.set(1 + push * 0.22, 1 - push * 0.45, 1 - push * 0.4)
    horn.rotation.x = push * 0.19 + Math.sin(h * 54) * Math.exp(-h * 7) * 0.106
    horn.rotation.y = push * 0.09
    for (const jet of jets) {
      jet.root.position.fromArray(exhaust(jet.side, pods.visible))
      jet.root.visible = !!p.boosting
      if (jet.root.visible) {
        const t = game.time * 59 + jet.side
        jet.root.scale.set(
          1 + 0.09 * Math.cos(t),
          1 + 0.12 * Math.sin(t),
          0.8 + 0.19 * Math.sin(t) + 0.14 * Math.cos(t * 0.48),
        )
        jet.root.rotation.y = 0.036 * Math.sin(0.514 * t)
      }
    }
    const hillside = p.riding && p.grounded && !p.skating && p.floor?.kind === 'road' && z < -113.5
    const slope = hillside ? grade(z) : 0
    const centreLift = hillside ? yaleLift(x, z) : 0
    if (hillside)
      normal
        .set(0, 1, -slope)
        .normalize()
        .applyQuaternion(inverseFrame.copy(frame.quaternion).invert())
    for (let [n, { wheel, pivot, end }] of casters.entries()) {
      if (!p.riding) {
        pivot.position.y = 0
        continue
      }
      const wheelHeight = game.springs[n].ground ?? y
      // The halfpipe pose already includes the slope. Street suspension
      // samples are stale there, so only compensate for body roll.
      const extension = p.skating
        ? p.grounded
          ? -pivot.position.x * p.bank
          : -0.021
        : p.grounded
          ? clamp(
              (wheelHeight - y - (cart.heave || 0)) / 0.5 +
                pivot.position.z * frame.rotation.x -
                pivot.position.x * frame.rotation.z,
              -0.142,
              0.142,
            )
          : -0.021
      if (hillside) {
        // Resolve the tyre contact against the incline at the interpolated
        // render position. A full physics tick of lag is visible at speed.
        const { x: dx, z: dz } = pivot.position
        const step =
          yaleLift(
            x + dx * 0.55 * Math.cos(yaw) - dz * 0.55 * Math.sin(yaw),
            z + dx * 0.55 * Math.sin(yaw) + dz * 0.55 * Math.cos(yaw),
          ) - centreLift
        const sink =
          ((cart.heave || 0) - step) / Math.hypot(1, slope) +
          frame.scale.x * dx * normal.x +
          frame.scale.z * dz * normal.z
        pivot.position.y = clamp((0.003 - sink) / (frame.scale.y * normal.y), -0.22, 0.235)
      } else pivot.position.y += (extension - pivot.position.y) * (1 - Math.exp(-dt * 29))
      wheel.rotation.x -= dt * Math.min(39, p.speed / 0.061) * Math.sign(p.drive)
      let target = (p.drive < 0 ? Math.PI : 0) + (end < 0 ? clamp(-turn * 0.165, -0.57, 0.57) : 0)
      pivot.rotation.y += angle(target - pivot.rotation.y) * (1 - Math.exp(-12 * dt))
    }
  }
}
