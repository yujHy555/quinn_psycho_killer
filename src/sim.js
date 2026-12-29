import { trail, altitude } from './trail.js'
import { RigidProps } from './rigid.js'
import { boardwalk, deckHeight, tubePoint, fixtures, launch, east } from './layout.js'
import { resolveContacts } from './contact.js'
export { deckHeight, tubePoint }
// All positions are in metres. North is -Z. Physics runs independently of drawing.
export const STEP = 1 / 120,
  TAU = Math.PI * 2
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
export const mix = (a, b, t) => a + (b - a) * t
export const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt))
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const levels = [
  {
    title: 'Rooftop Rush',
    place: 'Meridian City',
    year: '1926',
    boss: 'Baron Tick',
    sky: 'city',
    hint: 'Jump the shockwave, then pounce on the owl.',
  },
  {
    title: 'Sporefall',
    place: 'Meridian Wilds',
    year: '8026',
    boss: 'Vesper',
    sky: 'alien',
    hint: 'Dodge the light beam, then pounce on the moth.',
  },
]
const rect = (x, z, w, d, y, type) => ({ x, z, w, d, y, type })
const inside = (r, x, z, pad = 0) =>
  r.round
    ? ((x - r.x) / (r.w * 0.5 + pad)) ** 2 + ((z - r.z) / (r.d * 0.5 + pad)) ** 2 <= 1
    : Math.abs(x - r.x) <= r.w * 0.5 + pad && Math.abs(z - r.z) <= r.d * 0.5 + pad
