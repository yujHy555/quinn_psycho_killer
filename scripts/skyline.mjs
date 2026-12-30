// node scripts/skyline.mjs /path/to/evening_road_01_puresky_4k.hdr (Poly Haven, CC0)
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'
// Optional offline environment bake. Run from the repo root with Node and
// ImageMagick. The client uploads a single periodic band, including its mips.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const width = 5120,
  height = 448,
  tau = 2 * Math.PI
const source = execFileSync('convert', ['scripts/source/city.webp', '-depth', '8', 'rgb:-'], {
  maxBuffer: 8e6,
})
const result = Buffer.alloc(width * height * 3)
const clamp = (t) => Math.max(0, Math.min(1, t))
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const mix = (a, b, k) => a + (b - a) * k
// Horizontal and vertical sampling have identical pixels per radian.
// Keep the original bearings of Hillbrow and Ponte. All other sections
// are drawn from outside the two towers' silhouettes (u=.34 to .70).
const east = { start: -0.62, end: 0.385, scale: 0.85, u: 0.605, origin: 0, horizon: 0.47 }
const sectors = [east]
const neighbourhoods = [
  // width in radians, source centre, scale, horizon
  [0.48, 0.848, 0.488, 0.456],
  [0.388, 0.175, 0.545, 0.468],
  [0.29, 0.817, 0.576, 0.489],
  [0.42, 0.161, -0.595, 0.473],
  [0.33, 0.87, -0.545, 0.463],
  [0.505, 0.157, 0.492, 0.454],
  [0.37, 0.837, 0.534, 0.481],
  [0.318, 0.201, 0.58, 0.502],
  [0.437, 0.845, -0.51, 0.477],
  [0.39, 0.159, -0.62, 0.457],
  [0.32, 0.848, 0.63, 0.456],
  [0.51, 0.164, 0.46, 0.474],
  [0.52, 0.847, -0.444, 0.48],
]
const sum = neighbourhoods.reduce((n, [span]) => n + span, 0)
let a = east.end
for (const [span, u, scale, horizon] of neighbourhoods) {
  const end = a + (span * (tau + east.start - east.end)) / sum
  sectors.push({ start: a, end, origin: (a + end) * 0.5, u, scale, horizon })
  a = end
}
sectors.push({ ...east, origin: tau, start: east.start + tau, end: east.end + tau })

// Match the air colour across roofs without softening window edges.
const hazeColor = [224, 177, 146]
const roofs = Array.from({ length: 2172 }, (_, x) => {
  let y = Math.abs(x - 764) < 27 || Math.abs(x - 1460) < 57 ? 218 : 286
  for (; y < 386; y++) {
    const i = 3 * (y * 2172 + x)
    if (source[i + 1] < 149 || source[i + 2] < 126) break
  }
  return y
})
function sample(tile, x, y, channel) {
  const u = tile.u + (x - tile.origin) * tile.scale
  const v = tile.horizon + y * 3 * Math.abs(tile.scale)
  const sx = u * 2171,
    sy = clamp(1 - v) * 723
  const i = 3 * (Math.floor(sx) + 2172 * Math.min(Math.floor(sy), 722)) + channel
  const tx = sx % 1,
    ty = Math.min(1, sy - Math.min(Math.floor(sy), 722))
  const color = mix(
    mix(source[i], source[i + 3], tx),
    mix(source[i + 6516], source[i + 6519], tx),
    ty,
  )
  if (sy < 387 && sy > 223) {
    const roof = roofs[Math.round(sx)]
    const air = smooth((roof + 1.5 - sy) / 3)
    return mix(color, hazeColor[channel], air)
  }
  const haze = mix([165, 151, 158][channel], [91, 151, 201][channel], smooth((y - 0.082) / 0.162))
  return mix(haze, color, smooth((v - 0.01) / 0.148) * smooth((1 - v) / 0.176))
}
// Find a low-contrast seam through each overlap so that the buildings are
// crisp. Use a wider blend above roof level for clouds and atmospheric haze.
for (let i = 0; i < sectors.length - 1; i++) {
  const tile = sectors[i],
    next = sectors[i + 1]
  const from = Math.round((tile.start / tau + 0.5) * width),
    to = Math.round((tile.end / tau + 0.5) * width)
  const half = 41,
    span = half * 2
  const pixels = (to - from) * 3
  const cost = new Float32Array(height * span),
    back = new Int8Array(height * span)
  const left = new Uint8Array(height * pixels),
    right = new Uint8Array(height * span * 3)
  for (let j = 0; j < height; j++) {
    const y = ((0.5 - (j + 0.5) / height) * tau * height) / width
    for (let k = from + half; k < to + half; k++) {
      const x = ((k + 0.5) / width - 0.5) * tau
      if (k < to - half) {
        const p = 3 * (k - from + half) + j * pixels
        for (let c = 0; c < 3; c++) left[p + c] = sample(tile, x, y, c)
        continue
      }
      const b = k - to + half,
        id = j * span + b
      let loss = 0.002 * (b - half) ** 2
      for (let c = 0; c < 3; c++) {
        const s = sample(next, x, y, c)
        right[id * 3 + c] = s
        loss += Math.abs(sample(tile, x, y, c) - s)
      }
      if (j) {
        const prev = id - span
        let step = 0
        if (b && cost[prev - 1] + 3 < cost[prev]) step = -1
        if (b + 1 < span && cost[prev + 1] + 3 < cost[prev + step]) step = 1
        loss += cost[prev + step]
        back[id] = step
      }
      cost[id] = loss
    }
  }
  let cut = half
  for (let j = height - 1; j >= 0; j--) {
    const y = ((0.5 - (j + 0.5) / height) * tau * height) / width
    const sky = smooth((y - 0.015) / 0.058)
    for (let k = from + half; k < to + half; k++) {
      const x = ((k + 0.5) / width - 0.5) * tau
      const dst = (j * width + ((k + width) % width)) * 3,
        b = k - to + half
      if (b < 0) {
        const p = 3 * (k - from + half) + j * pixels
        for (let c = 0; c < 3; c++) result[dst + c] = left[p + c]
      } else {
        const blend = mix(smooth((b - cut + 2) / 4), smooth(b / (span - 1)), sky)
        for (let c = 0; c < 3; c++)
          result[dst + c] = mix(sample(tile, x, y, c), right[(j * span + b) * 3 + c], blend)
      }
    }
    cut += back[j * span + cut]
  }
}
function silhouette(u, v) {
  const X = u * 2172,
    Y = (1 - v) * 724
  // The antenna, restaurant, shaft and Ponte roof are the only details
  // above the low-rise haze. Antialias the matte in source texels.
  let r = 0,
    fade = 0
  if (Math.abs(X - 764) < 29 && Y >= 34) {
    r = Y < 44 ? 1 : Y < 120 ? 5 : Y < 136 ? 11 : Y < 142 ? 24 : Y < 172 ? 26 : Y < 175 ? 16 : 12
    fade = clamp((r + 0.6 - Math.abs(X - 764)) / 1.7)
  }
  if (Math.abs(X - 1460) < 58 && Y >= 164) {
    r = Y < 180 ? 2 : Y < 190 ? 25 : Y < 193 ? 45 : 56
    fade = clamp((r + 0.6 - Math.abs(X - (Y < 180 ? 1474 : 1460))) / 1.5)
  }
  return fade
}

