import * as T from 'three'
import { group, box, stick, V, bake, cyl, mesh, tex, plane, rng } from './art.js'
import { viaduct } from './layout.js'
import { finish as m } from './materials.js'
export function mandela(scene, game, visible) {
  const all = group(scene)
  for (let [z, end] of [
    [105, 236.5],
    [236.5, 469.5],
  ]) {
    const g = group(all, (viaduct(z) + viaduct(end)) / 2, 0, (end + z) / 2)
    const length = Math.hypot(end - z, viaduct(end) - viaduct(z))
    g.rotation.y = Math.atan2(viaduct(end) - viaduct(z), end - z)
    box(g, m.road, 0, z === 105 ? -0.354 : -0.37, 0, 18, 0.76, length + 0.76)
    for (let s of [-1, 1]) {
      box(g, m.pavers, s * 7.3, 0.055, 0, 1.54, 0.16, length)
      box(g, m.yellow, s * 6.45, 0.048, 0, 0.128, 0.02, length)
      for (let y of [0.35, 0.67, 1.1]) box(g, '#858899', s * 7.84, y, 0, 0.09, 0.08, length)
      for (let t = -length / 2 + 8; t < length / 2; t += 23) {
        stick(g, m.pole, V(7.96 * s, 0.1, t), V(7.41 * s, 7.15, t), 0.116, 0.083)
        box(g, m.black, 7.38 * s, 7.18, t, 0.49, 0.13, 0.84)
        box(g, m.lamp, 7.38 * s, 7.106, t, 0.43, 0.045, 0.76)
      }
      for (let t = -length / 2; t < length / 2; t += 2)
        box(g, '#444950', s * 7.84, 0.6, t, 0.081, 1.2, 0.11)
    }
    for (let t = -length / 2 + 2; t < length / 2; t += 5)
      box(g, m.ivory, 0, 0.044, t, 0.131, 0.017, 2.38)
    bake(g)
  }
  const concrete = '#d0cccc'
  for (let [z, h] of [
    [297.45, 42],
    [390.65, 27],
  ]) {
    const g = group(all)
    for (let s of [-1, 1]) {
      const x = viaduct(z) + s * 8.35
      const head = V(x + s * 1.5, h, z)
      stick(g, concrete, V(x, -15, z), head, 1.22, 0.684, 14)
      for (let d of [-1, 1])
        for (let k = 0; k < 10; k++) {
          let dest = z + d * (15 + 4.52 * k)
          stick(
            g,
            '#c8c8bf',
            V(x + s * 1.5, h - 5.27 + 0.54 * k, z),
            V(viaduct(dest) + s * 8.45, 0.05, dest),
            0.069,
            0.069,
            6,
          )
        }
      cyl(g, '#ce4836', head.x, h + 0.23, z, 0.154, 0.45)
    }
    bake(g)
  }
  // Reuse whole train cars, down to roof vents and sprung bogies.
  const liveries = [0, 1, 2].map(
    (i) =>
      new T.MeshStandardMaterial({
        map: tex(1536, 240, (c, w, h) => {
          c.fillStyle = i ? '#482655' : '#c5c8c9'
          c.fillRect(0, 0, w, h)
          if (i) {
            for (const [dy, pigment] of [
              [-4, '#f6a82e'],
              [4, '#1196b6'],
              [166, '#e08e1b'],
            ]) {
              c.beginPath()
              c.moveTo(0, h)
              for (let j = 0; j <= w; j += 8)
                c.lineTo(j, dy + 83 + Math.sin(j * 0.0042 + (i - 1) * 3) * 74)
              c.lineTo(w, h)
              c.fillStyle = pigment
              c.fill()
            }
          } else {
            c.fillStyle = '#ca3825'
            c.fillRect(0, 153, w, 6)
            c.fillStyle = '#153464'
            c.fillRect(0, 165, w, 12)
          }
          for (let k = 0; k < 16; k++) {
            const x = 17 + k * 94
            if (k % 5 === 0) {
              c.fillStyle = '#463c3b'
              c.fillRect(x, 6, 86, 232)
              c.fillStyle = i ? '#f8a926' : '#829597'
              c.fillRect(x + 3, 9, 80, 225)
              c.fillStyle = '#31313a'
              c.fillRect(x + 41, 13, 3, 218)
            }
            c.fillStyle = '#171821'
            c.beginPath()
            c.roundRect(x + 9, 32, 69, 87, 8)
            c.fill()
            c.fillStyle = '#304056'
            c.fillRect(x + 12, 37, 62, 32)
            c.fillStyle = '#849495'
            c.fillRect(x + 11, 71, 65, 3)
          }
          c.fillStyle = '#373032'
          c.font = 'bold 16px sans-serif'
          c.fillText('GAUTENG   /   METRO', 1160, 219)
          for (let k = 0; k < 8000; k++) {
            c.fillStyle = k % 2 ? '#130c0933' : '#ffffff46'
            c.fillRect(rng() * w, rng() * h, 2, rng() * 3)
          }
        }),
        roughness: 0.42,
        metalness: 0.27,
      }),
  )
  const yard = group(all),
    track = group(yard)
  const gravel = m.road.clone()
  gravel.color.set('#938678')
  gravel.userData.meters = 3.25
  box(track, gravel, -111, -14.31, 317, 555, 0.64, 352)
  // A reusable, slightly arched steel roof, with exposed rain gutters.
  const roof = new T.CylinderGeometry(2.15, 2.15, 22.9, 13, 1, true, -0.764, 1.528)
    .rotateZ(Math.PI / 2)
    .rotateX(-Math.PI / 2)

  const metal = new T.MeshStandardMaterial({
    map: m.zinc.map,
    metalness: 0.55,
    roughness: 0.51,
    color: '#ced5df',
  })
  const temp = new T.Group()
  mesh(temp, roof, metal, 0, 1.88, 0)
  box(temp, m.beam, 0, 0.715, 0, 22.76, 0.31, 2.67)
  for (let k = -4; k <= 4; k++) {
    box(temp, m.aluminium, k * 2.41, 4.048, 0.24, 0.426, 0.132, 0.52)
    box(temp, m.beam, k * 2.41, 3.994, 0.24, 0.515, 0.074, 0.623)
  }
  for (let s of [-1, 1]) {
    box(temp, m.iron, s * 7.84, 0.57, 0, 3.32, 0.66, 2.31)
    for (let d of [-1, 1])
      cyl(temp, m.black, s * 7.84 + d, 0.446, 0, 0.448, 2.4, 0.448, 10).rotation.x = 1.571
    box(temp, m.iron, s * 11.52, 1.984, 0, 0.31, 2.476, 1.23)
    box(temp, metal, s * 11.385, 2.16, 0, 0.056, 2.68, 2.943)
    box(temp, m.iron, 0, 3.391, 1.453 * s, 22.83, 0.069, 0.076)
  }
  bake(temp, false)
  const sites = []
  const ties = new T.InstancedMesh(
    new T.PlaneGeometry(0.226, 2.36).rotateX(-Math.PI / 2),
    m.timber,
    23 * 426,
  )
  yard.add(ties)
  const tie = new T.Matrix4()
  for (let i = 0; i < 23; i++) {
    const z = 187 + i * 11.65
    for (let j = 0; j < 426; j++)
      ties.setMatrixAt(i * 426 + j, tie.makeTranslation(-337 + j * 1.1, -13.708, z))
    box(track, m.iron, -102, -13.88, z, 474, 0.195, 3.96)
    for (let side of [-1, 1])
      box(track, m.aluminium, -102, -13.75, z + 0.76 * side, 472, 0.15, 0.096)
    if (i % 4 === 3) {
      box(track, m.kerb, -117, -13.39, z + 3.52, 222, 0.87, 3.27)
      for (let k = -3; k < 4; k++) cyl(track, m.pole, -100 + 25 * k, -9.73, z + 3.73, 0.109, 7.59)
      box(track, m.iron, -100, -5.94, z + 3.73, 150, 0.04, 0.047)
    }
    if (i % 5 === 3) continue
    for (let j = -6; j <= 6; j++) {
      sites.push([-107 + 23.36 * j + Math.sin(i * 3.34) * 42, -13.66, z, i % 3])
    }
  }
  function fleetPart(geo, mat, list, rot = 0, side = 0) {
    const draw = new T.InstancedMesh(geo, mat, list.length),
      pose = new T.Object3D()
    for (const [k, [x, y, z]] of list.entries()) {
      pose.position.set(x, y + (side ? 2.094 : 0), z + side * 1.473)
      pose.rotation.y = rot
      pose.updateMatrix()
      draw.setMatrixAt(k, pose.matrix)
    }
    yard.add(draw)
    visible.register(draw)
  }
  for (let o of temp.children) if (o.isMesh) fleetPart(o.geometry, o.material, sites)
  for (let k = 0; k < 3; k++)
    for (let d of [-1, 1])
      fleetPart(
        new T.PlaneGeometry(22.78, 2.61),
        liveries[k],
        sites.filter((a) => a[3] === k),
        d < 0 ? Math.PI : 0,
        d,
      )
  // Concrete flyover and planted approach leading out of Bertha.
  for (let s of [-1, 1]) {
    const ver = group(track, viaduct(141.5) + s * 15.5, -0.156, 141.5)
    ver.rotation.y = 0.0512
    box(ver, m.kerb, 0, -0.18, 0, 13, 0.378, 71)
    box(ver, m.lawn, 0, 0.05, 0, 12, 0.13, 65)
    for (let j = 0; j < 6; j++) {
      const x = viaduct(122) + s * 29
      box(track, j % 2 ? m.brick : m.plaster, x, -0.67, 119 + j * 9, 12, 3.7, 8.85)
      box(track, m.beam, x, 1.235, 119 + j * 9, 12.5, 0.26, 9)
    }
    for (let j = 0; j < 4; j++) {
      let t = 126 + j * 17
      box(track, m.yellow, viaduct(t) + s * 5.34, 0.036, t, 0.149, 0.019, 12.38).rotation.y = 0.0512
    }
    for (let i = 0; i < 10; i++) {
      const t = 187 + (i * 2 + 0.53) * 11.65
      cyl(track, m.kerb, viaduct(t) + s * 4.6, -7, t, 1.13, 13.5, 1.47)
    }
  }
  bake(track, false)
  return () => {
    all.visible = game.p.z > -69
    yard.visible = game.p.z > 40
    ties.visible = game.p.z > 134 && game.quality !== 'Fast' && game.p.z < 462
  }
}
