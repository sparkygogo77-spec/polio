// No server. node --import ./tests/lib/ts-resolve.mjs tests/gunview-3p.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { Group, Scene, PerspectiveCamera, Vector3 } from "three";
import { accumulateBoxDelta, boxBatch, boxNote } from "../src/features/models/held/boxDelta.ts";
import { gunFit, movesOf } from "../src/features/models/held/fit.ts";
import { gunArms } from "../src/features/models/held/hands.ts";
import { oneHanded, setOneHanded, reloadShakeOffset } from "../src/features/models/held/handling.ts";
import { idleBreathPose } from "../src/features/models/held/aimRules.ts";
import { HeldMan } from "../src/features/models/held/man.ts";
import { Follow } from "../src/features/models/held/item.ts";
import { GunPlay } from "../src/features/play/gun.ts";
import { Hotbar } from "../src/features/play/hotbar.ts";
import { computeThirdPersonSlidePose } from "../src/features/play/slidePose.ts";
import { NIGHT_MOB_SPAWN_EGGS as eggs, NightPack } from "../src/features/play/nightMobs.ts";

test("nine taps reset one deadline, cancel, floor, manual flush", t => {
  t.mock.timers.enable({apis:["setTimeout"]});
  const batch = boxBatch(8), notes = [], send = n => notes.push(boxNote(8,n));
  for (let i=1; i<=9; i++) {
    assert.equal(batch.add(1,send),i);
    t.mock.timers.tick(100);
  }
  t.mock.timers.tick(799);
  assert.deepEqual(notes,[]);
  t.mock.timers.tick(1);
  assert.deepEqual(notes,["Add 9 boxes of detail (8 \u2192 17 boxes). Keep the silhouette."]);
  batch.add(1,send);
  batch.add(-1,send);
  batch.flush();
  assert.equal(notes.length,1);
  assert.equal(accumulateBoxDelta(8,-7,-1),-7);
  batch.add(-1,send);
  batch.flush();
  t.mock.timers.tick(901);
  assert.equal(notes.length,2);
});

const box = (x,y,w,h) => ({min:[x,y,-.02], max:[x+w,y+h,.02]});
test("rifle hands stay ahead of stock and under handguard, 1H hides support", () => {
  const f = gunFit(box(0,0,.86,.26),{stock:box(0,.13,.25,.1),grip:box(.27,.02,.05,.1),
    trigger:box(.33,.11,.03,.03),receiver:box(.26,.12,.24,.1),handguard:box(.52,.14,.2,.06)});
  assert.ok(f.grip[0]>.27 && f.grip[0]<.32 && f.off[0]>.52 && f.off[1]<=.14);
  const arm = () => ({group:new Group(),reach(p){this.p=p;}});
  const right=arm(), left=arm();
  for (const single of [true,false]) {
    setOneHanded(single);
    assert.equal(oneHanded(),single);
    gunArms(right,left,new Group(),f,{now:p=>new Vector3(...p)},1,0);
    assert.deepEqual(right.p.toArray(),f.grip);
    assert.equal(left.group.visible,!single);
  }
  assert.ok(left.p.y < .14);
});

test("breathing changes continuously even at sub-frame intervals", () => {
  let y=idleBreathPose(0,0).y;
  for(let i=1;i<500;i++){
    const next=idleBreathPose(i/2000,0).y;
    assert.ok(next>y && next-y<.000006);
    y=next;
  }
});

