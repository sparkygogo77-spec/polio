// node --import ./tests/lib/ts-resolve.mjs tests/skele-bones.mjs
// Covers: src/features/creatures/boneBreak.ts, src/features/creatures/ragdoll.ts, src/features/play/wounds.ts, src/features/play/woundRules.ts
import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import {
  createSkeleton, applySkeletonHit, applySkeletonImpact, boneClusters, boneIds, classifyMobKind,
  solveMobDeath, launchFragment, stepFragment, heavyThreshold, slamThreshold
} from "../src/features/creatures/boneBreak.ts";
import { Ragdoll } from "../src/features/creatures/ragdoll.ts";
import { corpseHits } from "../src/features/creatures/villagerFall.ts";
import { Wounds } from "../src/features/play/wounds.ts";
import { roundOf, madeOf, allowsHeadBurst, limbJointOf, matterOf } from "../src/features/play/woundRules.ts";

const cluster = (state, id) => boneClusters(state).find(c => c.includes(id));
const bullet = { impact: 1, weaponKind: "bullet", bulletMm: 9 };
const sword = { impact: 1, weaponKind: "sword" };
const forward = new T.Vector3(0,0,-1);
const flat = () => 0;
function box(root, name, x,y,z, w,h,d) {
  const m = new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial());
  m.position.set(x,y,z); m.name = name; root.add(m);
  return m;
}
function actor(name) {
  const scene = new T.Group(), root = new T.Group();
  root.name = name; scene.add(root);
  const chest = box(root,"chest",0,1,0,.6,.8,.3);
  const head = box(root,"head",0,1.65,0,.44,.5,.42);
  const arm = box(root,"arm_left",.4,1,0,.16,.76,.18);
  const leg = box(root,"leg_left",.2,.3,0,.2,.6,.2);
  root.updateMatrixWorld(true);
  return { scene, root, chest, head, arm, leg, id: name, name };
}
function ray(m,x,y) {
  const hit = new T.Raycaster(new T.Vector3(x,y,3),forward).intersectObject(m)[0];
  assert.ok(hit);
  return hit;
}
async function fall(a, options, floor = flat) {
  const r = await Ragdoll.start(a.id,a.root,a.root,[],floor,null,options);
  assert.equal(r.failed,"");
  return r;
}
function settle(r) {
  for (let i=0;i<1100 && !r.settled;i++) r.step(1/50);
  assert.equal(r.failed,"");
  assert.ok(r.settled);
}

test("9 mm breaks just one of six ribs, then the next intact rib on that side",()=>{
  const a = createSkeleton(), b = createSkeleton();
  assert.equal(boneIds.length,20);
  assert.ok(Object.values(a.bones).every(b=>b.hp>0 && b.jointStrength>0));
  const hit = applySkeletonHit(a,{...bullet,hitZone:"chest"});
  assert.deepEqual(hit.hits,["rib_l2"]);
  assert.equal(a.bones.rib_l2.hp,0);
  assert.equal(cluster(a,"pelvis").length,19);
  assert.equal(a.collapsed,false);
  assert.notEqual(applySkeletonHit(a,{...bullet,hitZone:"chest"}).id,"rib_l2");
  assert.equal(boneClusters(b).length,1);
  applySkeletonHit(b,{...bullet,hitZone:"rib_r3",impact:.25});
  assert.equal(boneClusters(b).length,1);
  applySkeletonHit(b,{...bullet,hitZone:"rib_r3",impact:.25});
  assert.deepEqual(cluster(b,"rib_r3"),["rib_r3"]);
});

test("jaw, skull and upper arm release exactly their distal subtrees",()=>{
  for (const [hitZone,expected] of [["jaw",["jaw"]],["skull",["skull","jaw"]],["arm_r_upper",["arm_r_upper","arm_r_lower"]]]) {
    const s = createSkeleton();
    applySkeletonHit(s,{...bullet,hitZone});
    assert.deepEqual(cluster(s,hitZone),expected);
  }
});

