/* A bad frame time or a hole in the ground data must never poison a fallen body. Headless.
   node --import ./tests/lib/ts-resolve.mjs tests/villager-fall-dt-guards.mjs */
import assert from "node:assert/strict";
import * as THREE from "three";
import { Ragdoll, corpseHits } from "../src/features/creatures/villagerFall.ts";

// The falls start with a little random spin: pin it so two bodies can be compared exactly.
let seed = 1;
Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

function body(direction = [1, 0], power = 1) {
  seed = 1;
  const root = new THREE.Group(), material = new THREE.MeshBasicMaterial();
  const add = (parent, name, size, at, drop = 0) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(...at);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.y = drop;
    pivot.add(mesh);
    parent.add(pivot);
  };
  add(root, "body", [.5, .75, .3], [0, 1.1, 0]);
  add(root, "head", [.5, .6, .5], [0, 1.5, 0], .3);
  add(root, "left leg", [.25, .75, .25], [.13, .75, 0], -.375);
  add(root, "right leg", [.25, .75, .25], [-.13, .75, 0], -.375);
  return { root, doll: new Ragdoll(root, direction, "body", power) };
}

function healthy({ root, doll }, label) {
  root.updateWorldMatrix(true, true);
  root.traverse(node => assert(node.matrixWorld.elements.every(Number.isFinite), `${label}: ${node.name || "root"} matrix`));
  assert(root.position.toArray().every(Number.isFinite), `${label}: root.position`);
  for (const key of ["angle", "speed", "height", "vy", "elapsed", "carry", "burnCarry", "fallSpeed", "rolled", "rollingNow"])
    assert(Number.isFinite(doll[key]), `${label}: ${key} = ${doll[key]}`);
  assert(doll.fallY === undefined || Number.isFinite(doll.fallY), `${label}: fallY`);
  for (const key of ["axis", "tumble", "drift", "spin"]) assert(doll[key].toArray().every(Number.isFinite), `${label}: ${key}`);
  for (const { bend, speed } of doll.joints) assert([...bend, ...speed].every(Number.isFinite), `${label}: joint`);
}
const snapshot = ({ root }) => {
  const out = [];
  root.updateWorldMatrix(true, true);
  root.traverse(node => out.push(...node.matrixWorld.elements));
  return out;
};
const same = (a, b, label) => a.forEach((v, i) => assert(Math.abs(v - b[i]) < 1e-9, `${label}: ${v} vs ${b[i]}`));

const flat = () => 0, ledge = x => x > .3 ? -6 : 0, sea = () => -3;
const run = (b, frames, terrain, water, dt = 1 / 60) => { for (let i = 0; i < frames; i++) b.doll.pose(dt, 0, 0, terrain, water); };

// Bad frame times: from the first frame, in mid fall, over an edge, and with the body alight.
for (const bad of [NaN, -Infinity, Infinity, -1, 10])
  for (const [where, terrain] of [["no terrain", undefined], ["flat", flat], ["ledge", ledge]])
    for (const alight of [false, true]) {
      const label = `dt ${bad}, ${where}${alight ? ", alight" : ""}`, b = body();
      if (alight) b.doll.touchFlame("torso");
      for (let i = 0; i < 180; i++) {
        b.doll.pose(i % 7 === 0 ? bad : 1 / 60, 0, 0, terrain, sea);
        healthy(b, label);
      }
      if (alight) assert(Number.isFinite(b.doll.burn.t) && Number.isFinite(b.doll.burn.hp), label);
    }

// A frame that takes no time changes nothing: the body holds still, and has the same fall afterwards.
for (const bad of [NaN, -Infinity, -1, 0]) {
  const a = body(), b = body();
  run(a, 75, ledge, sea);
  run(b, 75, ledge, sea);
  assert(b.doll.fallY !== undefined && b.doll.rolled > .1, "the body is rolling off the ledge");
  const spot = b.root.position.toArray(), turn = b.root.quaternion.clone();
  b.doll.pose(bad, 0, 0, ledge, sea);
  same(b.root.position.toArray(), spot, `held place at dt ${bad}`);
  // It shows the turn the last step already worked out: one frame's worth, never a snap back upright.
  assert(b.root.quaternion.angleTo(turn) < 9 / 60 + 1e-6, `held turn at dt ${bad}`);
  const held = snapshot(b);
  b.doll.pose(bad, 0, 0, ledge, sea);
  same(snapshot(b), held, `held pose at dt ${bad}`);
  run(a, 60, ledge, sea);
  run(b, 60, ledge, sea);
  same(snapshot(b), snapshot(a), `fall after dt ${bad}`);
}

// A long frame counts as .1 s.
{
  const a = body(), b = body();
  run(a, 40, ledge, sea, 10);
  run(b, 40, ledge, sea, .1);
  same(snapshot(a), snapshot(b), "dt 10 is capped");
}

// Bad ground reads as a hole (ground - 32), bad water as no water.
const outcome = (terrain, water) => {
  const b = body();
  for (let i = 0; i < 240; i++) { b.doll.pose(1 / 60, 0, 0, terrain, water); healthy(b, "bad samples"); }
  return snapshot(b);
};
for (const bad of [NaN, Infinity, -Infinity]) {
  same(outcome(() => bad), outcome(() => null), `terrain ${bad}`);
  same(outcome(x => x > .3 ? bad : 0), outcome(x => x > .3 ? null : 0), `half terrain ${bad}`);
  same(outcome(ledge, () => bad), outcome(ledge, () => null), `water ${bad}`);
}
{
  const b = body();
  run(b, 600, () => NaN);
  healthy(b, "bottom of the hole");
  assert(b.root.position.y < -20 && b.root.position.y > -34, `comes to rest at the fallback floor: ${b.root.position.y}`);
}

// Bad values from outside (a hit, a direction) are dropped by the next step.
{
  const b = body([NaN, NaN]);
  run(b, 60, flat);
  healthy(b, "NaN direction");
  corpseHits.get(b.root)(new THREE.Vector3(NaN, 0, 0), NaN, b.root);
  run(b, 60, flat);
  healthy(b, "NaN kick");
}

// The burn clock: bad times are refused, good ones still count.
{
  const { doll } = body();
  doll.touchFlame("torso");
  for (const bad of [NaN, Infinity, -Infinity, -1, 0]) doll.stepBurn(bad);
  assert.equal(doll.burn.t, 0);
  doll.burnCarry = NaN;
  for (let i = 0; i < 60; i++) doll.stepBurn(1 / 60);
  assert(Math.abs(doll.burn.t - 1) < .051, `burn clock ${doll.burn.t}`);
}
console.log("Passed: bad frame times, held pose, long frame cap, bad ground and water, bad hits, burn clock.");
