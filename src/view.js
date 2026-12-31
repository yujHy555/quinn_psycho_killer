import { level } from './leap.js'
import { pipe, summit } from './hill.js'
import { taxiClearance, taxiPose, bridgePullback } from './sightline.js'
import { reflections } from './finishes.js'
import { workshopProbe } from './workshopProbe.js'
import { skylineUV } from './lighting.js'
import { prepareGallery } from './gallery.js'
import { portrait } from './portrait.js'
import { effects } from './effects.js'
import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { asset } from './asset.js'
import { V, mesh, group, shadow, glow } from './art.js'
import { prepareMaterials, finish } from './materials.js'
import { cityArt } from './city.js'
import { trolley } from './trolley.js'
import { player, pickups, preload } from './actors.js'
import { clamp, damp, angle, dist, TAU } from './sim.js'
import { asphalt, within, slopeX, slopeZ, elevation, grade } from './layout.js'

function atmosphere(scene, sky, moon, game) {
  const flare = document.querySelector('#vignette')
  const sun = new T.DirectionalLight(0xffd19c, 2.4),
    hemi = new T.HemisphereLight(0xfff0e3, 0xffceb9, 1.8)
  scene.add(sun, hemi, sun.target)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00015
  sun.shadow.normalBias = 0.024
  Object.assign(sun.shadow.camera, {
    left: -39,
    right: 39,
    top: 39,
    bottom: -39,
    near: 0.1,
    far: 189,
  })
  sun.shadow.camera.updateProjectionMatrix()
  const col = new T.Color()
  const dir = V(1, 0.5, 0.16)
  const shader = new T.ShaderMaterial({
    uniforms: {
      image: { value: sky },
      moon: { value: moon },
      dir: { value: dir },
      day: { value: 1 },
      heat: { value: 0 },
    },
    depthWrite: false,
    side: T.BackSide,
    vertexShader:
      'varying vec3 ray;void main(){ray=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
    fragmentShader: `uniform sampler2D image,moon;
  uniform vec3 dir;
  uniform float day,heat;
  varying vec3 ray;
  ${skylineUV}
  void main(){
   vec3 v=normalize(ray);

   float h=asin(clamp(v.y,-1.,1.));
   vec3 bg=skylineAt(image,v,h,1.);
   bg=mix(vec3(.38,.32,.35),bg,smoothstep(-.236,-.103,h));
   float a=length(v-dir);
   vec3 dayColor=bg*vec3(1.,.89,.84)+vec3(1.1,.72,.21)*(.052/(.043+a)*heat+1.1*exp(-a*20.)+2.3*(1.-smoothstep(.021,.024,a)));
   vec3 nightColor=bg*vec3(.041,.082,.22)+vec3(.013,.028,.072);
   float m=length(v+dir);
   nightColor+=vec3(.05,.124,.25)*exp(-m*10.);
   if(m<.052){
    vec3 side=normalize(cross(dir,vec3(0.,1.,0.)));
    vec2 uv=vec2(dot(v,side),dot(v,cross(side,dir)))/.051;
    vec2 ll=vec2(atan(uv.x,sqrt(max(.00001,1.-dot(uv,uv))))/6.283,asin(clamp(uv.y,-1.,1.))/3.14159);
    vec3 albedo=texture2D(moon,.5+ll).rgb;
    nightColor=mix(albedo*vec3(1.,1.16,1.4)*12.,nightColor,smoothstep(.975,1.,length(uv)));
   }
   gl_FragColor=vec4(mix(nightColor,dayColor,day),1.);
   #include <colorspace_fragment>
  }`,
  })
  const dome = mesh(scene, new T.SphereGeometry(500, 48, 32), shader, 0, 0, 0)
  dome.castShadow = dome.receiveShadow = false
  dome.frustumCulled = false
  dome.renderOrder = -100
  scene.fog = new T.FogExp2(0xf1c99e, 0.00365)
  return (p, clock, camera, refresh = true) => {
    const a = ((clock - 360) / 1440) * TAU,
      h = Math.sin(a),
      day = clamp((h + 0.158) * 3.7, 0, 1),
      heat = clamp(1.26 - h, 0, 1)
    dir.set(Math.cos(a), h, 0.51 - 0.44 * h).normalize()
    shader.uniforms.day.value = day
    shader.uniforms.heat.value = heat
    dome.position.copy(camera.position)
    const proj = dir.clone().multiplyScalar(245).add(camera.position).project(camera)
    let vis = day * (1 - Math.min(1, Math.hypot(proj.x, proj.y) * 0.86))
    if (proj.z > 1 || h <= 0) vis = 0
    if (vis > 0) {
      for (let i = 1; i < 90; i++) {
        let x = camera.position.x + dir.x * i,
          z = camera.position.z + dir.z * i
        if (
          game.nearby(x, z).some((b) => b.top > camera.position.y + dir.y * i && within(b, x, z))
        ) {
          vis = 0
          break
        }
      }
    }
    flare.style.opacity = vis * 0.5
    flare.style.setProperty('--sun-x', (proj.x * 0.5 + 0.5) * 100 + '%')
    flare.style.setProperty('--sun-y', (0.5 - proj.y * 0.5) * 100 + '%')
    const x = Math.round(p.x * 3) / 3,
      z = Math.round(p.z * 3) / 3
    if (refresh) {
      const size = game.quality === 'High' ? 2048 : game.quality === 'Fast' ? 768 : 1280
      const span = game.quality === 'High' ? 22 : 39
      if (sun.shadow.camera.right !== span) {
        Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span })
        sun.shadow.camera.updateProjectionMatrix()
      }
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.map?.dispose()
        sun.shadow.map = null
        sun.shadow.mapSize.set(size, size)
      }
      sun.target.position.set(x, p.y + elevation(x, z), z)
      sun.position.copy(sun.target.position).addScaledVector(dir, h < 0 ? -80 : 80)
    }
    sun.color.set('#a1c6ff').lerp(col.set('#ffdfad').lerp(new T.Color('#fffaf2'), 1 - heat), day)
    sun.intensity = (0.47 + 2.9 * day) * clamp(Math.abs(h) * 4, 0.09, 1)
    hemi.intensity = 0.62 + day * 1.04
    hemi.color.set('#739cef').lerp(col.set('#fff5ef'), day)
    hemi.groundColor.set('#535177').lerp(col.set('#e0c7bb'), day)
    scene.environmentRotation.y = scene.environment.isCubeTexture ? 0 : -a
    scene.environmentIntensity = scene.environment.isCubeTexture ? 1.05 : 0.24 + 0.59 * day
    scene.fog.color.set('#1b2c50').lerp(col.set('#edc7a9'), day)
    for (const m of [...finish.windows, ...finish.shops]) {
      m.emissiveMap = m.map
      m.emissive.set('#ffbe6e')
      m.emissiveIntensity =
        (1 - day) * ([2.16, 0.036, 0.093, 2.54, 0.06, 1.6][finish.windows.indexOf(m)] ?? 1.43)
    }
    finish.glass.forEach((m, i) => {
      m.emissiveMap = m.map
      m.emissive.set('#ffbb61')
      m.emissiveIntensity = (1 - day) * [0.06, 3.9, 0.07, 4.15, 0.23][i]
    })
    if (finish.shopNight) {
      finish.shopNight.value = 1 - day
      finish.shopSpill.opacity = (1 - day) * 0.48
    }
    if (finish.gallery) finish.gallery.uniforms.night.value = 1 - day
    finish.lamp.emissiveIntensity = 0.04 + (1 - day) * 4.8
  }
}
export class View {
  constructor(canvas, settings, game) {
    this.settings = settings
    this.game = game
    const gl = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }))
    gl.shadowMap.enabled = true
    gl.shadowMap.autoUpdate = false
    this.shadowDue = 0
    gl.shadowMap.type = T.PCFSoftShadowMap
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(52, 1, 0.095, 525)
    this.yaw = Math.PI / 2
    this.focus = V()
    this.pitch = 0.204
    this.zoom = 2
    this.since = 0
    this.first = true
    this.scale = 1
    this.autoScale = 1
    this.frameCost = 0
    this.frames = 0
    this.visual = {}
    this.interpolatedPlayer = null
    this.resize()
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    // Assigning the canvas size erases its pixels even at the same size.
    // Defer the change until it can be followed immediately by a new frame.
    this.sizePending = true
  }
  commitSize() {
    if (!this.sizePending) return
    this.sizePending = false
    const dpr =
      Math.min(devicePixelRatio, Math.sqrt(2300000 / innerWidth / innerHeight), 1.7) *
      this.scale *
      this.autoScale
    const canvas = this.renderer.domElement
    if (
      canvas.width === Math.floor(innerWidth * dpr) &&
      canvas.height === Math.floor(innerHeight * dpr)
    )
      return
    this.renderer.setDrawingBufferSize(innerWidth, innerHeight, dpr)
  }
  async init(progress = async () => {}) {
    let loader = new T.TextureLoader()
    const [sky, moon, hdri, galleryCube] = await Promise.all([
      loader.loadAsync(asset('/art/horizon.webp')),
      loader.loadAsync(asset('/art/moon.webp')),
      new HDRLoader().loadAsync(asset('/art/amber.hdr')),
      prepareGallery(),
      prepareMaterials(),
      preload(),
    ])
    sky.wrapS = T.RepeatWrapping
    sky.colorSpace = moon.colorSpace = T.SRGBColorSpace
    const game = this.game,
      world = this.scene,
      s = (this.district = group(world))
    s.matrixAutoUpdate = false
    hdri.mapping = T.EquirectangularReflectionMapping
    finish.galleryCube = galleryCube
    finish.sky = sky
    world.environment = hdri
    this.sun = atmosphere(world, sky, moon, game)
    await progress('Building Braamfontein…')
    this.city = await cityArt(s, game, this.camera, progress)
    await progress('Fitting Quinn and the cart…')
    const rider = (this.foreground = group(s))
    this.fx = effects(rider, game)
    const actor = group(rider)
    this.cat = await player(actor, game, sky)
    this.portrait = portrait(this, actor)
    this.fish = pickups(rider, game)
    const driven = group(rider),
      run = trolley(driven, game)
    this.carts = [
      (dt) => {
        driven.visible = game.p.riding
        if (driven.visible) run(game.p, game.p, dt)
      },
    ]
    const parked = group(rider),
      still = trolley(parked, game)
    const origin = { x: 0, y: 0, z: 0, yaw: 0 }
    let fitted
    const idle = game.city.carts.map(() => group(rider))
    // Share every wheel, wire, shader and texture among all stationary carts.
    // Update only the local template once, then instance its static meshes.
    still(origin, {}, 0)
    const frame = parked.children[0]
    const geometry = frame.clone()
    geometry.traverse((o) => {
      if (o.isSprite) o.visible = false
    })
    const patches = idle.map((root) => {
      const copy = geometry.clone()
      root.add(copy)
      const blob = shadow(root, 0, 0.016, 0, 1.18, 1.62)
      return { root, copy, blob }
    })
    parked.visible = false
    this.carts.push((dt) => {
      const pr = game.profile,
        next = pr.flag + pr.paint * 10 + pr.basket * 100 + pr.boost * 1000 + pr.grip * 10000
      if (fitted !== next) {
        fitted = next
        still(origin, {}, 0.016)
        const fabric = frame.getObjectByName('pennant').material
        for (const { copy } of patches) copy.getObjectByName('pennant').material = fabric
      }

      for (let i = 0; i < patches.length; i++) {
        const a = game.city.carts[i],
          { root, copy, blob } = patches[i]
        root.visible =
          (!game.p.riding || a !== game.active) &&
          dist(a, game.p) < 43 &&
          (a.y < 6 || game.p.y > a.y - 4)
        root.matrixWorldAutoUpdate = root.visible
        if (!root.visible) continue
        root.position.set(a.x, a.y, a.z)
        root.rotation.y = -a.yaw
        blob.rotation.x = -Math.PI / 2 - Math.atan(grade(a.z) * Math.cos(a.yaw))
        blob.rotation.y = Math.atan(grade(a.z) * Math.sin(a.yaw))
        copy.rotation.set(a.pitch || 0, 0, a.bank || 0)
        blob.visible = Math.abs(a.y - game.floorAt(a.x, a.z, a.y + 0.12).h) < 0.07
        for (let j = 0; j < copy.children.length; j++)
          copy.children[j].visible = frame.children[j].visible
      }
    })
    reflections(this, sky)
    this.cat(0.016)
    // Upload once, including signs and clothing away from the starting camera.
    // Long batches yield so the progress indicator and browser stay responsive.
    await progress('Uploading textures…')
    const textures = new Set()
    world.traverse((o) => {
      if (!o.material) return
      for (const m of Array.isArray(o.material) ? o.material : [o.material])
        for (const value of Object.values(m))
          if (value?.isTexture && value.image && !value.isRenderTargetTexture) textures.add(value)
    })
    textures.add(galleryCube)
    for (const room of [finish.rooms0, finish.rooms1, finish.rooms2, finish.rooms3])
      textures.add(room.map)
    for (const map of textures) {
      this.renderer.initTexture(map)
      await progress()
    }
    // Construct the second rig only when the workshop is first opened.
    this.rotation = 0
    this.shop = () => {
      this.shop = () => {}
      this.showroom(sky).catch((err) => console.error(err))
    }
  }
  async showroom(sky) {
    const s = new T.Scene(),
      camera = new T.PerspectiveCamera(34, 1, 0.01, 18)
    const g = this.game,
      preview = Object.create(g)
    preview.polish = workshopProbe()
    preview.floorAt = () => ({ h: 0, floor: { kind: 'tile' } })
    // The stand stays level even when the workshop opens during a trick.
    preview.p = {
      ...g.p,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      bank: 0,
      turn: 0,
      spin: 0,
      leap: 0,
      heave: 0,
      twist: 0,
      land: 0,
      speed: 0,
      vy: 0,
      vx: 0,
      vz: 0,
      skating: false,
      grounded: true,
      boosting: false,
      braking: false,
    }
    preview.time = 0
    s.environment = this.scene.environment
    s.environmentIntensity = 1.05
    const background = await new T.TextureLoader().loadAsync(asset('/art/workshop.webp'))
    background.colorSpace = T.SRGBColorSpace
    s.background = background
    const key = new T.DirectionalLight(0xffebc7, 2.17)
    key.position.set(1.6, 1.8, -0.5)
    s.add(key, new T.HemisphereLight(0xfff5ea, 0xead0bd, 1.74))
    const cart = group(s),
      motion = trolley(cart, preview),
      cat = await player(s, preview, sky)
    this.shop = (mode, dt = 0.033) => {
      let foot = mode === 'cat'
      preview.time += dt
      const p = preview.p,
        ratio = innerWidth / innerHeight
      p.riding = cart.visible = !foot
      p.yaw = 0.86 + this.rotation + Math.sin(preview.time * 0.69) * 0.17
      motion(p, {}, dt)
      cat(dt)
      let range = 3.65 * Math.max(1, Math.min(1.86, 1.21 / ratio))
      camera.aspect = ratio
      camera.clearViewOffset()
      const h = 0.68
      camera.position.set(0, h + range * 0.18, -range)
      camera.lookAt(0, h, 0)
      if (ratio < 1)
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          0,
          innerHeight * 0.174,
          innerWidth,
          innerHeight,
        )
      else if (foot)
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          -innerWidth * 0.036,
          0,
          innerWidth,
          innerHeight,
        )
      camera.updateProjectionMatrix()
      background.repeat.set(Math.min(1, ratio / 1.78), Math.min(1, 1.78 / ratio))
      background.offset.set((1 - background.repeat.x) / 2, (1 - background.repeat.y) * 0.34)
      this.commitSize()
      this.renderer.render(s, camera)
    }
  }
  // Author the collision and animation poses in street-relative coordinates.
  // Apply the fitted neighbourhood grade once, after foot IK, cloth and wheel contact.
  renderStreet(cam) {
    const root = this.district
    root.matrix.set(1, 0, 0, 0, slopeX, 1, slopeZ, 0, 0, 0, 1, 0, 0, 0, 0, 1)
    root.matrixWorldNeedsUpdate = true
    // r180 stamps shadow casters with the NEXT frame number. Reserve it
    // so changed instance buffers (especially shrubs) always upload.
    const pass = this.renderer.shadowMap.needsUpdate
    this.renderer.render(this.scene, cam)
    if (pass) this.renderer.info.render.frame++
    root.matrix.identity()
    root.matrixWorldNeedsUpdate = true
  }
  orbit(a, b) {
    this.yaw += a
    this.pitch = clamp(this.pitch + b, 0.04, 1.09)
    this.since = 0.88
  }
  chase(dt) {
    const p = this.game.p,
      camera = this.camera
    if (p.skating) {
      // A three-quarter chase angle on the flat swings to a side shot
      // at the lip. Stay inside the coping as the rider drops back in.
      const air = Math.max(0, p.y - summit - pipe.r)
      const close = level(p.leap || 0)
      const rise = clamp((Math.abs(p.s) - 2.5) / 16, 0, 1)
      const wall = rise * rise * (3 - 2 * rise)
      const scale = [0.8, 0.91, 1][this.zoom] * clamp(0.94 / camera.aspect, 1, 1.29)
      const lead = p.exiting ? 0.075 : 0.105
      const look = V(
        p.x + p.vx * lead,
        p.y + elevation(p.x, p.z) + 0.92 - 0.38 * close + clamp(p.vy * 0.051, -0.62, 0.84),
        p.z + clamp(p.vz * lead, -1.7, 1.7),
      )
      if (!this.filming) {
        this.filming = true
        this.skateAzimuth = this.yaw
      }
      // Interpolate the direction of the boom, not its endpoints. Crossing
      // the cart during a 180 would briefly put the camera inside Quinn.
      const offsetX = p.camSide * (2.75 + wall * 5.25) - p.vx * 0.12 * (1 - wall)
      const offsetZ = 7 * Math.cos(p.yaw) * (1 - wall) + wall * 1.78 * Math.sign(p.s)
      const targetYaw = p.exiting ? p.yaw : Math.atan2(-offsetX, offsetZ)
      this.skateAzimuth +=
        angle(targetYaw - this.skateAzimuth) * (1 - Math.exp(-dt * (p.exiting ? 7.8 : 9.1)))
      this.yaw = this.skateAzimuth
      this.focus.lerp(look, 1 - Math.exp(-dt * 20))
      const boom = (7.15 + wall * 0.88 + air * 0.15 - 2.16 * close) * scale
      camera.position.set(
        p.x - Math.sin(this.yaw) * boom,
        p.y + elevation(p.x, p.z) + 3.95 + wall * 0.58 - 2.53 * close + Math.max(0, -p.vy) * 0.057,
        p.z + Math.cos(this.yaw) * boom,
      )
      const limit = pipe.flat + pipe.r - 1.22
      camera.position.z = clamp(camera.position.z, pipe.z - limit, pipe.z + limit)
      camera.fov = damp(camera.fov, 52 + Math.min(8, p.speed * 0.32) + air * 0.36, 7, dt)
      camera.updateProjectionMatrix()
      camera.lookAt(this.focus)
      camera.rotateZ(-0.04 * p.steer * (1 - wall) + 0.022 * Math.sin(p.pitch))
      camera.updateMatrixWorld()
      this.first = false
      return
    }
    if (this.filming) {
      this.filming = false
      if (!this.first) {
        this.since = 0
        this.exitView = 0.38
      }
    }
    if (this.first) this.exitView = 0
    const handoff = this.exitView || 0
    if (handoff > 0) {
      this.exitPosition ??= V()
      this.exitPosition.copy(camera.position)
      this.exitView = Math.max(0, handoff - dt)
    }
    this.since -= dt
    if (
      p.riding &&
      (p.speed > 0.16 || Math.abs(p.turn) > 0.03 || (p.grounded && p.floor?.kind === 'taxi'))
    ) {
      if (Math.abs(p.steer) > 0.25) this.since = Math.min(this.since, 0.09)
      if (this.since < 0)
        this.yaw += angle(p.yaw - this.yaw) * (1 - Math.exp(-dt * (13.5 - 5 * p.drift)))
    }
    let pitch = this.pitch,
      aim = V(Math.sin(this.yaw), 0, -Math.cos(this.yaw))
    const overview = bridgePullback(this.zoom, p.z)
    pitch += overview * 0.62 - grade(p.z) * aim.z * 0.65
    const far =
      (1 + overview) *
      [0.75, 1, 1.49][this.zoom] *
      (p.riding ? 4.69 : 3.45) *
      Math.max(1, Math.min(1.47, 0.83 / camera.aspect))
    let at = V(p.x, p.y + (p.riding ? 1.22 : 0.665), p.z)
    if (this.first || at.distanceTo(this.focus) > 6) this.focus.copy(at)
    this.first = false
    // Follow horizontal steering promptly. Use a softer vertical spring
    // over paving joints and let the jumper move inside the frame.
    const lift = damp(this.focus.y, at.y, p.grounded ? 13 : 9, dt)
    this.focus.lerp(at, 1 - Math.exp(-dt * 44))
    this.focus.y = lift
    const extent = far * Math.cos(pitch)
    camera.position.copy(this.focus).addScaledVector(aim, -extent)
    camera.position.y += Math.sin(pitch) * far
    // Preserve follow distance near movable obstacles. Only opaque architecture
    // may pull the camera in. Sweep from the shoulder along the entire boom.
    const end = camera.position.clone()
    for (let i = 2; i <= 20; i++) {
      let v = V().lerpVectors(this.focus, end, i / 20)
      if (
        this.game
          .nearby(v.x, v.z)
          .some(
            (r) =>
              ['house', 'tank', 'cooler'].includes(r.kind) &&
              v.y < r.top + 0.06 &&
              v.y > r.base &&
              within(r, v.x, v.z, 0.13),
          )
      ) {
        camera.position.lerpVectors(this.focus, end, (i - 1) / 20)
        break
      }
    }
    // Evaluate the final boom only after resolving walls. A passing taxi
    // can reveal the rider without toggling the entire vehicle off and on.
    for (const t of this.game.taxis) {
      const pose = taxiPose(t, this.game.renderBlend, (t.pose ??= {}))
      pose.clearance = taxiClearance(pose, this.focus, camera.position)
    }
    const shake = (p.shock || 0) * 0.31
    camera.position.y +=
      elevation(this.focus.x, this.focus.z) + shake * Math.cos(this.game.time * 119)
    // A low orbit or a sudden climb must not put the camera below Yale Rd.
    if (p.z < -113.5 && camera.position.z < -113.5) {
      const { x, z } = camera.position
      camera.position.y = Math.max(camera.position.y, asphalt(x, z) + elevation(x, z) + 0.38)
    }
    camera.position.x += shake * Math.sin(this.game.time * 97)
    camera.fov = damp(
      camera.fov,
      (camera.aspect < 0.75 ? 62 : 48) + p.speed * 0.36 + (p.boosting ? 3 : 0),
      6,
      dt,
    )
    camera.updateProjectionMatrix()
    const target = this.focus.clone().addScaledVector(aim, 0.62 + p.speed * 0.066)
    target.y += elevation(this.focus.x, this.focus.z)
    if (handoff > 0 && !this.first)
      camera.position.lerp(this.exitPosition, Math.exp(-dt * (13 + 3 / handoff)))
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }
  // Compile materials including the dormant boost, prepare the environment,
  // and draw the actual spawn under the opaque loading screen. Polling a fence
  // lets the UI keep painting instead of blocking on gl.finish().
  async warmFrame() {
    const renderer = this.renderer
    await renderer.compileAsync(this.scene, this.camera)
    await this.portrait()
    this.commitSize()
    renderer.shadowMap.needsUpdate = true
    this.renderStreet(this.camera)
    await this.waitForGPU()
  }
  async waitForGPU() {
    const gl = this.renderer.getContext()
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) return
    gl.flush()
    try {
      while (!gl.isContextLost() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
        await new Promise((resolve) => setTimeout(resolve, 12))
      }
    } finally {
      gl.deleteSync(fence)
    }
    this.frames = this.frameCost = 0
  }
  draw(dt, blend = 1, warm = false) {
    this.commitSize()
    const g = this.game,
      current = g.p,
      prev = g.previous
    if (prev && prev.riding === current.riding) {
      if (this.interpolatedPlayer !== current) {
        this.visual = {}
        this.interpolatedPlayer = current
      }
      const pose = Object.assign(this.visual, current)
      for (const key of [
        'x',
        'vx',
        'vz',
        's',
        'steer',
        'y',
        'z',
        'pitch',
        'twist',
        'bank',
        'heave',
        'speed',
        'turn',
        'land',
        'bump',
        'vy',
        'drive',
      ]) {
        const a = prev[key] ?? current[key] ?? 0
        pose[key] = a + ((current[key] ?? a) - a) * blend
      }
      // Never interpolate 1 back to 0 through a second leap on landing.
      if (current.leap > 0) pose.leap = prev.leap + (current.leap - prev.leap) * blend
      if (prev.skating && current.skating)
        pose.spin = prev.spin + angle(current.spin - prev.spin) * blend
      pose.yaw = prev.yaw + angle(current.yaw - prev.yaw) * blend
      g.p = pose
    }
    const fast = this.settings.quality === 'Fast',
      high = this.settings.quality === 'High'
    const shadow = this.renderer.shadowMap
    const refresh =
      this.first || this.shadowDue <= g.time || Math.abs(g.clock - this.shadowClock) > 1
    if (refresh) {
      this.shadowDue = g.time + 1 / (fast ? 12 : high ? 36 : 22)
      this.shadowClock = g.clock
    }
    g.renderBlend = blend
    this.chase(dt)
    this.sun(g.p, g.clock, this.camera, refresh)
    this.cat(dt)
    this.fish(this.yaw)
    this.city(dt)
    this.carts.forEach((fn) => fn(dt))
    this.fx.draw(dt, this.camera, warm)
    if (warm) {
      g.p = current
      return this.warmFrame()
    }

    this.portrait()
    shadow.needsUpdate = refresh
    this.renderStreet(this.camera)
    g.p = current
    // Tune resolution in slow steps. A vsync-limited 60 Hz display should not
    // trigger permanent downsampling just because its interval exceeds 10 ms.
    // Estimate display cadence from a run of fast frames rather than a
    // single lucky timestamp. Aim for 10 ms on 100+ Hz displays.
    if (dt >= 0.003 && dt < 0.0105) this.quickFrames = Math.min(16, (this.quickFrames || 0) + 1)
    else if (dt > 0.013) this.quickFrames = Math.max(0, (this.quickFrames || 0) - 0.1)
    if (this.quickFrames >= 5) this.highRefresh = true
    this.frameCost += Math.min(dt, 0.045)
    if (++this.frames >= 64) {
      const budget = this.highRefresh ? 0.01005 : 0.0171
      const mean = this.frameCost / this.frames
      const slow = mean > budget * 1.08
      this.headroom = mean < budget * 0.96 ? (this.headroom || 0) + 1 : 0
      const adjust = slow ? -0.07 : this.headroom >= 5 && mean < budget * 0.91 ? 0.035 : 0
      const scale = clamp(this.autoScale + adjust, fast ? 0.75 : high ? 0.68 : 0.72, 1)
      if (scale !== this.autoScale) {
        this.headroom = 0
        this.autoScale = scale
        this.resize()
      }
      this.frames = this.frameCost = 0
    }
  }
}
