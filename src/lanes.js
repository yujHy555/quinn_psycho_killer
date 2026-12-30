import { X, Z, viaduct, deckY, tangent, asphalt, within } from './layout.js'

// Each raised marker and its stripe are placed from one centre station.
// On both bridge tangents, measure along the deck instead of along world Z.
export function lanes(city) {
  const dashes = []
  for (const ew of [false, true]) {
    const edge = ew ? X : Z
    for (const lane of ew ? Z : X)
      for (let i = 0; i < 2; i++) {
        for (let station = edge[i] + 11; station < edge[i + 1] - 10; station += 5) {
          if (!ew && city.medians.some((t) => t.x === lane && Math.abs(t.z - station) < 12.83))
            continue
          const x = ew ? station : lane,
            z = ew ? lane : station
          if (city.ramps.some((r) => !r.base && within(r, x, z, 0.14))) continue
          dashes.push({
            x,
            z,
            y: asphalt(x, z) + 0.029,
            yaw: ew ? Math.PI / 2 : 0,
            ew,
            lane,
            station,
          })
        }
      }
  }
  // Invert arc length in small increments to keep five metres between studs.
  let last = 105,
    travelled = 0,
    next = 2
  for (let z = 105.25; z <= 469.5; z += 0.25) {
    const len = Math.hypot(0.25, viaduct(z) - viaduct(last), deckY(z) - deckY(last))
    if (travelled + len >= next && z < 468) {
      const station = last + (0.25 * (next - travelled)) / len
      dashes.push({
        x: viaduct(station),
        z: station,
        y: deckY(station) + 0.03,
        yaw: Math.atan(tangent(station)),
        bridge: true,
      })
      next += 5
    }
    last = z
    travelled += len
  }
  return dashes
}
