// Run with node --import ./tests/lib/ts-resolve.mjs tests/held-position.mjs
import assert from "node:assert/strict";
import { Group } from "three";
import { defaultHip, cleanHip, poseFor, setPose, placeGun } from "../src/features/models/held/place.ts";
const memory = new Map();
globalThis.localStorage = { setItem: (k, v) => memory.set(k, v), getItem: k => memory.get(k) ?? null, removeItem: k => memory.delete(k) };
assert.equal(cleanHip({ yaw: 400 }).yaw, 15);
assert.deepEqual(cleanHip({ size: NaN, roll: -Infinity }), defaultHip);
const fit = { grip: [.2, .1, 0], sight: [.46, .19, 0], scale: 1.2, long: true };
const draw = (mode, aim, load = 0) => {
  const h = new Group();
  placeGun(h, fit, aim, undefined, fit.sight, load, undefined, mode);
  return h.matrix.toArray();
};
const aim = draw("rest", 1), rest = draw("rest", 0), loading = draw("rest", 0, 1);
assert(setPose("rest", { ...defaultHip, size: 13, yaw: 4, pitch: -4, roll: 12 }));
assert.notDeepEqual(rest, draw("rest", 0));
assert.deepEqual(draw("walk", 0), draw("rest", 0));
assert(setPose("walk", { ...defaultHip, reach: -5 }));
assert(setPose("fly", { ...defaultHip, size: 12, yaw: -7 }));
assert.notDeepEqual(draw("walk", 0), draw("fly", 0));
for (const m of ["rest", "walk", "fly"]) {
  assert.deepEqual(draw(m, 1), aim);
  assert.deepEqual(draw(m, 0, 1), loading);
}
assert.equal(memory.size, 3);
setPose("fly"); setPose("walk"); setPose("rest");
assert.deepEqual(poseFor("fly"), defaultHip);
assert.deepEqual(draw("walk", 0), rest);
console.log("PASS pose presets and reset, aim and reload remain aligned");
