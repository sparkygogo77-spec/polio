import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Wounds } from "../src/features/play/wounds.ts";
import { roundOf } from "../src/features/play/woundRules.ts";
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
  wounds.dispose();
});
