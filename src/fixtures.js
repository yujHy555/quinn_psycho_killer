import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {finish as m,pbr} from './materials.js'
import {tex,rng,group,mesh,plane,box,cyl,ring,stick,V,shadow} from './art.js'

const rounded=new Map()
function mould(g,material,x,y,z,w,h,d,r=.013){
 const id=[w,h,d,r].join()
 if(!rounded.has(id))rounded.set(id,new RoundedBoxGeometry(w,h,d,1,r))
 return mesh(g,rounded.get(id),material,x,y,z)
}
function grain(g,w,h,color){
 g.fillStyle=color;g.fillRect(0,0,w,h)
 const film=g.createLinearGradient(0,0,0,h)
 for(const [y,c] of [[0,'#fffbdc28'],[.1,'#40271212'],[.5,'#ffffff03'],[.92,'#31190913'],[1,'#21130e49']])film.addColorStop(y,c)
 g.fillStyle=film;g.fillRect(0,0,w,h)
 for(let i=0;i<10000;i++){
   const x=rng()*w,y=Math.sqrt(rng())*h
   g.fillStyle=i%3?'#4127182d':'#fff5de3e';g.fillRect(x,y,1+rng()*2,1+rng()*2)
   if(i%53===0){
    g.strokeStyle=i%2?'#fff8d63b':'#32170936'
    g.beginPath();g.moveTo(x,y);g.lineTo(x+rng()*45,y-4+rng()*12);g.stroke()
   }
 }
}
export function fixtureMaterials(){
 m.bin=pbr(tex(512,512,(g,w,h)=>grain(g,w,h,'#14623c')),.48,.0025)
 m.lid=pbr(tex(512,512,(g,w,h)=>grain(g,w,h,'#1e7548')),.42,.0017)
 m.recycle=pbr(tex(256,288,(c,w,h)=>{
   c.fillStyle='#225938';c.fillRect(0,0,w,h)
   c.lineWidth=9;c.fillStyle=c.strokeStyle='#e5e3c4'
   c.beginPath();c.roundRect(12,10,232,265,19);c.stroke()
   c.beginPath();c.arc(85,59,19,0,7);c.fill()
   c.lineCap='round'
   for(const [x,y,u,v,t] of [[85,96,75,152,33],[75,150,49,235,18],[78,150,105,235,18],[83,90,169,124,14],[135,150,215,150,8],[143,155,155,240,8],[207,155,197,240,8],[155,240,197,240,8],[161,155,168,240,6],[188,155,184,240,6]]){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=t;c.stroke()
   }
   c.fillRect(171,131,13,10)
   for(let k=0;k<1300;k++){
    c.fillStyle='#22473482';c.fillRect(rng()*w,rng()*h,1+rng()*4,1+rng()*2)
   }
 }),.67,.0004)
 m.plastic=pbr(tex(768,512,(g,w,h)=>grain(g,w,h,'#f5b52b')),.54,.002)
 m.form=m.plastic.clone();m.form.vertexColors=true
 m.iron=pbr(tex(256,256,(g,w,h)=>grain(g,w,h,'#483e3a')),.47,.003,'#dad5d8',.67)
 m.ironEdge=pbr(tex(256,256,(g,w,h)=>grain(g,w,h,'#745e50')),.39,.002,'#f0e3d6',.61)
}

