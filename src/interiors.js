import * as T from 'three'
import { panorama } from './lighting.js'
import { slopeX, slopeZ } from './layout.js'

// Calibrated against each business's own perspective plate. The first two
// columns are the width of the source frame and the room depth in metres.
// The last four delimit the back wall (percent in the original image).
// Keep the bike wheels, shelves and merchandise on the same surface.
export const rooms = [
  [4.55, 2.3, 14, 13, 86, 90], // Kota Corner
  [3.03, 1.35, 12, 12, 87, 96], // red road bike
  [4.75, 3.65, 24, 16, 80, 89],
  [4.46, 3.35, 25, 18, 77, 91],
  [4.37, 2.23, 11, 9, 89, 94],
  [4.26, 2.85, 23, 16, 78, 94],
  [4.23, 1.95, 10, 12, 91, 95],
  [4.59, 2.75, 23, 17, 79, 96],
  [4.52, 2.22, 11, 12, 90, 91],
  [4.58, 2.68, 22, 15, 79, 83],
  [3.94, 1.94, 14, 11, 87, 89], // Sneaker Lab
  [4.68, 3.4, 23, 14, 78, 87],
  [4.55, 2.59, 12, 13, 88, 91],
  [4.28, 2.91, 23, 16, 76, 90],
  [4.36, 2.26, 12, 9, 88, 88],
  [4.24, 2.94, 24, 12, 76, 93],
  [4.65, 2.93, 18, 13, 83, 91],
  [3.27, 1.49, 12, 10, 88, 95], // gold bike
  [4.66, 3.13, 21, 15, 79, 94],
  [4.18, 2.81, 24, 12, 76, 96],
  [4.14, 2.21, 17, 13, 84, 92],
  [4.39, 2.86, 24, 11, 76, 90],
  [4.77, 3.32, 26, 13, 75, 82],
  [4.28, 2.58, 25, 11, 75, 91],
  [4.14, 2.16, 17, 12, 84, 95],
  [4.29, 1.92, 10, 9, 90, 91],
  [4.37, 2.73, 20, 11, 85, 89],
  [4.43, 3.01, 18, 14, 80, 90],
  [4.28, 2.58, 21, 11, 81, 92],
  [4.14, 2.35, 17, 12, 83, 89],
  [4.49, 2.81, 22, 11, 79, 92],
  [4.89, 3.28, 21, 12, 80, 84],
  [4.24, 2.09, 10, 12, 91, 90],
  [4.34, 2.47, 19, 13, 81, 90],
  [4.69, 2.77, 19, 12, 82, 89],
  [4.36, 2.29, 10, 12, 90, 95],
]

// Store the room parameters in the pane itself. The ordinary geometry
// batcher merges these quads, including windows on opposite sides of a street.
export function roomOpening(id, w, h, y) {
  const [width, depth, left, top, right, bottom] = rooms[id]
  const geo = new T.PlaneGeometry(w, h)
  function set(name, values) {
    geo.setAttribute(
      name,
      new T.Float32BufferAttribute(Array(4).fill(values).flat(), values.length),
    )
  }
  set('shop', [w, h, y - 0.15, id])
  set('wallRect', [left * 0.01, 1 - bottom * 0.01, right * 0.01, 1 - top * 0.01])
  set('roomScale', [width, depth])
  return geo
}

