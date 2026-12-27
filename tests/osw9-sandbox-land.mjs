// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw9-sandbox-land.mjs
// Covers: src/features/play/kit.ts, src/features/play/nightMobs.ts, src/features/models/anvil/tune.ts, src/features/play/physicsSettings.ts, src/features/play/modPhysics.ts
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import * as THREE from "three";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
    if (/^next\/[\w-]+$/.test(spec)) spec += ".js";
    /* "?tab=…" is another tab's own copy of a module */
    const [file, tab] = spec.split("?tab=");
    if (tab) { const r = next(file, ctx); return { ...r, url: `${r.url}?tab=${tab}` }; }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    return /\/src\/.*\.json$/.test(url) ? { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true } : next(url, ctx);
  },
});
const disk = new Map(), noop = () => {};
/** `full`: the browser has no room left, so every save fails. */
let full = false, writes = 0;
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: {
  getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error("QuotaExceededError"); writes++; disk.set(k, String(v)); }, removeItem: (k) => void disk.delete(k) } });
globalThis.fetch = async () => { throw new Error("no network in this test"); };
globalThis.requestAnimationFrame = globalThis.cancelAnimationFrame = noop;
globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const ear = { addEventListener: noop, removeEventListener: noop, dispatchEvent: noop };
globalThis.window = ear;
globalThis.document = { ...ear, pointerLockElement: null, exitPointerLock: noop, querySelector: () => null, createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => () => ({ data: [] }) }) }) };

