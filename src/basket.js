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
  // Rotate around the rider's centre of mass and return to the same axle line.
  const spin = p.skating ? p.spin || 0 : 0
  if (spin) {
    const pitch = cart.pitch || 0
    frame.position.y += 0.66 * (Math.cos(pitch) - Math.cos(pitch + spin))
    frame.position.z += 0.66 * (Math.sin(pitch) - Math.sin(pitch + spin))
  }
  frame.rotation.set(
    (cart.pitch || 0) + spin,
    -cart.yaw - twist,
    (cart.bank || 0) - twist * 0.38,
    'YXZ',
  )
}
export const matTop = 0.557
export const exhaust = (side, can) =>
  can ? [side * 0.53, 0.581, 0.747] : [side * 0.504, 0.426, 0.786]
