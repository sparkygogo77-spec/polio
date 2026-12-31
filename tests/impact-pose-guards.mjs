// No server. node --import ./tests/lib/ts-resolve.mjs tests/impact-pose-guards.mjs
// Covers: src/features/creatures/impactPose.ts
import assert from "node:assert/strict";
import { ImpactPose } from "../src/features/creatures/impactPose.ts";

const BAD = [NaN, Infinity, -Infinity];
const REST = { neck: 0, bend: 0, stagger: 0 };
const read = p => ({ neck: p.neck, bend: p.bend, stagger: p.stagger });
const hit = (zone, amount, dir = [0, 0], yaw = 0) => { const p = new ImpactPose(); p.strike(zone, amount, dir, yaw); return p; };
const after = (p, ...steps) => { for (const dt of steps) p.step(dt); return read(p); };
// Strict deepEqual tells -0 from 0, so REST also proves there is no -0.
const near = (got, want, name) => { for (const k in want) assert.ok(Math.abs(got[k] - want[k]) < 1e-12, `${name} ${k}: ${got[k]} not ${want[k]}`); };

/* ── A good hit is the damped sine ── */
const wave = (zone, force, side, t) => ({
  neck: side * force * (zone === "head" ? 0.66 : 0.16) * Math.exp(-7 * t) * Math.sin(21 * t),
  bend: side * force * (zone === "body" ? 0.31 : 0.12) * Math.exp(-5 * t) * Math.sin(14 * t),
  stagger: force * (zone === "limb" ? 0.68 : 0.13) * Math.exp(-4 * t) * Math.sin(9 * t),
});
for (const zone of ["head", "body", "limb"]) for (const [dir, yaw, side] of [[[1, 0], 0, -1], [[-1, 0], 0, 1], [[1, 0], Math.PI, 1], [[0, -1], Math.PI / 2, -1]]) {
  const p = hit(zone, 0.8, dir, yaw);
  for (let i = 1; i <= 60; i++) { p.step(1 / 60); near(read(p), wave(zone, 0.8, side, i / 60), `${zone} frame ${i}`); }
}
near(after(hit(undefined, 0.8), 0.1), wave("body", 0.8, 1, 0.1), "no zone is the body");
near(after(hit("body", 0.01), 0.1), wave("body", 0.3, 1, 0.1), "lightest");
near(after(hit("body", 50), 0.1), wave("body", 1.35, 1, 0.1), "hardest");
{
  const p = hit("body", 0.8); p.step(0.1);
  const left = Math.abs(p.bend);
  p.strike("body", 0.5, [0, 0], 0);
  near(after(p, 0.1), wave("body", 0.5 + left, 1, 0.1), "a second hit adds to the first");
}

/* ── Broken hits ── */
for (const bad of BAD) {
  assert.deepEqual(after(hit("body", bad), 0.1), after(hit("body", 0.3), 0.1), `amount ${bad} is the lightest hit`);
  for (const [dir, yaw] of [[[bad, 0], 0], [[0, bad], 0], [[1, 0], bad]]) {
    assert.deepEqual(after(hit("head", 0.8, dir, yaw), 0.1), after(hit("head", 0.8), 0.1), `direction ${dir} yaw ${yaw}`);
  }
  // The next good hit is not spoiled, even with a bend already broken.
  const p = hit("body", bad, [bad, bad], bad);
  p.step(2); p.strike("body", 0.8, [0, 0], 0);
  near(after(p, 0.1), wave("body", 0.8, 1, 0.1), `good hit after ${bad}`);
  p.bend = bad; p.strike("body", 0.8, [0, 0], 0);
  near(after(p, 0.1), wave("body", 0.8, 1, 0.1), `bend was ${bad}`);
}

/* ── Broken steps ── */
{
  const p = hit("head", 0.8), clean = hit("head", 0.8);
  after(p, 0.05); after(clean, 0.05);
  for (const dt of [NaN, -1, 0, -Infinity]) assert.deepEqual(after(p, dt), read(clean), `step ${dt} changes nothing`);
  assert.deepEqual(after(p, 0.05), after(clean, 0.05), "and no time was lost");
}
for (const side of [[1, 0], [-1, 0]]) for (const steps of [[Infinity], [0.1, Infinity], [1.25], [0.1, 5], [Number.MAX_VALUE]]) {
  const p = hit("head", 1, side);
  assert.deepEqual(after(p, ...steps), REST, `steps ${steps} settle`);
  assert.deepEqual(after(p, 0.1, NaN, Infinity), REST, "and stay settled");
  p.strike("head", 0.8, [0, 0], 0);
  near(after(p, 0.1), wave("head", 0.8, 1, 0.1), "and can be hit again");
}
assert.deepEqual(after(new ImpactPose(), 0.1, Infinity), REST, "never hit, never moves");
// An endless step ends at the settled age with plain zeros, whatever came before it: new, older than settled, or mid-hit.
const old = new ImpactPose(); old.age = 2; old.neck = old.bend = old.stagger = -0;
const midway = hit("limb", 1, [1, 0]); midway.step(0.1);
for (const [name, p] of Object.entries({ "brand new": new ImpactPose(), old, midway })) {
  p.step(Infinity);
  assert.equal(p.age, 1.25, `${name}: age`);
  assert.equal(p.neck, 0, `${name}: neck`); assert.equal(p.bend, 0, `${name}: bend`); assert.equal(p.stagger, 0, `${name}: stagger`);
}

console.log("ok  impact pose guards: damped sine, broken hits, broken steps, clean settle");
