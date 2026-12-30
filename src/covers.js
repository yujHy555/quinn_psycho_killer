import { LatheGeometry, Vector2 } from 'three'

// The cross-section follows the casting pattern from the outside inward.
// Both the bevel and the gap below the lid are part of the same surface.
export function coverGeometry(radius, height) {
  const profile = [
    [256, 0],
    [256, height - 0.009],
    [250, height - 0.003],
    [239, height - 0.003],
    [236, height - 0.006],
    [235, height - 0.011],
    [231, height - 0.011],
    [230, height - 0.004],
    [226, height],
    [0, height],
  ]
  const body = new LatheGeometry(
    profile.map(([r, y]) => new Vector2((r * radius) / 256, y)),
    48,
  )
  const { position, uv } = body.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / (2 * radius), 0.5 - position.getZ(i) / (2 * radius))
  }
  return body
}
