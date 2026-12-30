import * as T from 'three'
import {tex,rng} from './art.js'

// Roughness and normal textures are linear data. Keep the broad wipe marks,
// nicks and fine milling scratches spatially correlated across channels.
let library
export function finishes(){
 if(library)return library
 const size=512
 const wear=tex(size,size,c=>{
  c.fillStyle='#c8c8c8';c.fillRect(0,0,size,size)
  for(let j=0;j<130;j++){
    const x=rng()*size,y=rng()*size,r=9+rng()*77,g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,j%3?'#1111113e':'#ffffff92');g.addColorStop(1,'#88888800')
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  for(let j=0;j<3200;j++){
    const x=rng()*size,y=rng()*size
    c.lineWidth=.29+rng()*1.31;c.strokeStyle=j%7?'#ffffff66':'#1c1c1c56'
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rng()*44,y+(rng()-.5)*(j%9?4:31));c.stroke()
  }
  for(let i=0;i<1800;i++){c.fillStyle='#ffffffb0';c.fillRect(rng()*size,rng()*size,rng()*2,rng()*3)}
 })
 wear.colorSpace=T.NoColorSpace;wear.anisotropy=4
 const bytes=wear.image.getContext('2d').getImageData(0,0,size,size).data
 const normals=new Uint8Array(bytes.length),n=size*size
 for(let i=0;i<n;i++){
   const value=k=>bytes[((i+k+n)%n)*4]
   normals[i*4]=128+(value(-1)-value(1))*.48
   normals[i*4+1]=128+(value(size)-value(-size))*.48
   normals[i*4+2]=255;normals[i*4+3]=255
 }
 const micro=new T.DataTexture(normals,size,size)
 micro.flipY=true;micro.generateMipmaps=true;micro.minFilter=T.LinearMipmapLinearFilter;micro.magFilter=T.LinearFilter;micro.needsUpdate=true
 const patina=tex(size,size,c=>{
   c.fillStyle='#d1cbc1';c.fillRect(0,0,size,size)
   for(let j=0;j<200;j++){
    const x=rng()*size,y=rng()*size,r=8+8*rng()
    for(let k=0;k<15;k++){
      c.fillStyle=k%2?'#814d2c86':'#8a796c88'
      c.fillRect(x+rng()*r,y+rng()*r,rng()*5,rng()*6)
    }
   }
   for(let j=0;j<800;j++){c.fillStyle='#f4efd869';c.fillRect(rng()*size,rng()*size,rng()*12,.85)}
 })
 library={wear,micro,patina}
 return library
}
export function metal(kind){
 const {wear,micro,patina}=finishes(),gold=kind==='gold'
 const mat=new T.MeshPhysicalMaterial({
   color:gold?0xffd46b:0xe3e3de,map:gold?null:patina,metalness:gold?.988:.88,
   roughness:gold?.238:.46,roughnessMap:wear,normalMap:micro,normalScale:new T.Vector2().setScalar(gold?.096:.21),
   clearcoat:gold?.27:.062,clearcoatRoughnessMap:wear,clearcoatRoughness:gold?.124:.37
 })
 mat.userData.polish=true
 return mat
}
export function textile(map,extra={}){
 const {wear}=finishes()
 return new T.MeshPhysicalMaterial({map,roughness:.96,roughnessMap:wear,bumpMap:map,bumpScale:.004,
  sheen:.52,sheenColor:0xe7d8c8,sheenRoughness:.87,side:T.DoubleSide,...extra})
}

// Each High-quality probe samples all six directions in the actual city.
// Render one face at a time, then prefilter the completed HDR cube.
// Keep sampling the previous cube until all faces of the next one are ready.
export function reflections(view){
 const {scene,renderer,game,camera}=view
 const targets=[0,1].map(()=>new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType}))
 const cube=new T.CubeCamera(1.3,420,targets[0])
 scene.add(cube)
 cube.coordinateSystem=renderer.coordinateSystem;cube.updateCoordinateSystem()
 const last=new T.Vector3(999,999,999)
 let index=0,face=0,clock=0,lastTime=-10
 const source=scene.environment
 return ()=>{
   const high=view.settings.quality==='High'
   if(!high){
     last.set(999,999,999);face=0
     if(scene.environment!==source)scene.environment=source
     return
   }
   const p=game.p
   if(!face){
    if(game.time-lastTime<1.4||last.distanceToSquared(p)<144&&Math.abs(clock-game.clock)<40)return
    last.copy(p);clock=game.clock;cube.position.set(p.x,p.y+1.42,p.z)
    lastTime=game.time
   }
   const target=targets[index]
   const previous=scene.environment,update=renderer.shadowMap.autoUpdate
   const background=scene.background
   const old=renderer.getRenderTarget()
   renderer.shadowMap.autoUpdate=false;scene.environment=source
   scene.background=source
   const dome=scene.children.find(o=>o.renderOrder===-100)
   if(dome)dome.position.copy(cube.position)
   view.foreground.visible=false
   renderer.setRenderTarget(target,face)
   renderer.render(scene,cube.children[face])
   renderer.setRenderTarget(old)
   if(dome)dome.position.copy(camera.position)
   scene.background=background;scene.environment=previous;view.foreground.visible=true;renderer.shadowMap.autoUpdate=update
   if(++face===6){
     target.texture.needsPMREMUpdate=true
     scene.environment=target.texture
     face=0;index=1-index
   }
 }
}
