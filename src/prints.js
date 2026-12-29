import * as T from 'three'
import { V, tex } from './art.js'
import { clamp, deckHeight } from './sim.js'
import { altitude, trail } from './trail.js'

const stamp = tex(128, 128, (c) => {
  c.fillStyle = 'white'
  for (const [x, y, a] of [
    [20, 52, -0.55],
    [48, 28, -0.22],
    [80, 28, 0.22],
    [108, 52, 0.55],
  ]) {
    c.beginPath()
    c.ellipse(x, y, 11, 16, a, 0, Math.PI * 2)
    c.fill()
  }
  c.beginPath()
  c.moveTo(64, 56)
  c.bezierCurveTo(46, 55, 39, 74, 30, 86)
  c.bezierCurveTo(18, 107, 37, 122, 52, 114)
  c.quadraticCurveTo(64, 108, 76, 114)
  c.bezierCurveTo(91, 122, 110, 107, 98, 86)
  c.bezierCurveTo(89, 74, 82, 55, 64, 56)
  c.fill()
})
// Every paw is sampled at its own animated touchdown. Hold the impression in
// platform coordinates so that a moving crystal or a flexing plank carries it.
export function pawTrail(scene, game, model) {
  const feet = ['front_leg_foot_l', 'front_leg_foot_r', 'back_leg_toe_l', 'back_leg_toe_r'].map(
    (name, i) => ({
      bone: model.getObjectByName(name),
      front: i < 2,
      raised: true,
      last: -1,
      position: V(),
    }),
  )
  const count = 48,
    slots = Array.from({ length: count }, () => ({ time: -99 })),
    dummy = new T.Object3D()
  const geo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const fade = new T.InstancedBufferAttribute(new Float32Array(count), 1)
  geo.setAttribute('strength', fade)
  const ink = new T.MeshBasicMaterial({
    map: stamp,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  ink.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute float strength; varying float opacityAtPaw;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nopacityAtPaw=strength;',
      )
    s.fragmentShader =
      'varying float opacityAtPaw;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.a*=opacityAtPaw;',
      )
  }
  const prints = new T.InstancedMesh(geo, ink, count)
  prints.name = 'Paw prints'
  prints.frustumCulled = false
  prints.count = 0
  prints.renderOrder = 2
  prints.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(prints)
  const normal = V(),
    up = V(0, 1, 0),
    color = new T.Color()
  let index = 0
  function drop(f, at, p) {
    const { x, z } = at,
      { floor, h } = game.floorAt(x, z, p.y)
    if (
      !floor ||
      floor.body ||
      floor.kind === 'shroom' ||
      floor.kind === 'rock' ||
      Math.abs(h - p.y) > 0.24
    )
      return
    const mark = slots[index]
    Object.assign(mark, {
      time: game.time,
      x,
      z,
      h,
      floor,
      offset: x - (floor.x || 0),
      yaw: p.yaw,
      size: f.front ? 0.185 : 0.16,
    })
    if (floor === game.bridge) {
      let j = 0
      while (j < floor.n - 1 && floor.points[j + 1].z > z) j++
      mark.offset = x - floor.at(z, 'x')
      mark.j = j
      mark.u = (z - floor.points[j].z) / (floor.points[j + 1].z - floor.points[j].z)
    }
    index = (index + 1) % count
  }
  return () => {
    const p = game.p,
      t = game.time
    const walking = p.grounded && p.speed > 0.22 && !p.attack && !p.riding && !p.tube
    if (walking) model.updateWorldMatrix(true, true)
    for (const f of feet) {
      if (!walking) {
        f.raised = true
        continue
      }
      const a = f.position.setFromMatrixPosition(f.bone.matrixWorld)
      const elevation = a.y - game.floorAt(a.x, a.z, p.y + 0.17).h - 0.026
      const limit = f.front ? 0.031 : p.speed > 6.3 ? 0.094 : 0.035
      if (elevation > limit + 0.007) f.raised = true
      else if (f.raised && elevation <= limit && t - f.last > 0.19) {
        drop(f, a, p)
        f.last = t
        f.raised = false
      }
    }
    let n = 0
    for (const mark of slots) {
      const { time, floor, h, yaw, size } = mark,
        age = t - time
      if (age > 5.6) continue
      let { x, z } = mark,
        y = h
      normal.copy(up)
      if (floor === game.bridge) {
        const a = floor.points[mark.j],
          b = floor.points[mark.j + 1]
        x = mark.offset + a.x + mark.u * (b.x - a.x)
        z = a.z + mark.u * (b.z - a.z)
        y = a.y + mark.u * (b.y - a.y)
        normal.set(0, a.z - b.z, b.y - a.y).normalize()
      } else if (floor.kind === 'deck') {
        y = deckHeight(floor, z)
        normal.set(0, floor.d, floor.north - floor.south).normalize()
      } else if (floor.type === 'moss') {
        const row = trail(floor, z)
        normal
          .set(
            altitude(row, x - 0.09, z) - altitude(row, x + 0.09, z),
            0.18,
            altitude(trail(floor, z - 0.09), x, z - 0.09) -
              altitude(trail(floor, z + 0.09), x, z + 0.09),
          )
          .normalize()
      } else if (floor.type === 'crystal') x = floor.x + mark.offset
      dummy.position.set(x, y + 0.024, z)
      dummy.quaternion.setFromUnitVectors(up, normal)
      dummy.rotateY(-yaw)
      dummy.scale.setScalar(size)
      dummy.updateMatrix()
      prints.setMatrixAt(n, dummy.matrix)
      prints.setColorAt(
        n,
        color.set(floor.type === 'moss' ? '#99ffea' : floor.type === 'crystal' ? '#ecfaff' : '#552834'),
      )
      fade.setX(n, clamp((5.6 - age) * 0.45, 0, 1) * (floor.type === 'wood' ? 0.56 : 0.75))
      n++
    }
    prints.count = n
    if (n) {
      prints.instanceMatrix.needsUpdate = true
      prints.instanceColor.needsUpdate = true
      fade.needsUpdate = true
    }
  }
}
