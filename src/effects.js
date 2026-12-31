import { rush } from './rush.js'
import { chassis, exhaust } from './basket.js'
import * as T from 'three'
import { V, tex, group } from './art.js'
import { clamp } from './sim.js'
export function effects(scene, g) {
  const speedLines = rush(scene)
  const origin = new T.Object3D(),
    nozzle = V()
  const vertices = new T.BufferGeometry(),
    count = 360,
    colors = new T.BufferAttribute(new Float32Array(count * 6), 3)
  const pos = new T.BufferAttribute(new Float32Array(count * 6), 3)
  vertices.setAttribute('position', pos)
  vertices.setAttribute('color', colors)
  const rays = new T.LineSegments(
    vertices,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  rays.frustumCulled = false
  scene.add(rays)
  const sparks = Array.from({ length: count }, () => ({ life: 0 })),
    cursor = new T.Object3D()
  const tread = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const marks = new T.InstancedMesh(
    tread,
    new T.MeshBasicMaterial({
      color: '#211823',
      opacity: 0.4,
      transparent: true,
      depthWrite: false,
    }),
    410,
  )
  marks.count = 0
  marks.frustumCulled = false
  scene.add(marks)
  const mat = tex(64, 64, (c) => {
    let gradient = c.createRadialGradient(32, 32, 1, 32, 32, 32)
    gradient.addColorStop(0, 'white')
    gradient.addColorStop(0.42, '#fff7')
    gradient.addColorStop(1, '#fff0')
    c.fillStyle = gradient
    c.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 43; i++) {
      const a = Math.random() * 6.28,
        r = Math.random() * 21
      c.save()
      c.translate(32 + r * Math.cos(a), 32 + r * Math.sin(a))
      c.scale(0.33, 0.33)
      c.translate(-32, -32)
      c.globalAlpha = 0.32
      c.fillRect(0, 0, 64, 64)
      c.restore()
    }
  })
  const smoke = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: mat,
      color: '#efe4dc',
      opacity: 0.16,
      transparent: true,
      depthWrite: false,
    }),
    64,
  )
  smoke.frustumCulled = false
  scene.add(smoke)
  const puffs = Array.from({ length: 64 }, () => ({ life: 0, pos: V() }))
  let index = 0,
    idx = 0,
    start = 0,
    last = 0,
    boost = 0,
    previous = [V(), V()]
  function burst(amount, jet) {
    const p = g.p,
      x = Math.sin(p.yaw),
      z = -Math.cos(p.yaw)
    if (jet) {
      chassis(origin, p, p)
      origin.updateMatrix()
    }
    for (let i = 0; i < amount; i++) {
      const dir = i % 2 === 0 ? 1 : -1,
        f = jet ? -0.48 : Math.random() < 0.75 ? -0.39 : 0.36,
        side = dir * (jet ? 0.28 : 0.245),
        a = sparks[index++ % count],
        speed = jet ? 9 : 2 + Math.random() * 6
      const r = (Math.random() - 0.5) * (jet ? 0.6 : 7)
      if (jet) nozzle.fromArray(exhaust(dir, g.profile.boost > 0)).applyMatrix4(origin.matrix)
      Object.assign(a, {
        x: jet ? nozzle.x : p.x + x * f - z * side,
        y: jet ? nozzle.y : p.y + 0.091,
        z: jet ? nozzle.z : p.z + z * f + x * side,
        vx: p.vx * 0.68 - x * speed - r * z,
        vy: jet ? (Math.random() - 0.45) * 0.87 : Math.random() * 3.71,
        vz: p.vz * 0.68 - z * speed + r * x,
        ground: p.y,
        jet,
        life: (jet ? 0.164 : 0.61) * (0.38 + Math.random() * 0.62),
      })
    }
  }
  function draw(dt, cam, warm) {
    speedLines(g.p, dt, cam, warm)
    const p = g.p
    let active = p.riding && p.grounded && p.speed > 3 && p.drift > 0.21
    if (active || p.boosting) {
      burst(Math.ceil((active ? 115 : 200) * dt), p.boosting)
      if (p.boosting && g.time - last > 0.102) {
        g.send('boost')
        last = g.time
      }
    }
    for (let i = 0; i < 2; i++) {
      let u = Math.sin(p.yaw),
        v = -Math.cos(p.yaw),
        side = i === 0 ? -0.279 : 0.279
      let loc = V(p.x - u * 0.37 - v * side, p.y + 0.038, p.z - v * 0.37 + u * side)
      loc.y = g.floorAt(loc.x, loc.z, p.y + 0.295).h + 0.039
      const a = previous[i],
        d = loc.distanceTo(a)
      if (p.boosting) {
        nozzle.fromArray(exhaust(i ? 1 : -1, g.profile.boost > 0)).applyMatrix4(origin.matrix)
        const puff = puffs[start++ % 64]
        puff.pos.copy(nozzle)
        puff.pos.x -= u * 0.55
        puff.pos.z -= v * 0.55
        puff.life = 0.483
      }
      if (active && p.floor?.kind !== 'taxi' && d > 0.111 && d < 2.9) {
        cursor.position.lerpVectors(a, loc, 0.5)
        cursor.scale.set(0.081, 1, d + 0.033)
        cursor.rotation.set(0, Math.atan2(loc.x - a.x, loc.z - a.z), 0)
        cursor.updateMatrix()
        marks.setMatrixAt(idx++ % 410, cursor.matrix)
        marks.count = Math.min(410, idx)
        marks.instanceMatrix.needsUpdate = true
        const puff = puffs[start++ % 64]
        puff.pos.copy(loc)
        puff.life = 0.7
      }
      if (!active || d > 0.111) a.copy(loc)
    }
    let n = 0
    for (let q of puffs) {
      if (q.life <= 0) continue
      q.life -= dt
      q.pos.y += dt * 0.51
      cursor.position.copy(q.pos)
      cursor.scale.setScalar(0.19 + 0.98 * Math.sin(Math.PI * (1 - q.life / 0.7)))
      cursor.quaternion.copy(cam.quaternion)
      cursor.updateMatrix()
      smoke.setMatrixAt(n++, cursor.matrix)
    }
    smoke.count = n
    smoke.instanceMatrix.needsUpdate = true
    let j = 0
    for (let a of sparks) {
      if (a.life <= 0) continue
      a.life -= dt
      a.x += dt * a.vx
      a.z += dt * a.vz
      a.y += dt * a.vy
      if (!a.jet) {
        a.vy -= dt * 12
        if (a.y < a.ground + 0.02) {
          a.vy = Math.abs(a.vy) * 0.46
          a.y = a.ground + 0.025
        }
      }
      let t = clamp(a.life * 6, 0, 1),
        length = a.jet ? 0.056 : 0.041
      pos.setXYZ(j, a.x, a.y, a.z)
      colors.setXYZ(
        j++,
        a.jet ? 0.22 * t : 2 * t,
        a.jet ? 1.43 * t : t * 0.83,
        a.jet ? 2 * t : 0.15 * t,
      )
      pos.setXYZ(
        j,
        a.x - length * (a.vx - p.vx * 0.7),
        a.y - length * a.vy,
        a.z - length * (a.vz - p.vz * 0.7),
      )
      colors.setXYZ(j++, a.jet ? 0.1 : t * 0.8, 0.17 * t, a.jet ? t : 0)
    }
    vertices.setDrawRange(0, j)
    pos.needsUpdate = colors.needsUpdate = true
  }
  return { draw, burst }
}
