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
} from './layout.js'
import { fleet, traffic } from './traffic.js'
import { Cargo } from './cargo.js'
import { parkLayout, neighbourhood } from './square.js'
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
const taxiRoof = 2.46
const street = { kind: 'road', type: 'asphalt' }
const hash = (x, z) => Math.floor(x / 9) + Math.floor(z / 9) * 256
const insideMap = (x, z) =>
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
      steer: 0,
      turn: 0,
      drift: 0,
      attack: 0,
      hit: 0,
      lock: 0,
      grace: 0.09,
      floor: street,
      impact: 0,
    }
    this.springs.forEach((s) => {
      s.y = 0
      s.v = 0
    })
  }
  visit(key) {
    const [x, z, yaw] = {
      park: [42, 26, 2.44],
      rail: [viaduct(275), 275, 3.03],
      plaza: [-85, -45, 1.57],
    }[key]
    this.reset()
    const { floor, h } = this.floorAt(x, z, 0.25)
    Object.assign(this.active, { x, z, yaw, y: h })
    this.mount(this.active)
    this.p.floor = floor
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
    for (let a of this.nearby(x, z)) {
      if (!within(a, x, z, ['stairs', 'ramp', 'walk'].includes(a.kind) ? 0 : pad)) continue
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
        const u = x - t.x,
          v = z - t.z,
          dx = Math.sin(t.yaw),
          dz = -Math.cos(t.yaw)
        if (Math.abs(u * dx + v * dz) < 2.51 + pad && Math.abs(v * dx - u * dz) < 0.98 + pad) {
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
    this.previous = null
    Object.assign(this.p, a, {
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
      detent: 0,
      land: 0.13,
    })
    this.springs.forEach((s) => {
      s.y = a.y
      s.v = 0
    })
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
    const recenter = Math.abs(axis) < Math.abs(p.steer) || axis * p.steer < 0
    p.steer = damp(p.steer, axis, (recenter ? 36 : 20) + m.steering * 1.25, dt)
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
    const cap = target < 0 ? 7.5 : 16.7 + 1.35 * m.wheels + (p.boosting ? 7 + m.boost : 0)
    const launch = clamp(1 - Math.abs(along) / 16.7, 0, 1)
    const overspeed = target > 0 && along > cap && target > 0.95
    const motor = braking
      ? 41
      : !target
        ? 6.3
        : overspeed
          ? 4.5
          : p.boosting
            ? 25
            : 13.6 + 8.4 * launch + m.boost * 0.64
    const step = dt * (p.grounded ? 1 : 0.42) * motor
    const a = clamp((braking || p.detent ? 0 : target * cap) - along, -step, step)
    p.drive = along + a
    p.braking = braking
    // Swivel in tight spots and taper the steering lock at road speeds.
    const lock = 1.76 + 1.66 / (1 + (p.speed / 10.7) ** 2) + m.steering * 0.107 + p.drift * 0.76
    const direction = along < -0.15 || (Math.abs(along) <= 0.15 && target < 0) ? -1 : 1
    p.turn =
      p.steer *
      lock *
      direction *
      (this.sensitivity ?? 1) *
      (p.grounded ? 0.44 + 0.56 * clamp(p.speed / 1.5, 0, 1) : 0.46)
    p.yaw += dt * p.turn
    const fx = Math.sin(p.yaw),
      fz = -Math.cos(p.yaw)
    const lateral = -p.vx * fz + p.vz * fx
    const grip = p.grounded ? (23 + m.wheels * 0.72) * (1 - 0.914 * p.drift) : 0.33
    const correction = lateral * (1 - Math.exp(-grip * dt))
    p.slip = lateral
    const slope =
      p.grounded && Math.abs(along) > 0.22 && Math.abs(a) >= step
        ? (slopeX * fx + slopeZ * fz) * 9.81 * dt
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
    const gain = (i.sneak ? 1.54 : i.sprint ? 7 : 4.3) / Math.max(1, r)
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
  hit(nx, nz, overlap, ux = 0, uz = 0) {
    const p = this.p
    p.x += nx * overlap
    p.z += nz * overlap
    const speed = (p.vx - ux) * nx + (p.vz - uz) * nz
    if (speed >= 0) return
    const impulse = -speed * (p.riding ? 1.25 - 0.027 * this.profile.basket : 1)
    p.vx += nx * impulse
    p.vz += nz * impulse
    if (speed < -3.8 && !p.hit) {
      p.hit = 0.32
      p.bump = 0.15
      p.shock = clamp((-speed - 5) * 0.01, 0, 0.13)
      this.send('crash', -speed)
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
    if (d < r && d > 0.00001) this.hit(dx / d, dz / d, r - d)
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
          let sq = clamp(u * dx + v * dz, -1.73, 1.73)
          u -= sq * dx
          v -= sq * dz
          let d = Math.hypot(u, v)
          if (d < 1.04 + r && d > 0.001)
            this.hit(u / d, v / d, 1.04 + r - d, t.speed * dx, t.speed * dz)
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
      if (Math.abs(e) > 7.35) this.hit(Math.sign(e), 0, Math.abs(e) - 7.35)
    } else if (p.z > 103) this.hit(0, -1, p.z - 103)
    if (p.z < -100) this.hit(0, 1, -100 - p.z)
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
      p.vy = p.riding ? (p.jumps === 1 ? 8.7 : 7.45) : p.jumps === 1 ? 9.12 : 7.72
      p.grounded = false
      p.grace = p.jump = p.buffer = 0
      this.send('jump')
    }
    const snap = p.grounded,
      old = p.y
    let { floor, h } = this.floorAt(p.x, p.z, old + (snap ? 0.22 : 0.035), p.riding ? 0.14 : 0.105)
    if (snap && prev.kind === 'ramp' && prev !== floor && atRamp(prev, p.x, p.z) >= 1) {
      const v = p.vx * prev.dx + p.vz * prev.dz
      p.vy = Math.max(1, Math.min(12.5, ((v * prev.rise) / prev.len) * 1.63))
      p.y = prev.top
      p.grounded = false
      p.jump = 0
      p.jumps = 1
      p.grace = 0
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
    if ((p.y <= h && p.vy <= 0) || (p.grounded && old - h <= 0.31)) {
      if (!was && p.vy < -2) {
        p.impact = clamp(-p.vy / 14, 0.2, 1)
        p.land = 0.15
        p.shock = p.riding ? clamp((-p.vy - 8 + p.speed * 0.095) * 0.011, 0, 0.115) : 0
        this.send('land', floor.type)
        if (p.riding) this.send('sparks', p.impact)
      }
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
  }
  suspension() {
    const p = this.p,
      s = this.springs
    let i = 0
    for (let u of [-1, 1])
      for (let f of [1, -1]) {
        let a = s[i++],
          fx = Math.sin(p.yaw),
          fz = -Math.cos(p.yaw)
        let y = this.floorAt(
          p.x + fx * f * 0.36 - fz * u * 0.25,
          p.z + fz * f * 0.36 + fx * u * 0.25,
          p.y + 0.33,
        ).h
        a.ground = p.grounded ? clamp(y, p.y - 0.23, p.y + 0.23) : p.y
        if (Math.abs(a.y - p.y) > 0.36) {
          a.y = p.y
          a.v = p.vy
        }
        const k = 27 + this.profile.wheels
        a.v += dt * (k * k * (a.ground - a.y) - 1.36 * k * (a.v - p.vy))
        a.y += a.v * dt
      }
    const q = p.grounded ? 1 : 0
    p.pitch = damp(
      p.pitch,
      q ? Math.atan((s[0].y + s[2].y - s[1].y - s[3].y) / 1.44) : clamp(0.023 * p.vy, -0.23, 0.29),
      18,
      dt,
    )
    p.bank = damp(
      p.bank,
      q ? clamp(s[2].y + s[3].y - s[0].y - s[1].y + p.turn * 0.046, -0.22, 0.22) : p.turn * 0.06,
      14,
      dt,
    )
    const travel = q * (s.reduce((v, a) => v + a.y, 0) * 0.25 - p.y)
    const settle = 0.11 * Math.sin((Math.PI * p.land) / 0.15) * p.impact
    p.heave = damp(p.heave, clamp(travel - settle, -0.087, 0.059), 24, dt)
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
    for (let key of ['shock', 'hit', 'lock', 'land', 'bump', 'attack', 'meow', 'grace', 'buffer'])
      p[key] = Math.max(0, (p[key] || 0) - dt)
    for (let b of this.bridges) if (Math.abs(b.x - p.x) < 48 && Math.abs(b.z - p.z) < 48) b.tick(p)
    const support = p.grounded ? p.floor : null
    const carrier = support?.kind === 'taxi' ? [support.x, support.z] : null
    traffic(this, dt)
    if (carrier) {
      p.x += support.x - carrier[0]
      p.z += support.z - carrier[1]
    }
    if (support?.body) {
      p.x += support.body.velocity.x * dt
      p.z += support.body.velocity.z * dt
    }
    if (i.use && !p.lock) {
      if (p.riding) this.exit()
      else if (this.closest) this.mount(this.closest)
    }
    if (!p.riding)
      for (let c of this.city.carts)
        if (c.y > 0.02 && this.floorAt(c.x, c.z, c.y + 0.05).h < c.y - 0.04)
          c.y = Math.max(this.floorAt(c.x, c.z, c.y).h, c.y - 8 * dt)
    if (i.meow) {
      p.meow = 0.68
      this.send(p.riding ? 'horn' : 'meow')
    }
    if (p.riding) this.moveCart(i)
    else this.walk(i)
    p.x += dt * p.vx
    p.z += dt * p.vz
    this.walls()
    this.vertical(i)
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
    p.rattle = p.floor === street ? roughness(p.x, p.z) : 1
    p.foot += (p.speed * dt) / (p.riding ? (p.floor.type === 'wood' ? 0.51 : 2.64) : 0.69)
    if (p.foot >= 1) {
      p.foot--
      if (p.grounded && (!p.riding || p.rattle > 0.01))
        this.send(
          p.riding ? 'wheelJoint' : 'step',
          p.riding ? { speed: p.speed * p.rattle, wood: p.floor.type === 'wood' } : p.floor.type,
        )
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
