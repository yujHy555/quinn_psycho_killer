// Shared dimensions for the course, minimap, scenery, vehicle and character.
export const east = 8.68,
  signpost = { x: 1.01, z: -42.85 },
  masts = [
    [-10.88, -30.8],
    [10.57, -44.6],
    [-10, -101],
  ]
export const launch = { x: 4, z: -44.75, y: 2.15, exit: -65 }
export const hPost = 0.083,
  hSocket = 0.151
export const crossbarLength = (w) => w - 2 * (hSocket + 0.049)
export function tubePoint(t) {
  const arc = Math.sin(Math.PI * t) ** 2
  return {
    x: launch.x + arc * 4,
    y: launch.y - 0.85 * t * t * (3 - 2 * t) + arc * 4.5,
    z: launch.z + (launch.exit - launch.z) * t,
  }
}
export function boardwalk() {
  return [
    [-8.36, 3.53, 2.03, 7.44, 0.04, 1.54],
    [-8.36, -0.88, 2.1, 1.38, 1.54, 1.54],
    [east, 4.45, 2.36, 8.3, 0.04, 2.5],
    [east, -2.83, 2.73, 6.28, 2.5, 2.5],
    [east, -8.68, 2.16, 5.48, 2.5, 3.63],
    [east, -12, 2.48, 1.18, 3.63, 3.63],
    [east, -15.31, 2.16, 5.48, 3.63, 2.72],
    [east, -19.1, 2.71, 2.15, 2.72, 2.72],
    [east, -22.46, 2.19, 4.58, 2.72, 1.04],
    [4, -41.88, 3.12, 2.68, 1.03, 2.15],
    [4, -45.11, 4.31, 3.78, 2.15, 2.15],
    [-4.8, -28.65, 2.33, 5.7, 2.35, 1.04],
    [-4, -69.22, 2.61, 5.08, 1.32, 3.2],
    [-4, -73.5, 3.4, 3.5, 3.2, 3.2],
    [-4, -77.8, 2.55, 5.1, 3.2, 1.34],
  ].map(([x, z, w, d, south, north]) => ({
    x,
    z,
    w,
    d,
    south,
    north,
    y: Math.max(south, north),
    type: 'wood',
    kind: 'deck',
  }))
}
export function deckHeight(r, z) {
  return r.south + (r.north - r.south) * Math.max(0, Math.min(1, (r.z + 0.5 * r.d - z) / r.d))
}
export function flagLine(index, s) {
  if (index === 2)
    return [
      { x: s * 8.22, z: -79.4, h: 5.45 },
      { x: s * 1.12, z: -79.4, h: 3.87 },
    ]
  const z = index === 0 ? -5.34 : -18.59
  return [
    { x: s * (index === 0 ? 6.33 : 6.72), z, h: 6.52 },
    { x: s * 1.64, z, h: 3.35 },
  ]
}
export function deckPosts(r, index) {
  const { x, z, d, w, south, north } = r
  const base = z < -62 ? 1.3 : z < -18 ? 1 : 0,
    overGap = z < -6 && z > -18
  if (south !== north && !overGap) return []
  const count = Math.max(1, Math.floor(Math.hypot(d, north - south) / 1.83))
  const posts = []
  for (let s of [-1, 1])
    for (let j = 0; j <= count; j++) {
      const t = j / count - 0.5
      posts.push({
        x: x + s * (w * 0.5 - 0.135),
        z: z + t * (d - 0.24),
        base,
        top: (south + north) * 0.5 + (south - north) * t,
        s,
        legs: !overGap,
        rails: (index >= 3 && index <= 7) || z === -73.5,
        dz: j === count ? 0 : (d - 0.24) / count,
        dy: (south - north) / count,
      })
    }
  return posts
}
export function fixtures(game) {
  const parts = []
  function obstacle(kind, x, z, w, d, base, top, round = false) {
    parts.push({ kind, x, z, w, d, base, y: top, round, type: 'metal' })
  }
  function post(kind, x, z, r, base, top) {
    obstacle(kind, x, z, r * 2, r * 2, base, top, true)
  }
  for (let s of [-1, 1])
    for (let i = 0; i < 2; i++) post('bridge post', s * 1.53, -6 - 12 * i, 0.187, i, i + 1.71)
  for (let s of [-1, 1])
    obstacle('portal support', s * 2.53, game.id ? -92 : -103, 1.34, 1.42, 1.28, 5.94)
  if (game.id) return parts
  for (let s of [-1, 1]) {
    for (const [i, roof] of game.roofs.entries())
      for (const a of flagLine(i, s)) post('flag mast', a.x, a.z, 0.095, roof.y, roof.y + a.h)
    for (let r of game.roofs) {
      obstacle('fence', s * (r.w / 2 - 0.27), r.z, 0.56, r.d, r.y, r.y + 1.8)
      for (let end of [-1, 1]) {
        const opening =
          r === game.roofs[1] && end === -1 && s === 1
            ? 6.2
            : r === game.roofs[2] && end === 1 && s === 1
              ? 5.8
              : 1.85
        const len = r.w / 2 - opening
        obstacle(
          'curb',
          s * (opening + len / 2),
          r.z + end * (r.d / 2 - 0.2),
          len,
          0.43,
          r.y,
          r.y + 0.42,
        )
      }
    }
    obstacle('screen', east + s * 1.28, -3.18, 0.14, 4.92, 2.45, 5.24)
    obstacle('launch rail', 4 + s * 1.96, -45.11, 0.12, 3.78, 2.15, 3.06)
    post('tube rim', 4 + 1.3 * s, launch.z, 0.205, 2.1, 4.5)
    post('exit rim', 4 + 1.3 * s, launch.exit, 0.205, 1.3, 3.66)
  }
  for (let r of game.props) {
    if (r.kind === 'hurdle')
      for (let s of [-1, 1]) {
        post('upright', r.x + (s * r.w) / 2, r.z, 0.105, r.base, r.y + 0.06)
        obstacle('foot', r.x + (s * r.w) / 2, r.z, 0.38, 1.06, r.base, r.base + 0.136)
      }
  }
  for (const [index, r] of game.decks.entries())
    for (let o of deckPosts(r, index)) {
      if (o.legs) obstacle('trestle', o.x, o.z, 0.18, 0.18, o.base, o.top - 0.15)
      if (o.rails) post('rail', o.x, o.z, 0.063, o.top, o.top + 1.02)
    }
  for (let [x, z] of masts) {
    const base = z < -62 ? 1.3 : 1
    obstacle('antenna', x, z, 1.41, 1.41, base, base + 7.72)
  }
  obstacle('sign', signpost.x, signpost.z, 0.18, 0.17, 1, 2)
  obstacle('signboard', signpost.x, signpost.z, 1.81, 0.18, 1.96, 2.68)
  obstacle('net', east - 1.28, -4, 0.35, 2.63, 0, 2.48)
  return parts
}
