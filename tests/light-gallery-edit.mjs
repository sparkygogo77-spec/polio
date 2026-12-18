/** node tests/light-gallery-edit.mjs
 * Actual gallery meshes, materials and ray picking. Only the GPU light pass and canvas are stand-ins. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import * as THREE from "three";

const galleryUrl = new URL("../src/features/models/light/gallery.ts", import.meta.url).href;
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (ctx.parentURL === galleryUrl && name === "./lab")
      return { shortCircuit: true, url: "data:text/javascript,export const labFor = st => st.lab" };
    if (name.startsWith(".") && ctx.parentURL?.endsWith(".ts") && !name.endsWith(".ts")) return next(name + ".ts", ctx);
    return next(name, ctx);
  },
  load(url, ctx, next) {
    if (url !== galleryUrl) return next(url, ctx);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), { mode: "transform" });
    return { shortCircuit: true, format: "module", source };
  },
});
const { galleryFor, freeGallery, setShow, gallerySpots, pickGallery, placeGallery, scrapGallery, restoreGallery } = await import(galleryUrl);
hooks.deregister();
globalThis.window = new EventTarget();
globalThis.document = { pointerLockElement: null };
const canvas = Object.assign(new EventTarget(), { getBoundingClientRect: () => ({ left: 40, top: 15, width: 1000, height: 500 }) });
const camera = new THREE.PerspectiveCamera(45, 2, .1, 250);
const origin = [-20, 0, -35], scene = new THREE.Scene();
camera.position.set(-19.5, 3, -19);
camera.lookAt(-19.5, 3, -35);
camera.updateMatrixWorld();
let laid = [], obstacle = false;
const solid = (x,y,z) => y < 0 || (obstacle && Math.floor(z) === -31);
const world = { kind: "place", fillAt: (x,y,z) => solid(x,y,z) ? "solid" : "air", blockAt: () => "stone", inside: () => true, solid };
const st = {
  renderer: { domElement: canvas }, camera, scene, sun: {}, guests: [], root: null, oneWorld: () => world,
  lab: { voxels: { idOf: (id) => id, lay: (cells) => { laid = cells; } }, stir() {} },
  controls: { enabled: true, target: new THREE.Vector3(...origin) },
  toScreen(p) { const v = p.clone().project(camera); return { x: 540 + v.x * 500, y: 265 - v.y * 250, front: Math.abs(v.z) < 1 }; },
  rayAt(x,y) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((x-540)/500,(265-y)/250), camera); return rc.ray; },
};
const gallery = galleryFor(st);
const frame = () => { gallery.frame(110); scene.updateMatrixWorld(); };
setShow({ block: "all", at: origin });
frame();
const samples = gallerySpots(st);
assert.equal(new Set(samples.map((s) => s.model)).size, 68);
for (const { x, y, model } of samples) {
  const hit = pickGallery(st, x, y);
  assert.equal(hit?.model, model);
  assert.equal(hit.placed, false);
  assert.deepEqual(hit.normal, [0,0,1]);
}
const select = (model, placed = false) => {
  const { x, y } = gallerySpots(st).find((p) => p.model === model && p.placed === placed);
  return pickGallery(st, x, y);
};
const hit = select("smooth_quartz_A");
assert.equal(hit.label, "Smooth quartz A · Satin");
const count = laid.length;
assert(placeGallery(st, hit));
assert.equal(laid.length, count+1);
assert(!placeGallery(st, hit), "reject a second cube on an occupied cell");
const copy = select(hit.model, true);
assert.deepEqual(copy.cell, [hit.cell[0], hit.cell[1], hit.cell[2]+1]);
assert(laid.some((p) => p.id === "lab/smooth_quartz/A" && p.z === copy.cell[2] && p.x === copy.cell[0] && p.y === copy.cell[1]));
assert(scrapGallery(st, copy));
assert(!scrapGallery(st, copy));
assert.equal(laid.length, count);
assert(restoreGallery(st, copy));
assert(!restoreGallery(st, copy));
assert(scrapGallery(st, copy));
assert(scrapGallery(st, hit));
assert(!gallerySpots(st).some((p) => p.model === hit.model));
setShow({ block: "gold_block" });
frame();
assert(!restoreGallery(st, hit), "cannot restore a sample into a different layout");
const gold = gallerySpots(st).filter(p => p.model === "gold_block_B");
assert.equal(gold.length, 10);
const loose = gold.at(-1), looseHit = pickGallery(st, loose.x, loose.y);
assert.equal(looseHit.cell[2], origin[2] + 2);
assert(scrapGallery(st, looseHit));
assert.equal(gallerySpots(st).filter(p => p.model === "gold_block_B").length, 9);
assert(restoreGallery(st, looseHit));
setShow({ block: "all" });
frame();
assert(!gallerySpots(st).some((p) => p.model === hit.model));
assert(restoreGallery(st, hit));
const dest = gallerySpots(st).find((p) => p.model === "diamond_block_C");
assert(placeGallery(st, hit, dest.x, dest.y));
assert.equal(pickGallery(st, dest.x, dest.y).model, hit.model);
assert(scrapGallery(st, select(hit.model, true)));
obstacle = true;
assert.equal(pickGallery(st, dest.x, dest.y), null, "terrain blocks the wall");
obstacle = false;
const lamp = { id: "test", kind: "warm", x: hit.cell[0], y: hit.cell[1], z: hit.cell[2]+1 };
setShow({ puts: [lamp] });
frame();
assert.equal(select(hit.model), null, "cannot click through a lamp");
assert(!placeGallery(st, hit));
const lp = gallery.spots()[0];
canvas.dispatchEvent(Object.assign(new Event("pointerdown"), { clientX: lp.x, clientY: lp.y, button: 0 }));
assert.equal(st.controls.enabled, false);
window.dispatchEvent(new Event("pointerup"));
assert.equal(st.controls.enabled, true);
setShow({ puts: [] });
frame();
const ground = st.toScreen(new THREE.Vector3(-19.5, 0, -27.5));
assert(placeGallery(st, hit, ground.x, ground.y));
assert.deepEqual(select(hit.model, true).cell, [-20, 0, -28]);
assert(!placeGallery(st, hit, 0, 0));
camera.position.set(-1, 3, -34.5);
camera.lookAt(-11.5, 3, -34.5);
camera.updateMatrixWorld();
const side = select("lava_still_B");
assert.deepEqual(side.normal, [1,0,0]);
assert(placeGallery(st, side));
assert.deepEqual(select("lava_still_B", true).cell, [side.cell[0]+1,side.cell[1],side.cell[2]]);
assert.equal(select("lava_still_B", true).model, "lava_still_B");
gallery.clear();
assert.equal(pickGallery(st, dest.x, dest.y), null);
freeGallery(st);
console.log("PASS 68 gallery identities, negative coordinates, placement on faces and terrain, lighting cells, undo, layout switching, occlusion and lamp drag");
