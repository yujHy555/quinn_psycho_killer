import { clamp, STEP, TAU, damp } from './sim.js'

// Chainage is measured north from the city. The rendered road, wheel samples,
// road edge contacts, and both maps share this centreline and vertical curve.
const smooth = (t) => {
  t = clamp(t, 0, 1)
  return t * t * (3 - 2 * t)
}
export const summit = 27,
  empire = -536
export const hillY = (z) => summit * smooth((-z - 122) / 113) - 47 * smooth((-z - 315) / 205)
export function hillX(z) {
  if (z > -236)
    return (
      -122 +
      6.2 *
        Math.sin(2 * Math.PI * clamp((-z - 128) / 108, 0, 1)) *
        Math.sin(Math.PI * clamp((-z - 128) / 108, 0, 1)) ** 2
    )
  const t = clamp((-z - 315) / 205, 0, 1)
  return -122 + 20 * Math.sin(t * 3 * Math.PI) * Math.sin(t * Math.PI) ** 2 + 24 * smooth(t)
}
export const slope = (z) => (hillY(z + 0.05) - hillY(z - 0.05)) * 10
export const campus = (z) => z <= -236 && z >= -315
export function bounds(z) {
  if (z <= -528) return [-173, -23]
  if (campus(z)) return [-180, -39]
  const x = hillX(z)
  return [x - 9.5, x + 9.5]
}
export const pipe = { x: -79, z: -275, w: 30, flat: 6.5, r: 9, kind: 'pipe', type: 'wood' }
export const lip = pipe.flat + pipe.r
export const arc = pipe.flat + Math.PI * 0.5 * pipe.r
export function rampY(z) {
  const r = pipe.r,
    u = clamp(Math.abs(z - pipe.z) - pipe.flat, 0, r)
  return summit + r - Math.sqrt(r * r - u * u)
}
export function university(city) {
  city.solid('house', -156, -275, 26, 46, summit, summit + 15.5, 'tile', { campus: true })
  city.solid('canopy', -140.66, -275, 5.4, 13, summit + 3.67, summit + 4.05, 'metal')
  for (const side of [-1, 1]) {
    city.solid(
      'pillar',
      -138.63,
      -275 + side * 5.39,
      0.224,
      0.224,
      summit,
      summit + 3.72,
      'metal',
      { radius: 0.112 },
    )
    city.solid(
      'signpost',
      -111 + side * 1.7,
      -281 + side * 1.02,
      0.1,
      0.1,
      summit,
      summit + 2,
      'metal',
    )
    city.solid(
      'signpost',
      -135.1 - side * 0.64,
      -261 - side * 2,
      0.15,
      0.15,
      summit,
      summit + 0.6,
      'metal',
    )
  }
  for (const dz of [-1, 1]) {
    city.solid(
      'deck',
      pipe.x,
      pipe.z + dz * (lip + 1.25),
      pipe.w,
      2.5,
      summit,
      summit + pipe.r,
      'wood',
    )
    city.solid('lawnHill', -80, -275 + dz * 28, 69, 20, summit, summit + 0.08, 'grass')
    for (let x = -107; x <= -48; x += 14)
      city.solid(
        'pathLight',
        x,
        pipe.z + dz * 19.65,
        0.2,
        0.2,
        summit + 0.08,
        summit + 0.85,
        'metal',
        { radius: 0.1 },
      )
    for (let j = 0; j < 6; j++) {
      const x = -109 + 11 * j,
        z = pipe.z + dz * (23 + 5 * (j % 2))
      city.solid('trunk', x, z, 0.5, 0.5, summit + 0.08, summit + 4, 'wood', {
        radius: 0.25,
        scale: 1.05 + 0.41 * Math.sin(j + dz) ** 2,
        bloom: (j + dz) % 3 !== 0,
      })
    }
    for (const x of [-148, -162, -173]) {
      const z = pipe.z + dz * 30
      city.solid('grove', x, z, 4.6, 4.6, summit, summit + 0.21, 'grass')
      city.solid('trunk', x, z, 0.54, 0.54, summit + 0.21, summit + 4, 'wood', {
        radius: 0.27,
        scale: 1.33,
        bloom: true,
      })
    }
  }
  for (const x of [-108, -132, -48])
    for (const z of [-252, -297])
      city.solid(
        'parkLamp',
        x,
        z,
        0.28,
        0.28,
        summit + (x > -115 ? 0.08 : 0),
        summit + 4.47,
        'metal',
        { radius: 0.14 },
      )
  for (const z of [-262, -288])
    for (const x of [-109, -48]) city.solid('campusSeat', x, z, 4, 0.8, summit, summit + 0.56)
  for (let z = -122; z > -525; z -= 12) city.fish(hillX(z) - 2.45, z, hillY(z) + 0.85)
}
export function hillWalls(game, r) {
  const p = game.p
  if (p.z < -543.4) game.hit(0, 1, -543.4 - p.z)
  const [lo, hi] = bounds(p.z)
  const k = campus(p.z) || p.z <= -528 ? 0 : (hillX(p.z + 0.05) - hillX(p.z - 0.05)) * 10
  const norm = Math.hypot(1, k)
  const delta = p.x < lo + r ? lo + r - p.x : p.x > hi - r ? hi - r - p.x : 0
  if (delta) {
    const a = Math.sign(delta) / norm
    game.hit(a, -a * k, Math.abs(delta) / norm)
  }
  if (Math.abs(p.x + 122) > 9.5 - r && campus(p.z)) {
    if (p.z > -236 - r) game.hit(0, -1, p.z + 236 + r)
    if (p.z < -315 + r) game.hit(0, 1, -315 + r - p.z)
  }
  if (p.z <= -528 && p.z > -528 - r && Math.abs(p.x + 98) > 9.5 - r) game.hit(0, -1, p.z + 528 + r)
  // A side panel is solid above the flat entrance, including for pedestrians.
  if (
    Math.abs(p.x - pipe.x) < pipe.w / 2 + r &&
    Math.abs(p.z - pipe.z) < lip &&
    rampY(p.z) > p.y + 0.3
  ) {
    if (Math.abs(p.x - pipe.x) > pipe.w / 2 - 0.1)
      game.hit(Math.sign(p.x - pipe.x), 0, pipe.w / 2 + r - Math.abs(p.x - pipe.x))
    else game.hit(0, -Math.sign(p.z - pipe.z), 0.065)
  }
}
// Rail-guided dynamics. s is signed distance along the plywood, independent
// of the filming angle. The transition joins a vertical ballistic path with
// continuous position and velocity. A trick never changes the landing lane.
const gravity = 18
export function skate(game, i) {
  const p = game.p,
    dt = STEP
  if (!p.skating) {
    if (
      !p.riding ||
      !p.grounded ||
      Math.abs(p.x - pipe.x) > pipe.w / 2 ||
      Math.abs(p.z - pipe.z) > pipe.flat + 1 ||
      p.y > summit + 0.15
    )
      return false
    p.skating = true
    p.s = pipe.z - p.z
    p.run = (p.vz > 1 ? -1 : 1) * clamp(p.speed, 17.7, 21)
    p.exitSide =
      p.flight =
      p.spin =
      p.flips =
      p.jump =
      p.steer =
      p.twist =
      p.heave =
      p.turn =
      p.drift =
      p.bank =
      p.vx =
      p.slip =
        0
    p.floor = pipe
    p.boosting = p.braking = false
    p.lane = clamp(p.x, pipe.x - 6, pipe.x + 6)
    p.entry = 0.55
    p.flipStart = null
  }
  p.entry -= dt
  if (i.use || (Math.abs(i.x) > 0.5 && p.entry < 0)) p.exitSide = Math.sign(i.x) || -1
  if (p.exitSide && !p.flight && Math.abs(p.s) < pipe.flat - 0.5) {
    // Leave through the flat, never eject from a moving lip.
    p.s = damp(p.s, 0, 6, dt)
    p.vx = damp(p.vx, p.exitSide * 16, 9, dt)
    p.x += dt * p.vx
    p.y = summit
    p.z = pipe.z - p.s
    p.vz = p.s * 6
    p.yaw = damp(p.yaw, p.exitSide * Math.PI * 0.5, 12, dt)
    p.pitch = p.heave = p.bank = p.vy = 0
    p.speed = Math.hypot(p.vx, p.vz)
    p.drive = p.speed
    if (Math.abs(p.x - pipe.x) > pipe.w / 2 + 0.5) {
      p.skating = false
      p.floor = { kind: 'road', type: 'asphalt' }
      for (const a of game.springs) {
        a.y = p.y
        a.v = 0
      }
    }
  } else {
    const side = Math.sign(p.s) || 1
    if (!p.flight) {
      p.x = damp(p.x, p.lane, 8, dt)
      p.yaw = damp(p.yaw, 0, 10, dt)
      const theta = (side * Math.max(0, Math.abs(p.s) - pipe.flat)) / pipe.r
      const power = clamp(-i.z, 0, 1)
      const target = 21 + power * 3
      const effort = clamp((target - Math.abs(p.run)) * 0.85, -2.1, 4.4)
      p.run +=
        dt *
        (-gravity * Math.sin(theta) +
          Math.sign(p.run) * (Math.abs(p.s) < pipe.flat ? effort : -0.09))
      p.s += dt * p.run
      if (Math.abs(p.s) >= arc) {
        p.s = side * arc
        p.launch = Math.abs(p.run)
        p.duration = (2 * p.launch) / gravity
        p.flight = dt
        p.flipStart = null
        p.grounded = false
        game.send('coping', p.launch)
      }
    }
    const dir = Math.sign(p.s) || 1
    const a = (dir * Math.max(0, Math.abs(p.s) - pipe.flat)) / pipe.r
    p.pitch = a
    p.y = summit + pipe.r * (1 - Math.cos(a))
    p.z = pipe.z - clamp(p.s, -pipe.flat, pipe.flat) - pipe.r * Math.sin(a)
    p.vy = p.run * Math.sin(a)
    p.vz = -p.run * Math.cos(a)
    p.load = Math.abs(a) > 0.005 ? (p.run * p.run) / (gravity * pipe.r) : 0
    p.heave = damp(p.heave, -0.012 * p.load, 18, dt)
    if (p.flight) {
      const t = p.flight
      p.jump = t
      p.load = 0
      p.heave = 0
      p.y += Math.max(0, t * (p.launch - gravity * 0.5 * t))
      p.vy = p.launch - gravity * t
      p.vz = 0
      if (i.jump && p.flipStart === null && p.duration - t > 0.33) {
        p.flipStart = t
        game.send('flip')
      }
      if (p.flipStart !== null) {
        const u = clamp((t - p.flipStart) / (p.duration - p.flipStart - 0.06), 0, 1)
        p.spin = dir * TAU * smooth(u)
      }
      p.flight += dt
      if (t >= p.duration) {
        if (p.flipStart !== null) p.flips++
        p.flight = p.spin = p.jump = 0
        p.grounded = true
        p.run = -dir * p.launch
        p.vy = -p.launch
        game.send('reentry', p.launch)
      }
    }
    p.speed = p.flight ? p.launch : Math.abs(p.run)
    p.drive = p.run
  }
  const { x, y, z, yaw, pitch, bank, heave } = p
  Object.assign(game.active, { x, y, z, yaw, pitch, bank, heave })
  return true
}
