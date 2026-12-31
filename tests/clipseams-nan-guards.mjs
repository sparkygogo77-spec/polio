// A recording with a broken key (a time or a rotation that is no number) never passes the seam check as clean.
// Pure Node, no server, no canvas: node --import ./tests/lib/ts-resolve.mjs tests/clipseams-nan-guards.mjs
// Covers: src/features/creatures/clipSeams.ts
import assert from "node:assert/strict";
import { clipSeams, sayFlag } from "../src/features/creatures/clipSeams.ts";

const BAD = [NaN, Infinity, -Infinity], FPS = 30;
/** A part turning about y through these angles (degrees), a key every 1/30 s. */
const track = (degs, name = "leg") => ({
  name: `${name}.quaternion`, times: degs.map((_, i) => i / FPS),
  values: degs.flatMap(d => [0, Math.sin(d * Math.PI / 360), 0, Math.cos(d * Math.PI / 360)]),
});
const swing = [0, 2, 4, 6, 4, 2, 0], LAST = swing.length - 1;
const check = (name, ...tracks) => clipSeams({ name, duration: 1, tracks });
/** The swing with one of its rotation numbers or times changed. */
const spoilt = (key, value, part = 1) => { const t = track(swing); t.values[key * 4 + part] = value; return t; };
const mistimed = (key, value) => { const t = track(swing); t.times[key] = value; return t; };
function flagged(flags, why, at, note) {
  assert.equal(flags.length, 1, `${note}: flagged`);
  const [f] = flags;
  assert.deepEqual(Object.keys(f), ["clip", "track", "seamDeg", "fastDegPerSec", "fastAt", "why"], `${note}: the same fields`);
  assert.deepEqual(f.why, why, note); assert.equal(f.fastDegPerSec, Infinity, note); assert.equal(f.fastAt, at, note);
  assert.ok(!Number.isNaN(f.seamDeg) && !sayFlag(f).includes("NaN"), `${note}: ${sayFlag(f)}`);
}

// (a) (b) Any broken rotation number, in any key, looping or not.
for (const bad of [...BAD, undefined]) for (const key of [0, 3, LAST]) for (const part of [0, 1, 2, 3]) {
  const note = `${bad} in key ${key}, number ${part}`, end = key !== 3;
  flagged(check("x_walk", spoilt(key, bad, part)), end ? ["seam", "fast"] : ["fast"], key / FPS, `looping, ${note}`);
  flagged(check("x_bite", spoilt(key, bad, part)), ["fast"], key / FPS, `one-shot, ${note}`);
}
{ const t = track(swing); t.values.fill(0, 8, 12); flagged(check("x_bite", t), ["fast"], 2 / FPS, "a rotation of nothing but noughts"); }
{ const t = track(swing); delete t.values[9]; flagged(check("x_walk", t), ["fast"], 2 / FPS, "a gap in the numbers"); }
{ const t = spoilt(3, NaN); t.values = new Float32Array(t.values); t.times = new Float32Array(t.times); flagged(check("x_walk", t), ["fast"], t.times[3], "typed arrays, as three has them"); }
{ const t = spoilt(3, NaN); t.times[3] = t.times[2]; flagged(check("x_bite", t), ["fast"], t.times[2], "two keys at one time do not hide it"); }

// (c) Any broken time.
for (const bad of [...BAD, undefined]) for (const key of [0, 3, LAST]) for (const clip of ["x_walk", "x_bite"]) flagged(check(clip, mistimed(key, bad)), ["fast"], 0, `${clip}: time ${bad} in key ${key}`);

