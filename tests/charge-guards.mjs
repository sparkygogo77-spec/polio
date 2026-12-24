/**
 * LIVE-49: the lantern charge (play/charge.ts) survives bad frame times and parts that take no time, and copies the
 * shake track only when the Shake slider is moved.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/charge-guards.mjs
 *
 * Covers: src/features/play/charge.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { Charger, GAME_VALUES, clipTime, poseAt, times } from "../src/features/play/charge.ts";
import { sampleTake } from "../src/features/fplab/clip.ts";

const FT = 1 / 60, BAD = [NaN, Infinity, -Infinity, -1, 0, undefined];
const take = {
  id: "t", label: "T", duration: 6,
  fp: { arm: [{ t: 0, p: [.4, -.4, -.6], r: [8, -12, 0] }, { t: 3, p: [.1, -.2, -.5], r: [30, 0, 5] }, { t: 6 }] },
  tp: { armR: [{ t: 0, r: [-18, 0, 0] }, { t: 3, r: [-80, -20, 0] }, { t: 6 }] },
  glow: [{ t: 0, v: 0 }, { t: 3, v: 2 }, { t: 4, v: 2 }, { t: 6, v: 0 }],
  shake: [{ t: 0, v: 0 }, { t: 3, v: 1 }, { t: 6, v: .2 }],
};
const set = patch => ({ ...GAME_VALUES, ...patch });
const numbers = v => typeof v === "number" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(numbers) : [];
function healthy(c, s, why, from = take) {
  assert.ok(Number.isFinite(c.at) && c.at >= 0, `${why}: at ${c.at}`);
  const p = c.progress(from, s);
  assert.ok(p >= 0 && p <= 1, `${why}: progress ${p}`);
  assert.ok(numbers(c.pose(from, s)).every(Number.isFinite), `${why}: pose`);
}
const MODES = {
  press: c => c.press(),
  play: c => c.play(),
  release: (c, s) => { c.press(); c.step(1, take, s); c.release(); },
};

test("a bad frame time or speed changes nothing, and the charge goes on after", () => {
  for (const [mode, start] of Object.entries(MODES)) for (const bad of BAD) for (const speed of [false, true]) {
    const s = set({}), c = new Charger(), why = `${mode}, ${speed ? "speed" : "dt"} ${bad}`;
    start(c, s);
    c.step(FT, take, s);
    const was = { ...c };
    if (speed) c.step(FT, take, set({ speed: bad })); else c.step(bad, take, s);
    assert.deepEqual({ ...c }, was, why);
    c.step(FT, take, s);
    assert.ok(c.at > was.at, `${why}: goes on`);
    healthy(c, s, why);
  }
  const c = new Charger();
  c.press(); c.step(FT, take, set({}));
  const { at } = c;
  c.step(-1, take, set({ speed: -1 }));
  assert.equal(c.at, at, "two negatives are not a frame");
});

test("a huge frame lands inside the charge", () => {
  for (const dt of [100, 1e300, Number.MAX_VALUE]) for (const [mode, start] of Object.entries(MODES)) for (const loop of [true, false]) {
    const s = set({ loop, speed: 3 }), c = new Charger();
    start(c, s);
    c.step(dt, take, s);
    assert.ok(c.at <= times(take, s).total, `${mode} ${dt}`);
    healthy(c, s, `${mode} ${dt}`);
  }
});

test("parts that take no time never make a broken number", () => {
  const flat = { ...take, duration: 0, glow: [{ t: 0, v: 1 }] };
  for (const charge of [0, 1]) for (const hold of [0, 1]) for (const release of [0, 1]) for (const from of [take, flat]) {
    const s = set({ charge, hold, release }), t = times(from, s), why = `${charge}/${hold}/${release}`;
    for (const at of [-1, 0, .5, t.charge, t.charge + t.hold, t.total, 99, NaN]) {
      const x = clipTime(from, s, at);
      assert.ok(x >= 0 && x <= from.duration, `${why} at ${at}: ${x}`);
    }
    for (const [mode, start] of Object.entries(MODES)) {
      const c = new Charger();
      start(c, s);
      healthy(c, s, `${why} ${mode} at once`, from);
      for (let i = 0; i < 200; i++) { c.step(FT, from, s); healthy(c, s, `${why} ${mode} ${i}`, from); }
    }
    for (const k of [0, .5, 1, NaN]) { const c = new Charger(); c.scrub(from, s, k); healthy(c, s, `${why} scrub ${k}`, from); }
  }
});

test("playing a charge of no length stops, even when looping", () => {
  const s = set({ charge: 0, hold: 0, release: 0, loop: true }), c = new Charger();
  c.play();
  c.step(FT, take, s);
  assert.equal(c.mode, "idle");
  assert.equal(c.at, 0);
});

test("let go early with no release time: straight back to rest", () => {
  const s = set({ release: 0 }), c = new Charger();
  c.press(); c.step(1, take, s); c.release();
  assert.deepEqual(c.pose(take, s).fp.p, poseAt(take, s, 0).fp.p);
});

test("a normal charge keeps its clock", () => {
  const s = set({}), c = new Charger();
  assert.deepEqual(times(take, s), { charge: 3, hold: 1, release: 2, total: 6 });
  for (const at of [0, 1.5, 3, 3.5, 4, 5, 6]) assert.ok(Math.abs(clipTime(take, s, at) - at) < 1e-12);
  c.play();
  c.step(6.5, take, s);
  assert.equal(c.mode, "play");
  assert.equal(c.at, .5);
  assert.equal(c.progress(take, s), .5 / 6);
  c.press(); c.step(9, take, s);
  assert.equal(c.at, 3);
});

test("the shake slider scales the arms' jitter as well as the number, exactly as before", () => {
  for (const shake of [0, .5, 1, 2.7, 4]) for (let t = 0; t <= 6; t += .137) {
    const was = sampleTake({ ...take, shake: take.shake.map(k => ({ t: k.t, v: k.v * shake })) }, t), now = poseAt(take, set({ shake }), t);
    for (const k of ["fp", "tpR", "tpL", "shake", "glow"]) assert.deepEqual(now[k], was[k], `×${shake} at ${t}: ${k}`);
  }
  const jitter = x => poseAt(take, set({ shake: x }), 2.9).fp.p[0] - poseAt(take, set({ shake: 0 }), 2.9).fp.p[0];
  assert.ok(Math.abs(jitter(1)) > 1e-4 && Math.abs(jitter(3) - 3 * jitter(1)) < 1e-12, "the arm really jitters more");
});

test("at ×1 the shake track is not copied, and moving the slider leaves the take alone", () => {
  let copies = 0;
  const shake = take.shake.map(k => ({ ...k }));
  shake.map = function (...a) { copies++; return Array.prototype.map.apply(this, a); };
  const own = { ...take, shake };
  for (let i = 0; i < 60; i++) poseAt(own, set({}), i * FT);
  assert.equal(copies, 0);
  poseAt(own, set({ shake: 2 }), 1);
  assert.equal(copies, 1);
  assert.deepEqual([...shake], take.shake);
  assert.ok(numbers(poseAt({ ...take, shake: undefined }, set({ shake: 2 }), 1)).every(Number.isFinite));
});
