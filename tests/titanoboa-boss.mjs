// Covers: src/features/play/titanoboaBoss.ts
import assert from "node:assert/strict";
import {
  createBoa, stepBoa, hearBoa, hitBoaScale, setBoaWingman,
  exportBoaSnapshot, applyBoaSnapshot, TITANOBOA_SIM_SPEC as spec,
} from "../src/features/play/titanoboaBoss.ts";

/** @typedef {import("../src/features/play/titanoboaBoss.ts").BoaState} Boa */
/** @typedef {Boa["joints"][number]} Point */
/** @param {Point} a @param {Point} b */
const dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
/** @template T @param {T[]} list @param {number} i */
function at(list, i) {
  const value = list[i];
  assert.ok(value !== undefined);
  return value;
}
/** @param {Boa} s */
function advance(s, count = 1) {
  for (let n = 0; n < count; n++) {
    const old = s.joints.slice();
    stepBoa(s);
    assert.equal(s.joints.length, 21);
    s.joints.forEach((j, i) => {
      assert.ok(dist(j, at(old, i)) <= 4.000001, 'teleport at ' + s.tick + '/' + i);
      if (i) assert.ok(Math.abs(dist(j, at(s.joints, i-1)) - 10) < 1e-9, 'gap at ' + s.tick + '/' + i);
    });
  }
}

function attack(s = createBoa()) {
  assert.ok(hearBoa(s, "J", "splash"));
  for (let i = 0; i < 200 && s.phase === "stalk_submerged"; i++) advance(s);
  assert.equal(s.phase, "breach_lunge");
  advance(s, 24);
  assert.equal(s.phase, "co_op_coil");
  assert.equal(s.victim, "J");
  return s;
}

assert.equal(spec.spine.roles.length, 20);
assert.equal(spec.spine.width, 20);
assert.deepEqual(JSON.parse(JSON.stringify(spec)), spec);
const lake = createBoa();
advance(lake, 500);
assert.equal(lake.phase, "stalk_submerged");
assert.ok(lake.joints.every(j => j[1] < 0));
at(lake.players, 0).x = at(lake.joints, 0)[0] + 200;
assert.equal(hearBoa(lake, "J", "footstep"), false);
assert.ok(hearBoa(lake, "J", "splash"));
assert.equal(lake.sonar?.id, "J");
at(lake.players, 1).x = at(lake.joints, 0)[0] - 80;
assert.ok(hearBoa(lake, "Mate", "footstep"));
assert.equal(lake.sonar?.id, "Mate");
advance(lake, 5);
assert.ok(at(lake.joints, 0)[0] < at(lake.players, 0).x - 200);
console.log("ok · submerged patrol and sonar retargeting");

const dodge = createBoa();
hearBoa(dodge, "J", "footstep");
advance(dodge, 28);
assert.equal(dodge.phase, "breach_lunge");
assert.equal(dodge.age, 0);
advance(dodge, 12);
assert.ok(at(dodge.joints, 0)[1] > 0 && dodge.wave);
assert.deepEqual(dodge.players.map(p => p.hp), [95,100]);
advance(dodge, 11);
assert.equal(dodge.phase, "breach_lunge");
assert.equal(at(dodge.players, 0).hp, 95);
at(dodge.players, 0).x += 60;
advance(dodge);
assert.equal(dodge.outcome, "missed");
console.log("ok · surface shockwave, 1.2 second warning and dodge");

const trapped = attack();
assert.equal(at(trapped.players, 0).hp, 80);
assert.equal(hitBoaScale(trapped, "J", 0), false);
assert.equal(hitBoaScale(trapped, "stranger", 0), false);
assert.ok(hitBoaScale(trapped, "Mate", 0));
assert.equal(hitBoaScale(trapped, "Mate", 0), false);
assert.equal(trapped.hp, 500);
advance(trapped, 119);
assert.equal(trapped.phase, "co_op_coil");
assert.equal(at(trapped.players, 0).hp, 80);
let sweep = 0;
for (const [i, [x,,z]] of trapped.joints.entries()) {
  assert.ok(Math.abs(Math.hypot(x - 64, z) - 32) < 0.1);
  if (i) {
    const [a,,b] = at(trapped.joints, i-1);
    sweep += Math.atan2(b*(x-64) - (a-64)*z, (a-64)*(x-64) + b*z);
  }
}
assert.ok(sweep > 6.2);
advance(trapped);
assert.equal(trapped.outcome, "crushed");
assert.equal(at(trapped.players, 0).hp, 0);
assert.equal(hitBoaScale(trapped, "Mate", 1), false);
console.log("ok · continuous 200-block wrap, one-hit scales and six-second timeout");

const server = attack();
advance(server, 50);
const clients = [createBoa(), createBoa()];
const stale = exportBoaSnapshot(server);
hitBoaScale(server, "Mate", 1);
const frame = exportBoaSnapshot(server);
for (const c of clients) {
  assert.ok(applyBoaSnapshot(c, JSON.stringify(frame)));
  assert.deepEqual(c, server);
  assert.equal(applyBoaSnapshot(c, stale), false);
  assert.equal(applyBoaSnapshot(c, { ...frame, v: 999 }), false);
  assert.equal(applyBoaSnapshot(c, { ...frame, xyz: [] }), false);
}
advance(server, 69);
for (const c of clients) {
  advance(c, 69);
  assert.deepEqual(c, server);
}
assert.ok(hitBoaScale(server, "Mate", 0));
assert.equal(server.outcome, "rescued");
assert.equal(server.hp, 400);
for (const c of clients) {
  assert.equal(c.victim, "J");
  assert.ok(applyBoaSnapshot(c, exportBoaSnapshot(server)));
  assert.deepEqual(c, server);
}
console.log("ok · two independent clients, deterministic replay and last-tick rescue");

const solo = createBoa();
solo.players.pop();
setBoaWingman(solo, true);
for (let n = 1; n <= 3; n++) {
  attack(solo);
  advance(solo, 40);
  assert.equal(solo.broken, 1);
  advance(solo, 40);
  assert.equal(solo.outcome, "rescued");
  assert.equal(solo.hp, 600 - 200*n);
  assert.equal(solo.victim, null);
  advance(solo, 70);
}
assert.equal(solo.phase, "defeated");
assert.equal(hearBoa(solo, "J", "splash"), false);
console.log("ok · solo Wingman rescue, repeated dives and defeat");

