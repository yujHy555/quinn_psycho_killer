// Each row is a surveyed cross-section at z. Left rim, trail centre,
// right rim and rise are interpolated together for the mesh and collision.
const sections = [
  [
    [10, -4, -0.9, 5, 0],
    [6, -6, -1.2, 6, -0.2],
    [4, -6.9, 0, 6.2, 0],
    [1, -7, 1.42, 5.9, 0.46],
    [-1.6, -6.65, 0.34, 6.4, 0.38],
    [-3.8, -4.82, -0.6, 7.73, 0.15],
    [-6, -2, 0, 2.46, 0],
  ],
  [
    [-18, -2.4, 0, 2.28, 0],
    [-20, -7.6, 1.78, 5.35, 0.46],
    [-22, -7.7, 3.6, 6.48, 1.04],
    [-24.8, -3.83, 2.83, 6.36, 1.44],
    [-27, -5, -0.8, 7.48, 1.05],
    [-29, -6.36, -4, 8.1, 0.55],
    [-32, -6, -3.58, 5, 0.87],
    [-34, -5.32, -3.19, 2.35, 0.61],
    [-36, -2.42, 0, 2.4, 0],
  ],
  [
    [-52, -2.8, 0, 2.62, 0],
    [-55, -6.3, -1.31, 8.5, 0.22],
    [-58, -7.73, -3.8, 4, 1.02],
    [-60, -9.32, -3.3, 1.25, 1.46],
    [-62, -4.6, 0.4, 5.62, 1.81],
    [-65, -4.32, 4.05, 7.65, 2.43],
    [-67, -1.15, 4.31, 9.6, 2.12],
    [-70, -3.24, 1.32, 6.16, 1.34],
    [-73, -7.13, -2.48, 4.67, 0.48],
    [-76, -8.73, 0, 8.4, 0.17],
    [-80, -9.56, -1.5, 9.2, 0],
    [-85, -9.28, 0, 10.5, 0],
    [-90, -10.91, 0.3, 10.69, 0],
    [-94, -8.2, 0, 7.85, 0],
    [-96, -4.3, 0, 4.25, 0],
  ],
]
export function trail(r, z) {
  const a = sections[r.z === 2 ? 0 : r.z === -27 ? 1 : 2]
  let i = 1
  while (i < a.length - 1 && z < a[i][0]) i++
  const p = a[i - 1],
    q = a[i],
    before = a[Math.max(0, i - 2)],
    after = a[Math.min(a.length - 1, i + 1)]
  const t = Math.min(1, Math.max(0, (p[0] - z) / (p[0] - q[0]))),
    t2 = t * t,
    t3 = t * t2
  function spline(j) {
    return (
      p[j] +
      (q[j] - p[j]) * (3 * t2 - 2 * t3) +
      0.5 * ((q[j] - before[j]) * (t3 - 2 * t2 + t) + (after[j] - p[j]) * (t3 - t2))
    )
  }
  const knurl = 0.11 * Math.sin(5 * z) + 0.14 * Math.sin(2.27 * z)
  return {
    left: spline(1) + knurl,
    right: spline(3) + 0.15 * Math.sin(3 * z) - knurl,
    center: spline(2),
    y: r.y + spline(4),
    width: 1.21 + 0.18 * Math.sin(z * 1.8) + 0.085 * Math.sin(z * 4.3),
  }
}
export function altitude(row, x, z) {
  const d = Math.abs(x - row.center)
  return (
    row.y +
    Math.max(0, Math.min(1, (d - 1.13) * 0.38)) *
      (0.12 * Math.sin(x * 1.6 + z * 0.75) + 0.12 * Math.cos(z * 1.58) + 0.15)
  )
}
