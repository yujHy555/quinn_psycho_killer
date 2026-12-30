import * as T from 'three'
import {square} from './layout.js'
import {dist, TAU} from './sim.js'
import {V,mesh,box,bake,cyl,group,ring,stick} from './art.js'
import {finish as m} from './materials.js'
import {plank} from './timber.js'

export function fountain(scene,game){
 const {x,z}=square
 const base=group(scene,x,0,z),rock=group(base)
 const stone=m.stone.clone()
 stone.color.set('#c9b79b')
 const lathe=(pts,scale=1)=>{
   const geom=new T.LatheGeometry(pts.map(a=>new T.Vector2(...a)),80)
   const uv=geom.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*scale,uv.getY(i)*1.16)
   mesh(rock,geom,stone,0,0,0)
 }
 lathe([[4.21,.16],[4.21,.67],[4.64,.67],[4.7,.63],[4.7,.54],[4.58,.47],[4.58,.29],[4.7,.24],[4.7,.15]].reverse(),9)
 for(let j=0;j<48;j++){
  let a=j/48*TAU
  const t=box(rock,m.plaster,4.449*Math.sin(a),.68,4.449*Math.cos(a),.573,.116,.539)
  t.rotation.y=a
 }
 lathe([[1.2,.29],[1.27,.65],[1.22,.76],[1,.79],[1,.86],[.87,.9],[.7,1.17],[.74,1.26],[1.41,1.47],[1.79,1.67],[1.9,1.76],[1.9,1.86],[1.76,1.88],[1.52,1.72],[.42,1.64],[.42,1.88],[.52,1.94],[.52,2.03],[.39,2.09],[.29,2.52],[.38,2.66],[.88,2.86],[.99,2.98],[.99,3.07],[.88,3.09],[.74,2.98],[.09,2.94]],5)
 for(let [y,r] of [[1.81,1.88],[3.02,.974],[.78,1.16]])ring(rock,stone,0,y,0,r,.05,80).rotation.x=Math.PI/2
 const water=new T.MeshStandardMaterial({color:'#65b3c0',roughness:.14,metalness:.32,side:T.DoubleSide,envMapIntensity:1.68})
 const pools=[]
 for(let [r,y] of [[4.31,.578],[1.811,1.838],[.93,3.046]]){
   let geo=new T.RingGeometry(.095,r,88,22).rotateX(-Math.PI/2)
   pools.push(mesh(base,geo,water,0,y,0))
 }
 let jet=new T.MeshStandardMaterial({color:'#d4f8ff',opacity:.63,roughness:.1,transparent:true,depthWrite:false,envMapIntensity:2.34})
 const filaments=group(base)
 const jets=[]
 const drops=new T.BufferGeometry()
 for(let [n,start,end,y,dy,height,size] of [[12,1.72,3.75,1.84,.582,2.41,.036],[10,.9,1.56,3.047,1.84,.46,.044],[9,.03,.69,2.98,3.043,3.86,.029]]){
   for(let i=0;i<n;i++){
    const a=i/n*TAU+.19
    const point=t=>{
     const r=start+(end-start)*t
     return V(Math.cos(a)*r,y+(dy-y)*t+height*t*(1-t),Math.sin(a)*r)
    }
    mesh(filaments,new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:12},(_,j)=>point(j/11))),19,size,5),jet,0,0,0)
    jets.push({point,end:point(1)})
   }
 }
 const streams=filaments.children.map(o=>o.geometry)
 const verts=[]
 for(let geo of streams)verts.push(...geo.toNonIndexed().attributes.position.array)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals()
 filaments.clear()
 mesh(filaments,geo,jet,0,0,0)
 const pos=new T.BufferAttribute(new Float32Array(jets.length*56*3),3)
 drops.setAttribute('position',pos)
 const mist=new T.Points(drops,new T.PointsMaterial({size:.052,color:'#eaf7ff',opacity:.78,transparent:true,depthWrite:false}))
 mist.frustumCulled=false;filaments.add(mist)
 const furniture=group(scene)
 for(const b of game.city.solids)if(b.kind==='bench'){
   const g=group(furniture,b.x,.15,b.z)
   g.rotation.y=Math.atan2(-b.v*b.side,b.u*b.side)
   for(let j=0;j<5;j++)plank(g,0,.429,.145*j-.27,2.6,.06,.129,j+18)
   for(let j=0;j<3;j++)plank(g,0,.577+.139*j,-.294-.022*j,2.6,.115,.05,j+7)
   for(let s of [-1,1]){
    for(let f of [-1,1])stick(g,m.beam,V(s*1.1,0,f*.289),V(s*1.1,.41,f*.22),.044)
    stick(g,m.beam,V(s*1.1,.31,-.213),V(s*1.1,.929,-.37),.043)
    box(g,m.beam,s*1.1,.37,0,.09,.09,.68)
   }
 }
 bake(furniture)
 // Paving, planting beds and four open paths. Foliage comes after layout review.
 for(const sx of [-1,1])for(const sz of [-1,1]){
    box(rock,m.tile,sx*26,.154,sz*19,39,.011,25)
    box(rock,'#857354',sx*26,.16,sz*19,38,.014,24)
 }
 bake(rock)
 let elapsed=0
 return dt=>{
   const d=dist(square,game.p)
   filaments.visible=d<87
   elapsed+=dt
   if(!filaments.visible||d>29&&elapsed<.08)return
   elapsed=0
   for(const pool of pools){
     let attr=pool.geometry.attributes.position
     for(let i=0;i<attr.count;i++){
      let x=attr.getX(i),z=attr.getZ(i)
      attr.setY(i,.014*Math.sin(8*Math.sqrt(x*x+z*z)-game.time*4)+.009*Math.sin(10*z+5*x+game.time*6))
     }
     attr.needsUpdate=true;pool.geometry.computeVertexNormals()
   }
   let i=0
   for(const stream of jets)for(let j=0;j<56;j++){
    const u=(game.time*1.36+j*.193)%1,r=j<34?.06:.35*u
    const q=j<34?stream.point(u):stream.end
    pos.setXYZ(i,q.x+r*Math.cos(i*5),q.y+(j<34?.04*Math.sin(i):.98*u*(1-u)),q.z+r*Math.sin(i*5));i++
   }
   pos.needsUpdate=true
 }
}
