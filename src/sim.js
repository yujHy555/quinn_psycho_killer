// All positions are in metres. North is -Z. Physics runs independently of drawing.
export const STEP = 1 / 120,
  TAU = Math.PI * 2
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
export const mix = (a, b, t) => a + (b - a) * t
export const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt))
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
// Damped Verlet particles. Each vertical plank suspension has a distance
// constraint to its neighbours, with endpoints nailed to the two roofs.
export class Bridge {
  constructor({x=0,z=-12,d=12,h=0}={}) {
    Object.assign(this,{x,z,w:3.06,d,base:h-2,top:h,kind:"bridge"})
    this.n = 2*Math.round(d/.9)
    this.points = Array.from({ length: this.n + 1 }, (_, i) => {
      const t = i / this.n,
        y = h - d*.335 * t * (1 - t)
      return { x, vx: 0, y, prev: y, z: z+d*(.5-t), oldZ: z+d*(.5-t) }
    })
    this.pressure = 0
    this.rest = (d / this.n) * 1.007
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
            ? 48
            : 15 + Math.min(1, p.speed || 0) * 3 * Math.cos((p.foot || 0) * TAU) + (p.land || 0) * 151)
      // Neighbouring segments share a damped transverse wave after a paw
      // strike, landing or push against either handrail.
      const force =
        nearby * ((p?.vx || 0) * 1.65 + this.pressure * 29 + Math.sin((p?.foot || 0) * TAU) * 0.95)
      q.vx += STEP * (force - 17 * (q.x-this.x) - 5 * q.vx + 430 * (v[i - 1].x + v[i + 1].x - 2 * q.x))
      q.x = clamp(q.x + q.vx * STEP, this.x-.29,this.x+.29)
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
