import {yarns,metallic} from "./kit.js"
import * as T from 'three'
import { V, group, box, ball, cyl, ring, mesh, tex, repeat, basic, bake } from './art.js'
import { reflectSky } from './lighting.js'
import { TAU, clamp } from './sim.js'

// Offset the stitches on alternating courses and roll a highlight across
// each loop of yarn. Bands are knitted into the cloth at its free end.
function wool(tail) {
  const yarn = tex(256, 512, (c) => {
    c.fillStyle = '#6e1225'
    c.fillRect(0, 0, 256, 512)
    c.lineCap = 'round'
    for (let j = -1; j <= 32; j++)
      for (let i = -1; i <= 16; i++) {
        const x = i * 16 + 8 + (j % 2) * 1.8,
          y = j * 16
        const gold = tail && (j === 3 || j === 5),
          edge = tail && (i === 0 || i === 15)
        for (let sign of [-1, 1]) {
          for (let [w, col] of [
            [10, gold ? '#93521f' : '#861024'],
            [7, gold ? '#ffd37d' : edge ? '#ff6054' : '#e9203a'],
            [2.4, gold ? '#fff1c6' : '#ff665b'],
          ]) {
            c.strokeStyle = col
            c.lineWidth = w
            c.beginPath()
            c.moveTo(x + sign * 1.7, y + 12)
            c.quadraticCurveTo(x + sign * (w > 3 ? 5 : 7), y + 6, x + sign * 6, y - 3)
            c.stroke()
          }
        }
      }
  })
  const map = tail ? yarn : repeat(yarn, 7, 0.57)
  const cloth=new T.MeshPhysicalMaterial({sheen:.65,sheenColor:0xffd9bf,sheenRoughness:.75,
    map,
    bumpMap: map,
    bumpScale: 0.006,
    roughness: 0.88,
    side: T.DoubleSide,
  })
  cloth.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
if(diffuse.r<.995||diffuse.b<.995)diffuseColor.rgb=texture2D(map,vMapUv).r*diffuse;`)};return cloth
}
export function timepiece(root, sky, radius,game) {
  const base = group(root),
    body = group(base)
  base.scale.setScalar(radius)
  const gold = reflectSky(
    new T.MeshStandardMaterial({ color: '#ffad46', roughness: 0.21, metalness: 0.53 }),
    sky,
    0.35,
    2,
  )
  const edge = basic('#fff0a9')
  const dial = tex(512, 512, (c) => {
    const gr = c.createRadialGradient(215, 176, 10, 256, 256, 252)
    gr.addColorStop(0, '#43f9e5')
    gr.addColorStop(0.43, '#119ea6')
    gr.addColorStop(0.9, '#0f465d')
    gr.addColorStop(1, '#131127')
    c.fillStyle = gr
    c.fillRect(0, 0, 512, 512)
    c.translate(256, 256)
    for (let r of [101, 106, 177, 227]) {
      c.strokeStyle = '#d6fff4'
      c.lineWidth = r > 120 ? 4 : 2
      c.beginPath()
      c.arc(0, 0, r, 0, TAU)
      c.stroke()
    }
    for (let i = 0; i < 60; i++) {
      c.rotate(TAU / 60)
      c.fillStyle = i % 5 ? '#9af7f0' : '#ffed9e'
      const w = i % 5 ? 3 : 11
      c.fillRect(-w / 2, 184, w, i % 5 ? 18 : 37)
      if (i % 5 === 0) {
        c.beginPath()
        c.moveTo(-10, 163)
        c.lineTo(0, 119)
        c.lineTo(10, 163)
        c.fill()
      }
    }
  })
  const mat = basic('#ffffff', { map: dial })
  cyl(body, gold, 0, 0, 0, 0.966, 0.28, 0.98, 48).rotation.x = Math.PI / 2
  ring(body, gold, 0, 0, 0.136, 0.895, 0.115, 48)
  ring(body, edge, 0, 0, 0.202, 0.812, 0.02, 48)
  ring(body, '#924821', 0, 0, 0.087, 0.984, 0.029, 48)
  mesh(body, new T.CircleGeometry(0.818, 48), mat, 0, 0, 0.161)
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    ball(
      body,
      i % 3 ? gold : edge,
      0.905 * Math.sin(a),
      0.905 * Math.cos(a),
      0.222,
      0.046,
      0.046,
      0.046,
      0,
    )
  }
  cyl(body, gold, 1.05, 0, 0, 0.133, 0.24, 0.133, 12).rotation.z = Math.PI / 2
  for (let x of [1.02, 1.08, 1.14]) cyl(body, '#8a452a', x, 0, 0, 0.139, 0.02).rotation.z = Math.PI / 2
  bake(body)
  const hands = group(base)
  const large = group(hands),
    small = group(hands)
  box(large, '#132739', 0, 0.28, 0.19, 0.084, 0.748, 0.028)
  box(small, '#522735', 0, 0.184, 0.217, 0.102, 0.494, 0.027)
  ball(hands, edge, 0, 0, 0.247, 0.081)
  const glass = reflectSky(
    new T.MeshPhongMaterial({
      transparent: true,
      depthWrite: false,
      shininess: 99,
      specular: '#ffffff',
      color: '#79fbff',
    }),
    sky,
    0.96,
    0.23,
    true,
  )
  ball(base, glass, 0, 0, 0.156, 0.803, 0.803, 0.178, 3)
  return (t) => {gold.color.set(metallic[game.profile.watch]);mat.color.set(["#ffffff","#e4deff","#ffc795","#7ae6c6"][game.profile.watch])
    large.rotation.z = - (t * TAU) / 60
    small.rotation.z = - (t * TAU) / 720
  }
}
export function regalia(neck, sky, game,rider) {
  const collar = group(neck, 0, -0.151, 0),
    wrap = group(collar),
    fabric = wool(false)
  const profile = [
    [0.36, -0.19],
    [0.46, -0.19],
    [0.497, -0.139],
    [0.509, -0.07],
    [0.479, -0.017],
    [0.503, 0.062],
    [0.484, 0.131],
    [0.445, 0.172],
    [0.36, 0.158],
    [0.36, -0.19],
  ]
  mesh(
    wrap,
    new T.LatheGeometry(
      profile.map((q) => new T.Vector2(...q)),
      44,
    ),
    fabric,
    0,
    0,
    0,
  )
  ball(wrap, fabric, 0.42, -0.04, 0.19, 0.165, 0.164, 0.202, 2)
  bake(wrap)
  const pin = group(collar, 0.426, -0.082, 0.175)
  const watch = group(collar, 0, -0.185, -0.552)
  watch.rotation.y = Math.PI
  watch.rotation.x = -0.354
  const tick = timepiece(watch, sky, 0.232,game)
  const n = 21,
    cols = 7,
    geometry = new T.PlaneGeometry(1, 1, cols - 1, n)
  const position = geometry.attributes.position
  position.setUsage(T.DynamicDrawUsage)
  const ribbon = mesh(pin, geometry, wool(true), 0, 0, 0)
  ribbon.frustumCulled = false
  const points = Array.from({ length: n + 1 }, (_, i) => V(i * 0.05, -i * 0.025, i * 0.019))
  const prev = points.map((p) => p.clone()),
    a = V(),
    vel = V(),
    dir = V(),
    across = V(),
    normal = V(),
    side = V(),
    back = V(),
    yAxis = V(0, 1, 0)
  const rot = new T.Quaternion(),
    up = V(),
    forward = V(),
    axis = V()
  let lag = 0,
    reset = true,
    lastYaw = 0
  return (dt) => {
    const { p, time } = game
    watch.visible=!p.riding;tick(game.clock)
    const scarf=game.profile.scarf;fabric.color.set(scarf?yarns[scarf]:"#ffffff");ribbon.material.color.copy(fabric.color)
    pin.getWorldQuaternion(rot).invert()
    let toBasket,fromBasket
    if(p.riding){
     toBasket=rider.matrixWorld.clone().invert().multiply(ribbon.matrixWorld)
     ribbon.updateWorldMatrix(true,false)
     toBasket.multiplyMatrices(rider.matrixWorld.clone().invert(),ribbon.matrixWorld)
     fromBasket=toBasket.clone().invert()
    }
    up.copy(yAxis).applyQuaternion(rot)
    side.set(-Math.cos(p.yaw), 0, -Math.sin(p.yaw)).applyQuaternion(rot)
    back.set(-Math.sin(p.yaw), 0, Math.cos(p.yaw)).applyQuaternion(rot)
    ribbon.scale.setScalar(p.riding ? 0.92 : .76)
    const drive = clamp(p.speed / (p.riding ? 13 : 7),0,1.34)
    const turn = Math.sin(p.yaw - lastYaw)
    lastYaw = p.yaw
    // Integrate a short inextensible centreline with delayed inertia on
    // turns, upward drag on falling, and a progressively freer hem.
    const steps = reset ? 60 : Math.min(10, Math.floor((lag + dt) * 120))
    lag = reset ? 0 : (lag + dt) % (1 / 120)
    reset = false
    for (let sub = 0; sub < steps; sub++) {
      for (let i = 1; i <= n; i++) {
        const f = i / n,
          pt = points[i],
          wind = Math.sin(time * 5 - f * 4) + 0.36 * Math.sin(time * 10 - f * 7)
        vel.subVectors(pt, prev[i]).multiplyScalar(0.939)
        prev[i].copy(pt)
        forward
          .copy(side)
          .multiplyScalar((1.64 - 1.02 * drive) * (1 - f * 0.7) + 0.112 * wind + turn)
          .addScaledVector(back, 0.48 + drive * 1.45)
          .addScaledVector(
            up,
            -0.13 -
              f * 0.58 +
              drive * (0.93 + 0.18 * wind) -
              clamp(p.vy * 0.054, -0.67, 0.48) +
              0.12 * wind,
          )
        pt.add(vel).addScaledVector(forward, 0.0024)
      }
      for (let pass = 0; pass < 6; pass++) {
        for (let i = 1; i <= n; i++) {
          const lo = points[i - 1],
            hi = points[i]
          dir.subVectors(hi, lo)
          dir.multiplyScalar((1 - 0.061 / Math.max(0.0001, dir.length())) * (i === 1 ? 1 : 0.5))
          hi.sub(dir)
          if (i > 1) lo.add(dir)
        }
      }
    }
    for (let i = 0; i <= n; i++) {
      const f = i / n
      dir.subVectors(points[Math.min(n, i + 1)], points[Math.max(0, i - 1)]).normalize()
      axis.copy(up).addScaledVector(back, -0.34).addScaledVector(side, 0.18)
      normal.crossVectors(dir, axis).normalize()
      across
        .crossVectors(normal, dir)
        .normalize()
        .applyAxisAngle(dir, 0.48 * Math.sin(f * 5 - time * 3.4) * f)
      normal.crossVectors(dir, across).normalize()
      for (let j = 0; j < cols; j++) {
        const u = (j / (cols - 1)) * 2 - 1
        a.copy(points[i]).addScaledVector(across, 0.182 * u * (0.72 + 0.28 * Math.min(1, 4 * f)))
        a.addScaledVector(normal, 0.027 * (u * u - 0.5) + 0.013 * Math.cos(u * 5 + time * 3 - f * 9))
        if (i === n) a.addScaledVector(dir, 0.025 * Math.sin(j * 17))
        if(p.riding){
         a.applyMatrix4(toBasket)
         if(a.y<1.074){
           a.x=clamp(a.x,-.213,.213);a.y=Math.max(.58,a.y);a.z=clamp(a.z,-.48,.30)
         }
         a.applyMatrix4(fromBasket)
        }
        position.setXYZ(i * cols + j, a.x, a.y, a.z)
      }
    }
    position.needsUpdate = true
    geometry.computeVertexNormals()
  }
}
