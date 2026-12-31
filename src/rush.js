import * as T from 'three'
import { clamp, damp } from './sim.js'

// Narrow clip-space ribbons cost one draw, rather than sampling every sky
// and road pixel. The focus follows steering and the screen-space velocity.
export function rush(scene) {
  const flow = { value: new T.Vector4() },
    centre = { value: new T.Vector2() }
  const shape = new T.PlaneGeometry(1, 1, 5, 1)
  const geometry = new T.InstancedBufferGeometry().copy(shape)
  geometry.instanceCount = 88
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { flow, centre },
    vertexShader: `
    uniform vec4 flow;
    uniform vec2 centre;
    varying vec3 vStyle;
    varying vec2 vUv;
    float hash(float n){return fract(sin(n*53.786+3.8)*411.195);}
    void main(){
      float i=float(gl_InstanceID);
      float pair=floor(i*.5), secondary=mod(i,2.);
      float time=flow.x, power=flow.y;
      float cycle=time*(.78+.52*hash(pair))+hash(pair+60.)-.057*secondary;
      float phase=fract(cycle);
      float seed=pair+73.*floor(cycle);
      float angle=pair*2.39996+(hash(seed+371.)-.5)*.19 + .019*secondary;
      vec2 ray=vec2(cos(angle),sin(angle));
      ray/=max(abs(ray.x),abs(ray.y));
      float weight=hash(seed+12.);
      float len=(.17+.48*weight)*(1.-.47*secondary)*(.62+.38*power);
      float r=.44+phase*(.75+len)-len*(1.-uv.x);
      float fade=smoothstep(.48,.84,r)*smoothstep(.01,.28,phase)*(1.-smoothstep(.77,1.,phase));
      vec2 p=mix(centre,ray,r);
      p.x+=flow.z*(1.-r)*r*.18;
      vec2 tangent=normalize(vec2(-ray.y,ray.x*flow.w));
      float width=(.013+.033*weight)*(1.-.47*secondary)*(.65+power*.42);
      p+=tangent*vec2(1./flow.w,1.)*(uv.y-.5)*width*(.12+uv.x*1.25);
      gl_Position=vec4(p,0.,1.);
      vStyle=vec3(power*fade*(1.-.42*secondary),hash(pair+214.),weight);
      vUv=uv;
    }`,
    fragmentShader: `
    varying vec3 vStyle;
    varying vec2 vUv;
    void main(){
      float edge=abs(vUv.y*2.-1.);
      float core=1.-smoothstep(.04,.27+fwidth(edge)*.45,edge);
      float streak=smoothstep(.0,.82,vUv.x)*(1.-smoothstep(.89,1.,vUv.x));
      vec3 tint=vStyle.y<.14?vec3(1.,.58,.12):mix(vec3(.04,.77,1.),vec3(.55,.92,1.),vStyle.y);
      vec3 color=mix(tint,vec3(1.),core*.77);
      float a=(.54*(1.-edge)*(1.-edge)+.79*core)*streak*vStyle.x*(.54+.46*vStyle.z);
      gl_FragColor=vec4(color,a);
    }`,
  })
  const trail = new T.Mesh(geometry, mat)
  trail.renderOrder = 500
  trail.frustumCulled = false
  scene.add(trail)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const aim = new T.Vector3(),
    inverse = new T.Quaternion()
  let power = 0,
    turn = 0,
    clock = 0
  return (p, dt, camera, warm = false) => {
    const speed = clamp(p.speed / 24, 0, 1)
    const active = p.riding && p.boosting && !p.skating && !reduced.matches
    power = damp(power, active ? 0.39 + 0.61 * speed : 0, active ? 14 : 18, dt)
    trail.visible = warm || power > 0.008
    if (!trail.visible) return
    turn = damp(turn, clamp(p.turn * 0.48, -1, 1), 9, dt)
    clock += dt * (0.99 + speed * 1.97)
    aim.set(p.vx, 0, p.vz).applyQuaternion(inverse.copy(camera.quaternion).invert())
    const drift = aim.x / Math.max(6, p.speed)
    centre.value.set(
      clamp(0.135 * turn + 0.23 * drift, -0.27, 0.27),
      clamp((0.58 * aim.y) / Math.max(6, p.speed), -0.16, 0.22),
    )
    flow.value.set(clock, power, turn, camera.aspect)
  }
}
