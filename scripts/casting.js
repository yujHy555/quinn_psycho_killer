// Offline browser-canvas texture authoring. Export the two returned canvases
// as casting.webp (sRGB) and casting-hrm.webp (linear material data).
export function casting() {
  const size = 640
  const canvas = () => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    return c.getContext('2d', { willReadFrequently: true })
  }
  const c = canvas(),
    packed = canvas()
  const grey = (n) => 'rgb(' + n + ',' + n + ',' + n + ')'
  c.scale(size / 512, size / 512)
  c.translate(256, 256)
  c.fillStyle = grey(45)
  c.fillRect(-256, -256, 512, 512)
  function disc(r, v) {
    c.fillStyle = grey(v)
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.fill()
  }
  function box(x, y, w, h, r, v) {
    c.fillStyle = grey(v)
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function around(radius, n, fn, offset = 0) {
    for (let i = 0; i < n; i++) {
      c.save()
      c.rotate(((i + offset) * 2 * Math.PI) / n)
      c.translate(0, -radius)
      fn(i)
      c.restore()
    }
  }
  // Outer seat, lifting clearance, machined lip, tread and centre boss.
  for (const [r, v] of [
    [254, 125],
    [250, 188],
    [247, 154],
    [241, 172],
    [239, 211],
    [236, 18],
    [230, 144],
    [228, 208],
    [223, 105],
    [219, 184],
    [217, 97],
    [101, 203],
    [97, 116],
    [94, 157],
    [92, 108],
    [65, 202],
    [62, 123],
  ])
    disc(r, v)
  around(
    244,
    8,
    () => {
      disc(5, 75)
      disc(3.8, 173)
      disc(1.9, 51)
    },
    0.5,
  )
  for (let row = 0; row < 5; row++) {
    around(113 + 22 * row, 22 + row * 4, (i) => {
      if (row >= 2 && row <= 3 && Math.abs(Math.cos((i * Math.PI * 2) / (22 + row * 4))) < 0.145)
        return
      c.rotate(((i + row) % 2 ? 1 : -1) * 0.64)
      box(-12, -4, 24, 8, 3, 208)
    })
  }
  around(
    169,
    2,
    () => {
      box(-29, -18, 58, 36, 10, 103)
      box(-26, -15, 52, 30, 9, 186)
      box(-20, -10, 40, 20, 6, 60)
      box(-17, -8, 34, 16, 5, 14)
      box(-3.5, -8, 7, 16, 2, 118)
    },
    0.5,
  )
  function title(text, step, bottom = false) {
    c.font = '900 18px sans-serif'
    c.fillStyle = grey(222)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i < text.length; i++) {
      c.save()
      c.rotate((bottom ? -1 : 1) * (i - (text.length - 1) / 2) * step)
      c.fillText(text[i], 0, bottom ? 79 : -78, 13)
      c.restore()
    }
  }
  title('JOHANNESBURG', 0.218)
  title('STORMWATER', 0.232, true)
  around(79, 2, () => disc(4, 214), 0.5)
  // Cast-in tower and city mark. Six separate skyline forms.
  for (const [x, y, w] of [
    [-44, -6, 9],
    [-33, -17, 13],
    [-18, -4, 8],
    [-8, -27, 6],
    [0, -9, 8],
    [10, -20, 13],
    [25, -13, 7],
    [34, -4, 9],
  ])
    box(x, y, w, 13 - y, 1, 210)
  box(-13, -31, 16, 5, 2, 228)
  box(-6.5, -47, 3, 15, 1, 219)
  box(-44, 16, 87, 3, 1, 187)
  c.font = 'bold 16px sans-serif'
  c.fillStyle = grey(212)
  c.fillText('D400', 0, 34)
  const paint = c.getImageData(0, 0, size, size)
  const rhm = packed.createImageData(size, size)
  const pixels = paint.data
  let seed = 319
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Correlated oxidation patches with finer casting pores. Stock worn by
  // tyres is smoother and more reflective than the dark recessed iron.
  const field = Float32Array.from({ length: 65536 }, rand)
  function noise(x, y, p) {
    const u = x / p,
      v = y / p,
      i = Math.floor(u) + 256 * Math.floor(v)
    const a = u % 1,
      b = v % 1
    return (
      (field[i] * (1 - a) + field[i + 1] * a) * (1 - b) +
      (field[i + 256] * (1 - a) + field[i + 257] * a) * b
    )
  }
  const z = new Float32Array(size * size)
  const at = (i) => pixels[4 * i] ?? 100
  for (let i = 0; i < z.length; i++) {
    z[i] =
      (4 * at(i) +
        2 * (at(i + 1) + at(i - 1) + at(i + size) + at(i - size)) +
        at(i + size + 1) +
        at(i - size - 1) +
        at(i - size + 1) +
        at(i + size - 1)) /
      16
  }
  for (let i = 0; i < z.length; i++) {
    const x = i % size,
      y = Math.floor(i / size),
      k = i * 4
    const h = z[i],
      grain = rand() + rand() + rand() - 1.5
    const pits = rand() < 0.028 ? rand() * 47 : 0
    const wear = Math.max(0, Math.min(1, (h - 106) / 99))
    const rust =
      Math.max(
        0,
        noise(x, y, 42) * 0.7 +
          noise(x, y, 13) * 0.44 +
          noise(x, y, 4) * 0.32 +
          rand() * 0.12 -
          0.74,
      ) *
      (1 - 0.86 * wear)
    const near = (z[i + 5] + z[i - 5] + z[i + size * 5] + z[i - size * 5]) * 0.25
    const ao = h - (near || h)
    const value = 12 + h * 0.61 + grain * 30 - pits + ao * 0.55 + noise(x, y, 6) * 24
    pixels[k] = value + rust * 96
    pixels[k + 1] = value + rust * 24
    pixels[k + 2] = value + 5 - rust * 39
    rhm.data[k] = h + grain * 11 - pits * 0.34
    rhm.data[k + 1] = 192 - wear * 95 + grain * 17 + rust * 68
    rhm.data[k + 2] = 125 + wear * 78 - rust * 94
    rhm.data[k + 3] = 255
  }
  c.putImageData(paint, 0, 0)
  packed.putImageData(rhm, 0, 0)
  return [c.canvas, packed.canvas]
}