// Sky above the skyline uses true spherical directions all the way to
// the zenith. Compress the top of the atlas where angular detail is low.
const data = new HDRLoader().setDataType(FloatType).parse(readFileSync(process.argv[2]).buffer).data
const dome = Buffer.alloc(width * 896 * 3)
for (let row = 0; row < 896; row++) {
  const h = ((895.5 - row) * tau) / width - 0.245
  const alt = h <= 0.35 ? h : 0.35 + (h - 0.35) / 0.41
  const sy = Math.max(0, (0.5 - Math.max(alt, 0) / Math.PI) * 2048 - 0.5)
  const j = Math.min(height - 1, Math.max(0, Math.floor(height / 2 - (alt * width) / tau)))
  const horizon = smooth((alt - 0.012) / 0.134)
  const warm = 1 - smooth(alt / 0.52)
  const xFactor = 1 - smooth((alt - 1.47) / 0.1)
  for (let k = 0; k < width; k++) {
    const sx = (((k + 0.5) / width + 0.34) % 1) * 4096
    const px = 4 * (Math.floor(sy) * 4096 + Math.floor(sx)),
      nx = px + (Math.floor(sx) === 4095 ? -4095 : 1) * 4
    const az = ((k + 0.5) / width - 0.5) * tau
    const tower = alt > 0.005 ? silhouette(0.605 + 0.85 * az, 0.47 + alt * 2.55) : 0
    for (let c = 0; c < 3; c++) {
      const city = mix(
        [165, 151, 158][c],
        result[(j * width + k) * 3 + c],
        smooth((alt + 0.174) / 0.084),
      )
      const hdr = mix(
        mix(data[px + c], data[nx + c], sx % 1),
        mix(data[px + 16384 + c], data[nx + 16384 + c], sx % 1),
        sy % 1,
      )
      const light = mix([0.15, 0.35, 0.61][c], hdr, xFactor)
      const radiance = 255 * Math.pow(1 - Math.exp(-0.54 * light), 0.4545)
      const sky = mix(radiance, [255, 194, 143][c], 0.32 * warm)
      const atmosphere = mix(hazeColor[c], sky, horizon)
      const fraction = smooth((alt - 0.039) / 0.019) * (1 - tower)
      dome[(row * width + k) * 3 + c] = Math.round(mix(city, atmosphere, fraction))
    }
  }
}
writeFileSync(
  'public/art/horizon.webp',
  execFileSync(
    'convert',
    ['-size', width + 'x896', '-depth', '8', 'rgb:-', '-quality', '86', 'webp:-'],
    { input: dome, maxBuffer: 8e6 },
  ),
)
