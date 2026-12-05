// 🐾 GAITRESEARCH: walk-run from the Froude number, cadence from body size. No server: node tests/gait-research.mjs
import assert from "node:assert/strict";
import { froude, runs, walkTop, CADENCE_EXPONENT } from "../src/features/creatures/gait.ts";
import { strideCadence } from "../src/features/creatures/moveTune.ts";
assert.ok(Math.abs(froude(Math.sqrt(0.5 * 9.81 * 1), 1) - 0.5) < 1e-9);
assert.ok(Math.abs(walkTop(1) - Math.sqrt(0.5 * 9.81)) < 1e-9);
assert.equal(runs(2, 1), false, "2 m/s on a 1 m leg is a walk (Fr 0.41)");
assert.equal(runs(3, 1), true, "3 m/s on a 1 m leg is a run (Fr 0.92)");
assert.equal(runs(3, 4), false, "the same speed on a 4 m leg is still a walk: big bodies change gait later");
assert.ok(CADENCE_EXPONENT < -0.15 && CADENCE_EXPONENT > -0.21, "inside the quoted range");
const a = strideCadence(1, 2, 1, 1), b = strideCadence(8, 2, 1, 1);
assert.ok(b.cadence < a.cadence && b.cadence > Math.pow(8, -0.25), "a big body steps slower, but less than size^-0.25");
console.log("gait-research passed");
