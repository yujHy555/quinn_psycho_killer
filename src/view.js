import { skyLight } from './indirect.js'
import { preloadCanopy } from './canyon.js'
import { asset } from './asset.js'
import { prepareMaterials } from './materials.js'
import * as T from 'three'
import { environment } from './world.js'
import { player, guardian, portal, pickups } from './actors.js'
import { V, dispose, glow } from './art.js'
import { clamp, damp, angle, dist, tubePoint } from './sim.js'
export class View {
  constructor(canvas, settings) {
    this.canvas = canvas
    this.settings = settings
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.camera = new T.PerspectiveCamera(55, innerWidth / innerHeight, 0.045, 220)
    this.focus = V()
    this.yaw = this.look = 0
    this.pitch = 0.338
    this.zoom = 1
    this.autoScale = 1
    this.frameTimes = []
    this.resize()
  }
  resize() {
    const r = this.renderer,
      quality = this.settings.quality
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    r.setPixelRatio(
      quality === 'High'
        ? Math.min(devicePixelRatio, 2)
        : quality === 'Eco'
          ? 0.8
          : Math.min(1.45, devicePixelRatio) * this.autoScale,
    )
    r.setSize(innerWidth, innerHeight, false)
    r.shadowMap.enabled = quality === 'High' || (quality === 'Auto' && this.autoScale > 0.78)
    if (this.scene)
      this.scene.traverse((o) => {
        if (o.material) o.material.needsUpdate = true
      })
  }
  clear() {
    if (!this.scene) return
    dispose(this.scene)
    this.sun.shadow.dispose()
    this.scene = null
    this.hero = null
  }
  async start(game) {
    this.clear()
    this.game = game
    this.hero = null
    const l = game.id,
      s = (this.scene = new T.Scene())
    s.background = new T.Color(l ? '#5892be' : '#ffdfa1')
    s.fog = new T.FogExp2(l ? '#95abcf' : '#ffd9b9', l ? 0.021 : 0.014)
    s.add(new T.HemisphereLight(l ? '#ddf8ff' : '#f7f9ff', l ? '#9869d3' : '#b5a7ab', l ? 1.23 : 0.925))
    const sun = (this.sun = new T.DirectionalLight(l ? '#ffe3b8' : '#ffe7b0', l ? 2.4 : 2.82))
    s.add(sun, sun.target)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(innerWidth < 900 ? 1024 : 1536)
    Object.assign(sun.shadow.camera, { near: 1, far: 68, left: -19, right: 19, top: 19, bottom: -19 })
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.024
    sun.shadow.radius = 2
    const edge = new T.DirectionalLight(l ? '#65caff' : '#a0ccff', 1.12)
    edge.position.set(-3, 4, -8)
    s.add(edge)
    const bounce = new T.DirectionalLight(l ? '#ffe0ae' : '#ffebd0', 0.83)
    bounce.position.set(-6, 3, 8)
    s.add(bounce)
    const [backdrop, , canopy] = await Promise.all([
      new T.TextureLoader().loadAsync(asset('/art/' + game.info.sky + '.webp')),
      prepareMaterials(l),
      l ? preloadCanopy() : null,
    ])
    s.add(skyLight(backdrop, l))
    this.world = environment(s, game, backdrop, canopy)
    this.sight = { value: V() }
    const guarded = new Set()
    s.traverse((o) => {
      const mat = o.material
      if (
        o.userData.vehicle ||
        !mat ||
        guarded.has(mat) ||
        mat.userData.cutaway ||
        !(mat.isMeshStandardMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial)
      )
        return
      guarded.add(mat)
      const previous = mat.onBeforeCompile,
        cache = mat.customProgramCacheKey()
      mat.userData.cutaway = true
      mat.customProgramCacheKey = () => cache + '-sightline'
      mat.onBeforeCompile = (shader, renderer) => {
        previous.call(mat, shader, renderer)
        shader.uniforms.quinnFocus = this.sight
        shader.fragmentShader = 'uniform vec3 quinnFocus;\n' + shader.fragmentShader
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
     #include <clipping_planes_fragment>
     vec3 ray=-vViewPosition;
     float along=dot(ray,quinnFocus)/max(.001,dot(quinnFocus,quinnFocus));
     float d=length(ray-along*quinnFocus);
     if(along>0. && along<1. && d<1.25 && dot(ray-quinnFocus,viewMatrix[1].xyz)>-.36 && abs(dot(normalize(vNormal),viewMatrix[1].xyz))<.85) {
      float edge=smoothstep(.51,1.18,d)+smoothstep(.89,.975,along);
      float pattern=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(edge<pattern)discard;
     }`,
        )
      }
    })
    this.fish = pickups(s, game)
    this.boss = guardian(s, game, backdrop)
    this.gate = portal(s, game)
    this.hero = await player(s, game, backdrop)
    this.sparks = Array.from({ length: 20 }, () => ({
      obj: glow(s, '#ffde71', 0, 0, 0, 0.32, 1.3),
      life: 0,
      v: V(),
    }))
    this.center()
    this.draw(0)
  }
  burst(x, y, z, color) {
    for (let o of this.sparks) {
      o.obj.position.set(x, y, z)
      o.obj.material.color.set(color)
      o.v.set(Math.random() * 8 - 4, Math.random() * 6, Math.random() * 8 - 4)
      o.life = 0.27 + Math.random() * 0.37
    }
  }
  center() {
    let p = this.game.p
    this.focus.set(p.x, p.y + 1.08, p.z)
    this.yaw = this.look = 0
    this.pitch = 0.338
    this.arm = 6.1
  }
  orbit(x, y) {
    this.look = 1.56
    this.yaw += x * this.settings.sensitivity
    this.pitch = clamp(this.pitch + y * this.settings.sensitivity, 0.065, 1.09)
  }
  follow(dt) {
    let game = this.game,
      p = game.p,
      b = game.boss,
      cam = this.camera
    const fighting = game.count === game.items.length && b.hp && dist(p, b) < 11
    this.look = Math.max(0, this.look - dt)
    if (p.tube) {
      let here = tubePoint(Math.max(0, p.tube - 0.112)),
        there = tubePoint(Math.min(1, p.tube + 0.17))
      this.yaw = p.yaw
      cam.position.set(here.x, here.y + 1.25, here.z + 1.45)
      cam.lookAt(there.x, there.y + 0.55, there.z - 1)
      this.focus.set(p.x, p.y + 0.98, p.z)
      this.arm = 3.5
    } else {
      if (p.riding) this.yaw += angle(p.yaw + 0.182 - this.yaw) * (1 - Math.exp(-6 * dt))
      else if (fighting && this.settings.auto && !this.look) {
        const locked = Math.atan2(b.x - p.x, p.z - b.z)
        this.yaw += angle(locked - this.yaw) * (1 - Math.exp(-3.2 * dt))
      } else if (this.settings.auto && !this.look && p.speed > 0.5) {
        const a = angle(p.yaw - this.yaw)
        if (Math.abs(a) < 0.64) this.yaw += a * (1 - Math.exp(-0.82 * dt))
        this.pitch = damp(this.pitch, 0.338, 1.5, dt)
      }
      let dx = Math.sin(this.yaw),
        dz = -Math.cos(this.yaw)
      let aim = p.riding ? 1.36 : fighting ? 1 : 1.08
      let k = 1 - Math.exp(-14 * dt)
      this.focus.x += (p.x + p.vx * 0.064 - this.focus.x) * k
      this.focus.z += (p.z + p.vz * 0.064 - this.focus.z) * k
      this.focus.y = damp(this.focus.y, p.y + aim, p.grounded ? 12 : 5.2, dt)
      // Centre the whole vehicle, including its rear wheels and angled handle.
      const rideDistance = Math.max(6.15, 3.03 / cam.aspect) * Math.max(1, this.zoom)
      let arm = p.riding ? rideDistance : (fighting ? 6.38 : 6.1) * this.zoom
      let pitch = p.riding ? 0.409 : this.pitch
      if (fighting) pitch = Math.max(pitch, 0.411)
      if (game.id && p.z < -32 && p.z > -54) pitch = Math.max(pitch, 0.527)
      // Keep the boom independent of movable props. The sightline cutaway
      // handles blockers without rapid focal length or distance changes.
      this.arm = damp(this.arm, arm, 6, dt)
      cam.position
        .copy(this.focus)
        .add(V(-dx * this.arm, Math.max(1.2, Math.tan(pitch) * this.arm), -dz * this.arm))
      const lead = p.riding ? 0.9 : 1.64
      cam.lookAt(this.focus.x + dx * lead, this.focus.y + 0.19, this.focus.z + dz * lead)
    }
    let fov = (cam.aspect < 0.88 ? 67 : 55) + (p.tube ? 20 : p.riding ? 4 : p.running ? 5 : 0)
    cam.fov = damp(cam.fov, fov, 6, dt)
    cam.updateProjectionMatrix()
    this.sun.position.set(p.x + 13, 22, p.z - 10)
    this.sun.target.position.set(p.x, 0, p.z - 4)
  }
  draw(dt) {
    this.follow(dt)
    const p = this.game.p
    this.camera.updateMatrixWorld()
    this.sight.value
      .set(p.x, p.y + (p.riding ? 1.67 : 0.56), p.z)
      .applyMatrix4(this.camera.matrixWorldInverse)
    if (p.tube) this.sight.value.set(0, 0, 0)
    this.hero(dt)
    this.world(this.camera, dt)
    this.fish(this.yaw)
    this.boss()
    this.gate()
    for (let o of this.sparks) {
      o.obj.visible = o.life > 0
      if (!o.obj.visible) continue
      o.life -= dt
      o.v.y -= dt * 9
      o.obj.position.addScaledVector(o.v, dt)
      o.obj.scale.setScalar(Math.max(0.01, o.life * 0.98))
    }
    // Static shadow map when at rest, refresh with movement or navigation.
    const track = this.game.p
    if (
      !dt ||
      track.speed > 0.05 ||
      track.jump ||
      track.land ||
      this.game.boss.phase !== 'wait' ||
      this.game.time - this.shadowTime > 0.12 ||
      !this.shadowTime
    ) {
      this.shadowTime = this.game.time
      this.renderer.shadowMap.needsUpdate = true
    }
    this.renderer.render(this.scene, this.camera)
  }
  adaptive(dt) {
    if (this.settings.quality !== 'Auto') return
    let a = this.frameTimes
    a.push(dt)
    if (a.length === 40 || (a.length === 8 && dt > 0.08)) {
      let avg = a.reduce((sum, x) => sum + x) / a.length
      a.length = 0
      let next = clamp(
        this.autoScale + (avg > 0.055 ? -0.24 : avg > 0.025 ? -0.12 : avg < 0.017 ? 0.08 : 0),
        0.65,
        1,
      )
      if (next !== this.autoScale) {
        this.autoScale = next
        this.resize()
      }
    }
  }
}
