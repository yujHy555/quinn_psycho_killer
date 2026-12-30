import { textile, metal } from './finishes.js'
import * as T from 'three'
import { V, group, pipe, mesh, ball, stick, basic, bake, tex, cyl, box } from './art.js'
export const colors = ['#1098ed', '#fa4323', '#ffe382', '#282935', '#55dcc5', '#e06ba0']
export const yarns = ['#e51b2c', '#158abb', '#ffc44d', '#2fa278', '#773aa1']
export const metallic = ['#ffad46', '#dfe9ff', '#d38569', '#453e4b']
export const coats = ['#ffffff', '#665045', '#dde1ed', '#faf1d9']
export function headwear(head, game) {
  const root = group(head, 0, 0.044, -0.168),
    helmet = group(root),
    cap = group(root)
  root.rotation.x = -Math.PI / 2
  helmet.scale.set(1.065, 1.113, 1.079)
  helmet.position.y = 0.076
  const paint = new T.MeshPhysicalMaterial({
    color: colors[0],
    metalness: 0.14,
    roughness: 0.235,
    clearcoat: 0.78,
    clearcoatRoughness: 0.23,
    side: T.DoubleSide,
  })
  // Elliptical shell, lowered ear protection and raised front edge.
  function patch(g, mat, nu, nv, point) {
    const geo = new T.PlaneGeometry(1, 1, nu, nv),
      a = geo.attributes.position
    for (let i = 0; i < a.count; i++)
      a.setXYZ(i, ...point((i % (nu + 1)) / nu, Math.floor(i / (nu + 1)) / nv))
    geo.computeVertexNormals()
    return mesh(g, geo, mat, 0, 0, 0)
  }
  const rim = (a) => 1.56 - 0.39 * Math.cos(a) - 0.19 * Math.cos(a) ** 2 + 0.123 * Math.cos(4 * a)
  const shell = (u, v) => {
    const a = u * 2 * Math.PI,
      b = 0.001 + v * rim(a),
      r = Math.sin(b)
    return [0.856 * r * Math.sin(a), 0.032 + 0.754 * Math.cos(b), 0.735 * r * Math.cos(a)]
  }
  patch(helmet, paint, 56, 18, shell)
  const black = new T.MeshStandardMaterial({
    color: '#161c27',
    roughness: 0.67,
    side: T.DoubleSide,
  })
  pipe(
    helmet,
    black,
    Array.from({ length: 65 }, (_, i) => V(...shell(i / 64, 1))),
    0.032,
    72,
  )
  for (let s of [-1, 1]) {
    for (let a of [0.155, 0.255, 0.35]) {
      const t = V(...shell(s * a, 0.5)),
        v = ball(helmet, black, ...t.toArray(), 0.066, 0.017, 0.112, 2)
      v.quaternion.setFromUnitVectors(V(0, 1, 0), t.normalize())
    }
    const pin = V(...shell(s * 0.249, 0.914))
    ball(helmet, '#d8e5e8', ...pin.toArray(), 0.036, 0.045, 0.043, 2)
    pipe(
      helmet,
      black,
      [
        V(0.79 * s, 0.015, -0.32),
        V(0.722 * s, -0.271, -0.16),
        V(0.531 * s, -0.464, 0.159),
        V(0, -0.55, 0.164),
      ],
      0.037,
    )
    stick(helmet, black, V(0.76 * s, 0.034, 0.23), V(0.54 * s, -0.456, 0.16), 0.028)
    const decal = new T.MeshBasicMaterial({
      map: tex(256, 64, (c) => {
        c.fillStyle = '#1a2a43'
        c.fillRect(0, 0, 256, 64)
        c.font = 'italic bold 52px sans-serif'
        c.fillStyle = '#e5f3e8'
        c.fillText('Q • 026', 14, 50)
      }),
      side: T.DoubleSide,
    })
    patch(helmet, decal, 14, 3, (u, v) =>
      shell(s * (0.286 + (u - 0.5) * 0.137), 0.687 + 0.12 * v).map((x) => x * 1.013),
    )
  }
  const rib = tex(1024, 128, (c) => {
    c.fillStyle = '#e7e6de'
    c.fillRect(0, 0, 1024, 128)
    for (let j = 0; j < 128; j += 3)
      for (let i = j % 2; i < 1024; i += 4) {
        c.fillStyle = '#aaa9a4'
        c.fillRect(i, j, 2, 1)
        c.fillStyle = 'white'
        c.fillRect(i + 1, j + 1, 2, 1)
      }
    c.setLineDash([9, 5])
    c.lineWidth = 2
    for (let y of [10, 119]) {
      c.strokeStyle = '#9b9b93'
      c.beginPath()
      c.moveTo(0, y + 2)
      c.lineTo(1024, y + 2)
      c.stroke()
      c.strokeStyle = 'white'
      c.beginPath()
      c.moveTo(0, y)
      c.lineTo(1024, y)
      c.stroke()
    }
  })
  const forest = textile(rib, { sheen: 0.18, bumpScale: 0.0007 })
  const white = textile(rib, { color: 0xfff8e8, bumpScale: 0.0005 })
  const tint = new T.MeshPhysicalMaterial({
    color: '#087e55',
    transparent: true,
    opacity: 0.62,
    roughness: 0.085,
    metalness: 0.13,
    clearcoat: 1,
    clearcoatRoughness: 0.052,
    envMapIntensity: 1.94,
    ior: 1.58,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
  })
  // The shared elliptical profile gives the bill, binding and crown one seam.
  function band(u, v) {
    const a = u * 2 * Math.PI,
      r = 1 - 0.061 * v
    const rise = 0.216 + 0.069 * Math.max(0, Math.cos(a))
    return [
      0.804 * r * Math.sin(a),
      0.178 + 0.058 * Math.cos(a) + v * rise,
      0.677 * r * Math.cos(a),
    ]
  }
  const edge = (fn, v, mat, r) =>
    pipe(
      cap,
      mat,
      Array.from({ length: 65 }, (_, i) => V(...fn(i / 64, v))),
      r,
      64,
    )
  patch(cap, white, 64, 4, (u, v) => band(u, 0.24 * v))
  patch(cap, forest, 64, 8, (u, v) => band(u, 0.24 + 0.76 * v))
  edge(band, 0.24, white, 0.008)
  edge(band, 1, forest, 0.014)
  const peak = (u, v) => {
    const a = (u - 0.5) * 2.92,
      [x, y, z] = band(a / (Math.PI * 2), 0.025)
    const l = 0.501 * v * Math.pow(Math.max(0, Math.cos((u - 0.5) * Math.PI)), 0.66)
    return [
      x + 0.66 * Math.sin(a) * l,
      y - l * (0.269 + 0.35 * Math.sin(a) ** 2),
      z + Math.cos(a) * l,
    ]
  }
  const lens = patch(cap, tint, 64, 12, peak)
  lens.castShadow = false
  lens.renderOrder = 2
  edge(peak, 0, white, 0.019)
  edge(peak, 1, white, 0.012)
  const brass = metal('gold')
  for (let s of [-1, 1]) {
    const [x, y, z] = band(s * 0.223, 0.56)
    ball(cap, brass, x + s * 0.004, y, z, 0.021, 0.034, 0.034, 2)
  }
  const print = new T.MeshStandardMaterial({
    map: tex(512, 128, (c) => {
      c.textAlign = 'center'
      c.font = '900 italic 113px serif'
      c.fillStyle = '#fffae8'
      c.fillText('Jozi', 256, 96)
    }),
    side: T.DoubleSide,
    alphaTest: 0.4,
    roughness: 0.6,
  })
  patch(cap, print, 26, 4, (u, v) =>
    band((u - 0.5) * 0.159, 0.974 - 0.672 * v).map((x, i) => (i === 1 ? x : x * 1.009)),
  )
  cap.rotation.x = -0.19
  cap.position.y = 0.069
  return () => {
    helmet.visible = game.p.riding
    cap.visible = !helmet.visible && !!game.profile.cap
    paint.color.set(colors[game.profile.helmet])
    forest.color.set(game.profile.cap === 2 ? '#1a3256' : '#006740')
    tint.color.set(game.profile.cap === 2 ? '#17508f' : '#057852')
  }
}
