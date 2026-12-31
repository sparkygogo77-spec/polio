// Flying blocks: a bad frame time, ground height or launch must not poison the fixed pool.
// Pure Node, no server: node --import ./tests/lib/ts-resolve.mjs tests/godwalk-debris-dt-guards.mjs
// Covers: src/features/creatures/godwalk/debris.ts
import assert from "node:assert/strict";
import { Debris, MOST } from "../src/features/creatures/godwalk/debris.ts";

const flat = () => 0, KEYS = ["x", "y", "z", "vx", "vy", "vz", "turn", "spin", "size", "still", "colour"];
const state = d => Object.fromEntries(KEYS.map(k => [k, Array.from(d[k].subarray(0, d.n))]));
const finite = (d, label) => { for (const [k, v] of Object.entries(state(d))) assert.ok(v.every(Number.isFinite), `${label}: ${k} is finite`); };
const settle = (d, ground = flat) => { let i = 0; do d.step(.02, ground); while (d.moving && ++i < 2000); assert.equal(d.moving, 0, "all come to rest"); };

// 1. A bad frame time touches neither a flying block nor one at rest.
for (const dt of [NaN, -1, 0, Infinity, -Infinity]) {
  const d = new Debris();
  d.add(0, 0, 0, 0, 0, 0, 1); settle(d);
  d.add(0, 5, 0, 3, 4, -2, 2); d.step(.02, flat);
  assert.ok(d.still[0] > 0 && d.still[1] === 0, "one at rest, one in the air");
  const before = state(d);
  d.step(dt, flat);
  assert.deepEqual(state(d), before, `dt ${dt} changes nothing`);
  assert.equal(d.moving, 0);
  finite(d, `dt ${dt}`);
  d.step(.02, flat);
  assert.equal(d.moving, 1, `the flying block carries on after dt ${dt}`);
}

// 2. A full pool at rest still gives up a slot after a bad frame.
{
  const d = new Debris();
  for (let i = 0; i < MOST; i++) assert.equal(d.add(i, 0, 0, 0, 0, 0, i), i);
  assert.equal(d.add(0, 9, 0, 1, 1, 1, 7), -1, "none to spare while all are in the air");
  settle(d);
  d.step(NaN, flat); d.step(-1, flat);
  const i = d.add(0, 9, 0, 1, 1, 1, 7);
  assert.ok(i >= 0 && i < MOST);
  assert.equal(d.n, MOST);
  assert.equal(d.still[i], 0);
}

// 3. A launch with a bad number is refused, and takes no slot, not even a used one.
{
  const d = new Debris();
  for (let k = 0; k < 6; k++) for (const bad of [NaN, Infinity, -Infinity]) {
    const v = [0, 0, 0, 0, 0, 0]; v[k] = bad;
    assert.equal(d.add(...v, 1), -1, `argument ${k} ${bad}`);
  }
  assert.equal(d.n, 0);
  for (let i = 0; i < MOST; i++) d.add(i, 0, 0, 0, 0, 0, i);
  settle(d);
  const before = state(d);
  assert.equal(d.add(NaN, 0, 0, 0, 0, 0, 1), -1);
  assert.deepEqual(state(d), before);
}

// 4. A normal block drops, bounces and lies still, square on the ground.
{
  const d = new Debris();
  d.add(0, 6, 0, 3, 0, 1, 1);
  let fell = false, bounced = false, steps = 0;
  do { d.step(.02, flat); fell ||= d.vy[0] < 0; bounced ||= fell && d.vy[0] > 1; finite(d, "drop"); } while (d.moving && ++steps < 1000);
  assert.ok(fell && bounced && d.still[0] > 0);
  assert.equal(d.y[0], 0); assert.equal(d.vy[0], 0);
  assert.ok(d.x[0] > 0 && d.z[0] > 0);
  // Rest time grows by the frame, half a second at most.
  const rest = d.still[0];
  d.step(.02, flat); assert.ok(Math.abs(d.still[0] - rest - .02) < 1e-5);
  d.step(100, flat); assert.ok(Math.abs(d.still[0] - rest - .52) < 1e-5);
}

// 5. Ground that is not a real number counts as none: the block falls away and its slot comes free.
for (const bad of [NaN, Infinity, -Infinity, null]) {
  const d = new Debris();
  d.add(0, 5, 0, 1, 0, 0, 1);
  for (let i = 0; i < 400; i++) { d.step(.02, () => bad); finite(d, `ground ${bad}`); }
  assert.ok(d.still[0] > 0 && d.size[0] === 0, `ground ${bad}: gone below`);
}
// The same when a wall is real but the ground under the block is not.
{
  const d = new Debris();
  d.add(0, 1, 0, 5, 0, 0, 1);
  for (let i = 0; i < 30; i++) { d.step(.02, x => x > .5 ? 10 : NaN); finite(d, "wall"); }
  assert.ok(d.vx[0] < 0, "the wall turned it back");
}

console.log("godwalk-debris-dt-guards: all passed");
