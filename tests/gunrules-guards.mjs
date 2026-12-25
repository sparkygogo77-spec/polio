/**
 * LIVE-34: a bad frame time, distance or damping cannot jam a gun, break its kick or make its damage no number.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/gunrules-guards.mjs
 *
 * Covers: src/features/play/gunRules.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { CLIP_S, GUN_1911, GunState, Recoil, damageAt, springGain } from "../src/features/play/gunRules.ts";
import { GUN_FEEL } from "../src/features/play/recoilAndPellets.ts";

const BAD = [NaN, Infinity, -Infinity, -1];
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const parts = (r) => [r.pitch, r.yaw, r.back, r.up, r.roll, r.vp, r.vy, r.vb, r.vu, r.vr, r.climb, r.drift];
const feel = (o = {}) => ({ weight: 1, shove: 1, damping: 0.8, climbDeg: 1, climbMax: 4, driftDeg: 0.3, side: 1, hold: 0.1, recover: 6, ...o });

test("bad frame times do not stop a reload: it ends on time and the rounds go in once", () => {
  const g = new GunState();
  g.pull(); g.step(0.5);
  assert.equal(g.reload(), true);
  const sounds = [];
  for (const bad of BAD) { sounds.push(...g.step(bad)); assert.equal(g.t, 0, `dt ${bad}`); }
  let time = 0;
  while (g.busy() && time < 5) { sounds.push(...g.step(0.05), ...g.step(NaN)); time += 0.05; }
  near(time, CLIP_S.g_reload, 0.051);
  assert.deepEqual(sounds, ["mag_release", "mag_out", "mag_in"]);
  assert.equal(g.mag, 8); assert.equal(g.reserve, 31);
  assert.equal(g.pull(), "shot");
});

test("a bad elapsed time does not stop the next shot", () => {
  for (const bad of BAD) {
    const g = new GunState();
    assert.equal(g.pull(), "shot");
    g.step(0.01, bad);
    assert.equal(g.pull(), "wait", "it is no free shot either");
    g.step(0.01, 0.2);
    assert.equal(g.pull(), "shot", `elapsed ${bad}`);
  }
});

test("the sandbox refill ignores bad times and still comes after 1.5 seconds", () => {
  const g = new GunState();
  g.mag = 0; g.chambered = false; g.reserve = 0;
  for (const bad of [...BAD, 0]) { g.stepSandboxAmmo(bad); assert.equal(g.refilling, false); assert.equal(g.loaded, 0); }
  g.stepSandboxAmmo(1); g.stepSandboxAmmo(NaN);
  assert.equal(g.refilling, true); assert.equal(g.loaded, 0);
  g.stepSandboxAmmo(0.6);
  assert.equal(g.loaded, 9); assert.equal(g.reserve, 32);
});

test("bad frame times leave the kick as it is, with and without a class", () => {
  for (const f of [null, feel()]) {
    const r = new Recoil(); r.feel = f;
    for (const bad of BAD) assert.equal(r.step(bad), false);
    r.kick(0, () => 0.7); r.step(0.01);
    const was = parts(r);
    for (const bad of [...BAD, 0]) { assert.equal(r.step(bad), true); assert.deepEqual(parts(r), was, `dt ${bad}`); }
    for (let i = 0; i < 600; i++) r.step(1 / 60);
    assert.equal(r.moving(), false, "it still settles");
  }
});

test("any damping or weight gives a sound kick that peaks and settles", () => {
  const odd = [0.999, 1, 1.5, 100, NaN, Infinity].map((damping) => feel({ damping }))
    .concat([0, -1, NaN, Infinity].map((weight) => feel({ weight, shove: weight })));
  for (const f of odd) {
    const r = new Recoil(); r.feel = f; r.kick(0, () => 0.7);
    let top = 0;
    for (let i = 0; i < 900; i++) { r.step(1 / 60); assert.ok(parts(r).every(Number.isFinite), JSON.stringify(f)); top = Math.max(top, r.pitch); }
    assert.ok(top > 1 && top < 10, `peak ${top}`);
    assert.equal(r.moving(), false);
  }
  /* no damping at all swings on, but never breaks or grows */
  for (const damping of [0, -2]) {
    const r = new Recoil(); r.feel = feel({ damping }); r.kick(0, () => 0.7);
    for (let i = 0; i < 900; i++) { r.step(1 / 60); assert.ok(parts(r).every(Number.isFinite)); assert.ok(Math.abs(r.pitch) < 10); }
  }
});

test("springGain is always a number over zero, and the real guns' values are as they were", () => {
  for (const z of [...BAD, 0, 0.5, 1, 2]) for (const w of [...BAD, 0, 1, 2]) { const g = springGain(w, z); assert.ok(Number.isFinite(g) && g > 0, `${w} ${z}`); }
  const old = (weight, z) => weight * Math.exp(-1) / Math.exp(-z / Math.sqrt(1 - z * z) * Math.acos(z));
  const classes = Object.values(GUN_FEEL);
  assert.ok(classes.length > 0);
  for (const f of classes) {
    assert.ok(f.damping > 0 && f.damping < 0.999 && f.weight > 0 && f.shove > 0, "no real gun is changed by the limits");
    assert.equal(springGain(f.weight, f.damping), old(f.weight, f.damping));
  }
});

test("damage is always a finite whole number, and good distances are as they were", () => {
  for (const head of [false, true]) {
    for (const d of [NaN, Infinity, -Infinity, undefined]) assert.equal(damageAt(d, GUN_1911, head), head ? 80 : 40, `${d}`);
    for (const d of [-1e300, -5, 0, 12, 20, 1e300]) assert.ok(Number.isInteger(damageAt(d, GUN_1911, head)));
  }
  assert.deepEqual([-5, 0, 12, 21, 30, 1e300].map((d) => damageAt(d, GUN_1911)), [40, 40, 40, 33, 25, 25]);
  for (const broken of [{ damage: NaN }, { falloff_start_blocks: NaN }, { headshot_x: Infinity }]) assert.ok(Number.isInteger(damageAt(20, { ...GUN_1911, ...broken }, true)));
});
