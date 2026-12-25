/**
 * LIVE-40: the falling tree, the saw and the thrown axe (play/treePhysics.ts) take any frame time: none that is no number,
 * endless or backwards moves them, a long stall is caught up a quarter second at a time; and closing twice frees once.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/tree-physics-guards.mjs
 *
 * Covers: src/features/play/treePhysics.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { ChainsawKerf, FallingTreeSim, ThrownAxeSim, bindTreePhysics } from "../src/features/play/treePhysics.ts";

const V = THREE.Vector3, BAD = [NaN, Infinity, -Infinity, undefined, -0.05, -1e9, 0];
const trunk = () => [0, 1, 2, 3].map((y) => ({ at: new V(0, y, 0), leaf: y === 3 }));
const fall = () => new FallingTreeSim(trunk(), new V(), new V(1, 0, 0));

test("a falling tree: a bad frame time moves nothing, and it still falls after", () => {
  const t = fall(), was = [t.theta, t.omega];
  for (const dt of BAD) { assert.deepEqual(t.step(dt), [], `${dt}`); assert.deepEqual([t.theta, t.omega, t.landed], [...was, false], `${dt}`); }
  let chips = []; for (let i = 0; i < 400 && !t.landed; i++) chips = t.step(0.05);
  assert.equal(t.landed, true); assert.equal(t.theta, Math.PI / 2); assert.equal(chips.length, 3 * 6 + 4);
  assert.ok(chips.every((c) => [...c.pos.toArray(), ...c.vel.toArray()].every(Number.isFinite)));
});

test("a falling tree: a long stall is a quarter second, a usual frame is as before", () => {
  const a = fall(), b = fall(), c = fall(), d = fall(); a.step(1e12); b.step(0.25); assert.deepEqual([a.theta, a.omega], [b.theta, b.omega]); assert.equal(a.landed, false);
  c.step(0.05); for (let i = 0; i < 4; i++) d.step(0.0125); assert.ok(Math.abs(c.theta - d.theta) < 1e-12);
});

test("the saw: a bad frame time cuts nothing", () => {
  const k = new ChainsawKerf(2); k.cut(0.2); const was = k.progress; assert.ok(was > 0);
  for (const dt of BAD) { assert.equal(k.cut(dt), false, `${dt}`); assert.equal(k.progress, was, `${dt}`); }
  assert.equal(k.cut(5), true, "a long frame goes through"); assert.equal(k.progress, 1); assert.equal(k.cut(0.05), false);
});

test("the axe: a bad frame time moves nothing, out or on its way back", () => {
  const hand = new V(), a = new ThrownAxeSim(hand, new V(1, 0, 0)), all = () => [...a.pos.toArray(), ...a.vel.toArray(), a.spin, a.state];
  for (const back of [false, true]) {
    if (back) a.recall(hand); a.step(0.05, hand); const was = all();
    for (const dt of BAD) { a.step(dt, hand, () => 0); assert.deepEqual(all(), was, `${dt}`); }
  }
  for (let i = 0; i < 100; i++) a.step(0.05, hand); assert.equal(a.state, "caught");
});

test("the axe: stuck without having moved, its spin stays a number", () => {
  const hand = new V(), a = new ThrownAxeSim(hand, new V(1, 0, 0)); a.step(0.05, hand); const spin = a.spin; a.vel.set(0, 0, 0); a.gravity = 0;
  let asked; a.step(0.05, hand, (_, __, length) => { asked = length; return 0; });
  assert.equal(asked, 0); assert.equal(a.state, "embedded"); assert.equal(a.spin, spin); assert.ok(a.pos.toArray().every(Number.isFinite));
  const half = new ThrownAxeSim(hand, new V(1, 0, 0)), whole = new ThrownAxeSim(hand, new V(1, 0, 0)); whole.step(0.05, hand); half.step(0.05, hand, (_, __, length) => length / 2);
  assert.ok(Math.abs(half.spin - whole.spin / 2) < 1e-12, "half way there, half the turn");
});

/** The panel's own binding on a stand-in stage, over open ground. */
function open() {
  const scene = new THREE.Scene(), seen = { frames: 0, axe: [], freed: new Map() }, previous = () => { seen.frames++; };
  const stage = { scene, loop: { running: true }, wakeLoop() {}, playKit: () => ({ edits: { target: () => null } }), oneWorld: () => ({ heightAt: () => 0 }) };
  const player = { x: 0, y: 2, z: 5, yaw: 0, dir: () => [0, 0, -1], onPhysicsFrame: previous, body: { pos: [0, 0, 0] } };
  const panel = bindTreePhysics(stage, player, (out) => seen.axe.push(out)), run = (n, dt = 0.05) => { for (let i = 0; i < n; i++) player.onPhysicsFrame(dt); };
  const watch = () => { for (const m of scene.children) for (const x of [m, m.geometry, m.material]) if (!seen.freed.has(x)) { seen.freed.set(x, 0); x.addEventListener("dispose", () => seen.freed.set(x, seen.freed.get(x) + 1)); } };
  return { scene, stage, player, panel, run, seen, previous, watch };
}
const colours = (m) => m.instanceColor?.version ?? 0;

test("coloured boxes are sent to the card again when their colour is set", () => {
  const { scene, panel, run } = open(), tool = scene.children[0]; assert.equal(colours(tool), 3);
  panel.fell(); const [, wood, cut] = scene.children; assert.equal(colours(wood), wood.count);
  run(1); const one = colours(cut); assert.ok(one > 0); run(1); assert.equal(colours(cut), one + 1); panel.dispose();
});

test("bad frames in the middle of it all: the tree still falls, breaks up and is cleared away", () => {
  const { scene, panel, run, seen } = open(); panel.fell(); panel.throwOrRecall(); let n = 0, sent = 0;
  while (scene.children.length > 1 && n++ < 400) { run(1); for (const dt of BAD) { run(1, dt); sent++; } for (const m of scene.children) assert.ok([...m.quaternion.toArray(), ...m.position.toArray(), ...m.instanceMatrix.array].every(Number.isFinite)); }
  assert.equal(scene.children.length, 1, "only the axe is left"); assert.equal(seen.frames, n + sent, "what was there before still gets every frame"); panel.dispose();
});

test("closed with a tree and the axe out: all freed once, however often it is closed, and nothing starts again", () => {
  const { scene, stage, player, panel, run, seen, previous, watch } = open(); panel.fell(); panel.throwOrRecall(); run(3); watch();
  assert.equal(scene.children.length, 3); assert.equal(seen.freed.size, 5, "three meshes, one shape, one material");
  const late = player.onPhysicsFrame; panel.dispose(); panel.dispose(); panel.dispose();
  assert.deepEqual([...seen.freed.values()], [1, 1, 1, 1, 1]); assert.equal(scene.children.length, 0); assert.ok(player.onPhysicsFrame === previous);
  stage.isDirty = false; late(0.05); panel.fell(); panel.throwOrRecall(); late(0.05);
  assert.equal(scene.children.length, 0); assert.equal(stage.isDirty, false); assert.deepEqual(seen.axe, [true]);
});
