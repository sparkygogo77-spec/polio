import assert from "node:assert/strict";
import * as THREE from "three";
import { Standins, STAY_DEAD } from "../src/features/creatures/standins.ts";
import { ImpactPose } from "../src/features/creatures/impactPose.ts";
import { shoulderCam } from "../src/features/play/charge.ts";

const noop = () => {};
globalThis.window ??= { addEventListener: noop, removeEventListener: noop };
globalThis.document ??= { pointerLockElement: null, exitPointerLock: noop };
const { Flyer } = await import("../src/features/models/fly.ts");
const f = new Flyer({addEventListener:noop,removeEventListener:noop},noop);
const camera = new THREE.PerspectiveCamera(), target = new THREE.Vector3(1,2,1);
camera.position.set(0,4,0);
f.begin(camera,target,"fly");
f.held = new Set(["ShiftLeft"]);
for(const play of [true,false]) {
  f.play = play;
  for(let i=0;i<100;i++) f.step(1/60,camera,target,()=>1,()=>null);
  /* the whole body is swept down to the ground, in Play and in the free camera (C114): it stops on it, a hair over at most, never in it */
  for (const over of [camera.position.y - 2.62, f.player.body.pos[1] - 1]) assert(over > -1e-9 && over < 1.2e-4, `${play}: ${over}`);
}
f.end();
for (const pitch of [-1.25,-0.4,0,0.45,1.25]) {
  const [a,b] = shoulderCam(4,1.25,pitch);
  const y = b[1]-a[1], z = b[2]-a[2];
  assert.equal(a[0],1.25);
  assert(Math.abs(Math.atan2(y,-z)-pitch-Math.atan2(-0.55,6.5))<1e-6);
}
for (const zone of ["limb","head","body"]) {
  const fast = new ImpactPose(), slow = new ImpactPose();
  for(const r of [fast,slow]) r.strike(zone,1,[1,0],0);
  for(let i=0;i<12;i++) fast.step(1/120);
  slow.step(0.1);
  for(const key of ["neck","bend","stagger"]) assert(Math.abs(fast[key]-slow[key])<1e-9);
  const {neck,bend,stagger} = fast;
  assert(zone==="head" ? Math.abs(neck)>0.2 : zone==="body" ? Math.abs(bend)>0.15 : stagger>0.25);
  fast.step(2); assert.equal(Math.abs(fast.neck)+Math.abs(fast.bend)+Math.abs(fast.stagger),0);
}
const pack = new Standins([{kind:"villager",x:0,z:0}],()=>0,()=>false,()=>true);
const m = pack.list[0], pos={x:0,z:0};
pack.hurt(m,[1,0],1,12,"limb"); pack.step(.1,pos,[],pos);
assert(m.reaction.legs[0].rotation.x>0 && m.reaction.legs[1].rotation.x<0);
pack.hurt(m,[-1,0],1,200,"body");
assert.equal(m.down,0);
for(let i=0;i<(STAY_DEAD-1)*10;i++) pack.step(.1,pos,[],pos);
assert(m.down!==null && m.hp<=0); // down for the whole of STAY_DEAD
for(let i=0;i<20;i++) pack.step(.1,pos,[],pos);
assert(m.down===null && m.hp===20 && Math.abs(m.reaction.head.rotation.z)===0);
console.log("Flight clearance, pitch tracking, joint response at 10/120 Hz, knockdown and recovery passed.");
