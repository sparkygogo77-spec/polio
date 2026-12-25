/**
 * LIVE-23: the creature room (CreatureStage.ts) gives back everything a creature, a dropped model, a course and the room
 * itself had, once, and never what others still draw with. The helpers by themselves, then the real stage with a renderer
 * that draws nothing (no WebGL).
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/creature-stage-leaks.mjs
 *
 * Covers: src/features/creatures/CreatureStage.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { world, spawn, remove, setCourse, roomCourse } from "../src/features/creatures/brain.ts";

/* ---- a page, and three with a renderer that only counts ---- */
const target = () => { const on = new Map(); return { on, addEventListener(n, f) { (on.get(n) ?? on.set(n, new Set()).get(n)).add(f); }, removeEventListener(n, f) { on.get(n)?.delete(f); }, left: () => [...on.values()].reduce((a, s) => a + s.size, 0) }; };
const canvas = () => ({ ...target(), style: {}, isConnected: false, setAttribute() {}, remove() {}, ownerDocument: globalThis.document, getRootNode: () => globalThis.document, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) });
globalThis.__canvas = canvas;
globalThis.window = Object.assign(target(), { devicePixelRatio: 1 });
globalThis.document = Object.assign(target(), { pointerLockElement: null });
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
globalThis.requestAnimationFrame = () => 1; globalThis.cancelAnimationFrame = () => {};
const fake = `export * from ${JSON.stringify(import.meta.resolve("three"))};
export class WebGLRenderer { domElement = globalThis.__canvas(); shadowMap = {}; setPixelRatio() {} setClearColor() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }`;
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "three" && /CreatureStage\.ts/.test(ctx.parentURL ?? "")) return { url: "data:text/javascript," + encodeURIComponent(fake), format: "module", shortCircuit: true };
  return next(spec, ctx);
} });
const { CreatureStage, disposeRigGroup, disposeLoadedModel, disposeRoomResources } = await import("../src/features/creatures/CreatureStage.ts");

/* ---- counting ---- */
/** How often each of these was freed. */
function watch(things) {
  const n = new Map();
  for (const t of things) { if (n.has(t)) continue; n.set(t, 0); const was = t.dispose; t.dispose = function (...a) { n.set(t, n.get(t) + 1); return was.apply(this, a); }; }
  return { n, all: (k, what) => { for (const [t, c] of n) assert.equal(c, k, `${what}: ${t.type ?? t.constructor.name} freed ${c} times`); } };
}
/** What a tree has on the graphics card. */
function held(root) {
  const out = new Set();
  root.traverse((o) => {
    if (o.geometry) out.add(o.geometry);
    if (o.isLight || o.isInstancedMesh) out.add(o);
    if (o.skeleton) out.add(o.skeleton);
    for (const m of [o.material].flat()) if (m) { out.add(m); for (const t of Object.values(m)) if (t?.isTexture) out.add(t); }
  });
  return out;
}

test("disposeRigGroup: its own once, the shared colours never, asked twice", () => {
  const shared = new THREE.MeshLambertMaterial(), skin = new THREE.MeshLambertMaterial(), scene = new THREE.Scene(), g = new THREE.Group(), head = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(), skin), new THREE.Mesh(new THREE.SphereGeometry(), shared), head); head.add(new THREE.Mesh(new THREE.BoxGeometry(), [skin, new THREE.MeshBasicMaterial()]));
  scene.add(g);
  const own = watch([...held(g)].filter((x) => x !== shared)), kept = watch([shared]);
  disposeRigGroup(g, [shared]); disposeRigGroup(g, [shared]);
  own.all(1, "own"); kept.all(0, "shared"); assert.equal(scene.children.length, 0);
});

