import { square } from './layout.js'

// Leave clear run-ups on all four axes. Stock speed carries the basket
// past the lip of the opposing ramp, which doubles as a landing slope.
export function parkLayout(city) {
  const { x, z } = square
  city.solid('pool', x, z, 9.34, 9.34, 0.15, 0.66, 'tile', { radius: 4.67 })
  city.solid('basin', x, z, 3.8, 3.8, 0.66, 1.84, 'tile', { radius: 1.9 })
  city.solid('jet', x, z, 1.96, 1.96, 1.84, 3.06, 'tile', { radius: 0.98 })
  city.fish(x, z, 5.48)
  for (const [u, v] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    city.ramp(x + u * 11, z + v * 11, -u, -v, 6.8, 2.3, 0.15, 4.35)
    for (const [r, h] of [
      [24, 1],
      [17, 1],
      [11, 1.92],
      [6, 3.94],
    ])
      city.fish(x + u * r, z + v * r, h)
    for (const side of [-1, 1]) {
      // The long axis follows the path. The slats face inward, so only
      // the narrow strip on the lawn side reaches the top of the back.
      const bx = x + u * 18 + v * 4.4 * side
      const bz = z + v * 18 - u * 4.4 * side
      city.solid('bench', bx, bz, u ? 2.6 : 0.75, v ? 2.6 : 0.75, 0.15, 0.609, 'wood', {
        u,
        v,
        side,
      })
      city.solid(
        'backrest',
        bx + v * side * 0.34,
        bz - u * side * 0.34,
        u ? 2.6 : 0.14,
        v ? 2.6 : 0.14,
        0.609,
        1.065,
        'wood',
      )
      city.prop(
        'parkLamp',
        x + u * 14 + v * 5 * side,
        z + v * 14 - u * 5 * side,
        0.28,
        0.28,
        0.15,
        4.48,
        'metal',
        { radius: 0.14, sign: v ? -v * side : u, across: !v },
      )
    }
  }
}

