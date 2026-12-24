/**
 * LIVE-30: the smith's forge (stage/forge.ts) gives back what it put on the graphics card, is never thrown off by a bad
 * frame time, and makes no new vectors or boxes while he hammers. The real smith and his things, on a stand-in stage.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/forge-lifecycle-perf.mjs
 *
 * Covers: src/features/models/stage/forge.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";

/* ---- a page that draws nothing, and for forge.ts alone a three whose vectors and boxes are counted ---- */
const pen = new Proxy({}, { get: (_, k) => (k === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const made = (globalThis.__made = { Vector3: 0, Box3: 0 });
const counted = `import * as T from ${JSON.stringify(import.meta.resolve("three"))}; export * from ${JSON.stringify(import.meta.resolve("three"))};
export class Vector3 extends T.Vector3 { constructor(...a) { super(...a); globalThis.__made.Vector3++; } }
export class Box3 extends T.Box3 { constructor(...a) { super(...a); globalThis.__made.Box3++; } }`;
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "three" && /stage\/forge\.ts/.test(ctx.parentURL ?? "")) return { url: "data:text/javascript," + encodeURIComponent(counted), format: "module", shortCircuit: true };
  return next(spec, ctx);
} });
const { Forge } = await import("../src/features/models/stage/forge.ts");
const { startOf } = await import("../src/features/models/anvil/forgeRules.ts");

/* ---- a stage, an anvil and a gun with a magazine and a torch ---- */
function gun() {
  const root = new THREE.Group(), part = (name) => { const g = new THREE.Group(); g.name = name; g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial())); return g; };
  root.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.1), new THREE.MeshStandardMaterial()), part("a_mag"), part("a_rail"));
  return root;
}
function open() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(); camera.position.set(0, 1.6, 3);
  const st = { scene, camera, sun: { dress() {}, stale: false }, controls: { target: new THREE.Vector3(0, 1, 0), update() {} }, groundAt: () => 0, wakeFights() {}, flyer: null, rounds: null, dirty: false };
  const group = new THREE.Group(), holder = new THREE.Group(), root = gun(); holder.position.set(0, 1.3, 0); holder.add(root); scene.add(group, holder);
  const a = { group, holder, now: { root, url: "/x/gun_test.glb", name: "gun_test", id: "x", dims: new THREE.Vector3(0.6, 0.2, 0.1) }, state: "up", turn: new THREE.Quaternion(), get top() { return new THREE.Vector3(0, 1, 0); } };
  const f = new Forge(st, a);
  return { f, st, a, scene, root };
}
const heat = (root) => { const out = []; root.traverse((o) => { if (o.name === "__forge_heat") out.push(o); }); return out; };
/** How often each of these was freed. */
const watch = (things) => { const n = new Map(); for (const t of things) { n.set(t, 0); t.addEventListener("dispose", () => n.set(t, n.get(t) + 1)); } return n; };
const DT = 1 / 60;
/** Steps until the piece in hand is `t` seconds into its making. */
const until = (f, what, t) => { for (let i = 0; i < 5000; i++) { const j = f.jobs[0]; if (j && j.what === what && j.t >= t) return j; f.step(DT); } assert.fail(`never came to ${what} ${t}`); };

test("closing it frees the heat on a cooling piece, the sparks and the torch's beam, once, however often it is asked", () => {
  const { f, scene, root } = open(); f.step(DT); f.again();
  while (!f.cooling.length) f.step(DT);
  f.step(DT);
  const skins = heat(root); assert.ok(skins.length > 0 && f.beam && f.lamp && f.jobs.length > 0, "cooling, lit and still at work");
  const own = watch([...new Set(skins.map((s) => s.material)), f.sparks.mesh, f.sparks.mesh.geometry, f.sparks.mesh.material, f.beam.geometry, f.beam.material, f.lamp]);
  assert.ok(own.size >= 7);
  const model = []; root.traverse((o) => { if (o.isMesh && o.name !== "__forge_heat") model.push(o.geometry, o.material); });
  const kept = watch(model);
  f.dispose(); f.dispose();
  for (const [t, n] of own) assert.equal(n, 1, `${t.type} freed ${n} times`);
  for (const [t, n] of kept) assert.equal(n, 0, `the gun's own ${t.type} is not his to free`);
  assert.equal(heat(root).length, 0, "no skin left on the gun"); assert.deepEqual([f.cooling.length, f.jobs.length, f.beam, f.lamp], [0, 0, null, null]);
  assert.equal(scene.children.length, 2, "only the anvil and what lies on it");
  f.step(DT); f.tune(); f.dispose(); assert.deepEqual([f.beam, scene.children.length], [null, 2], "asked again after, nothing comes back");
});

