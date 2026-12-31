// The gun's weight and the sprint pose survive bad frame times and bad speeds, and good frames move them as before.
// Pure Node, no server, no canvas: node --import ./tests/lib/ts-resolve.mjs tests/handmoves-lag-guards.mjs
// Covers: src/features/play/handMoves.ts
import assert from "node:assert/strict";
import { BodyLag, stepSprint } from "../src/features/play/handMoves.ts";

const FEEL = { follow: 20, drag: 1, lean: 1 }, BAD = [NaN, Infinity, -Infinity];
const state = l => [...l.at, ...l.v];
const finite = (list, why) => assert.ok(list.every(Number.isFinite), `${why}: ${list}`);
const near = (a, b, why, e = 1e-9) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${why}: ${a} is not ${b}`));
/** A gun part of the way through trailing a run. */
function moving() { const l = new BodyLag(); for (let i = 0; i < 6; i++) l.step(1 / 60, 3, -2, 5, FEEL); return l; }
/** Good frames bring it to rest, with nothing left over. */
function settles(l, why) {
  for (let i = 0; i < 180; i++) finite(Object.values(l.step(1 / 60, 0, 0, 0, FEEL)), why);
  assert.equal(l.still, true, why); near(state(l), [0, 0, 0, 0, 0, 0], why, 0.02);
}

// (a) A bad frame time, or none, moves nothing.
for (const dt of [...BAD, -1, 0]) {
  const l = moving(), before = state(l), pose = l.step(0, 3, -2, 5, FEEL);
  assert.ok(!l.still && before.some(Boolean), "it was moving");
  assert.deepEqual(l.step(dt, -7, 9, 1, FEEL), pose, `dt ${dt}: the same pose`);
  assert.deepEqual(state(l), before, `dt ${dt}: the same state`);
  finite([...before, ...Object.values(pose)], `dt ${dt}`);
  settles(l, `after dt ${dt}`);
}

// (b) Bad speeds count as standing still, and bad class numbers never spoil it.
for (const bad of BAD) for (let axis = 0; axis < 3; axis++) {
  const l = moving(), same = moving(), run = [3, -2, 5], still = [3, -2, 5];
  run[axis] = bad; still[axis] = 0;
  const pose = l.step(1 / 60, ...run, FEEL);
  assert.deepEqual(pose, same.step(1 / 60, ...still, FEEL), `${bad} on axis ${axis}`);
  finite([...state(l), ...Object.values(pose)], `${bad} on axis ${axis}`);
  settles(l, `after ${bad} on axis ${axis}`);
}
/* -15.625 is where the spring's speed came out as nothing. */
for (const follow of [-100, -15.625, ...BAD]) {
  const l = moving(), slack = moving();
  for (let i = 0; i < 30; i++) {
    const pose = l.step(1 / 60, 3, -2, 5, { ...FEEL, follow });
    assert.deepEqual(pose, slack.step(1 / 60, 3, -2, 5, { ...FEEL, follow: 0 }), `follow ${follow}`);
    finite([...state(l), ...Object.values(pose)], `follow ${follow}`);
  }
  settles(l, `after follow ${follow}`);
}
for (const bad of BAD) for (const key of ["drag", "lean"]) finite(Object.values(moving().step(1 / 60, 3, -2, 5, { ...FEEL, [key]: bad })), `${key} ${bad}`);

// A second or more goes straight to the end; under that the frame rate makes no difference.
for (const dt of [1, 30, 1e300]) {
  const l = moving(); l.step(dt, 3, -2, 20, FEEL);
  assert.deepEqual(state(l), [3, -2, 7, 0, 0, 0], `dt ${dt}`);
  settles(l, `after dt ${dt}`);
}
{
  const one = moving(), many = moving();
  one.step(0.2, 1, 2, 3, FEEL); for (let i = 0; i < 40; i++) many.step(0.005, 1, 2, 3, FEEL);
  near(state(one), state(many), "one long frame and forty short ones");
}

// (c) The sprint always stays between 0 and 1.
for (const on of [true, false]) {
  for (const dt of [...BAD, -0.5, 0]) for (const [now, want] of [[0.4, 0.4], [-3, 0], [8, 1], [NaN, 0], [Infinity, 0]]) assert.equal(stepSprint(now, on, dt), want, `now ${now}, dt ${dt}`);
  for (const now of BAD) near([stepSprint(now, on, 0.011)], [on ? 0.05 : 0], `now ${now} starts from nothing`);
}
near([stepSprint(0.5, true, 0.022), stepSprint(0.5, false, 0.013)], [0.6, 0.4], "good frames ease as before");
assert.equal(stepSprint(0.5, true, 9), 1); assert.equal(stepSprint(0.5, false, 9), 0);

console.log("handmoves-lag-guards: all passed");
