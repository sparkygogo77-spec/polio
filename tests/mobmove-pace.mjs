// 🏃 MOBMOVE: the pace, stride, swim-speed and clip-readout helpers. Node 24, no server.
import assert from "node:assert/strict";
import { clipReadout, speedForDistance, strideCadence, swimFor, MOVE_TUNE } from "../src/features/creatures/moveTune.ts";

const c = (name, clip) => ({ name, clip, rate: 1.2, time: 3.4, duration: 5 });
const same = clipReadout([c("mammoth_a", "idle"), c("mammoth_b", "idle"), c("mammoth_c", "idle")]);
assert.equal(same.same, true);
const diff = clipReadout([c("mammoth_a", "walk_roam"), c("mammoth_b", "walk_roam"), c("mammoth_c", "idle")]);
assert.equal(diff.same, false);
assert.equal(diff.summary, "3 mammoths: 2 play walk_roam, 1 plays idle");
assert.equal(diff.lines[0], "walk_roam, 1.2x, 3.4 s of 5.0 s");

const base = strideCadence(1, 2, 1, 1);
assert.equal(base.speed, 2);
const quick = strideCadence(1, 2, 0.5, 2);
assert.equal(quick.speed, quick.stride * quick.cadence);
assert.equal(quick.speed, base.speed);
const big = strideCadence(3, 2, 1, 1);
assert.ok(big.stride > base.stride && big.cadence < base.cadence);

let last = -1;
for (let d = 0; d <= 60; d++) { const v = speedForDistance(d, 4, 40, 1, 6); assert.ok(v >= last && v >= 1 && v <= 6); last = v; }
assert.equal(speedForDistance(40, 4, 40, 1, 6), 6);
assert.ok(speedForDistance(30, 4, 40, 1, 6) < 6);

assert.equal(swimFor(["cruise", "sprint"], { cruise: 1, sprint: 5 }, MOVE_TUNE.sharkFar).move, "sprint");
assert.equal(swimFor(["cruise", "sprint"], { cruise: 1, sprint: 5 }, 2).move, "cruise");
assert.ok(swimFor(["swim"], { swim: 2 }, 90).speed > swimFor(["swim"], { swim: 2 }, 2).speed);
console.log("mobmove-pace: PASS");
