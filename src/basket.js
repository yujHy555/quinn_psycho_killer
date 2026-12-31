import { level } from './leap.js'
import { Quaternion, Vector3 } from 'three'
const right = new Vector3(1, 0, 0)
const up = new Vector3(0, 1, 0)
const back = new Vector3(0, 0, 1)
const rotation = new Quaternion()
const offset = new Vector3()

// Turn around the normal to the plywood, then flip about the cart's axle.
// A world-space yaw would put the wheels on the wrong side of the wall.
export function skateRotation(q, p) {
  // Flatten the cart under the cat during a leap, around the same
  // balance point as a flip. The wheels return to the wall tangent.
  q.setFromAxisAngle(right, p.pitch * (1 - level(p.leap || 0))).multiply(
    rotation.setFromAxisAngle(up, -p.yaw),
  )
  if (p.spin) q.multiply(rotation.setFromAxisAngle(right, p.spin))
  if (p.bank) q.multiply(rotation.setFromAxisAngle(back, p.bank))
  return q
}

// One local transform for the chassis, rider, trim and both exhaust outlets.
export function chassis(frame, cart, player, scaled = true) {
  const p = player
  const pulse = p.riding ? Math.sin((Math.PI * p.land) / 0.15) * p.impact : 0
  const stretch = p.riding && !p.grounded ? 0.032 * Math.min(1, Math.abs(p.vy) * 0.115) : 0
  const width = 1 + pulse * 0.062 - stretch * 0.45
  frame.scale.set(
    width * (scaled ? 0.55 : 1),
    (1 - pulse * 0.103 + stretch) * (scaled ? 0.5 : 1),
    width * (scaled ? 0.55 : 1),
  )
  frame.position.set(cart.x, cart.y + (cart.heave || 0), cart.z)
  const twist = p.riding ? p.twist || 0 : 0
  if (p.skating) {
    skateRotation(frame.quaternion, p)
    // Keep the centre of mass fixed through a somersault.
    if (p.spin || p.leap) {
      frame.position.y += 0.66 * Math.cos(p.pitch)
      frame.position.z += 0.66 * Math.sin(p.pitch)
      frame.position.addScaledVector(offset.copy(up).applyQuaternion(frame.quaternion), -0.66)
    }
    return
  }
  frame.rotation.set(cart.pitch || 0, -cart.yaw - twist, (cart.bank || 0) - twist * 0.38, 'YXZ')
}
export const matTop = 0.557
export const exhaust = (side, can) =>
  can ? [side * 0.53, 0.581, 0.747] : [side * 0.504, 0.426, 0.786]
