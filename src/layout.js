import { footways } from './footways.js'
import { ra } from './coffeeStop.js'
import { hillY, slope, yaleLift } from './hill.js'
// Local metres. De Korte & De Beer is (0,0). See docs/streets.json for
// measured offsets. Dual carriageways use the midpoint of both lanes.
export const X = [-122, 0, 117],
  Z = [-87, 0, 90]
export const columns = ['Bertha St', 'De Beer St', 'Melle St'],
  rows = ['Jorissen St', 'De Korte St', 'Juta St']
export const square = { x: 58.5, z: 45 }
// Game-designed S-bend. Match both original road tangents at the endpoints.
// The road drops relative to the city grade, then levels out above the yard.
export const yardDrop = 10.8
export function deckY(z) {
  if (z <= 114) return 0
  if (z >= 236.5) return -yardDrop
  const t = (z - 114) / 122.5
  return -yardDrop * t * t * (3 - 2 * t)
}
export function grade(z) {
  if (z < -113) return slope(z)
  if (z <= 114 || z >= 236.5) return 0
  const t = (z - 114) / 122.5
  return (-6 * yardDrop * t * (1 - t)) / 122.5
}
export function viaduct(z) {
  if (z >= 236.5) return -114.49 + ((z - 236.5) * 26.55) / 232.02
  const x = -122 + (Math.max(0, z - 90) * 7.51) / 146.5
  if (z <= 110) return x
  const t = (z - 110) / 126.5
  const end = (26.55 / 232.02 - 7.51 / 146.5) * 126.5
  return x + end * t * t * (t - 1) + 8.2 * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t) ** 2
}
export const tangent = (z) => (viaduct(z + 0.05) - viaduct(z - 0.05)) / 0.1
export function street(x, z) {
  if (Math.abs(x) < 8.25 && z < -96 && z >= -100) return 'Ra Coffee'
  if (z <= -528) return 'Empire Rd'
  if (z < -100)
    return z < -236 && z > -315 ? (x > -112 ? 'Summit Park' : 'Wits University') : 'Yale Rd'
  if (z > 103) return z >= 236 ? 'Nelson Mandela Bridge' : 'Bertha St'
  let best = Infinity,
    name
  for (let i = 0; i < 3; i++) {
    if (Math.abs(X[i] - x) < best) {
      best = Math.abs(X[i] - x)
      name = columns[i]
    }
    if (Math.abs(Z[i] - z) < best) {
      best = Math.abs(Z[i] - z)
      name = rows[i]
    }
  }
  return name
}
export const pits = [
  { x: 1.38, z: -32, w: 1.06, d: 0.81, depth: 0.154 },
  { x: -28, z: 1.6, w: 1.19, d: 0.85, depth: 0.171 },
]
// The same chipped outline drives tyre contact, road height and colour.
// Reject distant wheel samples before doing any trigonometry.
export function pitRadius(pit, x, z) {
  const u = (x - pit.x) / pit.w,
    v = (z - pit.z) / pit.d
  const r2 = u * u + v * v
  if (r2 > 2.25) return Infinity
  const angle = Math.atan2(v, u)
  return (
    Math.sqrt(r2) /
    (1 +
      0.094 * Math.sin(3 * angle + pit.x) +
      0.063 * Math.cos(7 * angle + pit.z) +
      0.043 * Math.sin(13 * angle + x))
  )
}
// Least-squares grade over the sampled neighbourhood, in metres per metre.
export const slopeX = 0.04738,
  slopeZ = -0.02862
export const elevation = (x, z) => slopeX * x + slopeZ * z
// Offset the local eastward incline so the tracks run level.
export const railOffset = (x) => slopeX * (viaduct(316) - x)
export const ballastY = (x) => -13.99 + railOffset(x)
export const roughness = (x, z) =>
  Math.min(
    1,
    Math.max(0, Math.min(z > 95 ? 113 - z : 95, Math.abs(x - 53) - 34, Math.abs(x + 55) - 11) / 7),
  )
