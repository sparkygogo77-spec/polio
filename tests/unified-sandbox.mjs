// No server. node --import ./tests/lib/ts-resolve.mjs tests/unified-sandbox.mjs
// Covers: src/features/play, src/features/models/float, src/features/sandrounds/RoundUi.tsx, src/features/creatures/villagerFall.ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { BlockEdits } from "../src/features/play/blocks.ts";
import { yields } from "../src/features/play/craterSim.ts";
import { Ragdoll } from "../src/features/creatures/villagerFall.ts";
import { controls, powers, initialRing, exportRing, importRing } from "../src/features/play/ringLab.ts";
import { corps, ringIcon } from "../src/features/play/hotbar.ts";
import { workspaceMouse } from "../src/features/models/float/workspaceMouse.ts";

const source = file => readFileSync(new URL("../src/features/"+file,import.meta.url),"utf8");
test("one gun panel owns finish and hand controls",()=>{
  const bar=source("play/PlayBar.tsx");
  assert.equal(bar.split("<BallisticsPanel ").length,2);
  assert.ok(bar.includes("!s.gun && <HandPanel"));
  assert.ok(bar.includes("<GunFinish kit="));
  assert.ok(source("play/BallisticsPanel.tsx").includes('"Fire", "Ballistics", "Feel", "Tuning & Finish"'));
  assert.ok(source("sandrounds/RoundUi.tsx").includes("!held0 && tuneOpen"));
});
test("review tray removed",()=>assert.doesNotMatch(source("sandrounds/RoundUi.tsx"),/Review parts|data-review-parts/));

test("a heavy torso tips off the ledge, slows in water and sinks",()=>{
  const root=new THREE.Group();
  for(const [height,y] of [[1.25,1.2],[.55,.275]]){
    const part=new THREE.Mesh(new THREE.BoxGeometry(.45,height,.4));
    part.position.y=y;root.add(part);
  }
  const body=new Ragdoll(root,[1,0],"body",1);
  const land=x=>x>.58?-4:0;
  let tilted=false, wet=false, fastest=0, slow=false;
  for(let i=0;i<420;i++){
    const y=root.position.y;
    body.pose(1/60,land(root.position.x),0,land,x=>x>.58?-1:null);
    const speed=(y-root.position.y)*60;
    if(root.position.x>.05 && Math.abs(root.quaternion.z)>.72) tilted=true;
    if(root.position.y< -1){wet=true;if(speed>0 && speed<1) slow=true;}
    else fastest=Math.max(speed,fastest);
  }
  assert.ok(tilted && wet && slow && fastest>2, JSON.stringify({tilted,wet,slow,fastest,pos:root.position}));
  assert.ok(root.position.y < -1.5 && root.position.y >= -4);
});
test("all yields patch the live world and restore earlier edits",()=>{
  const base={solid:(_x,y)=>y<1,heightAt:()=>1,blockAt:()=>"stone"};
  const edits=new BlockEdits();
  edits.carveCells(base,[[25,0,0]]);
  const world=edits.world(base,()=>1), before=[...edits.own];
  for(const [radius,depth] of Object.values(yields)){
    assert.ok(edits.dropCrater(base,[0,0,0],{radius,depth,rim:true,layers:true,debris:12})>0);
    assert.equal(world.heightAt(.5,.5),1-depth);
    assert.equal(world.heightAt(radius+1,.5),1);
    assert.ok([...edits.own.values()].some(b=>b.kind==="scorch"));
    assert.equal(edits.drops.length,12);
    edits.resetTerrain();
    assert.equal(world.heightAt(.5,.5),1);
    assert.deepEqual([...edits.own],before);
    assert.equal(edits.drops.length,0);
  }
  edits.dispose();
});
test("profile and luminous emblem round trips",()=>{
  assert.equal(Object.keys(corps).length,9);
  assert.equal(powers.length,8);
  assert.equal(Object.keys(controls).length,7);
  for (const [name,colour] of Object.entries(corps)) for(const power of powers){
    const r={...initialRing,corps:name,power,glow:140,pulse:115,opacity:60,cooldown:1.25,flight:155};
    const profile=exportRing(r,{lab:{notes:{test:"keep"}}});
    assert.equal(profile.lab.notes.test,"keep");
    assert.equal(profile.lab.constructOpacity,"P60");
    assert.equal(profile.lab.powerTune[power.toLowerCase()+".glow"],140);
    assert.deepEqual(importRing(JSON.parse(JSON.stringify(profile))),r);
    assert.deepEqual(ringIcon({label:name,id:"ring"}),{emblem:"lantern",emissive:colour,pulse:true});
  }
  assert.throws(()=>importRing({lab:{powerTune:{"blast.glow":-1}}}));
});
test("workspace gestures",()=>{
  assert.equal(workspaceMouse(2,true,20),"pan");
  assert.equal(workspaceMouse(0,true,2),"tune");
  assert.equal(workspaceMouse(0,false,25),"orbit");
  assert.equal(workspaceMouse(0,true,25),"orbit");
});