test("ADS and clipless reload advance independently through seat and rack", () => {
  globalThis.ImageData = class {};
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
  const gun=new GunPlay(), ctx={dt:1/60,camera:new PerspectiveCamera(),scene:new Scene(),
    worldRoot:null,extraRoots:[],creatures:()=>[],heightAt:()=>0,moving:false,bob:{x:0,y:0},sway:[0,0]};
  const root=new Group(), mag=new Group(), bolt=new Group();
  mag.name="g_mag"; bolt.name="g_bolt"; root.add(mag,bolt);
  gun.follow=new Follow(root,()=>gun.playing);
  gun.show(true);
  const tick=n=>{for(let i=0;i<n;i++) gun.frame(ctx);};
  gun.aimDown(true);
  tick(40);
  gun.state.mag=1;
  assert.ok(gun.reload());
  tick(48);
  assert.ok(gun.aim>.99 && mag.position.y<-.1);
  const at=gun.state.t;
  gun.aimDown(false);
  tick(20);
  assert.ok(gun.aim<.1 && gun.state.t>at);
  gun.aimDown(true);
  tick(33);
  assert.ok(gun.aim>.99 && gun.state.busy() && bolt.position.x<-.02);
  assert.ok(Math.abs(reloadShakeOffset(.7,true).x)>.001);
  tick(30);
  assert.ok(!gun.state.busy() && gun.state.mag===gun.state.w.magazine);
  assert.ok(Math.abs(mag.position.y)+Math.abs(bolt.position.x)<1e-6);
  assert.ok(movesOf("gun",[]).some(m=>m.id==="reload" && m.for>1));
});

test("slide reclines, separates legs and tracks aim", () => {
  const pose=computeThirdPersonSlidePose(1,true);
  assert.ok(pose.recline*180/Math.PI>=28 && pose.recline*180/Math.PI<=34);
  assert.ok(pose.lead<-1 && pose.tuck>1 && pose.track===1 && pose.cant<0);
  assert.equal(computeThirdPersonSlidePose(1,false).track,0);
  assert.equal(computeThirdPersonSlidePose(0,true).drop,0);
});

test("skin bends at knee, keeps muzzle on aim and restores standing pose", () => {
  const man = new HeldMan(), root = new Group();
  const fit = gunFit(box(0,0,.82,.26),{});
  man.hold({root, kind:"gun",m:{gun:fit},shot:{now:"idle"},
    follow:{now:p=>new Vector3(...p),magOut:()=>null},dispose(){}});
  const frame = {dt:1/60, speed:4, aim:0, pitch:.19, slide:1};
  man.pose(frame);
  const knee = man.root.getObjectByName("slide knee");
  assert.ok(knee.visible && knee.rotation.x>2);
  const aim = new Vector3(1,0,0).transformDirection(root.matrixWorld);
  assert.ok(aim.distanceTo(new Vector3(0,Math.sin(.19),Math.cos(.19)))<1e-5);
  man.pose({...frame,slide:0});
  assert.ok(!knee.visible && man.body.upper.position.length()<1e-6);
  man.dispose();
});

test("new shelf item replaces selected slot only when full", () => {
  const bar=new Hotbar([]);
  const items=Array.from(bar.slots,(_,i)=>({kind:"gun",id:String(i),url:"gun"+i}));
  bar.syncShelf(items);
  bar.press(3);
  const fresh={kind:"gun",id:"new",url:"new"};
  bar.syncShelf([...items,fresh]);
  assert.equal(bar.held,fresh);
  assert.equal(bar.slots[2],items[2]);
});

test("eight distinct eggs spawn visible, damageable bodies in front", () => {
  assert.deepEqual(eggs.map(e=>e.name),"Skeleton Zombie Spider Creeper Enderman Phantom Witch Drowned".split(" "));
  assert.equal(new Set(eggs.map(e=>e.shell+e.spots)).size,8);
  const pack=new NightPack(),ctx={camera:new PerspectiveCamera(),eye:new Vector3(),scene:new Scene(),world:{heightAt:()=>2,solid:(x,y)=>y<2},dt:.016};
  pack.spawn(ctx,eggs);
  assert.equal(pack.targets.length,8);
  for(const mob of pack.targets){
    assert.ok(mob.alive() && mob.root.position.z<0 && mob.root.children.length);
    mob.hurt([1,0],100);
  }
  pack.step(ctx);
  assert.equal(ctx.scene.children.length,0);
});
