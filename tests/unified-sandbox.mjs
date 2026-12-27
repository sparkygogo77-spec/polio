// No server. node --import ./tests/lib/ts-resolve.mjs tests/unified-sandbox.mjs
// Covers: src/features/play, src/features/models/float, src/features/sandrounds/RoundUi.tsx, src/features/creatures/villagerFall.ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import * as THREE from "three";
import { BlockEdits } from "../src/features/play/blocks.ts";
import { yields } from "../src/features/play/craterSim.ts";
import { Ragdoll } from "../src/features/creatures/villagerFall.ts";
import { controls, powers, initialRing, exportRing, importRing } from "../src/features/play/ringLab.ts";
import { corps, ringIcon } from "../src/features/play/hotbar.ts";
import { workspaceMouse } from "../src/features/models/float/workspaceMouse.ts";

const source = file => readFileSync(new URL("../src/features/"+file,import.meta.url),"utf8");
/* 26 Dec 2026: this read PlayBar, BallisticsPanel and RoundUi as text and wanted "!held0 && tuneOpen" in RoundUi. Gun settings
   replaced those panels (C129): with a gun in hand the Rounds panel steps aside by itself, so the drawn panels are checked. */
test("one gun panel owns finish and hand controls",async()=>{
  registerHooks({resolve:(spec,ctx,next)=>next(spec==="@site"?new URL("../site.config.ts",import.meta.url).href:/^next\/[\w-]+$/.test(spec)?spec+".js":spec,ctx)});
  const {createElement}=await import("react"), {renderToStaticMarkup}=await import("react-dom/server");
  const {GunSettingsBody}=await import("../src/features/play/gunSettings/GunSettingsBody.tsx");
  const {GunTune}=await import("../src/features/models/held/GunTune.tsx");
  const {useGunSettings}=await import("../src/features/play/gunSettings/store.ts");
  const {SniperAds}=await import("../src/features/play/SniperAdsPanel.tsx");
  const root=new THREE.Group();
  const kit={itemNow:()=>({url:"x.glb",name:"M4",root}),lookOver:null,gun:{ads:new SniperAds(),gunName:()=>"M4",gunId:()=>"x.glb",
    info:()=>({clips:[],locked:false}),state:{w:{damage:40,rpm_max:630},len:{g_fire:.1}}}};
  const html=renderToStaticMarkup(createElement(GunSettingsBody,{url:"x.glb",name:"M4",kit,group:"size",setGroup(){},query:"",setQuery(){}}));
  for(const id of ["finish","handX","handY","handZ","mode","bulletMm","kickScale","oneHand"])
    assert.equal(html.split(`data-gun-setting="${id}"`).length,2,`${id} is there once`);
  /* the store as the server render reads it: its first state */
  const first=useGunSettings.getInitialState(), rounds=()=>renderToStaticMarkup(createElement(GunTune,{url:"x.glb",name:"M4"}));
  assert.ok(rounds().includes("data-gun-tune"),"no gun in hand: the Rounds panel shows");
  first.live=true;
  try{assert.equal(rounds(),"","a gun in hand: only Gun settings shows");}finally{first.live=false;}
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
    assert.equal(host.querySelectorAll('[data-physics-panel="Ring"] [role="slider"]').length,9);
    assert.equal(host.querySelectorAll('[data-landing-crush] [role="slider"]').length,2);
  } finally {await act(()=>root.unmount());window.close();}
});
