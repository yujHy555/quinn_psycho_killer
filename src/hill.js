import { clearLeap } from './leap.js'
import { resetAir, trickInput, playAir, scoreAir } from './tricks.js'
import { clamp, STEP, damp, angle, mix } from './sim.js'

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
// Match the top of the Yale ribbons at the kerb and on both pavements.
export function yaleLift(x, z) {
  if (z <= -542.12) return 0.132
  if (z > -113.5 || z <= -528 || campus(z)) return 0
  const d = Math.abs(x - hillX(z))
  if (d < 6.97 || d > 9.52) return 0
  return d <= 7.13 ? 0.114 : 0.104
}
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
// The graphics and collision share one local coordinate system per frame.
export const guideSigns = {
  skate: {
    x: -111,
    z: -281,
    ground: summit,
    yaw: -0.54,
    span: 1.94,
    w: 5.4,
    h: 1.4,
    clearance: 2.04,
  },
  wits: {
    x: -135,
    z: -261,
    ground: summit,
    yaw: Math.PI / 2 - 0.32,
    span: 2.06,
    w: 6,
    h: 1.84,
    clearance: 2.04,
  },
  empire: { x: -98, z: -543, ground: -19.868, yaw: 0, span: 3, w: 8.2, h: 1.94, clearance: 2.17 },
}
export function guidePosts({ x, z, yaw, span }) {
  return [-span, span].map((local) => ({
    local,
    x: x + local * Math.cos(yaw),
    z: z - local * Math.sin(yaw),
  }))
}

// Use the exact triangle under each tree. Sampling the smooth noise field
// alone can put the trunk above a valley in the coarser rendered mesh.
export const ridgeGrid = { width: 530, depth: 166, cols: 80, rows: 20, x: -98, z: -611 }
export function ridgeVertex(x, z) {
  return (
    -20.16 +
    smooth((-z - 550) / 39) *
      (9 + 4.2 * Math.cos(x * 0.054 + z * 0.044) + 1.15 * Math.sin(x * 0.19 - z * 0.083))
  )
}
export function ridgeY(x, z) {
  const r = ridgeGrid,
    dx = r.width / r.cols,
    dz = r.depth / r.rows
  const a = (x - r.x + r.width / 2) / dx,
    b = (z - r.z + r.depth / 2) / dz
  const u = a - Math.floor(a),
    v = b - Math.floor(b)
  const x0 = x - u * dx,
    z0 = z - v * dz
  const left = ridgeVertex(x0, z0 + dz),
    right = ridgeVertex(x0 + dx, z0)
  return u + v < 1
    ? ridgeVertex(x0, z0) * (1 - u - v) + u * right + v * left
    : ridgeVertex(x0 + dx, z0 + dz) * (u + v - 1) + (1 - v) * right + (1 - u) * left
}

// Keep both corners open for sightlines on the downhill approach.
// The terrain, garden planting and gate renderer all use these boundaries.
export const yaleStop = { x: -105.96, z: -526.52, lane: -101.5, ground: -19.896 }
export const lots = []
for (const [from, to, count] of [
  [-523.5, -420, 5],
  [-420, -315.24, 5],
  [-235.76, -122, 6],
]) {
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / count,
      b = from + ((to - from) * (i + 1)) / count
    lots.push({
      a,
      b,
      mid: (a + b) * 0.5,
      id: lots.length,
      closeEnd: i === count - 1 && to !== -420,
    })
  }
}

export function residentialTrees() {
  const trees = []
  for (const { a, b, mid, id } of lots)
    for (const side of [-1, 1]) {
      const n = id * 3.67 + side * 1.27
      for (const [f, d] of [
        [a + 4.6, 15 + 2 * Math.cos(n)],
        [b - 4.65, 18 + 2.4 * Math.sin(n)],
        [mid + Math.sin(n) * 2.1, 29 + 2.8 * Math.cos(n)],
      ]) {
        trees.push({
          kind: 'trunk',
          x: hillX(f) + side * d,
          z: f,
          base: hillY(f) - 0.045,
          bloom: Math.sin(f * 2.67 + side) > 0.43,
          scale: 1.03 + 0.47 * Math.cos(n + f) ** 2,
        })
      }
    }
  // The grove on the west side of the Yale entrance is surrounded by paving.
  for (const [x, z] of [
    [-137, -115],
    [-148, -114],
    [-158, -109],
    [-139, -104],
    [-150, -103],
    [-155, -94],
    [-145, -91],
  ]) {
    trees.push({
      kind: 'trunk',
      x,
      z,
      base: 0.174,
      bloom: z % 3 === 0,
      scale: 1.06 + 0.31 * Math.cos(x) ** 2,
    })
  }
  return trees
}