export function asphalt(x, z) {
  if (z <= -113.5) return hillY(z) + yaleLift(x, z)
  if (z >= 105) return deckY(z)
  let h =
    0.009 * Math.sin(2.3 * x + z) * Math.sin(2.24 * z - x) + 0.006 * Math.sin(4.2 * x + 3.7 * z)
  for (let a of pits) {
    const r = pitRadius(a, x, z)
    if (r < 1) {
      const lip = Math.min(1, (1 - r) / 0.48)
      h -= a.depth * (1 - 0.28 * r * r) * lip * lip * (3 - 2 * lip)
    }
  }
  return h * roughness(x, z)
}
export const atRamp = (r, x, z) => ((x - r.x) * r.dx + (z - r.z) * r.dz) / r.len + 0.5
export function surface(r, x, z) {
  if (r.kind === 'ramp') {
    let u = Math.min(1, Math.max(0, atRamp(r, x, z)))
    return r.base + r.rise * (0.37 * u + 0.63 * u * u)
  }
  if (r.kind === 'stairs') return r.base + r.rise * Math.min(1, Math.max(0, (x - r.x) / r.w + 0.5))
  if (r.kind === 'bridge') return r.at(z)
  return r.top
}
export const within = (a, x, z, edge = 0) =>
  a.round
    ? Math.hypot(
        Math.max(0, Math.abs(x - a.x) - a.w / 2 + a.round),
        Math.max(0, Math.abs(z - a.z) - a.d / 2 + a.round),
      ) <=
      a.round + edge
    : a.radius
      ? (a.x - x) ** 2 + (a.z - z) ** 2 <= (a.radius + edge) ** 2
      : Math.abs(x - a.x) <= a.w * 0.5 + edge && Math.abs(z - a.z) <= a.d * 0.5 + edge