test("disposeLoadedModel: shapes, bones, materials, every picture and the clip's bindings", () => {
  let closed = 0;
  const picture = () => new THREE.Texture({ close: () => closed++ }), map = picture(), bump = picture();
  const obj = new THREE.Group(), bone = new THREE.Bone(), geo = new THREE.BoxGeometry(), n = geo.attributes.position.count;
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4));
  const skinned = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ map, normalMap: bump })); skinned.add(bone); skinned.bind(new THREE.Skeleton([bone])); bone.name = "leg";
  const lamp = new THREE.PointLight(); lamp.castShadow = true;
  obj.add(skinned, new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map })), lamp);
  const scene = new THREE.Scene(); scene.add(obj);
  const clip = new THREE.AnimationClip("walk", 1, [new THREE.VectorKeyframeTrack("leg.position", [0, 1], [0, 0, 0, 1, 0, 0])]), mixer = new THREE.AnimationMixer(obj);
  mixer.clipAction(clip).play(); mixer.update(0.1);
  assert.equal(mixer.stats.actions.total, 1);
  const own = watch(held(obj)); assert.equal(own.n.size, 2 + 2 + 2 + 1 + 1);
  disposeLoadedModel(obj, mixer); disposeLoadedModel(obj, mixer);
  own.all(1, "model"); assert.equal(scene.children.length, 0);
  assert.equal(mixer.stats.actions.total, 0); assert.equal(mixer.stats.bindings.total, 0);
  assert.equal(closed, 2);
  disposeLoadedModel(new THREE.Group(), null);
});

test("disposeLoadedModel: 2 bitmaps shared by 6 materials are closed twice in all", () => {
  const closes = [0, 0], bitmaps = closes.map((_, i) => ({ close: () => { closes[i]++; } }));
  const maps = bitmaps.map((b) => new THREE.Texture(b)), obj = new THREE.Group();
  /* 4 materials on the 2 pictures themselves, 2 on copies: another texture, the same bitmap */
  for (let i = 0; i < 6; i++) obj.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: i < 4 ? maps[i % 2] : maps[i % 2].clone(), normalMap: maps[(i + 1) % 2] })));
  const own = watch(held(obj)); assert.equal([...own.n.keys()].filter((x) => x.isMaterial).length, 6); assert.equal([...own.n.keys()].filter((x) => x.isTexture).length, 4);
  disposeLoadedModel(obj); assert.deepEqual(closes, [1, 1]);
  disposeLoadedModel(obj); assert.deepEqual(closes, [1, 1]); own.all(1, "shared pictures");
});

test("disposeRoomResources: the grid, the lamps, the shadow picture and the glowing stones", () => {
  const scene = new THREE.Scene(), grid = new THREE.GridHelper(4, 4), lamp = new THREE.PointLight(), stone = new THREE.Mesh(new THREE.OctahedronGeometry(), new THREE.MeshBasicMaterial());
  lamp.castShadow = true; lamp.shadow.map = new THREE.WebGLRenderTarget(8, 8); scene.add(grid, lamp, stone);
  const own = watch([grid.geometry, grid.material, lamp, lamp.shadow.map, stone.geometry, stone.material]);
  disposeRoomResources(grid, [lamp, stone]); disposeRoomResources(grid, [lamp, stone]); disposeRoomResources(null, []);
  own.all(1, "room"); assert.equal(scene.children.length, 0);
});

/* ---- the real stage ---- */
let clock = 1000;
const open = (w = world()) => { const st = new CreatureStage({ appendChild() {}, getBoundingClientRect: () => ({ width: 100, height: 100 }) }, w); return { st, w, tick: (n = 1) => { for (let i = 0; i < n; i++) st.frame((clock = Math.max(clock, performance.now()) + 16)); } }; };
const caveCourse = () => ({ ...roomCourse(), id: "dark", lamps: [[0, 5, 0], [4, 5, 0]] });

