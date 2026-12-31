import { resetAir } from './tricks.js'
import { clearLeap, streetLeap, launchSpeed } from './leap.js'
import { coffeeStop } from './coffeeStop.js'
import { angle, clamp, damp, dist, STEP as dt, Bridge } from './sim.js'
import {
  district,
  surface,
  within,
  asphalt,
  viaduct,
  atRamp,
  roughness,
  slopeX,
  slopeZ,
  grade,
  tangent,
} from './layout.js'
import { fleet, traffic } from './traffic.js'
import { Cargo } from './cargo.js'
import { parkLayout, neighbourhood } from './square.js'
import { university, skate, hillWalls, bounds, pipe, lip, rampY } from './hill.js'
export const defaults = {
  wheels: 0,
  basket: 0,
  boost: 0,
  steering: 0,
  magnet: 0,
  grip: 0,
  coat: 0,
  scarf: 0,
  watch: 0,
  helmet: 0,
  cap: 0,
  flag: 1,
  paint: 0,
  glow: 0,
  free: true,
  fish: 0,
}
// Roof cap on the Quantum extends 0.865 m forward and 2.325 m aft.
// The slope of the windscreen is not a horizontal landing surface.
export const taxiRoof = 2.46
export function onRoof(t, x, z, pad = 0) {
  const u = x - t.x,
    v = z - t.z,
    c = Math.cos(t.yaw),
    s = Math.sin(t.yaw)
  return Math.abs(c * u + s * v) < 0.742 + pad && Math.abs(-s * u + c * v - 0.73) < 1.594 + pad
}
// A supported point follows both the taxi's translation and its yaw.
// While on board, controls and velocities are relative to the roof.
function carry(point, t) {
  const a = t.yaw - t.prevYaw,
    c = Math.cos(a),
    s = Math.sin(a)
  const x = point.x - t.prevX,
    z = point.z - t.prevZ
  const dx = t.x + c * x - s * z - point.x,
    dz = t.z + s * x + c * z - point.z
  point.x += dx
  point.z += dz
  point.yaw += a
  if (point.vx !== undefined) {
    const { vx, vz } = point
    point.vx = c * vx - s * vz
    point.vz = s * vx + c * vz
    point.carrierX = dx / dt
    point.carrierZ = dz / dt
  }
}
const bridgeWalk = { kind: 'walk', type: 'tile' }
const street = { kind: 'road', type: 'asphalt' }
const hash = (x, z) => Math.floor(x / 9) + Math.floor(z / 9) * 256
const insideMap = (x, z) =>
  (z < -100 && z >= -543 && x >= bounds(z)[0] && x <= bounds(z)[1]) ||
  (x >= -135 && x <= 130 && z >= -100 && z <= 103) ||
  (z > 99 && z < 469 && Math.abs(x - viaduct(z)) < 7.55)
