/**
 * LIVE-33: a bad browser timestamp cannot break a stage's clock, and a stopped stage forgets its old time.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/stage-loop-guards.mjs
 *
 * Covers: src/features/models/engine/loop.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { FramePump, StageLoop, simulationSteps } from "../src/features/models/engine/loop.ts";

/** A browser whose frames come when the test says so. */
function stage(onUpdate) {
  let id = 0;
  const waiting = new Map(), log = [];
  const pump = new FramePump((cb) => { waiting.set(++id, cb); return id; }, (n) => waiting.delete(n));
  const loop = new StageLoop((now, dt) => { log.push([now, dt]); onUpdate?.(loop); }, pump);
  const tick = (now) => { const all = [...waiting.values()]; waiting.clear(); for (const cb of all) cb(now); };
  return { loop, log, tick, waiting };
}
const BAD = [NaN, Infinity, -Infinity, undefined];

test("simulationSteps gives one step for a bad or empty time, and splits late frames as before", () => {
  for (const world of [true, false]) for (const s of [...BAD, 0, -1]) assert.equal(simulationSteps(s, world), 1, `${s} ${world}`);
  for (const [s, n] of [[0.016, 1], [1 / 15, 1], [0.1, 2], [0.2, 3], [1, 3]]) {
    assert.equal(simulationSteps(s, true), n, `${s}`);
    assert.equal(simulationSteps(s, false), 1);
  }
});

for (const bad of BAD) test(`a ${bad} timestamp is skipped and the next frame carries on`, () => {
  const { loop, log, tick, waiting } = stage();
  loop.start();
  tick(1000); tick(bad);
  assert.equal(log.length, 1, "nothing is drawn on the bad frame");
  assert.equal(loop.running, true);
  assert.equal(waiting.size, 1, "the next frame is still asked for");
  tick(1100); tick(1150);
  assert.deepEqual(log, [[1000, 0], [1100, 0.1], [1150, 0.05]]);
});

test("a bad first timestamp leaves a clean start", () => {
  const { loop, log, tick } = stage();
  loop.start();
  tick(NaN); tick(5000); tick(5020);
  assert.deepEqual(log, [[5000, 0], [5020, 0.02]]);
});

test("the one-second ceiling and a clock that steps back work as before", () => {
  const { loop, log, tick } = stage();
  loop.start();
  tick(1000); tick(9000); tick(8000); tick(9100);
  assert.deepEqual(log.map((l) => l[1]), [0, 1, 0, 0.1]);
});

test("stop forgets the old time, also from inside a draw, and a restart begins at zero", () => {
  const { loop, log, tick, waiting } = stage();
  loop.start(); tick(1000);
  assert.equal(loop.previous, 1000);
  loop.stop();
  assert.equal(loop.previous, null);
  assert.equal(waiting.size, 0);
  loop.start(); tick(1500);
  assert.deepEqual(log.at(-1), [1500, 0]);

  const inside = stage((l) => l.stop());
  inside.loop.start(); inside.tick(1000);
  assert.equal(inside.loop.previous, null);
  assert.equal(inside.loop.running, false);
});