test("a creature that leaves takes all of its own with it; one that stays is untouched", () => {
  const { st, w, tick } = open(); spawn(w, [4, 0, 4], [0, 1, 0], "spider"); tick(3);
  const [stays, goes] = st.rigs, shared = new Set(Object.values(st.mats));
  const own = watch([...held(goes.group)].filter((x) => !shared.has(x))), other = watch(held(stays.group));
  assert.ok(own.n.size > 40, `${own.n.size} things of its own`);
  remove(w, goes.c); tick(3);
  assert.equal(st.rigs.length, 1); own.all(1, "gone"); other.all(0, "still here");
  st.dispose();
});

test("another course frees the last room's grid, lines, lamps and dropped models, never the shared cube", async () => {
  const { st, w, tick } = open(); tick();
  GLTFLoader.prototype.loadAsync = async () => { const scene = new THREE.Group(); scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: new THREE.Texture() }))); return { scene, animations: [] }; };
  await st.addModel("/x.glb", "x"); tick();
  const shared = watch([st.cube, ...Object.values(st.mats)]);
  const room = watch([st.grid.geometry, st.grid.material, ...st.roomMeshes.flatMap((m) => [m.geometry, ...m.children.flatMap((e) => [e.geometry, e.material])]), ...held(st.models[0].obj)]);
  setCourse(w, caveCourse()); tick();
  room.all(1, "first room"); assert.equal(st.models.length, 0); assert.equal(st.grid, null); assert.equal(st.lamps.length, 4);
  const cave = watch([...st.lamps.flatMap((l) => [...held(l)]), st.roomMeshes[0]]);
  setCourse(w, roomCourse()); tick();
  cave.all(1, "cave"); shared.all(0, "shared"); assert.equal(st.lamps.length, 0);
  st.dispose(); shared.all(1, "shared, at the end");
});

test("closing the room, with a press still held: everything once, no listener left", async () => {
  const before = window.left() + document.left(), { st, w, tick } = open(); spawn(w, [4, 0, 4], [0, 1, 0], "rival");
  w.boxes.push({ min: [1, 0, 1], max: [2, 1, 2], kind: "block", mat: "glass" }); w.blocks++;
  tick(3); await st.addModel("/x.glb", "x"); tick();
  const all = watch([...held(st.scene), st.cube, ...Object.values(st.mats)]), el = st.renderer.domElement;
  st.onDown({ clientX: 1, clientY: 1 }); st.onDown({ clientX: 2, clientY: 2 });
  assert.equal(window.on.get("pointerup").size, 2);
  st.dispose();
  all.all(1, "closed"); assert.equal(window.left() + document.left(), before); assert.equal(el.on.get("pointerdown").size, 0);
  assert.equal(st.rigs.length + st.models.length, 0);
});

test("a model no longer wanted once its file is in: all of it freed, never in the room", async () => {
  const { st } = open(), was = GLTFLoader.prototype.loadAsync, before = st.scene.children.length;
  let closed = 0;
  const scene = new THREE.Group(); scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: new THREE.Texture({ close: () => closed++ }) })));
  const own = watch(held(scene)); assert.equal(own.n.size, 3);
  GLTFLoader.prototype.loadAsync = async () => ({ scene, animations: [] });
  try { await st.addModel("/late.glb", "late", () => true); } finally { GLTFLoader.prototype.loadAsync = was; }
  own.all(1, "stale"); assert.equal(closed, 1); assert.equal(st.models.length, 0); assert.equal(st.scene.children.length, before);
  st.dispose();
});

test("closing the room twice does it once", () => {
  const { st, tick } = open(); tick();
  const all = watch([...held(st.scene), st.cube, ...Object.values(st.mats), st.orbit, st.renderer]);
  st.dispose(); assert.equal(all.n.get(st.cube), 1);
  st.dispose(); assert.equal(all.n.get(st.cube), 1); all.all(1, "closed twice");
});

test("a press let go of in time leaves by itself", () => {
  const { st } = open(); st.onDown({ clientX: 1, clientY: 1 });
  for (const f of [...window.on.get("pointerup")]) f({ clientX: 50, clientY: 50 });
  assert.equal(window.on.get("pointerup").size, 0); assert.equal(st.ups.size, 0);
  st.dispose();
});
