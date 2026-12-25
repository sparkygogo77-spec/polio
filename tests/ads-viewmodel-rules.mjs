// Covers: src/features/play/adsViewmodelRules.ts
import assert from "node:assert/strict";
import {
  adsPresets, resolveLeftHandOffset, sampleCoupledBreathing, sightGunLabel, solveAdsViewmodel, stepReloadBar,
} from "../src/features/play/adsViewmodelRules.ts";

/** @type {(keyof typeof adsPresets)[]} */
const guns = ["m1911", "deagle", "mp5", "ak74u", "m16", "awm", "olympia", "raygun_pap", "wunderwaffe"];
assert.deepEqual(Object.keys(adsPresets).sort(), guns.slice().sort());

// The sight editor calls a gun by its own name; its aiming family's name is only the fallback.
for (const [held, want] of [
  ["BO2 AN-94", "BO2 AN-94"], ["BO2 AN-94 /models/an 94.glb", "BO2 AN-94"], ["AN-94 https://a.test/b.glb", "AN-94"],
  ["AN-94 blob:http://a.test/1", "AN-94"], ["neon_gun_m16a2_v2.glb", "neon gun m16a2 v2"],
  ["/models/an94.glb", "M16"], ["  ", "M16"], ["", "M16"], [null, "M16"], [undefined, "M16"],
]) assert.equal(sightGunLabel("m16", held), want, String(held));

for (const gun of guns) {
  let last = solveAdsViewmodel(gun, 0);
  assert.equal(last.scale, 1);
  assert.equal(last.fov, 80);
  assert.deepEqual(solveAdsViewmodel(gun, -1), last);
  for (let i = 1; i <= 100; i++) {
    const view = solveAdsViewmodel(gun, i / 100);
    assert.ok(view.scale > last.scale && view.fov < last.fov, gun);
    assert.ok(view.yAnchor > last.yAnchor && view.yAnchor < 0, gun);
    last = view;
  }
  assert.ok(last.scale >= 1.55 && last.scale <= 2.1, gun);
  assert.ok(last.yAnchor >= -0.14 && last.yAnchor <= -0.04, gun);
  assert.equal(last.xAnchor, 0);
  assert.deepEqual(solveAdsViewmodel(gun, 2), last);

  const { hand, parts, minClearance } = adsPresets[gun];
  const boxes = Object.values(parts);
  const fit = resolveLeftHandOffset(hand, boxes, minClearance);
  assert.ok(fit.offset.y < 0 && fit.offset.z < 0, gun);
  assert.ok(fit.clearance >= minClearance, gun);
  // Check the actual translated corners independently of the reported gap.
  for (const part of boxes) {
    assert.ok(hand.max[1] + fit.offset.y <= part.min[1] - minClearance ||
      hand.max[2] + fit.offset.z <= part.min[2] - minClearance ||
      hand.min[0] >= part.max[0] + minClearance, gun);
  }
  assert.equal(resolveLeftHandOffset(fit.hand, boxes, minClearance).push, 0);
  const releasing = resolveLeftHandOffset(fit.hand, boxes, minClearance, fit.push);
  assert.ok(releasing.push > 0 && releasing.push < fit.push);
}

// Moving off the first obstruction can introduce a second collision.
/** @typedef {import("../src/features/play/adsViewmodelRules.ts").Box} Box */
/** @type {Box} */
const obstacle = { min: [0, -2, -8], max: [2, 1, 1] };
/** @type {Box} */
const lower = { min: [0, -6, -8], max: [2, -2, 1] };
/** @type {Box} */
const hand = { min: [0, 0, -1], max: [1, 1, 1] };
assert.ok(resolveLeftHandOffset(hand, [lower, obstacle], 1).hand.max[1] <= -7);

for (let frame = 0; frame <= 480; frame++) {
  const time = frame / 60;
  for (const blend of [0, 0.25, 0.5, 0.75, 1]) {
    const pose = sampleCoupledBreathing(time, blend);
    assert.deepEqual(pose.gun, pose.rightArm);
    assert.deepEqual(pose.gun, pose.leftHand);
  }
  const hip = sampleCoupledBreathing(time, 0).gun;
  const ads = sampleCoupledBreathing(time, 1).gun;
  assert.equal(hip.phase, ads.phase);
  assert.ok(Math.hypot(hip.y, hip.z) > 0);
  assert.equal(ads.y, hip.y / 4);
  assert.equal(ads.z, hip.z / 4);
}

let bar = stepReloadBar(0, -1);
const stages = new Set([bar.stage]);
for (let i = 1; i <= 100; i++) {
  const next = stepReloadBar(bar.progress, i / 100);
  assert.ok(next.progress > bar.progress);
  stages.add(next.stage);
  for (const stale of [0, -1, NaN, bar.progress, next.progress]) {
    assert.deepEqual(stepReloadBar(next.progress, stale), next);
  }
  bar = next;
}
assert.deepEqual([...stages], ["mag_out", "insert", "rack", "ready"]);
assert.deepEqual(stepReloadBar(0.9, 1.4), { stage: "ready", progress: 1 });
console.log("PASS: 9 ADS presets, hand clearance, coupled breathing and monotonic reload");
