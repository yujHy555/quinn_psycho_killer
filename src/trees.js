import * as T from 'three'
import { hillX, hillY } from './hill.js'
import { square, elevation, viaduct, deckY, grade } from './layout.js'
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
    for (let i = 0; i < 3600; i++) {
      const x = rand() * 512,
        y = rand() * 256,
        theta = rand() * Math.PI * 2
      const value = rand() * 121 + 112
      for (let j = 0; j < 8; j++) {
        const a = theta + j * 2.4,
          d = rand() * 15
        const u = (x + d * Math.sin(a) + 512) % 512,
          v = (y + d * Math.cos(a) + 256) % 256
        const l = Math.min(255, Math.round(value + rand() * 62 - 19 + -d * Math.cos(a) * 1.2))
        c.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
        c.beginPath()
        const rx = rand() * 3.4 + 2.6,
          ry = rand() * 1.9 + 1
        c.ellipse(u, v, rx, ry, a, 0, 6.283)
        c.fill()
        c.fillStyle = '#32272748'
        c.beginPath()
        c.ellipse(u, v, rx, ry, a, 0, Math.PI)
        c.fill()
      }
    }
  })
  map.repeat.set(2, 2)
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
function volume(far = false) {
  const geo = new T.SphereGeometry(1, far ? 8 : 14, far ? 5 : 9)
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

// One fluted trunk and one tapered branch geometry for the whole district.
function stem(sides, rows, ratio, root = false) {
  const geo = new T.CylinderGeometry(ratio, 1, 1, sides, rows, true)
  const { position: p, uv } = geo.attributes
  for (let i = 0; i < p.count; i++) {
    const a = uv.getX(i) * Math.PI * 2,
      t = uv.getY(i)
    const f =
      1 +
      0.066 * Math.cos(5 * a + 2 * t) +
      0.027 * Math.sin(7 * a - t) +
      (root ? 0.4 * (1 - t) ** 6 : 0)
    p.setXYZ(i, p.getX(i) * f + (root ? 0.17 * Math.sin(t * Math.PI) : 0), p.getY(i), p.getZ(i) * f)
    uv.setXY(i, uv.getX(i) * (root ? 0.79 : 0.33), t * (root ? 2.05 : 0.91))
  }
  geo.computeVertexNormals()
  return geo
}
function branch(tree, start, end, r0, r1, sides, far = false) {
  const axis = V().subVectors(end, start),
    height = axis.length()
  const center = V().lerpVectors(start, end, 0.5).multiplyScalar(tree.s).add(tree.center)
  const mat = new T.Matrix4().compose(
    center,
    new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize()),
    V(r0, height, r0).multiplyScalar(tree.s),
  )
  if (far) tree.distant.push(mat)
  else if (r0 > 0.15) tree.base = mat
  else if (start.y < 0.5 || r0 < 0.06) tree.fine.push(mat)
  else tree.forks.push(mat)
}

