// 🐘 MOBMASS: weight, the passing ladder and its two settings, part stages, trunks are not ground. No server.
// Run: node tests/mobmass.mjs
import assert from "node:assert/strict";
import { weightOf, passes, partStage, LADDER, MASS_DEFAULTS } from "../src/features/creatures/mass.ts";
import { Place } from "../src/features/creatures/place.ts";
import { freshStatus, hitPart, revive } from "../src/features/creatures/status.ts";

assert.ok(weightOf(2) > weightOf(1) && weightOf(2) === 8 * weightOf(1), "size cubed");
assert.ok(weightOf(2, "baby") < weightOf(2, "young") && weightOf(2, "young") < weightOf(2), "age");

for (let w = 0; w <= 100; w += 0.5) {
  const got = LADDER.map((t) => passes(w, t, MASS_DEFAULTS));
  got.forEach((g, i) => { if (g && i) assert.ok(got[i - 1], `weight ${w}: ${LADDER[i]} without ${LADDER[i - 1]}`); });
}
const s = MASS_DEFAULTS, heavier = { ...s, flattenAt: 5 }, bigger = { ...s, dragSize: 6 };
assert.ok(passes(10, "trees", s) && !passes(10, "trees", heavier), "flattenAt changes flattening");
assert.equal(passes(70, "mountains", s), passes(70, "mountains", heavier), "flattenAt leaves mountains");
assert.ok(passes(70, "mountains", s) && !passes(70, "mountains", bigger), "dragSize changes mountains");
for (const t of LADDER.filter((x) => x !== "mountains")) assert.equal(passes(10, t, s), passes(10, t, bigger), "dragSize leaves " + t);

assert.deepEqual([20, 14, 7, 0].map((hp) => partStage(hp, 20)), ["intact", "scuffed", "cracked", "broken"]);
const st = freshStatus();
assert.equal(st.parts, undefined, "no record before a hit");
assert.equal(hitPart(st, "head"), 16);
assert.deepEqual(Object.keys(st.parts), ["head"]);
revive(st);
assert.equal(st.parts, undefined);

// one column: dirt, then three logs and leaves
const cells = new Uint16Array([1, 2, 2, 2, 3]);
const p = new Place({ v: 1, id: "t", name: "t", biome: "t", x: 0, z: 0, w: 1, d: 1, y0: 62, h: 5, sea: 62, solid: 0, palette: ["minecraft:air", "minecraft:dirt", "minecraft:oak_log|axis=y", "minecraft:oak_leaves"], data: "" }, cells);
assert.equal(p.groundAt(0, 0), 1, "ground is under the trunk");
assert.equal(p.topAt(0, 0), 5, "the camera still sees the tree");

console.log("mobmass: all passed");
