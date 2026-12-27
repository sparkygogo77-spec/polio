/**
 * LIVE-31: the anvil (stage/anvil.ts) lets go of every clip player it made, never lands a drop that came too late, is not
 * thrown off by a bad frame time, and gives everything back when it closes. The real anvil and smith on a stand-in stage.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/anvil-lifecycle.mjs
 *
 * Covers: src/features/models/stage/anvil.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/* ---- a page that draws nothing; for anvil.ts alone a three whose clip players and rays are kept count of ---- */
const pen = new Proxy({}, { get: (_, k) => (k === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }), addEventListener() {} };
const made = (globalThis.__made = { mixers: [], rays: 0 }), three = JSON.stringify(import.meta.resolve("three"));
const counted = `import * as T from ${three}; export * from ${three};
export class AnimationMixer extends T.AnimationMixer { constructor(...a) { super(...a); globalThis.__made.mixers.push(this); } }
export class Raycaster extends T.Raycaster { constructor(...a) { super(...a); globalThis.__made.rays++; } }`;
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "three" && /stage\/anvil\.ts/.test(ctx.parentURL ?? "")) return { url: "data:text/javascript," + encodeURIComponent(counted), format: "module", shortCircuit: true };
  return next(spec, ctx);
} });
const { Anvil } = await import("../src/features/models/stage/anvil.ts");

/* ---- models that load when the test says so ---- */
const waiting = new Map();
GLTFLoader.prototype.loadAsync = (url) => new Promise((ok, no) => waiting.set(url, { ok, no }));
const settle = () => new Promise(setImmediate);
function model() {
  const scene = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.1), new THREE.MeshStandardMaterial({ map: new THREE.Texture() })); body.name = "body"; scene.add(body);
  const clip = (name, s) => new THREE.AnimationClip(name, s, [new THREE.VectorKeyframeTrack("body.position", [0, s], [0, 0, 0, 0, 0.1, 0])]);
  return { scene, animations: [clip("g_idle", 1), clip("g_fire", 0.2), clip("g_reload", 1)] };
}
const arrive = async (url, m = model()) => { waiting.get(url).ok(m); await settle(); return m; };
const ref = (id) => ({ id, name: `thing ${id}`, url: `/${id}.glb` });
function open() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(); camera.position.set(0, 1.6, 3); made.mixers.length = 0; made.rays = 0; waiting.clear();
  const st = { scene, camera, sun: { dress() {}, stale: false }, controls: { target: new THREE.Vector3(), update() {} }, groundAt: () => 0, wakeFights() {}, playKit: () => null, setFollow() {}, land() {}, fly() {}, flyer: null, rounds: null, root: null, allClips: [], sized: 1, disposed: false, dirty: false };
  const a = new Anvil(st); a.shelf = ["a", "b", "c"].map(ref);
  const on = async (id) => { const p = a.show(id); const m = await arrive(`/${id}.glb`); await p; return m; };
  return { a, st, scene, on };
}
/** Nothing of a clip player is left: no action, no binding, nobody listening. */
const over = (m) => m.stats.actions.total === 0 && m.stats.bindings.total === 0 && !(m._listeners?.finished?.length);
const alive = () => made.mixers.filter((m) => !over(m)).length;
const watch = (root) => { const n = new Map(); root.traverse((o) => { for (const t of [o.geometry, ...[o.material].flat()]) if (t) for (const x of [t, t.map]) if (x) { n.set(x, 0); x.addEventListener("dispose", () => n.set(x, n.get(x) + 1)); } }); return n; };
const freed = (n, k, what) => { assert.ok(n.size > 0); for (const [t, c] of n) assert.equal(c, k, `${what}: ${t.type ?? t.constructor.name} freed ${c} times`); };
const SPOT = new THREE.Vector3(5, 0, 5), HAND = new THREE.Vector3(4, 1.5, 4);