export function trees(scene, game, shrubs, camera) {
  const rand = randStream(47641)
  const lists = [],
    roots = [],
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
  const beds = group(scene)
  // Plant only the approach verges, leaving clear views of the depot.
  const verges = []
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const z = 119 + i * 11.9 + (side > 0 ? 3 : 0)
      verges.push({
        kind: 'trunk',
        x: viaduct(z) + side * (i % 2 ? 17.1 : 13.9),
        z,
        base: deckY(z) + 0.074,
        bloom: (i + side) % 3 === 0,
        scale: 0.93 + 0.38 * Math.sin(1.18 * i + side) ** 2,
      })
    }
  // Shade the gardens behind the walls, clear of the gate tracks.
  for (const s of [-1, 1])
    for (const [a, b] of [
      [-528, -315],
      [-236, -133],
    ]) {
      for (let i = 0; a + 6 + i * 11 < b; i++) {
        const z = a + 6 + i * 11 + 2 * Math.sin(3.29 * i + s)
        verges.push({
          kind: 'trunk',
          x: hillX(z) + s * (13.8 + 4 * Math.sin(i * 2.21) ** 2),
          z,
          base: hillY(z) - 0.12,
          bloom: (i + s + 3) % 4 < 2,
          scale: 1.11 + 0.52 * Math.cos(i + s) ** 2,
        })
      }
    }
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const z = -558 - 7 * Math.cos(i * 2.5)
      verges.push({
        kind: 'trunk',
        x: -98 + s * (5 + i * 8.5),
        z,
        base: -20.1,
        scale: 1.08 + 0.4 * Math.sin(i) ** 2,
        bloom: i % 3 === 0,
      })
    }
  for (const t of [...game.city.solids, ...verges]) {
    if (t.kind !== 'trunk' && t.kind !== 'tree') continue
    const { x, z, base: y, bloom } = t,
      s = t.scale || 1
    const trunk = { s, center: V(x, y, z), fine: [], forks: [], distant: [] }
    roots.push(trunk)
    const radius = t.kind === 'tree' ? 1.42 : 1.21
    const palette = bloom ? petals : colors,
      tone = palette[Math.floor(rand() * palette.length)]
    const lean = V((rand() - 0.5) * 0.55, 2.67, (rand() - 0.5) * 0.37)
    branch(trunk, V(0, -0.075, 0), lean, 0.203, 0.107, 17)

    for (let j = 0; j < 6; j++) {
      const a = j * 2.39
      branch(trunk, V(0, 0.36, 0), V(0.41 * Math.sin(a), -0.042, 0.41 * Math.cos(a)), 0.092, 0.021)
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
      branch(trunk, fork, v, 0.098, 0.05, 4, true)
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
    dabs.push([x, y + 0.018, z, s * 3.9, s * 3.9, 1, 0, -Math.PI / 2 - Math.atan(grade(z))])
  }
  const soil = randStream(830)
  const mulch = new T.MeshStandardMaterial({
    roughness: 1,
    map: tex(384, 384, (c) => {
      c.fillStyle = '#483425'
      c.fillRect(0, 0, 384, 384)
      for (let i = 0; i < 7900; i++) {
        c.save()
        c.translate(soil() * 384, soil() * 384)
        c.rotate(soil() * 6.28)
        c.fillStyle = ['#986347', '#603b29', '#784e34', '#31231c', '#ad8157', '#2f2916'][i % 6]
        c.fillRect(0, 0, 2 + soil() * 10, 2 + soil() * 3)
        c.restore()
      }
      for (let i = 0; i < 35; i++) {
        c.fillStyle = i % 2 ? '#d3a844' : '#7d8434'
        c.beginPath()
        c.ellipse(soil() * 384, soil() * 384, 9, 4, soil() * 6, 0, 6.29)
        c.fill()
      }
      for (let j = 0; j < 4; j++) {
        const shade = c.createLinearGradient(0, 0, 0, 52)
        shade.addColorStop(0, '#170b08cf')
        shade.addColorStop(1, '#170b0800')
        c.fillStyle = shade
        c.fillRect(0, 0, 384, 52)
        c.translate(384, 0)
        c.rotate(Math.PI / 2)
      }
    }),
  })
  for (const b of game.city.blocks)
    for (const { x, z, w, d } of b.wells) {
      box(beds, mulch, x, 0.086, z, w - 0.15, 0.08, d - 0.15)
      for (let k of [-1, 1]) {
        box(beds, m.kerb, x + (k * (w - 0.075)) / 2, 0.111, z, 0.075, 0.106, d)
        box(beds, m.kerb, x, 0.111, z + (k * (d - 0.075)) / 2, w - 0.15, 0.106, 0.075)
      }
    }
  for (const { x, z, w, d, kind } of game.city.solids)
    if (kind === 'planter') box(beds, mulch, x, 0.698, z, w - 0.2, 0.064, d - 0.2)
  bake(beds, false)
  for (const o of beds.children) o.receiveShadow = true
  game.bushes = shrubs.map(([x, z]) => ({ x: x + square.x, z: z + square.z }))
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
  // Blend projections in local crown space. This avoids a longitude seam
  // and pinching at the top without adding geometry to any canopy.
  base.onBeforeCompile = (s) => {
    s.uniforms.wind = wind
    s.vertexShader =
      'uniform float wind; varying vec3 crown; varying vec3 localAxis;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 seed=instanceMatrix[3].xyz;
        localAxis=position;
        crown=position*vec3(.55,1.1,.55)+fract(seed*.157);
        transformed.x+=.018*sin(wind+seed.x*.81+seed.z)*(position.y+.82);
        transformed.z+=.012*cos(wind*.75+seed.z)*(position.y+.72);`,
      )
    s.fragmentShader =
      'varying vec3 crown; varying vec3 localAxis;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec3 weights=localAxis*localAxis;
      weights*=weights;
      weights/=max(.00001,dot(weights,vec3(1.)));
      vec3 leaf=texture2D(map,crown.zy).rgb*weights.x+
        texture2D(map,crown.xz*vec2(1.,2.)).rgb*weights.y+
        texture2D(map,crown.xy).rgb*weights.z;
      diffuseColor.rgb*=.18+leaf*.99;
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      outgoingLight+=diffuseColor.rgb*(.10+.07*max(0.,localAxis.y));
      #include <opaque_fragment>`,
        )
  }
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
  function fleet(geo, material, cast = false, count = lists.length) {
    const obj = new T.InstancedMesh(geo, material, count)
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
  // Far treelines only need a single static batch of low-detail crowns.
  // Keep them off the per-frame tree list and outside the shadow pass.
  const ridge = new T.InstancedMesh(far.geometry, base, 380)
  const grove = randStream(3493)
  const plant = (x, y, z, s) => {
    const i = ridge.count++
    ridge.setMatrixAt(i, new T.Matrix4().makeScale(s * 1.29, s, s * 1.15).setPosition(x, y, z))
    ridge.setColorAt(
      i,
      new T.Color(
        grove() < 0.12
          ? petals[Math.floor(grove() * petals.length)]
          : colors[Math.floor(grove() * colors.length)],
      ).multiplyScalar(0.52 + 0.36 * grove()),
    )
  }
  ridge.count = 0
  for (let row = 0; row < 3; row++)
    for (let j = -26; j <= 26; j++) {
      const x = j * 6 + grove() * 3,
        z = -574 - 8 * row - grove() * 6
      plant(x - 98, -19 + 3 * row + grove() * 3, z, 5 + grove() * 4.2)
    }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 54; i++) {
      const z = -522 + i * 3.8
      plant(hillX(z) + side * (33 + grove() * 9), hillY(z) + 1.2, z, 3.9 + grove() * 4)
    }
    for (let i = 0; i < 20; i++)
      plant((side < 0 ? -191 : -27) + grove() * 5, 28, -310 + i * 3.8, 3.4 + grove() * 4)
  }
  scene.add(ridge)
  const near = fleet(foliageDetail(395, 391), leaves, false, 200)
  const middle = fleet(foliageDetail(83, 555), leaves, false, 200)
  function emit(o, a) {
    o.setMatrixAt(o.count, a.mat)
    o.setColorAt(o.count++, a.tint)
  }
  const trunks = fleet(stem(14, 5, 0.53, true), m.bark, true, roots.length)
  const twigs = fleet(stem(5, 1, 0.51), m.bark, true, roots.length * 27)
  const lowStem = fleet(stem(6, 1, 0.51, true), m.bark, true, roots.length)
  const lowFork = fleet(stem(4, 1, 0.51), m.bark, false, roots.length * 8)
  const layers = [crowns, far, near, middle, trunks, twigs, lowStem, lowFork]
  const lastCam = V(999, 999, 999),
    lastDir = new T.Quaternion()
  let quality = null,
    aspect = 0,
    fov = 0
  return {
    dabs,
    update() {
      wind.value = game.time * 1.7
      ridge.visible = game.p.z < -139
      const q = game.quality,
        fast = q === 'Fast',
        high = q === 'High'
      const cam = camera.position,
        dir = camera.quaternion
      if (
        q === quality &&
        aspect === camera.aspect &&
        Math.abs(fov - camera.fov) < 1.5 &&
        lastCam.distanceToSquared(cam) < 1.25 &&
        Math.abs(lastDir.dot(dir)) > 0.99955
      )
        return
      lastCam.copy(cam)
      lastDir.copy(dir)
      quality = q
      aspect = camera.aspect
      fov = camera.fov
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      clip.setFromProjectionMatrix(vp)
      for (const obj of layers) obj.count = 0
      for (const tree of roots) {
        const d = cam.distanceToSquared(tree.center)
        if (d > (tree.center.z < -544 ? 55225 : 24500)) continue
        sphere.center.copy(tree.center)
        sphere.center.y += 2 * tree.s + elevation(tree.center.x, tree.center.z)
        sphere.radius = tree.s * 3.1 + 1.6 + 0.061 * Math.sqrt(d)
        const seen = clip.intersectsSphere(sphere)
        if (!seen && d > 780) continue
        const close = seen && d < (fast ? 289 : high ? 1521 : 676)
        const stem = close ? trunks : lowStem
        stem.setMatrixAt(stem.count++, tree.base)
        if (close) {
          for (const mat of tree.forks) twigs.setMatrixAt(twigs.count++, mat)
          for (const mat of tree.fine) twigs.setMatrixAt(twigs.count++, mat)
        } else {
          for (const mat of tree.distant) lowFork.setMatrixAt(lowFork.count++, mat)
        }
      }
      near.geometry.setDrawRange(0, 6 * (high ? 330 : 212))
      middle.geometry.setDrawRange(0, 6 * (high ? 71 : 42))
      for (const a of lists) {
        const dx = cam.x - a.x,
          dz = cam.z - a.z,
          d = dx * dx + dz * dz
        if (d > (a.z < -544 ? 55225 : 22500)) continue
        sphere.center.set(a.x, a.y + elevation(a.x, a.z), a.z)
        sphere.radius = a.size * 1.52 + 1.52 + Math.sqrt(d) * 0.082
        const seen = clip.intersectsSphere(sphere)
        if (seen || d < 900)
          emit((a.bush || seen) && d < (fast ? 210 : high ? 825 : 410) ? crowns : far, a)
        if (!seen || !a.bush || fast) continue
        if (d < (high ? 128 : 70)) emit(near, a)
        else if (d < (high ? 640 : 364)) emit(middle, a)
      }
      for (const o of layers) {
        o.visible = o.count > 0
        if (!o.count) continue
        for (const attr of [o.instanceMatrix, o.instanceColor])
          if (attr) {
            attr.clearUpdateRanges()
            attr.addUpdateRange(0, o.count * attr.itemSize)
            attr.needsUpdate = true
          }
      }
    },
  }
}