// The mould flares towards the lid. The narrow base leaves room for two
// separate rubber wheels, each resting on the pavement on its own axle.
const binBody=new RoundedBoxGeometry(.632,1.033,.65,3,.055)
{
 const a=binBody.attributes.position
 for(let i=0;i<a.count;i++){
  const t=a.getY(i)/1.033+.5
  a.setXYZ(i,a.getX(i)*(.795+.205*t),a.getY(i),a.getZ(i)*(.826+.174*t))
 }
 binBody.computeVertexNormals()
}
export function wheelie(g){
 mesh(g,binBody,m.bin,0,.547,0)
 shadow(g,0,-.012,0,1.5,1.47)
 mould(g,m.bin,0,.034,.202,.462,.068,.094,.019)
 mould(g,m.bin,0,1.013,0,.672,.072,.694)
 mould(g,m.black,0,1.066,0,.68,.012,.694,.005)
 mould(g,m.lid,0,1.093,0,.723,.047,.752,.019)
 mould(g,m.lid,0,1.13,-.008,.679,.055,.69,.026)
 mould(g,m.bin,0,1.153,.008,.428,.022,.51,.011)
 mould(g,m.lid,0,1.072,.362,.322,.042,.066)
 mould(g,m.bin,0,1.016,.344,.419,.067,.049)
 for(let i=-3;i<=3;i++)box(g,m.lid,.064*i,1.016,.367,.009,.067,.016)
 for(let s of [-1,1]){
   mould(g,m.lid,s*.256,1.153,-.027,.043,.056,.576,.021)
   mould(g,m.bin,s*.295,1.095,-.33,.067,.143,.112,.025)
   for(const z of [-.29,-.19,.19,.29]){
     mould(g,m.bin,s*.318,.957,z,.028,.119,.017,.007)
   }
   stick(g,m.bin,V(.302*s,.993,.018),V(.314*s,1.126,-.361),.02)
   cyl(g,m.bin,s*.261,1.123,-.37,.048,.124,.048,16).rotation.z=Math.PI/2
   cyl(g,m.black,s*.315,.114,-.244,.114,.079,.114,24).rotation.z=Math.PI/2
   cyl(g,m.bin,s*.355,.114,-.244,.073,.006,.073,20).rotation.z=Math.PI/2
   ring(g,m.black,s*.359,.114,-.244,.084,.008,20).rotation.y=Math.PI/2
   cyl(g,m.black,s*.362,.114,-.244,.027,.012,.027,16).rotation.z=Math.PI/2
   cyl(g,m.aluminium,s*.369,.114,-.244,.012,.005,.012,6).rotation.z=Math.PI/2
   for(let k=0;k<6;k++){
     const a=k*Math.PI/3
     box(g,m.lid,s*.359,.114+.046*Math.cos(a),-.244+.046*Math.sin(a),.006,.048,.007).rotation.x=a
   }
 }
 stick(g,m.black,V(-.316,.114,-.244),V(.316,.114,-.244),.021)
 stick(g,m.bin,V(-.337,1.123,-.37),V(.337,1.123,-.37),.026,.026,14)
 plane(g,m.recycle,0,.766,.3108,.199,.219,.0547).receiveShadow=true
}

// A continuous shell, with the drafted flutes carried through the sloping
// shoulder. Extra loops along each crease control the specular highlights.
function jersey(simple=false){
 const positions=[],uv=[],colors=[],indices=[],sections=[]
 const xs=[[-.944,0,.041],[-.941,0,.022],[-.922,0,.004],[-.902,0,0]]
 for(let j of [-.596,0,.596])for(let [dx,q] of [[-.102,0],[-.085,.046],[-.063,.79],[-.045,1],[.045,1],[.063,.79],[.085,.046],[.102,0]])xs.push([j+dx,q,0])
 xs.push([.902,0,0],[.922,0,.004],[.941,0,.022],[.944,0,.041])
 const shape=[[.083,.303,0],[.094,.335,0],[.114,.348,0],[.189,.348,0],[.212,.343,.006],[.237,.325,.075],[.257,.309,.092],[.418,.182,.089],[.449,.166,.082],[.481,.159,.075],[.91,.144,.071],[.93,.143,.065],[.954,.142,.009],[.966,.141,0],[1.06,.14,0],[1.086,.135,0],[1.107,.109,0],[1.112,.09,0]]
 if(simple){
   for(let j=xs.length-1;j>=0;j--)if(![0,5,6,9,10,13,14,17,18,21,22,25,26,31].includes(j))xs.splice(j,1)
   for(let j=shape.length-1;j>=0;j--)if(![1,4,7,9,10,12,16].includes(j))shape.splice(j,1)
 }
 const profile=shape.concat([...shape].reverse().map(([y,z,d])=>[y,-z,d]))
 for(const [x,f,b] of xs){
  const section=[]
  for(const [y,z,depth] of profile){
   const v=depth*f
   const u=z-Math.sign(z)*(b+v)
   const h=y+(y<.21?b:y>1.06?-b:0)
   const light=(1-5.64*v)*(y<.14?.69:y<.23?.86:1)
   section.push(positions.length/3)
   positions.push(x,h,u);uv.push(.5+x*.512,h/1.12);colors.push(light,light,light)
  }
  const prev=sections.at(-1)
  if(prev)for(let i=0;i<section.length;i++){
   const j=(i+1)%section.length
   indices.push(prev[i],section[i],section[j],prev[i],section[j],prev[j])
  }
  sections.push(section)
 }
 for(let side of [-1,1]){
   const end=sections.at(side<0?0:-1)
   for(let i=1;i<shape.length;i++){
     const a=end[i-1],b=end[i],c=end.at(-1-i),d=end.at(-i)
     indices.push(...(side===-1?[a,b,c,a,c,d]:[a,c,b,a,d,c]))
   }
 }
 const geo=new T.BufferGeometry()
 for(const [key,data,stride] of [['position',positions,3],['uv',uv,2],['color',colors,3]])geo.setAttribute(key,new T.Float32BufferAttribute(data,stride))
 geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}
