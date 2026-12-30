import * as T from 'three'
import {Garland} from './cloth.js'
import {group,V,tex,mesh} from './art.js'
import {dist} from './sim.js'

// Only integrate nearby cloth. Every hem shares particles with its clothesline.
export function wash(scene,game,line){
 const {x,y,z}=line,root=group(scene)
 const cloth=new Garland(V(x-3,y+2.28,z),V(x+3,y+2.28,z),6,x,true)
 const thread=new T.BufferGeometry().setFromPoints(cloth.cord.map(a=>a.pos))
 const rope=new T.Line(thread,new T.LineBasicMaterial({color:'#45372e'}))
 root.add(rope)
 const jobs=cloth.flags.map(({faces,pts,uv},i)=>{
  const clothMesh=new T.BufferGeometry().setFromPoints(pts.map(p=>p.pos))
  clothMesh.setIndex(faces)
  clothMesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const fabric=new T.MeshPhysicalMaterial({sheen:.37,sheenColor:0xf1d5c5,sheenRoughness:.82,
    color:['#5888a2','#c97354','#efe7d6','#9c374f','#dbc9a1','#384059'][i],side:T.DoubleSide,alphaTest:.51,
    map:tex(128,128,c=>{
     c.fillStyle='white';c.fillRect(0,0,128,128)
     if(i%3===0||i===4){c.clearRect(0,46,21,82);c.clearRect(107,46,21,82);c.clearRect(48,0,32,14)}
     if(i===5||i===1)c.clearRect(51,44,26,84)
     for(let a=0;a<128;a+=6){c.fillStyle='#1e25330c';c.fillRect(a,0,3,128)}
     c.fillStyle='#10162030';c.fillRect(0,120,128,3)
    })
  })
  mesh(root,clothMesh,fabric,0,0,0)
  return ()=>{
    const attr=clothMesh.attributes.position
    pts.forEach(({pos},i)=>attr.setXYZ(i,pos.x,pos.y,pos.z))
    attr.needsUpdate=true;clothMesh.computeVertexNormals()
  }
 })
 let wait=0
 return dt=>{
   const d=dist(game.p,line)
   root.visible=d<73
   if(!root.visible)return
   wait+=dt
   if(d>18&&wait<.09)return
   cloth.driver=game.p;cloth.advance(Math.min(.11,wait));wait=0
   const a=thread.attributes.position
   cloth.cord.forEach(({pos},i)=>a.setXYZ(i,pos.x,pos.y,pos.z));a.needsUpdate=true
   jobs.forEach(f=>f())
 }
}

export function fans(scene,game){
 const props=game.city.props.filter(r=>r.kind==='cooler'||r.kind==='ac')
 const blade=new T.Shape()
 blade.moveTo(0,0);blade.quadraticCurveTo(.33,.81,-.29,.98)
 blade.lineTo(-.41,.73);blade.lineTo(-.12,.11)
 const rotors=new T.InstancedMesh(new T.ShapeGeometry(blade,4),
  new T.MeshLambertMaterial({color:'#494342',side:T.DoubleSide}),8*props.length)
 const o=new T.Object3D()
 rotors.frustumCulled=false;scene.add(rotors)
 return ()=>{
  let n=0
  for(let r of props){
    if(dist(r,game.p)>94)continue
    const size=(r.top-r.base)*.338
    for(let k of [-1,1]){
     o.position.set(r.x+k*r.w*.248,(r.base+r.top)/2,r.z+(r.sign||1)*(r.d/2+.011))
     o.scale.setScalar(size)
     for(let i=0;i<4;i++){
      o.rotation.z=game.time*5.23+r.x+i*Math.PI/2
      o.updateMatrix();rotors.setMatrixAt(n++,o.matrix)
     }
    }
  }
  rotors.count=n;rotors.instanceMatrix.needsUpdate=true
 }
}
