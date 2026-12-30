import * as T from 'three'
import { square, elevation } from './layout.js'
import { V, group, mesh, bake, tex, box } from './art.js'
import { finish as m } from './materials.js'

// A continuous lumpy volume supports small bent leaves. No part of the
// silhouette is a camera-facing plane. The same envelope is used at all LODs.
function contour(x, y, z) {
  return (
    1 +
    0.105 * Math.sin(5 * x + 1.2) * Math.cos(5 * y - z) * Math.cos(5 * z) +
    0.068 * Math.cos(10 * z + 0.4) * Math.sin(9 * x + 3 * y) * Math.sin(9 * y + 1) +
    0.045 * Math.sin(17 * x + 3 * z) * Math.sin(15 * y + 1) * Math.cos(16 * z)
  )
}
function randStream(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
function foliageMap() {
  const rand = randStream(905)
  const map = tex(512, 256, (c) => {
    c.fillStyle = '#8c8b88'
    c.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 2700; i++) {
      const x = rand() * 512,
        y = rand() * 256,
        theta = rand() * Math.PI * 2
      const value = rand() * 75 + 137
      for (let j = 0; j < 8; j++) {
        const a = theta + j * 2.4,
          d = rand() * 15
        const u = (x + d * Math.sin(a) + 512) % 512,
          v = (y + d * Math.cos(a) + 256) % 256
        const l = Math.min(255, Math.round(value + rand() * 62 - 19 + (y - v) * 1.2))
        c.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
        c.beginPath()
        c.ellipse(u, v, rand() * 4 + 3, rand() * 2 + 1.4, a, 0, 6.283)
        c.fill()
      }
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
function volume(far = false) {
  const geo = new T.SphereGeometry(1, far ? 9 : 16, far ? 6 : 10)
  const { position: pos, normal: norm } = geo.attributes
  const color = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const radius = contour(x, y, z) * 0.944
    pos.setXYZ(i, x * radius, y * radius, z * radius)
    const v = 0.84 + 0.32 * y + (radius - 0.95) * 0.74
    color.push(v, v, v)
    const n = V(x * 0.62, y + 0.7, z * 0.62).normalize()
    norm.setXYZ(i, n.x, n.y, n.z)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  return geo
}
export function foliageDetail(count, seed) {
  const rand = randStream(seed),
    verts = [],
    normals = [],
    tones = [],
    indices = []
  for (let i = 0; i < count; i++) {
    const y = rand() * 2 - 1,
      phi = rand() * 6.283,
      s = Math.sqrt(1 - y * y)
    const n = V(Math.sin(phi) * s, y, Math.cos(phi) * s)
    const r = contour(n.x, n.y, n.z) * (0.927 + rand() * 0.107)
    const mid = n.clone().multiplyScalar(r)
    const tangent = V(n.z, 0, -n.x).normalize()
    const u = tangent.applyAxisAngle(n, rand() * 6.28)
    const v = V().crossVectors(n, u)
    const length = 0.043 + 0.079 * rand()
    u.multiplyScalar(length * (0.24 + 0.29 * rand()))
    v.multiplyScalar(length)
    const brightness = (0.57 + 0.56 * rand()) * (1 + 0.21 * y)
    // Fold the lamina about the midrib, varying pitch independently.
    const pitch = 0.067 + rand() * 0.052
    const normal = n
      .clone()
      .multiplyScalar(0.53)
      .add(V(0.12 * rand(), 0.64, 0.14 * rand()))
      .normalize()
    for (const [a, b, c, shade] of [
      [0, -1, -pitch, 0.78],
      [-1, 0, -0.027, 0.89],
      [0, 1, pitch, 1.26],
      [1, 0, -0.024, 1.1],
    ]) {
      const pt = mid.clone().addScaledVector(u, a).addScaledVector(v, b).addScaledVector(n, c)
      verts.push(pt.x, pt.y, pt.z)
      normals.push(normal.x, normal.y, normal.z)
      const f = brightness * shade
      tones.push(f * (0.97 + b * 0.093), f, f * (1.01 - b * 0.1))
    }
    const j = i * 4
    indices.push(j, j + 2, j + 1, j, j + 3, j + 2)
  }
  const geo = new T.BufferGeometry()
  for (const [k, a] of [
    ['position', verts],
    ['normal', normals],
    ['color', tones],
  ])
    geo.setAttribute(k, new T.Float32BufferAttribute(a, 3))
  geo.setIndex(indices)
  return geo
}

// Fluted stems and tapered branches, with metre-scale UVs on the bark.
function branch(g, start, end, r0, r1, sides = 6) {
  const axis = end.clone().sub(start),
    h = axis.length(),
    q = start.clone().lerp(end, 0.5)
  const geo = new T.CylinderGeometry(r1, r0, h, sides, r0 > 0.15 ? 7 : 1, true)
  const { position: p, uv } = geo.attributes
  for (let i = 0; i < p.count; i++) {
    const a = uv.getX(i) * Math.PI * 2,
      t = uv.getY(i)
    const f =
      1 +
      0.066 * Math.cos(5 * a + 2 * t) +
      0.027 * Math.sin(7 * a - t) +
      (r0 > 0.15 ? 0.4 * (1 - t) ** 6 : 0)
    p.setXYZ(i, p.getX(i) * f + r0 * 0.17 * Math.sin(t * Math.PI), p.getY(i), p.getZ(i) * f)
    uv.setXY(i, (a * (r0 + r1)) / 2.6, (t * h) / 1.3)
  }
  geo.computeVertexNormals()
  const obj = mesh(g, geo, m.bark, q.x, q.y, q.z)
  obj.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize())
}

export function trees(scene, game, shrubs, camera) {
  const rand = randStream(47641)
  const lists = [],
    roots = new Map(),
    dabs = []
  const colors = ['#83ad3c', '#6fa739', '#a0ba47', '#638f3b', '#7ca638', '#90b24f']
  const petals = ['#c488ea', '#be78ee', '#ad7be5', '#c28aea']
  function spray(x, y, z, w, h, d, color, shade, bush = false) {
    const mat = new T.Matrix4().compose(
      V(x, y, z),
      new T.Quaternion().setFromEuler(
        new T.Euler((rand() - 0.5) * 0.5, rand() * 6.28, (rand() - 0.5) * 0.54),
      ),
      V(w, h, d),
    )
    const tint = new T.Color(color).multiplyScalar(shade)
    lists.push({ x, y, z, mat, tint, bush, size: Math.max(w, h, d) })
  }
  for (const t of game.city.solids) {
    if (t.kind !== 'trunk' && t.kind !== 'tree') continue
    const { x, z, base: y, bloom } = t,
      s = t.scale || 1
    const id = Math.floor(x / 37) * 100 + Math.floor(z / 37)
    if (!roots.has(id)) roots.set(id, group(scene))
    const trunk = group(roots.get(id), x, y, z)
    trunk.scale.setScalar(s)
    const radius = t.kind === 'tree' ? 1.42 : 1.21
    const palette = bloom ? petals : colors,
      tone = palette[Math.floor(rand() * palette.length)]
    const lean = V((rand() - 0.5) * 0.55, 2.67, (rand() - 0.5) * 0.37)
    branch(trunk, V(0, -0.017, 0), lean, 0.203, 0.107, 17)
    if (t.kind === 'tree') box(trunk, '#453635', 0, 0.012, 0, 1.19, 0.018, 1.19)
    for (let j = 0; j < 6; j++) {
      const a = j * 2.39
      branch(trunk, V(0, 0.36, 0), V(0.41 * Math.sin(a), 0.022, 0.41 * Math.cos(a)), 0.092, 0.021)
    }
    const rot = rand() * 6.28,
      spread = (0.86 + 0.27 * rand()) * (bloom ? 1.15 : 1)
    for (let j = 0; j < 8; j++) {
      const angle = rot + j * 2.4
      const radiusJ = radius * (j < 5 ? 0.91 + rand() * 0.58 : 0.27 + rand() * 0.55) * spread
      const v = V(
        Math.sin(angle) * radiusJ,
        3.46 + 0.67 * rand() + (j < 5 ? 0 : 1.14),
        Math.cos(angle) * radiusJ,
      )
      const fork = lean.clone().multiplyScalar(0.58 + 0.047 * j)
      const elbow = fork.clone().lerp(v, 0.49)
      elbow.y -= 0.13
      branch(trunk, fork, elbow, 0.108, 0.065)
      branch(trunk, elbow, v, 0.069, 0.032)
      const size = 0.76 + rand() * 0.449
      const light = (j < 5 ? 0.87 : 1.08) * (0.89 + rand() * 0.28)
      spray(
        x + s * v.x,
        y + s * v.y,
        z + s * v.z,
        s * size * 1.21,
        s * size * (bloom ? 0.83 : 1.026),
        s * size,
        tone,
        light,
      )
      if (j < 5) {
        const sprig = v
          .clone()
          .add(
            V(Math.sin(angle + 0.98) * 0.76, -0.26 + rand() * 0.49, Math.cos(angle + 0.98) * 0.79),
          )
        branch(trunk, elbow, sprig, 0.041, 0.015, 5)
        spray(
          x + s * sprig.x,
          y + s * sprig.y,
          z + s * sprig.z,
          s * 0.711,
          s * (bloom ? 0.37 : 0.58),
          s * 0.68,
          tone,
          light * 1.1,
        )
      }
    }
    dabs.push([x, y + 0.018, z, s * 3.9, s * 3.9, 1, 0, -Math.PI / 2])
  }
  for (const g of roots.values()) bake(g)
  for (const [x, z] of shrubs) {
    const tone = colors[Math.floor(rand() * colors.length)]
    for (let i = 0; i < 5; i++) {
      const w = 0.36 + rand() * 0.21
      spray(
        x + square.x + 0.43 * (i - 2),
        0.48 + 0.056 * rand(),
        z + square.z + 0.28 * Math.sin(i * 1.7),
        w * 1.33,
        w * 0.96,
        w,
        tone,
        0.74 + rand() * 0.48,
        true,
      )
    }
  }
  const wind = { value: 0 }
  const base = new T.MeshLambertMaterial({ map: foliageMap(), vertexColors: true })
  const leaves = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  leaves.onBeforeCompile = (s) => {
    s.uniforms.wind = wind
    s.vertexShader =
      'uniform float wind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec3 seed=instanceMatrix[3].xyz;
    transformed.x+=.027*sin(seed.x*1.2+seed.z+.5*position.y+wind)*(1.+position.y*.42);
    transformed.y+=.016*sin(seed.y+wind*1.45+position.x*5.);
  `,
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
    #include <normal_fragment_begin>
    normal*=faceDirection;
  `,
    )
  }
  const clip = new T.Frustum(),
    vp = new T.Matrix4(),
    sphere = new T.Sphere()
  function fleet(geo, material, cast = false) {
    const obj = new T.InstancedMesh(geo, material, lists.length)
    obj.frustumCulled = false
    obj.castShadow = cast
    obj.receiveShadow = true
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
    obj.count = 0
    scene.add(obj)
    return obj
  }
  const crowns = fleet(volume(), base, true),
    far = fleet(volume(true), base, true)
  const near = fleet(foliageDetail(480, 391), leaves)
  const middle = fleet(foliageDetail(94, 555), leaves)
  function emit(o, a) {
    o.setMatrixAt(o.count, a.mat)
    o.setColorAt(o.count++, a.tint)
  }
  let last = ''
  return {
    dabs,
    update() {
      wind.value = game.time * 1.7
      const p = game.p,
        q = game.quality,
        fast = q === 'Fast',
        high = q === 'High'
      const cam = camera.position,
        dir = camera.quaternion
      const key =
        [cam.x, cam.y, cam.z].map((v) => Math.round(v * 2)).join(',') +
        [dir.x, dir.y, dir.z, dir.w].map((v) => Math.round(v * 80)).join(',') +
        q +
        camera.aspect
      if (key === last) return
      last = key
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      clip.setFromProjectionMatrix(vp)
      crowns.count = far.count = near.count = middle.count = 0
      near.geometry.setDrawRange(0, 6 * (fast ? 245 : high ? 480 : 380))
      middle.geometry.setDrawRange(0, 6 * (fast ? 48 : high ? 94 : 76))
      for (const a of lists) {
        const dx = cam.x - a.x,
          dz = cam.z - a.z,
          d = dx * dx + dz * dz
        if (d > 22500) continue
        sphere.center.set(a.x, a.y + elevation(a.x, a.z), a.z)
        sphere.radius = a.size * 1.52 + 1.36 + Math.sqrt(d) * 0.058
        const seen = clip.intersectsSphere(sphere)
        if (seen || d < 2320) emit(seen && d < (fast ? 250 : high ? 1370 : 619) ? crowns : far, a)
        if (!seen) continue
        if (d < (fast ? 50 : high ? 245 : 132)) emit(near, a)
        else if (d < (fast ? 625 : high ? 3136 : 1521)) emit(middle, a)
      }
      for (const o of [crowns, far, near, middle]) {
        o.visible = o.count > 0
        o.instanceMatrix.needsUpdate = true
        if (o.instanceColor) o.instanceColor.needsUpdate = true
      }
    },
  }
}