test("each swap ends the last one's clips", async () => {
  const { a, on } = open(); await on("a"); assert.equal(alive(), 1, "its rest breathes");
  a.act("g_fire"); a.step(0.05); assert.equal(alive(), 2);
  await on("b"); assert.equal(alive(), 1); assert.equal(a.once, null); assert.equal(made.mixers.length, 3);
  for (const id of ["a", "b", "a", "b"]) await a.show(id);
  assert.equal(alive(), 1); assert.equal(alive(), made.mixers.filter((m) => m === a.now.mixer).length);
  a.clear(); assert.equal(alive(), 0); assert.equal(a.now, null);
  await a.show("a"); assert.equal(alive(), 1); a.shelf = []; await a.setShelf([]); assert.deepEqual([alive(), a.now], [0, null], "its thing taken off the shelf");
});

test("a clip played once ends itself; pressed again, only the new one runs; the part is back where it was", async () => {
  const { a, on } = open(); const { scene } = await on("a"), body = scene.getObjectByName("body"); a.lift();
  a.act("g_fire"); const first = a.once.m; a.step(0.05);
  a.act("g_fire"); assert.ok(over(first)); const second = a.once.m;
  for (let i = 0; i < 10; i++) a.step(0.05);
  assert.equal(a.once, null); assert.ok(over(second)); assert.equal(alive(), 1); a.step(0.05); assert.ok(Number.isFinite(body.position.y));
  a.act("g_fire"); a.startPreview(); assert.equal(alive(), 1, "the preview takes over");
  while (a.previewStage !== "reload") a.step(0.05);
  assert.equal(alive(), 2); a.stopPreview(); assert.equal(alive(), 1); assert.equal(a.once, null);
  a.dispose();
});

test("a drop that loads in time flies from the hand", async () => {
  const { a, on } = open(); await on("a");
  const p = a.dropOn(SPOT, ref("b"), HAND); await arrive("/b.glb"); assert.equal(await p, true);
  assert.deepEqual([a.now.id, a.state, a.vy], ["b", "falling", 3.2]); assert.ok(a.holder.position.equals(HAND)); assert.ok(a.ground.equals(SPOT));
  a.dispose();
});

test("a drop that comes too late moves nothing: something else shown, another thrown, the room closed, no such file", async () => {
  const still = (a) => [a.now?.id, a.vy, ...a.holder.position.toArray()];
  { const { a, on } = open(); await on("a"); const p = a.dropOn(SPOT, ref("b"), HAND), q = a.show("c"); await arrive("/c.glb"); await q; const was = still(a);
    await arrive("/b.glb"); assert.equal(await p, false, "shown"); assert.deepEqual(still(a), was); assert.equal(a.now.id, "c"); assert.equal(a.ground, null); a.dispose(); }
  { const { a } = open(), far = new THREE.Vector3(9, 0, 9), hand2 = new THREE.Vector3(8, 1.5, 8);
    const p = a.dropOn(SPOT, ref("b"), HAND), q = a.dropOn(far, ref("c"), hand2); await arrive("/c.glb"); assert.equal(await q, true); const was = still(a);
    await arrive("/b.glb"); assert.equal(await p, false, "thrown"); assert.deepEqual(still(a), was); assert.ok(a.ground.equals(far), "the ground is the last one's"); a.dispose(); }
  { const { a } = open(), hand2 = new THREE.Vector3(8, 1.5, 8), p = a.dropOn(SPOT, ref("b"), HAND), q = a.dropOn(SPOT, ref("b"), hand2);
    await arrive("/b.glb"); assert.deepEqual([await p, await q], [false, true], "the same thing twice"); assert.ok(a.holder.position.equals(hand2)); assert.equal(alive(), 1); a.dispose(); }
  { const { a, st, on } = open(); await on("a"); const p = a.dropOn(SPOT, ref("b"), HAND), was = still(a); st.disposed = true;
    await arrive("/b.glb"); assert.equal(await p, false, "closed"); assert.deepEqual(still(a), was); a.dispose(); }
  { const { a, on } = open(); await on("a"); const p = a.dropOn(SPOT, ref("b"), HAND); waiting.get("/b.glb").no(new Error("404")); assert.equal(await p, false); assert.deepEqual([a.ground, a.now.id], [null, "a"]); a.dispose(); }
});

