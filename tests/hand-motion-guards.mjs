/**
 * LIVE-48: the held hand (play/hand.ts) survives bad frame times, looks and steps, and moves exactly as before otherwise.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/hand-motion-guards.mjs
 *
 * Covers: src/features/play/hand.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { HandMotion, crackStage, easeFov, rayBlocks } from "../src/features/play/hand.ts";

const FT = 1 / 60, BAD = [NaN, Infinity, -Infinity, -1, 0], BROKEN = [NaN, Infinity, -Infinity, undefined, 1e308];
const numbers = v => typeof v === "number" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(numbers) : [];
const healthy = (hand, pose, why) => {
  assert.ok(numbers(pose).every(Number.isFinite), `${why}: pose ${JSON.stringify(pose)}`);
  assert.ok(numbers({ ...hand }).every(Number.isFinite), `${why}: kept ${JSON.stringify(hand)}`);
};
/** Walks, looks about, swings, punches and slides: one pose a frame. */
function story(hand, frames, each) {
  for (let i = 0; i < frames; i++) {
    if (i % 40 === 10) { hand.fists = i > 200; hand.swing(); }
    const slide = i > 120 && i < 160 ? { active: true, blend: .7, cfg: { swayDamping: .8 } } : undefined;
    const pose = hand.step(i % 7 ? FT : .031, { yaw: Math.sin(i / 9) * 1.4, pitch: Math.cos(i / 13) * .5 },
      { dx: Math.sin(i / 30) * .07, dz: -.06 }, i % 90 < 70, slide);
    each?.(pose, i);
  }
  return hand;
}

test("sway, bob, swing, punch and lantern are what they were", () => {
  const seen = {};
  story(new HandMotion(), 300, (pose, i) => { if (WANT[i]) seen[i] = numbers(pose); });
  for (const [i, want] of Object.entries(WANT)) want.forEach((v, k) =>
    assert.ok(Math.abs(seen[i][k] - v) < 1e-9, `frame ${i} number ${k}: ${seen[i][k]}, was ${v}`));
});

test("a bad frame time passes no time", () => {
  for (const dt of BAD) {
    const hand = story(new HandMotion(), 55), look = { yaw: hand.lastYaw, pitch: hand.lastPitch };
    const was = structuredClone({ ...hand });
    healthy(hand, hand.step(dt, look, { dx: 0, dz: 0 }, true), `dt ${dt}`);
    assert.deepEqual({ ...hand }, was, `dt ${dt}`);
    story(hand, 60, (pose, i) => healthy(hand, pose, `dt ${dt}, ${i} frames on`));
  }
});

test("a broken look or step never sticks", () => {
  for (const bad of BROKEN) for (const key of ["yaw", "pitch", "dx", "dz", "blend", "swayDamping"]) for (const warm of [0, 55]) {
    const hand = story(new HandMotion(), warm), v = { yaw: .2, pitch: .1, dx: .05, dz: 0, blend: .5, swayDamping: 1, [key]: bad };
    const why = `${key} ${bad} after ${warm}`;
    for (let i = 0; i < 3; i++) healthy(hand, hand.step(FT, v, v, true, { active: false, blend: v.blend, cfg: v }), why);
    story(hand, 60, pose => healthy(hand, pose, `${why}, later`));
  }
});

test("a broken first look does not make the hand lurch at the first real one", () => {
  const hand = new HandMotion(), still = { dx: 0, dz: 0 };
  hand.step(FT, { yaw: NaN, pitch: NaN }, still, true);
  const pose = hand.step(FT, { yaw: 2, pitch: .5 }, still, true);
  assert.deepEqual(pose.sway, [0, 0]);
  assert.deepEqual(hand.lookV, [0, 0]);
});

test("a very short frame still moves the swing on", () => {
  const hand = new HandMotion(), look = { yaw: 0, pitch: 0 }, still = { dx: 0, dz: 0 };
  hand.swing();
  const first = hand.step(1e-6, look, still, true), second = hand.step(1e-6, look, still, true);
  // Six ticks of .05 s make a swing, so a frame of 1e-6 s is 1e-6 / .3 of it.
  assert.ok(Math.abs(first.swing - 1e-6 / .3) < 1e-12, `first ${first.swing}`);
  assert.ok(Math.abs(second.swing - 2e-6 / .3) < 1e-12, `second ${second.swing}`);
  assert.ok(second.arm.z < first.arm.z && first.arm.z < 0, "the arm moves too");
});

