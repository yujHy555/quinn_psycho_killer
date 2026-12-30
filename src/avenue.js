import * as T from 'three'
import {group,box,stick,ball,mesh,ring,V,tex,rng,bake,shadow,glow,cyl} from './art.js'
import {finish as m} from './materials.js'
import {clamp,dist} from './sim.js'

// Crossed sprays of blossoms shaded in small, irregular crowns.
function tree(root,game,r){
 const base=group(root,r.x,r.base,r.z),trunk=group(base),b=r.bloom
 const bark=m.bark
 // Preserve the scale of the scanned bark as branches narrow. Give each stem its own seam.
 function limb(a,b,r,rt,n){
  const height=b.distanceTo(a)
  const geo=new T.CylinderGeometry(rt,r,height,n,Math.ceil(height*8),true)
  const {position:p,uv}=geo.attributes
  const phase=stem++*4.37
  for(let i=0;i<p.count;i++){
    const t=uv.getY(i),u=uv.getX(i),x=p.getX(i),z=p.getZ(i)
    const angle=u*Math.PI*2
    const key=phase+t*1.56
    const lobe=1+.055*Math.sin(angle*5+key)+.039*Math.cos(angle*7-key)+.034*Math.cos(angle*3+1.1*key)
    p.setXYZ(i,x*lobe+r*.09*Math.sin(t*Math.PI)*Math.cos(key),p.getY(i),z*lobe+r*.1*Math.sin(t*Math.PI))
    uv.setXY(i,phase+u*Math.min(1,3.14159*(r+rt)/1.25),phase+t*height/1.25)
  }
  geo.computeVertexNormals()
  const o=mesh(trunk,geo,bark,...a.clone().lerp(b,.5).toArray())
  o.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())
 }
 let stem=0
 const lattice=tex(256,256,c=>{
   for(let i=0;i<185;i++){
    const a=rng()*6.28,d=Math.sqrt(rng()),x=128+d*Math.cos(a)*109,y=128+d*Math.sin(a)*94
    c.fillStyle=b?['#955cbd','#f2d0f1','#c880ef','#ba80e6','#8957ac','#ffe2ff'][i%6]:['#729d3a','#94ae42','#91a946','#b1c776','#6e8c35'][i%5]
    c.beginPath();c.ellipse(x,y,rng()*9+5,rng()*4+4,a,0,6.3);c.fill()
   }
 })
 const mat=new T.MeshStandardMaterial({map:lattice,alphaTest:.41,side:T.DoubleSide,roughness:.78})
 const sun={value:0}
 mat.onBeforeCompile=s=>{
   s.uniforms.sway=sun
   s.vertexShader='uniform float sway;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   transformed.y+=.041*sin(sway*1.8+instanceMatrix[3].x*3.+instanceMatrix[3].y*2.)*uv.y;
   transformed.x+=.092*sin(sway*1.2+instanceMatrix[3].z)*uv.y;`)
 }
 const canopy=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,1200)
 const o=new T.Object3D(),col=new T.Color()
 let n=0
 canopy.castShadow=canopy.receiveShadow=true;base.add(canopy)
 const lean=b?1:-1
 limb(V(0,0,0),V(.085,2.36,.04),.239,.141,31)
 box(trunk,'#3f3534',0,.009,0,1.34,.017,1.21)
 for(let i=0;i<9;i++){
  const a=i*2.4
  limb(V(.015,.48,0),V(.38*Math.sin(a),0,.39*Math.cos(a)),.106,.068,7)
  const elbow=V(.84*Math.sin(a),3.25+rng()*.71,Math.cos(a)*.48)
  limb(V(.075,1.79+rng()*.56,.04),elbow,.103,.072,8)
  for(let j=0;j<4;j++){
   const t=a+(rng()-.5)*1.45,rad=1.13+rng()*1.15
   const p=V(rad*Math.sin(t),elbow.y+1.08+rng()*1.16,rad*Math.cos(t)*.59-lean*.36)
   limb(elbow,p,.061,.022,6)
   for(let k=0;k<24;k++){
    const dx=rng()*1.74-.87,dy=rng()*1.054-.52,dz=rng()*1.38-.69
    o.position.copy(p).add(V(dx,dy,dz))
    o.rotation.set((rng()-.5)*2.35,rng()*Math.PI,rng()*.88-.44)
    o.scale.setScalar(.58+rng()*.68);o.updateMatrix()
    canopy.setMatrixAt(n,o.matrix);canopy.setColorAt(n++,col.setScalar(clamp(.745+dy*.69+(p.y-4.4)*.18,.44,1.42)))
   }
  }
 }
 canopy.count=n
 const petals=new T.InstancedMesh(new T.PlaneGeometry(.047,.035),new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.78}),400)
 for(let i=0;i<400;i++){
   const z=clamp(r.z+(rng()-.5)*4,-9,9)
   o.position.set((rng()-.5)*9,(Math.abs(z)<6.07?-.13:.022),z-r.z)
   o.rotation.set(-1.51,rng()*.37,rng()*3);o.scale.setScalar(.51+rng()*.84);o.updateMatrix()
   petals.setMatrixAt(i,o.matrix);petals.setColorAt(i,col.set(b?'#cf81ea':'#9b9733').multiplyScalar(.63+rng()*.52))
 }
 base.add(petals);bake(trunk)
 return ()=>{sun.value=game.time}
}
function pigeon(root,game,x,z,h,seed){
 const bird=group(root,x,h,z),body=group(bird),head=group(bird,0,.237,-.119)
 const neck=new T.MeshPhysicalMaterial({color:'#35505a',roughness:.42,iridescence:1,iridescenceIOR:1.49,iridescenceThicknessRange:[312,454],sheen:.33,sheenColor:0xa3509d})
 ball(body,'#848494',0,.144,.017,.083,.102,.157,2).rotation.x=.34
 ball(body,neck,0,.209,-.087,.07,.096,.068,2).rotation.x=-.38
 ball(head,'#505462',0,.046,-.004,.059,.064,.077,2)
 stick(head,'#292734',V(0,.048,-.062),V(0,.032,-.14),.026,.004,9)
 ball(head,'#cec3b5',0,.058,-.078,.018,.012,.021)
 for(let i=-3;i<=3;i++){
   const feather=ball(body,i%2?'#32343e':'#464852',i*.017,.112,.186,.018,.013,.135)
   feather.rotation.y=.081*i;feather.rotation.x=.16
 }
 const wings=[]
 for(let s of [-1,1]){
   ball(head,'#ee8c32',s*.052,.06,-.03,.009,.014,.014)
   ball(head,'#10151e',s*.059,.06,-.03,.006,.009,.009)
   stick(body,'#bd6658',V(.041*s,.086,0),V(.046*s,.013,.02),.009)
   for(let i=-1;i<=1;i++)stick(body,'#ba594d',V(.046*s,.011,.02),V(.045*s+.023*i,.006,-.03),.005)
   const wing=group(bird,s*.066,.176,0)
   for(let i=0;i<12;i++){
     const u=i/11
     const tip=ball(wing,i%3?'#484756':'#585864',s*(.136-u*.091),0,.032+.132*u,.162-.094*u,.009,.025)
     tip.rotation.y=s*(.18-u*.91)
   }
   ball(wing,'#85899a',.074*s,.013,.05,.112,.023,.126)
   for(let k=0;k<2;k++)ball(wing,'#39394b',.113*s,.031,.046*k+.055,.067,.012,.015).rotation.y=s*.42
   bake(wing);wings.push({wing,s})
 }
 bake(body);bake(head)
 const blob=shadow(root,x,h+.004,z,.41,.56)
 let launch=-10
 bird.rotation.y=seed*.91
 return ()=>{
   const t=game.time,d=dist(game.p,bird)
   if(t-launch>5.9&&d<3.85&&game.p.y<h+2)launch=t
   let age=t-launch,f=clamp(age/5.8,0,1),height=Math.sin(f*Math.PI)
   bird.visible=blob.visible=d<41
   if(!bird.visible)return
   if(f<1){
     bird.position.set(x+height*(5+seed%3),h+4.1*Math.pow(height,.64),z-height*1.9)
     bird.rotation.y=-1.3+(f>.5?Math.PI:0)
   }else{
     bird.position.set(x,h,z);bird.rotation.y=seed*.91
   }
   head.rotation.x=(height>.05?0:.56*Math.max(0,Math.sin(t*2.33+seed))**8)
   for(let {wing,s} of wings){
    const f=clamp(height*11,0,1)
    wing.rotation.order='YXZ'
    wing.rotation.z=s*(-1.81*(1-f)+Math.sin(t*29+seed)*.93*f)
    wing.rotation.y=-s*1.43*(1-f)
   }
   blob.position.x=bird.position.x;blob.position.z=bird.position.z
   blob.visible=height<.11
 }
}
export function avenue(root,game){
 const tasks=[]
 for(const r of game.city.props)if(r.kind==='tree')tasks.push(tree(root,game,r))
 for(let [j,a] of [[-97.4,-3.88,.018],[-95.8,-4.37,.018],[-82,1.9,.018],[-67.6,-16,13.35],[43,36,.15],[44,35,.15],[19,-5,.015]].entries())tasks.push(pigeon(root,game,...a,j))
 const lamps=group(root)
 for(let r of game.city.props)if(r.kind==='lamp'){
   const d=2.44*r.sign
   const x=r.x+(r.across?0:d),z=r.z+(r.across?-d:0)
   glow(lamps,'#ffb85a',x,7.1+r.base,z,2.33,.91)
   let cone=shadow(lamps,x,r.base+.017,z,9.6,9.6)
   cone.material=cone.material.clone();cone.material.color.set('#ffba5a')
   cone.material.blending=T.AdditiveBlending;cone.material.opacity=.42
 }
 return dt=>{for(let fn of tasks)fn(dt);lamps.visible=game.clock>1070||game.clock<379}
}
