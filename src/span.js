import * as T from 'three'
import { group, box, stick, V, bake, cyl, tex, rng, mesh } from './art.js'
import { coachShell } from './coach.js'
import { approach } from './descent.js'
import { viaduct, deckY, yardDrop, slopeX, railOffset, ballastY } from './layout.js'
import { finish as m } from './materials.js'
export function mandela(scene, game, visible, dashes) {
  const all = group(scene)
  approach(all, dashes)
  const concrete = '#d0cccc'
  for (let [z, h] of [
    [297.45, 42],
    [390.65, 27],
  ]) {
    const g = group(all, 0, -yardDrop, 0)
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
            V(x + s * 1.5 * (1 - (5.27 - 0.54 * k) / (h + 15)), h - 5.27 + 0.54 * k, z),
            V(viaduct(dest) + s * 8.45, 0.05, dest),
            0.069,
            0.069,
            6,
          )
        }
      cyl(g, '#ce4836', head.x, h + 0.23, z, 0.154, 0.45)
    }
    // The head frames join the pylons well above the vehicle envelope.
    const anchor = (side, y) => V(viaduct(z) + side * (8.35 + (1.5 * (y + 15)) / (h + 15)), y, z)
    const levels = [h * 0.37, h * 0.61, h * 0.85]
    for (const y of levels) stick(g, concrete, anchor(-1, y), anchor(1, y), 0.173, 0.173, 8)
    for (const s of [-1, 1])
      for (let j = 1; j < levels.length; j++)
        stick(g, concrete, anchor(s, levels[j - 1]), anchor(-s, levels[j]), 0.073, 0.073, 5)
    bake(g)
  }
  // The windows, door panels, lettering and livery live on the side skins.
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
  const yard = group(all, 0, -yardDrop, 0),
    track = group(yard),
    rails = group(track)
  // The rail yard is level across the tracks. Applying the 4.7% street
  // grade all the way to the east boundary would bury the skyline.
  const level = new T.Matrix4().makeShear(-slopeX, 0, 0, 0, 0, 0)
  level.setPosition(0, railOffset(0), 0)
  rails.matrixAutoUpdate = false
  rails.matrix.copy(level)
  const gravel = m.road.clone()
  gravel.color.set('#938678')
  gravel.userData.meters = 3.25
  box(rails, gravel, -111, -14.31, 317, 555, 0.64, 352)
  // Keep the zinc and the nine pressed vents, without hundreds of
  // tiny boxes per coach. Depth, seams and contact shadows are baked once.
  const shell = coachShell()
  const metal = new T.MeshStandardMaterial({
    map: tex(1536, 224, (c, w, h) => {
      for (let x = 0; x < w; x += 256) c.drawImage(m.zinc.map.image, x, 0, 256, h)
      for (const y of [1, h - 4]) {
        c.fillStyle = '#233040af'
        c.fillRect(0, y, w, 3)
        c.fillStyle = '#fafafaaa'
        c.fillRect(0, y - 1, w, 1)
      }
      for (let j = -4; j <= 4; j++) {
        const x = w / 2 + (j * 2.41 * w) / 22.78
        c.fillStyle = '#2a313f66'
        c.fillRect(x - 17, 78, 39, 44)
        c.fillStyle = '#3b4046'
        c.fillRect(x - 17, 75, 34, 40)
        c.fillStyle = '#c9cdd1'
        c.fillRect(x - 15, 77, 30, 33)
        c.fillStyle = '#f1f2f3'
        c.fillRect(x - 15, 77, 30, 3)
        c.fillStyle = '#6e7275'
        for (let i = 0; i < 6; i++) c.fillRect(x - 11, 83 + 4 * i, 22, 1.4)
      }
    }),
    metalness: 0.55,
    roughness: 0.51,
    color: '#ced5df',
  })
  const sites = []
  // One mapped ballast strip per track replaces 9,798 individual sleepers.
  // Paint the timber, rail clips and their contact shadows at metre scale.
  const bedMap = tex(512, 448, (c, w, h) => {
    c.fillStyle = '#4c4341'
    c.fillRect(0, 0, w, h)
    c.globalAlpha = 0.34
    c.drawImage(m.road.map.image, 0, 0, w, h)
    c.globalAlpha = 1
    for (let x = 64; x < w; x += 128) {
      c.fillStyle = '#201a19ab'
      c.fillRect(x - 15, 89, 34, 276)
      c.drawImage(m.timber.map.image, x - 13, 91, 26, 266)
      for (const y of [138, 310]) {
        c.fillStyle = '#302d2b'
        c.fillRect(x - 10, y - 13, 20, 26)
        c.fillStyle = '#9b8b75'
        c.fillRect(x - 8, y - 11, 16, 22)
      }
    }
  })
  bedMap.wrapS = T.RepeatWrapping
  bedMap.repeat.x = 107
  bedMap.anisotropy = 4
  const sleepers = new T.MeshLambertMaterial({ map: bedMap })
  const bedGeo = new T.PlaneGeometry(470.8, 3.96).rotateX(-Math.PI / 2)
  for (let i = 0; i < 23; i++) {
    const z = 187 + i * 11.65
    mesh(rails, bedGeo, sleepers, -102, -13.81, z)
    for (let side of [-1, 1])
      box(rails, m.aluminium, -102, -13.75, z + 0.76 * side, 472, 0.15, 0.096)
    if (i % 4 === 3) {
      box(rails, m.kerb, -117, -13.39, z + 3.52, 222, 0.87, 3.27)
      for (let k = -3; k < 4; k++) cyl(rails, m.pole, -100 + 25 * k, -9.73, z + 3.73, 0.109, 7.59)
      box(rails, m.iron, -100, -5.94, z + 3.73, 150, 0.04, 0.047)
    }
    if (i % 5 === 3) continue
    for (let j = -6; j <= 6; j++) {
      sites.push([-107 + 23.36 * j + Math.sin(i * 3.34) * 42, -13.675, z, i % 3])
    }
  }
  function fleetPart(geo, mat, list) {
    const draw = new T.InstancedMesh(geo, mat, list.length),
      pose = new T.Matrix4()
    list.forEach(([x, y, z], k) =>
      draw.setMatrixAt(k, pose.makeTranslation(x, y, z).premultiply(level)),
    )
    draw.name = 'Metro coaches'
    draw.userData.distance = 341
    yard.add(draw)
    visible.register(draw, -yardDrop)
  }
  fleetPart(shell.roof, metal, sites)
  fleetPart(shell.chassis, new T.MeshLambertMaterial({ vertexColors: true }), sites)
  for (let k = 0; k < 3; k++)
    fleetPart(
      shell.sides,
      liveries[k],
      sites.filter((a) => a[3] === k),
    )
  // Seat each crosshead on a pair of piers in the gaps between tracks.
  for (const t of [
    128,
    160,
    ...Array.from({ length: 11 }, (_, i) => 187 + (i * 2 + 0.53) * 11.65),
    452,
  ]) {
    const bent = group(track, viaduct(t), 0, t)

    const deck = deckY(t) + yardDrop - 0.75
    box(bent, m.kerb, 0, deck - 0.54, 0, 15.9, 1.08, 2.61).rotation.x = -Math.atan(
      (deckY(t + 1) - deckY(t - 1)) * 0.5,
    )
    const cap = deck - 1.08
    for (const s of [-1, 1]) {
      const base = (t < 141 ? -15.575 : ballastY(viaduct(t) + s * 4.6)) - 0.09
      cyl(bent, m.kerb, s * 4.6, (cap + base) / 2, 0, 1.13, cap - base, 1.32, 8)
    }
  }
  const abutment = group(track, viaduct(468.34), 0, 468.34)

  box(abutment, m.kerb, 0, -8, 0, 18, 14.5, 2.31)
  bake(track, false)
  return () => {
    all.visible = game.p.z > -69
    yard.visible = game.p.z > 40
  }
}