export function interiors(maps, sky, night) {
  const material = new T.ShaderMaterial({
    uniforms: {
      night,
      sky: { value: sky },
      ...Object.fromEntries(maps.map((map, i) => ['plate' + i, { value: map }])),
    },
    vertexShader: `
   attribute vec4 shop;
   attribute vec4 wallRect;
   attribute vec2 roomScale;
   varying vec3 ray;
   varying vec2 pane;
   varying vec4 bay,rect;
   varying vec2 scaleD;
   varying vec3 outward;
   void main(){
     vec4 w=modelMatrix*vec4(position,1.);
     ray=w.xyz-cameraPosition;
     outward=normalize(vec3(normal.x,0.,normal.z));
     bay=shop;rect=wallRect;scaleD=roomScale;
     pane=uv;
     gl_Position=projectionMatrix*viewMatrix*w;
   }`,
    fragmentShader:
      panorama +
      `
   varying vec3 ray;
   varying vec2 pane;
   varying vec4 bay,rect;
   varying vec2 scaleD;
   varying vec3 outward;
   uniform sampler2D plate0,plate1,plate2,plate3,sky;
   uniform float night;

   vec3 merchandise(vec2 uv,float id){
     float slot=mod(id,9.);
     vec2 tile=vec2(mod(slot,3.),2.-floor(slot/3.));
     // Leave a texel gutter at every mip, including on steep side views.
     vec2 grad=min(vec2(.085),fwidth(uv)*.62+vec2(.008,.011));
     vec2 loc=(tile+clamp(uv,grad,1.-grad))/3.;
     vec2 dx=dFdx(uv)/3.,dy=dFdy(uv)/3.;
     if(id<8.5)return textureGrad(plate0,loc,dx,dy).rgb;
     if(id<17.5)return textureGrad(plate1,loc,dx,dy).rgb;
     if(id<26.5)return textureGrad(plate2,loc,dx,dy).rgb;
     return textureGrad(plate3,loc,dx,dy).rgb;
   }
   float pool(vec2 delta){return exp(-dot(delta,delta));}
   // A suspended opal globe with a turned brass shade, at a separate depth
   // from both the shopfront and stock. Use a short analytic sphere test.
   vec3 pendant(vec3 color,vec3 o,vec3 dir,float maxT,vec3 center,float radius,float cap,vec3 warm){
     vec3 v=center-o;
     float t=dot(v,dir);
     if(t<=0.||t>maxT+radius)return color;
     vec3 d=dir*t-v;
     float delta=dot(d,d)/(radius*radius);
     float glow=exp(-delta*.48);
     color+=warm*(.16+.6*night)*glow;
     if(delta<1.){
       vec3 n=d/radius-dir*sqrt(1.-delta);
       if(n.y>cap){
         vec3 r=reflect(dir,n);
         float edge=pow(abs(r.x),8.)*.92+pow(max(r.y,0.),12.)*1.5;
         color=vec3(.95,.49,.146)*(.22+.5*n.y+edge);
       }else color=warm*(1.48+night*2.9)*(.9-.52*n.y);
     }
     return color;
   }
   float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00583))));}
   vec3 finishFloor(vec3 hit,float id){
     float kind=mod(id,4.);
     vec2 tile=hit.xz*1.95;
     vec3 base=vec3(.34,.26,.17);
     if(kind<.5){
       tile.x*=2.9;
       tile.y=tile.y*.35+floor(tile.x)*.27;
       base=vec3(.24,.107,.046)*(.91+.08*sin(tile.x*43.+sin(tile.y*17.)));
     }else if(kind<1.5)base=vec3(.118,.102,.091);
     else if(kind<2.5)base=vec3(.53,.396,.276);
     else base=mix(vec3(.113,.085,.067),vec3(.36,.298,.228),mod(floor(tile.x)+floor(tile.y),2.));
     vec2 d=.5-abs(fract(tile)-.5);
     float grout=1.-smoothstep(.003,.016,min(d.x,d.y));
     float grain=hash(floor(hit.xz*125.));
     return base*(.85+.16*hash(floor(tile))+.096*grain-.31*grout);
   }
   void main(){
     vec3 r=ray;
     r.y-=dot(r.xz,vec2(${slopeX},${slopeZ}));
     vec3 dir=normalize(vec3(dot(r.xz,vec2(outward.z,-outward.x)),r.y,-dot(r,outward)));
     vec3 origin=vec3((pane-.5)*bay.xy+vec2(0.,bay.z-1.34),0.);
     vec2 image=vec2(scaleD.x,scaleD.x/1.5);
     vec2 rear=(rect.zw-rect.xy)*image*.5;
     vec3 size=vec3(max(rear.x,bay.x*.5+.065),1.34,scaleD.y);
     // Eye ray starts on the window, then hits one of five inner faces.
     vec3 safe=mix(vec3(-1.),vec3(1.),step(0.,dir))*max(abs(dir),.00001);
     vec3 farT=(sign(safe)*size-origin)/safe;
     float t=min(farT.x,min(farT.y,farT.z));
     vec3 hit=origin+t*dir;
     vec3 q=hit/size;
     float id=floor(bay.w+.5);
     // Inverse perspective unwrap. Match the four seams of each photo at
     // the far corners, continuing out to the lens boundary at the glass.
     vec2 center=.5*(rect.xy+rect.zw);
     vec2 halfFrame=.5*(rect.zw-rect.xy);
     vec2 limit=vec2(min(size.x,rear.x),min(1.34,rear.y));
     float base=max(0.,1.34-limit.y);
     vec2 onBack=vec2(hit.x,hit.y+base)/limit;
     vec2 farUV=center+halfFrame*clamp(onBack,-1.,1.);
     // The floor begins below the lowest display, never through a wheel or shelf.
     farUV.y=mix(.015,farUV.y,smoothstep(-1.,-.78,onBack.y));
     vec2 frontUV=q.xy*.5+.5;
     vec2 uv=mix(frontUV,farUV,q.z/max(.001,.67+.33*q.z));
     vec3 color=merchandise(uv,id);
     float brass=0.;
     bool rearFace=farT.z<=min(farT.x,farT.y);
     bool side=farT.x<min(farT.y,farT.z);
     if(rearFace){
       vec2 outside=abs(onBack)-1.;
       // Extend a wide opening with fluted joinery rather than stretching
       // the bicycle, shoe or camera beyond its physical width.
       if(max(outside.x,outside.y)>0.){
         float angle=hit.x*77.;
         float slat=.61+.18*cos(angle)+.13*sin(angle*2.);
         vec3 finishColor=mix(vec3(.046,.054,.056),vec3(.186,.082,.042),fract(id*.371));
         color=finishColor*slat;
         float seam=min(abs(abs(hit.x)-limit.x-.014),abs(hit.y+base-limit.y-.012));
         brass=1.-smoothstep(.007,.013+fwidth(seam),seam);
       }
     }
     // Concealed LED tracks, light cones on the rear wall and pools on
     // the floor. Slightly different white balance for each business.
     vec3 warm=mix(vec3(1.,.66,.37),vec3(1.,.91,.77),fract(id*.619));
     float spread=abs(q.x)-.53;
     if(q.y<-.999)color=finishFloor(hit,id);
     float lamp=pool(vec2(spread*4.1,(q.y-.36)*1.4));
     if(side)lamp=pool(vec2((abs(q.z-.5)-.245)*6.8,(q.y-.37)*1.35));
     if(q.y<-.999)lamp=pool(vec2(spread*3.8,(q.z-.53)*2.4));
     float ao=(1.-.36*smoothstep(.87,1.,abs(q.x))*smoothstep(.87,1.,q.z))*
       (1.-.38*smoothstep(.90,1.,abs(q.y))*smoothstep(.88,1.,max(abs(q.x),q.z)));
     float light=clamp(max(max(color.r,color.g),color.b)-.47,0.,1.);
     color*=ao*(mix(vec3(.98,1.,1.05),vec3(.59,.51,.44),night)+
           warm*(.28+night*1.77)*lamp);
     color+=warm*(brass*.38+light*light*(.54+2.25*night));
     if(q.y>.999){
       float track=abs(abs(hit.x)-size.x*.53);
       if(track<.041)color=vec3(.018,.012,.011);
       vec2 d=vec2(track,(abs(q.z-.50)-.25)*size.z);
       color+=warm*(pool(d*7.)*.48+pool(d*18.)*3.9)*(.5+night*1.4);
     }
     if(side){
       float edge=abs(q.z-.045);
       color*=.46+.49*smoothstep(.018,.16,q.z);
       if(edge<.012)color+=warm*(.22+.86*night);
     }
     // The projecting mullion behind the glass and the brass channel at
     // the threshold sit in front of the room, moving relative to it.
     float inside=.12+.11*fract(id*.37);
     vec2 reveal=origin.xy+dir.xy*(inside/safe.z);
     float trim=min(bay.x*.5-abs(reveal.x),reveal.y+1.34);
     if(trim<-.013 && hit.z>inside){
       color=vec3(.035,.024,.019)*(.81+.25*cos(reveal.y*36.));
       if(trim>-.045)color+=warm*.29;
     }
     // Shop-specific pendant arrangements in front of the merchandise.
     // Only shade the upper part of near windows at full detail.
     if(t>.35 && length(ray)<46. && bay.z-1.34+bay.y*(pane.y-.5)+max(0.,t*dir.y)>.285){
       vec3 baseColor=color;
       float which=mod(id,3.);
       float hanging=which==1.?.61:.71;
       float z=.37+size.z*.15;
       float x=bay.x*(.29+.055*fract(id*.631));
       float h=hanging+.11*fract(id*.819);
       float cap=which==1.?.24:.68;
       float rad=which==2.?.155:.108;
       float wire=z/safe.z;
       vec2 pt=origin.xy+dir.xy*wire;
       float pos=mod(id,2.)==1.?-x:x;
       float wireX=which==1.?abs(pt.x)-x:pt.x-pos;
       if(wire<t && pt.y>h && abs(wireX)<.009)color=vec3(.036,.017,.009);
       color=pendant(color,origin,dir,t,vec3(pos,h,z),rad,cap,warm);
       if(which==1.)color=pendant(color,origin,dir,t,vec3(-pos,h,z),rad,cap,warm);
       color=mix(color,baseColor,smoothstep(28.,46.,length(ray)));
     }
     float facing=abs(dir.z);
     float fresnel=pow(1.-facing,4.);
     vec3 env=panorama(sky,reflect(normalize(ray),outward),vec3(.102,.15,.22));
     color=mix(color,env*mix(1.04,.138,night),.058+.73*fresnel);
     vec2 border=min(1.-pane,pane)*bay.xy;
     color*=.52+.48*smoothstep(0.,.062,min(border.x,border.y));
     gl_FragColor=vec4(color,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }
  `,
  })
  material.name = 'Jozi · fitted shop interiors'
  return material
}