test("closing it with a piece in the tongs, and one that never lit a beam", () => {
  const { f, root, scene } = open(); f.step(DT); f.again(); const j = until(f, "whole", startOf("strike"));
  const own = watch([j.skin.mat]); f.dispose();
  assert.equal(own.get([...own.keys()][0]), 1); assert.equal(heat(root).length, 0); assert.equal(scene.children.length, 2);
  const b = open(); assert.equal(b.f.beam, null); b.f.dispose(); b.f.dispose(); assert.equal(b.scene.children.length, 2);
});

test("a frame time that is no number, none or backwards moves nothing and spoils nothing", () => {
  const { f, a } = open(); f.step(DT); f.again();
  while (!f.cooling.length) f.step(DT);
  f.hitGlow = f.jolt = 0.5;
  const numbers = () => [f.clock, f.jobs[0].t, ...f.cooling.map((c) => c.left), f.hitGlow, f.jolt, f.stepIn, f.armW, f.openNow, ...f.tip.toArray(), ...f.aimFix.toArray(), ...f.parts.map((p) => p.out)];
  const was = numbers(); assert.ok(was.every(Number.isFinite));
  for (const bad of [NaN, Infinity, -Infinity, -1, -DT, 0, undefined]) { f.step(bad); assert.deepEqual(numbers(), was, `after ${bad}`); }
  f.step(DT); assert.ok(numbers().every(Number.isFinite)); assert.ok(f.clock > was[0]);
  /* paused (0) he still sees that another model was put on the anvil */
  a.now = { ...a.now, root: gun() }; f.step(0); assert.equal(f.forRoot, a.now.root);
  f.dispose();
});

test("cooling pieces go when they are cold, the others stay in their order", () => {
  const { f } = open(); f.step(DT); f.finish(false); const off = [];
  const piece = (name, left) => ({ left, name, skin: { heat: 1, off() { off.push(name); } } });
  f.cooling.push(piece("a", 0.05), piece("b", 1), piece("c", 0.05), piece("d", 0.05), piece("e", 0.5));
  const list = f.cooling; f.step(0.1);
  assert.deepEqual([off, f.cooling.map((c) => c.name)], [["a", "c", "d"], ["b", "e"]]); assert.equal(f.cooling, list, "the same list");
  assert.ok(Math.abs(f.cooling[0].skin.heat - 0.225) < 1e-9);
  f.step(0.5); f.step(0.5); assert.deepEqual([off, f.cooling.length], [["a", "c", "d", "e", "b"], 0]);
  f.dispose();
});

test("while he hammers, forge.ts makes no vector and no box; every blow lands on the work", () => {
  const { f } = open(); f.step(DT); f.again(); until(f, "whole", startOf("strike"));
  let swinging = 0; const blows = f.strikes; made.Vector3 = made.Box3 = 0;
  while (f.jobs[0].t < startOf("carry") - DT) { f.step(DT); if (f.armW > 0.3) swinging++; }
  assert.ok(swinging > 20, `${swinging} swinging frames`); assert.equal(f.strikes - blows, 3);
  assert.deepEqual({ ...made }, { Vector3: 0, Box3: 0 });
  assert.ok(f.miss < 0.12, `the head came down ${f.miss} from the work`);
  /* the working values are nobody else's: each answer stands while the others are asked */
  const own = new THREE.Vector3(1, 2, 3), spot = f.strikeSpot(own), at = spot.toArray(), head = f.headAt(); assert.notEqual(spot, head); assert.deepEqual(spot.toArray(), at); assert.deepEqual(own.toArray(), [1, 2, 3]);
  f.dispose();
});
