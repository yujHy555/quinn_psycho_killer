// One local transform for the chassis, rider, trim and both exhaust outlets.
export function chassis(frame,cart,player,scaled=true){
 const p=player
 const pulse=p.riding?Math.sin(Math.PI*p.land/.15)*p.impact:0
 const stretch=p.riding&&!p.grounded?.032*Math.min(1,Math.abs(p.vy)*.115):0
 const width=1+pulse*.062-stretch*.45
 frame.scale.set(width*(scaled?.55:1),(1-pulse*.103+stretch)*(scaled?.5:1),width*(scaled?.55:1))
 frame.position.set(cart.x,cart.y+(cart.heave||0),cart.z)
 frame.rotation.set(cart.pitch||0,-cart.yaw,cart.bank||0,'YXZ')
}
export const matTop=.557
export const exhaust=(side,can)=>can?[side*.53,.581,.747]:[side*.504,.426,.786]
