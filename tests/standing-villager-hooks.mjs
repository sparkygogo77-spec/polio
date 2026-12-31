import { STAY_DEAD, Standins } from "../src/features/creatures/standins.ts";
// Covers: src/features/creatures/ragdoll.ts (StandingVillager), src/features/models/stage/life.ts (wiring)
// WIRE_STANDING_VILLAGER_BURN — J, 20 Dec: "the fire depending on where it touches its body he will slowly catch on fire
// and singe depending on where he was first burnt but its not a big window"; "make them react to pain with certain
// accurate movements". No server, no browser:
//   node --experimental-transform-types --import ./tests/lib/ts-resolve.mjs tests/standing-villager-hooks.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Scene } from "three";
import { StandingVillager, burnZoneOf, hitZoneOf, isVillagerName, standingVillager } from "../src/features/creatures/ragdoll.ts";
import { corpseHits } from "../src/features/creatures/villagerFall.ts";
import { BURN_ZONES, burningZones } from "../src/features/play/villagerBurn.ts";

const box = new BoxGeometry(.2, .2, .2);
function villager() {
  const scene = new Scene(), root = new Group();
  root.name = "villager";
  scene.add(root);
  const torso = new Mesh(box, new MeshStandardMaterial({ color: 0x6b4f2a }));
  torso.name = "body"; torso.position.y = 1;
  root.add(torso);
  const joints = {};
  for (const [name, x, y] of [["head", 0, 1.5], ["arms", 0, 1.2], ["left leg", .1, .6], ["right leg", -.1, .6]]) {
    const joint = new Group();
    joint.name = name; joint.position.set(x, y, 0);
    const part = new Mesh(box, new MeshStandardMaterial({ color: 0xc89a78 }));
    part.position.y = -.1;
    joint.add(part);
    root.add(joint);
    joints[name] = { joint, part };
  }
  scene.updateMatrixWorld(true);
  return { scene, root, torso, joints };
}
const frames = (v, n, contacts) => { for (let i = 0; i < n; i++) { contacts?.(v); v.step(1 / 60); } };

test("a standing body is never registered as a corpse (an existing kick is kept)", () => {
  const { root } = villager();
  new StandingVillager(root);
  assert.ok(!corpseHits.has(root));
  const kick = () => {};
  const other = villager().root;
  corpseHits.set(other, kick);
  new StandingVillager(other);
  assert.equal(corpseHits.get(other), kick);
  assert.equal(standingVillager(root), standingVillager(root));
});

test("part names map to the right burn and hit zones", () => {
  assert.equal(burnZoneOf("Head"), "head");
  assert.equal(burnZoneOf("left leg"), "leftLeg");
  assert.equal(burnZoneOf("RightArm"), "rightArm");
  assert.equal(burnZoneOf("arms", .2), "leftArm");
  assert.equal(burnZoneOf("robe"), "torso");
  assert.equal(hitZoneOf("head"), "head");
  assert.equal(hitZoneOf("right leg"), "legs");
  assert.equal(hitZoneOf("belly"), "stomach");
  assert.equal(hitZoneOf("body"), "chest");
  assert.ok(isVillagerName("Chud the villager") && !isVillagerName("zombie"));
});

test("fire starts on the touched zone; one splash inside the ~2.2 s window puts it out but the singe stays", () => {
  for (const zone of BURN_ZONES) {
    const { root } = villager();
    const v = new StandingVillager(root);
    assert.equal(v.burn, undefined);
    v.touchFlame(zone);
    assert.equal(v.burn.origin, zone);
    assert.deepEqual(burningZones(v.burn), [zone]);
    frames(v, 129);
    const s = v.step(1 / 60);
    assert.equal(s.saveLeft, .05, `${zone}: window nearly gone`);
    assert.equal(s.origin, zone);
    assert.ok(v.extinguish("water"));
    assert.deepEqual(burningZones(v.burn), []);
    assert.ok(v.burn.zones[zone].char > 0);
  }
});

