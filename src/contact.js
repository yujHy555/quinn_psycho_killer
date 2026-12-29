import { deckHeight, east, launch } from './layout.js'
// Resolve circles along the body against posts and rectangular obstacles.
// Normal impulses stop inward motion. Tangential velocity survives to allow sliding.
function project(p, x, z, radius, r, game) {
  let dx = x - r.x,
    dz = z - r.z
  if (Math.abs(dx) > r.w * 0.5 + radius || Math.abs(dz) > r.d * 0.5 + radius) return
  let min = radius
  if (r.round) min += r.w * 0.5
  else {
    dx -= Math.min(r.w * 0.5, Math.max(-r.w * 0.5, dx))
    dz -= Math.min(r.d * 0.5, Math.max(-r.d * 0.5, dz))
  }
  const distance = Math.hypot(dx, dz)
  if (distance >= min || distance < 1e-6) return
  const nx = dx / distance,
    nz = dz / distance
  p.x += nx * (min - distance)
  p.z += nz * (min - distance)
  const approach = p.vx * nx + p.vz * nz
  if (approach < 0) {
    p.vx -= nx * approach
    p.vz -= nz * approach
    if (approach < -2.7 && game.time > p.bumpUntil) {
      p.bumpUntil = game.time + 0.38
      p.bump = 0.155
      game.send('impact', r.type)
    }
    if (p.riding && approach < -0.6) p.drive *= 0.61
  }
}
export function resolveContacts(game) {
  const p = game.p,
    dx = Math.sin(p.yaw),
    dz = -Math.cos(p.yaw)
  const radius = p.riding ? 0.599 : 0.268,
    front = p.riding ? 0.5 : 0.361,
    back = p.riding ? 0.53 : 0.254
  const top = p.y + (p.riding ? 2.28 : p.sneak ? 0.69 : 1.04)
  function resolve(r) {
    if (
      r.body ||
      p.y >= r.y - 0.018 ||
      top <= r.base ||
      Math.abs(p.z - r.z) > r.d * 0.5 + 1.3 ||
      Math.abs(p.x - r.x) > r.w * 0.5 + 1.3
    )
      return
    if (r.kind === 'foot' && !p.riding) return
    if (r.kind === 'deck') {
      const h = deckHeight(r, p.z)
      if (h - p.y < 0.29 || top < h - 0.22) return
    }
    project(p, p.x + dx * front, p.z + dz * front, radius, r, game)
    project(p, p.x, p.z, radius, r, game)
    project(p, p.x - dx * back, p.z - dz * back, radius, r, game)
  }
  for (const r of game.props) resolve(r)
  for (const r of game.fixtures) resolve(r)
  for (const r of game.decks) resolve(r)
  if (game.boss.hp) {
    resolve({ ...game.portal, y: 6, base: 1.25, w: 4.1, d: 0.52, type: 'metal' })
    resolve({
      x: game.boss.x,
      z: game.boss.z,
      y: 4.65,
      base: 1.7,
      w: 1.7,
      d: 1.7,
      round: true,
      type: 'metal',
    })
  }
  if (game.id) return
  if (!p.riding && p.y < game.cart.y + 2.26 && top > game.cart.y) {
    const c = game.cart
    for (const d of [-0.48, 0.04, 0.49]) {
      const r = {
        round: true,
        x: c.x + Math.sin(c.yaw) * d,
        z: c.z - Math.cos(c.yaw) * d,
        w: 1.1,
        d: 1.1,
        base: c.y,
        y: c.y + 2.27,
        type: 'metal',
      }
      resolve(r)
    }
  }
  // Continuous ropes between individual stanchions protect the narrow high route.
  if (p.z < -5.88 && p.z > -19.93 && Math.abs(p.x - east) < 1.21) {
    const deck = game.decks.find((r) => r.x === east && Math.abs(r.z - p.z) < r.d * 0.5 + 0.02)
    if (deck && Math.abs(p.y - deckHeight(deck, p.z) - 0.25) < 0.69) {
      const limit = Math.max(0.24, deck.w * 0.5 - radius - 0.19 - 0.24 * Math.abs(dx))
      if (Math.abs(p.x - east) > limit && p.vx * (p.x - east) > 0) p.vx = 0
      p.x = Math.min(east + limit, Math.max(east - limit, p.x))
    }
  }
  // The far mouth is an exit, never an unguarded return into the void.
  if (
    Math.abs(p.x - launch.x) < 1.5 &&
    p.z >= launch.exit - 0.1 &&
    p.z < launch.exit + 2.2 &&
    p.vz > 0
  ) {
    p.z = launch.exit - 0.1
    p.vz = 0
  }
}
