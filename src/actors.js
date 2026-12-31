import { height, stretch } from './leap.js'
import { chassis, matTop } from './basket.js'
import { headwear, coats } from './kit.js'
import { reflectSky } from './lighting.js'
import { regalia, timepiece } from './chronometer.js'
import { footing, syncSkin } from './stance.js'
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
    rider = group(root),
    g = group(rider),
    model = clone(glb.scene)
  g.add(model)
  g.scale.setScalar(0.655)
  model.scale.setScalar(0.47)
  const footprints = pawTrail(root, game, model)
  const mixer = new T.AnimationMixer(model)
  const act = Object.fromEntries(glb.animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
  const fur = model.getObjectByName('Carrot')
  syncSkin(fur)
  fur.material = fur.material.clone()
  fur.material.color.set('#ffffff')
  fur.material.map.anisotropy = 8
  fur.material.onBeforeCompile = (shader) => {
    shader.uniforms.coat = coat
    shader.fragmentShader =
      'uniform vec3 coat;\n' +
      shader.fragmentShader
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
     if(coat.b!=1.||coat.r!=1.)diffuseColor.rgb=coat*dot(albedo,vec3(.39,.48,.13))*1.2;float eyeMask=0.;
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
       jade+=vec3(.005,.42,.52)*exp(-48.*pow(abs(rad-.43),2.));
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
     outgoingLight=mix(outgoingLight,paint*(.90+.29*edge),eyeMask);
     #include <opaque_fragment>`,
        )
  }
  // A cached city shadow map can contain the basket from an earlier frame.
  // Keep that shadow on the street, never sample it back onto moving fur.
  fur.castShadow = true
  fur.receiveShadow = false
  fur.material.emissive.setRGB(0.014, 0.006, 0.002)
  let phase = 0,
    excitement = 0
  const tail = ['tail_1', 'tail_2', 'tail_3', 'tail_4'].map((name) => {
    const bone = model.getObjectByName(name)
    return { bone, raw: bone.quaternion.clone(), smooth: bone.quaternion.clone() }
  })
  fur.frustumCulled = false
  const head = model.getObjectByName('head'),
    neck = model.getObjectByName('spine_5')
  const gear = headwear(head, game),
    coat = { value: new T.Color() }
  // Clip the chronometer to a bracket behind the handle while mounted.
  const dashboard = group(rider),
    dial = group(dashboard, 0.175, 0.927, 0.522)
  dial.rotation.x = -0.21
  const time = timepiece(dial, sky, 0.081, game)
  box(dashboard, '#443f36', 0.175, 1.01, 0.512, 0.03, 0.257, 0.036).rotation.x = 0.27
  const cloth = regalia(neck, sky, game, rider)
  const ears = ['ear_1_l', 'ear_1_r'].map((k) => {
    const ear = model.getObjectByName(k)
    return { ear, scale: ear.scale.clone() }
  })
  rider.traverse((o) => {
    if (o.isMesh) o.receiveShadow = false
  })
  let blob = shadow(root, 0, 0, 0, 1.08, 1.64)
  const stance = footing(game, g, model, blob)
  let leaping = false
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
    const p = game.p
    const t = p.riding && !p.grounded ? p.leap || 0 : 0
    const extended = stretch(t)
    if (leaping && !(t > 0 && t < 1)) {
      act.Run.stop().setEffectiveTimeScale(1).setEffectiveWeight(1)
      act.Sit.setEffectiveWeight(1)
      leaping = false
    }
    if (p.riding) {
      chassis(rider, p, p, false)
      g.position.set(0, matTop + 0.0107, -0.057)
    } else {
      rider.position.set(0, 0, 0)
      rider.rotation.set(0, 0, 0)
      rider.scale.setScalar(1)
      g.position.set(p.x, p.y + 0.004, p.z)
    }
    dashboard.visible = p.riding
    if (p.riding) {
      time(game.clock)
    }
    const pace = stance.align(dt)
    // In Sit, the front and hind soles are 22 mm apart vertically over
    // a 21 cm wheelbase. Level them on the rubber liner in chassis space.
    if (p.riding) g.rotation.set(0.105, Math.PI, 0, 'YXZ')
    g.scale.y =
      0.655 *
      (1 -
        0.125 * Math.sin((TAU * 0.5 * p.land) / 0.15) -
        0.087 * Math.sin((Math.PI * p.bump) / 0.155))
    if (p.riding) {
      if (current !== 'Sit') {
        mixer.stopAllAction()
        act.Sit.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play()
        current = 'Sit'
      }
      if (t > 0 && t < 1) {
        // Scrub the suspended phase of Quinn's own run. Front and hind
        // paws only extend once they are above the rim. Restore Sit before
        // the catch so held controls or a low frame rate cannot leave him out.
        if (!leaping) {
          act.Run.reset().setEffectiveTimeScale(0).play()
          leaping = true
        }
        act.Run.time = 0.329 + 0.201 * t
        act.Run.setEffectiveWeight(extended)
        act.Sit.setEffectiveWeight(1 - extended)
        const tuck =
          Math.sin(Math.PI * Math.min(1, t / 0.16)) ** 2 +
          Math.sin(Math.PI * clamp((t - 0.85) / 0.15, 0, 1)) ** 2
        g.scale.y *= 1 - 0.137 * tuck
        g.rotation.x = 0.105 * (1 - extended) + extended * (0.5 - t) * 0.85
        g.rotation.y += extended * (p.turnSense || 1) * 1.17
        g.position.z -= 0.135 * extended
      }
      g.position.y = matTop + (0.0107 * g.scale.y) / 0.655 + height(t) * 1.17
    } else if (p.attack) play('Jump', 1.42)
    else if (!p.grounded) {
      if (p.jump < 0.9 && current !== 'Fall') play('Jump', 0.94)
      else play('Fall')
    } else if (p.meow > 0.2) play('Bark', 1.8)
    // Cadence follows measured stance-phase velocity in the scaled GLB.
    else if (p.sneak) play('Sneak', Math.min(5.3, pace / 0.218))
    else if (p.speed > (current === 'Run' ? 1.94 : 2.26)) play('Run', pace / 2.09)
    else if (p.speed > (current === 'Trot' ? 0.82 : 1.03)) play('Trot', pace / 0.67)
    else if (p.speed > 0.12) play('Walk', pace / 0.359)
    else play('Idle')
    head.rotation.x += lastLift
    // Restore the authored pose before each mixer pass so damping cannot
    // accumulate. Quaternion filtering smooths the seam of the seated loop.
    for (const t of tail) t.bone.quaternion.copy(t.raw)
    mixer.update(dt)
    const amount = 1 - Math.exp(-dt * (p.riding ? 19 : 32))
    excitement = damp(
      excitement,
      clamp(
        p.speed / (p.riding ? 25 : 8) + (p.grounded ? 0 : 0.22 + (0.53 * Math.abs(p.vy)) / 12),
        0,
        1.35,
      ),
      7,
      dt,
    )
    phase = (phase + dt * TAU * (0.39 + 1.78 * excitement)) % TAU
    for (const [j, t] of tail.entries()) {
      t.raw.copy(t.bone.quaternion)
      t.bone.quaternion.copy(t.smooth.slerp(t.raw, amount))
      t.bone.rotateZ(Math.sin(phase - j * 0.66) * (0.072 + 0.102 * excitement))
      t.bone.rotateX(Math.cos(phase * 0.99 - j * 0.72) * 0.046 * excitement)
    }
    for (let { ear, scale } of ears) ear.scale.copy(scale).multiplyScalar(p.riding ? 0.56 : 1)
    lastLift = p.riding ? 0.195 - 0.092 * extended : p.grounded ? 0.163 : 0
    head.rotation.x -= lastLift
    stance.plant(dt)
    footprints(current, act[current].time / act[current].getClip().duration)
    gear()
    coat.value.set(coats[game.profile.coat])
    cloth(dt)

    blob.position.set(p.x, game.floorAt(p.x, p.z, p.y).h + 0.036, p.z)
    blob.visible = !p.riding
  }
}
export function pickups(root, game) {
  const positions = game.items
  const sunfish = new T.MeshStandardMaterial({
    color: 0xffcc16,
    emissive: 0xff9f00,
    emissiveIntensity: 0.57,
    metalness: 0.14,
    roughness: 0.31,
  })
  const finGold = new T.MeshStandardMaterial({
    color: 0xff9410,
    emissive: 0xff8100,
    emissiveIntensity: 0.33,
    roughness: 0.33,
  })
  let prefab
  let fish = positions.map(() => {
    if (prefab) {
      const g = prefab.clone()
      root.add(g)
      return { g, f: g.children[0], sparks: g.children.slice(-4) }
    }
    let g = group(root),
      f = group(g)
    ball(f, sunfish, 0, 0, 0, 0.411, 0.247, 0.191, 3)

    for (let s of [-1, 1]) {
      let fin = ball(f, finGold, -0.428, s * 0.097, 0, 0.194, 0.091, 0.061, 1)
      fin.rotation.z = -s * 0.75
      ball(f, '#492319', 0.214, 0.04, 0.159 * s, 0.046, 0.046, 0.023)
      ball(f, light, 0.22, 0.057, 0.177 * s, 0.014)
      ball(f, '#fff761', 0, 0.123, 0.152 * s, 0.133, 0.024, 0.014)
      ball(f, finGold, -0.094, 0, 0.201 * s, 0.079, 0.111, 0.054).rotation.z = -0.43
    }
    ball(f, finGold, -0.078, 0.216, 0, 0.126, 0.081, 0.044)
    bake(f)
    glow(g, '#ffac13', 0, 0.01, 0, 1.95, 0.52)
    let sparks = []
    for (let i = 0; i < 4; i++) {
      let sp = group(g)
      box(sp, light, 0, 0, 0, 0.16, 0.031, 0.034)
      box(sp, light, 0, 0, 0, 0.03, 0.234, 0.03)
      bake(sp, false)
      sparks.push(sp)
    }
    prefab = g
    return { g, f, sparks }
  })
  return (yaw) => {
    const t = game.time
    fish.forEach(({ g, f, sparks }, i) => {
      let a = positions[i]
      if (!(g.visible = !a.taken && dist(game.p, a) < 48)) return
      g.position.set(a.x, a.y + Math.sin(t * 3.3 + i) * 0.128, a.z)
      const near = dist(game.p, a) < 21
      g.scale.setScalar(0.64)
      f.rotation.y = -yaw + Math.sin(t * 2 + i) * 0.56
      f.rotation.z = Math.sin(t * 2.3) * 0.14
      sparks.forEach((s, k) => {
        if (!(s.visible = near)) return
        let z = t * 1.9 + k * 1.57
        s.position.set(Math.sin(z) * 0.55, Math.cos(z * 1.55) * 0.412, Math.cos(z) * 0.29)
        s.scale.setScalar(0.18 + 0.73 * Math.abs(Math.sin(z * 2.34)))
      })
    })
  }
}
