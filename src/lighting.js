// The Hillbrow and Ponte silhouettes appear exactly once, just north of
// east and slightly farther east from the centre of the district. The
// background is painted, so these are approximate bearings, not parallax.
export const skylineUV = `
vec3 skylineAt(sampler2D image,vec3 v,float y){
 float a=atan(v.z,v.x);
 float u=.605+.85*a;
 // Only the neutral outer strips can wrap into the remaining azimuths.
 if(u<0.)u=.291*(1.-abs(mod(-u/.81,2.)-1.));
 if(u>1.)u=1.-.256*(1.-abs(mod((u-1.)/.68,2.)-1.));
 vec3 col=texture2D(image,vec2(u,y)).rgb;
 return mix(col,texture2D(image,vec2(.04,y)).rgb,smoothstep(2.94,3.14,abs(a)));
}`
export const panorama =
  skylineUV +
  `
vec3 panorama(sampler2D skyline,vec3 v,vec3 haze){

 float h=asin(clamp(v.y,-1.,1.));
 float y=h*1.455+.439;
 vec3 texel=skylineAt(skyline,v,clamp(y,.002,.998));
 texel=mix(haze,texel,smoothstep(.005,.185,y));
 texel=mix(texel,vec3(.037,.204,.5),smoothstep(.81,.997,y));
 return texel;
}`
// Glossy dielectric and nickel highlights sample the same panorama as the
// camera. Mip bias provides rough reflections with no secondary scene pass.
export function reflectSky(mat, map, strength, blur = 0, glass = false) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.cityMap = { value: map }
    s.fragmentShader =
      'uniform sampler2D cityMap;\n' +
      panorama.replace('vec2(u,y))', 'vec2(u,y),' + blur.toFixed(1) + ')') +
      '\n' +
      s.fragmentShader
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
   vec3 eye=normalize(vViewPosition);
   vec3 ref=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
   vec3 skyRadiance=panorama(cityMap,ref,vec3(.34,.203,.103));
   float grazing=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
   vec3 sunlight=vec3(1.,.81,.57)*pow(max(0.,dot(ref,normalize(vec3(.4,.6,-.65)))),66.)*1.8;
   outgoingLight=mix(outgoingLight,skyRadiance*1.49+sunlight,${strength.toFixed(3)}*(.37+.63*grazing));
   ${glass ? 'diffuseColor.a=.105+.63*grazing;' : ''}
   #include <opaque_fragment>`,
    )
  }
  mat.customProgramCacheKey = () => ['reflection', strength, blur, glass].join('/')
  return mat
}

// Evaluate both beams on the actual receiving geometry, including lane paint.
// Coordinates are relative to the cart before the city grade is applied.
import * as T from 'three'
import { slopeX, slopeZ } from './layout.js'
export function headlights(materials, game) {
  const pose = { value: new T.Vector4() },
    state = { value: new T.Vector3() }
  for (const mat of materials) {
    const setup = mat.onBeforeCompile,
      cache = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => cache + '/roadLights'
    mat.onBeforeCompile = function (s, renderer) {
      setup.call(this, s, renderer)
      s.uniforms.hPose = pose
      s.uniforms.hBeam = state
      s.vertexShader =
        'varying vec3 roadSpot;uniform vec4 hPose;uniform vec3 hBeam;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
       #include <project_vertex>
       vec4 here=vec4(transformed,1.);
       #ifdef USE_INSTANCING
       here=instanceMatrix*here;
       #endif
       here=modelMatrix*here;
       vec2 off=here.xz-hPose.xy;
       roadSpot=vec3(dot(off,vec2(-hPose.w,hPose.z)),dot(off,hPose.zw),
          here.y-dot(here.xz,vec2(${slopeX},${slopeZ}))-hBeam.y);
     `,
        )
      s.fragmentShader =
        'varying vec3 roadSpot;uniform vec3 hBeam;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       if(hBeam.x>0. && roadSpot.y>0.42 && roadSpot.y<9.){
         float range=roadSpot.y-.42;
         float width=.19+range*.21;
         float offset=abs(roadSpot.x)-.196;
         float height=roadSpot.z-range*hBeam.z;
         float falloff=exp(-1.6*offset*offset/(width*width)-.49*range);
         float pool=smoothstep(.0,1.07,range)*(1.-smoothstep(5.,8.55,range));
         pool*=1.-smoothstep(.22,1.32,abs(height));
         outgoingLight+=diffuseColor.rgb*vec3(3.3,2.73,1.81)*falloff*pool*hBeam.x;
       }
       #include <opaque_fragment>`,
        )
    }
  }
  return () => {
    const p = game.p,
      night =
        game.lights === 'On' || (game.lights !== 'Off' && (game.clock < 360 || game.clock > 1080))
    pose.value.set(p.x, p.z, Math.sin(p.yaw), -Math.cos(p.yaw))
    state.value.set(night && p.riding ? 1 : 0, p.y, p.pitch || 0)
  }
}
