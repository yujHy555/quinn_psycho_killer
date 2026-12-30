import { trees } from './trees.js'
import { lawnMaterial, turf as makeTurf } from './turf.js'
import * as T from 'three'
import { group, mesh, box, V, rng, stick, bake, shadow } from './art.js'
import { finish as m } from './materials.js'
import { square } from './layout.js'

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
  for (let sx of [-1, 1])
    for (let sz of [-1, 1]) {
      const x = sx * 26,
        z = sz * 19
      box(patch, m.stone, x, 0.139, z, 38.66, 0.095, 24.66)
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
