// node tests/sniper-ads-tuning.mjs
// Covers: src/features/play/sniperAds.ts, src/features/play/SniperAdsPanel.tsx, src/features/play/gun.ts
import assert from "node:assert/strict";
import { advanceAds, sampleAds, preset, restoreProfile, sniperSight } from "../src/features/play/sniperAds.ts";

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);
for (const [id, fov, pull, lean] of [
  ["iron", 60, 0, 0], ["red_dot", 48, .01, .005],
  ["acog", 28, .02, .01], ["sniper_scope", 14, .03, .02],
]) {
  const p = preset(id);
  for (const lens of [70, 95]) {
    const full = sampleAds(p, 1, lens);
    close(full.zoom * lens, fov);
    close(full.pull, pull);
    close(full.lean, lean);
    close(full.walk, p.walk);
    close(full.slide, p.slide);
  }
  let t = 0;
  for (let i = 0; i < 4; i++) {
    t = advanceAds(t, true, p.enter / 4, p);
    close(sampleAds(p, t, 70).aim, [.15625, .5, .84375, 1][i]);
  }
  for (let i = 0; i < 4; i++) {
    t = advanceAds(t, false, p.exit / 4, p);
    close(sampleAds(p, t, 70).aim, [.84375, .5, .15625, 0][i]);
  }
  const mid = advanceAds(0, true, p.enter / 2, p);
  close(advanceAds(mid, false, 0, p), mid);
  close(advanceAds(mid, false, p.exit / 2, p), 0);
}
console.log("ok  Four sight lenses, pull-in, lean, smooth enter/exit and reversal");

const p = { ...preset("iron"), ambient: 80, shot: 50, handling: -100, heartbeat: 120, breath: 55,
  walk: .4, slide: 1.2, tilt: 30, x: 4, y: -2, z: 1, blur: 6, vignette: 80 };
for (const t of [0, .5, 1]) {
  const s = sampleAds(p, t, 80);
  close(s.ambient, 1 - .8 * t);
  close(s.shot, 1 + .5 * t);
  close(s.handling, 1 - t);
  close(s.heartbeat, 1.2 * t);
  close(s.breath, .55 * t);
  close(s.walk, 1 - .6 * t);
  close(s.slide, 1 + .2 * t);
  close(s.tilt, Math.PI / 6 * t);
  close(s.x, .04 * t);
  close(s.y, -.02 * t);
  close(s.z, .01 * t);
  close(s.blur, 6 * t);
  close(s.vignette, .8 * t);
}
console.log("ok  Audio mix, walk and slide ratios, position, tilt and peripheral effects");

assert.equal(sniperSight("1911", "scope", false), null);
assert.equal(sniperSight("awm", "off", false), "iron");
assert.equal(sniperSight("barrett", "ACOG", true), "acog");
assert.equal(sniperSight("l96", "", true), "red_dot");
assert.equal(sniperSight("M82", "", false), "sniper_scope");
assert.equal(advanceAds(.1, true, 1, { ...p, enter: 0 }), 1);
assert.equal(advanceAds(.8, false, 1, { ...p, exit: 0 }), 0);
assert.deepEqual(restoreProfile("iron", { fov: NaN, walk: -3, shot: "bad" }), { ...preset("iron"), walk: .2 });
assert.deepEqual(restoreProfile("iron", JSON.parse(JSON.stringify(p))), p);
assert.equal(preset("iron").x, 0);
assert.ok(preset("acog", "Quick").enter < preset("acog", "Steady").enter);
console.log("ok  Sight selection, instant timing, presets and stored profile validation");