import { registerHooks } from "node:module";
import { act, createElement } from "react";
import { JSDOM } from "jsdom";

test("mounted hotbar shows only the unified gun tabs, crater and ring controls", async () => {
  registerHooks({resolve(spec,ctx,next){
    if(spec==="./InventoryOverlay") return {url:"data:text/javascript,export const Inventory=()=>null,ItemIcon=()=>null",shortCircuit:true};
    if(spec.endsWith(".css")) return {url:"data:text/javascript,export default {}",shortCircuit:true};
    if(spec==="@site") spec=new URL("../site.config.ts",import.meta.url).href;
    if(spec.startsWith("next/")) spec+=".js";
    return next(spec,ctx);
  }});
  const {PlayHotbar}=await import("../src/features/play/PlayBar.tsx");
  const {window}=new JSDOM("<div id='host'></div>",{url:"http://localhost",pretendToBeVisual:true});
  for(const name of ["document","HTMLElement","HTMLFormElement","HTMLInputElement","Element","Node",
    "MutationObserver","CustomEvent","Event","getComputedStyle","requestAnimationFrame","cancelAnimationFrame"])
    globalThis[name]=window[name];
  Object.assign(globalThis,{window,IS_REACT_ACT_ENVIRONMENT:true,ResizeObserver:class {observe(){} disconnect(){}}});
  Object.defineProperty(globalThis,"localStorage",{value:window.localStorage,configurable:true});
  const {createRoot}=await import("react-dom/client");
  const host=document.querySelector("#host"), root=createRoot(host);
  const item={kind:"gun",id:"test",label:"1911"};
  const kit={holdsGun:()=>true,itemNow:()=>({url:"test",root:null}),gun:{
    gunId:()=>item.id,gunName:()=>item.label,info:()=>({clips:[]}),state:{w:{rpm_max:600,damage:40},len:{}}
  }};
  const stage={playKit:()=>kit};
  try {
    await act(()=>root.render(createElement(PlayHotbar,{host,stage:()=>stage,read:()=>({item,slots:[item],selected:0}),press(){}})));
    await act(()=>new Promise(resolve=>window.requestAnimationFrame(resolve)));
    const click=async label=>{
      const button=[...host.querySelectorAll("button")].find(b=>b.textContent.endsWith(label));
      assert.ok(button,label+" missing");
      await act(()=>button.click());
    };
    for(const name of ["Ballistics","Feel","Fire","Tuning & Finish"]){
      await click(name);
      assert.equal(host.querySelectorAll("[data-ballistics],[data-hand-panel],[data-gun-tune]").length,1);
    }
    assert.ok(host.querySelector('[aria-label="Materials"]'));
    assert.ok(host.querySelectorAll("[data-hand-knob]").length>=9);
    await click("Crater");
    assert.match(host.textContent,/Drop Crater/);
    await click("Ring");
    assert.equal(host.querySelectorAll('[data-physics-panel="Ring"] [role="slider"]').length,7);
  } finally {await act(()=>root.unmount());window.close();}
});
