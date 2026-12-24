/**
 * LIVE-37: the thing in your hand in Play (play/held.ts) is the one asked for last, however late an older load of the same
 * file comes in; closed, it takes nothing in hand any more; and a bad frame time moves nothing.
 * The real HeldPlay, hands and held models, with files that load when the test says so.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/held-play-race-dispose.mjs
 *
 * Covers: src/features/play/held.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/* the arms paint their skin on a page: this one draws nothing */
globalThis.ImageData ??= class {};
globalThis.document ??= { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
const { HeldPlay } = await import("../src/features/play/held.ts");
const { loadHeld } = await import("../src/features/models/held/item.ts");

/** Every load asked for, oldest first: the same file can be on its way twice. */
const asked = [];
GLTFLoader.prototype.loadAsync = (url) => new Promise((ok, no) => asked.push({ url, ok, no }));
/** The very same thing (`assert.equal` would print two whole models on a failure, which takes minutes). */
const same = (a, b, what) => assert.ok(a === b, what);
const settle = () => new Promise(setImmediate);
function file() {
  const scene = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.1), new THREE.MeshStandardMaterial()); body.name = "body"; scene.add(body);
  return { scene, animations: [new THREE.AnimationClip("spin", 1, [new THREE.VectorKeyframeTrack("body.position", [0, 1], [0, 0, 0, 0, 0.1, 0])])] };
}
const arrive = async (load) => { load.ok(file()); await settle(); };
let n = 0;
const fresh = (what) => `/${what}-${n++}.glb`;
/** Asks for eight others, so a file still on its way is no longer kept: asked for again, it is loaded again. */
const pushOut = () => { for (let i = 0; i < 8; i++) void loadHeld(fresh("other"), "thing"); };
const loadsOf = (url) => asked.filter((x) => x.url === url);
const open = () => { const p = new HeldPlay(), c = { changes: 0 }; p.onChange = () => c.changes++; return { p, c }; };
const CTX = { sway: [0, 0], bob: { x: 0, y: 0 } };
const frame = (p, dt) => p.frame({ ...CTX, dt });

test("A, B, A: the first A coming in last does not take the newer one's place", async () => {
  const { p, c } = open(), A = fresh("a"), B = fresh("b");
  p.take(A, "thing"); pushOut(); p.take(B, "thing"); p.take(A, "thing");
  const [first, second] = loadsOf(A); assert.ok(second, "A is on its way twice");
  await arrive(second); const item = p.hands.item, was = [p.starts, c.changes]; assert.ok(item); assert.deepEqual(was, [1, 1]);
  p.use(true); const move = p.now, busy = [p.starts, c.changes];
  await arrive(first); await arrive(loadsOf(B)[0]);
  same(p.hands.item, item, "p.hands.item is item"); assert.equal(item.m.refs, 1); same(p.now, move, "its move goes on"); assert.deepEqual([p.starts, c.changes], busy);
  p.dispose(); assert.equal(item.m.refs, 0);
});

test("A, B, A: the first A coming in first is not taken either", async () => {
  const { p, c } = open(), A = fresh("a");
  p.take(A, "thing"); pushOut(); p.take(fresh("b"), "thing"); p.take(A, "thing");
  const [first, second] = loadsOf(A); await arrive(first); same(p.hands.item, null, "p.hands.item is null"); assert.equal(c.changes, 0);
  await arrive(second); assert.ok(p.hands.item); assert.equal(c.changes, 1); p.dispose();
});

test("A, B, A on one shared load: taken in hand once", async () => {
  const { p, c } = open(), A = fresh("a"); p.take(A, "thing"); p.take(fresh("b"), "thing"); p.take(A, "thing");
  assert.equal(loadsOf(A).length, 1); await arrive(loadsOf(A)[0]);
  assert.deepEqual([p.starts, c.changes, p.hands.item.m.refs], [1, 1, 1]); p.dispose();
});

test("a missing file leaves the hand empty, and the next one still comes", async () => {
  const { p } = open(), A = fresh("a"), B = fresh("b"); p.take(A, "thing"); loadsOf(A)[0].no(new Error("404")); await settle(); same(p.hands.item, null, "p.hands.item is null");
  p.take(B, "thing"); await arrive(loadsOf(B)[0]); assert.equal(p.info().url, B); assert.ok(p.hands.item); p.dispose();
});