test("what is on already and thrown or asked for again is not replaced by one still loading", async () => {
  for (const again of [(a) => a.dropOn(SPOT, ref("a"), HAND), (a) => a.show("a")]) {
    const { a, on } = open(); await on("a"); const p = a.show("b"); await again(a); await arrive("/b.glb"); await p; assert.equal(a.now.id, "a"); a.dispose();
  }
});

/** The same item id with an old and a new file; `puts` lists every file that reached the anvil. */
function twoFiles() {
  const o = open(), puts = [], put = o.a.put; o.a.put = function (r, ...x) { puts.push(r.url); return put.call(this, r, ...x); };
  const file = (n) => ({ id: "b", name: "thing b", url: `/b${n}.glb` }), give = (n) => { o.a.shelf = [ref("a"), file(n), ref("c")]; };
  const where = () => [o.a.now?.url, o.a.now?.root, o.a.state, o.a.vy, o.a.holder.children.length, ...o.a.holder.position.toArray(), ...o.a.holder.quaternion.toArray()];
  return { ...o, puts, file, give, where };
}

test("same id, new file: the old file loading last is never put on and moves nothing", async () => {
  const { a, puts, give, where } = twoFiles();
  give(1); const p = a.show("b"); give(2); const q = a.show("b");
  const B2 = await arrive("/b2.glb"); await q; a.step(0.05); const was = where(), B1 = model(), n1 = watch(B1.scene), n2 = watch(B2.scene);
  await arrive("/b1.glb", B1); await p;
  assert.deepEqual(puts, ["/b2.glb"]); assert.deepEqual(where(), was); assert.equal(a.now.root, B2.scene); assert.equal(alive(), 1);
  freed(n1, 1, "the old file, on no shelf"); assert.equal(a.loads.has("/b1.glb"), false); freed(n2, 0, "the new one");
  a.dispose(); freed(n1, 1, "not freed twice"); freed(n2, 1, "closed");
});

test("same id, new file: the old file loading first is not put on either", async () => {
  const { a, on, puts, give, where } = twoFiles(); await on("a"); const was = where();
  give(1); const p = a.show("b"); give(2); const q = a.show("b");
  await arrive("/b1.glb"); await p; assert.deepEqual(puts, ["/a.glb"]); assert.deepEqual(where(), was);
  await arrive("/b2.glb"); await q; assert.deepEqual(puts, ["/a.glb", "/b2.glb"]); assert.equal(a.now.url, "/b2.glb"); a.dispose();
});

test("same id, old file, new file, old file again: the last ask wins, put on once, nothing freed under it", async () => {
  const { a, puts, give } = twoFiles();
  give(1); const p = a.show("b"); give(2); const q = a.show("b"); give(1); const r = a.show("b");
  const B1 = model(), n1 = watch(B1.scene); await arrive("/b1.glb", B1); await arrive("/b2.glb"); await Promise.all([p, q, r]);
  assert.deepEqual(puts, ["/b1.glb"]); assert.equal(a.now.root, B1.scene); freed(n1, 0, "the one on it"); a.dispose(); freed(n1, 1, "closed");
});

test("same id, new file, thrown: the old one's drop moves nothing, the new one flies from its own hand", async () => {
  const { a, puts, file, where } = twoFiles(), hand2 = new THREE.Vector3(8, 1.5, 8), far = new THREE.Vector3(9, 0, 9); a.shelf = [ref("a")];
  const p = a.dropOn(SPOT, file(1), HAND), q = a.dropOn(far, file(2), hand2);
  await arrive("/b2.glb"); assert.equal(await q, true); assert.ok(a.holder.position.equals(hand2)); const was = where();
  await arrive("/b1.glb"); assert.equal(await p, false);
  assert.deepEqual(puts, ["/b2.glb"]); assert.deepEqual(where(), was); assert.ok(a.ground.equals(far));
  assert.deepEqual(a.shelf.map((x) => x.url), ["/a.glb", "/b2.glb"], "one entry for each id"); a.dispose();
});

test("the shelf gives the one still loading a new file: that one goes on", async () => {
  const { a, on, puts, file } = twoFiles(); await on("a"); await a.setShelf([ref("a")]);
  const p = a.setShelf([ref("a"), file(1)]), q = a.setShelf([ref("a"), file(2)]);
  await arrive("/b2.glb"); await q; await arrive("/b1.glb"); await p;
  assert.deepEqual(puts, ["/a.glb", "/b2.glb"]); assert.equal(a.now.url, "/b2.glb"); a.dispose();
});

