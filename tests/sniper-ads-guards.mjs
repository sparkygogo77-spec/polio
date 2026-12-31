// No server. node --import ./tests/lib/ts-resolve.mjs tests/sniper-ads-guards.mjs
// Covers: src/features/play/sniperAds.ts
import assert from "node:assert/strict";
import { advanceAds, preset, sampleAds } from "../src/features/play/sniperAds.ts";

const NOT_REAL = [NaN, Infinity, -Infinity];
const p = preset("sniper_scope"); // in 340 ms, out 220 ms, 14° view
const near = (a, b, name) => assert.ok(Math.abs(a - b) < 1e-12, `${name}: ${a} not ${b}`);

/* ── advanceAds ── */
near(advanceAds(0, true, 34, p), 0.1, "in");
near(advanceAds(1, false, 22, p), 0.9, "out");
assert.equal(advanceAds(0.9, true, 1000, p), 1);
assert.equal(advanceAds(0.1, false, 1000, p), 0);
assert.equal(advanceAds(1 - 1e-10, true, 0, p), 1, "snaps the last hair");

for (const aiming of [true, false]) {
  for (const ms of [...NOT_REAL, -1, 0]) assert.equal(advanceAds(0.4, aiming, ms, p), 0.4, `${ms} ms waits`);
  for (const [bad, meant] of [[NaN, 0], [-Infinity, 0], [-3, 0], [-0, 0], [Infinity, 1], [7, 1]]) {
    assert.equal(advanceAds(bad, aiming, 34, p), advanceAds(meant, aiming, 34, p), `progress ${bad} is ${meant}`);
  }
  for (const time of [...NOT_REAL, -100, 0]) for (const ms of [16, 0, NaN]) {
    assert.equal(advanceAds(0.4, aiming, ms, { ...p, enter: time, exit: time }), aiming ? 1 : 0, `aim time ${time} snaps`);
  }
}
for (const from of [0, -0, NaN]) assert.ok(Object.is(advanceAds(from, false, 0, p), 0), `${from} rests at +0`);
{
  // One broken frame must not stop the aim for good.
  let t = 0;
  for (const ms of [16, NaN, Infinity, -1, ...Array(30).fill(16)]) t = advanceAds(t, true, ms, p);
  assert.equal(t, 1);
}

/* ── sampleAds ── */
const full = sampleAds(p, 1, 70), hip = sampleAds(p, 0, 70);
near(full.zoom, 0.2, "zoom");
near(full.pull, 0.03, "pull");
near(full.walk, 0.45, "walk");
near(sampleAds(p, 0.5, 70).aim, 0.5, "half way");
for (const [bad, meant] of [[NaN, hip], [-Infinity, hip], [-2, hip], [-0, hip], [Infinity, full], [3, full]]) {
  assert.deepEqual(sampleAds(p, bad, 70), meant, `progress ${bad}`);
}
for (const lens of [...NOT_REAL, 0, -0, -70, undefined]) {
  assert.deepEqual(sampleAds(p, 1, lens), { ...full, zoom: 1 }, `lens ${lens} does not zoom`);
  assert.equal(sampleAds(p, 0.5, lens).zoom, 1);
}

// Every setting that can go below 0, at the hip.
const low = { ...p, pull: -6, lean: -4, x: -10, y: -10, z: -10, tilt: -45, handling: -100, shot: -100 };
for (const progress of [0, -0, NaN, -1]) for (const [key, value] of Object.entries(sampleAds(low, progress, 70))) {
  const rest = ["zoom", "ambient", "handling", "shot", "walk", "slide"].includes(key) ? 1 : 0;
  assert.ok(Object.is(value, rest), `${key} at progress ${progress}: ${Object.is(value, -0) ? "-0" : value}`);
}
near(sampleAds(low, 1, 70).x, -0.1, "real negatives still move it");
near(sampleAds(low, 1, 70).tilt, -Math.PI / 4, "and tilt it");

console.log("ok  sniper aim guards: broken frames, aim times, progress and lens, no -0 at the hip");