test("closed while it loads: nothing taken, nobody told, no copy left in use", async () => {
  const { p, c } = open(), A = fresh("a"), scene = p.passNow().scene; same(p.hands.group.parent, scene, "p.hands.group.parent is scene");
  let holds = 0; p.take(A, "thing"); const kept = loadHeld(A, "thing");
  p.dispose(); const hold = p.hands.hold; p.hands.hold = function (...a) { holds++; return hold.apply(this, a); };
  await arrive(loadsOf(A)[0]);
  assert.deepEqual([holds, c.changes, p.starts, !!p.hands.item], [0, 0, 0, false]); assert.equal((await kept).refs ?? 0, 0);
  same(p.hands.group.parent, null, "p.hands.group.parent is null"); assert.equal(scene.children.includes(p.hands.group), false);
});

test("closed with something in hand: its copy let go of once, everything cleared, and it stays closed", async () => {
  const { p, c } = open(), A = fresh("a"); p.take(A, "thing"); await arrive(loadsOf(A)[0]);
  const { m } = p.hands.item; let arms = 0; for (const a of [p.hands.left, p.hands.right]) { const was = a.dispose; a.dispose = function () { arms++; return was.call(this); }; }
  assert.equal(m.refs, 1); p.dispose(); p.dispose();
  assert.equal(m.refs, 0); assert.equal(arms, 2, "each arm once");
  assert.deepEqual([p.info().url, p.moves, p.now, p.box, p.onChange, !!p.hands.item], ["", [], null, null, null, false]);
  const loads = asked.length, told = c.changes; p.take(A, "thing"); p.take(fresh("late"), "thing"); await settle();
  assert.equal(asked.length, loads, "asks for no file"); same(p.hands.item, null, "p.hands.item is null"); assert.equal(m.refs, 0);
  assert.equal(frame(p, 0.016), false); assert.equal(p.key("KeyT"), false); p.use(true); p.raise(true); assert.equal(c.changes, told);
});

/** Everything a frame moves. */
const all = (p) => [p.t, p.aim, p.swing, p.looked.k, p.recoil.pitch, p.recoil.back, p.hands.item.shot.clock()?.at ?? null, ...p.hands.holder.position.toArray(), ...p.hands.holder.quaternion.toArray(), ...p.hands.right.group.position.toArray()];
/** In hand and busy: raised, kicked, swinging, its own clip going, held up before the eyes. */
async function busy() {
  const { p } = open(), A = fresh("a"); p.take(A, "thing"); await arrive(loadsOf(A)[0]);
  p.raise(true); p.key("KeyT"); p.hands.item.shot.play("spin", true); p.swing = 0; p.recoil.kick(0, () => 0.5); p.over = { yaw: 40, pitch: 10, zoom: 1 };
  frame(p, 0.016); return p;
}

test("a frame time that is no number, none or backwards moves nothing", async () => {
  const p = await busy(); frame(p, 0); const was = all(p);
  assert.ok(p.hands.item.shot.clock(), "a clip is going"); assert.ok(p.swing > 0 && p.aim > 0 && p.looked.k > 0 && p.recoil.pitch !== 0);
  for (const bad of [NaN, Infinity, -Infinity, undefined, -0.1, -100, 0]) { frame(p, bad); assert.deepEqual(all(p), was, `after ${bad}`); }
  frame(p, 0.016); assert.notDeepEqual(all(p), was, "and it goes on after"); assert.ok(all(p).every(Number.isFinite)); p.dispose();
});

test("a long stall is one frame of a tenth of a second; a short frame is left as it is", async () => {
  const [a, b, c] = [await busy(), await busy(), await busy()], t = c.t;
  frame(a, 30); frame(b, 0.1); assert.deepEqual(all(a), all(b)); frame(c, 0.05); assert.ok(Math.abs(c.t - t - 0.05) < 1e-12);
  for (const p of [a, b, c]) p.dispose();
});