test("a late one whose file is still on the shelf is kept, and goes on later without loading again", async () => {
  const { a, on } = open(), p = a.show("b"), q = on("c"); await q; const B = model(), n = watch(B.scene); await arrive("/b.glb", B); await p;
  assert.equal(a.now.id, "c"); freed(n, 0, "kept"); waiting.clear(); await a.show("b"); assert.equal(a.now.root, B.scene); assert.equal(waiting.size, 0); a.dispose(); freed(n, 1, "closed");
});

test("the room closed while it loads: not put on, freed with the anvil", async () => {
  const { a, st, puts, give } = twoFiles(); give(1); const p = a.show("b"); st.disposed = true;
  const B = model(), n = watch(B.scene); await arrive("/b1.glb", B); await p; assert.deepEqual([puts.length, a.now], [0, null]); a.dispose(); freed(n, 1, "closed");
});

test("thrown, another asked for, then the first again: the throw is over, in whatever order they load", async () => {
  const hand2 = new THREE.Vector3(8, 1.5, 8), far = new THREE.Vector3(9, 0, 9);
  for (const order of [["/b.glb"], ["/b.glb", "/c.glb"], ["/c.glb", "/b.glb"]]) for (const start of [null, "a"]) {
    const { a, on, puts } = twoFiles(), why = `${order} from ${start}`; if (start) await on(start); puts.length = 0;
    const moves = [], set = a.holder.position.copy; a.holder.position.copy = function (v) { moves.push(v.toArray()); return set.call(this, v); };
    const p = a.dropOn(SPOT, ref("b"), HAND), q = a.show("c"), r = a.show("b");
    for (const url of order) await arrive(url);
    assert.equal(await p, false, why); await r; if (order.length > 1) await q;
    assert.deepEqual(puts, ["/b.glb"], `${why}: put on once`); assert.equal(a.now.id, "b");
    assert.ok(!moves.some((m) => m[0] === HAND.x || m[0] === SPOT.x), `${why}: neither its hand nor its spot`);
    assert.deepEqual([a.ground, a.vy, a.state], [null, 0, "falling"], why); a.dispose();
  }
  /* the same, all three thrown: the last one's hand and ground */
  const { a, puts } = twoFiles(), p = a.dropOn(SPOT, ref("b"), HAND), q = a.dropOn(SPOT, ref("c"), HAND), r = a.dropOn(far, ref("b"), hand2);
  await arrive("/b.glb"); await arrive("/c.glb"); assert.deepEqual(await Promise.all([p, q, r]), [false, false, true]);
  assert.deepEqual(puts, ["/b.glb"]); assert.ok(a.holder.position.equals(hand2)); assert.ok(a.ground.equals(far)); a.dispose();
});

test("something else shown while a throw loads lies on the anvil, and the late throw leaves it there", async () => {
  const { a, on } = open(); await on("a"); const p = a.dropOn(SPOT, ref("b"), HAND); await on("c");
  for (let i = 0; i < 300; i++) a.step(1 / 60);
  const at = () => [a.state, a.now.id, ...a.holder.position.toArray()], was = at(); assert.equal(was[0], "lying"); assert.equal(was[2], a.group.position.x); assert.equal(was[4], a.group.position.z);
  await arrive("/b.glb"); assert.equal(await p, false); assert.deepEqual(at(), was); assert.equal(a.ground, null);
  const r = a.dropOn(SPOT, ref("b"), HAND); assert.equal(await r, true, "thrown again it does land"); assert.ok(a.ground.equals(SPOT)); a.dispose();
});

