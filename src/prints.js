import { grade } from './layout.js'
import * as T from 'three'
import { V, tex } from './art.js'
import { clamp } from './sim.js'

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
      { floor, h } = game.floorAt(x, z, p.y + 0.16)
    if (!floor || Math.abs(h - p.y) > 0.24) return
    // A single touchdown drives the impression and the sound, including
    // straddling the edge of grass, a bench, or a cast iron cover.
    if (floor.kind === 'taxi') game.send('taxiStep', p.speed / 9.6)
    else game.send('step', { surface: floor.type, front: f.front, speed: p.speed, sneak: p.sneak })
    if (floor.body || floor.kind === 'taxi') return
    const mark = slots[index]
    Object.assign(mark, {
      time: game.time,
      x,
      z,
      h,
      floor,
      offset: x - (floor.x || 0),
      yaw: p.yaw,
      // Scaled sole contact patch is 69 × 72 mm in front, 52 × 70 mm
      // behind. Allow for the transparent border of the stamp atlas.
      size: f.front ? 0.079 : 0.061,
      length: f.front ? 0.088 : 0.085,
    })
    if (floor.kind === 'bridge') {
      let j = 0
      while (j < floor.n - 1 && floor.points[j + 1].z > z) j++
      mark.offset = x - floor.at(z, 'x')
      mark.j = j
      mark.u = (z - floor.points[j].z) / (floor.points[j + 1].z - floor.points[j].z)
    }
    index = (index + 1) % count
  }
  // Normalised touchdown phases measured on the four individual GLB tracks.
  const phases = {
    Walk: [0.87, 0.46, 0.89, 0.34],
    Trot: [0, 0.54, 0.58, 0.13],
    Run: [0.055, 0.195, 0.708, 0.558],
    Sneak: [0.79, 0.29, 0.7, 0.22],
  }
  let gait = '',
    prior = 0
  return (clip, phase) => {
    const p = game.p,
      t = game.time
    const walking = p.grounded && p.speed > 0.22 && !p.attack && !p.riding && !p.tube
    if (walking && phases[clip]) {
      model.updateWorldMatrix(true, true)
      const span = gait === clip ? (phase - prior + 1) % 1 : phase
      for (let j = 0; j < feet.length; j++) {
        const f = feet[j]
        if (!span || (phase - phases[clip][j] + 1) % 1 >= span || t - f.last < 0.095) continue
        const a = f.position.setFromMatrixPosition(f.bone.matrixWorld)
        drop(f, a, p)
        f.last = t
      }
      gait = clip
      prior = phase
    } else gait = ''
    let n = 0
    for (const mark of slots) {
      const { time, floor, h, yaw, size } = mark,
        age = t - time
      if (age > 5.6) continue
      let { x, z } = mark,
        y = h
      normal.copy(up)
      if (floor.kind === 'road' && (z > 114 || z < -113)) normal.set(0, 1, -grade(z)).normalize()
      if (floor.kind === 'bridge') {
        const a = floor.points[mark.j],
          b = floor.points[mark.j + 1]
        x = mark.offset + a.x + mark.u * (b.x - a.x)
        z = a.z + mark.u * (b.z - a.z)
        y = a.y + mark.u * (b.y - a.y)
        normal.set(0, a.z - b.z, b.y - a.y).normalize()
      } else if (floor.kind === 'ramp') {
        const rise =
          floor.rise *
          (0.37 + (1.26 * ((x - floor.x) * floor.dx + (z - floor.z) * floor.dz)) / floor.len + 0.63)
        normal.set(-floor.dx * rise, floor.len, -floor.dz * rise).normalize()
      }
      dummy.position.set(x, y + 0.024, z)
      dummy.quaternion.setFromUnitVectors(up, normal)
      dummy.rotateY(-yaw)
      dummy.scale.set(size, 1, mark.length)
      dummy.updateMatrix()
      prints.setMatrixAt(n, dummy.matrix)
      prints.setColorAt(
        n,
        color.set(
          floor.type === 'moss' ? '#99ffea' : floor.type === 'crystal' ? '#ecfaff' : '#552834',
        ),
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
