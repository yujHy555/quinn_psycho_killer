// Bounds are in street coordinates, shared by the kerb mesh and physics.
// Leave the two through routes open at the Yale and Mandela approaches.
export const pennants = [
  [-48, 0, true, 7.58],
  [36, 0, true, 7.58],
  [-123.4, -37, false, 9],
  [0, 49, false, 7.58],
  [-67, 90, true, 7.58],
]

export function footways(solid, prop) {
  for (const [x, z, across, span] of pennants)
    for (const s of [-span, span]) {
      solid(
        'buntingPole',
        x + (across ? 0 : s),
        z + (across ? s : 0),
        0.1,
        0.1,
        0.15,
        6.66,
        'metal',
        { radius: 0.05 },
      )
    }
  const walk = (x0, x1, z0, z1, round = 1.25) => {
    solid('footway', (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, -0.045, 0.15, 'tile', {
      round,
    })
  }
  walk(-115.9, -15.83, -99.98, -93.1, 1.81)
  walk(15.83, 129.98, -99.98, -93.1, 1.81)
  walk(-10.34, 10.34, -96.72, -93.1, 1.79)
  walk(-135.01, -128.1, -99.98, -84.13, 1.32)
  walk(-135.01, -127.99, 85.64, 102.98, 1.27)
  walk(-115.87, 129.98, 96.1, 102.98, 1.49)
  walk(123.1, 129.98, -92.86, 95.86, 0.4)
  for (const z of [-80.15, -6.85, 6.85, 83.15]) {
    walk(-128.32 - 0.31, -128.32 + 0.31, z - 0.81, z + 0.81, 0.3)
  }
  // Accessible landings left clear for each marked crossing. Cast planters
  // and timber benches are placed together at long intervals away from poles.
  const plant = (x, z, scale, bloom) => {
    solid('planter', x, z, 2.64, 1.87, 0.15, 0.74, 'tile')
    solid('trunk', x, z, 0.48, 0.48, 0.74, 0.74 + scale * 2.55, 'wood', {
      radius: 0.24,
      scale,
      bloom,
    })
  }
  for (const side of [-1, 1]) {
    const z = side < 0 ? -96.26 : 99.29
    for (const [i, x] of [-98, -65, -33, 34, 61, 97].entries()) {
      plant(x, z, 0.93 + 0.28 * Math.sin(i * 2.35 + side) ** 2, (i + side) % 3 === 0)
      if (i % 2 === (side < 0 ? 0 : 1))
        prop('benchSeat', x + 3.2, z, 2.18, 0.7, 0.15, 1.12, 'wood', { sign: -side })
    }
  }
  for (const [i, z] of [-65, -25, 23, 65].entries()) {
    plant(126.42, z, 1.02 + 0.09 * i, i === 0 || i === 3)
    prop('lamp', 123.83, z - 6, 0.28, 0.28, 0.15, 7.37, 'metal', { radius: 0.14, sign: -1 })
  }
  // Compact bollards frame the waiting area without closing the centre gap.
  for (const x of [-4.54, -2.9, 2.9, 4.54]) {
    solid('refugePost', x, -93.78, 0.23, 0.23, 0.15, 1.003, 'metal', { radius: 0.115 })
  }
}