// Damped Verlet particles. Each vertical plank suspension has a distance
// constraint to its neighbours, with endpoints nailed to the two roofs.
export class Bridge {
  constructor() {
    this.n = 26
    this.points = Array.from({ length: this.n + 1 }, (_, i) => {
      const t = i / this.n,
        y = t - 3.5 * t * (1 - t)
      return { x: 0, vx: 0, y, prev: y, z: -6 - 12 * t, oldZ: -6 - 12 * t }
    })
    this.pressure = 0
    this.rest = (12.022 / this.n) * 1.015
    for (let i = 0; i < 260; i++) this.tick(null)
  }
  tick(p) {
    const v = this.points,
      n = this.n
    for (let i = 1; i < n; i++) {
      const q = v[i],
        vY = (q.y - q.prev) * 0.981,
        vZ = (q.z - q.oldZ) * 0.94
      q.prev = q.y
      q.oldZ = q.z
      const nearby =
        p && p.floor === this && p.grounded ? Math.max(0, 1 - Math.abs(q.z - p.z) / 1.16) : 0
      const load =
        nearby &&
        nearby *
          (p.riding
            ? 33
            : 15 + Math.min(1, p.speed || 0) * 3 * Math.cos((p.foot || 0) * TAU) + (p.land || 0) * 151)
      // Neighbouring segments share a damped transverse wave after a paw
      // strike, landing or push against either handrail.
      const force =
        nearby * ((p?.vx || 0) * 1.65 + this.pressure * 29 + Math.sin((p?.foot || 0) * TAU) * 0.95)
      q.vx += STEP * (force - 17 * q.x - 5 * q.vx + 430 * (v[i - 1].x + v[i + 1].x - 2 * q.x))
      q.x = clamp(q.x + q.vx * STEP, -0.29, 0.29)
      q.y += vY - STEP * STEP * 9.81 * (1 + load)
      q.z += vZ
    }
    this.pressure *= 0.87
    for (let k = 0; k < 10; k++)
      for (let j = 0; j < n; j++) {
        const i = k % 2 ? n - 1 - j : j,
          a = v[i],
          b = v[i + 1],
          dz = b.z - a.z,
          dy = b.y - a.y
        const c = (1 - this.rest / Math.hypot(dz, dy)) / (i === 0 || i === n - 1 ? 1 : 2)
        if (i) {
          a.z += dz * c
          a.y += dy * c
        }
        if (i < n - 1) {
          b.z -= dz * c
          b.y -= dy * c
        }
      }
  }
  at(z, key = 'y') {
    let i = 1
    while (i < this.n && z < this.points[i].z) i++
    let a = this.points[i - 1],
      b = this.points[i]
    return mix(a[key], b[key], clamp((z - a.z) / (b.z - a.z), 0, 1))
  }
  type = 'wood'
}
export class Game {
  constructor(level, send = () => {}, save = {}) {
    this.id = level
    this.info = levels[level]
    this.send = send
    this.time = 0
    this.bridge = new Bridge()
    this.done = false
    this.checkpoint = save.checkpoint || 0
    let surface = level ? 'moss' : 'tile'
    this.roofs = level
      ? [
          rect(0, 2, 18, 16, 0, surface),
          rect(0, -27, 20, 18, 1, surface),
          rect(0, -74, 23, 44, 1.3, surface),
        ]
      : [
          rect(0, 4, 22, 20, 0, surface),
          rect(0, -32.5, 25, 29, 1, surface),
          rect(0, -85, 24, 44, 1.3, surface),
        ]
    this.pads = level
      ? [-37.16, -40.77, -44.23, -47.86, -51.35].map((z, i) => ({
          ...rect(
            [-0.35, -1.98, -0.3, 1.77, 0.94][i],
            z,
            3.51,
            3.34,
            [1.3, 1.89, 2.47, 2.18, 1.68][i],
            'crystal',
          ),
          round: true,
        }))
      : []
    this.props = []
    this.decks = level ? [] : boardwalk()
    const prop = (kind, x, z, w, d, height, type = 'wood') => {
      const r = this.roofs.find((r) => inside(r, x, z)),
        base = level ? altitude(trail(r, z), x, z) : r.y
      this.props.push({ ...rect(x, z, w, d, base + height, type), base, kind })
    }
    if (!level) {
      for (let i = 0; i < 3; i++) prop('tyre', -3.48, 5.29 - i * 0.57, 1.1, 0.39, 1.24, 'rubber')
      prop('tank', -8.65, -3.84, 3.3, 3.3, 5.8, 'metal')
      prop('crate', -4.6, -1.9, 1.5, 1.5, 1.5)
      prop('crate', -5.93, 0.35, 1.13, 1.13, 1.13)
      prop('vent', -8.76, 10.88, 2.58, 1.68, 1.28, 'metal')
      prop('vent', -9.38, -23.43, 2.8, 2.35, 1.7, 'metal')
      prop('tank', 9.12, -30.4, 3.25, 3.25, 6.6, 'metal')
      prop('vent', -8.65, -40.7, 3.2, 2, 1.6, 'metal')
      prop('crate', -3.2, -25, 1.54, 1.59, 1.35)
      prop('crate', -4.8, -25, 1.6, 1.6, 1.35)
      prop('crate', -6.35, -25, 1.45, 1.45, 1.35)
      prop('hurdle', 4, -32.32, 5.18, 0.17, 0.86, 'metal')
      prop('hurdle', 4, -38.14, 5.18, 0.17, 1.03, 'metal')
      prop('tank', -8.3, -67, 3.4, 3.4, 6, 'metal')
      prop('vent', 0.14, -72, 2.84, 2.1, 1.64, 'metal')
      prop('crate', 2.91, -69.4, 1.33, 1.33, 1.21)
      prop('crate', 4.36, -69.4, 1.41, 1.29, 1.28)
      prop('flower', -4.18, -81.57, 5.98, 1, 0.8)
      prop('flower', 6.8, -76.9, 1, 4.8, 0.82)
      prop('hurdle', 3.4, -82.4, 5.18, 0.17, 0.96, 'metal')
      prop('tank', 8.7, -88.8, 3.4, 3.4, 6.6, 'metal')
      prop('vent', -9, -96, 3.2, 2.1, 1.7, 'metal')
      prop('flower', -4.84, -36.54, 4.8, 0.9, 0.71)
      prop('flower', 9.91, -38.74, 1, 5, 0.74)
      for (let s of [-1, 1]) {
        if (s > 0) prop('flower', s * 6.29, 8.06, 1.1, 3.32, 0.82)
        prop('flower', s * 3.98, -4.85, 3.32, 1, 0.74)
        prop('flower', s * 4.17, -19.2, 3.7, 1, 0.74)
        prop('flower', s * 9.8, -72.8, 1, 4, 0.82)
      }
    } else {
      for (let [x, z, h] of [
        [-5.12, -0.6, 6.25],
        [6.15, -3.4, 7.65],
        [-5.7, -21, 7.1],
        [6.4, -29, 8.45],
        [6.85, -55.5, 6],
        [-7.74, -60.8, 8],
        [7.62, -67, 7.15],
        [-7.4, -76, 8.6],
        [8.51, -86, 6.9],
        [-8.15, -89, 6.1],
      ])
        prop('shroom', x, z, 2, 2, h, 'moss')
      for (let [x, z, h] of [
        [-3, -4, 1.3],
        [4.62, 1.18, 1.58],
        [0, -24, 1.2],
        [-0.25, -32, 1.2],
        [0.61, -58, 1.3],
        [-2.02, -65, 1.5],
        [2.76, -74, 1.52],
        [7, -84, 1.7],
      ])
        prop('rock', x, z, 3.1, 2.6, h, 'crystal')
    }
    for (const r of this.decks) r.base = 0
    this.fixtures = fixtures(this)
    const positions = level
      ? [
          [0, 0.82, -1.6],
          [0, 0.75, -12],
          [3.7, 1.82, -22],
          [-4, 1.82, -29],
          [-3.8, 0, -58],
          [4.05, 0, -65],
          [0, 0, -76],
        ]
      : [
          [0, 0.82, -0.6],
          [0, 0.82, -12],
          [-4.8, 3.14, -25],
          [4, 1.86, -35.3],
          [-4, 4.02, -73.5],
          [3.4, 2.14, -85],
          [0, 2.14, -89.6],
        ]
    this.items = positions.map(([x, y, z], i) => ({
      x,
      y: level && i !== 1 ? this.floorAt(x, z).h + 0.82 : y,
      z,
      taken: !!save.items?.[i],
    }))
    this.boss = {
      x: 0,
      z: level ? -84 : -95,
      hp: save.defeated ? 0 : 3,
      phase: 'wait',
      time: 0,
      waves: [],
      hit: 0,
      aim: 0,
      death: 0,
    }
    this.portal = { x: 0, z: level ? -92 : -103 }
    this.cart = { x: 3.11, z: 0.81, y: 0, yaw: -0.96 }
    this.p = { hp: 3 }
    this.rigid = level ? null : new RigidProps(this)
    this.reset()
  }
  get count() {
    return this.items.reduce((n, f) => n + Number(f.taken), 0)
  }
  save() {
    return {
      level: this.id,
      checkpoint: this.checkpoint,
      items: this.items.map((f) => f.taken),
      defeated: !this.boss.hp,
    }
  }
  reset() {
    const r = this.roofs[this.checkpoint],
      p = this.p
    Object.assign(p, {
      x: 0,
      y: r.y,
      z: [4, -20.98, this.id ? -54.8 : -66.42][this.checkpoint],
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      grounded: true,
      floor: r,
      coyote: 0.09,
      jump: 0,
      buffer: 0,
      cool: 0,
      attack: 0,
      meow: 0,
      hurt: 0,
      stamina: 1,
      exhausted: false,
      riding: false,
      drive: 0,
      bump: 0,
      bumpUntil: 0,
      tube: 0,
      running: false,
      speed: 0,
      sneak: false,
      foot: 0,
      land: 0,
    })
    if (this.id) p.y = altitude(trail(r, p.z), p.x, p.z)
    if (!p.hp) {
      p.hp = 3
      if (this.boss.hp) this.boss.hp = 3
    }
    this.boss.waves = []
    this.boss.phase = 'wait'
    this.boss.time = 0
    this.boss.hit = 0
  }
  floorAt(x, z, y = Infinity) {
    let floor = null,
      h = -30
    for (let r of this.roofs)
      if (inside(r, x, z, 0.075)) {
        if (this.id) {
          const row = trail(r, z)
          if (x < row.left - 0.03 || x > row.right + 0.03) continue
          h = altitude(row, x, z)
        } else h = r.y
        floor = r
      }
    if (z <= -6 && z >= -18 && Math.abs(x - this.bridge.at(z, 'x')) < 1.53) {
      h = this.bridge.at(z)
      floor = this.bridge
    }
    for (let a of [this.props, this.pads, this.fixtures])
      for (let r of a)
        if (!r.body && inside(r, x, z, 0.11) && r.y > h && y >= r.y - 0.16) {
          floor = r
          h = r.y
        }
    for (const r of this.decks)
      if (inside(r, x, z, 0.066)) {
        const height = deckHeight(r, z)
        if (height > h && y >= height - 0.205) {
          h = height
          floor = r
        }
      }
    const loose = this.rigid?.under(x, y, z)
    return loose && loose.h > h ? loose : { floor, h }
  }
  get interact() {
    const p = this.p
    if (p.riding) return 'Exit cart'
    if (this.id || p.tube) return ''
    if (dist(p, this.cart) < 2.65 && Math.abs(p.y - this.cart.y) < 1.75) return 'Ride cart'
    if (Math.abs(p.x - launch.x) < 1.64 && Math.abs(p.z - launch.z) < 2.29 && p.y > 1.76)
      return 'Launch'
    return ''
  }
  get target() {
    const p = this.p
    if (this.count < this.items.length) {
      const it = this.items.find((f) => !f.taken)
      if (it.z < -52 && p.z > this.roofs[2].z + this.roofs[2].d / 2) {
        if (!this.id) return launch
        if (p.z > -34.4) return { x: 0, z: -36 }
        return this.pads.find((r) => r.z < p.z - 1.48) ?? it
      }
      if (!this.id && it === this.items[1] && p.x > 6 && p.y > 1.9) return { x: east, z: -12 }
      if (it.z < -18 && p.z > -6) return { x: 0, z: -6 }
      return it
    }
    return this.boss.hp ? this.boss : this.portal
  }
  hurt(fall) {
    const p = this.p
    if (!fall && (p.hurt > 0 || p.attack > 0)) return
    p.hp--
    p.hurt = 1.4
    this.send('hurt')
    if (fall || p.hp <= 0) {
      if (p.riding) Object.assign(this.cart, { x: 3.11, z: 0.81, y: 0, yaw: -0.96 })
      this.reset()
      p.hurt = 0.9
      this.send('respawn')
    }
  }
  tick(input) {
    if (this.done) return
    let dt = STEP,
      t = (this.time += dt),
      p = this.p,
      b = this.boss
    this.rigid?.step(dt)
    const lateral = this.bridge.at(p.z, 'x')
    this.bridge.tick(p)
    if (p.grounded && p.floor === this.bridge) p.x += this.bridge.at(p.z, 'x') - lateral
    this.items[1].y = this.bridge.at(-12) + 0.82
    this.items[1].x = this.bridge.at(-12, 'x')
    this.pads.forEach((r, i) => {
      let x = Math.sin(t * 1.3 + i * 1.5) * 0.42 + [-0.35, -1.98, -0.3, 1.77, 0.94][i]
      if (p.floor === r && p.grounded) p.x += x - r.x
      r.x = x
    })
    for (let k of ['bump', 'attack', 'cool', 'meow', 'hurt', 'buffer', 'coyote', 'land'])
      p[k] = Math.max(0, p[k] - dt)
    const atMouth =
      !this.id &&
      Math.abs(p.x - launch.x) < 1.05 &&
      p.z < launch.z + 0.43 &&
      p.z > launch.z - 2.4 &&
      p.y >= 1.92
    if (atMouth && (!this.items.slice(0, 4).every((f) => f.taken) || p.riding)) {
      if (p.z < launch.z + 0.38) {
        p.z = launch.z + 0.47
        p.vz = 0
        if (t > this.blockedUntil || !this.blockedUntil) {
          this.blockedUntil = t + 2.5
          this.send(p.riding ? 'park' : 'missing')
        }
      }
    }
    if (
      ((input.use && this.interact && p.grounded) ||
        (atMouth && !p.riding && !p.tube && this.count >= 4)) &&
      !p.tube
    ) {
      if (this.interact === 'Ride cart') {
        Object.assign(p, this.cart, { riding: true, drive: 0, vx: 0, vz: 0, vy: 0, speed: 0 })
      } else if (p.riding) {
        for (const a of [-Math.PI / 2, Math.PI / 2, Math.PI, 0]) {
          const x = p.x + 1.24 * Math.sin(a + p.yaw),
            z = p.z - 1.24 * Math.cos(a + p.yaw)
          const spot = this.floorAt(x, z)
          if (
            !spot.floor ||
            spot.floor.body ||
            (spot.floor.kind && spot.floor.kind !== 'deck') ||
            Math.abs(spot.h - p.y) > 0.48
          )
            continue
          Object.assign(p, {
            riding: false,
            drive: 0,
            vx: 0,
            vz: 0,
            x,
            y: spot.h,
            z,
            floor: spot.floor,
          })
          break
        }
      } else if (this.items.slice(0, 4).every((f) => f.taken)) {
        p.tube = 0.001
        p.vx = p.vy = p.vz = p.jump = p.attack = p.buffer = 0
        p.grounded = false
        this.send('launch')
      } else this.send('missing')
      this.send('click')
    }
    if (p.tube) {
      p.tube = Math.min(1, p.tube + dt / 2.38)
      let pt = tubePoint(p.tube)
      Object.assign(p, pt)
      p.yaw = Math.atan2(4 * Math.PI * Math.sin(TAU * p.tube), 20)
      if (p.tube >= 1) {
        const floor = this.roofs[2]
        Object.assign(p, {
          tube: 0,
          z: launch.exit - 0.85,
          y: floor.y,
          floor,
          grounded: true,
          land: 0.15,
          vy: 0,
          vz: -5,
          yaw: 0,
        })
        this.checkpoint = 2
        this.send('checkpoint')
        this.send('arrive')
      }
      return
    }
    if (input.meow && !p.meow) {
      p.meow = 1.13
      this.send('meow')
    }
    if (input.jump) p.buffer = 0.16
    if (p.grounded) p.coyote = 0.1
    if (p.buffer && p.coyote) {
      p.vy = p.riding ? 6.1 : 8.2
      p.grounded = false
      p.coyote = p.buffer = 0
      p.jump = 0.001
      this.send('jump')
    }
    if (!p.grounded) p.jump += dt
    let { x, z } = input,
      mag = Math.min(1, Math.hypot(x, z))
    let yaw = Math.atan2(x, -z) + input.yaw
    p.sneak = input.sneak && !p.riding
    if (p.stamina > 0.28) p.exhausted = false
    p.running = input.sprint && !p.sneak && !p.exhausted && mag > 0.1
    p.stamina = clamp(p.stamina + (p.running ? -0.135 : 0.24) * dt, 0, 1)
    if (!p.stamina) p.exhausted = true
    if (p.riding) {
      p.drive = damp(p.drive, -z * (p.running ? 13 : 9), z ? 2.6 : 3.8, dt)
      p.yaw += x * dt * 2.35 * (p.drive < -0.3 ? -1 : 1)
      p.vx = damp(p.vx, Math.sin(p.yaw) * p.drive, 9, dt)
      p.vz = damp(p.vz, -Math.cos(p.yaw) * p.drive, 9, dt)
    } else {
      if (input.attack && !p.cool) {
        p.attack = 0.36
        p.cool = 0.62
        p.meow = 0
        if (dist(p, b) < 5 && b.hp) p.yaw = Math.atan2(b.x - p.x, p.z - b.z)
        else if (mag > 0.1) p.yaw = yaw
        this.send('attack')
      }
      if (mag > 0.06 && !p.attack) p.yaw += angle(yaw - p.yaw) * (1 - Math.exp(-19 * dt))
      let sp = (p.sneak ? 1.63 : p.running ? 8.75 : 5.55) * mag
      if (p.attack) {
        yaw = p.yaw
        sp = dist(p, b) < 1.75 ? 0 : 9.8
      }
      let k = p.grounded ? (mag ? 16 : 20) : 7
      p.vx = damp(p.vx, Math.sin(yaw) * sp, k, dt)
      p.vz = damp(p.vz, -Math.cos(yaw) * sp, k, dt)
    }
    const ox = p.x,
      oz = p.z
    p.x += p.vx * dt
    p.z += p.vz * dt
    resolveContacts(this)
    if (p.z < -6 && p.z > -18 && p.y < this.bridge.at(p.z) + 1.1) {
      const center = this.bridge.at(p.z, 'x')
      if (Math.abs(ox - center) < 1.48) {
        const limit = p.riding ? 0.67 : 1.064 - 0.237 * Math.abs(Math.sin(p.yaw))
        const push = p.x - clamp(p.x, center - limit, center + limit)
        if (push) {
          p.x -= push
          this.bridge.pressure = clamp(push * 45, -1, 1)
          if (p.vx * push > 0) p.vx = 0
        }
      }
    }
    if (
      this.id &&
      p.z < -35.9 &&
      p.z > -36.5 &&
      p.vz < 0 &&
      this.items.slice(0, 4).some((f) => !f.taken)
    ) {
      p.z = -35.9
      if (oz > -35.9) this.send('missing')
    }
    let { h, floor } = this.floorAt(p.x, p.z, p.y)
    p.vy -= dt * 21
    p.y += p.vy * dt
    if (floor && p.vy <= 0 && (p.y <= h || (p.grounded && p.y < h + 0.2)) && p.y >= h - 0.31) {
      if (!p.grounded && p.vy < -2.5) {
        p.land = 0.15
        this.send('land', floor.type)
      }
      p.y = h
      p.vy = 0
      p.jump = 0
      p.grounded = true
      p.floor = floor
      if (
        (floor === this.roofs[1] && this.checkpoint < 1 && p.z < -19) ||
        (floor === this.roofs[2] && this.checkpoint < 2 && p.z < -52.25)
      ) {
        this.checkpoint = this.roofs.indexOf(floor)
        this.send('checkpoint')
      }
    } else p.grounded = false
    p.speed = Math.hypot(p.x - ox, p.z - oz) / dt
    if (p.riding) Object.assign(this.cart, { x: p.x, y: p.y, z: p.z, yaw: p.yaw })
    if (p.y < -4.3) {
      this.hurt(true)
      return
    }
    if (p.riding && p.grounded) {
      // Each axle crosses paving joints and timber seams independently.
      const spacing = floor === this.bridge ? 12 / this.bridge.n : floor.type === 'wood' ? 0.36 : 1.5
      for (let axle of [-0.69, 0.64]) {
        const sx = Math.sin(p.yaw) * axle,
          sz = -Math.cos(p.yaw) * axle
        const across = Math.floor((p.z + sz) / spacing) !== Math.floor((oz + sz) / spacing)
        const along =
          floor.type !== 'wood' && Math.floor((p.x + sx) / spacing) !== Math.floor((ox + sx) / spacing)
        if ((across || along) && p.speed > 0.65 && t > (p.lastJoint || 0) + 0.041) {
          p.lastJoint = t
          this.send('wheelJoint', { wood: floor.type === 'wood', speed: p.speed })
        }
      }
    }
    if (!p.riding && p.grounded && p.speed > 0.4) {
      p.foot += dt * p.speed * (p.sneak ? 2.15 : 1.08)
      if (p.foot >= 1) {
        p.foot %= 1
        this.send('step', p.floor.type)
      }
    }
    this.items.forEach((f, i) => {
      const high = !this.id && i === 1 && Math.hypot(p.x - east, p.z + 12) < 1.16 && p.y > 3.27
      if (
        !f.taken &&
        (high || (dist(p, f) < 1.13 && Math.abs(p.y + (p.riding ? 1.08 : 0.64) - f.y) < 1.36))
      ) {
        f.taken = true
        this.send('fish', high ? { x: east, y: 4.43, z: -12 } : f)
      }
    })
    if (this.count === this.items.length) {
      if (b.hp) this.fight()
      else {
        b.death += dt
        if (dist(p, this.portal) < 1.72 && Math.abs(p.y - 1.3) < 2.8) {
          this.done = true
          this.send('complete')
        }
      }
    }
  }
  fight() {
    let p = this.p,
      b = this.boss,
      d = dist(p, b)
    b.hit = Math.max(0, b.hit - STEP)
    if (d > 13) {
      b.phase = 'wait'
      b.time = 0
      b.waves = []
      return
    }
    if (b.phase === 'wait') {
      b.chain = 1
      b.phase = 'warn'
      this.send('fight')
    }
    b.time += STEP
    if (b.phase === 'warn') {
      if (b.time < 1.05) b.aim = Math.atan2(p.x - b.x, p.z - b.z)
      if (b.time > 1.68) {
        b.phase = 'strike'
        b.time = 0
        this.send('blast')
        if (!this.id) b.waves.unshift({ r: 0.18, speed: 6.2 + (3 - b.hp) * 0.71 })
      }
    } else if (b.phase === 'strike') {
      if (
        this.id &&
        Math.abs(Math.sin(Math.atan2(p.x - b.x, p.z - b.z) - b.aim) * d) < 1.15 &&
        p.y < 2.55
      )
        this.hurt(false)
      if (b.time > 0.52) {
        if (b.chain > 1) {
          b.chain--
          b.phase = 'warn'
          b.time = 0.89
        } else {
          b.phase = 'open'
          b.time = 0
        }
      }
    } else if (b.phase === 'open' && b.time > 3.1) {
      b.phase = 'warn'
      b.chain = 4 - b.hp
      b.time = 0
    }
    for (let wave of b.waves) {
      wave.r += STEP * wave.speed
      if (Math.abs(wave.r - d) < 0.39 && p.y < 1.93) this.hurt(false)
    }
    b.waves = b.waves.filter((w) => w.r < 14)
    if (p.attack && d < 2.75 && !b.hit && b.phase === 'open' && p.y < 3.9) {
      b.hp--
      b.chain = 4 - b.hp
      b.hit = 0.55
      b.phase = 'warn'
      b.time = -0.35
      b.waves = []
      this.send(b.hp ? 'hit' : 'defeated')
    }
  }
}
