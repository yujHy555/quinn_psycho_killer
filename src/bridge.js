import * as T from 'three'
import { bridgeBoards, post as timberPost } from './timber.js'
import { V, group, box, cyl, ball, ring, mesh, repeat, tex, bake } from './art.js'
import { finish as m } from './materials.js'
import { TAU } from './sim.js'

// A woven fibre tile in the local space of the ropes.
export function cord() {
  const braid = tex(256, 128, (c) => {
    c.fillStyle = '#85502d'
    c.fillRect(0, 0, 256, 128)
    c.transform(1, 0, -1, 1, 0, 0)
    for (let i = 0; i < 12; i++) {
      const x = i * 32,
        gr = c.createLinearGradient(x, 0, x + 32, 0)
      for (let [p, col] of [
        [0, '#7d4128'],
        [0.24, '#bf7741'],
        [0.49, '#ffcb84'],
        [0.83, '#de9b54'],
        [1, '#68341c'],
      ])
        gr.addColorStop(p, col)
      c.fillStyle = gr
      c.fillRect(x, 0, 32, 128)
      c.fillStyle = '#662e214f'
      for (let j = 1; j < 8; j++) c.fillRect(x + 4 * j, 0, 1, 128)
    }
  })
  return new T.MeshStandardMaterial({
    map: repeat(braid, 2, 1),
    bumpMap: braid,
    bumpScale: 0.017,
    roughness: 0.83,
  })
}
// Geometry is allocated only once. Each end ring lives in a post socket,
// independent of the pitch of the first and last boards.
function handrail(root, bridge, side, height, radius) {
  const rows = bridge.points.length,
    sides = 8
  const b = new T.BufferGeometry(),
    p = new T.BufferAttribute(new Float32Array(rows * (sides + 1) * 3), 3)
  const uv = [],
    idx = []
  for (let i = 0; i < rows; i++)
    for (let k = 0; k <= sides; k++) {
      const n = i * (sides + 1) + k
      uv.push(i * 0.65, k / sides)
      if (i * k) idx.push(n - sides - 2, n - 1, n, n - sides - 2, n, n - sides - 1)
    }
  b.setIndex(idx)
  b.setAttribute('position', p)
  b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const obj = mesh(root, b, m.cord, 0, 0, 0)
  obj.frustumCulled = false
  return () => {
    for (let i = 0; i < rows; i++) {
      const v = bridge.points[i],
        x = v.x + (i === 0 || i === rows - 1 ? 1.53 : 1.406) * side
      for (let k = 0; k <= sides; k++) {
        const a = (k * TAU) / sides
        p.setXYZ(
          i * (sides + 1) + k,
          x + Math.cos(a) * radius,
          v.y + height + Math.sin(a) * radius,
          v.z,
        )
      }
    }
    p.needsUpdate = true
    b.computeVertexNormals()
  }
}
export function makeBridge(scene, game) {
  const root = group(scene),
    b = game.bridge,
    fixtures = group(root),
    ropes = []
  const bolt = m.gold
  for (let s of [-1, 1]) {
    for (let i of [0, 1]) {
      const post = group(fixtures, b.x + s * 1.53, b.top, b.z + b.d * (0.5 - i))
      timberPost(post, 0, 0.742, 0, 0.182, 1.484, 14 + i * 3 + s)
      cyl(post, m.beam, 0, 0.082, 0, 0.23, 0.164, 0.218, 18)
      cyl(post, bolt, 0, 0.171, 0, 0.212, 0.039, 0.206, 20)
      cyl(post, bolt, 0, 1.49, 0, 0.2, 0.072, 0.192, 20)
      ball(post, bolt, 0, 1.52, 0, 0.176, 0.156, 0.176, 2)
      for (let h of [0.48, 1.108]) {
        cyl(post, m.beam, 0, h, 0, 0.192, 0.16, 0.192, 20)
        for (let k of [-1, 0, 1])
          ring(post, m.cord, 0, h + k * 0.063, 0, 0.202, 0.035, 22).rotation.x = Math.PI / 2
        cyl(post, bolt, 0, h, (i ? 1 : -1) * 0.195, 0.083, 0.13, 0.083, 14).rotation.x = Math.PI / 2
      }
    }
    for (let h of [0.48, 1.108]) ropes.push(handrail(root, b, s, h, h > 0.7 ? 0.052 : 0.029))
  }
  bake(fixtures)
  const boards = bridgeBoards(b.n)
  const bolts = new T.InstancedMesh(new T.CylinderGeometry(0.041, 0.048, 0.018, 6), m.beam, b.n * 2)
  const drop = new T.InstancedMesh(new T.CylinderGeometry(0.038, 0.041, 1.171, 8), m.cord, b.n)
  const tie = new T.InstancedMesh(new T.TorusGeometry(0.059, 0.024, 5, 12), m.cord, b.n)
  const frame = new T.Object3D(),
    point = V()
  for (const part of [boards, bolts, drop, tie]) {
    root.add(part)
    part.frustumCulled = false
    part.castShadow = part.receiveShadow = true
  }
  for (let i = 0; i < b.n; i++)
    boards.setColorAt(i, new T.Color().setScalar(0.76 + 0.237 * Math.abs(Math.sin(i * 4))))
  return () => {
    root.visible = Math.hypot(game.p.z - b.z, game.p.x - b.x) < 110
    if (!root.visible) return
    const idle = Math.abs(game.p.x - b.x) >= 48 || Math.abs(game.p.z - b.z) >= 48
    if (idle && root.userData.idle) return
    root.userData.idle = idle
    for (const step of ropes) step()
    for (let i = 0; i < b.n; i++) {
      const a = b.points[i],
        c = b.points[i + 1]
      frame.rotation.set(Math.atan2(c.y - a.y, a.z - c.z), 0, 0)
      frame.position.set((a.x + c.x) / 2, (a.y + c.y) * 0.5, (a.z + c.z) * 0.5)
      frame.scale.set(1, 1, (Math.hypot(c.y - a.y, a.z - c.z) - 0.016) / 0.44)
      frame.updateMatrix()
      frame.matrix.setPosition(point.set(0, -0.084, 0).applyMatrix4(frame.matrix))
      boards.setMatrixAt(i, frame.matrix)
      for (let j = 0; j < 2; j++) {
        const sign = j ? 1 : -1
        frame.matrix.setPosition(
          frame.position.x + sign * 1.272,
          frame.position.y + 0.006,
          frame.position.z,
        )
        bolts.setMatrixAt(i * 2 + j, frame.matrix)
        if (i % 2 === 1) {
          frame.matrix.makeTranslation(a.x + 1.406 * sign, a.y + 0.544, a.z)
          drop.setMatrixAt(i - 1 + j, frame.matrix)
          frame.matrix.makeTranslation(a.x + 1.406 * sign, a.y + 1.108, a.z)
          tie.setMatrixAt(i - 1 + j, frame.matrix)
        }
      }
    }
    for (const part of [boards, bolts, drop, tie]) part.instanceMatrix.needsUpdate = true
  }
}
