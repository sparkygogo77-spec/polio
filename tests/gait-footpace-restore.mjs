// Measuring a walk must leave the creature exactly as it stood, and bad clips or empty legs must not spoil the answer.
// Pure Node, no server: node --import ./tests/lib/ts-resolve.mjs tests/gait-footpace-restore.mjs
// Covers: src/features/creatures/gait.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import { footPace } from "../src/features/creatures/gait.ts";

const box = (name, x, y, z, size = .4) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size));
  m.name = name; m.position.set(x, y, z);
  return m;
};
/** Two legs under a turned body, standing in a pose the clip never visits. */
function creature() {
  const root = new THREE.Group(); root.name = "beast";
  root.position.set(3, 1, -2);
  const body = box("body", 0, 1.5, 0, 1); body.rotation.set(0, 3, 0); body.scale.set(1.1, .9, 1.3);
  root.add(body, box("leg_l", -.3, .33, .17), box("leg_r", .3, .41, -.23));
  root.children[2].quaternion.set(.1, .2, .3, .927).normalize();
  return root;
}
/** The left foot slides back 1 block on the ground in half a second, then lifts and comes forward: 2 blocks a second. */
function walk() {
  const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1, 0)).toArray();
  return new THREE.AnimationClip("walk", 1, [
    new THREE.VectorKeyframeTrack("leg_l.position", [0, .5, .75, 1], [-.3, .2, .5, -.3, .2, -.5, -.3, 1, 0, -.3, .2, .5]),
    new THREE.QuaternionKeyframeTrack("body.quaternion", [0, 1], [0, 0, 0, 1, ...spin]),
    new THREE.VectorKeyframeTrack("body.scale", [0, 1], [1, 1, 1, 2, 2, 2]),
    new THREE.VectorKeyframeTrack("beast.position", [0, 1], [0, 0, 0, 0, 0, 0]),
  ]);
}
const snap = root => {
  const out = [];
  root.updateMatrixWorld(true);
  root.traverse(o => out.push([o.name, o.position.toArray(), o.quaternion.toArray(), o.rotation.toArray(), o.scale.toArray(), o.matrixWorld.toArray()]));
  return out;
};
const still = (root, before, label) => assert.deepStrictEqual(snap(root), before, `${label}: every node is where it was`);

// The still leg would count as a planted foot that never moves, so the pace is read from one walking leg.
const oneLeg = () => { const r = creature(); r.children[2].name = "tail"; return r; };

// (a) The right pace, and nothing moved. Twice, since a leftover pose would change the second answer.
{
  const root = oneLeg(), before = snap(root), clip = walk();
  const pace = footPace(root, clip);
  assert.ok(Math.abs(pace - 2) < 1e-6, `2 blocks a second, got ${pace}`);
  still(root, before, "a walk");
  assert.equal(footPace(root, clip), pace);
  still(root, before, "a second walk");
}

// (b) A clip with no real length is refused.
for (const duration of [NaN, Infinity, -Infinity, 0, -1]) {
  const root = oneLeg(), before = snap(root), clip = walk();
  clip.duration = duration;
  assert.equal(footPace(root, clip), null, `duration ${duration}`);
  still(root, before, `duration ${duration}`);
}

// (c) A leg with no geometry in it is left out.
{
  const empty = () => { const m = new THREE.Mesh(new THREE.BufferGeometry()); m.name = "leg_empty"; return m; };
  const root = oneLeg(); root.add(empty());
  const before = snap(root);
  assert.equal(footPace(root, walk()), footPace(oneLeg(), walk()), "an empty leg changes nothing");
  still(root, before, "an empty leg");
  const bare = new THREE.Group(); bare.add(empty());
  assert.equal(footPace(bare, walk()), null, "only empty legs: nothing to read");
}
// A leg at a broken place gives no answer rather than a bad one.
{
  const root = oneLeg(); root.children[0].name = "leg_lost"; root.children[0].position.y = NaN;
  assert.equal(footPace(root, new THREE.AnimationClip("walk", 1, walk().tracks.slice(0, 1))), null);
}