export function district() {
  const solids = [],
    blocks = [],
    buildings = [],
    props = [],
    ramps = [],
    objects = [],
    items = [],
    lines = [],
    robots = [],
    spans = [],
    carts = []
  function solid(kind, x, z, w, d, base, top, type = 'tile', extra = {}) {
    let o = { kind, x, z, w, d, base, top, type, ...extra }
    solids.push(o)
    return o
  }
  const prop = (...args) => {
    let o = solid(...args)
    if (o.kind === 'benchSeat') {
      o.d = 0.58
      o.top = o.base + 0.5115
      solid('backrest', o.x, o.z - 0.247 * o.sign, 2.16, 0.088, o.top, o.base + 0.969, 'wood')
    }
    props.push(o)
    return o
  }
  const cover = (x, z, floor = 0) => {
    const radius = 0.51
    return prop('cover', x, z, 2 * radius, 2 * radius, floor - 0.01, floor + 0.017, 'metal', {
      radius,
    })
  }
  const fish = (x, z, y = 0.85) => items.push({ x, z, y, taken: false })
  const parked = (x, z, y, yaw) => carts.push({ x, z, y, yaw })
  const loose = (kind, x, z, y = 0.15, extra = {}) => objects.push({ kind, x, z, y, ...extra })
  const ramp = (x, z, dx, dz, len = 6, rise = 1.8, base = 0, width = 3.45) => {
    const r = solid('ramp', x, z, dx ? len : width, dz ? len : width, base, base + rise, 'wood', {
      len,
      rise,
      dx,
      dz,
      width,
    })
    ramps.push(r)
    return r
  }
  const south = 90,
    north = -87
  parked(-104, -2, 0, Math.PI / 2)
  // Each wing has independently traversable AC ledges, balconies and roof.
  function wing(x, z, w, d, sign, h, style) {
    const office = style === 5
    const b = solid('house', x, z, w, d, 0, h, 'tile', { sign, style, office })
    buildings.push(b)
    const front = z + sign * d * 0.5
    const escape = (b.escape =
      sign === 1 && Math.abs(x + 73.825) < 0.2 && Math.abs(front + 9.7) < 0.2)
    if (escape) {
      // A continuous walking plane over each flight avoids step-by-step camera impacts.
      for (let j = 0; j < 4; j++) {
        const a = x - 10.7 + j * 5.24,
          y = 0.15 + 3.3 * j,
          zz = front + 2.28
        prop('stairs', a + 1.95, zz, 3.9, 2.06, y, y + 3.3, 'metal', { rise: 3.3 })
        prop('landing', a + 4.57, zz, 1.34, 2.06, y + 3.13, y + 3.3, 'metal', { end: j === 3 })
        for (let dir of [-1, 1]) {
          if (dir === -1 && j === 3) continue
          solid(
            'rail',
            a + 4.57 - (j === 3 ? 0.016 : 0),
            zz + dir * 0.96,
            1.34 - (j === 3 ? 0.032 : 0),
            0.067,
            y + 3.3,
            y + 4.25,
            'metal',
          )
        }
        if (j === 3) {
          prop('roofdeck', a + 4.57, front + 0.675, 1.34, 1.15, h - 0.17, h, 'metal')
          prop('endstop', a + 5.24, front + 1.68, 0.064, 3.11, h, h + 0.97, 'metal')
        }
        for (const dir of [-1, 1])
          prop('strut', a + 4.5, zz + dir * 0.94, 0.093, 0.093, 0.15, y + 3.13, 'metal')
        for (let i = 0; i < 18; i++) {
          const u = (i + 0.5) / 18
          for (let dir of [-1, 1])
            solid(
              'rail',
              a + 3.9 * u,
              zz + dir * 0.96,
              3.9 / 18,
              0.068,
              y + u * 3.3 - 0.03,
              y + u * 3.3 + 0.95,
              'metal',
            )
        }
      }
      prop('roofsign', x - 11.92, front + 3.4, 0.13, 0.13, 0.15, 2.76, 'metal')
    } else if (!office) {
      for (let floor = 0; floor < Math.round(h / 3.3); floor++) {
        const y = floor * 3.3 + 0.15
        prop('ac', x - sign * 3.28, front + sign * 0.36, 1.14, 0.72, y + 0.98, y + 1.55, 'metal', {
          sign,
          white: (floor + style) % 2 === 0,
        })
        if (y + 3.31 < h) {
          prop('balcony', x, front + sign * 0.86, 3.95, 1.72, y + 3.08, y + 3.3, 'metal', { sign })
          solid('rail', x, front + sign * 1.69, 3.95, 0.055, y + 3.3, y + 4.27, 'metal')
          for (let r of [-1, 1])
            solid('rail', x + r * 1.94, front + sign * 0.86, 0.07, 1.69, y + 3.3, y + 4.27, 'metal')
        }
      }
      if (w > 18)
        for (const bay of shopfronts(b)) {
          if (Math.abs(bay.x) < 2 || (bay.x > 0 && bay.i === 0 && bay.ww < 4)) continue
          prop(
            'awning',
            x + sign * bay.x,
            front + sign * 0.835,
            bay.ww - 0.12,
            1.22,
            2.31,
            2.81,
            'tile',
            { sign, style: (style + (bay.x > 0 ? 1 : 0)) % 3 },
          )
        }
    }
    if (style % 2 === 0)
      prop('dish', x + w * 0.27, z + sign * 2.59, 1.16, 1.01, h, h + 1.68, 'metal', { sign })
    const tx = x + w * 0.29,
      tz = z - sign * d * 0.29
    prop('tank', tx, tz, 2.02, 2.02, h, h + 2.35, 'metal', { radius: 1.01 })
    prop('cooler', x - w * 0.31, tz, 2.34, 1.36, h, h + 1.18, 'metal')
    return b
  }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      let west = X[i] + 6.1,
        east = X[i + 1] - 6.1,
        n = Z[j] + 6.1,
        s = Z[j + 1] - 6.1
      const block = solid(
        'walk',
        (west + east) * 0.5,
        (n + s) * 0.5,
        east - west,
        s - n,
        -0.2,
        0.15,
        'tile',
        { park: i * j === 1, round: 2.1 },
      )
      blocks.push(block)
      if (block.park) continue
      const pitch = (block.w - 7.2) / 4
      for (let sign of [1, -1]) {
        const z = sign > 0 ? s - 14.6 : n + 14.6
        for (let k = 0; k < 4; k++) {
          // Retain the centres of paired takeoffs and the ends of the footbridges.
          const row = 2 * (i + 2 * j) + (sign < 0 ? 1 : 0)
          const floors = [
            [5, 4, 4, 8],
            [3, 4, 6, 4],
            [8, 4, 3, 6],
            [6, 4, 4, 9],
            [3, 4, 6, 7],
            [7, 4, 4, 3],
          ][row][k]
          const inset = [
            [5.65, 2.5, 6.4, 4.4],
            [6.5, 4.7, 4.2, 5.2],
            [3.2, 6.2, 4.5, 6.1],
            [5.2, 5.4, 7.5, 4.6],
            [6.3, 3.5, 6.8, 3.8],
            [6.8, 4.7, 5.2, 6.7],
          ][row][k]
          const x = west + 3.6 + (k + 0.5) * pitch,
            w = pitch - inset,
            h = 0.15 + 3.3 * floors
          const style = floors >= 7 ? 5 : (k + i + 2 * j + (sign === 1 ? 0 : 2)) % 5
          // Recess selected outer wings to make space for corner terraces.
          const setback = k === 3 ? 2.4 + (row % 3) : k === 0 && row > 0 ? 1.72 : 0
          const b = wing(x, z - sign * setback * 0.5, w, 22 - setback, sign, h, style)
          if (k === 2) {
            const alley = x - pitch * 0.5
            for (const dz of [-6, 3, 9]) fish(alley, z + dz)
          }
          if ((b.z === -20.7 && b.x < -88) || (b.z === 20.7 && b.x > -60 && b.x < -38))
            solid('ad', x + sign * 5.9, z + sign * 11.327, 5.55, 0.33, 3.925, 6.695, 'metal')

          if (k === 1 || k === 2) {
            fish(x, z + sign * 6, h + 0.91)
            if (!b.escape) fish(x, z + sign * 11.9, h - 2.55)
            if (k === 1) {
              parked(x, z + sign * 2, h, sign > 0 ? Math.PI : 0)
              lines.push({ x, z: z - sign * 4, y: h })
              for (let u of [-3, 3])
                prop('pin', x + u, z - sign * 4, 0.12, 0.12, h, h + 2.38, 'metal', { radius: 0.06 })
            }
            if (k === 2) {
              ramp(x, z + sign * 7.95, 0, sign, 5.9, 1.85, h)
              fish(x, z + sign * 13.4, h + 3.75)
            }
          }
          if (k % 2 === 0) {
            loose('bin', x + sign * 3.28, b.z + sign * (b.d * 0.5 + 1.32), 0.15, { sign })
            if (k === 0) loose('box', x + sign * 2.35, b.z + sign * (b.d * 0.5 + 1.51))
            loose('tyre', x + 5.2, z - sign * 4, h)
          }
        }
      }
      for (let a of [-1, 1]) {
        const x = block.x + a * (block.w * 0.5 - 11.6),
          z = block.z
        wing(x, z, 16, 14, a, 0.15 + 3.3 * (a === 1 ? 3 + i : 5 + j), 3)
        fish(x - a * 14, z)
      }
      // Across the central alley, away from the roof jumps.
      spans.push({ x: west + 3.6 + 1.5 * pitch, z: block.z, d: block.d - 51.2, h: 13.35 })
      prop('lamp', west + 1.35, block.z, 0.28, 0.28, 0.15, 7, 'metal', { radius: 0.14, sign: -1 })
      prop('lamp', east - 1.35, block.z, 0.28, 0.28, 0.15, 7, 'metal', { radius: 0.14, sign: 1 })
    }
  footways(solid, prop)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const x = X[i],
        z = Z[j]
      for (let s of [-1, 1])
        for (let t of [-1, 1]) {
          let border = i + s * 0.5 < 0 || i + s * 0.5 > 2 || j + t * 0.5 < 0 || j + t * 0.5 > 2
          // A higher street-name bracket clears the commercial fascia
          // when looking across the carriageway from the playable side.
          const lift = border ? 0.91 : 0.48
          const onCycleWalk = i === 0 && s < 0 && Math.abs(z + t * 8.14) < 83
          const postX = x + s * (onCycleWalk ? 9.78 : 8.14)
          solid('signpost', postX, z + t * 8.14, 0.13, 0.13, 0.15, 0.15 + 3.54 + lift, 'metal', {
            radius: 0.066,
          })
          solid(
            'blade',
            postX + s * 1.02,
            z + t * 8.14,
            1.88,
            0.062,
            0.15 + lift + 2.57,
            0.15 + lift + 3.0,
            'metal',
          )
          solid(
            'blade',
            postX,
            z + t * 9.16,
            0.062,
            1.88,
            0.15 + lift + 3.055,
            0.15 + lift + 3.475,
            'metal',
          )
          robots.push(
            prop(
              'robot',
              x + s * (onCycleWalk ? 6.32 : 6.85),
              z + t * 6.85,
              0.27,
              0.27,
              0.15,
              3.79,
              'metal',
              { s, t, i, j, lift, postX, radius: 0.145 },
            ),
          )
        }
    }
  for (let i of [0, 1, 2]) {
    for (let seg of [0, 1]) {
      const x = (X[seg] + X[seg + 1]) / 2,
        z = Z[i]
      for (let s of [-1, 1]) {
        prop(
          'lamp',
          i === 1 && seg === 0 && s < 0 ? -88.82 : x + s * 12.55,
          z + s * 6.59,
          0.28,
          0.28,
          0.15,
          7,
          'metal',
          { radius: 0.14, sign: s, across: true },
        )
      }
      loose('cone', x + 12, z + 4.92, 0)
      loose('divider', x + 16, z + 4.85, 0)
      loose('tyre', x + 14, z + 4.78, 0)
      cover(x - 8, z + (i === 2 && seg === 1 ? -3 : 3))
      if (i !== 1 || seg !== 0) for (let k of [-37, -16, 18, 34]) fish(x + k, z + (seg ? 2 : -2))
      for (let k of [-24, 0, 25]) fish(X[i] + (seg ? 2 : -2), (Z[seg] + Z[seg + 1]) / 2 + k)
    }
  }
  // An off-centre launch lane, an open return lane and two successive street gaps.
  for (let [x, z] of [
    [-98, -2],
    [-90, -1.36],
    [-82, -1.68],
    [-76, -2],
  ])
    fish(x, z)
  for (let [x, z] of [
    [-96, 4.88],
    [-93.92, 4.88],
    [-88, -4.99],
  ])
    loose('divider', x, z, 0)
  for (let [x, z, bloom] of [
    [-90, 7.02, true],
    [-59.7, -7.13, false],
  ])
    prop('tree', x, z, 0.48, 0.48, 0.15, 5.4, 'wood', { radius: 0.245, bloom })
  for (let [x, z] of [
    [-106.26, -8.02],
    [-92.51, -8.21],
    [-42, 7.72],
  ])
    prop('benchSeat', x, z, 2.18, 0.7, 0.15, 1.12, 'wood', { sign: z > 0 ? -1 : 1 })

  ramp(-70, -2, 1, 0, 6.6, 1.65)
  for (let [x, y] of [
    [-70, 1.4],
    [-66, 2.7],
    [-60, 4.4],
    [-52, 4.4],
    [-44, 2.9],
    [-28, 0.9],
    [-16, 0.9],
  ])
    fish(x, -2, y)
  for (let s of [-1, 1]) loose('cone', -73, -2 + s * 2.25, 0)
  ramp(117, 38, 0, -1, 6, 1.65)
  ramp(2, -23, 0, -1, 5.2, 1.34)
  ramp(-36, 1.65, 1, 0, 5.5, 1.2)
  ramp(-53, -84.9, -1, 0)
  ramp(47, 92, -1, 0, 7, 2.25)
  ramp(-124, 63, 0, 1, 7, 2)
  for (let z = 128; z < 462; z += 17) fish(viaduct(z) + 2, z, deckY(z) + 0.85)
  parked(-116.26, 110, 0.01, Math.PI)
  // Low detour barriers at the limits of the playable roads.
  const gate = (x, z, ew, length = 14) =>
    prop('barrier', x, z, ew ? 0.72 : length, ew ? length : 0.72, deckY(z), deckY(z) + 1.12)
  gate(130.45, 1.5, true, 204)
  // Continue the non-movable perimeter along the shop edge with an
  // open railing. Keep both crossing approaches clear of bollards.
  gate(-135.45, -92.25, true, 16.5)
  gate(-135.45, 94.5, true, 18)
  solid('footRail', -135.45, 0.75, 0.54, 169.5, 0, 1.143, 'metal')
  solid('cycleWalk', -133.47, 0.75, 4.86, 169.5, -0.042, 0.15, 'tile')
  solid('cycleBed', -129.94, 0.75, 2.2, 166.5, -0.0045, 0.0245, 'asphalt')
  for (const z of [-72, -54, -36, -18, 18, 36, 54, 72])
    solid('separator', -128.27, z, 0.53, 11.6, 0, 0.14, 'tile')
  for (const z of [-66, -26, 26, 66]) {
    prop('lamp', -131.77, z, 0.28, 0.28, 0.15, 7, 'metal', { radius: 0.14, sign: 1 })
    for (let j = 0; j < 3; j++)
      solid('bikeRack', -132, z + 2 + j * 0.9, 0.86, 0.07, 0.15, 1, 'metal')
  }
  gate(-133.25, -100.45, false, 3.5)
  gate((-112.5 - ra.halfWidth) / 2, ra.front, false, 112.5 - ra.halfWidth)
  gate((130 + ra.halfWidth) / 2, ra.front, false, 130 - ra.halfWidth)
  solid('house', 0, ra.front - 8.25, ra.halfWidth * 2, 16.5, 0, 14.4)
  gate(8.29, 103.45, false, 243.58)
  gate(-132.265, 103.45, false, 5.63)

  gate(viaduct(468.42), 468.42, false, 16)
  return {
    loose,
    cover,
    buildings,
    blocks,
    solids,
    objects,
    ramps,
    props,
    items,
    carts,
    robots,
    spans,
    lines,
    solid,
    prop,
    fish,
    parked,
    ramp,
  }
}

// The first flight needs a continuous display window beneath it. One wider
// shop puts the entrance past the low steps and clear of the landing posts.
export function shopfronts(b) {
  const { w } = b,
    under = !b.office && !b.escape
  const bays = []
  const windows = under
    ? [
        [-w / 2 + 0.39, -4.12],
        [-1.62, 1.62],
        [1.95, w / 2 - 0.39],
      ]
    : [
        [-w / 2 + 0.39, -4.12],
        [-2.43, w / 2 - 0.39],
      ]
  for (let [left, right] of windows) {
    const shops = b.escape && left < -3 ? 1 : Math.max(1, Math.round((right - left) / 4.54))
    const span = (right - left) / shops
    for (let i = 0; i < shops; i++) {
      const x = left + (i + 0.5) * span,
        ww = span - 0.13

      const entry = x + ww * 0.5 - 0.61
      bays.push({ left, i, x, ww, entry })
    }
  }
  return bays
}
