import * as T from 'three'
import {group,box,stick,V,bake,cyl,mesh,tex,plane,glow} from './art.js'
import {viaduct} from './layout.js'
import {finish as m} from './materials.js'
export function mandela(scene){
 const all=group(scene)
 for(let [z,end] of [[105,236.5],[236.5,469.5]]){
  const g=group(all,(viaduct(z)+viaduct(end))/2,0,(end+z)/2)
  const length=Math.hypot(end-z,viaduct(end)-viaduct(z))
  g.rotation.y=Math.atan2(viaduct(end)-viaduct(z),end-z)
  box(g,m.road,0,-.38,0,18,.76,length+.76)
  for(let s of [-1,1]){
    box(g,m.pavers,s*7.3,.055,0,1.54,.16,length)
    box(g,m.yellow,s*6.45,.021,0,.128,.02,length)
    for(let y of [.35,.67,1.1])box(g,'#858899',s*7.84,y,0,.09,.08,length)
    for(let t=-length/2+8;t<length/2;t+=23){
     stick(g,m.pole,V(7.96*s,.1,t),V(7.41*s,7.15,t),.116,.083)
     box(g,m.black,7.38*s,7.18,t,.49,.13,.84)
     box(g,m.lamp,7.38*s,7.106,t,.43,.045,.76)
    }
    for(let t=-length/2;t<length/2;t+=2)box(g,'#444950',s*7.84,.6,t,.081,1.2,.11)
  }
  for(let t=-length/2+2;t<length/2;t+=5)box(g,m.ivory,0,.024,t,.131,.017,2.38)
  bake(g)
 }
 const concrete='#d0cccc'
 for(let [z,h] of [[295,42],[395,27]]){
  const g=group(all)
  for(let s of [-1,1]){
    const x=viaduct(z)+s*8.35
    const head=V(x+s*1.5,h,z)
    stick(g,concrete,V(x,-15,z),head,1.22,.684,14)
    for(let d of [-1,1])for(let k=0;k<10;k++){
     let dest=z+d*(15+4.52*k)
     stick(g,'#c8c8bf',V(x+s*1.5,h-5.27+.54*k,z),V(viaduct(dest)+s*8.45,.05,dest),.069,.069,6)
    }
    cyl(g,'#ce4836',head.x,h+.23,z,.154,.45)
  }
  bake(g)
 }
 const carriage=new T.MeshStandardMaterial({map:tex(1536,256,c=>{
   c.fillStyle='#c0c3b8';c.fillRect(0,0,1536,256);c.fillStyle='#d38c19';c.fillRect(0,150,1536,56)
   c.fillStyle='#345679';c.fillRect(0,36,1536,114)
   for(let k=0;k<16;k++){
    const x=15+k*95
    if(k%5===0){
     c.fillStyle='#4d4f54';c.fillRect(x,19,88,221);c.fillStyle='#cda44d';c.fillRect(x+4,23,80,212);c.fillStyle='#3b3e44';c.fillRect(x+43,25,3,211)
    }
    c.fillStyle='#0b2531';c.fillRect(x+9,59,70,70);c.fillStyle=k%3?'#4a5d66':'#c89c63';c.fillRect(x+13,63,62,62)
    c.fillStyle='#1f2930';c.fillRect(x+43,59,3,69)
   }
   for(let i=0;i<4;i++){c.fillStyle='#616766';c.fillRect(0,213+i*9,1536,2)}
 }),roughness:.49,metalness:.27})
 let railway=group(all)
 box(railway,'#857065',-102,-14,320,550,.35,344)
 for(let i=0;i<19;i++){
   let z=216+i*11
   for(let sign of [-1,1])box(railway,'#484754',-99,-13.7,z+sign*.62,452,.2,.089)
   if(i%3===2)for(let k=0;k<9;k++){
    let x=-247+k*24
    box(railway,'#daa339',x,-11.95,z,23,3.4,2.87)
    for(let d of [-1,1]){
      plane(railway,carriage,x,-11.9,z+d*1.44,22.94,3.23,0).rotation.y=d<0?Math.PI:0
      box(railway,m.beam,x+8*d,-13.41,z,3.26,.73,2.31)
      box(railway,m.aluminium,x+6*d,-9.72,z,2.87,.34,1.57)
      for(let n of [-1,1])cyl(railway,m.black,x+8*d+n,-13.51,z,.456,2.51,.456,13).rotation.x=1.57
    }
    box(railway,m.black,x+11.81,-12.31,z,.87,.26,.36)
    box(railway,'#978883',x,-10.07,z,23,.44,2.8)
   }
 }
 bake(railway,false)
 return ()=>{all.visible=true}
}
