import { BufferGeometry, Float32BufferAttribute } from 'three'
import { asphalt, pits, pitRadius } from './layout.js'

// Split only the street triangles near damaged asphalt. Both triangles on a
// shared hypotenuse make the same decision and use the same midpoint. The
// margin keeps the coarser neighbours split all the way out to the seam.
export function roadbed(tile = 6.34) {
  const positions = [],
    colors = [],
    uv = [],
    indices = []
  const midpoints = new Map()
  function vertex(x, z) {
    const id = positions.length / 3
    positions.push(x, asphalt(x, z), z)
    uv.push(x / tile, z / tile)
    let value = 1,
      warm = 0
    for (const pit of pits) {
      const r = pitRadius(pit, x, z)
      if (r >= 1.19) continue
      // Exposed aggregate is warmer and coarser than the road. Keep its
      // occluded sides dark and feather the worn edge into intact asphalt.
      const chip = Math.sin(187.1 * x + 331.7 * z) * Math.cos(169.3 * z - 83.7 * x)
      const fade = Math.min(1, (1.19 - r) * 4.5)
      const wall = Math.exp(-(((r - 0.78) / 0.155) ** 2))
      warm = fade * (1 - wall * 0.6)
      value += fade * (-0.34 - 0.46 * wall + (0.36 + 0.32 * r) * chip)
    }
    colors.push(
      Math.max(0.09, value + 0.14 * warm),
      Math.max(0.08, value),
      Math.max(0.07, value - 0.15 * warm),
    )
    return id
  }
  function face(a, b, c) {
    const ax = positions[3 * a],
      az = positions[3 * a + 2]
    const bx = positions[3 * b],
      bz = positions[3 * b + 2]
    const x = (ax + bx) / 2,
      z = (az + bz) / 2
    const length = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2)
    if (length > 0.1) {
      for (const pit of pits) {
        const reach = 1.4 * (Math.max(pit.w, pit.d) + length)
        if ((x - pit.x) ** 2 + (z - pit.z) ** 2 > reach * reach) continue
        const key = Math.min(a, b) * 65536 + Math.max(a, b)
        let mid = midpoints.get(key)
        if (mid === undefined) {
          mid = vertex(x, z)
          midpoints.set(key, mid)
        }
        face(c, a, mid)
        face(b, c, mid)
        return
      }
    }
    indices.push(a, b, c)
  }
  const cols = 97,
    rows = 72
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) vertex(309 * (i / cols - 0.5), 227 * (j / rows - 0.5))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i,
        b = a + cols + 2
      face(a, b, a + 1)
      face(b, a, b - 1)
    }
  const slab = new BufferGeometry()
  slab.setIndex(indices)
  slab.setAttribute('position', new Float32BufferAttribute(positions, 3))
  slab.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  slab.setAttribute('color', new Float32BufferAttribute(colors, 3))
  slab.computeVertexNormals()
  return slab
}
