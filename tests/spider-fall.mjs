// No server. node --import ./tests/lib/ts-resolve.mjs tests/spider-fall.mjs
// Runs the live guest code on three installed spider rigs. Do not count absent assets as passes.
import assert from "node:assert/strict"
import * as THREE from "three"
import { homedir } from "node:os"
import { join } from "node:path"
import { loadGlb } from "./lib/glb-read.mjs"
import { existsSync } from "node:fs"
globalThis.self=globalThis
globalThis.window??={setTimeout,clearTimeout,addEventListener(){},removeEventListener(){},localStorage:{getItem:()=>null,setItem(){}}}
globalThis.localStorage??=window.localStorage
const LIB=join(homedir(),"Documents","LanternLive","creatures")
const G=await import("../src/features/creatures/guest.ts")
const tick=()=>new Promise(r=>setTimeout(r,1))
const guestOf = async (file, name, water, seed = 7) => {
  const gltf = await loadGlb(file);
  const g = new G.Guest(name, name, file.replace(/\\/g, "/"), gltf.scene, gltf.animations, true, 0, seed, water);
  g.mixer.update(0);
  new THREE.Scene().add(g.root);
  return g;
};


for(const file of ['astra95/spider_orb_fold.glb','spider/round-2/spider_r2_t1.glb','mobredo/mobredo_brood_spider_A.glb']){
 if(!existsSync(join(LIB,file))){console.log("SKIP missing",file);continue}
 const g=await guestOf(join(LIB,file),'spider',false)
 const ground=()=>0
 g.place(0,0,ground)
 const track=g.body
 let prev=track.getWorldQuaternion(new THREE.Quaternion()), turns=0,max=0
 function frame(){
  g.step(1/60,ground)
  g.root.updateMatrixWorld(true)
  let q=track.getWorldQuaternion(new THREE.Quaternion()),delta=prev.angleTo(q)
  turns+=delta/(2*Math.PI);max=Math.max(max,delta*60)
  prev=q
 }
 for(let j=0;j<1200;j++)frame()
 console.log(file,'living motion in 20s',turns.toFixed(2),'peak',max.toFixed(1))
 g.doScene('die');frame()
 for(let i=0;i<450&&g.stateNow().behave.ragdoll==='loading';i++){await tick();frame()}
 turns=0;max=0
 for(let j=0;j<960;j++)frame()
 assert.equal(g.stateNow().behave.ragdoll,"settled",file)
 assert(turns<1 && Number.isFinite(max),file+" spun during the fall")
 console.log(file,"settled",turns.toFixed(2),"equivalent turns of body motion")
 g.dispose()
}