export function neighbourhood(city) {
  let seed = 277
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const { prop, solid } = city
  function tree(x, z, scale, bloom, base = 0.15) {
    const r = scale * 0.22
    // A tree crown is porous, only the trunk is solid.
    solid('trunk', x, z, r * 2, r * 2, base, base + 2.55 * scale, 'wood', {
      radius: r,
      scale,
      bloom,
    })
  }
  for (let sx of [-1, 1])
    for (let sz of [-1, 1]) {
      solid('lawn', square.x + sx * 26, square.z + sz * 19, 38.6, 24.6, 0.15, 0.196, 'grass')
      for (const [u, v] of [
        [11, 10],
        [21, 25],
        [32, 13],
        [41, 27],
        [40, 9],
        [10, 28],
      ]) {
        tree(
          square.x + sx * (u + rand()),
          square.z + sz * (v + rand()),
          0.93 + rand() * 0.75,
          rand() > 0.52,
          0.196,
        )
      }
    }
  for (const [x, z, s] of [
    [26, 9.5, -1],
    [87, 80.5, 1],
  ]) {
    solid('shelter', x, z, 5.46, 1.97, 2.74, 2.95, 'metal', { s })
    solid('backrest', x, z - s * 0.91, 5.16, 0.095, 0.15, 2.74)
    solid('seat', x, z - s * 0.45, 3.75, 0.58, 0.15, 0.67)
    for (let d of [-1, 1]) solid('screen', x + 2.63 * d, z, 0.088, 1.86, 0.15, 2.74)
  }
  let index = 0
  for (const b of city.blocks.filter((o) => !o.park)) {
    const { x, z } = b
    // Place the lids on the pavers, clear of the central cobbled strip.
    city.cover(x - 19, z + 3.08, 0.173)
    city.cover(x + 15, z - 3.08, 0.173)
    solid('plaza', x, z, 60, 21, 0.151, 0.172, 'tile', { index: index++ })
    for (let side of [-1, 1]) {
      for (let k of [-22, -6, 11, 23]) {
        const a = x + k,
          c = z + side * 7.71
        solid('planter', a, c, 3.12, 2.12, 0.172, 0.74, 'tile')
        tree(a, c, 0.93 + rand() * 0.35, rand() > 0.49, 0.74)
        solid('concrete', a, c - side * 1.63, 3.87, 0.683, 0.172, 0.646, 'tile')
      }
      for (const a of [-1, 1]) {
        const row = city.buildings
          .filter(
            (t) =>
              t.sign === side &&
              Math.abs(t.x - x) < 32 &&
              Math.abs(t.z - z) > 12 &&
              Math.abs(t.z - z) < 30,
          )
          .sort((p, q) => p.x - q.x)
        if (row.length < 2) continue
        const edge = a < 0 ? row[0].x + row[0].w * 0.5 : row[1].x - row[1].w * 0.5
        solid('fence', edge - a * 0.421, row[0].z + side * 7.69, 0.836, 0.09, 0.15, 2.29, 'metal')
      }
    }
  }
  for (const a of city.solids.filter((a) => a.kind === 'lawn')) {
    for (const s of [-1, 1])
      for (const v of [-1, 1]) {
        const x = a.x + s * 14,
          z = a.z + v * 10
        if (!city.solids.some((b) => b.kind === 'trunk' && Math.hypot(x - b.x, z - b.z) < 1.15))
          solid('pathLight', x, z, 0.2, 0.2, a.top, a.top + 0.77, 'metal', { radius: 0.1 })
      }
  }
  city.medians = []
  for (const [x, z] of [
    [-122, 43],
    [117, -42],
  ]) {
    city.medians.push(solid('median', x, z, 1.29, 11.8, 0, 0.165, 'tile', { round: 0.645 }))
    for (let s of [-1, 1]) {
      solid('bollard', x, z + 4.82 * s, 0.252, 0.252, 0.165, 0.888, 'metal', { radius: 0.126 })
      solid('keepLeft', x, z + 4.82 * s, 0.606, 0.207, 0.888, 1.502, 'metal')
    }
  }
  for (const b of city.buildings) {
    if (b.escape || b.d === 14) continue
    const z = b.z + b.sign * (b.d * 0.5 + 2.83)
    for (const k of [-1, 1]) {
      // Keep the full width of the Juta Street gallery visible from the kerb.
      const outsideGallery = k === -1 && Math.abs(b.x + 73.825) < 0.1 && Math.abs(z - 83.13) < 0.1
      const x = b.x + k * (b.w / 2 - 2.02) - (outsideGallery ? 2.68 : 0)
      if (
        city.solids.some(
          (a) =>
            ((a.base < 2 && a.top > 0.2) || a.kind === 'stairs') &&
            Math.abs(x - a.x) < a.w / 2 + 0.97 &&
            Math.abs(z - a.z) < a.d / 2 + 0.85,
        )
      )
        continue
      if (city.objects.some((a) => Math.hypot(a.x - x, a.z - z) < 1.35)) continue
      tree(x, z, 0.75 + rand() * 0.55, rand() > 0.44)
    }
  }
  for (const b of city.blocks)
    for (let s of [-1, 1])
      for (let j of [-26, -13, 2.8, 14, 26]) {
        if (b.park && Math.abs(j) < 5) continue
        tree(b.x + s * (b.w * 0.5 - 0.98), b.z + j, 0.8 + rand() * 0.45, rand() > 0.5)
      }

  for (const b of city.blocks) {
    b.wells = []
    for (const t of city.solids) {
      if (!['tree', 'trunk'].includes(t.kind) || t.base !== b.top) continue
      const dx = b.w / 2 - Math.abs(t.x - b.x),
        dz = b.d / 2 - Math.abs(t.z - b.z)
      if (dx < 0 || dz < 0) continue
      b.wells.push({
        x: t.x,
        z: t.z,
        w: 2 * Math.min(dx - 0.14, dx < dz ? 0.76 : 0.95),
        d: 2 * Math.min(dz - 0.14, dz < dx ? 0.76 : 0.95),
      })
    }
  }
}
