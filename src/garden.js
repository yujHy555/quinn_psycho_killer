import { trees } from './trees.js'
import { lawnMaterial, turf as makeTurf } from './turf.js'
import * as T from 'three'
import { group, mesh, box, V, rng, stick, bake, shadow, tex } from './art.js'
import { finish as m, pbr } from './materials.js'
import { square } from './layout.js'

// Four precast kerbs share one small repeating material. Match the collision
// lip and stop the short runs at the long ones, including at the inside corners.
function lawnEdging(root) {
  const texture = tex(768, 192, (c, w, h) => {
    c.fillStyle = '#a29989'
    c.fillRect(0, 0, w, h)
    c.globalAlpha = 0.28
    c.drawImage(m.zinc.map.image, 0, 0, w, h)
    c.globalAlpha = 1
    let seed = 321
    for (let i = 0; i < 18400; i++) {
      seed = (seed * 16807) % 2147483647
      c.fillStyle = i % 3 ? '#30291f29' : '#fff8ea63'
      c.fillRect(seed % w, Math.floor(seed / w) % h, 1 + (i % 2), 1)
    }
    const shading = c.createLinearGradient(0, 0, 0, h)
    for (const [p, color] of [
      [0, '#30291bd9'],
      [0.065, '#51482744'],
      [0.2, '#523e2500'],
      [0.95, '#ede3d500'],
      [0.98, '#fff7df80'],
      [1, '#45362844'],
    ])
      shading.addColorStop(p, color)
    c.fillStyle = shading
    c.fillRect(0, 0, w, h)
    for (let x = 0; x <= w; x += w / 3) {
      c.fillStyle = '#504e41'
      c.fillRect(x - 1.5, 0, 3, h)
      c.fillStyle = '#776f63'
      c.fillRect(x - 4, 0, 2.5, h)
      c.fillStyle = '#ebe5d4'
      c.fillRect(x + 1.5, 0, 2, h)
    }
  })
  texture.wrapS = T.RepeatWrapping
  texture.anisotropy = 4
  const kerb = pbr(texture, 0.91, 0.008)
  return (x, z) => {
    for (const s of [-1, 1]) {
      for (const long of [true, false]) {
        const strip = new T.BoxGeometry(long ? 38.6 : 24, 0.046, 0.3)
        const uv = strip.attributes.uv
        for (let i = 0; i < uv.count; i++) {
          const face = Math.floor(i / 8)
          uv.setXY(
            i,
            uv.getX(i) * (face === 0 ? 0.115 : long ? 14 : 9),
            uv.getY(i) * (face === 1 ? 1 : 0.146),
          )
        }
        mesh(
          root,
          strip,
          kerb,
          long ? x : x + s * 19.15,
          0.173,
          long ? z + s * 12.15 : z,
        ).rotation.y = long ? (s < 0 ? Math.PI : 0) : (s * Math.PI) / 2
      }
    }
  }
}

function pile(root, geometry, material, list, cast = false) {
  if (!list.length) return
  const obj = new T.InstancedMesh(geometry, material, list.length)
  const temp = new T.Object3D()
  for (const [i, [x, y, z, w, h, d, angle, lean, tone = 1]] of list.entries()) {
    temp.position.set(x, y, z)
    temp.rotation.set(lean || 0, angle || 0, 0, 'YXZ')
    temp.scale.set(w, h, d)
    temp.updateMatrix()
    obj.setMatrixAt(i, temp.matrix)
    obj.setColorAt(i, new T.Color().setScalar(tone))
  }
  obj.castShadow = cast
  obj.receiveShadow = true
  root.add(obj)
  return obj
}

export function garden(scene, game, camera) {
  const card = new T.PlaneGeometry()
  const beds = group(scene, square.x, 0, square.z)
  const lawn = lawnMaterial()
  const shrub = [],
    flowers = [],
    turf = [],
    patch = group(beds),
    dark = []
  const border = lawnEdging(patch)
  for (let sx of [-1, 1])
    for (let sz of [-1, 1]) {
      const x = sx * 26,
        z = sz * 19
      border(x, z)
      const geo = new T.PlaneGeometry(38, 24).rotateX(-Math.PI / 2)
      const uv = geo.attributes.uv
      for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 11.5, uv.getY(i) * 7.25)
      mesh(patch, geo, lawn, x, 0.196, z).castShadow = false
      for (let j = 0; j < 10; j++) {
        const a = x + (j % 2 ? 1 : -1) * (16 + rng()),
          b = z + (j / 10) * 22 - 10
        dark.push([a, 0.202, b, 4, 2.9, 1, 0, -1.57])
        shrub.push([a, b])
        for (let k = 0; k < 16; k++) {
          const x = a + 2.66 * rng() - 1.33,
            z = b + (rng() > 0.5 ? 1 : -1) * (0.48 + 0.24 * rng())
          const h = 0.065 + rng() * 0.12
          stick(patch, '#478137', V(x, 0.196, z), V(x, 0.196 + h, z), 0.006, 0.004, 3)
          flowers.push([x, 0.197 + h, z, 0.047, 0.028, 0.043, 0, 0, 0.85 + rng() * 0.46])
        }
      }
      for (let i = 0; i < 19; i++)
        for (let j = 0; j < 12; j++) turf.push([x - 18 + 2 * i, z - 11 + 2 * j])
    }
  bake(patch)

  const flat = shadow(beds, 0, 0, 0, 1, 1)
  flat.removeFromParent()
  pile(beds, card, flat.material, dark)
  const petal = new T.IcosahedronGeometry(1, 0)
  for (let i = 0; i < 3; i++)
    pile(
      beds,
      petal,
      new T.MeshLambertMaterial({ color: [0xffb639, 0xffecd6, 0xfa86c2][i] }),
      flowers.filter((_, n) => n % 3 === i),
    )
  const updateGrass = makeTurf(beds, turf, game, camera)
  const canopy = trees(scene, game, shrub, camera)
  pile(scene, card, flat.material, canopy.dabs)
  return () => {
    const p = game.p
    beds.visible = Math.hypot(p.x - square.x, p.z - square.z) < 164
    updateGrass()
    canopy.update()
  }
}