// A minus nought stays one, in nodes the walk moves and nodes it leaves alone, however they were turned.
{
  const root = oneLeg(), minus = [-0, 0, 0, 1], place = [-0, 0, -0];
  const same = (got, want, label) => { assert.equal(got.length, want.length); want.forEach((v, i) => assert.ok(Object.is(got[i], v), `${label}[${i}]: ${Object.is(got[i], -0) ? "-0" : got[i]}`)); };
  const add = name => { const o = new THREE.Group(); o.name = name; root.add(o); return o; };
  const nodes = ["moved", "left"].map(add), turned = ["moved_by_angles", "left_by_angles"].map(add);
  for (const o of nodes) { o.position.set(...place); o.quaternion.set(...minus); }
  for (const o of turned) { o.position.set(...place); o.rotation.set(-0, .4, -0); }
  const clip = walk(), spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, 1, .2)).toArray();
  for (const name of ["moved", "moved_by_angles"]) clip.tracks.push(
    new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, [0, 1], [0, 0, 0, 1, ...spin]),
    new THREE.VectorKeyframeTrack(`${name}.position`, [0, 1], [1, 2, 3, 4, 5, 6]));
  const parts = o => [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.rotation.x, o.rotation.y, o.rotation.z, o.scale.x, o.scale.y, o.scale.z];
  const all = []; root.traverse(o => all.push([o, parts(o)]));
  const before = snap(root);
  assert.ok(footPace(root, clip) > 0);
  for (const o of nodes) { same(o.position.toArray(), place, `${o.name} position`); same(o.quaternion.toArray(), minus, `${o.name} quaternion`); }
  for (const [o, was] of all) same(parts(o), was, o.name);
  still(root, before, "minus noughts");
}

// Putting a turned node back fires no "I changed" call, so neither kind of turn is worked out again from the other.
{
  const root = oneLeg(), node = new THREE.Group(); node.name = "turned"; root.add(node);
  node.position.set(-0, 0, -0); node.scale.set(1, -0, 2); node.rotation.order = "YXZ"; node.quaternion.set(-0, 0, 0, 1);
  const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, 1, .2)).toArray(), clip = walk();
  clip.tracks.push(new THREE.QuaternionKeyframeTrack("turned.quaternion", [0, 1], [...spin, 0, 0, 0, 1]));
  const parts = () => ({
    position: node.position.toArray(), scale: node.scale.toArray(), quaternion: node.quaternion.toArray(),
    rotation: [node.rotation.x, node.rotation.y, node.rotation.z, node.rotation.order],
  });
  const was = parts();
  assert.ok(Object.is(node.quaternion.x, -0), "it starts at minus nought");
  let restoring = false, turnedByClip = 0;
  const late = [];
  for (const kind of ["quaternion", "rotation"]) {
    const real = node[kind]._onChangeCallback;
    node[kind]._onChange(() => { if (restoring) late.push(kind); else if (kind === "quaternion" && Math.abs(node.quaternion.x) > .01) turnedByClip++; real(); });
  }
  // The clip player is let go of last, right before the pose is put back.
  const letGo = THREE.AnimationMixer.prototype.uncacheRoot;
  THREE.AnimationMixer.prototype.uncacheRoot = function (r) { letGo.call(this, r); restoring = true; };
  try { assert.ok(footPace(root, clip) > 0); } finally { THREE.AnimationMixer.prototype.uncacheRoot = letGo; }
  assert.ok(restoring && turnedByClip > 0, "the clip really turned it, and it was put back");
  assert.deepEqual(late, [], "no change call while it is put back");
  assert.ok(Object.is(node.quaternion.x, -0), "quaternion.x is still minus nought");
  const now = parts();
  for (const key of Object.keys(was)) was[key].forEach((v, i) => assert.ok(Object.is(now[key][i], v), `${key}[${i}]`));
}

// Even a throw halfway through puts everything back.
{
  const root = oneLeg(), before = snap(root), leg = root.children[1], real = root.updateMatrixWorld;
  let calls = 0;
  root.updateMatrixWorld = function (force) { if (++calls === 5) throw new Error("halfway"); return real.call(this, force); };
  assert.throws(() => footPace(root, walk()), /halfway/);
  root.updateMatrixWorld = real;
  assert.ok(calls > 5, "the world matrices are refreshed after the throw");
  assert.equal(leg.name, "leg_l");
  still(root, before, "a throw");
}

console.log("gait-footpace-restore: all passed");
