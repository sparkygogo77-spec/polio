import assert from "node:assert/strict";
import * as THREE from "three";
import { Standins, STAY_DEAD } from "../src/features/creatures/standins.ts";
import { Ragdoll } from "../src/features/creatures/ragdoll.ts";
const here = { x:0, z:0 };
function drop(hz,dir,zone) {
  const pack = new Standins([{kind:"villager",x:0,z:0}],()=>2,()=>false,()=>true);
  const m=pack.list[0], tick=(eye=here)=>pack.step(1/hz,here,[],eye);
  tick({x:54,z:0});
  assert(m.root.visible && m.casters.length>0 && m.casters.every(o=>!o.castShadow));
  tick();
  assert(m.casters.every(o=>o.castShadow));
  pack.hurt(m,dir,1,180,zone);
  let result;
  for(let i=1;i<=hz*4;i++){
    tick();
    const box=new THREE.Box3().setFromObject(m.root);
    assert(box.min.y>=1.9999);
    if(i===hz/5) result=m.root.quaternion.toArray();
    if(i===hz){
      assert(box.max.y < 3.3 && box.min.y<2.01);
      const {legs,head}=m.reaction;
      assert(Math.abs(head.rotation.z)>.03 && legs[0].rotation.z*legs[1].rotation.z<0);
    }
  }
  /* it lies there until STAY_DEAD (a minute, on purpose), out of sight or not, then gets up in 0.8 s */
  for(let i=0;i<hz*(STAY_DEAD-4.5);i++) tick({x:100,z:0});
  assert(m.down!==null && m.hp<=0 && !m.root.visible);
  for(let i=0;i<hz*1.5;i++) tick({x:100,z:0});
  assert(m.hp===20 && m.down===null && !m.doll && !m.root.visible);
  tick();
  assert(m.root.visible && Math.abs(m.root.rotation.z)<1e-6);
  return result;
}
const a=drop(10,[1,0],"body"),b=drop(120,[1,0],"body");
assert(a.every((x,i)=>Math.abs(x-b[i])<1e-6));
assert.notDeepEqual(a,drop(60,[1,0],"head"));
assert.notDeepEqual(a,drop(60,[-1,0],"body"));
// A moving joint on a stationary creature cannot freeze the simulation.
const rag=new Ragdoll();
let y=0,disposed=0;
rag.physics={step:()=>{},body:()=>null,dispose:()=>disposed++};
rag.creature={vel:()=>[0,0,0],bones:()=>[{a:[0,0,0],b:[0,y,0],rot:[0,0,0,1]}]};
for(let i=0;i<150;i++){ y+=.01; rag.step(1/60); }
assert(!rag.settled);
for(let i=0;i<150;i++) rag.step(1/60);
assert(rag.settled && disposed===1);
console.log("Passed 10/60/120 Hz, directional and localized hits, contact, distant shadows, recovery and whole-body sleep.");
