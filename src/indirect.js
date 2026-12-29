import * as T from 'three'

// Project the illustrated horizon and ground bounce onto nine spherical
// harmonics. This captures the directional colour of the world once per level.
export function skyLight(texture, alien) {
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.canvas.width = 128
  ctx.canvas.height = 64
  ctx.drawImage(texture.image, 0, 0, 128, 64)
  const rgb = ctx.getImageData(0, 0, 128, 64).data
  const probe = new T.LightProbe(),
    sample = new T.Color(),
    n = new T.Vector3(),
    rgbVec = new T.Vector3(),
    basis = []
  const bounce = new T.Color(alien ? '#72b7a5' : '#dfa67f')
  for (let i = 0; i < 1024; i++) {
    const a = i * 2.39996323,
      y = (i + 0.5) / 512 - 1,
      r = Math.sqrt(1 - y * y)
    n.set(Math.sin(a) * r, y, -Math.cos(a) * r)
    T.SphericalHarmonics3.getBasisAt(n, basis)
    const u = 1 - Math.abs((((a * 2) / Math.PI + 0.5) % 2) - 1),
      v = Math.min(0.99, 0.58 - Math.asin(Math.max(-0.25, y)) * 0.34)
    const k = (Math.floor(v * 64) * 128 + Math.floor(u * 128)) * 4
    sample.setRGB(rgb[k] / 255, rgb[k + 1] / 255, rgb[k + 2] / 255, T.SRGBColorSpace)
    if (y < 0) sample.lerp(bounce, Math.min(1, -y * 4)).multiplyScalar(0.76)
    rgbVec.set(sample.r, sample.g, sample.b)
    for (let j = 0; j < 9; j++)
      probe.sh.coefficients[j].addScaledVector(rgbVec, (basis[j] * Math.PI * 4) / 1024)
  }
  probe.intensity = alien ? 0.72 : 0.63
  return probe
}

// Bake contact occlusion in roof coordinates. Dynamic contacts use separate
// moving soft shadows. The map is reused for all daylight and camera angles.
export function roofOcclusion(r, game) {
  const side = 384,
    data = new Uint8Array(side * side)
  data.fill(255)
  function occlude(obj, falloff, maxShade) {
    const w = r.w / side,
      d = r.d / side,
      x = (obj.x - r.x) / w + side / 2,
      z = (obj.z - r.z) / d + side / 2
    const a = obj.w / (2 * w),
      b = obj.d / (2 * d),
      reach = (falloff * 2.7) / Math.min(w, d)
    for (let j = Math.max(0, Math.floor(z - b - reach)); j < Math.min(side, z + b + reach); j++)
      for (let i = Math.max(0, Math.floor(x - a - reach)); i < Math.min(side, x + a + reach); i++) {
        const dx = Math.max(0, Math.abs(i + 0.5 - x) - a) * w,
          dz = Math.max(0, Math.abs(j + 0.5 - z) - b) * d
        const visibility = 1 - maxShade * Math.exp(-Math.hypot(dx, dz) / falloff)
        const k = (side - 1 - j) * side + i
        data[k] = Math.max(34, Math.round(data[k] * visibility))
      }
  }
  for (const p of game.props)
    if (p.base === r.y && !p.body) {
      if (p.kind === 'tank') occlude(p, 1.18, 0.42)
      else if (p.kind !== 'hurdle') occlude(p, 0.46, 0.71)
    }
  for (const p of game.fixtures) if (p.base === r.y) occlude(p, p.kind === 'fence' ? 0.72 : 0.237, 0.56)
  for (const p of game.decks) if (Math.abs(p.z - r.z) < r.d / 2) occlude(p, 0.59, 0.33)
  const map = new T.DataTexture(data, side, side, T.RedFormat)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
