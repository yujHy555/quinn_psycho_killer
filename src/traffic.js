import { X, Z } from './layout.js'
import { damp, angle, clamp } from './sim.js'
// Signals on the same street have a slight progressive offset. Amber lasts
// 1.45 seconds. All directions see red before cross traffic is released.
export function light(t, i, j, ew) {
  const a = (t + i * 1.7 + j * 2.75 + (ew ? 0 : 10)) % 20
  return a < 7.8 ? 2 : a < 9.25 ? 1 : 0
}
function route(nodes) {
  const pts = nodes.map(([i, j]) => ({ x: X[i], z: Z[j], i, j }))
  const road = [],
    stops = []
  let length = 0
  function add(x, z, yaw) {
    let last = road.at(-1)
    if (last) length += Math.hypot(x - last.x, z - last.z)
    road.push({ x, z, s: length, yaw })
  }
  for (let k = 0; k < pts.length; k++) {
    const a = pts[(k + pts.length - 1) % pts.length],
      b = pts[k],
      c = pts[(k + 1) % pts.length],
      dx = Math.sign(b.x - a.x),
      dz = Math.sign(b.z - a.z),
      u = Math.sign(c.x - b.x),
      v = Math.sign(c.z - b.z)
    const turn = dx * v - u * dz,
      lane = 2.28,
      entry = 8.4,
      radius = entry + turn * lane
    const x = b.x + dz * lane - entry * dx,
      z = b.z - dx * lane - entry * dz
    const start = Math.atan2(dx, -dz)
    add(x, z, start)
    stops.push({ ...b, s: length - (12 - entry), ew: !!dx })
    if (!turn) {
      add(x + 2 * entry * dx, z + 2 * entry * dz, start)
      continue
    }
    // Integrate a continuous curvature profile. The steering wheel unwinds
    // before reaching the straight. Symmetry fixes both endpoint tangents.
    const count = 72
    const heading = (t) => (Math.PI / 2) * t - Math.sin(2 * Math.PI * t) * 0.25
    let span = 0
    for (let i = 0; i < count; i++) span += Math.cos(heading((i + 0.5) / count))
    let fwd = 0,
      out = 0
    for (let j = 1; j <= count; j++) {
      const mid = heading((j - 0.5) / count)
      fwd += (radius * Math.cos(mid)) / span
      out += (radius * Math.sin(mid)) / span
      add(x + dx * fwd + u * out, z + dz * fwd + v * out, start + turn * heading(j / count))
    }
  }
  add(road[0].x, road[0].z, road[0].yaw)
  function sample(s) {
    s = (s + length) % length
    let lo = 0,
      hi = road.length - 1
    while (hi - lo > 1) {
      let m = (hi + lo) >> 1
      if (road[m].s <= s) lo = m
      else hi = m
    }
    const a = road[lo],
      b = road[hi],
      f = (s - a.s) / (b.s - a.s)
    return {
      x: a.x + (b.x - a.x) * f,
      z: a.z + (b.z - a.z) * f,
      yaw: a.yaw + f * angle(b.yaw - a.yaw),
    }
  }
  return { sample, length, stops }
}
const circuits = [
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [2, 2],
    [1, 2],
    [0, 2],
    [0, 1],
  ],
  [
    [1, 1],
    [1, 0],
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
  ],
  [
    [2, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [2, 2],
    [2, 1],
  ],
  [
    [0, 1],
    [1, 1],
    [2, 1],
    [2, 2],
    [1, 2],
    [0, 2],
  ],
].map(route)
export function fleet() {
  return circuits.map((path, k) => {
    const s = [23, 63, 34, 94][k]
    return {
      kind: 'taxi',
      type: 'metal',
      ...path.sample(s),
      s,
      k,
      path,
      speed: 6,
      shift: 0,
      roll: 0,
      wheel: 0,
      brake: false,
      y: 0,
    }
  })
}
export function traffic(game, dt) {
  const { taxis, p, time } = game
  for (let car of taxis) {
    car.prevX = car.x
    car.prevZ = car.z
    car.prevYaw = car.yaw
    car.prevWheel = car.wheel
    car.prevRoll = car.roll
    const { s, k, path, speed } = car
    const a = path.sample(s),
      aim = path.sample(s + 5)
    let pace = 12 + k * 0.8,
      shift = 0,
      target = Infinity
    for (let stop of path.stops) {
      const d = (stop.s - s + path.length) % path.length
      if (d > 24) continue
      const phase = light(time, stop.i, stop.j, stop.ew)
      const rush = (Math.floor(time / 20) + k + stop.i * 3 + stop.j * 7) % 13 === 0
      if (!rush && (phase === 0 || (phase === 1 && d > speed * 0.62)))
        pace = Math.min(pace, Math.sqrt(11 * Math.max(0, d - 0.25)))
    }
    const dx = Math.sin(a.yaw),
      dz = -Math.cos(a.yaw)
    // Brake on the approach according to remaining distance and corner
    // curvature. Tight left turns need less speed than sweeping rights.
    let prev = a
    for (let d = 5; d <= 25; d += 5) {
      const ahead = d === 5 ? aim : path.sample(s + d)
      const curvature = Math.abs(angle(ahead.yaw - prev.yaw)) / 5
      if (curvature > 0.018)
        pace = Math.min(pace, Math.sqrt(4.8 / curvature + 8.6 * Math.max(0, d - 8)))
      prev = ahead
    }
    function avoid(o, w, vehicle = false) {
      const x = o.x - a.x,
        z = o.z - a.z,
        f = x * dx + z * dz,
        l = -x * dz + z * dx
      if (f < (vehicle ? 0 : -4) || f > 25 || Math.abs(l) > w + 1.28) return
      if (
        o === p &&
        f > 1.4 &&
        f < 11 &&
        Math.abs(l - car.shift) < 1.53 &&
        time > (car.nextHorn || 0)
      ) {
        game.send('taxiHorn', 1 - f * 0.053)
        car.nextHorn = time + 6
      }
      if (vehicle) {
        if (
          f < 10 &&
          Math.abs(l - car.shift) < 2 &&
          (o === p || Math.abs(angle(o.yaw - a.yaw)) < 0.8 || o.k < k)
        )
          pace = Math.min(pace, Math.max(0, (f - (o === p ? 3.3 : 5.6)) * 1.35))
        return
      }
      if (f < target) {
        shift = clamp(l + (l < -0.2 ? 1 : -1) * (w + 1.6), -2.43, 3.86)
        target = f
      }
    }
    for (let r of game.city.ramps)
      if (!r.base) avoid(r, (Math.abs(dz) * r.w) / 2 + (Math.abs(dx) * r.d) / 2)
    for (let o of game.city.objects) if (o.y < 1.6) avoid(o, 0.51)
    for (let c of game.city.carts) if (c !== game.active && c.y < 1) avoid(c, 0.62)
    if (p.y < 1.95) avoid(p, 0.6, true)
    for (let other of taxis) if (other !== car) avoid(other, 1.12, true)
    // Keep left through the island tapers. Suppress passing while the
    // wheelbase straddles an approach, then steer around the next ramp.
    for (const island of game.city.medians) {
      if (Math.abs(a.x - island.x) < 5.8 && Math.abs(a.z - island.z) < 29)
        pace = Math.min(pace, 8.7)
      if (Math.abs(a.x - island.x) > 5.8 || Math.abs(a.z - island.z) > 19) continue
      const t = clamp((Math.abs(a.z - island.z) - 10) / 9, 0, 1)
      shift = Math.min(shift, 0.04 + 3.7 * t * t * (3 - 2 * t))
    }
    car.brake = pace < speed - 1.6 || pace < 0.35
    car.speed = clamp(pace, speed - 8 * dt, speed + 3.7 * dt)
    car.s = (s + car.speed * dt) % path.length
    const b = path.sample(car.s)
    const travel = car.speed * dt
    // Limit lateral acceleration in distance space, so the van never
    // pivots on the spot when an obstruction moves in or out of range.
    const desired = clamp((shift - car.shift) * 0.42, -0.47, 0.47)
    car.lateral = damp(car.lateral || 0, desired, 1.35, travel)
    const offset = car.shift + travel * car.lateral
    const steer = Math.atan(car.lateral) * 0.56
    car.shift = offset
    car.x = b.x + offset * Math.cos(b.yaw)
    car.z = b.z + offset * Math.sin(b.yaw)
    car.vx = (car.x - car.prevX) / dt
    car.vz = (car.z - car.prevZ) / dt
    car.wheel += (car.speed * dt) / 0.36
    car.roll = damp(car.roll, clamp(angle(b.yaw + steer - car.yaw) * 0.25, -0.053, 0.053), 7, dt)
    const turn = clamp(angle(b.yaw + steer - car.yaw) * 9, -1.32, 1.32)
    car.yawRate = clamp(
      damp(car.yawRate || 0, turn, 19, dt),
      (car.yawRate || 0) - 6 * dt,
      (car.yawRate || 0) + 6 * dt,
    )
    car.yaw += car.yawRate * dt
  }
}
