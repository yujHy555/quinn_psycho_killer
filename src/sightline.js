import { clamp, mix } from './sim.js'

// Use the rendered pose for both camera clearance and drawing. A segment and
// an oriented box can separate on a box axis or a segment/axis cross product.
// The signed gap lets the taxi fade continuously as a corner crosses the view.
export function taxiClearance(t, focus, camera) {
  const c = Math.cos(t.yaw),
    s = Math.sin(t.yaw)
  const dx = (camera.x - focus.x) * 0.5,
    dz = (camera.z - focus.z) * 0.5
  const mx = focus.x + dx - t.x,
    mz = focus.z + dz - t.z
  const x = mx * c + mz * s,
    z = mx * s - mz * c,
    y = (focus.y + camera.y) * 0.5 - 1.33
  const u = dx * c + dz * s,
    v = (camera.y - focus.y) * 0.5,
    w = dx * s - dz * c
  const a = 1.05,
    b = 1.14,
    d = 2.74
  let gap = Math.max(
    Math.abs(x) - a - Math.abs(u),
    Math.abs(y) - b - Math.abs(v),
    Math.abs(z) - d - Math.abs(w),
  )
  if (gap > 0.95) return 1
  function cross(x, y, u, v, a, b) {
    const len = Math.hypot(u, v)
    if (len > 1e-5)
      gap = Math.max(gap, (Math.abs(x * v - y * u) - a * Math.abs(v) - b * Math.abs(u)) / len)
  }
  cross(x, y, u, v, a, b)
  cross(y, z, v, w, b, d)
  cross(z, x, w, u, d, a)
  // A player on the roof should always see the supporting taxi.
  const t0 = clamp((gap + 0.04) / 0.85, 0, 1)
  const top = clamp((focus.y - 2.51) / 0.5, 0, 1)
  return mix(t0 * t0 * (3 - 2 * t0), 1, top * top * (3 - 2 * top))
}

export function taxiPose(car, blend, pose) {
  for (const key of ['x', 'z', 'yaw', 'wheel', 'roll']) {
    const prev = car[previous[key]]
    pose[key] = prev == null ? car[key] : mix(prev, car[key], blend)
  }
  return pose
}
const previous = { x: 'prevX', z: 'prevZ', yaw: 'prevYaw', wheel: 'prevWheel', roll: 'prevRoll' }

// Preserve the manually selected camera. Only Wide eases back as the bridge
// comes into view. The same curve runs in reverse on the return journey.
export function bridgePullback(zoom, z) {
  if (zoom !== 2) return 0
  const t = clamp((z - 125) / 60, 0, 1)
  return Math.min(0.1, 0.1 * t * t * (3 - 2 * t))
}