test("sword strength and hit location decide critical cuts, adjacent ribs and elbow vs shoulder",()=>{
  for (const zone of ["neck","head"]) {
    const s = createSkeleton();
    const h = applySkeletonHit(s,{...sword,hitZone:zone,impact:.5});
    assert.ok(h.critical);
    assert.ok(!cluster(s,"skull").includes("pelvis"));
    assert.equal(cluster(s,"skull").includes("neck"),zone==="neck");
  }
  for (const power of [1,1.8]) {
    const s = createSkeleton();
    const h = applySkeletonHit(s,{...sword,hitZone:"rib_r1",impact:power});
    assert.deepEqual(h.hits,power===1?["rib_r1","rib_r2"]:["rib_r1","rib_r2","rib_r3"]);
    assert.equal(cluster(s,"pelvis").length,20-h.hits.length);
  }
  const s = createSkeleton();
  applySkeletonHit(s,{...sword,hitZone:"forearm_left"});
  assert.deepEqual(cluster(s,"arm_l_lower"),["arm_l_lower"]);
  assert.ok(cluster(s,"arm_l_upper").includes("pelvis"));
  assert.equal(limbJointOf(["arm_l_lower"]),"elbow");
  assert.equal(limbJointOf(["leg_r_lower"]),"knee");
});

test("power threshold, heavy and blast leave intact clusters and send fragments tumbling, bouncing and sleeping",()=>{
  for (const hit of [{impact:heavyThreshold},{weaponKind:"heavy"},{weaponKind:"explosion"}]) {
    const s = createSkeleton();
    const result = applySkeletonHit(s,hit);
    assert.ok(s.collapsed && result.heavy && result.clusters.length>=12);
    assert.ok(cluster(s,"spine_lower").includes("pelvis"));
    assert.deepEqual(result.clusters.flat().sort(),[...boneIds].sort());
    const pieces = result.clusters.map((_,i)=>launchFragment([0,2,0],[0,0,1],i,6));
    const ground = f => .4+f.position[0]*.02;
    for (const p of pieces) {
      stepFragment(p,.1,ground);
      assert.ok(p.position[1]>2 && p.rotation.some(Boolean));
      stepFragment(p,4,ground);
      assert.ok(p.settled && p.bounces>=2);
      assert.equal(p.position[1],ground(p));
      assert.deepEqual(p.velocity,[0,0,0]);
    }
    assert.notDeepEqual(pieces[0].position,pieces[1].position);
  }
});

test("slow contact leaves joints alone, a wall or floor slam pops the skull and exposed ribs but keeps the lumbar joint",()=>{
  for (const normal of [[1,0,0],[0,1,0]]) {
    const s = createSkeleton();
    applySkeletonImpact(s,slamThreshold-.01,normal,"chest");
    assert.deepEqual(s,createSkeleton());
    applySkeletonImpact(s,13,normal,"chest");
    assert.ok(s.collapsed);
    assert.ok(!cluster(s,"skull").includes("neck"));
    assert.ok(!cluster(s,"arm_l_upper").includes("spine_upper"));
    assert.ok(cluster(s,"pelvis").includes("spine_lower"));
    assert.ok(cluster(s,"rib_l3").length===1);
  }
});

test("natural mob variants and dry materials, including boosted pistols and SMGs",()=>{
  for (const [kind,variants] of Object.entries({
    skeleton:["Skeleton","Wither Skeleton","Stray"], zombie:["Zombie","Husk","Drowned"],
    spider:["Spider","Cave Spider"], creeper:["Creeper"], enderman:["Enderman"],
    animal:["Wolf","Pig","Cow"], mammoth:["Mammoth"], golem:["Iron Golem"], villager:["Villager"], humanoid:["Humanoid"],
  })) for (const name of variants) {
    assert.equal(classifyMobKind(name),kind);
    if (["skeleton","zombie","golem"].includes(kind)) assert.equal(madeOf(name).blood,null);
    if (kind==="skeleton") {
      assert.deepEqual(matterOf("head",madeOf(name).stuff),["#e6e0cd","#cfc7ae"]);
      assert.equal(solveMobDeath(kind,"headshot").state.bones.skull.jointStrength,0);
    }
  }
  for (const gun of ["1911","magnum","MP40","Thompson","SMG"]) {
    const round = {...roundOf(gun),canBurstHead:true,force:20,bulletMm:20};
    assert.equal(allowsHeadBurst(round),false);
    assert.equal(solveMobDeath("zombie","headshot",round).burst,false);
  }
  assert.equal(solveMobDeath("zombie","headshot",{bulletMm:14,impact:5}).burst,true);
  assert.ok(solveMobDeath("zombie","clean").density>solveMobDeath("villager","clean").density);
});

