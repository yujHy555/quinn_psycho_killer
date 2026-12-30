import * as T from 'three'
import { square } from './layout.js'
import { dist, TAU } from './sim.js'
import { V, mesh, box, bake, cyl, group, ring, stick, glow, tex } from './art.js'
import { finish as m } from './materials.js'
import { plank } from './timber.js'

export function fountain(scene, game) {
  const { x, z } = square
  const base = group(scene, x, 0, z),
    rock = group(base)
  const stone = m.stone.clone()
  stone.color.set('#c9b79b')
  const lathe = (pts, scale = 1) => {
    const geom = new T.LatheGeometry(
      pts.map((a) => new T.Vector2(...a)),
      80,
    )
    const uv = geom.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * 1.16)
    mesh(rock, geom, stone, 0, 0, 0)
  }
  lathe(
    [
      [4.21, 0.16],
      [4.21, 0.67],
      [4.64, 0.67],
      [4.7, 0.63],
      [4.7, 0.54],
      [4.58, 0.47],
      [4.58, 0.29],
      [4.7, 0.24],
      [4.7, 0.15],
    ].reverse(),
    9,
  )
  for (let j = 0; j < 48; j++) {
    let a = (j / 48) * TAU
    const t = box(
      rock,
      m.plaster,
      4.449 * Math.sin(a),
      0.68,
      4.449 * Math.cos(a),
      0.573,
      0.116,
      0.539,
    )
    t.rotation.y = a
  }
  lathe(
    [
      [1.2, 0.29],
      [1.27, 0.65],
      [1.22, 0.76],
      [1, 0.79],
      [1, 0.86],
      [0.87, 0.9],
      [0.7, 1.17],
      [0.74, 1.26],
      [1.41, 1.47],
      [1.79, 1.67],
      [1.9, 1.76],
      [1.9, 1.86],
      [1.76, 1.88],
      [1.52, 1.72],
      [0.42, 1.64],
      [0.42, 1.88],
      [0.52, 1.94],
      [0.52, 2.03],
      [0.39, 2.09],
      [0.29, 2.52],
      [0.38, 2.66],
      [0.88, 2.86],
      [0.99, 2.98],
      [0.99, 3.07],
      [0.88, 3.09],
      [0.74, 2.98],
      [0.09, 2.94],
    ],
    5,
  )
  for (let [y, r] of [
    [1.81, 1.88],
    [3.02, 0.974],
    [0.78, 1.16],
  ])
    ring(rock, stone, 0, y, 0, r, 0.05, 80).rotation.x = Math.PI / 2
  const water = new T.MeshPhysicalMaterial({
    color: '#317e95',
    roughness: 0.126,
    metalness: 0.24,
    ior: 1.333,
    clearcoat: 0.96,
    clearcoatRoughness: 0.063,
    side: T.DoubleSide,
    envMapIntensity: 1.62,
  })
  const clock = { value: 0 },
    night = { value: 0 }
  water.defines = { USE_UV: 1 }
  water.onBeforeCompile = (s) => {
    s.uniforms.flowTime = clock
    s.uniforms.afterDark = night
    s.fragmentShader =
      'uniform float flowTime,afterDark;\n' +
      s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    vec2 q=vUv*2.-1.;
    float r=length(q);
    float theta=atan(q.y,q.x);
    float a=flowTime;
    vec2 phase=vec2(49.*r-4.*a+2.*sin(30.*q.x+a),52.*q.y+2.*a+sin(29.*q.x-a));
    vec2 wave=sin(phase)+sin(phase.yx*1.994+3.*q);
    normal=normalize(normal+vec3(wave*.116,0.));
    float caustic=pow(1.-abs(sin(phase.x+.71*wave.y)*cos(phase.y)),8.);
    float foam=smoothstep(.96,1.,cos(12.*(theta+.19)))*exp(-pow(abs(r-.87)*19.,2.));
    diffuseColor.rgb+=vec3(.08,.24,.27)*caustic*.64+foam*vec3(.41,.73,.82)
       +afterDark*(.19+.46*foam)*vec3(.04,.73,1.)*(1.+.45*wave.y);
  `,
      )
  }
  const pools = []
  for (let [r, y] of [
    [4.31, 0.578],
    [1.811, 1.838],
    [0.93, 3.046],
  ]) {
    let geo = new T.RingGeometry(0.095, r, 60, 12).rotateX(-Math.PI / 2)
    pools.push(mesh(base, geo, water, 0, y, 0))
  }
  let jet = new T.MeshStandardMaterial({
    color: '#d4f8ff',
    opacity: 0.63,
    roughness: 0.1,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 2.34,
  })
  const filaments = group(base)
  const jets = []
  const drops = new T.BufferGeometry()
  for (let [n, start, end, y, dy, height, size] of [
    [12, 1.72, 3.75, 1.84, 0.582, 2.41, 0.036],
    [10, 0.9, 1.56, 3.047, 1.84, 0.46, 0.044],
    [9, 0.03, 0.69, 2.98, 3.043, 3.86, 0.029],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.19
      const point = (t) => {
        const r = start + (end - start) * t
        return V(Math.cos(a) * r, y + (dy - y) * t + height * t * (1 - t), Math.sin(a) * r)
      }
      mesh(
        filaments,
        new T.TubeGeometry(
          new T.CatmullRomCurve3(Array.from({ length: 12 }, (_, j) => point(j / 11))),
          19,
          size,
          5,
        ),
        jet,
        0,
        0,
        0,
      )
      jets.push({ point, end: point(1) })
    }
  }
  const streams = filaments.children.map((o) => o.geometry)
  const verts = []
  for (let geo of streams) verts.push(...geo.toNonIndexed().attributes.position.array)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.computeVertexNormals()
  filaments.clear()
  mesh(filaments, geo, jet, 0, 0, 0)
  const pos = new T.BufferAttribute(new Float32Array(jets.length * 56 * 3), 3)
  drops.setAttribute('position', pos)
  const mist = new T.Points(
    drops,
    new T.PointsMaterial({
      size: 0.052,
      color: '#eaf7ff',
      opacity: 0.78,
      transparent: true,
      depthWrite: false,
    }),
  )
  mist.frustumCulled = false
  filaments.add(mist)
  const furniture = group(scene)
  for (const b of game.city.solids)
    if (b.kind === 'bench') {
      const g = group(furniture, b.x, 0.15, b.z)
      g.rotation.y = Math.atan2(-b.v * b.side, b.u * b.side)
      for (let j = 0; j < 5; j++) plank(g, 0, 0.429, 0.145 * j - 0.27, 2.6, 0.06, 0.129, j + 18)
      for (let j = 0; j < 3; j++)
        plank(g, 0, 0.577 + 0.139 * j, -0.294 - 0.022 * j, 2.6, 0.115, 0.05, j + 7)
      for (let s of [-1, 1]) {
        for (let f of [-1, 1])
          stick(g, m.beam, V(s * 1.1, 0, f * 0.289), V(s * 1.1, 0.41, f * 0.22), 0.044)
        stick(g, m.beam, V(s * 1.1, 0.31, -0.213), V(s * 1.1, 0.929, -0.37), 0.043)
        box(g, m.beam, s * 1.1, 0.37, 0, 0.09, 0.09, 0.68)
      }
    }
  bake(furniture)
  const lamp = new T.MeshStandardMaterial({
    color: 0xb2ebfa,
    emissive: 0x4feaff,
    roughness: 0.14,
    metalness: 0.12,
  })
  const halos = group(base)
  for (let k = 0; k < 12; k++) {
    const a = (k * TAU) / 12 + 0.19
    const x = 3.8 * Math.cos(a),
      z = 3.8 * Math.sin(a)
    cyl(rock, m.beam, x, 0.543, z, 0.167, 0.174, 0.138, 18)
    cyl(rock, lamp, x, 0.637, z, 0.115, 0.017, 0.118, 20)
    glow(halos, k % 3 ? '#62e1ff' : '#fff09a', x, 0.727, z, 1.41, 0.83)
  }
  for (let y of [0.9, 2.08, 3.16]) glow(halos, '#7ceaff', 0, y, 0, 3.98, 0.54)
  bake(rock)
  let elapsed = 0
  return (dt) => {
    const d = dist(square, game.p)
    base.visible = d < 122
    furniture.visible = d < 100
    night.value = +(game.clock < 370 || game.clock > 1075)
    halos.visible = !!night.value
    lamp.emissiveIntensity = night.value ? 2.94 : 0.08
    jet.emissive.setScalar(0.014)
    if (night.value) jet.emissive.setRGB(0.144, 0.64, 0.98)
    clock.value = game.time
    filaments.visible = d < 87
    elapsed += dt
    if (!filaments.visible || (d > 29 && elapsed < 0.08)) return
    elapsed = 0
    for (const pool of pools) {
      let attr = pool.geometry.attributes.position
      for (let i = 0; i < attr.count; i++) {
        let x = attr.getX(i),
          z = attr.getZ(i)
        attr.setY(
          i,
          0.014 * Math.sin(8 * Math.sqrt(x * x + z * z) - game.time * 4) +
            0.009 * Math.sin(10 * z + 5 * x + game.time * 6),
        )
      }
      attr.needsUpdate = true
      pool.geometry.computeVertexNormals()
    }
    let i = 0
    for (const stream of jets)
      for (let j = 0; j < 56; j++) {
        const u = (game.time * 1.36 + j * 0.193) % 1,
          r = j < 34 ? 0.06 : 0.35 * u
        const q = j < 34 ? stream.point(u) : stream.end
        pos.setXYZ(
          i,
          q.x + r * Math.cos(i * 5),
          q.y + (j < 34 ? 0.04 * Math.sin(i) : 0.98 * u * (1 - u)),
          q.z + r * Math.sin(i * 5),
        )
        i++
      }
    pos.needsUpdate = true
  }
}
