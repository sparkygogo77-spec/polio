/**
 * OSW1: the 3D sandbox shows the last model picked, comes back after the graphics card drops it, lands from Fly in Play,
 * and says so when a view cannot start. The real code, with files that load when the test says so and a renderer that
 * draws nothing (no WebGL).
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw1-stage-lifecycle.mjs
 *
 * Covers: src/features/models/stage/look.ts, src/features/models/stage/kit.ts, src/features/models/engine/lifecycle.ts,
 * src/features/models/held/hands.ts, src/features/models/held/view.ts, src/features/models/poseTile.ts,
 * src/features/models/float/startView.ts, src/core/lib/atRest.ts, src/features/models/fly.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/* ---- a page, and three with a renderer that only counts ---- */
const target = (more = {}) => {
  const on = new Map();
  return { addEventListener(n, f) { (on.get(n) ?? on.set(n, new Set()).get(n)).add(f); }, removeEventListener(n, f) { on.get(n)?.delete(f); },
    fire(n, e = {}) { for (const f of [...(on.get(n) ?? [])]) f({ type: n, preventDefault() {}, ...e }); }, left: (n) => on.get(n)?.size ?? 0, ...more };
};
const intervals = [];
globalThis.window = target({ devicePixelRatio: 1, location: { search: "", hostname: "localhost" }, __stageCapture: true, setInterval: (f) => intervals.push(f), clearInterval() {}, setTimeout, clearTimeout, matchMedia: () => target({ matches: true }) });
globalThis.document = target({ hidden: false, pointerLockElement: null, hasFocus: () => true, querySelector: () => null, createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) });
globalThis.ImageData ??= class {};
globalThis.IntersectionObserver = class { observe() {} disconnect() {} };
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
globalThis.requestAnimationFrame = () => 1; globalThis.cancelAnimationFrame = () => {};

const F = globalThis.__fake = { renderers: [], bakes: [], onRender: null };
F.renderer = () => {
  const r = { gone: false, freed: 0, forced: 0, shadowMap: {}, debug: {}, renderLists: { dispose() {} },
    domElement: target({ style: {}, remove() {}, setAttribute() {}, toDataURL: () => "data:image/png;base64,AAAA" }),
    getContext: () => ({ isContextLost: () => r.gone }), dispose() { r.freed++; }, forceContextLoss() { r.forced++; r.gone = true; },
    render() { F.onRender?.(r); }, clearDepth() {} };
  for (const k of ["setRenderTarget", "setAnimationLoop", "clear", "setPixelRatio", "setSize", "setClearColor"]) r[k] = () => {};
  F.renderers.push(r); return r;
};
const fake = `export * from ${JSON.stringify(import.meta.resolve("three"))};
import { Texture } from ${JSON.stringify(import.meta.resolve("three"))};
const F = globalThis.__fake;
export function WebGLRenderer() { return F.renderer(); }
export class PMREMGenerator { constructor(r) { this.r = r; } fromScene() { const texture = new Texture(); texture.freed = 0; texture.addEventListener("dispose", () => texture.freed++); F.bakes.push({ r: this.r, texture }); return { texture }; } dispose() {} }`;
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "three" && /(stage\/kit|poseTile|held\/hands|float\/light)\.ts/.test(ctx.parentURL ?? "")) return { url: "data:text/javascript," + encodeURIComponent(fake), format: "module", shortCircuit: true };
  return next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[a-z]+$/.test(spec) ? spec + ".js" : spec, ctx);
} });

const Look = await import("../src/features/models/stage/look.ts");
const Kit = await import("../src/features/models/stage/kit.ts");
const { watchStage } = await import("../src/features/models/engine/lifecycle.ts");
const { HandPass, rebakeRoom, room } = await import("../src/features/models/held/hands.ts");
const { HeldStage } = await import("../src/features/models/held/view.ts");
const { poseTile } = await import("../src/features/models/poseTile.ts");
const { NO_VIEW, startView } = await import("../src/features/models/float/startView.ts");
const { atRest, stir } = await import("../src/core/lib/atRest.ts");
const { Flyer } = await import("../src/features/models/fly.ts");
const { FOV_DEFAULT } = await import("../src/features/playtest/fov.ts");

