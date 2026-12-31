// No server. node --import ./tests/lib/ts-resolve.mjs tests/crater-sim-guards.mjs
// Covers: src/features/play/craterSim.ts
import assert from "node:assert/strict";
import { computeRayGunSplash, craterPlan } from "../src/features/play/craterSim.ts";
import { PHYSICS_DEFAULTS } from "../src/features/play/physicsSettings.ts";

const crater = { radius: 3, depth: 2, rim: true, layers: true, debris: 0 };
const EMPTY = { cells: [], floor: [] };
const BAD = [NaN, Infinity, -Infinity];

/* ── craterPlan ── */
for (const bad of [0, -1, ...BAD]) {
  assert.deepEqual(craterPlan([0, 0, 0], { ...crater, radius: bad }), EMPTY, `radius ${bad}`);
  assert.deepEqual(craterPlan([0, 0, 0], { ...crater, depth: bad }), EMPTY, `depth ${bad}`);
}
for (const bad of BAD) for (const axis of [0, 1, 2]) {
  const at = [0, 0, 0]; at[axis] = bad;
  assert.deepEqual(craterPlan(at, crater), EMPTY, `centre axis ${axis} ${bad}`);
}
const places = p => [...p.cells, ...p.floor.map(f => f.at)];
for (const centre of [[0, 0, 0], [-0, -0, -0], [4, 7, -3]]) {
  const plan = craterPlan(centre, { ...crater, radius: 2.5 });
  assert.ok(plan.cells.length && plan.floor.length);
  for (const v of places(plan).flat()) assert.ok(Number.isInteger(v) && !Object.is(v, -0), `whole, never -0: ${v}`);
  assert.deepEqual(plan, craterPlan(centre, { ...crater, radius: 2 }));
}
// World places run through zero and below: the same crater, only moved.
const home = craterPlan([0, 0, 0], crater);
assert.ok(home.cells.length && home.floor.length, "a crater at 0,0,0");
for (const [cx, cy, cz] of [[-10, -5, -20], [-10, 0, 0], [0, -5, 0], [0, 0, -20], [10, 5, 20]]) {
  const move = ([x, y, z]) => [x + cx, y + cy, z + cz];
  assert.deepEqual(craterPlan([cx, cy, cz], crater),
    { cells: home.cells.map(move), floor: home.floor.map(f => ({ ...f, at: move(f.at) })) }, `centre ${cx},${cy},${cz}`);
}
assert.deepEqual(craterPlan([1, 5, 1], { ...crater, radius: 0.5 }).cells, [[1, 5, 1], [1, 4, 1]], "under a block wide: one column");
assert.deepEqual(craterPlan([0, 0, 0], { ...crater, radius: 1e9, depth: 1 }), craterPlan([0, 0, 0], { ...crater, radius: 64, depth: 1 }), "radius stops at 64");

/* ── computeRayGunSplash ── */
const sliders = scale => ({ ...PHYSICS_DEFAULTS, rayGunSplashScale: scale });
const splash = (blocks, scale = 1, radius = 2) => computeRayGunSplash([0, 0, 0], radius, blocks, sliders(scale));
const field = [];
for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) field.push({ at: [x, -1, z], kind: "stone" }, { at: [x, 0, z], kind: "snow_layer" });
const usual = splash(field);
assert.ok(usual.cleared.length && usual.scorched.length);

for (const bad of [...BAD, undefined, null, "2"]) assert.deepEqual(splash(field, bad), usual, `scale ${bad} is 1`);
for (const [given, meant] of [[-3, 0.5], [0, 0.5], [99, 2]]) assert.deepEqual(splash(field, given), splash(field, meant), `scale ${given} is ${meant}`);
for (const scale of [...BAD, undefined, -3, 0, 99]) {
  const { pushRadius, pushImpulse } = splash(field, scale);
  assert.ok(Number.isFinite(pushRadius) && pushRadius > 0 && Number.isFinite(pushImpulse));
}

// Bad blocks share the good blocks' columns, before and after them.
const broken = BAD.flatMap(v => [[0, v, 0], [v, 0, 0], [0, 0, v]]).map(at => ({ at, kind: "snow_layer" }));
assert.deepEqual(splash([...broken, ...field, ...broken]), usual, "a broken block does not spoil its column");

const none = splash([]);
for (const key of ["cleared", "scorched", "kept", "debris"]) assert.deepEqual(none[key], []);
assert.equal(none.maxDepth, 0);
assert.deepEqual(splash(new Array(5)), none, "a list of holes");
const holes = []; field.forEach((b, i) => { holes[i * 3] = b; });
assert.deepEqual(splash([...holes, null, {}]), usual, "holes between blocks");

// Tall columns under snow, listed bottom first. Count reads of `at` instead of timing, so a slow PC cannot fail it.
const tall = height => {
  let reads = 0;
  const blocks = [];
  const add = (at, kind) => blocks.push({ kind, get at() { reads++; return at; } });
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
    for (let y = -height; y < 0; y++) add([x, y, z], "stone");
    add([x, 0, z], "snow_layer");
  }
  const out = splash(blocks);
  assert.equal(out.cleared.length, 9);
  assert.equal(out.scorched.length, 9);
  for (const s of out.scorched) assert.equal(s.at[1], -1, "only the newly bared block is scorched");
  return reads / blocks.length;
};
const short = tall(100), long = tall(1000);
assert.ok(long < short * 1.1 && long < 20, `reads per block stay flat: ${short} then ${long}`);

console.log("ok  crater guards: bad sizes, whole blocks, splash scale, broken blocks, linear columns");
