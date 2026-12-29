import { pulse } from './pulse.js'
import { reflectSky } from './lighting.js'
import { regalia, timepiece } from './chronometer.js'
import { footing } from './stance.js'
import { pawTrail } from './prints.js'
import { asset } from './asset.js'
import * as T from 'three'
import { finish } from './materials.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import {
  V,
  group,
  box,
  ball,
  cyl,
  ring,
  stick,
  pipe,
  mesh,
  plane,
  glow,
  shadow,
  tex,
  put,
  bake,
  basic,
} from './art.js'
import { TAU, clamp, dist, damp, angle } from './sim.js'
const metal = '#293048',
  brass = '#ea9234',
  red = '#bd1124',
  light = basic('#fff8ae'),
  cyan = basic('#60ffff'),
  amber = basic('#ffc83c')
const load = new GLTFLoader()
let cat
export function preload() {
  return (cat ??= load.loadAsync(asset('/quinn.glb')))
}
export async function player(root, game, sky) {
  const glb = await preload(),
    g = group(root),
    model = clone(glb.scene)
  g.add(model)
  model.scale.setScalar(0.47)
  const footprints = pawTrail(root, game, model)
  const mixer = new T.AnimationMixer(model)
  const act = Object.fromEntries(glb.animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
  const fur = model.getObjectByName('Carrot')
  fur.material = fur.material.clone()
  fur.material.color.set('#ffffff')
  fur.material.map.anisotropy = 8
  fur.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
     #include <map_fragment>
     // Preserve the supplied UV layout and animations. Shade the mirrored
     // eye islands independently from the saturated orange tabby coat.
     vec2 atlas=vMapUv*512.;
     vec2 uv=(atlas-vec2(134.,57.)).yx/vec2(25.,24.);
     vec3 albedo=diffuseColor.rgb;
     diffuseColor.rgb=pow(max(albedo,vec3(.001)),vec3(1.26,1.54,1.38))*vec3(1.32,.755,.315);
     float eyeMask=0.;
     vec3 paint=vec3(0.);
     if(atlas.x>102.&&atlas.x<167.&&atlas.y>25.&&atlas.y<90.){
       float rim=length(uv*vec2(.98,1.02));
       float aa=max(fwidth(rim),.025);
       eyeMask=1.-smoothstep(.99-aa,1.01+aa,rim);
       vec3 ink=vec3(.043,.012,.009);
       paint=mix(vec3(1.,.93,.74),ink,smoothstep(.855-aa,.9+aa,rim));
       vec2 iris=(uv-vec2(.18,.052))*vec2(1.16,.942);
       float rad=length(iris);
       vec3 jade=mix(vec3(.009,.104,.092),vec3(.27,.91,.63),smoothstep(-.51,.54,iris.y));
       jade=mix(jade,vec3(.01,.023,.018),smoothstep(.49,.615,rad));
       paint=mix(paint,jade,1.-smoothstep(.58-aa,.61+aa,rad));
       paint=mix(paint,vec3(.009,.007,.015),1.-smoothstep(.34-aa,.36+aa,length(iris*vec2(1.43,.83))));
       paint=mix(paint,vec3(1.),1.-smoothstep(.098,.155,length(iris-vec2(.114,-.205))));
       paint+=vec3(.68,.94,1.)*(1.-smoothstep(.04,.073,length(iris-vec2(-.114,.19))));
     }
     if(atlas.y>105.&&atlas.y<156.&&atlas.x>175.&&atlas.x<216.&&albedo.g<.34)diffuseColor.rgb*=vec3(.36,.093,.1);
     if(atlas.y>151.&&atlas.x>385.&&albedo.g<.4)diffuseColor.rgb*=vec3(1.44,.69,1.25);
   `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
     float edge=clamp(dot(normalize(vViewPosition),normal),0.,1.);
     outgoingLight+=vec3(1.,.6,.14)*pow(1.-edge,3.)*max(normal.y,0.)*.7;
     outgoingLight*=mix(.38,1.,smoothstep(.04,.35,edge));
     outgoingLight=mix(outgoingLight,paint*(.76+.25*edge),eyeMask);
     #include <opaque_fragment>`,
      )
  }
  fur.castShadow = fur.receiveShadow = true
  fur.frustumCulled = false
  const head = model.getObjectByName('head'),
    neck = model.getObjectByName('spine_5')
  const cloth = regalia(neck, sky, game)
  let blob = shadow(root, 0, 0, 0, 1.62, 2.17)
  const stance = footing(game, g, model, blob)
  let current = '',
    lastLift = 0
  function play(key, speed = 1) {
    let a = act[key]
    if (current !== key) {
      let prev = act[current]
      if (prev) prev.fadeOut(0.135)
      a.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(0.125).play()
      if (key === 'Jump') a.time = 0.635
      current = key
    }
    a.timeScale = speed
  }
  act.Idle.play()
  current = 'Idle'
  return (dt) => {
    let p = game.p,
      t = game.time
    g.position.set(p.x, p.y + (p.riding ? 1.11 : 0.026), p.z)
    const pace = stance.align(dt)
    g.scale.y =
      1 - 0.125 * Math.sin((TAU * 0.5 * p.land) / 0.15) - 0.087 * Math.sin((Math.PI * p.bump) / 0.155)
    if (p.riding) play('Sit')
    else if (p.tube) play('Fall')
    else if (p.attack) play('Bite', 2.08)
    else if (!p.grounded) {
      if (p.jump < 0.9 && current !== 'Fall') play('Jump', 0.94)
      else play('Fall')
    } else if (p.meow > 0.2) play('Bark', 1.8)
    else if (p.sneak) play('Sneak', pace * 0.94)
    else if (p.speed > 6.3) play('Run', pace / 5.6)
    else if (p.speed > 2.6) play('Trot', pace / 3.3)
    else if (p.speed > 0.21) play('Walk', pace / 1.67)
    else play('Idle')
    head.rotation.x += lastLift
    mixer.update(dt)
    lastLift = p.riding ? 0 : p.grounded ? 0.163 : 0
    head.rotation.x -= lastLift
    stance.plant(dt)
    footprints()
    cloth(dt)
    fur.material.emissive.setRGB(p.hurt ? Math.max(0, Math.sin(t * 20)) * 0.87 : 0, 0.015, 0)
    blob.position.set(p.x, game.floorAt(p.x, p.z, p.y).h + 0.036, p.z)
    blob.visible = !p.tube && !p.riding
  }
}
export function pickups(root, game) {
  const positions = game.id
    ? game.items
    : [
        ...game.items,
        {
          x: 8.68,
          z: -12,
          y: 4.48,
          get taken() {
            return game.items[1].taken
          },
        },
      ]
  let fish = positions.map(() => {
    let g = group(root),
      f = group(g)
    ball(f, '#ffb31a', 0, 0, 0, 0.411, 0.247, 0.158, 2)
    ball(f, amber, 0.01, 0.043, 0, 0.383, 0.21, 0.16, 2)
    for (let s of [-1, 1]) {
      let fin = ball(f, '#ff981c', -0.428, s * 0.097, 0, 0.194, 0.091, 0.061, 1)
      fin.rotation.z = -s * 0.75
      ball(f, '#492319', 0.214, 0.04, 0.134 * s, 0.046, 0.046, 0.023)
      ball(f, light, 0.22, 0.057, 0.153 * s, 0.014)
      ball(f, '#fff761', 0, 0.123, 0.129 * s, 0.133, 0.024, 0.014)
      ball(f, '#ff8a17', -0.094, 0, 0.154 * s, 0.054, 0.093, 0.021).rotation.z = -0.43
    }
    ball(f, brass, -0.078, 0.216, 0, 0.126, 0.081, 0.044)
    bake(f)
    glow(g, '#ffac13', 0, 0.01, 0, 1.95, 0.52)
    let sparks = []
    for (let i = 0; i < 4; i++) {
      let sp = group(g)
      box(sp, light, 0, 0, 0, 0.16, 0.031, 0.034)
      box(sp, light, 0, 0, 0, 0.03, 0.234, 0.03)
      sparks.push(sp)
    }
    return { g, f, sparks }
  })
  return (yaw) => {
    const t = game.time
    fish.forEach(({ g, f, sparks }, i) => {
      let a = positions[i]
      if (!(g.visible = !a.taken && Math.abs(game.p.z - a.z) < 42)) return
      g.position.set(a.x, a.y + Math.sin(t * 3.3 + i) * 0.128, a.z)
      f.rotation.y = -yaw + Math.sin(t * 2 + i) * 0.56
      f.rotation.z = Math.sin(t * 2.3) * 0.14
      sparks.forEach((s, k) => {
        let z = t * 1.9 + k * 1.57
        s.position.set(Math.sin(z) * 0.55, Math.cos(z * 1.55) * 0.412, Math.cos(z) * 0.29)
        s.scale.setScalar(0.18 + 0.73 * Math.abs(Math.sin(z * 2.34)))
      })
    })
  }
}
export function portal(root, game) {
  const base = group(root, 0, 4.21, game.portal.z),
    frame = group(base),
    steel = finish.beam
  ring(frame, steel, 0, 0, 0, 2.92, 0.49, 64)
  ring(frame, finish.gold, 0, 0, 0.179, 2.98, 0.32, 64)
  for (let r of [2.69, 3.21]) ring(frame, cyan, 0, 0, 0.42, r, 0.061, 64)
  const rotor = group(base)
  for (let i = 0; i < 48; i++) {
    let a = (i * TAU) / 48
    let m = box(
      rotor,
      i % 4 ? metal : light,
      Math.sin(a) * 2.95,
      Math.cos(a) * 2.95,
      0.5,
      0.077,
      i % 4 ? 0.17 : 0.36,
      0.065,
    )
    m.rotation.z = -a
    if (i % 6 === 0) {
      let x = 2.99 * Math.sin(a),
        y = 2.99 * Math.cos(a)
      box(frame, steel, x, y, 0, 0.64, 1.15, 1.18).rotation.z = -a
      ring(frame, brass, x, y, 0.605, 0.233, 0.058)
      ball(frame, cyan, x, y, 0.609, 0.174, 0.174, 0.113)
    }
  }
  for (let s of [-1, 1]) {
    box(frame, steel, s * 2.48, -2.49, 0, 1.29, 1.21, 1.42)
    const ear = group(frame, s * 2.3, 2.22, 0)
    ear.rotation.z = -s * 0.62
    cyl(ear, finish.gold, 0, 0, 0, 0.79, 1.82, 0.074, 4)
    cyl(ear, steel, 0, -0.41, 0, 0.87, 0.19, 0.74, 4)
    box(frame, finish.gold, s * 2.48, -2.48, 0.732, 1.24, 0.18, 0.106)
    for (let k of [-1, 1])
      cyl(frame, finish.gold, s * 2.48 + 0.42 * k, -2.16, 0.719, 0.083, 0.088, 0.083, 6).rotation.x =
        Math.PI / 2
  }
  bake(frame)
  bake(rotor)
  let map = tex(512, 512, (c) => {
    let gr = c.createRadialGradient(256, 256, 0, 256, 256, 256)
    for (let [p, color] of [
      [0, '#0e0d37'],
      [0.55, '#2033a6'],
      [0.9, '#27ccee'],
      [1, '#d4ffff'],
    ])
      gr.addColorStop(p, color)
    c.fillStyle = gr
    c.fillRect(0, 0, 512, 512)
    c.translate(256, 256)
    for (let i = 0; i < 600; i++) {
      let a = Math.random() * TAU,
        r = Math.random() * 250
      c.beginPath()
      c.strokeStyle = i % 2 ? '#ffffff65' : '#10eefd66'
      for (let j = 0; j < 22; j++) {
        let k = r + j * 0.86
        c.lineTo(k * Math.cos(a + j * 0.027), k * Math.sin(a + j * 0.027))
      }
      c.lineWidth = Math.random() * 1.56
      c.stroke()
    }
  })
  const gate = mesh(
    base,
    new T.CircleGeometry(2.76, 68),
    basic('white', { map, side: T.DoubleSide }),
    0,
    0,
    0.11,
  )
  const halo = glow(base, '#21deff', 0, 0, 0.9, 9)
  return () => {
    if (!(base.visible = game.p.z - game.portal.z < 65)) return
    gate.rotation.z = game.time * 0.65
    rotor.rotation.z = -game.time * 0.16
    let open = game.boss.hp === 0
    halo.visible = open
    gate.material.color.setScalar(open ? 1 : 0.095)
  }
}
// Sweep the vanes around a curved rachis. Each feather has a raised
// centre, tapered point, coloured inlay and a distinct tilt.
function feather(root, outer, inner, x, y, z, length, width, angle, bend) {
  const stem = group(root, x, y, z)
  stem.rotation.z = angle
  for (let layer = 0; layer < 2; layer++) {
    const geo = new T.PlaneGeometry(1, 1, 6, 14),
      p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2,
        t = 0.5 - p.getY(i),
        w = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.64)
      p.setXYZ(
        i,
        u * w * width * (1 - layer * 0.24) + bend * t * t,
        -t * length * (1 - layer * 0.14),
        0.087 * w * (1 - Math.abs(u)) + 0.043 * layer,
      )
    }
    geo.computeVertexNormals()
    mesh(stem, geo, layer ? inner : outer, 0, 0, 0)
  }
}
export function guardian(scene, game, sky) {
  const b = game.boss,
    g = group(scene, b.x, 3.3, b.z),
    body = group(g),
    moth = game.id
  const burst = pulse(scene, game)
  const wings = []
  const enamel = (color, metal, roughness) =>
    reflectSky(
      new T.MeshStandardMaterial({
        map: finish.zinc.map,
        color,
        roughness,
        metalness: metal,
        side: T.DoubleSide,
      }),
      sky,
      0.08 + metal * 0.18,
      2,
    )
  const color = enamel(moth ? '#492368' : '#364052', 0.32, 0.42)
  const accent = enamel(moth ? '#ff78ac' : '#ffac41', 0.59, 0.27)
  const inlay = enamel(moth ? '#5a376d' : '#91452d', 0.31, 0.41)
  const chest = group(g, 0, -0.398, 0.762)
  const tick = timepiece(chest, sky, 0.542)
  const head = group(body, 0, 0.63, 0.12)
  ball(body, color, 0, -0.19, 0, 0.91, 1.01, 0.75, 3)
  ball(head, color, 0, 0, 0.06, 1.051, 0.835, 0.776, 3)
  const eyes = group(head)
  for (let s of [-1, 1]) {
    let wing = group(g, s * 0.67, 0.42, -0.15)
    wings.push(wing)
    if (moth) {
      const wingMesh = new T.PlaneGeometry(3.63, 3.72, 22, 26)
      const wp = wingMesh.attributes.position
      for (let k = 0; k < wp.count; k++) {
        const x = wp.getX(k),
          y = wp.getY(k)
        wp.setXYZ(k, s * (x + 1.45), y + 0.17, 0.34 * Math.cos(x * 1.3) - 0.15 * y * y)
      }
      wingMesh.computeVertexNormals()
      mesh(wing, wingMesh, finish.wing, 0, 0, 0)
      pipe(
        head,
        accent,
        [
          V(0.23 * s, 0.57, 0),
          V(0.48 * s, 1.4, -0.15),
          V(1.13 * s, 1.66, -0.03),
          V(1.18 * s, 1.43, 0.02),
        ],
        0.047,
      )
      ball(head, cyan, 1.18 * s, 1.43, 0.02, 0.094, 0.137, 0.094, 2)
      glow(head, '#54fffb', 1.18 * s, 1.43, 0.02, 0.73, 0.73)
      for (let j = 0; j < 5; j++)
        feather(
          body,
          accent,
          color,
          s * 0.23,
          -0.45,
          -0.03,
          1.31 - 0.1 * j,
          0.21,
          s * (0.11 + 0.18 * j),
          0.23 * s,
        )
    } else {
      for (let j = 0; j < 8; j++) {
        const f = j / 7
        feather(
          wing,
          accent,
          color,
          s * (0.11 + 0.54 * f),
          0.18 + 0.17 * f,
          0.03 * j,
          1.54 + 0.74 * f,
          0.253,
          s * (0.07 + f * 1.56),
          s * 0.17,
        )
        feather(
          wing,
          inlay,
          accent,
          s * (0.12 + 0.47 * f),
          0.26 + 0.15 * f,
          0.24 + 0.023 * j,
          0.79 + 0.49 * f,
          0.188,
          s * (0.21 + f * 1.49),
          s * 0.12,
        )
      }
      ring(wing, accent, 0.29 * s, 0.31, 0.43, 0.28, 0.057)
      ball(wing, color, 0.29 * s, 0.31, 0.41, 0.28, 0.28, 0.133, 2)
      for (let j = 0; j < 3; j++)
        feather(
          head,
          accent,
          color,
          s * (0.6 + j * 0.121),
          0.426 - j * 0.069,
          -0.14,
          1.091 - j * 0.14,
          0.19,
          s * 2.48,
          s * 0.18,
        )
      for (let j = 0; j < 3; j++)
        ball(body, accent, s * (0.32 + j * 0.131), -1, 0.268, 0.079, 0.2, 0.164, 2)
    }
    for (let j = 0; j < 6; j++)
      feather(
        head,
        j % 2 ? accent : inlay,
        color,
        0.55 * s,
        0.04,
        0.34 + 0.032 * j,
        1.14 - j * 0.04,
        0.173,
        s * (0.5 + j * 0.25),
        0.15 * s,
      )
    for (let j = 0; j < 4; j++)
      feather(
        body,
        accent,
        inlay,
        s * 0.29,
        -0.04,
        0.36 + j * 0.061,
        1.25 - j * 0.105,
        0.215,
        s * (0.23 + j * 0.257),
        0.12 * s,
      )
    ball(head, inlay, s * 0.417, 0.04, 0.591, 0.527, 0.551, 0.271, 3)
    if (!moth) {
      for (let i = 0; i < 20; i++) {
        const a = (TAU * i) / 20
        box(
          head,
          accent,
          s * 0.435 + 0.439 * Math.sin(a),
          0.028 + 0.439 * Math.cos(a),
          0.828,
          0.069,
          0.083,
          0.051,
        ).rotation.z = -a
      }
    }
    ring(head, accent, s * 0.433, 0.031, 0.836, 0.407, 0.057)
    ring(head, light, s * 0.433, 0.031, 0.844, 0.365, 0.014)
    ball(eyes, moth ? cyan : light, s * 0.433, 0.031, 0.867, 0.343, 0.343, 0.137, 3)
    ball(eyes, color, s * 0.423, 0.031, 0.991, 0.226, 0.252, 0.056, 3)
    ball(eyes, '#110d21', s * 0.423, 0.032, 1.041, 0.123, 0.186, 0.028, 2)
    ball(eyes, light, s * 0.423 - 0.062, 0.13, 1.068, 0.064, 0.064, 0.025, 2)
    ball(eyes, light, s * 0.423 + 0.1, -0.037, 1.064, 0.029, 0.029, 0.018)
    pipe(
      head,
      accent,
      [
        V(0.093 * s, 0.249, 0.964),
        V(0.51 * s, 0.459, 0.919),
        V(0.981 * s, 0.57, 0.606),
        V(1.18 * s, 0.726, 0.349),
      ],
      0.071,
    )
    bake(wing)
  }
  if (moth) {
    ball(head, cyan, 0, 0.508, 0.811, 0.083, 0.189, 0.119, 2)
    for (let j = 0; j < 3; j++) ring(head, accent, 0, 0.856 + j * 0.151, 0.09, 0.109 - j * 0.023, 0.027)
  } else {
    cyl(head, accent, 0, -0.31, 0.94, 0.016, 0.452, 0.176, 7).rotation.x = -0.38
    for (let j = -2; j <= 2; j++)
      ball(head, accent, j * 0.102, 0.79, 0.008, 0.056, 0.157 * (3 - Math.abs(j)), 0.073, 2)
  }
  bake(body)
  const aura = glow(g, '#82ffdf', 0, 0.14, 1.2, 5, 0.81)
  const shade = shadow(scene, 0, 1.3, b.z, 3.89, 3.54)
  const halo = ring(scene, basic('#4effb5'), 0, 1.37, b.z, 2.02, 0.075, 80)
  halo.rotation.x = Math.PI / 2
  return () => {
    const t = game.time,
      ready = game.count === game.items.length
    const windup = b.phase === 'warn' ? clamp(b.time / 1.68, 0, 1) : 0
    const slam = b.phase === 'strike' ? Math.exp(-b.time * 7) : 0
    const down = b.phase === 'open'
    g.visible = shade.visible = !!b.hp && game.p.z - b.z < 54
    g.position.y = (down ? 2.72 : 3.49) + 0.155 * Math.sin(t * 2.55) + windup * 0.36 - slam * 0.86
    g.rotation.y = Math.atan2(game.p.x, game.p.z - b.z)
    g.rotation.z = b.hit ? Math.sin(t * 41) * b.hit * 0.51 : 0
    g.rotation.x = slam * 0.39 - windup * 0.16
    wings.forEach((w, i) => {
      const s = i ? 1 : -1
      w.rotation.z =
        s * (Math.sin(t * (moth ? 8 : 5)) * 0.31 + windup * 0.58 - (down ? 0.53 : 0.09) - slam * 0.76)
      w.rotation.y = s * Math.cos(t * (moth ? 8 : 5)) * 0.42
    })
    tick(t * (moth ? -1 : 1))
    halo.visible = aura.visible = ready && down
    halo.scale.setScalar(1 + 0.05 * Math.sin(t * 7))
    burst()
  }
}
