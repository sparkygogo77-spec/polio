// Bad numbers must not hang, poison or blank out the power landing effects.
// Pure Node, no server: node --import ./tests/lib/ts-resolve.mjs tests/powerslam-guards.mjs
// Covers: src/features/play/powerSlam.ts
import assert from "node:assert/strict";
import { Vector3 } from "three";
import {
  computePowerLanding, computeSlamCrater, computeSlamShockwave, createLandingEffect,
} from "../src/features/play/powerSlam.ts";

const solid = (_, y) => y < 1, feet = [.5, 1, .5];
const plan = (mode = "plough", speed = 30, dir = [1, 0], at = feet) => computePowerLanding(speed, dir, at, mode, solid);
const finite = (v, label) => assert.ok(v.toArray().every(Number.isFinite), `${label}: ${v.toArray()}`);
/** Every cube drawn this frame, and the plough blade if there is one, sits at a real place. */
function checkDrawn(fx, label) {
  const [cubes, blade] = fx.group.children;
  assert.ok(cubes.instanceMatrix.array.slice(0, cubes.count * 16).every(Number.isFinite), `${label}: cubes`);
  if (blade) { finite(blade.position, `${label}: blade position`); finite(blade.scale, `${label}: blade scale`); }
}
function play(p, label) {
  const fx = createLandingEffect(p), due = [];
  for (let i = 1; i <= 60; i++) { due.push(...fx.update(i / 20)); checkDrawn(fx, `${label}, tick ${i}`); }
  fx.dispose();
  assert.equal(new Set(due).size, due.length, `${label}: no cell twice`);
  assert.equal(due.length, p.cells.length, `${label}: every cell clears`);
}

// (a) A throw that never comes down, or a floor that is never reached. Without the guards these hang.
for (const y of [Infinity, -Infinity, NaN, 1e6]) {
  const p = plan();
  p.cells[0].throwVelocity.y = y;
  play(p, `throwVelocity.y ${y}`);
}
for (const y of [-Infinity, Infinity, NaN, -1e6]) {
  const p = plan();
  p.from.y = y;
  play(p, `from.y ${y}`);
}

// (b) A bad time is ignored: nothing clears, and the next good tick carries on.
for (const seconds of [NaN, -1, Infinity, -Infinity]) {
  const p = plan("dissolve"), fx = createLandingEffect(p);
  const first = fx.update(.05);
  assert.ok(first.length > 0);
  assert.deepEqual(fx.update(seconds), [], `update(${seconds}) clears nothing`);
  checkDrawn(fx, `update(${seconds})`);
  assert.deepEqual(fx.update(.05), [], `update(${seconds}) does not clear a cell again`);
  assert.equal(fx.update(2).length, p.cells.length - first.length, `the rest still clear after update(${seconds})`);
  fx.dispose();
}

// (c) A plough with no ticks still draws its blade somewhere real.
{
  const fx = createLandingEffect({ ...plan(), ticks: 0 });
  assert.equal(fx.group.children.length, 2, "the plough has a blade");
  for (const seconds of [0, .05, .5, NaN]) { fx.update(seconds); checkDrawn(fx, `ticks 0, update(${seconds})`); }
  fx.dispose();
}

// (d) Bad directions, speeds and modes fall back to a plain stop with its eight cells.
const stops = {
  "dir NaN": plan("plough", 30, [NaN, 0]), "dir Infinity": plan("dissolve", 30, [Infinity, 0]),
  "dir overflows": plan("dissolve", 30, [1e200, 0]),
  "speed NaN": plan("plough", NaN), "speed Infinity": plan("dissolve", Infinity),
  "mode 99": plan(99), "mode -1": plan(-1), "mode NaN": plan(NaN), "mode 1.5": plan(1.5), "mode unknown": plan("hover"),
};
for (const [label, p] of Object.entries(stops)) {
  assert.deepEqual([p.mode, p.take, p.length, p.ticks, p.cells.length], ["stop", 0, 0, 0, 8], label);
  assert.ok(Number.isFinite(p.speed), `${label}: speed`);
  assert.deepEqual(p.dir.toArray(), [0, 0, 0], label);
  finite(p.from, label); finite(p.to, label);
  play(p, label);
}
// With no real touchdown point there is nothing to carve, near the player or at world zero.
for (const bad of [NaN, Infinity, -Infinity, 1e300]) for (const axis of [0, 1, 2]) {
  const at = [...feet]; at[axis] = bad;
  const label = `origin axis ${axis} ${bad}`;
  for (const p of [plan("dissolve", 30, [1, 0], at), computeSlamCrater(at, 3, true, solid)]) {
    assert.equal(p.cells.length, 0, label);
    finite(p.from, label); finite(p.to, label);
    play(p, label);
  }
}
for (const radius of [NaN, Infinity, -Infinity]) assert.equal(computeSlamCrater(feet, radius, false, solid).cells.length, 0);

// (e) The shockwave ring stays drawable, and only real targets are thrown.
for (const speed of [28, NaN, Infinity]) {
  const wave = computeSlamShockwave(feet, speed, []), { mesh } = wave;
  for (const seconds of [NaN, Infinity, -1, .2]) {
    assert.ok(Number.isFinite(wave.update(seconds)));
    finite(mesh.scale, `speed ${speed}, update(${seconds})`);
    assert.ok(Number.isFinite(mesh.material.opacity), `speed ${speed}, update(${seconds}): opacity`);
  }
  assert.ok(mesh.visible && mesh.material.opacity > 0, "a good tick still shows the ring");
  wave.dispose();
}
{
  const near = new Vector3(2, 1, .5);
  const wave = computeSlamShockwave(feet, 28, [[NaN, 1, 0], [0, NaN, 0], [0, 1, Infinity], near]);
  assert.deepEqual(wave.hits.map(h => h.target), [near]);
  wave.dispose();
  const lost = computeSlamShockwave([NaN, 1, 0], 28, [near]);
  assert.equal(lost.hits.length, 0);
  finite(lost.mesh.position, "shockwave with a bad origin");
  lost.update(.2);
  assert.equal(lost.mesh.visible, false, "no ring without a real place for it");
  lost.dispose();
}

// Good landings are untouched.
assert.deepEqual([plan(2).mode, plan(1).mode, plan(0).mode], ["plough", "dissolve", "stop"]);
assert.equal(computeSlamCrater(feet, 3, true, solid).cells.length, 48);
for (const mode of ["stop", "dissolve", "plough"]) play(plan(mode), mode);

console.log("powerslam-guards: all passed");
