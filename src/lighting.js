// The painted skyline fills four alternating quadrants. Both representations
// of due south land on the same texel. At steep angles we fade into sky or
// aerial haze, rather than extending the final row of pixels to the poles.
export const panorama = `
vec3 panorama(sampler2D skyline,vec3 v,vec3 haze){
 float u=atan(v.x,-v.z)*.63661977236758+.5;
 float h=asin(clamp(v.y,-1.,1.));
 float y=h*1.455+.439;
 vec2 uv=vec2(1.-abs(mod(u,2.)-1.),clamp(y,.002,.998));
 vec3 texel=texture2D(skyline,uv).rgb;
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
      panorama.replace('skyline,uv)', 'skyline,uv,' + blur.toFixed(1) + ')') +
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
