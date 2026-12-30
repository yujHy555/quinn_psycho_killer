import {reflections} from './finishes.js'
import {effects} from './effects.js'
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {asset} from './asset.js'
import {V,mesh,group,shadow,glow} from './art.js'
import {prepareMaterials,finish} from './materials.js'
import {cityArt} from './city.js'
import {trolley} from './trolley.js'
import {player,pickups,preload} from './actors.js'
import {clamp,damp,angle,dist,TAU} from './sim.js'
import {within,slopeX,slopeZ,elevation} from './layout.js'

function atmosphere(scene,sky,moon,game){
 const flare=document.querySelector('#vignette')
 const sun=new T.DirectionalLight(0xffd19c,2.4),hemi=new T.HemisphereLight(0xfff0e3,0xffceb9,1.8)
 scene.add(sun,hemi,sun.target)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00015;sun.shadow.normalBias=.024
 Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:.1,far:189});sun.shadow.camera.updateProjectionMatrix()
 const col=new T.Color()
 const dir=V(1,.5,.16)
 const shader=new T.ShaderMaterial({
  uniforms:{image:{value:sky},moon:{value:moon},dir:{value:dir},day:{value:1},heat:{value:0}},
  depthWrite:false,side:T.BackSide,
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
  fragmentShader:`uniform sampler2D image,moon;
  uniform vec3 dir;
  uniform float day,heat;
  varying vec3 ray;
  void main(){
   vec3 v=normalize(ray);
   float u=atan(v.z,v.x)*.636619772+.5;
   float y=asin(v.y)*1.77+.47;
   vec3 bg=texture2D(image,vec2(1.-abs(mod(u,2.)-1.),clamp(y,.002,.999))).rgb;
   bg=mix(bg,vec3(.105,.304,.587),smoothstep(.78,1.,y));
   bg=mix(vec3(.38,.32,.35),bg,smoothstep(.02,.19,y));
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
  }`})
 const dome=mesh(scene,new T.SphereGeometry(500,48,32),shader,0,0,0)
 dome.castShadow=dome.receiveShadow=false;dome.frustumCulled=false;dome.renderOrder=-100
 scene.fog=new T.FogExp2(0xf1c99e,.00365)
 return (p,clock,camera)=>{
   const a=(clock-360)/1440*TAU,h=Math.sin(a),day=clamp((h+.158)*3.7,0,1),heat=clamp(1.26-h,0,1)
   dir.set(Math.cos(a),h,.51-.44*h).normalize()
   shader.uniforms.day.value=day;shader.uniforms.heat.value=heat
   dome.position.copy(camera.position)
   const proj=dir.clone().multiplyScalar(245).add(camera.position).project(camera)
   let vis=day*(1-Math.min(1,Math.hypot(proj.x,proj.y)*.86))
   if(proj.z>1||h<=0)vis=0
   if(vis>0){
    for(let i=1;i<90;i++){
     let x=camera.position.x+dir.x*i,z=camera.position.z+dir.z*i
     if(game.nearby(x,z).some(b=>b.top>camera.position.y+dir.y*i&&within(b,x,z))){vis=0;break}
    }
   }
   flare.style.opacity=vis*.5
   flare.style.setProperty('--sun-x',(proj.x*.5+.5)*100+'%')
   flare.style.setProperty('--sun-y',(.5-proj.y*.5)*100+'%')
   const x=Math.round(p.x*3)/3,z=Math.round(p.z*3)/3
   sun.target.position.set(x,p.y+elevation(x,z),z);sun.position.copy(sun.target.position).addScaledVector(dir,h<0?-80:80)
   sun.color.set('#a1c6ff').lerp(col.set('#ffdfad').lerp(new T.Color('#fffaf2'),1-heat),day)
   sun.intensity=(.47+2.9*day)*clamp(Math.abs(h)*4,.09,1)
   hemi.intensity=.62+day*1.04;hemi.color.set('#739cef').lerp(col.set('#fff5ef'),day)
   hemi.groundColor.set('#535177').lerp(col.set('#e0c7bb'),day)
   scene.environmentRotation.y=scene.environment.isCubeTexture?0:-a;scene.environmentIntensity=scene.environment.isCubeTexture?1.05:.24+.59*day
   scene.fog.color.set('#1b2c50').lerp(col.set('#edc7a9'),day)
   for(const m of [...finish.windows,...finish.shops]){
    m.emissiveMap=m.map;m.emissive.set('#ffbe6e');m.emissiveIntensity=(1-day)*([2.16,.036,.093,2.54,.06,1.6][finish.windows.indexOf(m)]??1.43)
   }
   finish.glass.forEach((m,i)=>{
     m.emissiveMap=m.map;m.emissive.set('#ffbb61');m.emissiveIntensity=(1-day)*[.06,3.9,.07,4.15,.23][i]
   })
   finish.lamp.color.set(day>.5?'#e7ded6':'#ffe39e')
 }
}
export class View{
 constructor(canvas,settings,game){
  this.settings=settings;this.game=game
  const gl=this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(52,1,.045,590)
  this.yaw=Math.PI/2;this.focus=V();this.pitch=.204;this.zoom=1;this.since=0;this.first=true;this.scale=1;this.autoScale=1;this.frameCost=0;this.frames=0;this.visual={}
  this.resize()
 }
 resize(){
  this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix()
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2300000/innerWidth/innerHeight),1.7)*this.scale*this.autoScale)
  this.renderer.setSize(innerWidth,innerHeight,false)
 }
 async init(){
  let loader=new T.TextureLoader()
  const [sky,moon,hdri]=await Promise.all([loader.loadAsync(asset('/art/city.webp')),loader.loadAsync(asset('/art/moon.webp')),new HDRLoader().loadAsync(asset('/art/amber.hdr')),prepareMaterials(),preload()])
  sky.colorSpace=moon.colorSpace=T.SRGBColorSpace
  const game=this.game,world=this.scene,s=this.district=group(world);s.matrixAutoUpdate=false
  hdri.mapping=T.EquirectangularReflectionMapping;world.environment=hdri
  this.sun=atmosphere(world,sky,moon,game)
  this.city=cityArt(s,game)
  const rider=this.foreground=group(s)
  this.fx=effects(rider,game);this.cat=await player(rider,game,sky);this.fish=pickups(rider,game)
  this.probe=reflections(this)
  this.carts=game.city.carts.map(a=>{
   let root=group(rider),drive=trolley(root,game)
   return dt=>{root.visible=dist(a,game.p)<48;if(root.visible){const active=game.p.riding&&a===game.active;drive(active?game.p:a,active?game.p:{},dt)}}
  })
  await this.showroom(sky)
  for(let i=0;i<15;i++)this.cat(.021)
 }
 async showroom(sky){
   const s=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,18)
   const g=this.game,preview=Object.create(g)
   preview.floorAt=()=>({h:0,floor:{kind:'tile'}})
   preview.p={...g.p,x:0,y:0,z:0,yaw:0}
   preview.time=0
   s.environment=this.scene.environment;s.environmentIntensity=1.05
   const background=await new T.TextureLoader().loadAsync(asset('/art/workshop.webp'))
   background.colorSpace=T.SRGBColorSpace;s.background=background
   const key=new T.DirectionalLight(0xffebc7,2.17)
   key.position.set(1.6,1.8,-.5)
   s.add(key,new T.HemisphereLight(0xfff5ea,0xead0bd,1.74))
   const cart=group(s),motion=trolley(cart,preview),cat=await player(s,preview,sky)
   this.rotation=0
   this.shop=(mode,dt=.033)=>{
     let foot=mode==='cat'
     preview.time+=dt
     const p=preview.p,ratio=innerWidth/innerHeight
     p.riding=cart.visible=!foot
     p.yaw=.86+this.rotation+Math.sin(preview.time*.69)*.17
     motion(p,{},dt);cat(dt)
     let range=3.65*Math.max(1,Math.min(1.86,1.21/ratio))
     camera.aspect=ratio;camera.clearViewOffset()
     const h=.68
     camera.position.set(0,h+range*.18,-range)
     camera.lookAt(0,h,0)
     if(ratio<1)camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*.174,innerWidth,innerHeight)
     else if(foot)camera.setViewOffset(innerWidth,innerHeight,-innerWidth*.036,0,innerWidth,innerHeight)
     camera.updateProjectionMatrix()
     background.repeat.set(Math.min(1,ratio/1.78),Math.min(1,1.78/ratio))
     background.offset.set((1-background.repeat.x)/2,(1-background.repeat.y)*.34)
     this.renderer.render(s,camera)
   }
 }
 // Author the collision and animation poses in street-relative coordinates.
 // Apply the fitted neighbourhood grade once, after foot IK, cloth and wheel contact.
 renderStreet(cam){
   const root=this.district
   root.matrix.set(1,0,0,0,slopeX,1,slopeZ,0,0,0,1,0,0,0,0,1)
   root.matrixWorldNeedsUpdate=true
   this.renderer.render(this.scene,cam)
   root.matrix.identity();root.matrixWorldNeedsUpdate=true
 }
 orbit(a,b){this.yaw+=a;this.pitch=clamp(this.pitch+b,.04,1.09);this.since=.88}
 chase(dt){
  const p=this.game.p,camera=this.camera
  this.since-=dt
  if(p.riding&&(p.speed>.16||Math.abs(p.turn)>.03)){
   if(Math.abs(p.steer)>.25)this.since=Math.min(this.since,.09)
   if(this.since<0)this.yaw+=angle(p.yaw-this.yaw)*(1-Math.exp(-dt*(13.5-5*p.drift)))
  }
  let pitch=this.pitch,aim=V(Math.sin(this.yaw),0,-Math.cos(this.yaw))
  const far=[.75,1,1.49][this.zoom]*(p.riding?4.69:3.45)*Math.max(1,Math.min(1.47,.83/camera.aspect))
  let at=V(p.x,p.y+(p.riding?1.22:.665),p.z)
  if(this.first||at.distanceTo(this.focus)>6)this.focus.copy(at)
  this.first=false
  // Follow horizontal steering promptly. Use a softer vertical spring
  // over paving joints and let the jumper move inside the frame.
  const lift=damp(this.focus.y,at.y,p.grounded?13:9,dt)
  this.focus.lerp(at,1-Math.exp(-dt*32))
  this.focus.y=lift
  const extent=far*Math.cos(pitch)
  camera.position.copy(this.focus).addScaledVector(aim,-extent)
  camera.position.y+=Math.sin(pitch)*far
  // Preserve follow distance near movable obstacles. Only opaque architecture
  // may pull the camera in. Sweep from the shoulder along the entire boom.
  const end=camera.position.clone()
  for(let t of this.game.taxis)t.occludes=false
  for(let i=1;i<=20;i++){
   const q=V().lerpVectors(this.focus,end,i/20)
   if(q.y<2.42)for(let t of this.game.taxis){
     const a=q.x-t.x,b=q.z-t.z,c=Math.cos(t.yaw),s=Math.sin(t.yaw)
     if(Math.abs(a*c+b*s)<1.09&&Math.abs(a*s-b*c)<2.84)t.occludes=true
   }
  }
  for(let i=2;i<=20;i++){
    let v=V().lerpVectors(this.focus,end,i/20)
    if(this.game.nearby(v.x,v.z).some(r=>['house','tank','cooler'].includes(r.kind)&&v.y<r.top+.06&&v.y>r.base&&within(r,v.x,v.z,.13))){
      camera.position.lerpVectors(this.focus,end,(i-1)/20);break
    }
  }
  const shake=(p.shock||0)*.31
  camera.position.y+=elevation(this.focus.x,this.focus.z)+shake*Math.cos(this.game.time*119)
  camera.position.x+=shake*Math.sin(this.game.time*97)
  camera.fov=damp(camera.fov,(camera.aspect<.75?62:48)+p.speed*.36+(p.boosting?3:0),6,dt)
  camera.updateProjectionMatrix()
  const target=this.focus.clone().addScaledVector(aim,.62+p.speed*.066)
  target.y+=elevation(this.focus.x,this.focus.z)
  camera.lookAt(target);camera.updateMatrixWorld()
 }
 draw(dt,blend=1){
  const g=this.game,current=g.p,prev=g.previous
  if(prev&&prev.riding===current.riding){
    const pose=Object.assign(this.visual,current)
    for(const key of ['x','y','z','pitch','bank','heave','speed','turn','land','bump','vy','drive']){
     pose[key]=prev[key]+(current[key]-prev[key])*blend
    }
    pose.yaw=prev.yaw+angle(current.yaw-prev.yaw)*blend
    g.p=pose
  }
  this.chase(dt);this.sun(g.p,g.clock,this.camera);this.cat(dt);this.fish(this.yaw);this.city(dt)
  this.carts.forEach(fn=>fn(dt))
  this.fx.draw(dt,this.camera);this.probe()
  this.renderStreet(this.camera)
  g.p=current
  if(this.settings.quality!=='High'){
    this.frameCost+=dt
    if(++this.frames>=90){
      const adjust=this.frameCost>1.84?-.09:this.frameCost<1.12?.045:0
      let scale=clamp(this.autoScale+adjust,.68,1)
      if(scale!==this.autoScale){this.autoScale=scale;this.resize()}
      this.frames=this.frameCost=0
    }
  }
 }
}