test("live chest hit creates one ivory rib, then transfers once into a grounded, revivable death pile",async()=>{
  const a = actor("Stray"), w = new Wounds();
  a.scene.add(w.group);
  const result = w.strike(a,ray(a.chest,.15,1.12),forward,roundOf("1911"));
  assert.equal(result.burst,false);
  assert.equal(result.bones.id,"rib_l2");
  assert.equal(w.info().holes,0);
  assert.equal(w.group.children.filter(c=>c.name==="bone_cluster").length,1);
  assert.equal(a.head.visible,false);
  assert.ok(a.root.getObjectByName("skull").visible);
  const r = await fall(a,{},()=>.25);
  w.step(.016,flat);
  settle(r);
  const groups = w.group.children.filter(c=>c.name==="bone_cluster");
  assert.equal(groups.flatMap(g=>g.children).filter(m=>m.name==="rib_l2").length,1);
  for (const g of groups) {
    const low = new T.Box3().setFromObject(g).min.y;
    assert.ok(Math.abs(low-.25)<.001,`ground contact ${low}`);
  }
  corpseHits.get(a.root)(forward,2,a.chest);
  r.step(.05);
  assert.ok(!r.settled);
  r.undo(); w.dispose();
  assert.equal(a.root.children.length,4);
  assert.ok(a.chest.visible && a.head.visible && a.arm.visible);
});

test("a named skeleton keeps the surviving arm, scatters on impact and restores on disposal",()=>{
  const a = actor("Wither Skeleton"), w = new Wounds();
  a.arm.name = "arm_l_upper";
  const lower = box(a.root,"arm_l_lower",.4,.44,0,.16,.35,.16);
  a.root.updateMatrixWorld(true);
  w.strike(a,ray(lower,.4,.44),forward,roundOf("sword"));
  assert.ok(!lower.visible && a.arm.visible);
  w.impact(a,14,new T.Vector3(1,0,0));
  assert.ok(!a.arm.visible);
  for (let i=0;i<160;i++) w.step(1/40,flat);
  assert.equal(w.step(.02,flat),false);
  w.dispose();
  assert.ok(lower.visible && a.arm.visible);
});

test("spider rolls onto its back and folds legs, then restores the original pose",async()=>{
  const a = actor("Cave Spider"), r = await fall(a);
  r.step(.1);
  const initial = a.leg.rotation.z;
  settle(r);
  assert.ok(Math.abs(a.leg.rotation.z)>1.8 && initial!==a.leg.rotation.z);
  assert.ok(new T.Vector3(0,1,0).applyQuaternion(a.root.quaternion).y<-.99);
  r.undo();
  assert.ok(Math.abs(a.leg.rotation.z)<1e-8);
});

test("creeper swells and chars on fire or explosion, clean kill slumps and puffs",async()=>{
  for (const scenario of ["explosion","fire","headshot","clean"]) {
    const a = actor("creeper"), r = await fall(a,{scenario});
    const material = a.chest.material;
    r.step(.1);
    const burns = scenario==="explosion" || scenario==="fire";
    assert.equal(a.root.scale.y>1,burns);
    r.step(.1); r.step(.1);
    assert.ok(a.scene.getObjectByName(burns?"death_ash":"death_puff"));
    assert.equal(a.chest.material!==material,burns);
    settle(r);
    assert.equal(a.chest.visible,!burns);
    if (!burns) assert.ok(a.root.rotation.x>1);
    r.undo();
    assert.ok(a.chest.visible && a.chest.material===material);
    assert.equal(a.scene.children.length,1);
  }
});

test("heavy sideways falls, mammoth ground dust and iron arm separate from collapsing torso",async()=>{
  for (const name of ["cow","pig","wolf","mammoth","iron golem"]) {
    const a = actor(name), r = await fall(a,{hit:{direction:[-1,0,0]}});
    settle(r);
    assert.ok(a.root.rotation.z>1.5);
    const low = Math.min(...a.root.children.filter(m=>m.visible).map(m=>new T.Box3().setFromObject(m).min.y));
    assert.ok(Math.abs(low)<1e-5);
    if (name==="mammoth") assert.ok(a.scene.getObjectByName("death_dust"));
    if (name==="iron golem") {
      assert.ok(a.scene.getObjectByName("iron_arm") && !a.arm.visible);
      assert.ok(a.root.scale.y<.8);
    }
    r.undo(); assert.ok(a.arm.visible);
  }
});

test("world gravity, post-mortem kick and final Enderman scatter work on actual Rapier bodies",async()=>{
  for (const name of ["villager","zombie","enderman"]) {
    const a = actor(name);
    const r = await fall(a,{hit:{direction:[1,0,0]}});
    r.step(.04); assert.ok(a.head.visible);
    settle(r);
    if (name==="enderman") {
      assert.ok(a.scene.getObjectByName("death_violet") && !a.head.visible);
    } else {
      await corpseHits.get(a.root)(forward,1,a.arm);
      assert.equal(r.settled,false);
      settle(r);
    }
    r.undo();
    assert.ok(a.head.visible && !corpseHits.has(a.root));
  }
});
