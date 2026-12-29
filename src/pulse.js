import * as T from 'three'
import { group, mesh, glow, ring, basic, tex } from './art.js'
import { TAU, clamp } from './sim.js'

// Polar coordinates keep the white-hot front exactly on the simulated
// collision radius. The trailing filaments are decorative and harmless.
const rippleShader = `
varying vec2 flow;
uniform float age;
uniform float radius;
uniform float beam;
uniform float charge;
void main(){
 float a=flow.x;
 float d=flow.y;
 float ripple=sin(9.*a+4.*age)*sin(17.*a-8.*age);
 float fine=sin(41.*a+10.*age+3.*ripple);
 float v=d+(.125*ripple+.051*fine)*smoothstep(.0,.45,abs(d));
 float falloff=exp(-abs(v)*3.7);
 float core=1.-smoothstep(.027,.113,abs(v));
 float echo=1.-smoothstep(.009,.043,abs(v+.28+.05*fine));
 float sparks=pow(abs(sin(39.*a+age*5.+v*4.)),9.)*exp(-abs(v+.24)*5.);
 float intensity=core+.64*echo+.69*falloff+.47*sparks;
 vec3 colour=mix(vec3(1.,.09,.014),vec3(.63,.054,1.),beam);
 colour=mix(colour,vec3(1.,.58,.12),falloff*(1.-beam));
 colour=mix(colour,vec3(1.,.98,.72),core*.96);
 float alpha=intensity*charge*(1.-smoothstep(.58,.75,abs(d)));
 gl_FragColor=vec4(colour,alpha);
 #include <colorspace_fragment>
}`
export function pulse(scene, game) {
  const boss = game.boss,
    moth = game.id
  const base = group(scene, 0, 1.34, boss.z)
  const uniforms = {
    age: { value: 0 },
    radius: { value: 0 },
    beam: { value: moth },
    charge: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms,
    vertexShader: `
 uniform float radius;
 uniform float beam;
 varying vec2 flow;
 void main(){
  float a=uv.x*6.2831853;
  float d=(uv.y-.5)*1.5;
  vec3 p=vec3(sin(a),0.,cos(a))*max(.001,radius+d);
  if(beam>.5){
   p=vec3(sign(uv.x-.5)*(1.15+d),0.,(fract(uv.x*2.)-.5)*26.);
  }
  flow=vec2(a,d);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
    fragmentShader: rippleShader,
  })
  const front = mesh(base, new T.PlaneGeometry(1, 1, 144, 10), mat, 0, 0, 0)
  front.frustumCulled = false
  front.renderOrder = 3
  if (moth) {
    // Keep two parallel edges as independent strips with no connector.
    const geometry = front.geometry
    const coords = [],
      uv = [],
      indices = []
    for (let s of [0, 1])
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          const n = coords.length / 3
          coords.push(0, 0, 0)
          uv.push(s * 0.5 + 0.00001 + 0.49998 * i, j)
          if (i && j) indices.push(n - 3, n - 2, n, n - 3, n, n - 1)
        }
    geometry.setIndex(indices)
    geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  }
  const sprite = tex(64, 64, (c) => {
    const light = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    light.addColorStop(0, '#ffffff')
    light.addColorStop(0.25, '#fffdddcc')
    light.addColorStop(1, '#ffffff00')
    c.fillStyle = light
    c.fillRect(0, 0, 64, 64)
    c.fillStyle = 'white'
    c.beginPath()
    c.moveTo(32, 0)
    c.lineTo(38, 25)
    c.lineTo(48, 32)
    c.lineTo(38, 38)
    c.lineTo(32, 64)
    c.lineTo(26, 38)
    c.lineTo(16, 32)
    c.lineTo(26, 25)
    c.fill()
  })
  const count = 360,
    particles = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      basic('white', {
        map: sprite,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      count,
    )
  particles.frustumCulled = false
  base.add(particles)
  const obj = new T.Object3D(),
    col = new T.Color()
  for (let i = 0; i < count; i++)
    particles.setColorAt(i, col.set(i % 4 === 0 ? '#ffffd5' : moth ? '#ff84fd' : '#ff8811'))
  const flash = glow(base, moth ? '#f56dff' : '#ff7a17', 0, 0.63, 0, 7.3, 0.86)
  const core = ring(base, basic(moth ? '#ffc1ff' : '#ffe7a3'), 0, 0.173, 0, 1, 0.026, 104)
  core.rotation.x = Math.PI * 0.5
  const echo = ring(base, basic('#ff7842'), 0, 0.163, 0, 1, 0.015, 108)
  echo.rotation.x = Math.PI / 2
  const charge = ring(base, basic('#ffb041'), 0, 0.135, 0, 1, 0.054, 84)
  charge.rotation.x = Math.PI / 2
  const beam = mesh(
    base,
    new T.BoxGeometry(2.3, 1.21, 26),
    basic('#f348ff', { transparent: true, depthWrite: false, opacity: 0.28 }),
    0,
    0.62,
    0,
  )
  return () => {
    const warn = boss.phase === 'warn',
      strike = boss.phase === 'strike',
      wave = boss.waves[0]
    base.visible = !!boss.hp && (moth ? warn || strike : !!wave || warn)
    if (!base.visible) return
    base.rotation.y = moth ? boss.aim : 0
    const t = game.time,
      f = clamp(boss.time / 1.68, 0, 1)
    echo.visible = !!boss.waves[1]
    if (echo.visible) echo.scale.set(boss.waves[1].r, boss.waves[1].r, 1)
    charge.visible = !moth && !!wave && warn
    charge.scale.set(2.95 - f * 2.47, 2.95 - f * 2.47, 1)
    const r = wave?.r ?? 2.95 - f * 2.47
    uniforms.age.value = t
    uniforms.radius.value = r
    uniforms.charge.value = warn ? 0.61 + f * 0.38 : 1
    core.visible = !moth
    core.scale.set(r, r, 1)
    beam.visible = !!moth
    beam.scale.y = warn ? 0.032 : 1
    beam.position.y = warn ? 0.015 : 0.62
    flash.material.opacity = warn ? f * 0.56 : Math.max(0, 1 - boss.time * 2.5)
    particles.count = warn ? 96 : count
    for (let i = 0; i < particles.count; i++) {
      const a = i * 2.39996323,
        life = (t * (1.4 + (i % 9) * 0.086) + i * 0.713) % 1
      const rad = Math.max(0.02, r + (warn ? 0.37 * life : -0.76 * life) + 0.12 * Math.cos(i))
      let h = 0.06 + Math.sin(life * Math.PI) * (0.18 + (i % 8) * 0.091) * (warn ? 0.65 : 1)
      if (moth)
        obj.position.set((i % 2 ? -1 : 1) * (1.14 - life * 0.42), h, (((i * 0.741) % 1) - 0.5) * 25)
      else obj.position.set(Math.cos(a) * rad, h, Math.sin(a) * rad)
      obj.rotation.set(0, moth ? 0 : Math.PI / 2 - a, 0.35 * Math.sin(a))
      const k = (0.048 + 0.011 * (i % 9)) * Math.sin(life * Math.PI)
      obj.scale.set(k, k * (i % 5 ? 1.6 : 4.1), k)
      obj.updateMatrix()
      particles.setMatrixAt(i, obj.matrix)
    }
    particles.instanceMatrix.needsUpdate = true
  }
}
