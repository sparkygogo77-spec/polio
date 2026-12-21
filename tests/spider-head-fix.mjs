// Covers: src/features/creatures/brain.ts
import assert from "node:assert/strict";
import { spider, turnSpiderHead, world, think } from "../src/features/creatures/brain.ts";

const c = spider("test", "Spider", [0, 0, 0]);
const dt = 1 / 60;
/** @typedef {import("../src/features/creatures/brain.ts").Vec} Vec */
/** @param {Vec} direction */
function tick(direction) {
  const before = { ...c.head };
  turnSpiderHead(c, direction, dt);
  const { yaw, pitch } = c.head;
  assert.ok(Math.abs(yaw) <= 0.85 && Math.abs(pitch) <= 0.55);
  assert.ok(Math.abs(yaw - before.yaw) < 0.27 && Math.abs(pitch - before.pitch) < 0.18);
  return yaw;
}

// Facing +X with +Y up, the spider's right is +Z.
/** @type {[string, Vec, number, number][]} */
const cases = [
  ["behind", [-1, 0, 0], 0, 0],
  ["left", [0, 0, -1], -0.85, 0],
  ["right", [0, 0, 1], 0.85, 0],
  ["above", [0, 1, 0], 0, 0.55],
  ["below", [0, -1, 0], 0, -0.55],
  ["coincident", [0, 0, 0], 0, 0],
  ["invalid", [NaN, 0, 0], 0, 0],
];
for (const [name, direction, y, p] of cases) {
  for (let i = 0; i < 120; i++) tick(direction);
  assert.ok(Math.abs(c.head.yaw - y) < 1e-7 && Math.abs(c.head.pitch - p) < 1e-7, name);
}

for (const sign of [1, -1]) {
  for (let i = -100; i <= 100; i++) {
    const a = sign * (Math.PI + i * 0.00001);
    assert.ok(Math.abs(tick([Math.cos(a), 0, Math.sin(a)])) < 0.005, "rear wrap");
  }
}
c.face = /** @type {Vec} */ ([-1, 0, 0]);
for (let i = 0; i < 120; i++) tick([-1, 0, 0]);
assert.ok(Math.abs(c.head.yaw) < 1e-7, "world heading applied only once");

const w = world();
const live = w.creatures[0];
assert.ok(live);
w.marker = /** @type {Vec} */ ([live.pos[0], live.pos[1], live.pos[2] + 10]);
think(w, live, dt);
assert.ok(live.head.yaw > 0 && live.head.yaw < 0.85, "brain eases toward marker");
console.log("Spider head limits, wrap continuity and brain tracking passed");
