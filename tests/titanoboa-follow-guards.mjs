// Coincident spine joints must reopen, and a bad synced frame must be refused whole.
// Pure Node, no server: node --import ./tests/lib/ts-resolve.mjs tests/titanoboa-follow-guards.mjs
// Covers: src/features/play/titanoboaBoss.ts
import assert from "node:assert/strict";
import {
  TITANOBOA_SIM_SPEC, applyBoaSnapshot, createBoa, exportBoaSnapshot, hearBoa, stepBoa,
} from "../src/features/play/titanoboaBoss.ts";

const { count, spacing } = TITANOBOA_SIM_SPEC.spine;
const checkSpine = (s, label) => {
  assert.equal(s.joints.length, count + 1, label);
  assert.ok(s.joints.flat().every(Number.isFinite), `${label}: every joint is finite`);
  for (let i = 1; i < s.joints.length; i++) {
    const gap = Math.hypot(...s.joints[i].map((n, k) => n - s.joints[i - 1][k]));
    assert.ok(Math.abs(gap - spacing) < 1e-6, `${label}: link ${i} is ${gap}`);
  }
};

// 1. Two joints on one spot, then the whole snake on one spot.
{
  const s = createBoa();
  s.joints[0] = [0, 0, 0]; s.joints[1] = [0, 0, 0];
  stepBoa(s);
  checkSpine(s, "two coincident joints");
}
// The head's goal is exactly where it already is, so the follower link is zero too.
{
  const s = createBoa(), depth = -TITANOBOA_SIM_SPEC.stalk_submerged.depth;
  s.sonar = { id: "J", x: 0, z: 0, kind: "splash", tick: 0 };
  s.joints = s.joints.map(() => [0, depth, 0]);
  stepBoa(s);
  assert.deepEqual(s.joints[0], [0, depth, 0], "a head already at its goal stays there");
  checkSpine(s, "head at goal, all joints coincident");
}
// The same collapse while wrapped around a player, for the whole coil.
{
  const s = createBoa();
  s.phase = "co_op_coil"; s.victim = "J";
  s.sonar = { id: "J", x: 64, z: 0, kind: "splash", tick: 0 };
  s.joints = s.joints.map(() => [96, 0, 0]);
  for (let i = 0; i < 60; i++) { stepBoa(s); checkSpine(s, `coil tick ${i + 1}`); }
}

// 2. Any bad field refuses the frame and leaves the client exactly as it was.
const host = createBoa();
hearBoa(host, "J", "splash");
for (let i = 0; i < 30; i++) stepBoa(host);
const good = exportBoaSnapshot(host);
const player = good.players[0];
const bad = {
  hp: [NaN, -5, Infinity, "600", null], phase: ["asleep", undefined, 3],
  angle: [NaN, Infinity, null], tick: [-1, 1.5, NaN], age: [-1, .5, NaN],
  players: [null, {}, [null], [{ id: "J" }], [{ ...player, x: NaN }], [{ ...player, z: Infinity }], [player, { ...player, hp: NaN }], [{ ...player, hp: -1 }]],
};
for (const [key, values] of Object.entries(bad)) for (const value of values) {
  const client = createBoa(), before = structuredClone(client);
  const frame = { ...good, [key]: value }, label = `${key}: ${JSON.stringify(value)} (${value})`;
  assert.equal(applyBoaSnapshot(client, frame), false, `${label} is refused`);
  assert.equal(applyBoaSnapshot(client, JSON.stringify(frame)), false, `${label} is refused as JSON`);
  assert.deepEqual(client, before, `${label} changes nothing`);
}

// Arrays with empty slots: every() skips the holes, so these used to get through.
{
  const empty = []; empty.length = 2;
  const holedXyz = [...good.xyz]; delete holedXyz[4];
  const sparse = {
    "players, all holes": { players: empty },
    "players, hole first": { players: [, player] },
    "players, hole last": { players: Object.assign([player], { length: 2 }) },
    "xyz, one hole": { xyz: holedXyz },
  };
  for (const [label, fields] of Object.entries(sparse)) {
    const client = createBoa(), before = structuredClone(client), frame = { ...good, ...fields };
    assert.equal(applyBoaSnapshot(client, frame), false, `${label} is refused`);
    assert.equal(applyBoaSnapshot(client, JSON.stringify(frame)), false, `${label} is refused as JSON`);
    assert.deepEqual(client, before, `${label} changes nothing`);
    assert.doesNotThrow(() => hearBoa(client, "J", "splash"), `${label}: the boss can still hear`);
  }
}

// Good frames still land, including a defeated boss at zero health.
for (const frame of [good, JSON.stringify(good), { ...good, hp: 0, phase: "defeated" }]) {
  const client = createBoa();
  assert.equal(applyBoaSnapshot(client, frame), true);
  assert.deepEqual(client.joints, host.joints);
}

console.log("titanoboa-follow-guards: all passed");