const guard=jersey(),distantGuard=jersey(true)
export function divider(g,x,y,len=1.96,simple=false){
 const part=group(g,x,y,0);part.scale.x=len/1.96
 mesh(part,simple?distantGuard:guard,m.form,0,0,0)
 for(let k=-1;k<=1;k++){
   const wid=k?.352:.431
   if(simple)box(part,m.plastic,.744*k,.046,0,wid,.092,.649)
   else mould(part,m.plastic,.744*k,.049,0,wid,.099,.656,.024)
 }
 if(simple)return
 for(let s of [-1,1]){
   for(let h of [.196,.842]){
    const y=h+.088*s
    mould(part,m.plastic,s*.957,y,0,.15,.076,.179,.026)
    cyl(part,m.oxide,s*.991,y+.038,0,.026,.004,.026,12)
   }
 }
 cyl(part,m.oxide,.617,1.114,0,.069,.005,.069,22)
 cyl(part,m.black,.617,1.124,0,.047,.017,.049,22)
 box(part,m.oxide,.617,1.135,0,.068,.011,.012)
}


// Riveted steel landing on two triangular wall brackets. The back plate
// terminates on the face of the brick pier. The diagonal meets the bearer
// underneath the projecting edge of the grating.
export function balcony(g,r){
 const iron=m.iron,h=r.top-r.base
 for(const s of [-1,1]){
  const x=s*1.778
  const face=r.base<4?-.626:-.86
  box(g,iron,x,-.453,face+.032,.173,1.148,.064)
  box(g,iron,x,.012,(face+.853)/2,.106,.112,.853-face)
  const foot=V(x,-.927,face+.064),nose=V(x,-.045,.685)
  const brace=box(g,iron,x,(foot.y+nose.y)/2,(foot.z+nose.z)/2,.103,.095,foot.distanceTo(nose))
  brace.rotation.x=-Math.atan2(.882,nose.z-foot.z)
  for(const y of [-.956,-.702,-.162]){
   for(const side of [-1,1])cyl(g,m.ironEdge,x+side*.058,y,face+.072,.018,.019,.018,6).rotation.x=Math.PI/2
  }
  box(g,iron,1.936*s,.112,0,.08,.17,1.72)
  for(const y of [.287,1.035,1.184])box(g,iron,1.944*s,y,0,.052,y>1.1?.059:.027,1.727)
  for(let j=0;j<=10;j++){
   const w=j===0||j===10?.059:.022
   box(g,iron,1.944*s,.69,-.8+j*.163,w,.987,w)
  }
  box(g,iron,1.944*s,1.105,-.82,.104,.18,.08)
 }
 for(let i=-16;i<=16;i++)box(g,iron,i*.117,.172,0,.079,.086,1.621)
 for(const z of [-.245,.378])box(g,iron,0,.086,z,3.831,.089,.055)
 for(let d of [-1,1]){
  box(g,iron,0,.112,d*.834,3.963,.17,.052)
  box(g,m.ironEdge,0,.201,d*.832,3.966,.026,.063)
 }
 for(let i=-13;i<=13;i++)box(g,iron,i*.139,.687,.837,i%7?.022:.04,.966,.027)
 for(let y of [.287,1.035,1.184])box(g,iron,0,y,.831,3.907,y>1.1?.061:.027,.05)
}
