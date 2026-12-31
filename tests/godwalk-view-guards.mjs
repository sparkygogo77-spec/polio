// Bad frame times and block counts must not spoil the godwalk effects, idle embers cost no upload, and clear() clears all.
// Pure Node, no server, no canvas: node --import ./tests/lib/ts-resolve.mjs tests/godwalk-view-guards.mjs
// Covers: src/features/creatures/godwalk/view.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import { GodView } from "../src/features/creatures/godwalk/view.ts";
import { MOST } from "../src/features/creatures/godwalk/debris.ts";

const HAZE = 56, EMBERS = 260;
/** The view without its constructor, which paints block textures on a canvas. */
function makeView() {
  const v = Object.create(GodView.prototype), plain = () => new THREE.MeshBasicMaterial();
  const inst = n => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), plain(), n); m.setColorAt(0, new THREE.Color()); m.count = 0; return m; };
  v.group = new THREE.Group();
  v.born = new Float32Array(HAZE).fill(-99); v.nextHaze = 0; v.nextAsh = 0; v.clock = 0;
  v.ep = new Float32Array(EMBERS * 3).fill(-999); v.ev = new Float32Array(EMBERS * 4); v.nextEmber = 0;
  v.M = new THREE.Matrix4(); v.Q = new THREE.Quaternion(); v.E = new THREE.Euler();
  v.P = new THREE.Vector3(); v.S = new THREE.Vector3(); v.C = new THREE.Color();
  v.blocks = inst(MOST); v.ash = inst(8);
  v.haze = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } } }), HAZE);
  v.haze.geometry.setAttribute("born", new THREE.InstancedBufferAttribute(v.born, 1));
  v.M.makeScale(0, 0, 0); for (let i = 0; i < HAZE; i++) v.haze.setMatrixAt(i, v.M);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(v.ep, 3));
  v.embers = new THREE.Points(g, plain());
  return v;
}
/** Flying blocks, with room for more than the view can draw. */
function debris(n, moving = true) {
  const list = value => new Float32Array(MOST + 50).fill(value);
  return { n, moving, x: list(1), y: list(2), z: list(3), size: list(1), turn: list(.5), colour: new Uint32Array(MOST + 50).fill(0x336699) };
}
const none = debris(0, false);
const uploads = v => v.embers.geometry.getAttribute("position").version;
const time = v => v.haze.material.uniforms.t.value;

// (a) A bad frame time moves nothing; the next good one carries on.
for (const dt of [NaN, Infinity, -Infinity, -1]) {
  const v = makeView();
  v.spark(5, 6, 7, 1); v.step(.05, none);
  const before = [v.clock, time(v), [...v.ep], [...v.ev], uploads(v)];
  v.step(dt, none);
  assert.deepEqual([v.clock, time(v), [...v.ep], [...v.ev], uploads(v)], before, `dt ${dt} changes nothing`);
  v.step(dt, debris(3));
  assert.equal(v.blocks.count, 3, `dt ${dt}: flying blocks are still drawn where they are`);
  const y = v.ep[1];
  v.step(.05, none);
  assert.ok(Math.abs(v.clock - .1) < 1e-9 && time(v) === v.clock && v.ep[1] > y, `a good frame after dt ${dt}`);
}

// (b) Embers are only sent to the graphics card while one is alive, plus the frame that hides it.
{
  const v = makeView(), idle = uploads(v);
  for (let i = 0; i < 10; i++) v.step(.05, none);
  assert.equal(uploads(v), idle, "no embers, no uploads");
  assert.ok(Math.abs(time(v) - .5) < 1e-9, "the haze clock still runs");
  v.spark(0, 0, 0, 1); v.step(.05, none);
  assert.equal(uploads(v), idle + 1);
  v.step(10, none);
  assert.equal(v.ep[1], -999, "a spent ember is put out of sight");
  assert.equal(uploads(v), idle + 2, "and that is uploaded");
  v.step(.05, none);
  assert.equal(uploads(v), idle + 2, "then quiet again");
}

// (c) The number of blocks drawn stays within what the mesh holds.
for (const [n, want] of [[MOST + 40, MOST], [MOST, MOST], [NaN, 0], [Infinity, 0], [-3, 0], [2.7, 2], [5, 5], [0, 0]]) {
  const v = makeView();
  v.blocks.count = 1;
  v.step(.05, debris(n));
  assert.equal(v.blocks.count, want, `n ${n}`);
  if (want) assert.equal(v.blocks.instanceMatrix.array[(want - 1) * 16 + 12], 1, `n ${n}: the last block is placed`);
}
// Resting blocks are not sent again, even when the count had to be cut down.
for (const n of [5, MOST + 40, NaN]) {
  const v = makeView();
  v.step(.05, debris(n));
  const sent = v.blocks.instanceMatrix.version;
  v.step(.05, debris(n, false));
  assert.equal(v.blocks.instanceMatrix.version, sent, `n ${n} at rest`);
}

// (d) clear() puts everything back to the start, and the view works again afterwards.
{
  const v = makeView();
  for (let i = 0; i < 70; i++) { v.warm(i, 1, 2, 3); v.spark(i, 1, 2, 1); v.ashAt(i, 1, 2); }
  v.step(.05, debris(4));
  const sent = [uploads(v), v.haze.instanceMatrix.version, v.haze.geometry.getAttribute("born").version];
  v.clear();
  assert.deepEqual([v.clock, time(v), v.nextEmber, v.nextHaze, v.nextAsh, v.ash.count, v.blocks.count], [0, 0, 0, 0, 0, 0, 0]);
  assert.ok(v.ep.every(n => n === -999) && v.ev.every(n => n === 0) && v.born.every(n => n === -99));
  const m = new THREE.Matrix4(), flat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < HAZE; i++) { v.haze.getMatrixAt(i, m); assert.deepEqual(m.elements, flat.elements, `haze sheet ${i}`); }
  const after = [uploads(v), v.haze.instanceMatrix.version, v.haze.geometry.getAttribute("born").version];
  after.forEach((n, i) => assert.ok(n > sent[i], "the cleared state is uploaded"));
  v.step(.05, none);
  assert.equal(uploads(v), after[0], "no ember survives");
  v.warm(1, 1, 1, 1); v.spark(1, 1, 1, 1);
  assert.ok(v.born[0] > 0 && v.ev[3] > 0, "the first slots are used again");
}

console.log("godwalk-view-guards: all passed");