// Both side walls can be seen from a few metres away, especially when
// riding straight out of the halfpipe. Leave a gap between the two rows
// and root each trunk in the grass beyond the playable area.
export function summitGardens() {
  let seed = 2427
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const trees = []
  for (const side of [-1, 1]) {
    const wall = side < 0 ? -180 : -39
    for (let row = 0; row < 2; row++) {
      const count = row ? 6 : 8
      for (let j = 0; j < count; j++) {
        const z = -311 + ((j + next() * 0.5) * 71) / (count - 0.35)
        const x = wall + side * (4.3 + row * 10 + next() * 4.6)
        trees.push({
          kind: 'trunk',
          x,
          z,
          base: summit - 0.053,
          bloom: (j + (side < 0 ? 1 : 0) + row * 2) % 4 === 1,
          scale: 0.93 + 0.46 * next() + row * 0.41,
        })
      }
    }
  }
  return trees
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
  }
  for (const s of [-1, 1]) {
    city.solid('walk', -122 + s * 8.25, -106.755, 2.5, 13.49, -0.096, 0.104, 'tile')
  }
  for (const { a, id } of lots) {
    const s = id % 2 ? -1 : 1,
      z = a + 1.25
    city.solid(
      'yaleLamp',
      hillX(z) + s * 7.68,
      z,
      0.26,
      0.26,
      hillY(z) + 0.104,
      hillY(z) + 5.41,
      'metal',
      { radius: 0.13, side: s },
    )
  }
  const { x, z, ground } = yaleStop
  city.solid('stopPost', x, z, 0.16, 0.16, ground, ground + 2.17, 'metal', { radius: 0.08 })
  city.solid('stopBlade', x, z + 0.073, 1.07, 0.09, ground + 1.85, ground + 2.92, 'metal')
  const e = guideSigns.empire
  city.solid(
    'signBlade',
    e.x,
    e.z,
    e.w,
    0.19,
    e.ground + e.clearance,
    e.ground + e.clearance + e.h,
    'metal',
  )
  for (const sign of Object.values(guideSigns)) {
    for (const { x, z } of guidePosts(sign)) {
      city.solid(
        'signpost',
        x,
        z,
        0.154,
        0.154,
        sign.ground,
        sign.ground + sign.clearance,
        'metal',
        { radius: 0.09 },
      )
    }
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
// Unroll the ramp into a strip. "s" is distance north along the plywood,
// x is across it, and yaw is a heading in that tangent plane. This keeps
// the tyres aligned to the wood even when carving across a steep wall.
// Scale speed and gravity together so a faster run keeps the same jump
// height and wall loads. Input buffers and the rest of the city use real time.
const rideRate = 1.12
const gravity = 18 * rideRate ** 2
const edge = pipe.w / 2
const pitchAt = (s) => Math.sign(s) * clamp((Math.abs(s) - pipe.flat) / pipe.r, 0, Math.PI / 2)
const forward = (dir) => (dir > 0 ? 0 : Math.PI)
const heightAt = (a) => pipe.r * (1 - Math.cos(a))
const wallSpeed = (pace, h) => Math.sqrt(Math.max(0, (pace * rideRate) ** 2 - 2 * gravity * h))

export function atMouth(p) {
  return (
    p.riding &&
    Math.abs(p.z - pipe.z) < pipe.flat + 0.85 &&
    Math.abs(p.x - pipe.x) < edge + 13 &&
    p.y < summit + 0.35
  )
}

function enter(p, i) {
  if (!atMouth(p) || !p.grounded || Math.abs(p.x - pipe.x) > edge || p.exitLock > 0) return false
  // No magnet for parked carts or a passing pedestrian. The first turn
  // follows the approach, or the player's chosen direction at the mouth.
  if (p.speed < 0.45 && i.z >= -0.1) return false
  const side = Math.sign(p.x - pipe.x) || -1
  if (Math.abs(p.x - pipe.x) > edge - 1 && p.vx * side > 0.1) return false
  const dz = pipe.z - p.z
  const dir =
    Math.abs(p.vz) > 1.5
      ? -Math.sign(p.vz)
      : Math.abs(i.x) > 0.24
        ? side * Math.sign(i.x)
        : dz > 3
          ? -1
          : 1
  clearLeap(p)
  resetAir(p)
  p.bestCombo = p.leaps = p.landedLeap = 0
  p.wasFlip = p.wasLeap = false
  p.skating = true
  p.travel = dir
  p.camSide = side
  p.s =
    Math.sign(dz) *
    (Math.min(Math.abs(dz), pipe.flat) +
      pipe.r * Math.asin(Math.max(0, Math.abs(dz) - pipe.flat) / pipe.r))
  p.entryYaw = p.speed > 0.4 ? Math.atan2(p.vx, -p.vz) : p.yaw
  p.entryTime = 0
  p.entryPace = clamp(p.speed, 4, 23 * rideRate)
  p.pace = clamp(p.speed / rideRate, 18.1, 23)
  p.entryDuration =
    clamp(0.26 + 0.37 * Math.abs(angle(forward(dir) - p.entryYaw)), 0.26, 0.94) / rideRate
  p.exitSide =
    p.flight =
    p.flips =
    p.jump =
    p.spin =
    p.turn =
    p.load =
    p.twist =
    p.steer =
    p.bank =
    p.heave =
    p.slip =
    p.drift =
    p.flipBuffer =
    p.landedFlip =
      0
  p.reversing = p.boosting = p.braking = p.exiting = false
  p.flipStart = p.kick = null
  p.floor = pipe
  return true
}

function across(p, dt) {
  p.x += p.vx * dt
  p.s += p.run * dt
  p.pitch = pitchAt(p.s)
  p.y = summit + heightAt(p.pitch)
  p.z = pipe.z - clamp(p.s, -pipe.flat, pipe.flat) - pipe.r * Math.sin(p.pitch)
  p.vy = p.run * Math.sin(p.pitch)
  p.vz = -p.run * Math.cos(p.pitch)
  p.load = Math.abs(p.pitch) > 0.005 ? (p.run * p.run) / (gravity * pipe.r) : 0
  p.heave = damp(p.heave, -0.008 * p.load, 18, dt)
}

// Switch from skating back to the road only after crossing the open edge.
// The approach is a continuous turn, never a teleport down from a lip.
function rideOut(game, dt) {
  const p = game.p
  p.exiting = true
  const target = Math.atan2(p.exitSide * 4, -p.s)
  const maxTurn = 6.4 * rideRate * dt
  const delta = clamp(angle(target - p.yaw), -maxTurn, maxTurn)
  p.yaw += delta
  p.turn = damp(p.turn, delta / dt, 18, dt)
  p.bank = damp(p.bank, -p.turn * 0.01, 13, dt)
  p.drive = p.speed = damp(p.speed, p.braking ? 6 : 12.6, 6, dt)
  p.vx = Math.sin(p.yaw) * p.speed
  p.run = Math.cos(p.yaw) * p.speed
  across(p, dt)
  if ((p.x - pipe.x) * p.exitSide < edge + 0.42) return
  clearLeap(p)
  p.landedLeap = 0
  p.exiting = p.skating = false
  p.exitSide = p.bank = p.turn = p.heave = p.load = p.steer = p.spin = p.slip = 0
  p.exitLock = 0.35
  p.lock = 0.2
  p.floor = game.floorAt(p.x, p.z, p.y + 0.1).floor
  for (const a of game.springs) {
    a.ground = a.y = p.y
    a.v = 0
  }
}

function takeoff(game, dir) {
  const p = game.p
  p.s = dir * arc
  p.launch = wallSpeed(p.pace, pipe.r)
  p.duration = (2 * p.launch) / gravity
  p.flight = 0
  resetAir(p)
  p.grounded = false
  p.yaw = forward(dir)
  p.spin = p.vx = p.vz = p.heave = p.bank = p.load = 0
  p.pitch = (dir * Math.PI) / 2
  p.z = pipe.z - dir * lip
  p.turnSense = Math.abs(p.steer) > 0.2 ? Math.sign(p.steer) : -dir * p.camSide
  game.send('coping', p.launch)
}

function air(game, i, dt) {
  const p = game.p,
    dir = Math.sign(p.s)
  const t = (p.flight = Math.min(p.duration, p.flight + dt))
  // Turn about the wall normal while airborne. Keep the launch coordinates
  // fixed, including during a flip, and finish the 180 before wheel contact.
  const u = t / p.duration
  if (u < 0.12 && Math.abs(i.x) > 0.28) p.turnSense = Math.sign(i.x)
  p.yaw = forward(dir) + p.turnSense * Math.PI * smooth((u - 0.12) / 0.76)
  p.jump = t
  p.y = summit + pipe.r + t * (p.launch - gravity * 0.5 * t)
  p.vy = p.launch - gravity * t
  p.drive = p.speed = p.launch
  p.run = dir * p.vy
  playAir(game)
  if (t < p.duration) return
  scoreAir(game)
  p.flight = p.spin = p.jump = p.flipBuffer = 0
  p.grounded = true
  p.y = summit + pipe.r
  p.travel = -dir
  p.yaw = forward(-dir)
  p.vy = -p.launch
  game.send('reentry', p.launch)
}

function carve(game, i, dt) {
  const p = game.p
  const a = pitchAt(p.s),
    h = heightAt(a)
  const oldYaw = p.yaw
  const entry = smooth(p.entryTime / p.entryDuration)
  // Store energy as the equivalent speed on the flat. Pumping matters most
  // low in the transition. A speed check sets up a shorter, grounded turn.
  const traction = 1 - smooth((h - 0.3) / 3.2)
  const target = 20.3 + 4.1 * Math.max(0, -i.z) - 9.3 * Math.max(0, i.z)
  if (!p.kick) p.pace += dt * rideRate * traction * clamp((target - p.pace) * 1.36, -12, 5.3)
  const speed = wallSpeed(p.pace, h)
  p.speed = p.drive = mix(p.entryPace, speed, entry)
  const gap = edge - Math.abs(p.x - pipe.x)
  const nearSide = Math.sign(p.x - pipe.x)
  const outward = p.travel * nearSide * p.steer
  const onFlat = Math.abs(p.s) < pipe.flat - 0.42
  const canTurnOut = onFlat && p.s * p.travel < 1.6 && !p.kick
  if (!p.exitSide && canTurnOut && gap < 2.1 && outward > 0.47 && entry === 1) p.exitSide = nearSide
  if (p.exitSide && canTurnOut && entry > 0.55) {
    rideOut(game, dt)
    return
  }

  // Low runs carve a U on the wood. Start with enough speed to roll
  // through the turn, biasing the manoeuvre away from the open edges.
  if (!p.kick && entry === 1 && p.travel * a > 0 && p.pace < 18.96 && speed < 10.4 * rideRate) {
    const side =
      gap < 4.25 ? -nearSide : Math.abs(p.steer) > 0.21 ? Math.sign(p.steer) * p.travel : -p.camSide
    const sense = side * p.travel
    const base = forward(p.travel)
    p.kick = { from: base + angle(p.yaw - base), to: base + sense * Math.PI, t: 0 }
  }
  if (p.kick) {
    const k = p.kick
    k.t = Math.min(1, k.t + (dt * rideRate) / 0.52)
    p.yaw = mix(k.from, k.to, smooth(k.t))
    if (k.t >= 1) {
      p.kick = null
      p.steer = 0
      p.travel *= -1
      p.yaw = forward(p.travel)
    }
  } else {
    // Left/right are relative to the rider. Ease back to a straight launch,
    // leaving the landing lane and the last metres of the deck protected.
    const margin = outward > 0 ? smooth((gap - 0.65) / 2.35) : 1
    const steering =
      smooth((entry - 0.38) / 0.62) *
      p.steer *
      (0.84 - 0.22 * Math.abs(Math.sin(a))) *
      margin *
      (1 - smooth((Math.abs(a) - 0.78) / 0.74))
    const yaw = angle(forward(p.travel) - p.entryYaw) + steering
    p.yaw = p.entryYaw + yaw * entry
  }
  p.vx = Math.sin(p.yaw) * p.speed
  p.run = Math.cos(p.yaw) * p.speed
  p.turn = damp(p.turn, clamp(angle(p.yaw - oldYaw) / dt, -4, 4), 18, dt)
  p.bank = damp(p.bank, -p.turn * 0.014, 13, dt)
  // Split the tick at the coping so a launch never advances twice.
  if (Math.abs(p.s + p.run * dt) >= arc) {
    const dir = Math.sign(p.run)
    const toLip = (dir * arc - p.s) / p.run
    across(p, toLip)
    takeoff(game, dir)
    air(game, i, Math.max(1e-8, dt - toLip))
  } else across(p, dt)
}

export function skate(game, i) {
  const p = game.p
  if (!p.skating && !enter(p, i)) return false
  p.entryTime += STEP
  p.landedFlip = Math.max(0, p.landedFlip - STEP)
  p.flipBuffer = Math.max(0, p.flipBuffer - STEP)
  trickInput(p, i)
  p.steer += clamp(damp(p.steer, i.x, 12, STEP) - p.steer, -0.105, 0.105)
  p.braking = i.z > 0.13
  if (i.use && !p.exiting) {
    const side =
      Math.abs(i.x) > 0.22
        ? Math.sign(i.x) * (p.flight ? -Math.sign(p.s) : p.travel)
        : Math.sign(p.x - pipe.x) || p.camSide
    p.exitSide = p.exitSide ? 0 : side
  }
  if (p.exiting) rideOut(game, STEP)
  else if (p.flight) air(game, i, STEP)
  else carve(game, i, STEP)
  const { x, y, z, yaw, pitch, bank, heave } = p
  Object.assign(game.active, { x, y, z, yaw, pitch, bank, heave })
  return true
}
