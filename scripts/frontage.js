// Regenerate with a browser canvas. Draw each real storey once at 30px/m.
// Every window has an independent sky, blind, sun shade and interior depth.
export function streetAtlas() {
  const canvas = document.createElement('canvas'),
    w = 768,
    h = 832
  canvas.width = w * 3
  canvas.height = h * 2
  const c = canvas.getContext('2d')
  let seed = 9541
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function rect(color, x, y, width, height) {
    c.fillStyle = color
    c.fillRect(x, y, width, height)
  }
  function shade(x, y, dx, dy, a, b, width, height) {
    const g = c.createLinearGradient(x, y, x + dx, y + dy)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    rect(g, x, y, width, height)
  }
  function masonry(col) {
    rect(col, 0, 0, w, h)
    for (let i = 0; i < 208; i++)
      for (let j = -1; j < 68; j++) {
        let x = j * 12 + (i % 2 ? 6 : 0)
        rect(rand() > 0.55 ? '#220c0940' : '#ffa1641d', x, i * 4, 11.4, 3.5)
        rect('#ffe2bf2c', x, i * 4, 11, 0.6)
      }
  }
  function pane(x, y, a, b, n, tint, office = false) {
    rect('#1c2325', x - 3, y - 3, a + 6, b + 6)
    const g = c.createLinearGradient(x, y, x + b * 0.23, y + b)
    g.addColorStop(0, tint)
    g.addColorStop(0.86, '#1e2e37')
    g.addColorStop(1, '#17252e')
    rect(g, x, y, a, b)
    c.save()
    c.beginPath()
    c.rect(x, y, a, b)
    c.clip()
    for (let i = 0; i < n; i++) {
      const u = x + (i * a) / n,
        k = a / n
      const blind = rand(),
        drop = rand()
      if (blind < 0.48) {
        const bh = (0.31 + 0.7 * drop) * b
        rect(blind < 0.21 ? '#e6ddbe85' : '#a99f9375', u, y, k, bh)
        for (let j = 0; j < bh; j += 3) rect('#d5e1eb42', u, j + y, k, 1)
      } else if (blind > 0.89) {
        rect('#fdb46385', u, y, k, b)
        rect('#ffe190', u + 4, y + 6, k - 7, 2)
      } else rect('#101c22' + (12 + Math.floor(rand() * 38)), u, y, k, b)
      // Reflected tower silhouettes behind the mullions.
      let top = y + b * (0.49 + rand() * 0.33)
      rect('#13151c48', u + 1, top, k - 3, b)
      for (let j = 0; j < 5; j++) rect('#efb67828', u + 6, top + 4 + j * 6, k * 0.41, 2)
      if (!office && rand() < 0.38) {
        for (let j = 0; j < 4; j++) rect('#f1d6b338', u + 3 * j, y, 2, b)
      }
      if (i) rect(office ? '#102432' : '#363b39', u - 1.25, y, 2.5, b)
    }
    rect('#222729cc', x, y + b * 0.35, a, 2)
    shade(x, y, 0, 16, '#000912be', '#00091200', a, 16)
    shade(x, y, 9, 0, '#060a1096', '#060a1000', 9, b)
    rect('#ffeace54', x, y + b - 2, a, 2)
    c.restore()
  }
  function air(x, y) {
    rect('#271c1a66', x + 2, y + 4, 24, 14)
    rect('#bec1b9', x, y, 23, 14)
    rect('#9b9d92', x, y + 12, 23, 2)
    for (let i = 0; i < 4; i++) rect('#646a69', x + 16, y + 2 + i * 2, 5, 0.9)
    c.fillStyle = '#505759'
    c.beginPath()
    c.arc(x + 8, y + 7, 5, 0, 7)
    c.fill()
    for (let i = 0; i < 4; i++) rect('#c6c2b76a', x + 4, y + 3 + 2 * i, 9, 1)
  }
  for (let style = 0; style < 6; style++) {
    c.save()
    c.translate((style % 3) * w, Math.floor(style / 3) * h)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    const finish = ['#ab5841', '#dbd6c8', '#7f473c', '#ab9c88', '#3f5156', '#d8bd92'][style]
    if (style === 0 || style === 2) masonry(finish)
    else rect(finish, 0, 0, w, h)
    for (let j = 0; j < 9; j++) {
      const y = 11 + j * 90
      if (style === 0) {
        // Green painted balcony parapets, brick end bays, recessed casements.
        for (let k = 0; k < 6; k++) pane(20 + 123 * k, y + 10, 105, 66, 4, '#698184')
        for (const x of [8, 398]) {
          rect('#382c2790', x, y + 47, 362, 25)
          rect('#334442', x, y + 49, 362, 3)
          for (let t = 0; t < 359; t += 10) rect('#253d36', x + t, y + 49, 1.7, 17)
          rect('#92bca6', x, y + 62, 362, 28)
          rect('#cde1cc', x, y + 62, 362, 3)
          rect('#526f62', x, y + 86, 362, 4)
          shade(x, y, 0, 21, '#1b1517dc', '#1b151700', 362, 22)
        }
        if (j % 3 === 1) air(307, y + 38)
      }
      if (style === 1) {
        for (let k = 0; k < 3; k++) pane(19 + k * 249, y + 6, 232, 59, 7, '#588c9d', true)
        for (let k = 0; k < 12; k++) rect('#514d4128', k * 64, y + 70, 1, 21)
        rect('#f6ead5', 0, y + 68, w, 3)
        rect('#27231d5e', 0, y + 87, w, 3)
        shade(0, y, 0, 17, '#0e111793', '#00000000', w, 17)
      }
      if (style === 2) {
        for (let k = 0; k < 8; k++) {
          const x = 16 + 94 * k
          pane(x, y + 13, 62, 53, 3, '#838782')
          rect('#645144', x - 4, y + 69, 72, 7)
          rect('#decfb8', x - 5, y + 68, 73, 4)
          if (rand() < 0.38) air(x + 31, y + 54)
        }
        rect('#ab967b', 0, y + 84, w, 6)
        if (j % 2) rect('#d9b191', 0, y + 83, w, 2)
      }
      if (style === 3) {
        for (let x = 8; x < w - 30; x += 84) {
          rect('#585348', x, y, 70, 90)
          pane(x + 7, y + 12, 53, 63, 2, '#76888a')
          rect('#d5cbb4', x - 4, y, 15, 90)
          rect('#312c2b62', x + 11, y, 5, 90)
          rect('#b7ad9c', x + 11, y + 75, 59, 15)
        }
      }
      if (style === 4) {
        for (let x = 5; x < 743; x += 63) {
          pane(x, y + 2, 57, 82, 1, '#398393', true)
          rect('#30474c', x, y + 63, 57, 20)
          rect('#69878b', x, y + 63, 57, 2)
          rect('#64959d', x - 5, y, 2, 90)
          if (rand() > 0.68) rect('#d2e7dc42', x, y + 20, 57, 2)
        }
      }
      if (style === 5) {
        for (let x = 16; x < w - 78; x += 150) {
          rect('#57463a', x, y + 3, 135, 79)
          pane(x + 6, y + 9, 123, 65, 4, '#76929d')
          if (rand() > 0.65) air(x + 90, y + 57)
          rect('#d49547', x, y + 70, 135, 16)
          rect('#fff0cf', x - 2, y + 66, 138, 5)
          shade(x, y, 0, 22, '#221919a6', '#22191900', 136, 23)
        }
      }
    }
    for (let i = 0; i < 1450; i++) {
      const x = rand() * w,
        y = rand() * h
      rect('#1a1d1810', x, y, rand() * 2 + 0.2, rand() * 54)
    }
    const image = c.getImageData((style % 3) * w, Math.floor(style / 3) * h, w, h)
    for (let k = 0; k < image.data.length; k += 4) {
      const n = (rand() - 0.5) * 17
      for (let j = 0; j < 3; j++) image.data[k + j] += n
    }
    c.putImageData(image, (style % 3) * w, Math.floor(style / 3) * h)
    c.restore()
  }
  return canvas.toDataURL('image/webp', 0.81)
}
