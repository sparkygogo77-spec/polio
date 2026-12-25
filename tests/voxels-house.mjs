/**
 * LIVE-05R: the light's copy of the block world (light/voxels.ts) is made anew when the villager sets or razes a house
 * wall, though the World object stays the same (`oneWorld` keeps it) and the camera stands still.
 * Runs the real voxels.ts and the real Companion `lay`/`raze` in Node; their other imports are empty. The clock is a
 * stand-in, so "3 ms a frame" is always the same few rows.
 *
 *   node tests/voxels-house.mjs
 *
 * Red on base: no `invalidate`, and a wall set or razed was missed until the camera moved 24 blocks.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";
import * as T from "three";

const VOX = new URL("../src/features/models/light/voxels.ts", import.meta.url).href, MAN = new URL("../src/features/creatures/companion/companion.ts", import.meta.url).href;
const compiled = Object.fromEntries([VOX, MAN].map((u) => [u, ts.transpileModule(readFileSync(new URL(u), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText]));
const names = new Set(Object.values(compiled).flatMap((s) => [...s.matchAll(/^import \{([^}]*)\} from/gm)].flatMap((m) => m[1].split(",").map((n) => n.trim().split(" as ")[0]))));
const REAL = { CHUNK: "16", COLOURS: '{ dirt: "#6b4a2e", oak_planks: "#b8945f" }', START: "{}", treesOf: "() => []", colourOf: '() => "#888888"', labOf: "(st) => st.lab ?? null" };
registerHooks({
  resolve: (spec, ctx, next) => (ctx.parentURL === VOX || ctx.parentURL === MAN) && spec !== "three" ? { url: "stub:any", shortCircuit: true } : next(spec, ctx),
  load(url, ctx, next) {
    if (compiled[url]) return { format: "module", shortCircuit: true, source: compiled[url] };
    if (url === "stub:any") return { format: "module", shortCircuit: true, source: [...names].filter(Boolean).map((n) => `export const ${n} = ${REAL[n] ?? "class {}"};`).join("\n") };
    return next(url, ctx);
  },
});
const { Voxels, VW, VH } = await import(VOX), { Companion } = await import(MAN);

let clock = 0; performance.now = () => clock++;
const CAM = new T.Vector3(0, 0, 0);
/** A `place` World, kept as one object, over walls that change under it ("x,y,z"). */
function place(walls) {
  const wall = (x, y, z) => walls.has([x, y, z].map(Math.floor).join());
  return { kind: "place", seed: 1, heightAt: () => 0, solid: (x, y, z) => y < 0 || wall(x, y, z), fillAt: (x, y, z) => (y < 0 || wall(x, y, z) ? "solid" : "air"), blockAt: (x, y, z) => (wall(x, y, z) ? "oak_planks" : y < 0 ? "dirt" : "air") };
}
/** What the graphics card is handed for a block, and for its 4-block brick. */
const cell = (v, x, y, z) => v.vox.image.data[x - v.min.x + VW * (y - v.min.y + VH * (z - v.min.z))];
const brick = (v, x, y, z) => v.brick.image.data[((x - v.min.x) >> 2) + (VW / 4) * (((y - v.min.y) >> 2) + (VH / 4) * ((z - v.min.z) >> 2))];
/** Frames until a copy is whole (each frame also does `also`); fails when it never is. */
function settle(v, w, also = () => {}) { for (let n = 1; n <= 400; n++) { if (v.follow(w, CAM)) return n; also(); } assert.fail("the copy never ended"); }
const quiet = (v, w) => { const { built } = v, ver = v.vox.version; for (let i = 0; i < 200; i++) assert.equal(v.follow(w, CAM), false); assert.equal(v.built, built); assert.equal(v.vox.version, ver); };
function ready() { const walls = new Set(), w = place(walls), v = new Voxels(); settle(v, w); assert.equal(v.built, 1); return { walls, w, v }; }

test("nothing changed: no new copy", () => { const { v, w } = ready(); quiet(v, w); });
test("a wall set, then razed: copied and uploaded, camera still", () => {
  const { v, w, walls } = ready(), min = v.min.clone();
  assert.equal(cell(v, 4, 9, 4), 0); assert.equal(brick(v, 4, 9, 4), 0);
  walls.add("4,9,4"); quiet(v, w); assert.equal(cell(v, 4, 9, 4), 0); // the World is the same object: only invalidate tells
  let ver = v.vox.version; const bv = v.brick.version;
  v.invalidate(); settle(v, w);
  assert.equal(v.built, 2); assert.ok(cell(v, 4, 9, 4) > 0); assert.equal(brick(v, 4, 9, 4), 1);
  assert.ok(v.vox.version > ver); assert.ok(v.brick.version > bv); assert.ok(v.min.equals(min));
  quiet(v, w);
  walls.clear(); v.invalidate(); settle(v, w);
  assert.equal(cell(v, 4, 9, 4), 0); assert.equal(brick(v, 4, 9, 4), 0); quiet(v, w);
});
test("a wall set behind a copy in progress: that copy ends, and one more has the wall", () => {
  const { v, w, walls } = ready();
  v.invalidate(); for (let i = 0; i < 5; i++) assert.equal(v.follow(w, CAM), false);
  walls.add("4,9,-63"); v.invalidate(); // a row already copied
  settle(v, w); assert.equal(cell(v, 4, 9, -63), 0);
  settle(v, w); assert.ok(cell(v, 4, 9, -63) > 0); assert.equal(v.built, 3); quiet(v, w);
});
test("a wall every frame: copies still end", () => {
  const { v, w } = ready(), alone = (v.invalidate(), settle(v, w));
  v.invalidate();
  for (let i = 0; i < 3; i++) assert.ok(settle(v, w, () => v.invalidate()) <= alone + 1);
});
test("another World while changed: one copy does for both", () => {
  const { v } = ready(), w = place(new Set(["4,9,4"]));
  v.invalidate(); settle(v, w); assert.ok(cell(v, 4, 9, 4) > 0); quiet(v, w);
});
test("the villager's own lay and raze tell the light", () => {
  let told = 0;
  const man = Object.assign(Object.create(Companion.prototype), {
    st: { lab: { voxels: { invalidate: () => { told++; } } }, sun: {}, gen: null, scene: new T.Scene() }, site: { x: 0.5, y: 0, z: 0.5 }, plan: [[0, 0, 0], [1, 0, 0]], built: 0, blocks: [], laid: new Map(), needs: {},
    one: new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()),
  });
  man.lay(); assert.equal(told, 1); assert.equal(man.wallAt(0.5, 0.5, 0.5), true);
  man.lay(); assert.equal(told, 2);
  man.raze(); assert.equal(told, 3); assert.equal(man.hasHouse, false);
  man.st.lab = null; man.lay(); man.raze(); // no light workshop yet: fine
});
