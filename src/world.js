import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { streets } from './structures.js'
import { tower, tankMaterials } from './tower.js'
import { roofOcclusion } from './indirect.js'
import { reflectSky } from './lighting.js'
import { flagLine } from './layout.js'
import { makeBridge, cord } from './bridge.js'
import { canyon, canyonVista, lanterns, steppingStone, outcrop } from './canyon.js'
import { flags } from './pennants.js'
import { parkour, tyre, hurdle } from './course.js'
import { finish as m, contact } from './materials.js'
import { trolley } from './trolley.js'
import * as T from 'three'
import {
  V,
  group,
  box,
  ball,
  cyl,
  ring,
  stick,
  pipe,
  mesh,
  plane,
  glow,
  shadow,
  tex,
  repeat,
  sky,
  bake,
  rng,
  pick,
  basic,
} from './art.js'
import { TAU, tubePoint, mix } from './sim.js'
const iron = '#36435b',
  gold = '#f5b445',
  dark = '#703b32',
  pine = '#be6b39',
  rope = '#e3ae66',
  rim = '#ffe0ab',
  red = '#d63832'
const teal = basic('#6dfff8'),
  sun = basic('#ffed98'),
  pink = basic('#ffa1db')
function flowers(g, w, d) {
  const planter = group(g)
  if (d > w) {
    planter.rotation.y = Math.PI / 2
    ;[w, d] = [d, w]
  }
  const count = Math.round(w / 1.29)
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5 - count / 2) * w) / count
    box(planter, m.planter, x, 0.355, 0, w / count, 0.71, d)
  }
  for (let h of [0.075, 0.668]) box(planter, m.oak, 0, h, 0, w + 0.05, 0.078, d + 0.065)
  box(planter, '#39231f', 0, 0.701, 0, w, 0.052, d)
  for (let i = 0; i < 4; i++) {
    let a = plane(
      planter,
      m.flowers,
      0,
      0.982 + Math.sin(i) * 0.123,
      (i / 3 - 0.5) * d * 0.85,
      w * 1.03,
      1.42,
      0,
    )
    a.rotation.x = (i - 1.6) * 0.29
    a.rotation.y = (i % 2) * Math.PI
  }
  for (let i = 0; i < 10; i++) {
    let pl = plane(
      planter,
      m.flowers,
      (i / 9 - 0.5) * w * 0.92,
      1.064,
      0,
      d * 1.23,
      1.03 + rng() * 0.28,
      0,
    )
    pl.rotation.y = Math.PI / 2 + rng() * 0.42
  }
}
function vent(g, w, h, d) {
  mesh(g, new RoundedBoxGeometry(w, h, d, 2, 0.046), m.zinc, 0, h * 0.5, 0)
  for (let y of [0.1, h - 0.07]) box(g, m.beam, 0, y, 0, w + 0.082, 0.11, d + 0.082)
  for (let s of [-1, 1]) {
    box(g, m.fan, s * w * 0.247, h * 0.506, d * 0.5, w * 0.487, h * 0.861, 0.083)
    for (let u of [-1, 1])
      for (let v of [-1, 1]) {
        cyl(
          g,
          m.bands,
          s * w * 0.247 + u * w * 0.206,
          h * (0.5 + v * 0.369),
          d * 0.5 + 0.05,
          0.032,
          0.023,
          0.032,
          6,
        ).rotation.x = Math.PI / 2
      }
    box(g, iron, s * (w * 0.5 + 0.015), h * 0.5, 0, 0.03, h * 0.68, d * 0.7)
    for (let i = 0; i < 11; i++)
      box(g, m.zinc, s * (w * 0.5 + 0.05), h * 0.224 + 0.059 * h * i, 0, 0.074, 0.046, d * 0.72)
    for (let x of [-0.43, 0.43]) box(g, m.beam, x * w, 0.13, s * d * 0.39, 0.12, 0.25, 0.27)
  }
  box(g, m.zinc, 0, h, 0, w - 0.06, 0.05, d - 0.06)
}
function skyline(scene, id) {
  if (id) return canyonVista(scene)
  streets(scene)
  const g = group(scene)
  for (let i = 0; i < 31; i++) {
    const s = i % 2 ? -1 : 1,
      x = (18 + rng() * 36) * s,
      z = 18 - rng() * 135,
      h = rng() * 10 - 9
    {
      let w = 5 + rng() * 5,
        d = 5 + rng() * 4

      const j = group(g, x, h, z)
      box(j, m.building, 0, -12, 0, w, 24, d)
      box(j, '#dfb19a', 0, 0, 0, w + 0.4, 0.28, d + 0.4)
      box(j, '#827779', 0, 0.17, 0, w - 0.1, 0.12, d - 0.1)
      for (let k = 0; k < 4; k++) box(j, m.zinc, 0, -k * 8, 0, w + 0.27, 0.21, d + 0.27)
      if (i % 9 === 0) tower(j, 5.9, false)
      else box(j, m.bricks, 0, 0.8, 0, w * 0.36, 1.5, d * 0.3)
    }
  }
  // Set back several staggered blocks below both roof ends. The skyline
  // joins real rooflines even at steep camera pitch.
  for (let sign of [-1, 1])
    for (let row = 0; row < 3; row++)
      for (let k = -3; k <= 3; k++) {
        let w = 7 + rng() * 3,
          d = 8 + rng() * 3
        const x = k * 12 + (row % 2) * 4 + rng() * 2,
          z = (sign > 0 ? 23 : -116) + sign * (row * 13 + rng() * 2)
        const y = -3.4 - rng() * 11 + row * 2
        const block = group(g, x, y, z)
        box(block, m.building, 0, -15, 0, w, 30, d)
        box(block, m.wall, 0, -0.68, 0, w + 0.28, 1.28, d + 0.28)
        box(block, m.zinc, 0, 0, 0, w + 0.7, 0.24, d + 0.7)
        for (let direction of [-1, 1])
          box(block, m.bricks, 0, 0.26, direction * (d * 0.5), w, 0.44, 0.29)
        if (rng() < 0.3) tower(block, 5.2, false)
        else {
          const a = rng() > 0.5 ? -1 : 1,
            b = rng() > 0.5 ? -1 : 1
          box(block, m.bricks, a * w * 0.2, 0.85, b * 1.7, w * 0.36, 1.7, 2.1)
          box(block, m.zinc, a * w * 0.2, 1.72, b * 1.7, w * 0.36 + 0.15, 0.09, 2.26)
          for (let x of [-1.6, -0.8]) cyl(block, m.beam, x, 0.58, -1, 0.196, 1.17)
        }
      }
  bake(g, false)
}
function roof(scene, r, game, index, tiles, strings, backdrop) {
  if (game.id) return canyon(scene, r)
  const j = group(scene, r.x, r.y, r.z),
    g = group(j),
    w = r.w,
    d = r.d
  const tilemap = repeat(tiles, Math.round(w / 6), Math.round(d / 6))
  const surface = m.stone.clone()
  surface.map = tilemap
  surface.bumpMap = surface.roughnessMap = repeat(m.stone.bumpMap, Math.round(w / 6), Math.round(d / 6))
  surface.map.wrapS =
    surface.map.wrapT =
    surface.bumpMap.wrapS =
    surface.bumpMap.wrapT =
      T.MirroredRepeatWrapping
  surface.aoMap = roofOcclusion(r, game)
  surface.aoMapIntensity = 1.06
  reflectSky(surface, backdrop, 0.094, 4.3)
  plane(j, surface, 0, 0.008, 0, w, d)
  {
    box(g, m.wall, 0, -10.3, 0, w - 0.2, 20, d - 0.2)
    box(g, m.bricks, 0, -0.21, 0, w, 0.37, d)
    box(g, m.capstone, 0, -0.38, 0, w + 0.15, 0.18, d + 0.15)
    for (let s of [-1, 1]) {
      box(g, m.bricks, s * (w / 2 - 0.26), 0.22, 0, 0.52, 0.57, d)
      for (let k = 0; k < Math.ceil(d / 1.41); k++) {
        const len = d / Math.ceil(d / 1.41)
        box(g, m.capstone, s * (w / 2 - 0.26), 0.53, (k + 0.5) * len - d / 2, 0.61, 0.12, len - 0.016)
      }
      for (let end of [-1, 1]) {
        const opening =
          index === 1 && s > 0 && end === -1 ? 6.2 : index === 2 && s > 0 && end === 1 ? 5.8 : 1.85
        const len = w / 2 - opening
        box(g, m.bricks, s * (len / 2 + opening), 0.17, end * (d / 2 - 0.2), len, 0.36, 0.42)
        for (let k = 0; k < Math.ceil(len / 1.41); k++) {
          const cut = len / Math.ceil(len / 1.41)
          box(
            g,
            m.capstone,
            s * ((k + 0.5) * cut + opening),
            0.38,
            end * (d / 2 - 0.2),
            cut - 0.014,
            0.106,
            0.49,
          )
        }
      }
    }
    {
      for (let s of [-1, 1]) {
        const [a, b] = flagLine(index, s).map((o) => V(o.x, o.h, o.z - r.z))
        for (let v of [a, b]) {
          cyl(g, m.beam, v.x, v.y * 0.5, v.z, 0.067, v.y, 0.052, 16)
          cyl(g, m.beam, v.x, 0.048, v.z, 0.181, 0.096, 0.17, 18)
          cyl(g, m.gold, v.x, 0.118, v.z, 0.131, 0.06, 0.11, 18)
          cyl(g, m.beam, v.x, 0.235, v.z, 0.093, 0.18, 0.076, 16)
          cyl(g, m.gold, v.x, v.y - 0.064, v.z, 0.072, 0.092, 0.073, 18)
          ball(g, m.gold, v.x, v.y + 0.062, v.z, 0.101, 0.116, 0.101, 2)
        }
        strings.push(flags(j, a, b, strings.length))
      }
    }
  }
  bake(g)
}
function tube(scene, backdrop) {
  const g = group(scene),
    pts = []
  for (let i = 0; i < 61; i++) {
    let p = tubePoint(i / 60)
    pts.push(V(p.x, p.y + 1.15, p.z))
  }
  let curve = new T.CatmullRomCurve3(pts)
  let glass = new T.MeshPhongMaterial({
    color: '#8ee8fc',
    specular: '#ffffff',
    shininess: 38,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
    side: T.DoubleSide,
  })
  reflectSky(glass, backdrop, 0.92, 0.61, true)
  const colors = [0xdb633d, 0xf4bf5e, 0x2e9a9b, 0xe96f52]
  for (let i = 0; i < 8; i++) {
    const sub = Array.from({ length: 12 }, (_, k) => curve.getPoint((i + k / 11) / 8))
    const trough = new T.TubeGeometry(new T.CatmullRomCurve3(sub), 11, 1.302, 28)
    const arr = trough.index.array,
      filtered = [],
      p = trough.attributes.position
    for (let t = 0; t < arr.length; t += 3) {
      const a = arr[t],
        center = sub[Math.floor(a / 29)]
      if (p.getY(a) < center.y - 0.57) filtered.push(arr[t], arr[t + 1], arr[t + 2])
    }
    trough.setIndex(filtered)
    mesh(
      g,
      trough,
      reflectSky(
        new T.MeshStandardMaterial({
          color: colors[i % 4],
          map: m.zinc.map,
          roughness: 0.29,
          metalness: 0.18,
          side: T.DoubleSide,
        }),
        backdrop,
        0.23,
        1.3,
      ),
      0,
      0,
      0,
    )
  }
  for (let s of [-1, 1])
    pipe(
      g,
      basic('#fff5cd'),
      pts.map((p) => p.clone().add(V(s * 0.93, 0.87, 0))),
      0.021,
      64,
    )
  mesh(scene, new T.TubeGeometry(curve, 70, 1.31, 28), glass, 0, 0, 0)
  for (let i = 0; i <= 16; i++) {
    let t = i / 16,
      q = group(g)
    q.position.copy(curve.getPoint(t))
    q.lookAt(curve.getPoint(t).add(curve.getTangent(t)))
    const near = i === 0 || i === 16
    ring(q, near ? m.oak : m.beam, 0, 0, 0, 1.32, near ? 0.221 : 0.084, 30)
    ring(q, near ? m.copper : '#fc934f', 0, 0, 0.073, 1.324, near ? 0.166 : 0.04, 22)
    ring(q, teal, 0, 0, 0, near ? 1.102 : 1.237, 0.033, 22)
    if (near)
      for (let j = 0; j < 12; j++) {
        const clamp = group(q, 1.32 * Math.sin((TAU * j) / 12), 1.32 * Math.cos((TAU * j) / 12), 0)
        clamp.rotation.z = (-TAU * j) / 12
        mesh(clamp, new RoundedBoxGeometry(0.19, 0.438, 0.463, 1, 0.027), m.bands, 0, 0, 0)
        const face = i ? 0.24 : -0.24
        cyl(clamp, m.copper, 0, 0, face, 0.088, 0.036, 0.088, 8).rotation.x = Math.PI / 2
        ball(clamp, sun, 0, 0, face * 1.09, 0.046, 0.046, 0.026, 1)
      }
  }
  for (let s of [-1, 1])
    pipe(
      g,
      teal,
      pts.map((p) => p.clone().add(V(0.81 * s, -0.92, 0))),
      0.065,
      60,
    )
  bake(g)
}
export function environment(scene, game, backdrop, canopy) {
  m.cord = cord()
  if (!game.id) tankMaterials()
  if (game.id) lanterns(scene, game.props, canopy)
  let skybox = sky(scene, backdrop)
  const tiles = (game.id ? m.moss : m.stone).map,
    g = group(scene)
  const strings = []
  game.roofs.forEach((r, i) => roof(scene, r, game, i, tiles, strings, backdrop))
  const dynamic = []
  for (let r of game.props) {
    let container = g
    if (r.body) {
      container = group(scene)
      dynamic.push({ r, object: container, ao: shadow(scene, 0, 0, 0, r.w * 1.97, r.d * 2.21) })
    }
    const { w, d } = r,
      h = r.y - r.base
    const j =
      r.body && r.kind !== 'hurdle'
        ? group(container, 0, r.kind === 'tyre' ? 0 : -h * 0.5, 0)
        : group(g, r.x, r.base, r.z)
    if (r.kind === 'shroom' || r.kind === 'rock') shadow(j, 0, 0, 0, w * 2.5, d * 2.5)
    else if (!r.body && r.kind !== 'tank') contact(j, w, d)
    switch (r.kind) {
      case 'tyre':
        tyre(j)
        break
      case 'tank':
        tower(j, h)
        break
      case 'flower':
        flowers(j, w, d)
        break
      case 'vent':
        vent(j, w, h, d)
        break
      case 'crate':
        mesh(j, new RoundedBoxGeometry(w, h, d, 2, 0.032), m.carton, 0, h / 2, 0)
        for (let t of [-1, 1]) box(j, '#a77248', 0, h + 0.001, t * d * 0.241, w * 0.88, 0.003, 0.006)
        box(j, '#e2a467', 0, h, 0, w * 0.22, 0.009, d)
        box(j, dark, 0, h + 0.006, 0, w, 0.002, 0.012)
        break
      case 'hurdle':
        hurdle(j, w, h, container)
        break
      case 'shroom':
        for (let k = 0; k < 9; k++) {
          const a = (k * TAU) / 9
          let bush = plane(
            j,
            m.flora,
            Math.cos(a) * 0.91,
            0.294,
            Math.sin(a) * 0.91,
            1.68,
            0.73 + rng() * 0.53,
            0,
          )
          bush.rotation.y = Math.PI * 0.5 - a
        }
        break
      case 'rock':
        outcrop(j, w, d, h)
        break
    }
  }
  for (let { object } of dynamic) bake(object)
  bake(g)
  skyline(scene, game.id)
  let ride,
    pads = []
  if (!game.id) {
    tube(scene, backdrop)
    parkour(scene, game)
    ride = trolley(scene)
  }
  for (let r of game.pads) {
    let obj = group(scene)
    steppingStone(obj, r, pads.length)
    pads.push(bake(obj))
  }
  const bridge = makeBridge(scene, game)
  let particles = new T.BufferGeometry(),
    coords = new Float32Array(1500)
  for (let i = 0; i < coords.length; i += 3) {
    coords[i] = rng() * 34 - 17
    coords[i + 1] = rng() * 15 - 2
    coords[i + 2] = rng() * 121 - 110
  }
  particles.setAttribute('position', new T.BufferAttribute(coords, 3))
  const stars = new T.Points(
    particles,
    new T.PointsMaterial({ size: game.id ? 0.052 : 0.029, color: game.id ? '#95fff8' : '#fff1ae' }),
  )
  scene.add(stars)
  return (camera, dt) => {
    skybox.position.copy(camera.position)
    bridge()
    for (const step of strings) step(dt)
    stars.position.set(Math.sin(game.time * 0.35) * 2, Math.sin(game.time * 0.58) * 0.83, 0)
    for (let { object, r, ao } of dynamic) {
      if (!(object.visible = Math.abs(game.p.z - r.z) < 54)) {
        ao.visible = false
        continue
      }
      object.position.copy(r.body.position)
      object.quaternion.copy(r.body.quaternion)
      const surface = game.floorAt(r.x, r.z).h
      ao.position.set(r.x, surface + 0.029, r.z)
      ao.visible = surface > -3 && r.body.position.y > surface
      if (r.kind === 'hurdle') {
        const q = r.body.quaternion
        ao.rotation.z = Math.atan2(2 * (q.w * q.y - q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z))
      }
    }
    if (ride) {
      ride(game.cart, game.p, dt)
    }
    pads.forEach((p, i) => {
      let a = game.pads[i]
      p.position.set(a.x, a.y, a.z)
    })
  }
}
