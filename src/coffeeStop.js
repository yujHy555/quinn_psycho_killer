import { CubicBezierCurve, Vector2 } from 'three'
// The serving window sits on the north side of the eastbound pull-through.
export const ra = { front: -100.45, halfWidth: 8.25, lane: -98.56 }
export function coffeeStop(game, dt) {
  const p = game.p
  p.coffeeMessage = Math.max(0, (p.coffeeMessage || 0) - dt)
  const distance = Math.abs(p.x)
  if (distance > 7.4 || p.z > -94.5) p.served = false
  if (distance > 30 || p.z > -70) p.coffeeMessage = 0
  const hatch = p.riding && p.grounded && distance <= 1.67 && Math.abs(p.z - ra.lane) < 1.55
  p.order = hatch && !p.served && p.speed < 3.5 ? (p.order || 0) + dt : 0
  if (p.order < 0.3) return
  p.served = true
  p.coffeeMessage = 3.2
  p.boost = 1
  p.overheat = false
  game.send('coffee')
}
export function coffeeCue(p) {
  if (!p.riding) return ''
  if (p.coffeeMessage > 0) return 'Ra Coffee   ·   Nitro refilled'
  if (p.served || p.z > -95 || Math.abs(p.x) > 12) return ''
  if (p.order) return 'Ra Coffee   ·   Brewing…'
  return 'Ra Coffee   ·   Slow down at the window for nitro'
}

// A single continuous ribbon per edge. Its tangent at the far end matches
// the Jorissen shoulder, with a clear throat on both sides of the island.
export function coffeeEdges(side) {
  const point = (x, z) => new Vector2(side * x, z)
  const start = ra.lane - 1.3,
    inside = ra.lane + 1.3
  const inner = new CubicBezierCurve(
    point(8.4, inside),
    point(10.93, inside),
    point(11.48, -94.52),
    point(11.68, -93.06),
  )
  const outer = new CubicBezierCurve(
    point(8.4, start),
    point(14.72, start),
    point(13.66, -92.51),
    point(18.4, -92.51),
  )
  return [outer, inner].map((curve) => [point(0, curve.v0.y), ...curve.getPoints(32)])
}
