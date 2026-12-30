import * as T from 'three'
import { asset } from './asset.js'
import { panorama } from './lighting.js'
import { slopeX, slopeZ } from './layout.js'

// This pilot is confined to the north-facing view of the Juta Street bay.
// The photos in all other windows stay in the shared shop batches.
export function isGallery(name, x, z) {
  return name === 'BRAAM GALLERY' && Math.abs(x + 81.78) < 0.5 && Math.abs(z - 80.37) < 0.5
}

export async function prepareGallery() {
  const urls = Array.from({ length: 6 }, (_, i) => asset('/art/surfaces/gallery' + i + '.webp'))
  const cube = await new T.CubeTextureLoader().loadAsync(urls)
  cube.colorSpace = T.SRGBColorSpace
  cube.anisotropy = 2
  return cube
}

// The room is a box behind one opaque pane. Intersect the eye ray in
// metres before normalising the hit point for the six orthographic faces.
// The plinth and the cast brass loop sit in front of the art at real depths.
export function galleryPane(cube, sky, width, height) {
  const m = new T.ShaderMaterial({
    uniforms: {
      room: { value: cube },
      sky: { value: sky },
      night: { value: 0 },
      opening: { value: new T.Vector2(width, height) },
    },
    vertexShader: `
      varying vec2 pane;
      varying vec3 ray;
      void main(){
        pane=uv;
        vec4 world=modelMatrix*vec4(position,1.);
        ray=world.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:
      panorama +
      `
      uniform samplerCube room;
      uniform sampler2D sky;
      uniform vec2 opening;
      uniform float night;
      varying vec2 pane;
      varying vec3 ray;
      const vec3 size=vec3(2.66,1.33,2.22);
      vec3 sampleRoom(vec3 p){
        return textureCube(room,vec3(-p.x,p.y,p.z)/size).rgb;
      }
      vec2 intersectBox(vec3 o,vec3 inv,vec3 r){
        vec3 a=-o*inv,b=abs(inv)*r;
        vec3 lo=a-b,hi=a+b;
        return vec2(max(lo.x,max(lo.y,lo.z)),min(hi.x,min(hi.y,hi.z)));
      }
      float casting(vec3 v) {
        v.xz=mat2(.93,.3676,-.3676,.93)*v.xz;
        v.xy=mat2(.983,-.184,.184,.983)*v.xy;
        v.y*=.77;
        v.z+=v.y*v.x*1.24;
        return length(vec2(length(v.xy)-.33,v.z))-.109+v.y*.056;
      }
      float pool(vec2 v){return exp(-dot(v,v));}
      void main(){
        vec3 dir=normalize(vec3(ray.x,ray.y-dot(ray.xz,vec2(${slopeX},${slopeZ})),ray.z));
        vec3 inv=1./(dir+mix(vec3(-.000001),vec3(.000001),step(vec3(0.),dir)));
        vec3 org=vec3((pane-.5)*opening,size.z);
        org.y-=.04;
        float t=intersectBox(org,inv,size).y;
        vec3 hit=org+dir*t;
        vec3 q=hit/size;
        vec3 paint=sampleRoom(hit);
        float corner=smoothstep(.89,1.,abs(q.x))*smoothstep(.86,1.,abs(q.z));
        float edge=smoothstep(.94,1.,abs(q.y))*smoothstep(.9,1.,max(abs(q.x),abs(q.z)));
        float spots=0.;
        if(q.z<-.999){
          spots=pool(vec2((abs(q.x)-.38)*4.,(q.y-.39)*1.38))+.57*pool(vec2(q.x*2.9,q.y*1.5));
        }else if(abs(q.x)>.999){
          spots=pool(vec2((abs(q.z)-.469)*3.65,(q.y-.31)*1.36));
        }else if(q.y<-.999){
          spots=.84*pool(vec2(q.x*1.66,(q.z-.30)*1.35))+.44*pool(vec2((abs(q.x)-.78)*5.,q.z));
        }else{
          spots=3.8*pool(vec2(min(abs(q.x),abs(abs(q.x)-.628)),abs(q.z+.054)-.552)*14.);
        }
        vec3 warm=vec3(1.,.762,.47);
        vec3 radiance=mix(vec3(.75,.83,.93),vec3(.22,.21,.25),night);
        radiance+=mix(.67,2.26,night)*warm*spots;
        vec3 col=paint*radiance*(1.-.58*corner-.39*edge);
        // Short slab hit and a bounded convex-hull interval keep the expensive
        // part of the sculpture confined to the centre of the display.
        vec3 base=vec3(0.,-.914,.69);
        vec2 plinth=intersectBox(org-base,inv,vec3(.38,.416,.38));
        if(plinth.x>0. && plinth.y>=plinth.x && plinth.x<t){
          t=plinth.x;
          vec3 h=org+dir*t-base;
          float value=h.y>.415?1.18:(abs(h.x)>.379?.39:.76);
          col=vec3(.98,.91,.79)*value*mix(vec3(.95),warm*1.16,night);
          if(h.y<-.34||h.y>.36)col=vec3(.124,.067,.031);
          if(abs(h.x)<.146&&abs(h.y-.123)<.056&&h.z>.37)col=vec3(.38,.23,.09);
        }
        vec3 pivot=vec3(0.,.073,.69);
        vec2 hull=intersectBox(org-pivot,inv,vec3(.55,.66,.47));
        if(hull.y>=hull.x && hull.x<t){
          float d=hull.x;
          for(int i=0;i<26;++i){
            vec3 p=org+dir*d-pivot;
            float sd=casting(p);
            if(sd<.002){
              vec2 e=vec2(.002,0.);
              vec3 n=normalize(vec3(casting(p+e.xyy),casting(p+e.yxy),casting(p+e.yyx))-sd);
              vec3 r=reflect(dir,n);
              float spec=pow(max(0.,dot(r,normalize(vec3(-.34,.81,.37)))),28.);
              vec3 env=textureCube(room,vec3(-r.x,r.y,r.z),1.7).rgb;
              col=(env*1.27+.065+spec*2.8+pow(max(0.,r.y),16.)*1.34)*vec3(1.,.515,.149);
              col*=.63+.45*n.y+.21*n.z;
              break;
            }
            d+=sd*.76;
            if(d>min(t,hull.y))break;
          }
        }
        float fresnel=pow(1.-abs(dir.z),4.);
        vec3 outside=panorama(sky,reflect(normalize(ray),vec3(0.,0.,1.)),vec3(.12,.16,.23));
        col=mix(col,outside*mix(1.08,.14,night),.072+.74*fresnel);
        col*=1.-.37*(1.-smoothstep(0.,.027,min(.5-abs(pane.x-.5),.5-abs(pane.y-.5))));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  m.name = 'Juta Street · Braam Gallery'
  return m
}
