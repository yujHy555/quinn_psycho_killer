import {square} from './layout.js'

// Leave clear run-ups on all four axes. Stock speed carries the basket
// past the lip of the opposing ramp, which doubles as a landing slope.
export function parkLayout(city){
 const {x,z}=square
 city.solid('pool',x,z,9.34,9.34,.15,.66,'tile',{radius:4.67})
 city.solid('basin',x,z,3.8,3.8,.66,1.84,'tile',{radius:1.9})
 city.solid('jet',x,z,1.96,1.96,1.84,3.06,'tile',{radius:.98})
 city.fish(x,z,5.48)
 for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
  city.ramp(x+u*11,z+v*11,-u,-v,6.8,2.3,.15,4.35)
  for(const [r,h] of [[24,1],[17,1],[11,1.92],[6,3.94]])city.fish(x+u*r,z+v*r,h)
  for(const side of [-1,1]){
    city.solid('bench',x+u*18+v*4.4*side,z+v*18-u*4.4*side,v?2.64:.76,u?2.64:.76,.15,1.08,'wood',{u,v,side})
    city.prop('lamp',x+u*14+v*5*side,z+v*14-u*5*side,.28,.28,.15,7,'metal',{radius:.14,sign:v?-v*side:u,across:!v})
  }
 }
}