const settle = () => new Promise(setImmediate);
/** Same thing or not, without printing two whole scenes. */
const same = (a, b, what) => assert.ok(a === b, what);

/* ---- 1. loads ---- */
const asked = new Map();
GLTFLoader.prototype.loadAsync = (url) => new Promise((ok, no) => asked.set(url, { ok, no }));
function file() {
  const scene = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  let freed = 0; mesh.geometry.addEventListener("dispose", () => freed++); scene.add(mesh);
  return { scene, animations: [], cameras: [], freed: () => freed };
}
function stage() {
  const st = {
    disposed: false, root: null, scene: new THREE.Scene(), guests: [], originals: new Map(), fileCams: new Map(), sceneCams: [], center: new THREE.Vector3(), whole: { center: new THREE.Vector3(), radius: 1 },
    camera: new THREE.PerspectiveCamera(), controls: {}, sun: { dress() {} }, grid: new THREE.Group(), glowLayer: null, charge: {}, played: [], sets: 0,
    makeGrid: () => new THREE.Group(), restoreLooks() {}, clearMark() {}, findLoose() {}, setLook() {}, reset() {}, setGlow() {}, async applyGuests() { return []; },
    play(g) { this.played.push(g); }, meshes() { return this.root ? [this.root.children[0]] : []; }, parts() { return this.root ? ["part"] : []; },
    setModel(...a) { this.sets++; return Look.setModel.apply(this, a); },
  };
  return st;
}

test("load: A then B picked, B in first: B stays, late A is let go of and is no failure", async () => {
  const st = stage(), A = file(), B = file();
  const a = Look.load.call(st, "/a.glb"), b = Look.load.call(st, "/b.glb");
  asked.get("/b.glb").ok(B); assert.deepEqual(await b, { meshes: 1, parts: ["part"] });
  asked.get("/a.glb").ok(A); assert.deepEqual(await a, { meshes: 1, parts: ["part"] });
  same(st.root, B.scene, "B is shown"); assert.equal(st.name, "b.glb"); assert.equal(st.sets, 1); assert.equal(st.played.length, 1);
  assert.deepEqual([A.freed(), B.freed()], [1, 0]);
});
test("load: A in first, though B was picked since, is never put in", async () => {
  const st = stage(), A = file(), B = file();
  const a = Look.load.call(st, "/a2.glb"), b = Look.load.call(st, "/b2.glb");
  asked.get("/a2.glb").ok(A); assert.deepEqual(await a, { meshes: 0, parts: [] }); assert.equal(st.sets, 0);
  asked.get("/b2.glb").ok(B); await b; same(st.root, B.scene, "B is shown"); assert.equal(A.freed(), 1);
});
test("load: an older pick that fails is no failure; the newest one's failure is", async () => {
  const st = stage(), a = Look.load.call(st, "/a3.glb"), b = Look.load.call(st, "/b3.glb");
  asked.get("/a3.glb").no(new Error("dropped")); await a;
  asked.get("/b3.glb").no(new Error("dropped")); await assert.rejects(b, /dropped/);
});
test("load: closed while the file loads: nothing is put in, the file is freed", async () => {
  const st = stage(), A = file(), a = Look.load.call(st, "/a4.glb");
  st.disposed = true; asked.get("/a4.glb").ok(A);
  assert.deepEqual(await a, { meshes: 0, parts: [] }); assert.deepEqual([st.sets, st.played.length, A.freed()], [0, 0, 1]);
});
test("load: a model put in directly meanwhile wins", async () => {
  const st = stage(), A = file(), own = file(), a = Look.load.call(st, "/a5.glb");
  assert.equal(st.setModel(own.scene, "own"), true);
  asked.get("/a5.glb").ok(A); await a;
  same(st.root, own.scene, "the direct one stays"); assert.deepEqual([A.freed(), own.freed()], [1, 0]);
});
test("addGlow: a glow that comes in for another model, or a closed stage, is freed", async () => {
  for (const change of [(st) => { st.root = new THREE.Group(); }, (st) => { st.disposed = true; }]) {
    const st = stage(), G = file(); st.root = new THREE.Group();
    const g = Look.addGlow.call(st, "/glow.glb"); change(st); asked.get("/glow.glb").ok(G);
    assert.equal(await g, false); assert.equal(G.freed(), 1); assert.equal(st.glowLayer, null);
  }
});

