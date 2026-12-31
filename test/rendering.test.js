import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Bone, Skeleton, SkinnedMesh, Mesh, Vector3, Raycaster } from 'three'
import { syncSkin } from '../src/stance.js'
import { roadbed } from '../src/roadbed.js'
import { coverGeometry } from '../src/covers.js'
import { asphalt, pits, pitRadius, within, ballastY, elevation, viaduct } from '../src/layout.js'
import { Game } from '../src/drive.js'

test('a cached shadow cannot leave the skin behind the moving helmet', () => {
  const bone = new Bone()
  const mesh = new SkinnedMesh()
  mesh.bind(new Skeleton([bone]))
  const rig = mesh.skeleton
  syncSkin(mesh)
  mesh.onBeforeRender() // The first pass may precede the bone texture allocation.
  rig.computeBoneTexture()
  let cached = -1
  function updateOnce(frame) {
    if (frame === cached) return
    rig.update()
    cached = frame
  }
  for (let i = 0; i < 100; i++) {
    bone.position.set(-100 + 0.21 * i, 1.2, Math.sin(i * 0.1))
    bone.rotation.y = 0.04 * i
    bone.updateMatrixWorld()
    // WebGLRenderer r180 increments the ID after projection but before shadows.
    const previous = rig.boneTexture.version
    updateOnce(i)
    if (i % 5 === 0) updateOnce(i + 1)
    const current = rig.boneTexture.version
    mesh.onBeforeRender()
    assert.equal(rig.boneTexture.version, current + Number(current === previous))
    for (let k = 0; k < 16; k++)
      assert.equal(rig.boneMatrices[k], Math.fround(bone.matrixWorld.elements[k]))
  }
  rig.dispose()
})

test('the road has no gaps or extra surfaces at the pothole seams', () => {
  const road = roadbed()
  const p = road.attributes.position
  const edges = new Map()
  const counts = pits.map(() => 0)
  for (let i = 0; i < road.index.count; i += 3) {
    const a = road.index.getX(i),
      b = road.index.getX(i + 1),
      c = road.index.getX(i + 2)
    const area =
      (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) -
      (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))
    assert.ok(area > 0)
    for (const [l, r] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = Math.min(l, r) * p.count + Math.max(l, r)
      edges.set(key, (edges.get(key) || 0) + 1)
    }
    const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3
    const z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3
    const y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3
    for (const [id, pit] of pits.entries()) {
      if (pitRadius(pit, x, z) > 1.1) continue
      counts[id]++
      assert.ok(Math.abs(y - asphalt(x, z)) < 0.01)
    }
  }
  for (const [key, n] of edges) {
    const a = Math.floor(key / p.count),
      b = key % p.count
    const boundary =
      Math.abs(p.getX(a) + p.getX(b)) === 309 || Math.abs(p.getZ(a) + p.getZ(b)) === 227
    assert.equal(n, boundary ? 1 : 2)
  }
  assert.ok(counts.every((n) => n > 0))
  road.computeBoundingBox()
  assert.ok(road.boundingBox.min.y > -0.35)
  road.dispose()
})

test('both depressions are drivable along their street without launching the cart', () => {
  for (const pit of pits) {
    const g = new Game()
    const x = Number(pit.x < 0),
      z = 1 - x
    Object.assign(g.p, {
      x: pit.x - 3 * x,
      z: pit.z - 3 * z,
      yaw: x ? Math.PI / 2 : Math.PI,
      vx: 11 * x,
      vz: 11 * z,
      speed: 11,
    })
    let lowest = 0
    for (let i = 0; i < 60; i++) {
      g.step({ z: -1 })
      assert.ok(g.p.grounded)
      lowest = Math.min(lowest, g.p.y)
    }
    assert.ok(lowest < -0.13 && g.p.y > -0.02)
  }
})

test('the six cast lids line up with tyre contact, clear the tarmac and have no overlapping props', () => {
  const { city } = new Game()
  const road = new Mesh(roadbed())
  const covers = city.props.filter((o) => o.kind === 'cover' && o.base < 0)
  assert.equal(covers.length, 6)
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  for (const r of covers) {
    assert.equal(r.radius, 0.51)
    assert.equal(r.w, 2 * r.radius)
    assert.equal(r.d, 2 * r.radius)
    assert.ok(!city.solids.some((s) => s !== r && within(s, r.x, r.z, r.radius)))
    const lid = new Mesh(coverGeometry(r.radius, r.top - r.base))
    lid.position.set(r.x, r.base, r.z)
    lid.updateMatrixWorld()
    for (let i = 0; i < 8; i++) {
      const a = (2 * Math.PI * i) / 8
      for (const fraction of [0.4, 0.91, 0.967]) {
        ray.ray.origin.set(
          r.x + r.radius * fraction * Math.cos(a),
          1,
          r.z + r.radius * fraction * Math.sin(a),
        )
        const surface = ray.intersectObject(lid)[0].point.y
        const tar = ray.intersectObject(road)[0].point.y
        assert.ok(surface - tar > 0.002 && surface - tar < 0.025)
        if (fraction < 0.8) assert.ok(Math.abs(surface - r.top) < 1e-6)
      }
    }
  }
})

test('each siding stays level from the west end of the yard to the city skyline', () => {
  for (let k = 0; k < 23; k++) {
    const z = 187 + k * 11.65
    const datum = ballastY(viaduct(z)) + elevation(viaduct(z), z)
    for (const x of [-388.5, -338, 0, 134, 166.5]) {
      assert.ok(Math.abs(ballastY(x) + elevation(x, z) - datum) < 1e-6)
    }
  }
})
