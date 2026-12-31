// No server. node --import ./tests/lib/ts-resolve.mjs tests/wound-rounds.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Wounds } from "../src/features/play/wounds.ts";
import { allowsHeadBurst, roundOf } from "../src/features/play/woundRules.ts";
import { simFor } from "../src/features/hub/hubData.ts";

test("the bundled animals use the ordinary creature worlds",()=>{
  for(const f of ["spider_orb","croc_r1_t1","mammoth_r3_t1","titanoboa_r1_t1","crab2_spidercrab"]) {
    const sim=simFor("https://polio-two.vercel.app/range/"+f+".glb");
    assert.ok(sim?.world);
    assert.equal(sim.world.water,f==="crab2_spidercrab");
  }
  assert.equal(simFor("https://polio-two.vercel.app/range/unknown.glb"),null);
});
function strike(gun, scale=1) {
  const root = new T.Group(), arm=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());
  arm.name="right_arm"; arm.scale.set(1,scale,1); root.add(arm);
  const prop=arm.clone();prop.visible=false;prop.position.y=80;root.add(prop);
  root.updateMatrixWorld(true);
  const dir=new T.Vector3(0,0,-1), ray=new T.Raycaster(new T.Vector3(0,0,3),dir);
  const hit=ray.intersectObject(arm)[0], wounds=new Wounds();
  const result=wounds.strike({id:"test",root,name:"villager"},hit,dir,roundOf(gun));
  return {root,arm,wounds,result};
}
test("one pistol hit follows a moving arm and ignores hidden props",()=>{
  const {root,arm,wounds,result}=strike("1911");
  assert.equal(result.zone,"limb");assert.equal(result.stopped,false);
  assert.equal(arm.children.length,1);
  arm.rotation.y=Math.PI/2; arm.position.x=2;root.updateMatrixWorld(true);
  assert.ok(arm.children[0].getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(2.5,0,0))<1e-5);
  wounds.dispose();assert.equal(arm.children.length,0);
});
test("a strong round leaves an exit on the rear face",()=>{
  const {arm,wounds}=strike("awm");
  assert.deepEqual(arm.children.map(h=>h.getWorldPosition(new T.Vector3()).z),[.5,-.5]);
  wounds.dispose();
});
test("a pistol dents a thick hide",()=>{
  const {arm,wounds,result}=strike("1911",8);
  assert.equal(result.stopped,true);assert.equal(arm.children.length,1);
  // The splatter, and the dent itself: four walls and a floor in one drawn shape, sunk into the hide.
  const hole=arm.children[0];
  assert.ok(hole instanceof T.Group);assert.equal(hole.children.length,2);
  const pit=hole.children[1].geometry;pit.computeBoundingBox();
  assert.equal(pit.attributes.position.count,5*24);
  assert.ok(pit.boundingBox.min.z<-.5 && hole.children[1].scale.z>0);
  wounds.dispose();
});
test("pistols and SMGs never burst heads while heavy shotguns and snipers can",()=>{
  assert.equal(allowsHeadBurst(roundOf("1911")), false);
  assert.equal(allowsHeadBurst(roundOf("mp40")), false);
  assert.equal(allowsHeadBurst(roundOf("thompson")), false);
  assert.equal(allowsHeadBurst(roundOf("olympia")), true);
  assert.equal(allowsHeadBurst(roundOf("awm")), true);
  assert.equal(allowsHeadBurst(roundOf("railgun")), true);
  const root = new T.Group(), head = new T.Mesh(new T.BoxGeometry(0.6,0.6,0.6), new T.MeshBasicMaterial());
  head.name = "zombie_head"; root.add(head); root.updateMatrixWorld(true);
  const dir = new T.Vector3(0,0,-1), hit = new T.Raycaster(new T.Vector3(0,0,3), dir).intersectObject(head)[0];
  const w = new Wounds();
  const pistolHit = w.strike({id:"z1",root,name:"zombie"}, hit, dir, roundOf("1911"));
  assert.equal(pistolHit.burst, false);
  assert.equal(head.visible, true);
  const sniperHit = w.strike({id:"z2",root,name:"zombie"}, hit, dir, roundOf("awm"));
  assert.equal(sniperHit.burst, true);
  assert.equal(head.visible, false);
  w.dispose();
});
test("heavy rounds chip mammoth tusks cleanly",()=>{
  const root = new T.Group(), tusk = new T.Mesh(new T.BoxGeometry(0.4,1.2,0.4), new T.MeshBasicMaterial());
  tusk.name = "mammoth_left_tusk"; root.add(tusk); root.updateMatrixWorld(true);
  const dir = new T.Vector3(0,0,-1), hit = new T.Raycaster(new T.Vector3(0,0,3), dir).intersectObject(tusk)[0];
  const w = new Wounds();
  const r = w.strike({id:"m1",root,name:"mammoth"}, hit, dir, roundOf("awm"));
  assert.equal(r.zone, "tusk");
  assert.ok(tusk.scale.y < 0.9);
  w.dispose();
});