/* ---- 2. fly ---- */
test("Space twice: out of Fly lands in Play with Play's view; up from Play stays Play; told once each", () => {
  const cam = new THREE.PerspectiveCamera(), at = new THREE.Vector3(), el = new EventTarget(), seen = [];
  const f = new Flyer(el, () => {});
  el.addEventListener("builder-flight-change", () => seen.push([f.mode, f.play]));
  const key = (type) => window.fire(type, { code: "Space", repeat: false, stopPropagation() {}, stopImmediatePropagation() {} });
  const twice = () => { for (let i = 0; i < 2; i++) { key("keydown"); key("keyup"); } };
  f.begin(cam, at, "fly"); assert.deepEqual([f.mode, f.play, f.fov], ["fly", false, null]);
  twice(); assert.deepEqual([f.mode, f.play, f.fov], ["walk", true, FOV_DEFAULT]);
  f.fov = 90; twice(); assert.deepEqual([f.mode, f.play, f.fov], ["fly", true, 90]);
  twice(); assert.deepEqual([f.mode, f.play, f.fov], ["walk", true, 90]);
  assert.deepEqual(seen, [["walk", true], ["fly", true], ["walk", true]]);
  f.end();
});

/* ---- 4. the spare renderer ---- */
const lose = (r) => { r.gone = true; r.domElement.fire("webglcontextlost"); };
test("a spare lost while parked is not handed on, told or not; a good one is, and is no longer listened to", () => {
  const live = () => Kit.spare.length;
  const a = Kit.takeKit(false); Kit.giveKit(a); assert.equal(live(), 1);
  const heard = a.renderer.domElement.left("webglcontextlost");
  same(Kit.takeKit(false), a, "a good spare is used again"); assert.equal(a.renderer.domElement.left("webglcontextlost"), heard - 1);

  Kit.giveKit(a); lose(a.renderer);
  assert.equal(live(), 0); assert.equal(a.renderer.freed, 1); assert.equal(a.env.freed, 1); assert.equal(a.renderer.domElement.left("webglcontextlost"), 0);
  const b = Kit.takeKit(false); assert.ok(b !== a && b.env !== a.env);

  Kit.giveKit(b); b.renderer.gone = true; /* the browser has not told yet */
  const c = Kit.takeKit(false); assert.ok(c !== b); assert.equal(b.renderer.freed, 1); assert.equal(b.renderer.domElement.left("webglcontextlost"), 0);
  Kit.giveKit(c); lose(c.renderer);
});
function watched(kit) {
  const st = { renderer: kit.renderer, kit, floating: false, disposed: false, inFrame: true, onPurpose: true, scene: { environment: kit.env }, counts: {}, pace: { limit: () => false }, loop: { stop() {} }, wakes: 0, wakeLoop() { this.wakes++; } };
  st.off = watchStage(st, target({ getBoundingClientRect: () => ({ left: 0, top: 0, right: 9, bottom: 9, width: 9, height: 9 }) }));
  return st;
}
test("a stage opened on a lost renderer waits, and gets a new sky when it is back", () => {
  const kit = Kit.makeKit(false), old = kit.env; kit.renderer.gone = true;
  const st = watched(kit); assert.equal(st.inFrame, false);
  kit.renderer.gone = false; kit.renderer.domElement.fire("webglcontextrestored");
  assert.ok(kit.env !== old); same(st.scene.environment, kit.env, "the new sky is worn"); assert.equal(old.freed, 1);
  assert.deepEqual([st.inFrame, st.wakes], [true, 1]); st.off();
});

