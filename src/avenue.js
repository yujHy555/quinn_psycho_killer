import { asphalt } from './layout.js'
import * as T from 'three'
import { group, box, stick, ball, mesh, ring, V, tex, rng, bake, shadow, glow, cyl } from './art.js'
import { finish as m } from './materials.js'
import { clamp, dist } from './sim.js'

// Scattered petals at the two trees on De Korte Street.
function scatter(root, r) {
  const base = group(root, r.x, r.base, r.z),
    b = r.bloom,
    o = new T.Object3D(),
    col = new T.Color()
  const petals = new T.InstancedMesh(
    new T.PlaneGeometry(0.047, 0.035),
    new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.78 }),
    400,
  )
  for (let i = 0; i < 400; i++) {
    const z = clamp(r.z + (rng() - 0.5) * 4, -9, 9)
    o.position.set((rng() - 0.5) * 9, Math.abs(z) < 6.07 ? -0.13 : 0.022, z - r.z)
    o.rotation.set(-1.51, rng() * 0.37, rng() * 3)
    o.scale.setScalar(0.51 + rng() * 0.84)
    o.updateMatrix()
    petals.setMatrixAt(i, o.matrix)
    petals.setColorAt(i, col.set(b ? '#cf81ea' : '#9b9733').multiplyScalar(0.63 + rng() * 0.52))
  }
  base.add(petals)
}
function pigeon(root, game, x, z, h, seed) {
  const bird = group(root, x, h, z),
    body = group(bird),
    head = group(bird, 0, 0.237, -0.119)
  const neck = new T.MeshPhysicalMaterial({
    color: '#35505a',
    roughness: 0.42,
    iridescence: 1,
    iridescenceIOR: 1.49,
    iridescenceThicknessRange: [312, 454],
    sheen: 0.33,
    sheenColor: 0xa3509d,
  })
  ball(body, '#848494', 0, 0.144, 0.017, 0.083, 0.102, 0.157, 2).rotation.x = 0.34
  ball(body, neck, 0, 0.209, -0.087, 0.07, 0.096, 0.068, 2).rotation.x = -0.38
  ball(head, '#505462', 0, 0.046, -0.004, 0.059, 0.064, 0.077, 2)
  stick(head, '#292734', V(0, 0.048, -0.062), V(0, 0.032, -0.14), 0.026, 0.004, 9)
  ball(head, '#cec3b5', 0, 0.058, -0.078, 0.018, 0.012, 0.021)
  for (let i = -3; i <= 3; i++) {
    const feather = ball(
      body,
      i % 2 ? '#32343e' : '#464852',
      i * 0.017,
      0.112,
      0.186,
      0.018,
      0.013,
      0.135,
    )
    feather.rotation.y = 0.081 * i
    feather.rotation.x = 0.16
  }
  const wings = []
  for (let s of [-1, 1]) {
    ball(head, '#ee8c32', s * 0.052, 0.06, -0.03, 0.009, 0.014, 0.014)
    ball(head, '#10151e', s * 0.059, 0.06, -0.03, 0.006, 0.009, 0.009)
    stick(body, '#bd6658', V(0.041 * s, 0.086, 0), V(0.046 * s, 0.013, 0.02), 0.009)
    for (let i = -1; i <= 1; i++)
      stick(
        body,
        '#ba594d',
        V(0.046 * s, 0.011, 0.02),
        V(0.045 * s + 0.023 * i, 0.006, -0.03),
        0.005,
      )
    const wing = group(bird, s * 0.066, 0.176, 0)
    for (let i = 0; i < 12; i++) {
      const u = i / 11
      const tip = ball(
        wing,
        i % 3 ? '#484756' : '#585864',
        s * (0.136 - u * 0.091),
        0,
        0.032 + 0.132 * u,
        0.162 - 0.094 * u,
        0.009,
        0.025,
      )
      tip.rotation.y = s * (0.18 - u * 0.91)
    }
    ball(wing, '#85899a', 0.074 * s, 0.013, 0.05, 0.112, 0.023, 0.126)
    for (let k = 0; k < 2; k++)
      ball(wing, '#39394b', 0.113 * s, 0.031, 0.046 * k + 0.055, 0.067, 0.012, 0.015).rotation.y =
        s * 0.42
    bake(wing)
    wings.push({ wing, s })
  }
  bake(body)
  bake(head)
  const blob = shadow(root, x, h + 0.004, z, 0.41, 0.56)
  let launch = -10
  bird.rotation.y = seed * 0.91
  return () => {
    const t = game.time,
      d = dist(game.p, bird)
    if (t - launch > 5.9 && d < 3.85 && game.p.y < h + 2) launch = t
    let age = t - launch,
      f = clamp(age / 5.8, 0, 1),
      height = Math.sin(f * Math.PI)
    bird.visible = blob.visible = d < 41
    if (!bird.visible) return
    if (f < 1) {
      bird.position.set(
        x + height * (5 + (seed % 3)),
        h + 4.1 * Math.pow(height, 0.64),
        z - height * 1.9,
      )
      bird.rotation.y = -1.3 + (f > 0.5 ? Math.PI : 0)
    } else {
      bird.position.set(x, h, z)
      bird.rotation.y = seed * 0.91
    }
    head.rotation.x = height > 0.05 ? 0 : 0.56 * Math.max(0, Math.sin(t * 2.33 + seed)) ** 8
    for (let { wing, s } of wings) {
      const f = clamp(height * 11, 0, 1)
      wing.rotation.order = 'YXZ'
      wing.rotation.z = s * (-1.81 * (1 - f) + Math.sin(t * 29 + seed) * 0.93 * f)
      wing.rotation.y = -s * 1.43 * (1 - f)
    }
    blob.position.x = bird.position.x
    blob.position.z = bird.position.z
    blob.visible = height < 0.11
  }
}
export function avenue(root, game) {
  const tasks = []
  for (const r of game.city.props) if (r.kind === 'tree') scatter(root, r)
  for (let [j, a] of [
    [-97.4, -3.88, 0.018],
    [-95.8, -4.37, 0.018],
    [-82, 1.9, 0.018],
    [-67.6, -16, 13.35],
    [43, 36, 0.15],
    [44, 35, 0.15],
    [19, -5, 0.015],
  ].entries())
    tasks.push(pigeon(root, game, ...a, j))
  const lamps = group(root)
  for (let r of game.city.props)
    if (r.kind === 'lamp') {
      const d = 2.44 * r.sign
      const x = r.x + (r.across ? 0 : d),
        z = r.z + (r.across ? -d : 0)
      glow(lamps, '#ffb85a', x, 7.1 + r.base, z, 2.33, 0.91)
      let cone = shadow(lamps, x, Math.max(0, asphalt(x, z)) + 0.019, z, 9.6, 9.6)
      cone.material = cone.material.clone()
      cone.material.color.set('#ffba5a')
      cone.material.blending = T.AdditiveBlending
      cone.material.opacity = 0.42
    }
  return (dt) => {
    for (let fn of tasks) fn(dt)
    lamps.visible = game.clock > 1070 || game.clock < 379
  }
}
