// Pennants use a single source of positions for the cord and the sewn hem.
// The free material integrates gravity and aerodynamic pressure at 90 Hz.
import { Vector3 as V } from 'three'
const COLUMNS = 5,
  ROWS = 6,
  H = 1 / 90
const pin = (a, b, s) => new V().lerpVectors(a, b, s)
const point = (pos, fixed = false) => ({ pos, prev: pos.clone(), fixed })
function constrain([a, b, length, weight]) {
  const pa = a.pos,
    pb = b.pos,
    x = pb.x - pa.x,
    y = pb.y - pa.y,
    z = pb.z - pa.z
  const d = Math.sqrt(x * x + y * y + z * z)
  if (d < 1e-8) return
  const k = ((d - length) * weight) / (d * (a.fixed || b.fixed ? 1 : 2))
  if (!a.fixed) {
    pa.x += x * k
    pa.y += y * k
    pa.z += z * k
  }
  if (!b.fixed) {
    pb.x -= x * k
    pb.y -= y * k
    pb.z -= z * k
  }
}
export class Garland {
  constructor(a, b, count = 7, phase = 0, laundry=false) {
    this.phase = phase
    this.laundry=laundry
    const taper=laundry?.04:.97
    this.a = a
    this.b = b
    this.flags = []
    this.lag = 0
    this.time = 0
    const n = count * (COLUMNS + 2)
    this.cord = Array.from({ length: n + 1 }, (_, i) => point(pin(a, b, i / n), true))
    this.setCord()
    for (let f = 0; f < count; f++) {
      const top = this.cord.slice(1 + f * (COLUMNS + 2), 2 + COLUMNS + f * (COLUMNS + 2))
      const pts = [...top],
        constraints = [],
        faces = [],
        uv = []
      const mid = pin(top[0].pos, top.at(-1).pos, 0.5)
      const height = laundry ? .84+(f%3)*.122 : Math.min(0.78, (a.distanceTo(b) / count) * 0.89)
      const join = (i, j, k = 1) => {
        let a = pts[i],
          b = pts[j]
        constraints.push([a, b, a.pos.distanceTo(b.pos), k])
      }
      for (let row = 0; row <= ROWS; row++)
        for (let col = 0; col <= COLUMNS; col++) {
          let u = col / COLUMNS,
            v = row / ROWS
          uv.push(u * (1 - v * taper) + taper * .5 * v, 1 - v)
          if (row === 0) continue
          let vtx = pin(top[col].pos, mid, v * taper)
          vtx.y -= height * v
          let i = pts.length,
            j = i - COLUMNS - 1
          pts.push(point(vtx))
          join(i, j)
          if (row > 1) join(i, j - COLUMNS - 1, 0.092)
          if (col) {
            join(i, i - 1)
            join(i, j - 1, 0.72)
            join(j, i - 1, 0.72)
            faces.push(j - 1, i - 1, j, j, i - 1, i)
          }
        }
      this.flags.push({ pts, constraints, faces, uv, top })
    }
    this.advance(0.66)
  }
  setCord() {
    const { a, b, time: t, phase: p } = this
    const sag = Math.min(1.28, a.distanceTo(b) * (this.laundry?.064:.135))
    for (let i = 0; i < this.cord.length; i++) {
      const t0 = i / (this.cord.length - 1),
        k = t0 * (1 - t0) * 4
      const r = this.cord[i].pos
      if (i === 0 || i === this.cord.length - 1) {
        r.copy(i === 0 ? a : b)
        continue
      }
      r.lerpVectors(a, b, t0)
      r.y -= k * (sag + 0.023 * Math.sin(t * 2.9 + p))
      r.z += k * (0.092 * Math.sin(t * 1.92 + p - t0 * 0.63) + 0.035 * Math.sin(t * 3.3 + p))
    }
  }
  advance(dt) {
    this.lag += dt
    while (this.lag >= H) {
      this.time += H
      this.lag -= H
      this.setCord()
      let f = 0
      for (const { pts, constraints } of this.flags) {
        for (let i = COLUMNS + 1; i < pts.length; i++) {
          let { pos, prev } = pts[i],
            x = pos.x,
            y = pos.y,
            z = pos.z
          let t = this.time - x * 0.21 + this.phase
          let gust = 4 + 5.6 * Math.sin(t * 2.29) + 2.2 * Math.sin(5.8 * t + y * 2.1)
          let flutter = Math.sin(12 * t + 5.8 * y + 0.55 * f) * 3.17
          pos.x += (x - prev.x) * 0.96 + H * H * (1.5 + gust * 0.22)
          pos.y += (y - prev.y) * 0.96 - H * H * (9.81 - flutter * 0.32)
          pos.z += (z - prev.z) * 0.97 + H * H * (gust + flutter)
          prev.set(x, y, z)
        }
        for (let k = 0; k < 5; k++) for (let c of constraints) constrain(c)
        const p=this.driver
        if(p){
          const radius=p.riding?.56:.29
          for(const {pos,fixed} of pts){
            if(fixed||pos.y<p.y||pos.y>p.y+(p.riding?1.6:.88))continue
            let u=pos.x-p.x,v=pos.z-p.z,d=Math.hypot(u,v)
            if(d<radius){
              const k=(radius-d)/Math.max(.003,d)
              pos.x+=u*k+p.vx*H*.46
              pos.z+=v*k+p.vz*H*.46
              pos.y+=(radius-d)*.18
            }
          }
        }
        f++
      }
    }
  }
}