test("held wall heat on a leg ignites there, spreads to the torso, panics it and a late splash is not enough", () => {
  const { root } = villager();
  const v = new StandingVillager(root);
  frames(v, 60, (x) => x.contact("leftLeg", "burning_wall"));
  assert.ok(v.burn);
  assert.equal(v.burn.origin, "leftLeg");
  frames(v, 140);
  const s = v.step(1 / 60);
  assert.deepEqual(v.burn.ignitionOrder.slice(0, 2), ["leftLeg", "torso"]);
  assert.equal(s.ai, "panic_sprint");
  assert.ok(s.armFlail && s.speedMul > 1);
  assert.ok(s.hp < 20);
  assert.equal(v.extinguish("water"), false);
});

test("singes darken only the burnt zone's own copy of its material and dispose puts the originals back", () => {
  const { root, torso, joints } = villager();
  const v = new StandingVillager(root);
  const legMat = joints["left leg"].part.material, headMat = joints.head.part.material;
  v.touchFlame("leftLeg");
  frames(v, 90);
  const now = joints["left leg"].part.material;
  assert.notEqual(now, legMat, "leg got its own material");
  assert.ok(now.color.r < legMat.color.r, "leg darkened");
  assert.ok(now.emissive.r > 0, "leg glows while alight");
  assert.equal(joints.head.part.material, headMat, "head untouched");
  assert.ok(torso.material);
  v.dispose();
  assert.equal(joints["left leg"].part.material, legMat);
});

test("shots play the momentum sim's pain pose on the right joints and throw only blood and bone", () => {
  const cases = [
    ["head", "head_snap", "head", "z"],
    ["chest", "shoulder_spin", "arms", "y"],
    ["stomach", "gut_fold", "head", "x"],
    ["legs", "leg_buckle", null, "x"],
  ];
  for (const [zone, pose, joint, axis] of cases) {
    const { root, joints } = villager();
    const v = new StandingVillager(root);
    const hit = v.hit("9mm", zone, { x: 1, z: 0 });
    assert.equal(hit.pose, pose);
    assert.deepEqual(hit.events, zone === "stomach" ? ["blood"] : ["blood", "bone"]);
    assert.ok(hit.events.every((e) => e === "blood" || e === "bone"), "no organs");
    v.step(1 / 30);
    const node = joint ? joints[joint].joint : (v.offsetOf(joints["left leg"].joint) ? joints["left leg"].joint : joints["right leg"].joint);
    const off = v.offsetOf(node);
    assert.ok(off && Math.abs(off[axis]) > .05, `${pose} moves ${node.name}.${axis}`);
    const splats = v.splatCount();
    assert.equal(splats.blood, 12);
    assert.equal(splats.bone, zone === "stomach" ? 0 : 4);
  }
  const { root } = villager();
  const big = new StandingVillager(root).hit(".338_awm", "chest", { x: 1, z: 0 });
  assert.equal(big.pose, "backward_launch");
});

test("the flinch snaps then recovers, and never builds up on a joint no clip drives", () => {
  const { root, joints } = villager();
  const v = new StandingVillager(root);
  const home = joints.head.joint.quaternion.clone();
  for (let i = 0; i < 5; i++) v.hit("5.56", "head", { x: 0, z: 1 });
  frames(v, 4);
  assert.ok(joints.head.joint.quaternion.angleTo(home) > .2, "head snapped");
  frames(v, 120);
  assert.ok(joints.head.joint.quaternion.angleTo(home) < 1e-6, "head back home");
  assert.equal(v.offsetOf(joints.head.joint), null);
  // Blood lands and pools, then is gone.
  frames(v, 240);
  assert.deepEqual(v.splatCount(), { blood: 0, bone: 0 });
});

test("a clip re-posing the joint each frame keeps the clip's pose as the base", () => {
  const { root, joints } = villager();
  const v = new StandingVillager(root);
  const clip = new Quaternion().setFromAxisAngle({ x: 1, y: 0, z: 0, isVector3: true }, .4);
  v.hit("9mm", "head", { x: 1, z: 0 });
  for (let i = 0; i < 100; i++) { joints.head.joint.quaternion.copy(clip); v.step(1 / 60); }
  assert.ok(joints.head.joint.quaternion.angleTo(clip) < 1e-3);
});

