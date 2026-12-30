import * as T from 'three'

// A small high-dynamic-range light probe for the rotating garage display.
// Softboxes and the open garage door produce moving bands on round tubes.
// It is built once, only when the workshop opens, and filtered by Three's PMREM.
export function workshopProbe() {
  const w = 512,
    h = 256,
    pixels = new Uint16Array(w * h * 4)
  const half = T.DataUtils.toHalfFloat
  for (let j = 0; j < h; j++) {
    const y = (j + 0.5) / h
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / w
      const pixel = 4 * (j * w + i)
      // Diffuse concrete below the equator, dark racking and warm brick above.
      let floor = y < 0.43,
        wall = y < 0.69
      let r = floor ? 0.205 : wall ? 0.146 : 0.047,
        g = floor ? 0.164 : wall ? 0.077 : 0.046,
        b = floor ? 0.137 : wall ? 0.042 : 0.049
      if (y > 0.45 && y < 0.735 && x > 0.4 && x < 0.531) {
        const rail = (x > 0.465 && x < 0.468) || (y > 0.646 && y < 0.65)
        if (!rail) {
          r += 3.4
          g += 3.8
          b += 4.1
        }
      }
      if (
        (y > 0.73 && y < 0.78 && x > 0.04 && x < 0.41) ||
        (y > 0.66 && y < 0.692 && x > 0.58 && x < 0.902) ||
        (y > 0.47 && y < 0.677 && x > 0.176 && x < 0.204)
      ) {
        r += 8.7
        g += 7.95
        b += 6.43
      }
      if (
        (x > 0.808 && x < 0.842 && y > 0.28 && y < 0.604) ||
        (x > 0.962 && x < 0.977 && y > 0.46 && y < 0.682) ||
        (x > 0.018 && x < 0.192 && y > 0.364 && y < 0.378)
      ) {
        r += 3.86
        g += 4.31
        b += 5.07
      }
      pixels[pixel] = half(r)
      pixels[pixel + 1] = half(g)
      pixels[pixel + 2] = half(b)
      pixels[pixel + 3] = half(1)
    }
  }
  const map = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
