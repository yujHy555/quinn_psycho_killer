import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/drive.js'
import {STEP} from '../src/sim.js'

// Isolate yaw and grip from collisions and keep distances in world metres.
function skidpad(){
 const g=new Game(),p=g.p
 function run(count,x=0,z=-1,hold=false){
   for(let i=0;i<count;i++){
     g.moveCart({x,z,hold})
     p.speed=Math.hypot(p.vx,p.vz)
     p.x+=STEP*p.vx;p.z+=STEP*p.vz
   }
 }
 return {p,run}
}
test('unmodified casters accelerate promptly and brake without unintended reverse',()=>{
 const {p,run}=skidpad()
 run(60)
 assert.ok(p.speed>8&&p.speed<11)
 run(120)
 assert.equal(p.speed,16.7)
 const start=p.x
 run(52,0,1)
 assert.ok(p.speed<.0001)
 assert.ok(p.x-start<3.6)
 run(35,0,1)
 assert.ok(p.vx< -3)
 const yaw=p.yaw
 run(10,1,1)
 assert.ok(p.yaw<yaw)
})
test('left and right turns fit the intersection and settle within four degrees',()=>{
 for(const direction of [-1,1]){
 const {p,run}=skidpad()
 run(160)
 let start=p.x,a=p.yaw
 run(12,direction)
 assert.ok((p.yaw-a)*direction>.1)
 run(78,direction)
 assert.ok(Math.abs(p.yaw-a-direction*Math.PI/2)<.05)
 assert.ok(p.x-start<9)
 const released=p.yaw
 run(60)
 assert.ok(Math.abs(p.yaw-released)<.07)
 }
})
test('sliding is deliberate, and grip returns within a third of a second',()=>{
 let {p,run}=skidpad()
 run(180)
 run(45,1,-1,true)
 assert.ok(Math.abs(p.slip)>6)
 run(40,0,-1)
 assert.ok(Math.abs(p.slip)<.1)
})
test('analog diagonals keep throttle and stationary swivel works',()=>{
 const {p,run}=skidpad()
 run(30,1,0)
 assert.ok(p.yaw>1.8)
 assert.ok(p.speed<.0001)
 run(140,.7,-.7)
 assert.ok(p.speed>15)
})
test('De Korte launch leads through fish to sparks on touchdown',()=>{
 const log=[]
 const game=new Game(event=>log.push(event))
 for(let j=0;j<500;j++)game.step({z:-1})
 assert.ok(game.profile.fish>=6)
 assert.equal(game.p.grounded,true)
 assert.ok(log.includes('ramp')&&log.indexOf('sparks')>log.indexOf('ramp'))
})