test("life.ts feeds standing villagers into the hooks and keeps the Wave 14 shadow fix", () => {
  const life = readFileSync(new URL("../src/features/models/stage/life.ts", import.meta.url), "utf8");
  assert.match(life, /from "@\/features\/creatures\/ragdoll"/);
  assert.match(life, /villagerBlow\.call\(this, "main", blow\); return this\.hurtMain/);
  assert.match(life, /villagerBlow\.call\(this, id, blow\); return g\.hurt/);
  assert.match(life, /V\.step\(dt/);
  assert.match(life, /burnNow\?\.speedMul/);
  assert.match(life, /export function villagerFire\(/);
  assert.match(life, /export function villagerDouse\(/);
  assert.match(life, /export function villagerShot\(/);
  const playFn = life.slice(life.indexOf("export function play("), life.indexOf("export function timelineStage("));
  assert.match(playFn, /castCharacterShadows\(gltf\.scene\)/);
  const diff = execSync("git diff --name-only HEAD -- src/features/creatures/villagerFall.ts", { encoding: "utf8" }).trim();
  assert.equal(diff, "", "villagerFall.ts untouched");
});

test("placed villagers share the six limb hooks, damage, recoil and cleanup", () => {
  const here = { x: 0, z: 0 };
  for (const zone of BURN_ZONES) {
    const pack = new Standins(["villager", "creeper"].map(kind => ({ kind, ...here })), () => 0, () => false, () => true);
    const [actor, creeper] = pack.list;
    assert.equal(creeper.villager, undefined);
    const v = standingVillager(actor.root);
    assert.equal(v, actor.villager);
    const tick = n => { while (n--) pack.step(1 / 60, here, [], here); };
    const meshes = [];
    actor.root.traverse(o => { if (o.isMesh) meshes.push(o); });
    const originals = meshes.map(m => m.material);
    assert.ok(pack.villagerFire(actor, zone));
    assert.equal(pack.villagerFire(creeper, zone), false);
    tick(30);
    const lit = meshes.filter(m => m.material.emissive.r > 0);
    assert.ok(lit.length);
    for (const part of lit) assert.equal(burnZoneOf(part.parent.name), zone);
    tick(99);
    assert.ok(pack.villagerDouse(actor));
    assert.ok(v.burn.zones[zone].char > 0);
    const hp = actor.hp;
    pack.hurt(actor, [1, 0], 1, 12, "head");
    tick(2);
    assert.equal(actor.hp, hp - 2);
    assert.ok(v.offsetOf(actor.reaction.head));
    assert.deepEqual(v.splatCount(), { blood: 12, bone: 4 });
    pack.dispose();
    assert.ok(meshes.every((m, i) => m.material === originals[i]));
  }
});

test("placed villager panics, misses the splash window and burns down even out of view", () => {
  const here = { x: 0, z: 0 };
  const pack = new Standins([{ kind: "villager", ...here }], () => 0, () => false, () => true);
  const [m] = pack.list, v = m.villager;
  v.touchFlame("leftLeg");
  for (let i = 0; i < 160; i++) pack.step(1 / 60, here, [], here);
  assert.equal(m.doing, "running from fire");
  assert.equal(v.extinguish("water"), false);
  assert.ok(m.hp < 20);
  for (let i = 0; i < 1200 && !m.doll; i++) pack.step(1 / 60, here, [], { x: 200, z: 0 });
  assert.ok(m.doll);
  // The dead stay down STAY_DEAD seconds (J, 23 Dec), then a fresh one stands there.
  for (let i = 0; i < 60 * (STAY_DEAD - 2); i++) pack.step(1 / 60, here, [], here);
  assert.ok(m.doll && m.down !== null && m.hp <= 0, "still down just before its time");
  for (let i = 0; i < 60 * 4; i++) pack.step(1 / 60, here, [], here);
  assert.equal(m.hp, 20);
  assert.equal(m.villager.burn, undefined);
  pack.dispose();
});
