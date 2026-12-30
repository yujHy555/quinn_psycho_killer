import * as T from 'three'
import {V,group,pipe,mesh,ball,stick,basic,bake,tex,cyl,box} from './art.js'
export const colors=['#1098ed','#fa4323','#ffe382','#282935','#55dcc5','#e06ba0']
export const yarns=['#e51b2c','#158abb','#ffc44d','#2fa278','#773aa1']
export const metallic=['#ffad46','#dfe9ff','#d38569','#453e4b']
export const coats=['#ffffff','#665045','#dde1ed','#faf1d9']
export function headwear(head,game){
 const root=group(head,0,.044,-.168),helmet=group(root),cap=group(root)
 root.rotation.x=-Math.PI/2
 helmet.scale.set(1.065,1.113,1.079);helmet.position.y=.076
 const paint=new T.MeshPhysicalMaterial({color:colors[0],metalness:.14,roughness:.235,clearcoat:.89,side:T.DoubleSide})
 const forest=new T.MeshPhysicalMaterial({color:'#226438',metalness:.01,roughness:.89,sheen:.55,sheenColor:0xd1e4dc,side:T.DoubleSide})
 // Elliptical shell, lowered ear protection and raised front edge.
 function patch(g,mat,nu,nv,point){
  const geo=new T.PlaneGeometry(1,1,nu,nv),a=geo.attributes.position
  for(let i=0;i<a.count;i++)a.setXYZ(i,...point(i%(nu+1)/nu,Math.floor(i/(nu+1))/nv))
  geo.computeVertexNormals();return mesh(g,geo,mat,0,0,0)
 }
 const rim=(a)=>1.56-.39*Math.cos(a)-.19*Math.cos(a)**2+.123*Math.cos(4*a)
 const shell=(u,v)=>{
  const a=u*2*Math.PI,b=.001+v*rim(a),r=Math.sin(b)
  return [.856*r*Math.sin(a),.032+.754*Math.cos(b),.735*r*Math.cos(a)]
 }
 patch(helmet,paint,56,18,shell)
 const black=new T.MeshStandardMaterial({color:'#161c27',roughness:.67,side:T.DoubleSide})
 pipe(helmet,black,Array.from({length:65},(_,i)=>V(...shell(i/64,1))),.032,72)
 for(let s of [-1,1]){
   for(let a of [.155,.255,.35]){
    const t=V(...shell(s*a,.5)),v=ball(helmet,black,...t.toArray(),.066,.017,.112,2)
    v.quaternion.setFromUnitVectors(V(0,1,0),t.normalize())
   }
   const pin=V(...shell(s*.249,.914))
   ball(helmet,'#d8e5e8',...pin.toArray(),.036,.045,.043,2)
   pipe(helmet,black,[V(.79*s,.015,-.32),V(.722*s,-.271,-.16),V(.531*s,-.464,.159),V(0,-.55,.164)],.037)
   stick(helmet,black,V(.76*s,.034,.23),V(.54*s,-.456,.16),.028)
   const decal=new T.MeshBasicMaterial({map:tex(256,64,c=>{c.fillStyle='#1a2a43';c.fillRect(0,0,256,64);c.font='italic bold 52px sans-serif';c.fillStyle='#e5f3e8';c.fillText('Q • 026',14,50)}),side:T.DoubleSide})
   patch(helmet,decal,14,3,(u,v)=>shell(s*(.286+(u-.5)*.137),.687+.12*v).map(x=>x*1.013))
 }
 const white=new T.MeshStandardMaterial({color:'#fffcf5',side:T.DoubleSide})
 const peak=(u,v)=>{let a=(u-.5)*2.52,r=.715+v*(.398-.218*(2*u-1)**2)
 return [Math.sin(a)*r*1.07,.34-.148*v-.118*Math.abs(Math.sin(a)),Math.cos(a)*r]}
 patch(cap,forest,32,8,peak);pipe(cap,white,Array.from({length:33},(_,i)=>V(...peak(i/32,1))),.021,32)
 const band=(u,v)=>[.831*Math.sin(u*6.283),.23+v*.173,.684*Math.cos(u*6.283)]
 patch(cap,white,44,4,band)
 patch(cap,forest,28,8,(u,v)=>{let a=(u-.5)*3.3;return [.805*Math.sin(a),.367+v*.39*Math.cos(a*.79),.659*Math.cos(a)*(1-.27*v)]})
 cap.rotation.x=-.24;cap.position.y=.087;cap.scale.x=1.016
 const emblem=new T.MeshBasicMaterial({map:tex(512,140,c=>{c.font='italic bold 105px serif';c.fillStyle='white';c.fillText('Jozi',144,114)}),side:T.DoubleSide,transparent:true})
 patch(cap,emblem,18,3,(u,v)=>peak(.335+u*.33,.164+v*.57).map((q,i)=>i===1?q+.009:q))
 return ()=>{helmet.visible=game.p.riding;cap.visible=!helmet.visible&&!!game.profile.cap;paint.color.set(colors[game.profile.helmet]);forest.color.set(game.profile.cap===2?'#2e354d':'#1b713f')}
}
