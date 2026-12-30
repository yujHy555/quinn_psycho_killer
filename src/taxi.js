import * as T from 'three'
import {V,mesh,group,box,ball,ring,cyl,shadow,bake,stick,basic,plane,tex} from './art.js'
import {finish as m,lampLens} from './materials.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
// Sections traced in the reference atlas from the roof to the floor pan.
// Each cross section sweeps a rounded shoulder into the front/rear projections.
function coach(){
 const coords=[],uv=[],ix=[]
 const slices=[[26,490,1110,.665],[32,447,1146,.755],[47,393,1161,.84],[65,350,1171,.88],[94,310,1180,.92],[128,264,1188,.95],[167,219,1195,.967],[222,162,1204,.986],[251,128,1209,.993],[269,103,1212,.998],[310,83,1213,1],[374,65,1214,1],[402,56,1214,1],[447,53,1216,1],[475,58,1216,.982],[494,98,1184,.951]]
 const rows=[]
 for(let [y,a,b,r] of slices){
  const row=[],pts=[]
  const q=Math.max(0,389-y)*.43
  for(let k=0;k<4;k++){
    const back=k>=2,side=k===0||k===3?1:-1
    for(let n=0;n<=4;n++){
     const t=-(k*4+n)*Math.PI/8
     const x=(r-.14)*side+.14*Math.cos(t)
     const z=(back?b-29:a+29)+Math.sin(t)*29
     pts.push({x,z})
    }
  }
  rows.push({pts,y})
 }
 function point({x,z},y,face){
  coords.push(x,(560-y)*.00455,(z-636)*.00469)
  const back=face===3
  if(face%2)uv.push(((back?934:322)+x*(back?235:-231))/1254,1-(597+(y-26)*1.106)/1254)
  else uv.push(z/1254,1-y/1254)
  return coords.length/3-1
 }
 for(let j=1;j<rows.length;j++)for(let k=0;k<20;k++){
   const f=Math.floor((k+2)/5)%4,l=(k+1)%20, a=rows[j-1],b=rows[j]
   let n=point(a.pts[k],a.y,f);point(b.pts[k],b.y,f);point(b.pts[l],b.y,f);point(a.pts[l],a.y,f)
   ix.push(n,n+1,n+2,n,n+2,n+3)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g
}
const dark='#22212a',chrome='#999b9d'
export function minibus(root,id){
 const van=group(root),body=group(van),trim=group(body), wheels=[]
 mesh(body,coach(),m.quantum,0,0,0)
 mesh(trim,new RoundedBoxGeometry(1.475,.064,3.19,2,.03),'#f3f1eb',0,2.41,.73)
 for(let k=-3;k<=3;k++)box(trim,'#d7d6d2',k*.16,2.443,.72,.026,.011,2.8)
 box(trim,dark,0,.335,0,1.81,.165,4.87)
 for(let s of [-1,1]){
   for(let z of [-1.515,1.665]){
     const tyre=group(van,s*.955,.363,z)
     let outer=cyl(tyre,dark,0,0,0,.356,.221,.356,28);outer.rotation.z=Math.PI/2
     ring(tyre,'#19171d',s*.089,0,0,.316,.047,28).rotation.y=Math.PI/2
     cyl(tyre,chrome,.115*s,0,0,.22,.025,.22,24).rotation.z=Math.PI/2
     ring(tyre,'#ebe3d9',.134*s,0,0,.213,.011,24).rotation.y=Math.PI/2
     for(let i=0;i<14;i++){
       const a=i*Math.PI/7
       cyl(tyre,dark,.131*s,.165*Math.cos(a),.165*Math.sin(a),.024,.008,.024,6).rotation.z=Math.PI/2
     }
     cyl(tyre,'#69646a',s*.147,0,0,.094,.054,.082,16).rotation.z=Math.PI/2
     bake(tyre); wheels.push(tyre)
   }
   mesh(trim,new RoundedBoxGeometry(.21,.286,.167,2,.058),dark,1.18*s,1.47,-1.98)
   stick(trim,dark,V(.924*s,1.36,-2.11),V(1.18*s,1.41,-1.978),.047)
   box(trim,'#e5e3db',s*.99,1.44,.4,.016,.54,.023)
 }
 const brake=lampLens(true), lamps=lampLens(false)
 for(let s of [-1,1]){
   mesh(trim,new RoundedBoxGeometry(.118,.31,.054,1,.022),brake,.91*s,.932,2.705)
   mesh(trim,new RoundedBoxGeometry(.281,.134,.076,1,.03),lamps,.72*s,.957,-2.683)
 }
 const reg=tex(256,66,c=>{c.fillStyle='#eee5d1';c.fillRect(0,0,256,66);c.fillStyle='#182035';c.font='bold 44px sans-serif';c.fillText('JT 02 '+(54+id)+' GP',6,50,242)})
 plane(body,reg,0,.755,2.724,.59,.143,0)
 bake(trim);const shade=shadow(van,0,.016,0,3.8,8.8)
 return (a,night)=>{
  const {x,z,yaw}=a
  van.visible=!a.occludes
  van.position.set(x,.014,z);van.rotation.y=-yaw
  body.rotation.z=a.roll;body.rotation.x=a.brake?-.022:.003*Math.sin(a.wheel)
  for(let w of wheels)w.rotation.x=-a.wheel
  brake.emissiveIntensity=a.brake?2.81:night?.93:.05;lamps.emissiveIntensity=night?1.82:.013
 }
}