test("the view closed: nothing goes on by any way, its own model neither", async () => {
  for (const close of [(o) => { o.st.disposed = true; }, (o) => o.a.dispose()]) {
    const o = twoFiles(), { a, st, on } = o, own = model().scene; st.root = own; await on("a"); await on("c");
    a.shelf = [{ id: "main", name: "gun", url: "/main.glb" }, ...a.shelf]; o.puts.length = 0; close(o); const was = o.where();
    await a.show("main"); await a.show("a"); a.bring(ref("a"), model().scene);
    assert.equal(await a.dropOn(SPOT, ref("a"), HAND), false); assert.equal(await a.dropOn(SPOT, { id: "main", name: "gun", url: "/main.glb" }, HAND), false);
    await a.setShelf([ref("a"), ref("c"), ref("d")]);
    assert.deepEqual(o.puts, []); assert.deepEqual(o.where(), was); assert.equal(own.parent, null); assert.equal(waiting.has("/d.glb"), false, "nothing new is fetched"); a.dispose();
  }
});

test("a frame time that is no number, none or backwards moves nothing", async () => {
  const { a, on } = open(); await on("a"); a.act("g_fire"); a.setSwing(true); a.step(0.01);
  const all = () => [a.vy, a.swing.t, a.now.mixer.time, a.once.m.time, ...a.holder.position.toArray(), ...a.holder.quaternion.toArray(), a.state], was = all();
  for (const bad of [NaN, Infinity, -Infinity, -0.1, 0, undefined]) { a.step(bad); assert.deepEqual(all(), was, `after ${bad}`); }
  a.step(0.01); assert.notDeepEqual(all(), was); for (let i = 0; i < 300; i++) a.step(1 / 60); assert.equal(a.state, "lying", "it still lands");
  a.dispose();
});

test("one ray for every look, each with its own reach", async () => {
  const { a, scene, on } = open(); await on("a"); scene.updateMatrixWorld(true);
  const down = (x) => new THREE.Ray(new THREE.Vector3(x, 5, 0), new THREE.Vector3(0, -1, 0)), before = made.rays;
  const h = a.hit(down(0)); assert.ok(h && h.item && h.dist > 2 && h.dist < 5);
  assert.equal(a.hit(down(0), 1), null, "out of reach"); assert.equal(a.hit(down(9)), null); assert.deepEqual(a.hit(down(0)), h);
  a.holder.visible = false; assert.equal(a.hit(down(0)).item, false, "the block under it");
  assert.equal(made.rays, before); a.dispose(); assert.equal(a.hit(down(0)), null);
});

test("closed: clips over, forge closed, its own models freed once, nothing comes back", async () => {
  const { a, scene, on } = open(), A = await on("a"), B = await on("b"); a.lift(); a.act("g_fire"); a.startPreview(); a.act("g_fire");
  const late = a.show("c"), own = [A.scene, B.scene, a.block].map(watch); let forge = 0; const was = a.forge.dispose; a.forge.dispose = function () { forge++; was.call(this); };
  a.dispose(); a.dispose();
  own.forEach((n, i) => freed(n, 1, ["a", "b", "block"][i])); assert.equal(forge, 1); assert.equal(alive(), 0);
  assert.deepEqual([a.now, a.once, a.preview, a.loads.size, a.group.parent, a.holder.parent, scene.children.length], [null, null, undefined, 0, null, null, 0]);
  const C = model(), n = watch(C.scene); await arrive("/c.glb", C); await late; freed(n, 1, "the one still on its way");
  assert.equal(await a.dropOn(SPOT, ref("b"), HAND), false); await a.show("a"); a.bring(ref("a"), A.scene); a.step(0.1);
  assert.deepEqual([a.now, scene.children.length, alive()], [null, 0, 0]);
});

test("closed with the view's own model on it: that goes back to the scene whole", async () => {
  const { a, st, scene } = open(), { scene: root } = model(); st.root = root; a.shelf = [{ id: "main", name: "gun", url: "/main.glb" }]; await a.show("main");
  const n = watch(root); a.dispose(); freed(n, 0, "not the anvil's"); assert.equal(root.parent, scene); assert.deepEqual(scene.children, [root]);
});

test("what metal mirrors is shared with the next view: closing frees the model's own pictures, not that", async () => {
  const { a, on } = open(), { scene } = await on("a"), m = scene.getObjectByName("body").material; let own = 0, shared = 0;
  m.envMap = new THREE.Texture(); m.envMap.addEventListener("dispose", () => shared++); m.map.addEventListener("dispose", () => own++);
  a.dispose(); assert.deepEqual([own, shared], [1, 0]);
});
