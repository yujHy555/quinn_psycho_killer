import { skateRotation } from './basket.js'
import * as T from 'three'
import {clamp} from './sim.js'
// Clamped flexible cantilever with a tethered fabric grid. Local coordinates
// measure the spring in cart units. Inertial forces come from world velocity.
const V=()=>new T.Vector3()
// Lengthen only the bare shaft. The four upper links set the cloth pitch.
const shaft = .185, edgePitch = .118
function atRest(v,k){
  const lower=Math.min(k,4)
  return v.set(.017,.116,.01).setLength(lower*shaft+(k-lower)*edgePitch)
}
export class Pennant {
 constructor(){
  this.pole=Array.from({length:9},(_,k)=>atRest(V(),k))
  this.motion=this.pole.map(V)
  this.fabric=Array.from({length:55},(_,k)=>this.pole[8-Math.floor(k/11)].clone().add(new T.Vector3((k%11)*.037,0,(k%11)*.055)))
  this.wind=this.fabric.map(V)
  this.prior=V();this.inertia=V();this.elapsed=0
 }
 step(p,dt,time){
  if(!dt)return
  const vel=new T.Vector3(p.vx||0,p.vy||0,p.vz||0)
  const q=new T.Quaternion()
  if(p.skating)skateRotation(q,p)
  else q.setFromEuler(new T.Euler(p.pitch||0,-p.yaw,p.bank||0,'YXZ'))
  q.invert()
  const force=this.prior.clone().sub(vel).multiplyScalar(1/dt).clampLength(0,65).applyQuaternion(q)
  this.prior.copy(vel)
  this.inertia.lerp(force,1-Math.exp(-26*dt))
  const air=vel.clone().multiplyScalar(-1).applyQuaternion(q)
  air.x+=3.4+Math.cos(time*2.5)
  air.z+=1.45+.7*Math.sin(time*3)
  const stress=air.clone().multiplyScalar(.052*air.length()).addScaledVector(this.inertia,.69)
  stress.x-=clamp((p.turn||0)*.72,-3,3)
  const {pole,motion,fabric,wind}=this
  const h=1/120,dir=V(),old=V()
  this.elapsed+=Math.min(.1,dt)
  while(this.elapsed>=h){
   this.elapsed-=h
   for(let k=1;k<9;k++){
    const a=pole[k],v=motion[k],u=k/8
    old.copy(a)
    atRest(dir,k).sub(a)
    v.addScaledVector(dir,142*h).addScaledVector(stress,h*u*u*2.04).multiplyScalar(.928)
    a.addScaledVector(v,h)
    dir.subVectors(a,pole[k-1]);dir.y=Math.max(.062,dir.y)
    a.copy(pole[k-1]).addScaledVector(dir.normalize(),k<=4?shaft:edgePitch)
    v.subVectors(a,old).multiplyScalar(1/h)
   }
   for(let j=0;j<55;j++){
    const k=j%11,row=(j-k)/11,edge=pole[8-row]
    if(!k){fabric[j].copy(edge);continue}
    const pt=fabric[j],v=wind[j]
    old.copy(pt)
    const phase=time*(7+air.length()*.66)-k*.68+.13*row
    v.addScaledVector(air,h*3.7).addScaledVector(this.inertia,h*.38)
    v.y-=h*(4.2*Math.cos((p.pitch||0)+(p.spin||0))+1.26*Math.sin(phase));v.x+=h*(2+Math.sin(phase)*(.81+air.length()*.74))
    v.multiplyScalar(.917);pt.addScaledVector(v,h)
    dir.subVectors(pt,fabric[j-1]);dir.z=Math.max(.008,dir.z)
    pt.copy(fabric[j-1]).addScaledVector(dir.normalize(),.082)
    if(row){
      dir.subVectors(pt,fabric[j-11]).normalize()
      pt.lerp(dir.multiplyScalar(edgePitch).add(fabric[j-11]),.79)
    }
    v.subVectors(pt,old).multiplyScalar(1/h).clampLength(0,6)
   }
  }
 }
}
