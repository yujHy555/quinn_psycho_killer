// Bake original headlamp and taillamp optical patterns. Only needed when
// changing the lens design. Ships with pre-baked lossless WebP images.
import {execFileSync} from 'node:child_process'
const size=384
for(const rear of [true,false]){
 const data=Buffer.alloc(size*size*3)
 const {cos,sin,hypot,exp,pow,floor}=Math
 for(let j=0;j<size;j++) for(let i=0;i<size;i++){
   const x=(2*i+1)/size-1,y=(2*j+1)/size-1,r=hypot(x,y)
   const ang=Math.atan2(y,x)
   const ridges=.55+.43*cos(95*x+2.5*sin(4*y))+.18*sin(97*x+1.2)
   const arc=.68+.26*cos(108*r)+.07*cos(17*ang+1.4)
   const diamond=u=>Math.abs(u*7-floor(u*7)-.5)*2
   const prism=Math.max(diamond(x-y),diamond(x+y))
   const glint=exp(-(((x+.23)*4)**2+((y+.42)*8)**2))
   const centre=exp(-r*r*7)
   let v=rear?.25+.67*prism+.11*cos(11*r)+.18*centre:.58+.23*ridges+.15*cos(y*41)+.21*centre
   if(r>.71)v=arc*(.61+.41*pow(cos(24*ang),2))
   if(r>.914)v=.33+.53*pow(cos(127*r),2)
   const shine=glint*.37+pow(Math.max(0,cos(r*77)),14)*.09
   const color=rear?[v+.08,v*v*.156,v*.047]:[v*.96,v,v*.987+.013]
   for(let c=0;c<3;c++)data[(j*size+i)*3+c]=Math.round(Math.min(1,color[c]+shine)*255)
 }
 execFileSync('convert',['-size',size+'x'+size,'-depth','8','rgb:-','-define','webp:lossless=true','public/art/surfaces/'+(rear?'tail-glass':'head-glass')+'.webp'],{input:data})
}
