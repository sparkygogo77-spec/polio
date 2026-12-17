import {makeFighter, stepFight, contactOf, reachNow} from '../src/features/creatures/fight.ts'
import assert from 'node:assert/strict'
const rand=()=>0.99
for(const hz of [20,30,60,100,144]){
 const m=makeFighter({id:'mammoth',x:0,z:0,r:2.5,walk:4},rand)
 const c=makeFighter({id:'croc',x:0,z:22,r:1,walk:0,hp:500},rand)
 let impact=false
 for(let i=0;i<hz*8&&!impact;i++){
  const before=contactOf(m,c),z=m.z
  const hit=stepFight(m,c,1/hz,rand).find(x=>x.kind==='hit')
  if(hit){
    assert(before.gap<=reachNow(m),'premature damage')
    assert.equal(m.phase,'impact')
    assert.equal(m.z,z)
    assert.equal(m.speed,0)
    impact=true
  }
 }
 assert(impact,'missed charge '+hz)
 console.log('Contact and stop',hz,'Hz')
}
