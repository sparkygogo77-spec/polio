import assert from "node:assert/strict";
import {
  NUKETOWN_SIM_SPEC as spec, chooseSpawn, createMatch, earnedReward, hasSight,
  restoreMatch, snapshot, step, wallIds,
} from "../src/features/play/nuketownMatch.ts";

/** @typedef {import("../src/features/play/nuketownMatch.ts").Match} Match */
 /** @param {Match} m @param {import("../src/features/play/nuketownMatch.ts").Wall} [wall] */
const shoot = (m, wall = "green_house") => step(m, { type: "shoot", id: "you", wall });
/** @type {import("../src/features/play/nuketownMatch.ts").Action} */
const respawn = { type: "spawn", id: "you" };
/** @type {import("../src/features/play/nuketownMatch.ts").Action} */
const kill = { type: "kill", id: "you", victim: "rival" };
/** @param {Match} m @param {number} x @param {number} y */
const move = (m, x, y) => step(m, { type: "move", id: "rival", point: { x, y } });

const initial = createMatch();
assert.deepEqual(JSON.parse(JSON.stringify(spec)), spec);
assert.equal(Object.keys(spec.zones).length, 8);
assert.equal(chooseSpawn(initial, "A").name, "West yard");
assert.deepEqual(step(initial, kill), initial);
let m = initial;
for (let hp = 100; hp > 0; hp -= 10) {
  assert.equal(m.integrity.green_house, hp);
  assert.equal(hasSight(m, m.players[0], m.players[1]), false);
  assert.equal(chooseSpawn(m, "A").flip, false);
  m = shoot(m);
}
assert.equal(initial.integrity.green_house, 100);
assert.equal(shoot(m).integrity.green_house, 0);
assert.equal(hasSight(m, m.players[0], m.players[1]), true);
assert.equal(hasSight(m, { x: 9, y: 36 }, { x: 40, y: 36 }), false);
assert.equal(hasSight(m, { x: 9, y: 30 }, { x: 91, y: 30 }), false);
const safe = chooseSpawn(m, "A");
assert.equal(safe.name, "East yard");
assert.equal(safe.flip, true);
assert.equal(safe.exposed, 0);
assert.equal(safe.close, false);
m = step(m, respawn);
assert.equal(m.homeA, "B");
assert.equal(m.flips, 1);
assert.equal(m.players[0].x, safe.x);
assert.deepEqual(step(m, respawn), m);

// Behind intact wood but still inside the enemy exclusion radius.
const crowded = move(initial, 28, 30);
assert.equal(hasSight(crowded, crowded.players[0], crowded.players[1]), false);
assert.equal(chooseSpawn(crowded, "A").close, false);

assert.equal(chooseSpawn(crowded, "A").name, "West flank");

for (const [weapon, wood, steel] of /** @type {const} */ ([
  ["M1911", 10, 10], ["AWM", 40, 20], ["Olympia", 30, 10],
  ["Porter's X2 Ray Gun", 60, 40], ["Wunderwaffe DG-2", 50, 50],
])) {
  const equipped = step(initial, { type: "equip", id: "you", weapon });
  assert.equal(shoot(equipped).integrity.green_house, 100 - wood);
  assert.equal(shoot(equipped, "bus_cover").integrity.bus_cover, 100 - steel);
  for (const wall of wallIds) {
    let target = equipped;
    for (let i = 0; i < 10; i++) target = shoot(target, wall);
    assert.equal(target.integrity[wall], 0);
  }
}
m = step(m, { type: "equip", id: "you", weapon: "Olympia" });
m = step(m, { type: "tick", ms: 1234 });
for (let i = 0; i < 3; i++) m = step(move(m, 85, 30), kill);
assert.equal(m.score.A, 3);
assert.equal(earnedReward(m, "you"), "Radar");
assert.equal(m.remainingMs, spec.roundMs - 1234);
const peer = restoreMatch(snapshot(m));
assert.deepEqual(peer, m);
assert.notEqual(peer.players, m.players);
assert.equal(snapshot(peer), snapshot(m));
assert.deepEqual(shoot(peer, "yellow_house"), shoot(m, "yellow_house"));
assert.throws(() => restoreMatch(JSON.stringify({ ...m, version: 2 })));
const ended = step(m, { type: "tick", ms: spec.roundMs });
assert.equal(ended.remainingMs, 0);
assert.deepEqual(shoot(ended, "bus_cover"), ended);
assert.equal(step(move({ ...m, score: { A: 74, B: 0 } }, 85, 30), kill).remainingMs, 0);
console.log("Match passed: cover, sightlines, spawns, weapons, streaks, clock and snapshot replay.");