test("very short and very long frames stay in range", () => {
  const hand = new HandMotion();
  for (const dt of [1e-300, 1e-7, 1e-5, 5, 1e300, FT])
    for (const yaw of [0, 3]) healthy(hand, hand.step(dt, { yaw, pitch: 0 }, { dx: 1, dz: 1 }, true), `dt ${dt}`);
});

test("the look and step speeds are updated in place", () => {
  const hand = new HandMotion(), { lookV, lastV } = hand;
  story(hand, 30);
  assert.equal(hand.lookV, lookV);
  assert.equal(hand.lastV, lastV);
  assert.ok(lookV[0] !== 0 && lastV[1] !== 0);
});

test("easeFov: half the gap a tick, and bad numbers never reach the camera", () => {
  assert.ok(Math.abs(easeFov(70, 80, .05) - 75) < 1e-9);
  assert.equal(easeFov(79.995, 80, FT), 80);
  for (const dt of BAD) assert.equal(easeFov(70, 80, dt), 70, `dt ${dt}`);
  for (const bad of [NaN, Infinity, -Infinity]) {
    assert.equal(easeFov(70, bad, FT), 70);
    assert.equal(easeFov(bad, 80, FT), 80);
    assert.equal(easeFov(bad, 80, NaN), 80);
  }
});

test("crackStage: 0 to 9, and 0 for a block with no real break time", () => {
  assert.deepEqual([0, .45, .89, 5, -1].map(t => crackStage(t, .9)), [0, 5, 9, 9, 0]);
  for (const total of [0, -1, NaN, Infinity]) assert.equal(crackStage(1, total), 0, `total ${total}`);
  for (const t of [NaN, Infinity, -Infinity]) assert.equal(crackStage(t, 1), 0, `t ${t}`);
});

test("rayBlocks: a bad reach hits nothing and asks nothing", () => {
  const o = [.5, 1.5, .5], d = [0, -1, 0];
  assert.deepEqual(rayBlocks(o, d, 4, (x, y) => y < 0), { at: [0, -1, 0], face: [0, 1, 0], dist: 1.5 });
  assert.equal(rayBlocks(o, d, 1, (x, y) => y < 0), null);
  for (const reach of [NaN, Infinity, -Infinity, 0, -4])
    assert.equal(rayBlocks(o, d, reach, () => assert.fail("asked")), null, `reach ${reach}`);
});

/** Poses of `story` recorded from the code before LIVE-48 (frame: every number of the pose, in order). */
const WANT = {
  15: [-0.0090185593, 0.013051199363, 0.045204601523, -0.03144747233, 0.004733814802, 0.001122166487, 0.381111111111, 0, -0.279845410663, -0.268911116263, -0.372422326345, 1.139652222954, -0.153809638746, -0.562657393357, -0.083022903067, -0.025472936699, -0.152891620322],
  55: [0.00958509383, 0.043402807509, 0.044284851488, -0.04642148793, 0.004637498803, 0.002434739996, 0.333333333333, 0, -0.29118592985, -0.186839269038, -0.346410161514, 1.185835749316, -0.119387552184, -0.286884455831, 0.076834472428, 0.031031224032, 0.240929646047],
  100: [-0.011055802133, -0.013376490813, -0.029299434226, -0.065959780906, -0.003068229577, 0.004625399918, 0.706666666667, 0, -0.144001632622, -0.336873775273, -0.31861196721, 0.586437277415, -0.349065183488, 0.485452777294, -0.032989976383, -0.028312093872, 0.811090342802],
  140: [0.004240532774, -0.015977702694, 0.000299954591, -0.000223229531, 0.000031411171, 0.000008691412, 0.706666666667, 0, -0.144001632622, -0.336873775273, -0.31861196721, 0.586437277415, -0.349065183488, -0.193989484594, 0.050024675947, 0.05176614269, -0.108181497099],
  175: [-0.006263162837, 0.042471008842, 0.00000124084, -9.23447e-7, 1.2994e-7, 3.5954e-8, 0.381111111111, 0, -0.279845410663, -0.268911116263, -0.372422326345, 1.139652222954, -0.153809638746, -0.568236031925, -0.024165197202, -0.033797558177, -0.521909223034],
  215: [0.006800533266, -0.004159815957, 0.008116401125, -0.098560682013, 0.000849947538, 0.008711024716, 0.381111111111, 0.902214910703, 0, 0, 0, 0, 0, 0, 0, 0.007333361239, 0.822271804164],
  299: [0.008705838403, 0.008813302706, -0.001461354203, -0.099548076303, -0.000153032654, 0.008564714175, 0.603333333333, 0.442803284709, 0, 0, 0, 0, 0, 0, 0, 0.017989943002, -0.893684909165],
};
