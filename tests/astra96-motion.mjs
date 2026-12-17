import assert from 'node:assert/strict'
import {separate,settleBy,turnBy,targetDistance} from '../src/features/creatures/herd.ts'
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' vs '+b)
for (const hz of [20,30,60,120,144]) {
 let gap=1,angle=0
 for(let f=0;f<hz;f++){
  gap*=1-settleBy(1/hz,9.75)
  angle+=turnBy(20-angle,1/hz)
 }
 near(gap,Math.exp(-9.75));near(angle,12)
}
near(settleBy(0,5),0)
const small={x:0,z:0,r:1,mass:1},big={...small,mass:9}
separate([small,big],4)
near(big.x,.2);near(small.x,-1.8)
const post={x:0,z:0,r:.6,fixed:true,bottom:0,top:1}
const bird={x:.1,z:0,r:1, bottom:2,top:3}
assert.equal(separate([post,bird]),0)
bird.bottom=.5;separate([post,bird]);near(post.x,0);near(bird.x,1.6)
assert(targetDistance([0,0,0],[0,12,0])>targetDistance([0,0,0],[2,0,0]))
console.log('PASS settling and turn over five frame rates, pause, weighted contact, altitude, fixed obstacle, 3D targeting')
import {groundStep} from '../src/features/creatures/herd.ts'
const wall=(x,z)=>x>=1&&x<2?3:0
const slide=groundStep(0,0,4,2,wall)
assert(slide.x<1);near(slide.z,2)
near(groundStep(0,0,6,0,x=>x>=1?1:0).x,6)
assert(groundStep(0,0,9,0,wall).x<1)
console.log('PASS wall slide, single step and fast crossing')