/* ---- 5. what metal mirrors ---- */
test("rebakeRoom: a new picture for that renderer only, the old one freed; nothing for one never lit", async () => {
  const r = F.renderer(), other = F.renderer(), a = await room(r), o = await room(other);
  assert.equal(rebakeRoom(F.renderer()), null);
  const b = await rebakeRoom(r); await settle();
  assert.ok(a !== b); same(await room(r), b, "kept"); same(await room(other), o, "the other's stays"); assert.deepEqual([a.freed, b.freed, o.freed], [1, 0, 0]);
});
test("the hand pass wears the new picture after a restore of its stage", async () => {
  const kit = Kit.makeKit(false), r = kit.renderer, pass = new HandPass(), st = watched(kit); let ready = 0;
  const draw = () => pass.render(r, 1, 70, () => ready++);
  draw(); draw(); const a = await room(r); await settle(); same(pass.scene.environment, a, "worn"); assert.equal(ready, 1);
  lose(r); r.gone = false; r.domElement.fire("webglcontextrestored"); st.dirty = false; const b = await room(r); await settle();
  assert.equal(st.dirty, true, "one more frame is asked for");
  draw(); await settle(); assert.ok(a !== b); same(pass.scene.environment, b, "the new one is worn"); assert.equal(a.freed, 1); st.off();
});
test("the three views wear it too, as bright as before; closed meanwhile, nothing changes", async () => {
  for (const dead of [false, true]) {
    const r = F.renderer(), a = await room(r), v = Object.assign(Object.create(HeldStage.prototype), { r, dead: false, table: { environment: a, environmentIntensity: 0.64 }, yard: { environment: a, environmentIntensity: 0.06 }, wake() {} });
    v.relight(); v.dead = dead; const b = await room(r); await settle();
    same(v.table.environment, dead ? a : b, "table"); same(v.yard.environment, dead ? a : b, "yard");
    assert.deepEqual([v.table.environmentIntensity, v.yard.environmentIntensity], [0.64, 0.06]);
  }
});

/* ---- 6. tile pictures ---- */
test("poseTile: lost before or during the draw gives nothing, keeps nothing, and the next call draws on a new renderer", async () => {
  const ask = async () => { const p = poseTile("/tile.glb"); await settle(); asked.get("/tile.glb").ok(file()); return p; };
  const from = F.renderers.length, made = () => F.renderers.slice(from);
  F.onRender = (r) => { r.gone = true; };
  assert.equal(await ask(), null); assert.deepEqual(made().map((r) => r.freed), [1]);
  F.onRender = null;
  assert.match(await ask(), /^data:image/); assert.equal(made().length, 2);
  made()[1].gone = true;
  const p = poseTile("/tile2.glb"); await settle(); asked.get("/tile2.glb").ok(file());
  assert.equal(await p, null); assert.equal(made()[1].freed, 1);
  const q = poseTile("/tile2.glb"); await settle(); asked.get("/tile2.glb").ok(file());
  assert.match(await q, /^data:image/); assert.equal(made().length, 3);
});

/* ---- 7. a view that cannot start ---- */
test("startView: a failed start is put away and said once; a closed one is silent", async () => {
  const was = console.error; console.error = () => {};
  try {
    const run = async (work, gone = false) => { const log = []; await startView(work, { gone: () => gone, undo: () => log.push("undo"), say: (w) => log.push(w) }); return log; };
    const fail = async () => { throw new Error("no WebGL"); };
    assert.deepEqual(await run(async () => {}), []);
    assert.deepEqual(await run(fail), ["undo", NO_VIEW]);
    assert.deepEqual(await run(fail, true), []);
  } finally { console.error = was; }
});

/* ---- 8. at rest ---- */
test("atRest: looking round with the mouse taken counts as somebody; a still pointer does not", () => {
  let now = 1000; const real = performance.now; performance.now = () => now;
  window.__restMs = { calm: 100, still: 100 };
  try {
    stir(); const move = (e) => window.fire("pointermove", { screenX: 5, screenY: 5, movementX: 0, movementY: 0, ...e });
    const idle = () => { now += 200; for (const f of intervals) f(); return atRest("still"); };
    move(); assert.equal(idle(), true);
    move({ movementX: 9 }); assert.equal(atRest("still"), true, "not taken: the same spot is no hand");
    document.pointerLockElement = {};
    move(); assert.equal(atRest("still"), true, "taken, but nothing moved");
    move({ movementX: 3 }); assert.equal(atRest("still"), false);
    assert.equal(idle(), true); move({ movementY: -2 }); assert.equal(atRest("still"), false);
    document.pointerLockElement = null;
    assert.equal(idle(), true); move({ screenX: 6 }); assert.equal(atRest("still"), false, "a real move still counts");
  } finally { performance.now = real; }
});
