// node tests/ads-perspective.mjs
// Covers: src/features/play/adsViewmodelRules.ts
import assert from "node:assert/strict";
import { solveAdsPerspective as solve } from "../src/features/play/adsViewmodelRules.ts";

const base = 70 * 0.88;
const unchanged = { fov: base, extraDist: 0 };
for (const eye of [0.205, 0.34, 0.62]) {
  for (const blend of [0, 0.25, 1]) assert.deepEqual(solve(base, eye, 0, blend), unchanged);
  assert.deepEqual(solve(base, eye, 1, 0), unchanged);
  assert.deepEqual(solve(base, eye, 1, 0.5), solve(base, eye, 0.5, 1));

  // Project equal-width marks at the rear and 30 cm farther down the barrel.
  function measure(p) {
    const { fov, extraDist } = solve(base, eye, p, 1);
    const focal = 1 / Math.tan(fov * Math.PI / 360);
    const rear = focal / (eye + extraDist);
    const front = focal / (eye + extraDist + 0.3);
    return { fov, extraDist, rear, ratio: rear / front };
  }
  let prev = measure(-0.5);
  assert.ok(eye + prev.extraDist > 0.01);
  for (let i = -24; i <= 50; i++) {
    const next = measure(i / 50);
    assert.ok(next.fov < prev.fov && next.extraDist > prev.extraDist);
    assert.ok(next.rear < prev.rear && next.ratio < prev.ratio);
    prev = next;
  }
  assert.deepEqual(solve(base, eye, 99, 2), solve(base, eye, 1, 1));
  assert.deepEqual(solve(base, eye, -99, 1), solve(base, eye, -0.5, 1));
  assert.deepEqual(solve(base, eye, 1, -1), unchanged);
  assert.deepEqual(solve(base, eye, NaN, 1), unchanged);
}
for (const bad of [NaN, Infinity, -100, 1e10]) {
  const { fov, extraDist } = solve(bad, bad, 1, 1);
  assert.ok(fov > 0 && fov < 180 && extraDist > 0 && extraDist <= 2);
}
console.log("ADS perspective passed");
