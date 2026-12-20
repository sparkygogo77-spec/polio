// No server. node --import ./tests/lib/ts-resolve.mjs tests/portal-reflect-sim.mjs
// Covers: src/features/play/portalReflect.ts, src/features/play/ModPhysicsPanel.tsx
import assert from "node:assert/strict";
import { Scene, Group, Vector3 as V } from "three";
import { PortalPair, transferVelocity, reflectProjectile, usePortalReflect, bindPortalReflect } from "../src/features/play/portalReflect.ts";

const near = (v, expected) => assert.ok(v.distanceTo(expected) < 1e-9, v.toArray() + " vs " + expected.toArray());
const wall = new V(0,0,2), floor = new V(0,3,0), incoming = new V(3,0,-4);
near(transferVelocity(incoming, wall, floor), new V(0,5,0));
near(transferVelocity(new V(), wall, floor), new V());
near(incoming, new V(3,0,-4));
const bounce = reflectProjectile(incoming, 40, wall);
assert.ok(bounce.reflected);
near(bounce.direction, new V(.6,0,.8));
near(bounce.velocity, new V(24,0,32));
assert.ok(bounce.sparks.length && bounce.sparks.every(s => s.color === 0x27ffa1 && s.impulse.dot(wall) > 0));
for (const d of [new V(0,0,1), new V(1,0,0)]) {
  const pass = reflectProjectile(d, 12, wall);
  assert.equal(pass.reflected, false);
  near(pass.velocity, d.clone().multiplyScalar(12));
  assert.equal(pass.sparks.length, 0);
}

const pair = new PortalPair();
pair.place("blue", {pos:new V(), normal:wall});
assert.equal(pair.cross(wall, new V(0,0,-30)), undefined);
pair.place("orange", {pos:new V(10,0,0), normal:floor});
near(pair.cross(wall, new V(0,0,-30)).velocity, new V(0,30,0));
near(pair.cross(new V(10,2,0), new V(0,-5,0)).velocity, new V(0,0,5));
assert.equal(pair.cross(new V(.7,1,2), new V(0,0,-5)), undefined);
assert.equal(pair.cross(new V(0,0,-2), wall), undefined);
near(new V(0,0,1).applyQuaternion(pair.rings.orange.quaternion), new V(0,1,0));
pair.dispose();

const scene = new Scene();
let frames = 0, pelletDir, aim = [0,0,-1], face = [0,0,1];
const previous = () => frames++;
const player = { mode:"walk", x:0,y:1.6,z:0,yaw:0,dir:()=>aim,onPhysicsFrame:previous,
  body:{pos:[0,0,0],vel:[0,0,0]} };
const shot = { at:new V(0,1,-1.5), dir:new V(0,0,1), speed:30 };
const pellet = (_,dir) => { pelletDir = dir; };
const kit = { gun:{pellet,cast:()=>null,tracer(){}}, doom:{shots:[shot]},
  edits:{ target:()=>({face,dist:face[1] ? 1.6 : 4}) } };
const guest = {root:new Group(), base:new V(0,0,-3),status:{}};
const stage = {scene,loop:{running:true},guests:[guest],playKit:()=>kit,oneWorld:()=>({}),groundAt:()=>0};
const binding = bindPortalReflect(stage, player);
assert.ok(binding.place());
player.x = 10;
aim = [0,-1,0]; face = [0,1,0];
assert.ok(binding.place());
assert.equal(usePortalReflect.getState().placements,2);
player.x = 0;
usePortalReflect.getState().setShieldReflectEnabled(true);
player.onPhysicsFrame(.03);
near(shot.dir, new V(0,0,-1));
assert.equal(shot.speed,30);
kit.gun.pellet(new V(0,1.6,0), new V(0,0,-1), {}, "test", 0,1,new V(), {velocity:300});
near(pelletDir, new V(0,1,0));
guest.base.z = -3.6;
player.body.pos[2] = player.z = -3.5;
player.body.vel[2] = -6;
player.onPhysicsFrame(.03);
assert.equal(guest.base.x,10);
assert.equal(player.x,10);
near(new V(...player.body.vel),new V(0,6,0));
assert.equal(frames,2);
const resources = [];
scene.traverse(o => {
  if (o.isMesh || o.isPoints) resources.push(o.geometry, o.material);
});
assert.ok(resources.length >= 20);
const disposed = new Set();
for (const r of resources) r.addEventListener("dispose", () => disposed.add(r));
binding.dispose();
assert.equal(disposed.size, resources.length);
assert.equal(scene.children.length,0);
assert.equal(player.onPhysicsFrame,previous);
assert.equal(kit.gun.pellet,pellet);
console.log("ok  linked portals, player, mob, pellets, shield reflection and disposal");