const { PlayKit } = await import("../src/features/play/kit.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { EditedGround } = await import("../src/features/zombies/standing.ts");
const { NIGHT_MOB_SPAWN_EGGS: EGGS } = await import("../src/features/play/nightMobs.ts");

/* ---- 1. night mobs, told by the kit where your feet are */
const WAYS = { standing: 1.62, crouched: 1.27, swimming: 0.4 }, ZOMBIE = [EGGS.find((e) => e.name === "Zombie")];
const flat = { solid: (_x, y) => y < 0, heightAt: () => 0, waterAt: () => null, blockAt: () => "stone" };
/** The real kit with your feet at 0 and the eye `lift` over them. */
function night(lift, world = flat) {
  const kit = new PlayKit(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  scene.add(camera); camera.position.set(0.5, lift, 0.5); kit.eyeLift = lift;
  const ctx = { dt: 1 / 60, camera, scene, worldRoot: null, world, look: { yaw: 0, pitch: 0 }, eye: camera.position.clone(), onGround: true, creatures: () => [] };
  return { kit, frame: () => { kit.show(true); kit.frame(ctx); }, mob: () => kit.night.targets.at(-1).root.position };
}
const pool = (x, z) => Math.hypot(x - 0.5, z - 0.5) < 3;
const cave = { ...flat, solid: (x, y, z) => y < 0 || (y < 1 && !pool(x, z)) || (y >= 5 && y < 7), heightAt: () => 7 };
for (const [how, lift] of Object.entries(WAYS)) {
  test(`${how} in a cave: mobs let in by the kit, waiting or at once, come up on its floor`, () => {
    const n = night(lift, cave);
    n.kit.queueNight(ZOMBIE); n.frame(); assert.equal(n.mob().y, 1, "on the next frame");
    n.kit.night.eyeLift = undefined; // nothing said since: spawnNight says it itself
    n.kit.spawnNight(ZOMBIE); assert.equal(n.mob().y, 1, "between frames");
    n.kit.dispose();
  });
  test(`${how}: a mob 1.25 over your feet reaches you, one two blocks up does not`, () => {
    for (const [high, hits] of [[1.25, 1], [2, 0]]) {
      const n = night(lift, { ...flat, heightAt: (x) => (x > 1 ? high : 0), solid: (x, y) => y < (x > 1 ? high : 0) });
      n.frame(); n.kit.spawnNight(ZOMBIE); n.mob().set(1.2, high, 0.5); n.kit.night.takeSwipes();
      n.frame(); assert.equal(n.kit.night.takeSwipes().length, hits, `${high} up`);
      n.kit.dispose();
    }
  });
  test(`${how} in a dug tunnel with a step and a bend: the way round is searched from your feet`, () => {
    const edits = new BlockEdits(), hill = (x, z) => Math.max(Math.abs(x - 0.5), Math.abs(z - 0.5)) < 6.5;
    for (let x = 0; x <= 5; x++) for (const y of x < 3 ? [0, 1, 2] : [1, 2]) edits.broken.add(`${x},${y},0`);
    for (let z = 1; z <= 6; z++) for (const y of [1, 2]) edits.broken.add(`5,${y},${z}`);
    const world = { ...flat, solid: (x, y, z) => y < 0 || (y < 5 && hill(x, z)), heightAt: (x, z) => (hill(x, z) ? 5 : 0) };
    const n = night(lift, world), pack = n.kit.night;
    pack.edited = new EditedGround(); pack.edited.look(world, edits); pack.solid = pack.edited.solid;
    n.frame(); n.kit.spawnNight(ZOMBIE); n.mob().set(5.5, 1, 4.5); pack.takeSwipes();
    let swipes = 0;
    for (let i = 0; i < 60 * 25 && !swipes; i++) { n.frame(); swipes += pack.takeSwipes().length; }
    assert.ok(swipes > 0 && n.mob().x < 3, `${swipes} swipes, it is at ${n.mob().toArray()}`);
    n.kit.dispose();
  });
}

/* ---- two tabs on one browser */
let opened = 0;
/** Another tab: its own copy of a module, and the storage events the browser would hand it. */
async function tab(file) {
  const heard = [];
  globalThis.window = { ...ear, addEventListener: (n, f) => { if (n === "storage") heard.push(f); } };
  const M = await import(`../src/features/${file}?tab=${++opened}`);
  globalThis.window = ear;
  return { M, hear: (key) => { for (const f of heard) f({ key, newValue: disk.get(key) ?? null, storageArea: localStorage }); } };
}
const fresh = (key, was) => { full = false; disk.clear(); if (was) disk.set(key, JSON.stringify(was)); };
const stored = (key) => JSON.parse(disk.get(key) ?? "null");

/* ---- 2. what J set on his guns on the anvil */
const TUNE = "polio.anvil.tune.v1", M16 = "/guns/m16.glb", COLT = "/guns/colt.glb", TUNES = "models/anvil/tune.ts";
const names = (t, url) => t.M.savedOf(url).map((v) => v.name);
async function guns(was) { fresh(TUNE, was); return [await tab(TUNES), await tab(TUNES)]; }

for (const told of [true, false]) test(`a version saved in one tab is kept when another gun is changed in the other (${told ? "told" : "not told yet"})`, async () => {
  const [a, b] = await guns();
  a.M.setValue(M16, "Barrel", "length", 1.2); a.M.setOff(M16, "Scope", true); a.M.saveVersion(M16); if (told) b.hear(TUNE);
  b.M.setValue(COLT, "Grip", "shine", 0.4); a.hear(TUNE);
  const again = await tab(TUNES);
  for (const t of [a, b, again]) {
    assert.deepEqual(names(t, M16), ["Original", "Version 2"]); assert.deepEqual(t.M.partOff(M16), ["Scope"]);
    assert.equal(t.M.partValues(M16, "Barrel").length, 1.2); assert.equal(t.M.partValues(COLT, "Grip").shine, 0.4);
  }
});
test("the other tab's change shows here by itself, and hearing it writes nothing", async () => {
  const [a, b] = await guns(); let told = 0; b.M.useTune.subscribe((s, was) => { if (s.all !== was.all) told++; });
  a.M.setValue(M16, "Barrel", "length", 1.3); const n = writes; b.hear(TUNE); b.hear(TUNE); b.hear("another.key");
  assert.equal(b.M.partValues(M16, "Barrel").length, 1.3); assert.equal(told, 1); assert.equal(writes, n);
});
test("both tabs on one gun: both saved versions stay under their own names, the last number wins, the others stay", async () => {
  const [a, b] = await guns();
  a.M.setValue(M16, "Barrel", "length", 1.1); assert.equal(a.M.saveVersion(M16), "Version 2");
  b.M.setValue(M16, "Barrel", "length", 1.4); b.M.setValue(M16, "Grip", "shine", 0.7); assert.equal(b.M.saveVersion(M16), "Version 3");
  a.hear(TUNE);
  for (const t of [a, b]) {
    assert.deepEqual(names(t, M16), ["Original", "Version 2", "Version 3"]);
    assert.deepEqual(t.M.useTune.getState().all[t.M.partKey(M16)].on, { Barrel: { length: 1.4 }, Grip: { shine: 0.7 } });
  }
});
test("undo takes back this tab's change and leaves the other tab's", async () => {
  const [a, b] = await guns();
  a.M.setValue(M16, "Barrel", "length", 1.1); b.hear(TUNE);
  a.M.remember(M16, "barrel"); a.M.setValue(M16, "Barrel", "length", 1.5); b.hear(TUNE);
  b.M.setValue(M16, "Grip", "shine", 0.7); b.M.setOff(M16, "Scope", true); b.M.saveVersion(M16); a.hear(TUNE);
  assert.equal(a.M.undo(M16), true); b.hear(TUNE);
  for (const t of [a, b]) {
    assert.equal(t.M.partValues(M16, "Barrel").length, 1.1); assert.equal(t.M.partValues(M16, "Grip").shine, 0.7);
    assert.deepEqual(t.M.partOff(M16), ["Scope"]); assert.deepEqual(names(t, M16), ["Original", "Version 2"]);
  }
  a.M.remember(M16, "grip"); a.M.setValue(M16, "Grip", "shine", 0.2); b.hear(TUNE); b.M.setValue(M16, "Grip", "shine", 0.9);
  a.M.undo(M16); assert.equal(a.M.partValues(M16, "Grip").shine, 0.7, "the same number moved in both: undo still goes back to before");
});
test("a slider reads the whole list at most once per step, and not at all when nobody else wrote", async () => {
  const [a, b] = await guns({ "x.glb": { off: [], on: {}, words: {}, base: {} } }), parse = JSON.parse; let reads = 0;
  JSON.parse = (t, ...r) => { if (t === disk.get(TUNE)) reads++; return parse(t, ...r); };
  try {
    a.M.setValue(M16, "Barrel", "length", 1); reads = 0;
    for (let i = 0; i < 50; i++) a.M.setValue(M16, "Barrel", "length", 1 + i / 100);
    assert.equal(reads, 0);
    b.M.setValue(COLT, "Grip", "shine", 0.5); assert.equal(reads, 1);
  } finally { JSON.parse = parse; }
});
test("a full browser: what could not be stored stays in its tab, joins the other tab's work, and is stored once there is room", async () => {
  const [a, b] = await guns();
  a.M.setValue(M16, "Barrel", "length", 1.1); b.hear(TUNE);
  full = true; a.M.setValue(M16, "Barrel", "length", 1.6); a.M.setValue(M16, "Stock", "shade", 0.3); a.M.saveVersion(M16); a.M.setValue(COLT, "Grip", "shine", 0.4); full = false;
  b.M.setValue(M16, "Grip", "shine", 0.7); b.M.saveVersion(M16); a.hear(TUNE);
  const check = (t, how) => {
    assert.deepEqual(t.M.useTune.getState().all[t.M.partKey(M16)].on, { Barrel: { length: 1.6 }, Grip: { shine: 0.7 }, Stock: { shade: 0.3 } }, how);
    assert.deepEqual(names(t, M16), ["Original", "Version 2", "Version 3"], how); assert.equal(t.M.partValues(COLT, "Grip").shine, 0.4, how);
  };
  check(a, "held here");
  a.M.setValue("/guns/third.glb", "gun", "shine", 1); b.hear(TUNE);
  check(b, "stored now"); check(await tab(TUNES), "after a reload");
});
test("a gun another tab took off the list goes here too; a cleared or broken list takes nothing from an open tab", async () => {
  const [a, b] = await guns();
  a.M.setValue(M16, "Barrel", "length", 1.1); a.M.setValue(COLT, "Grip", "shine", 0.4); b.hear(TUNE);
  const less = stored(TUNE); delete less[a.M.partKey(COLT)]; disk.set(TUNE, JSON.stringify(less)); b.hear(TUNE);
  assert.deepEqual(b.M.partValues(COLT, "Grip"), {});
  for (const broken of [null, "{broken", "[]"]) {
    if (broken === null) disk.delete(TUNE); else disk.set(TUNE, broken);
    b.hear(TUNE); b.M.setValue(COLT, "Grip", "shine", 0.5);
    assert.equal(stored(TUNE)[b.M.partKey(M16)].on.Barrel.length, 1.1);
  }
});