export class Game {
  constructor(send = () => {}, profile = {}) {
    this.send = send
    this.profile = { ...defaults, ...profile }
    this.time = 0
    this.clock = 7.7 * 60
    this.city = district()
    parkLayout(this.city)
    neighbourhood(this.city)
    university(this.city)
    this.bridges = this.city.spans.map((r) => new Bridge(r))
    this.city.solids.push(...this.bridges)
    this.grid = new Map()
    for (let r of this.city.solids) {
      for (
        let i = Math.floor((r.x - r.w / 2 - 2) / 9);
        i <= Math.floor((r.x + r.w / 2 + 2) / 9);
        i++
      )
        for (
          let j = Math.floor((r.z - r.d / 2 - 2) / 9);
          j <= Math.floor((r.z + r.d / 2 + 2) / 9);
          j++
        ) {
          const k = i + 256 * j
          if (!this.grid.has(k)) this.grid.set(k, [])
          this.grid.get(k).push(r)
        }
    }
    this.items = this.city.items
    this.taxis = fleet()
    this.cargo = new Cargo(this.city)
    this.springs = Array.from({ length: 4 }, () => ({ y: 0, v: 0 }))
    this.roof = { ...this.city.carts[1] }
    this.reset()
  }
  reset() {
    let a = this.city.carts[0]
    Object.assign(a, { x: -104, z: -2, y: 0, yaw: Math.PI / 2, pitch: 0, bank: 0, heave: 0 })
    this.active = a
    a.support = null
    this.previous = null
    this.p = {
      ...a,
      riding: true,
      grounded: true,
      vx: 0,
      vy: 0,
      vz: 0,
      drive: 0,
      speed: 0,
      land: 0,
      bump: 0,
      meow: 0,
      boost: 1,
      foot: 0,
      jumps: 0,
      jump: 0,
      twist: 0,
      steer: 0,
      turn: 0,
      drift: 0,
      attack: 0,
      hit: 0,
      lock: 0,
      grace: 0.09,
      floor: street,
      impact: 0,
      leaps: 0,
      leap: 0,
    }
    this.springs.forEach((s) => {
      s.y = 0
      s.v = 0
    })
  }
  visit(key) {
    const [x, z, yaw] = {
      coffee: [0, -79.75, 0],
      gallery: [-80.31, 82.45, -0.115],
      hill: [-124.4, -104, 0],
      skate: [pipe.x - 18, pipe.z, Math.PI / 2],
      empire: [-124.4, -324, 0],
      park: [42, 26, 2.44],
      rail: [viaduct(275), 275, 3.03],
      downhill: [viaduct(106) + 2, 106, Math.PI - Math.atan(tangent(106))],
      plaza: [-85, -45, 1.57],
    }[key]
    this.reset()
    const { floor, h } = this.floorAt(x, z, 0.25)
    Object.assign(this.active, { x, z, yaw, y: h })
    this.mount(this.active)
    this.p.floor = floor
  }
  taxiRide() {
    const riding = this.p.riding
    this.reset()
    const t = this.taxis[0]
    const x = t.x - 0.73 * Math.sin(t.yaw),
      z = t.z + 0.73 * Math.cos(t.yaw)
    Object.assign(this.p, {
      x,
      z,
      y: taxiRoof + 0.84,
      yaw: t.yaw,
      riding,
      grounded: false,
      vy: -1.8,
      jumps: 1,
      grace: 0,
      inheritX: t.vx ?? Math.sin(t.yaw) * t.speed,
      inheritZ: t.vz ?? -Math.cos(t.yaw) * t.speed,
    })
    if (riding) Object.assign(this.active, { x, z, y: this.p.y, yaw: t.yaw })
  }
  rooftop() {
    const cart = this.city.carts[1]
    Object.assign(cart, this.roof, { pitch: 0, heave: 0, bank: 0 })
    this.mount(cart)
    Object.assign(this.p, {
      floor: this.floorAt(cart.x, cart.z, cart.y + 0.1).floor,
      boost: 1,
      boosting: false,
      overheat: false,
      land: 0,
      bump: 0,
      lock: 0,
      hit: 0,
      grace: 0.09,
      buffer: 0,
      drift: 0,
    })
  }
  nearby(x, z) {
    return this.grid.get(hash(x, z)) || []
  }
  floorAt(x, z, ceiling = 100, pad = 0) {
    let h = asphalt(x, z),
      floor = street
    if (z >= 105 && z < 469.5) {
      const offset = Math.abs(x - viaduct(z))
      if (offset >= 6.53 && offset <= 8.07) {
        h += 0.135
        floor = bridgeWalk
      }
    }
    if (Math.abs(x - pipe.x) <= pipe.w / 2 && Math.abs(z - pipe.z) <= lip) {
      h = rampY(z)
      floor = pipe
    }
    for (let a of this.nearby(x, z)) {
      if (!within(a, x, z, ['stairs', 'ramp', 'walk', 'footway'].includes(a.kind) ? 0 : pad))
        continue
      let y = surface(a, x, z)
      if (y <= ceiling + 0.015 && y > h) {
        h = y
        floor = a
      }
    }
    // Track the top face separately from the forward bumper so a descending
    // player lands before the next integration step can pass through it.
    if (h < taxiRoof && ceiling >= taxiRoof - 0.015)
      for (const t of this.taxis) {
        if (onRoof(t, x, z, pad)) {
          floor = t
          h = taxiRoof
        }
      }
    for (const a of this.cargo.objects) {
      if (Math.abs(a.x - x) > 1.5 || Math.abs(a.z - z) > 1.5) continue
      const b = a.body
      if (b.aabbNeedsUpdate) b.updateAABB()
      const { lowerBound: lo, upperBound: hi } = b.aabb
      if (
        hi.y <= h ||
        hi.y > ceiling + 0.015 ||
        x < lo.x - pad ||
        x > hi.x + pad ||
        z < lo.z - pad ||
        z > hi.z + pad
      )
        continue
      if (a.kind === 'tyre' && Math.hypot(x - a.x, z - a.z) > 0.41 + pad) continue
      h = hi.y
      floor = a
    }
    return { h, floor }
  }
  get closest() {
    let d = 1.9,
      o
    for (let a of this.city.carts) {
      let dx = dist(a, this.p)
      if (dx < d && Math.abs(a.y - this.p.y) < 1.66) {
        d = dx
        o = a
      }
    }
    return o
  }
  mount(a) {
    this.active = a
    resetAir(this.p)
    this.p.skating = this.p.exiting = false
    this.p.spin = this.p.flight = this.p.flipBuffer = 0
    a.support = null
    this.previous = null
    Object.assign(this.p, a, {
      weightPitch: 0,
      weightRoll: 0,
      pitchRate: 0,
      rollRate: 0,
      axleForce: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      speed: 0,
      drive: 0,
      riding: true,
      grounded: true,
      jumps: 0,
      turn: 0,
      attack: 0,
      steer: 0,
      reversing: false,
      detent: 0,
      land: 0.13,
    })
    this.springs.forEach((s) => {
      s.y = a.y
      s.v = 0
    })
    this.p.floor = this.floorAt(a.x, a.z, a.y + 0.04).floor
    this.p.inheritX = this.p.inheritZ = 0
    clearLeap(this.p)
    this.send('mount')
  }
  exit() {
    let p = this.p
    for (let off of [1.57, -1.57, 3.14, 0]) {
      let x = p.x + Math.sin(p.yaw + off),
        z = p.z - Math.cos(p.yaw + off)
      if (
        !insideMap(x, z) ||
        this.nearby(x, z).some(
          (r) => r.top > p.y + 0.29 && r.base < p.y + 0.63 && within(r, x, z, 0.25),
        )
      )
        continue
      Object.assign(p, {
        x,
        z,
        y: p.y + 0.42,
        riding: false,
        grounded: false,
        vy: 2.55,
        lock: 0.42,
        boosting: false,
        vx: p.vx * 0.38,
        vz: p.vz * 0.38,
        jumps: 1,
        drift: 0,
        bank: 0,
        pitch: 0,
        turn: 0,
        heave: 0,
      })
      if (p.floor?.kind === 'taxi') {
        // Dismount laterally without dropping the parked cart through the deck.
        this.active.support = p.floor
        p.inheritX = p.carrierX || 0
        p.inheritZ = p.carrierZ || 0
      }
      clearLeap(this.p)
      this.send('exit')
      return
    }
  }
  moveCart(i) {
    const p = this.p,
      m = this.profile
    // Caster steering has one response filter. Centre quickly and let a
    // countersteer cut through immediately, especially after a slide.
    const axis = clamp(i.x, -1, 1)
    if (axis * p.steer < 0) p.steer = 0
    const recenter = Math.abs(axis) < Math.abs(p.steer)
    const response = i.cartStick ? (recenter ? 54 : 34) : recenter ? 36 : 20
    p.steer = damp(p.steer, axis, response + m.steering * 1.25, dt)
    const drift = !!i.hold && p.speed > 4 && p.grounded
    p.drift = damp(p.drift, +drift, drift ? 10 : 11, dt)
    const x = Math.sin(p.yaw),
      z = -Math.cos(p.yaw),
      along = p.vx * x + p.vz * z
    // Remap the round thumbstick to independent pedals and steering.
    // A diagonal still gives full throttle, but small inputs let us creep.
    let target = clamp(-i.z * (1 + 0.59 * Math.abs(axis)), -1, 1)
    // The accelerator and nitro bottle have independent state. Running dry
    // must never close the throttle or keep pulsing the extra power.
    if (i.sprint && target > 0) target = 1
    if (!i.sprint && p.boost > 0.12) p.overheat = false
    p.boosting = !!i.sprint && target > 0 && p.boost > 0.01 && !p.overheat
    p.boost = clamp(
      p.boost + dt * (p.boosting ? -0.34 + m.boost * 0.021 : 0.126 + 0.11 * p.drift),
      0,
      1,
    )
    if (p.boost < 0.012) p.overheat = true
    // A short stop detent prevents a tap on the brake entering reverse.
    if (target >= 0) p.detent = 0
    else if (along > 1.1) p.detent = 0.092
    else p.detent = Math.max(0, (p.detent || 0) - dt)
    let braking = target * along < 0 && Math.abs(along) > 0.0001
    // Retain momentum under gravity instead of braking to a flat-road speed
    // limit halfway down the descent. Braking and reverse stay independent.
    const downhill = Math.max(0, -grade(p.z) * z)
    const cap =
      target < 0 ? 7.5 : 16.7 + 29 * downhill + 1.35 * m.wheels + (p.boosting ? 7 + m.boost : 0)
    const launch = clamp(1 - Math.abs(along) / 16.7, 0, 1)
    const overspeed = target > 0 && along > cap && target > 0.95
    const motor = braking
      ? 41
      : !target
        ? 5.32
        : overspeed
          ? 4.5
          : p.boosting
            ? 25
            : 12.9 + 6.4 * launch + m.boost * 0.64
    const step = dt * (p.grounded ? 1 : 0.42) * motor
    const a = clamp((braking || p.detent ? 0 : target * cap) - along, -step, step)
    p.drive = along + a
    // Longitudinal wheel force pitches the basket, independently of yaw.
    // Collisions, downhill gravity and remounts don't create a motor impulse.
    p.axleForce = p.grounded ? a / dt : 0
    p.braking = braking
    // Swivel in tight spots and taper the steering lock at road speeds.
    const lock = 1.76 + 1.66 / (1 + (p.speed / 10.7) ** 2) + m.steering * 0.107 + p.drift * 0.76
    // A rebound or a dab of brake should never invert the steering. Engage
    // reverse only under deliberate power and keep it until the cart stops.
    if (target < -0.08 && !p.detent && p.drive < -0.48) p.reversing = true
    if (p.drive > -0.12 || target > 0.08) p.reversing = false
    const direction = p.reversing ? -1 : 1
    p.turn =
      p.steer *
      lock *
      direction *
      (i.cartStick ? 1 + 0.08 * clamp((25 - p.speed) / 8, 0, 1) : 1) *
      (this.sensitivity ?? 1) *
      (p.grounded ? 0.44 + 0.56 * clamp(p.speed / 1.5, 0, 1) : 0.46)
    p.yaw += dt * p.turn
    const fx = Math.sin(p.yaw),
      fz = -Math.cos(p.yaw)
    const lateral = -p.vx * fz + p.vz * fx
    const grip = p.grounded ? (21 + m.wheels * 0.72) * (1 - 0.914 * p.drift) : 0.33
    const correction = lateral * (1 - Math.exp(-grip * dt))
    p.slip = lateral
    const slope =
      p.grounded && Math.abs(along) > 0.22 && Math.abs(a) >= step
        ? (slopeX * fx + (slopeZ + grade(p.z)) * fz) * 9.81 * dt
        : 0
    p.vx += (a - slope) * fx + correction * fz
    p.vz += (a - slope) * fz - correction * fx
  }
  walk(i) {
    let p = this.p
    p.sneak = i.sneak
    const ax = Math.sin(i.yaw),
      az = -Math.cos(i.yaw)
    const x = -i.z * ax - az * i.x,
      z = -i.z * az + ax * i.x
    const r = Math.hypot(x, z)
    if (r > 0.045 && !p.attack) p.yaw += angle(Math.atan2(x, -z) - p.yaw) * (1 - Math.exp(-dt * 19))
    const gain = (i.sneak ? 1.54 : i.sprint ? 9.6 : 5.35) / Math.max(1, r)
    if (i.attack && p.grounded) {
      if (r > 0.05) p.yaw = Math.atan2(x, -z)
      Object.assign(p, {
        attack: 0.43,
        vy: 5.55,
        vx: Math.sin(p.yaw) * 9.7,
        vz: -Math.cos(p.yaw) * 9.7,
        grounded: false,
        jump: 0,
        jumps: 1,
        grace: 0,
      })
      this.send('attack')
    }
    if (!p.attack) {
      p.vx = damp(p.vx, gain * x, p.grounded ? 17 : 4.75, dt)
      p.vz = damp(p.vz, gain * z, p.grounded ? 17 : 4.75, dt)
    }
  }
  // Separate along the shortest contact normal and retain tangential motion.
  hit(nx, nz, overlap, ux = 0, uz = 0, kind) {
    const p = this.p
    p.x += nx * overlap
    p.z += nz * overlap
    p.vx += p.inheritX || 0
    p.vz += p.inheritZ || 0
    p.inheritX = p.inheritZ = 0
    const speed = (p.vx - ux) * nx + (p.vz - uz) * nz
    if (speed >= 0) return
    const impulse = -speed * (p.riding ? 1.25 - 0.027 * this.profile.basket : 1)
    p.vx += nx * impulse
    p.vz += nz * impulse
    if (speed < -3.8 && !p.hit) {
      p.hit = 0.32
      p.bump = 0.15
      p.shock = clamp((-speed - 5) * 0.01, 0, 0.13)
      if (kind === 'barrier')
        this.send('prop', { kind: 'divider', strength: Math.min(1, -speed / 13) })
      else this.send('crash', -speed)
    }
  }
  separate(a, x, z, r) {
    let dx = x - a.x,
      dz = z - a.z
    if (a.radius) {
      r += a.radius
    } else {
      dx -= clamp(dx, -a.w / 2, a.w / 2)
      dz -= clamp(dz, -a.d / 2, a.d / 2)
    }
    let d = Math.hypot(dx, dz)
    if (d < r && d > 0.00001) this.hit(dx / d, dz / d, r - d, 0, 0, a.kind)
    else if (d < 0.00001) {
      const u = x - a.x,
        v = z - a.z
      if (a.radius) return this.hit(1, 0, r)
      const side = a.w * 0.5 - Math.abs(u),
        end = a.d * 0.5 - Math.abs(v)
      if (side < end) this.hit(Math.sign(u) || 1, 0, r + side)
      else this.hit(0, Math.sign(v) || 1, r + end)
    }
  }
  walls() {
    let p = this.p,
      step = p.grounded ? 0.215 : 0.055,
      r = p.riding ? 0.35 : 0.21
    for (let f of [-1, 1]) {
      const ox = Math.sin(p.yaw) * f * (p.riding ? 0.238 : 0.13),
        oz = -Math.cos(p.yaw) * f * (p.riding ? 0.238 : 0.13)
      for (let a of this.nearby(p.x, p.z)) {
        if (
          a.kind === 'walk' ||
          a.kind === 'stairs' ||
          a.kind === 'bridge' ||
          p.y + (p.riding ? 1.31 : 0.62) < a.base ||
          p.y + step >= a.top ||
          !within(a, p.x + ox, p.z + oz, r)
        )
          continue
        if (
          a.kind === 'landing' &&
          p.floor.kind === 'stairs' &&
          p.grounded &&
          Math.abs(a.top - p.y) < 0.87
        )
          continue
        if (a.kind === 'ramp' && (a === p.floor || surface(a, p.x, p.z) <= p.y + step + 0.22))
          continue
        if (a.kind === 'endstop' && p.x < a.x && p.vx > 0) p.vx = 0
        this.separate(a, p.x + ox, p.z + oz, r)
      }
      if (p.y + step < taxiRoof)
        for (let t of this.taxis) {
          let u = p.x + ox - t.x,
            v = p.z + oz - t.z,
            dx = Math.sin(t.yaw),
            dz = -Math.cos(t.yaw)
          const upper = clamp((p.y - 0.94) / 1.5, 0, 1)
          const radius = 1.035 - upper * 0.29,
            front = 2.71 - upper * 1.87,
            back = 2.72 - upper * 0.4
          const localX = u * -dz + v * dx,
            localZ = u * dx + v * dz
          const cx = clamp(localX, -radius + 0.11, radius - 0.11)
          u += dz * cx
          v -= dx * cx
          let sq = clamp(localZ, -back + 0.11, front - 0.11)
          u -= sq * dx
          v -= sq * dz
          let d = Math.hypot(u, v)
          if (d < 0.11 + r && d > 0.001)
            this.hit(u / d, v / d, 0.11 + r - d, t.vx ?? t.speed * dx, t.vz ?? t.speed * dz)
        }
      for (let a of this.city.carts)
        if (
          (!p.riding || a !== this.active) &&
          p.y < a.y + 0.9 &&
          p.y + 0.58 > a.y &&
          !(p.lock > 0 || (!p.riding && !p.grounded && p.y > a.y + 0.48))
        )
          this.separate({ ...a, radius: 0.407 }, p.x + ox, p.z + oz, r)
    }
    for (let b of this.bridges) {
      if (p.y > b.at(p.z) + 1.26 || p.y < b.at(p.z) - 0.26 || Math.abs(p.z - b.z) > b.d / 2 + 0.08)
        continue
      const x = p.x - b.at(p.z, 'x'),
        edge = 1.345 - r
      if (Math.abs(x) > edge && Math.abs(x) < 1.72) {
        b.pressure = Math.sign(x)
        this.hit(-Math.sign(x), 0, Math.abs(x) - edge)
      }
    }
    if (p.z > 103 && (p.z > 104 || Math.abs(viaduct(p.z) - p.x) < 7.65)) {
      let e = viaduct(p.z) - p.x
      if (Math.abs(e) > 7.35) {
        const k = tangent(p.z),
          norm = Math.hypot(1, k),
          a = Math.sign(e) / norm
        this.hit(a, -a * k, (Math.abs(e) - 7.35) / norm)
      }
    } else if (p.z > 103) this.hit(0, -1, p.z - 103)
    if (p.z < -100) {
      if (p.z > -101 && Math.abs(p.x + 122) > 9.5) this.hit(0, 1, -100 - p.z)
      else hillWalls(this, r)
      return
    }
    if (p.z > 468) this.hit(0, -1, p.z - 468)

    if (p.x < -135) this.hit(1, 0, -135 - p.x)
    if (p.x > 130) this.hit(-1, 0, p.x - 130)
  }
  vertical(i) {
    const p = this.p,
      was = p.grounded,
      prev = p.floor
    if (i.jump) p.buffer = 0.119
    if (p.buffer > 0 && (was || p.grace > 0 || p.jumps < 2)) {
      p.jumps = was || p.grace > 0 ? 1 : 2
      p.vy = p.riding ? (p.jumps === 1 ? 10.35 : 7.45) : p.jumps === 1 ? 11.14 : 7.72
      // Keep the downward component of a fast Yale descent, so a small
      // hop doesn't launch the trolley over the whole remaining slope.
      if (was && prev === street && p.z < -113.5) p.vy += clamp(grade(p.z) * p.vz, -8.5, 2.5)
      p.twistSide = p.steer < -0.05 ? -1 : 1
      p.grounded = false
      p.grace = p.jump = p.buffer = 0
      this.send('jump')
    }
    const snap = p.grounded,
      old = p.y
    let { floor, h } = this.floorAt(p.x, p.z, old + (snap ? 0.22 : 0.035), p.riding ? 0.14 : 0.105)
    if (snap && prev.kind === 'ramp' && prev !== floor && atRamp(prev, p.x, p.z) >= 1) {
      p.vy = launchSpeed(p, prev)
      p.y = prev.top
      p.grounded = false
      p.jump = 0
      p.jumps = 1
      p.grace = 0
      p.rampAir = p.riding
      this.send('ramp')
    }
    p.vy -= dt * (p.riding ? 18 : 21)
    p.y += p.vy * dt
    // Stop upward motion against actual slabs and canopy undersides.
    if (p.vy > 0) {
      const head = p.riding ? 1.32 : 0.59
      for (const a of this.nearby(p.x, p.z)) {
        if (
          a.kind === 'stairs' ||
          a.kind === 'bridge' ||
          a.base < old + head - 0.001 ||
          a.base > p.y + head ||
          !within(a, p.x, p.z, 0.09)
        )
          continue
        p.y = a.base - head
        p.vy = 0
      }
    }
    if (
      (p.y <= h && (p.vy <= 0 || (floor === street && p.z < -113.5))) ||
      (p.grounded && old - h <= 0.31)
    ) {
      if (!was && p.vy < -2) {
        p.impact = clamp(-p.vy / 14, 0.2, 1)
        p.land = 0.15
        p.shock = p.riding ? clamp((-p.vy - 8 + p.speed * 0.095) * 0.011, 0, 0.115) : 0
        if (floor.kind === 'taxi') this.send('taxiLand', { riding: p.riding, impact: p.impact })
        else if (floor.body) this.send('prop', { kind: floor.kind, strength: p.impact })
        else {
          this.send('land', floor.type)
          if (p.riding) this.send('sparks', p.impact)
        }
      }
      // Absorb tangential impact on the steel roof. Retain enough residual
      // velocity that a fast approach can slide off the opposite edge.
      if (floor.kind === 'taxi' && (!was || prev !== floor)) {
        const vx = p.vx + (p.inheritX || 0) - (floor.vx || 0),
          vz = p.vz + (p.inheritZ || 0) - (floor.vz || 0)
        const slide = Math.max(0, 1 - (2.15 - 0.86 * p.vy) / Math.max(0.001, Math.hypot(vx, vz)))
        p.vx = vx * slide
        p.vz = vz * slide
      } else if (!was) {
        p.vx += p.inheritX || 0
        p.vz += p.inheritZ || 0
      }
      p.inheritX = p.inheritZ = 0
      p.y = h
      p.vy = 0
      p.floor = floor
      p.jumps = 0
      p.grounded = true
      p.grace = 0.095
    } else {
      p.grounded = false
      p.jump += dt
      if (was && p.vy < 0) p.jumps = 1
    }
    // A small visual flourish. Complete the whole motion before a normal
    // second-jump landing, and level sooner if a platform comes up underneath.
    const clearance = clamp((p.y - h) / 0.64, 0, 1)
    const u = clamp(p.jump / 0.66, 0, 1)
    p.twist =
      p.riding && !p.grounded && p.jumps === 2 && u < 1
        ? 0.111 *
          (p.twistSide || 1) *
          Math.sin(Math.PI * u) ** 2 *
          clearance ** 2 *
          (3 - 2 * clearance)
        : 0
  }
  suspension() {
    const p = this.p,
      s = this.springs
    let i = 0,
      lids = 0
    // Read the actual wheel samples, not the expanded player footprint.
    for (let u of [-1, 1])
      for (let f of [1, -1]) {
        let a = s[i++],
          fx = Math.sin(p.yaw),
          fz = -Math.cos(p.yaw)
        const { h: y, floor } = this.floorAt(
          p.x + fx * f * 0.36 - fz * u * 0.25,
          p.z + fz * f * 0.36 + fx * u * 0.25,
          p.y + 0.33,
        )
        if (p.grounded && floor.kind === 'cover') lids |= f > 0 ? 1 : 2
        a.ground = p.grounded ? clamp(y, p.y - 0.23, p.y + 0.23) : p.y
        if (Math.abs(a.y - p.y) > 0.36) {
          a.y = p.y
          a.v = p.vy
        }
        const k = 27 + this.profile.wheels
        a.v += dt * (k * k * (a.ground - a.y) - 1.36 * k * (a.v - p.vy))
        a.y += a.v * dt
      }
    const strike = lids & ~(p.lidAxles || 0)
    if (strike && p.speed > 0.45 && !p.lidDelay) {
      this.send('cover', { speed: p.speed, rear: !!(strike & 2) })
      p.lidDelay = 0.024
    }
    p.lidAxles = lids
    const q = p.grounded ? 1 : 0
    // The basket leans under load and
    // settles on release. No roll on a stationary caster swivel.
    const lift = q * clamp(p.axleForce || 0, -33, 26) * 0.00183
    const lean = q * clamp(p.turn * p.drive * 0.0035, -0.125, 0.125)
    p.pitchRate =
      (p.pitchRate || 0) + dt * (256 * (lift - (p.weightPitch || 0)) - 22 * (p.pitchRate || 0))
    p.rollRate =
      (p.rollRate || 0) + dt * (225 * (lean - (p.weightRoll || 0)) - 20 * (p.rollRate || 0))
    p.weightPitch = (p.weightPitch || 0) + p.pitchRate * dt
    p.weightRoll = (p.weightRoll || 0) + p.rollRate * dt
    p.pitch = damp(
      p.pitch,
      q
        ? Math.atan((s[0].y + s[2].y - s[1].y - s[3].y) / 1.44) + p.weightPitch
        : clamp(0.023 * p.vy, -0.23, 0.29),
      18,
      dt,
    )
    p.bank = damp(
      p.bank,
      q ? clamp(s[2].y + s[3].y - s[0].y - s[1].y + p.weightRoll, -0.22, 0.22) : p.turn * 0.06,
      14,
      dt,
    )
    const travel = q * (s.reduce((v, a) => v + a.y, 0) * 0.25 - p.y)
    const settle = 0.11 * Math.sin((Math.PI * p.land) / 0.15) * p.impact
    p.heave = damp(p.heave, clamp(travel - settle, -0.087, 0.059), 24, dt)
    // Spring lag in absolute Y previously compressed the whole trolley
    // into a climb. Resolve the tangent in the local YXZ chassis frame.
    if (p.grounded && p.floor === street && p.z < -113.5) {
      const k = grade(p.z)
      p.pitch = Math.atan(-k * Math.cos(p.yaw)) + p.weightPitch * 0.65
      p.bank = Math.atan(k * Math.sin(p.yaw) * Math.cos(p.pitch)) + p.weightRoll * 0.58
      p.heave = -Math.min(0.035, settle)
    }
    const { x, y, z, yaw, pitch, bank, heave } = p
    Object.assign(this.active, { x, y, z, yaw, pitch, bank, heave })
  }
  step({ x = 0, z = 0, yaw = 0, ...buttons } = {}) {
    const i = { x, z, yaw, ...buttons },
      p = this.p
    // Keep the two adjacent simulation poses for the renderer. Game logic
    // and collisions always read the current, unfiltered pose.
    this.previous = Object.assign(this.previous || {}, p)
    this.time += dt
    this.clock = (this.clock + dt) % 1440
    for (let key of [
      'shock',
      'lidDelay',
      'leapBuffer',
      'landedLeap',
      'hit',
      'lock',
      'land',
      'bump',
      'attack',
      'meow',
      'grace',
      'buffer',
      'exitLock',
    ])
      p[key] = Math.max(0, (p[key] || 0) - dt)
    for (let b of this.bridges) if (Math.abs(b.x - p.x) < 48 && Math.abs(b.z - p.z) < 48) b.tick(p)
    const support = p.grounded ? p.floor : null
    traffic(this, dt)
    if (support?.kind === 'taxi') carry(p, support)
    for (const c of this.city.carts) {
      if (p.riding && c === this.active) {
        c.support = null
        continue
      }
      if (c.support && this.taxis.includes(c.support)) carry(c, c.support)
      if (c.y > 0.02 || c.z > 113) {
        const { floor, h } = this.floorAt(c.x, c.z, c.y + 0.05)
        c.support = floor.kind === 'taxi' ? floor : null
        if (h < c.y - 0.04) c.y = Math.max(h, c.y - 8 * dt)
      }
    }
    if (support?.body) {
      p.x += support.body.velocity.x * dt
      p.z += support.body.velocity.z * dt
    }
    if ((p.skating || p.z < -245) && skate(this, i)) return
    if (i.use && !p.lock) {
      if (p.riding) this.exit()
      else if (this.closest) this.mount(this.closest)
    }
    if (i.meow) {
      p.meow = 0.68
      this.send(p.riding ? 'horn' : 'meow')
    }
    if (p.riding) this.moveCart(i)
    else this.walk(i)
    p.x += dt * (p.vx + (support ? 0 : p.inheritX || 0))
    p.z += dt * (p.vz + (support ? 0 : p.inheritZ || 0))
    this.walls()
    this.vertical(i)
    streetLeap(this, i)
    if (!p.grounded && support?.kind === 'taxi') {
      p.inheritX = p.carrierX
      p.inheritZ = p.carrierZ
    }
    if (p.riding) this.suspension()
    else if (
      !p.lock &&
      p.vy < 0 &&
      this.closest &&
      dist(p, this.closest) < 0.56 &&
      p.y > this.closest.y + 0.43 &&
      p.y < this.closest.y + 1.23
    )
      this.mount(this.closest)
    p.speed = Math.hypot(p.vx, p.vz)
    coffeeStop(this, dt)
    p.rattle = p.floor === street ? roughness(p.x, p.z) : 1
    if (p.riding) {
      p.foot += (p.speed * dt) / (p.floor.type === 'wood' ? 0.51 : 2.64)
      if (p.foot >= 1) {
        p.foot--
        if (p.grounded && p.floor.kind === 'taxi') this.send('taxiRoll', Math.min(1, p.speed / 8))
        else if (p.grounded && p.rattle > 0.01 && p.floor.kind !== 'cover')
          this.send('wheelJoint', { speed: p.speed * p.rattle, wood: p.floor.type === 'wood' })
      }
    }
    this.cargo.update(p, this.taxis, dt, this.send)
    for (let f of this.items) {
      if (f.taken && this.time - f.taken > 85) f.taken = false
      if (
        !f.taken &&
        Math.abs(p.x - f.x) < 5 &&
        dist(p, f) < 1.17 + this.profile.magnet * 0.54 &&
        Math.abs(p.y + (p.riding ? 0.91 : 0.4) - f.y) < 1.53 + 0.18 * this.profile.magnet
      ) {
        f.taken = this.time
        this.profile.fish++
        this.send('fish', f)
      }
    }
  }
}