// (c2) Broken numbers past the last whole key: a time with no rotation, a rotation with no time or cut short, or a gap.
for (const clip of ["x_walk", "x_bite"]) {
  const end = swing.length / FPS;
  for (const bad of [...BAD, undefined]) {
    { const t = track(swing); t.times.push(bad); flagged(check(clip, t), ["fast"], 0, `${clip}: a last time of ${bad}`); }
    { const t = track(swing); t.times.push(end, bad); flagged(check(clip, t), ["fast"], 0, `${clip}: ${bad} after a spare time`); }
    { const t = track(swing); t.values.push(bad); flagged(check(clip, t), ["fast"], 0, `${clip}: one more number, ${bad}`); }
    { const t = track(swing); t.values.push(0, 0, 0, 1, 0, bad); flagged(check(clip, t), ["fast"], 0, `${clip}: ${bad} after a spare rotation`); }
    { const t = track(swing); t.times.push(end); t.values.push(0, bad); flagged(check(clip, t), ["fast"], end, `${clip}: ${bad} in a rotation cut short, at its own time`); }
  }
  { const t = track(swing); t.times.length++; assert.ok(!(LAST + 1 in t.times)); flagged(check(clip, t), ["fast"], 0, `${clip}: a gap at the end of the times`); }
  { const t = track(swing); t.values.length++; assert.ok(!(swing.length * 4 in t.values)); flagged(check(clip, t), ["fast"], 0, `${clip}: a gap at the end of the numbers`); }
  { const t = track(swing); t.times = new Float32Array([...t.times, NaN]); t.values = new Float32Array(t.values); flagged(check(clip, t), ["fast"], 0, `${clip}: typed arrays`); }
  flagged(check(clip, { name: "leg.quaternion", times: [NaN], values: [] }), ["fast"], 0, `${clip}: a broken time and no rotations`);
  flagged(check(clip, { name: "leg.quaternion", times: [], values: [Infinity] }), ["fast"], 0, `${clip}: a broken number and no times`);
  { const t = spoilt(3, NaN); t.times.push(NaN); flagged(check(clip, t), ["fast"], 3 / FPS, `${clip}: the first broken key is the one named`); }
  { const t = track(swing); t.times.push(end); assert.deepEqual(check(clip, t), [], "a spare time that is sound is left alone"); }
  { const t = track(swing); t.values.push(0, 0); assert.deepEqual(check(clip, t), [], "and so are spare numbers"); }
}

// A track of one key can be broken too; a limit of "anything goes" does not let a broken one by.
flagged(check("x_bite", { name: "leg.quaternion", times: [0], values: [0, NaN, 0, 1] }), ["fast"], 0, "one key");
flagged(clipSeams({ name: "x_bite", duration: 1, tracks: [spoilt(3, NaN)] }, { seamDeg: 5, maxDegPerSec: Infinity }), ["fast"], 3 / FPS, "no speed limit");

// Worst first, with the broken ones ahead of the merely fast.
assert.deepEqual(check("x_bite", track([0, 20, 40], "quick"), { ...spoilt(3, NaN), name: "one.quaternion" }, track([0, 40, 80], "quicker"), { ...mistimed(2, NaN), name: "two.quaternion" }).map(f => f.track),
  ["one.quaternion", "two.quaternion", "quicker.quaternion", "quick.quaternion"]);

// (d) Good tracks are still clean, and the old limits still count.
for (const clip of ["x_walk", "x_bite"]) {
  assert.deepEqual(check(clip, track(swing)), [], clip);
  assert.deepEqual(check(clip, { ...track(swing), values: track(swing).values.map(v => v * 3) }), [], "rotations of another length");
  assert.deepEqual(check(clip, { name: "leg.quaternion", times: [], values: [] }, track([5])), [], "no keys, or one");
  assert.deepEqual(check(clip, { name: "leg.position", times: [NaN], values: [NaN, 0, 0] }), [], "only rotations are read");
  assert.deepEqual(check(clip, mistimed(3, 2 / FPS)), [], "two keys at one time");
}
const [seam] = check("x_idle", track([0, 5, 10])), [fast] = check("x_bite", track([0, 1, 31, 32]));
assert.ok(seam.why.join() === "seam" && Math.abs(seam.seamDeg - 10) < 1e-6 && sayFlag(seam) === "x_idle · leg: seam 10.0°");
assert.ok(fast.why.join() === "fast" && Math.abs(fast.fastDegPerSec - 900) < 1e-6 && sayFlag(fast) === "x_bite · leg: 900°/s at 0.03s");

console.log("clipseams-nan-guards: all passed");
