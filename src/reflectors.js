import { grade } from './layout.js'
import * as T from 'three'
import { mesh, box, plane, tex, bake } from './art.js'
import { finish as m } from './materials.js'

// A low cast shell with two inset sloped reflectors and protected shoulders.
export function markers(scene, positions, visibility) {
  const sample = new T.Group()
  const pos = [],
    idx = []
  for (const [w, d, y] of [
    [0.057, 0.066, -0.004],
    [0.054, 0.061, 0.009],
    [0.041, 0.032, 0.029],
  ]) {
    for (const [x, z] of [
      [-1, -0.74],
      [-0.73, -1],
      [0.73, -1],
      [1, -0.74],
      [1, 0.74],
      [0.73, 1],
      [-0.73, 1],
      [-1, 0.74],
    ])
      pos.push(x * w, y, z * d)
  }
  for (let i = 0; i < 16; i++) {
    const j = (i & ~7) + ((i + 1) % 8)
    idx.push(i, i + 8, j, j, i + 8, j + 8)
  }
  for (let i = 1; i < 7; i++) idx.push(16, 17 + i, 16 + i)
  const shell = new T.BufferGeometry()
  shell.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  shell.setIndex(idx)
  const casting = shell.toNonIndexed()
  casting.computeVertexNormals()
  mesh(
    sample,
    casting,
    new T.MeshStandardMaterial({ metalness: 0.7, roughness: 0.39, color: 0xb7af9b }),
    0,
    0,
    0,
  )
  const map = tex(160, 48, (c, w, h) => {
    c.fillStyle = '#ea8011'
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 14; i++) {
        const x = 12 * i + (j % 2) * 6,
          y = 12 * j
        c.fillStyle = '#fffbc2'
        c.fillRect(x, y, 11, 11)
        c.fillStyle = '#efaa35'
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 11, y + 11)
        c.lineTo(x, y + 11)
        c.fill()
        c.fillStyle = '#ffeba2'
        c.fillRect(x + 4, y + 3, 4, 5)
      }
  })
  const lens = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffe5a1,
    roughness: 0.12,
    metalness: 0.12,
  })
  for (const side of [-1, 1]) {
    const bezel = box(sample, '#323335', 0, 0.02, 0.0477 * side, 0.076, 0.031, 0.003)
    bezel.rotation.x = side === 1 ? -0.967 : Math.PI + 0.967
    plane(sample, lens, 0, 0.022, 0.0493 * side, 0.067, 0.024, bezel.rotation.x)
    box(sample, m.aluminium, side * 0.032, 0.029, 0, 0.005, 0.004, 0.044)
  }
  bake(sample, false)
  for (const o of sample.children) {
    const draw = new T.InstancedMesh(o.geometry, o.material, positions.length)
    const mat = new T.Matrix4()
    const turn = new T.Matrix4()
    positions.forEach(({ x, y, z, yaw }, i) => {
      mat.makeRotationX(-Math.atan(grade(z))).multiply(turn.makeRotationY(yaw))
      draw.setMatrixAt(i, mat.setPosition(x, y + 0.002, z))
    })
    draw.name = 'Centre line studs'
    draw.userData.distance = 60
    scene.add(draw)
    visibility.register(draw)
  }
  return (clock) => {
    const night = Math.min(1, Math.max(0, (Math.abs(clock - 720) - 320) / 51))
    lens.emissiveIntensity = 0.125 + night * 2.6
  }
}
