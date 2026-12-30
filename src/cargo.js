import * as C from 'cannon-es'
const vec=(...p)=>new C.Vec3(...p)
// Static scenery is shared by the avatar and the loose props. A pair of
// kinematic spheres sweeps out the basket and applies off-centre impulses.
export class Cargo{
 constructor(city){
  const world=this.world=new C.World({gravity:vec(0,-13,0),allowSleep:true})
  world.defaultContactMaterial.friction=.38
  world.defaultContactMaterial.restitution=.19
  world.broadphase=new C.SAPBroadphase(world)
  world.solver.iterations=7
  const slab=(x,z,y,w,d,h,rot=0,dx=0,dz=0)=>{
   const b=new C.Body({mass:0,shape:new C.Box(vec(w/2,h/2,d/2)),position:vec(x,y,z)})
   b.quaternion.setFromEuler(-dz*rot,0,dx*rot)
   world.addBody(b)
  }
  slab(0,0,-1,330,260,2)
  for(let r of city.solids){
   const {x,z,w,d,base,top}=r
   if(r.kind==='bridge')continue
   if(r.kind==='stairs'){
     slab(x,z,(base+top)/2-.09,Math.hypot(w,top-base),d,.16,Math.atan2(top-base,w),1)
     continue
   }
   if(r.kind==='ramp'){
    for(let n=0;n<4;n++){
     let f=(n+.5)/4, h=r.rise*(.37*f+.63*f*f),a=Math.atan(r.rise/r.len*(.37+1.26*f))
     slab(x+(f-.5)*r.dx*r.len,z+(f-.5)*r.dz*r.len,base+h-.078,r.dx?w*.25/Math.cos(a):w,r.dz?d*.25/Math.cos(a):d,.15,a,r.dx,r.dz)
    }
   }else slab(x,z,(base+top)*.5,w,d,top-base)
  }
  this.objects=city.objects
  for(let a of this.objects){
   let divider=a.kind==='divider',tyre=a.kind==='tyre',cone=a.kind==='cone'
   const body=a.body=new C.Body({mass:divider?10:tyre?3.8:cone?1.1:2.5,position:vec(a.x,a.y+(divider?.56:tyre?.17:cone?.36:.4)+.01,a.z),angularDamping:tyre?.08:.22,linearDamping:.27,sleepTimeLimit:.5,sleepSpeedLimit:.14})
   a.type=tyre?'rubber':'metal'
   if(divider){
    body.addShape(new C.Box(vec(.98,.18,.36)),vec(0,-.38,0))
    body.addShape(new C.Box(vec(.98,.38,.175)),vec(0,.18,0))
   }else if(tyre){
     for(let i=0;i<12;i++){
      let t=i*Math.PI/6
      body.addShape(new C.Box(vec(.09,.167,.094)),vec(.303*Math.cos(t),0,.303*Math.sin(t)),new C.Quaternion().setFromEuler(0,-t,0))
     }
   }else if(cone){
    body.addShape(new C.Box(vec(.235,.035,.235)),vec(0,-.312,0))
    body.addShape(new C.Cylinder(.038,.183,.66,9))
   }else body.addShape(new C.Box(vec(.39,.39,.39)))
   a.speed=0;body.updateAABB();a.start=body.position.clone()
   world.addBody(body);body.sleep()
  }
  this.proxies=Array.from({length:2},()=>{let b=new C.Body({type:C.Body.KINEMATIC,shape:new C.Sphere(.29)})
   world.addBody(b);return b})
  this.buses=Array.from({length:4},()=>{let b=new C.Body({type:C.Body.KINEMATIC,shape:new C.Box(vec(.98,1.16,2.65))});world.addBody(b);return b})
 }
 update(p,taxis,dt,send){
  for(let [i,b] of this.proxies.entries()){
   let r=p.riding?.341:.217, offset=(i-.5)*(p.riding?.54:.285)
   if(b.shapes[0].radius!==r){b.shapes[0].radius=r;b.shapes[0].updateBoundingSphereRadius();b.updateBoundingRadius()}
   b.position.set(p.x+Math.sin(p.yaw)*offset,p.y+r+.008,p.z-Math.cos(p.yaw)*offset)
   b.velocity.set(p.vx,p.vy,p.vz);b.aabbNeedsUpdate=true
  }
  taxis.forEach((a,i)=>{let b=this.buses[i];b.position.set(a.x,1.3,a.z);b.quaternion.setFromEuler(0,-a.yaw,0)
    b.velocity.set(Math.sin(a.yaw)*a.speed,0,-Math.cos(a.yaw)*a.speed);b.aabbNeedsUpdate=true})
  this.world.step(dt)
  for(let a of this.objects){
   const b=a.body
   if(b.position.y< -8){b.position.copy(a.start);b.velocity.setZero();b.angularVelocity.setZero();b.quaternion.set(0,0,0,1);b.wakeUp()}
   if(b.aabbNeedsUpdate)b.updateAABB()
   const v=b.velocity.length()
   if(v>18)b.velocity.scale(18/v,b.velocity)
   if(v>1.2&&a.speed<1.2&&Math.hypot(a.x-p.x,a.z-p.z)<6)send(a.kind==='box'?'cardboard':'impact',a.kind==='tyre'?'rubber':'metal')
   a.speed=v;a.x=b.position.x;a.z=b.position.z;a.y=b.position.y
  }
 }
}
