// Covers: src/features/play/fpsMonitor.ts
// Run with node tests/fps-stutter-hud.mjs
import assert from "node:assert/strict";
import { classifyStutter, createFpsMonitor, duplicateMobWarning } from "../src/features/play/fpsMonitor.ts";

assert.deepEqual([24, 24.001, 50, 50.001, 100, 100.001].map(classifyStutter),
  ["smooth", "minor", "minor", "major", "major", "critical"]);

const monitor = createFpsMonitor(100);
assert.throws(() => createFpsMonitor(0), RangeError);
const empty = monitor.snapshot();
assert.equal(empty.fps, 0);
assert.equal(empty.worst, 0);
for (const end of [0, -1, NaN, Infinity]) monitor.recordFrame(0, end);
assert.deepEqual(monitor.snapshot(), empty);

let time = 0;
for (let ms = 100; ms >= 1; ms--) {
  monitor.recordFrame(time, time + ms);
  time += ms;
}
const stats = monitor.snapshot();
assert.equal(stats.fps, 100000 / 5050);
assert.equal(stats.p95, 95);
assert.equal(stats.p99, 99);
assert.equal(stats.worst, 100);
assert.equal(stats.stutters, 76);
assert.match(stats.topStrain, /No timings/);
monitor.recordFrame(time, time + 10);
assert.equal(monitor.snapshot().worst, 99);
assert.equal(stats.frames[0]?.ms, 100);
monitor.reset();
assert.deepEqual(monitor.snapshot(), empty);

const ring = createFpsMonitor(3);
/** @type {(subsystem: import("../src/features/play/fpsMonitor.ts").Subsystem, start: number, end: number) => import("../src/features/play/fpsMonitor.ts").Span} */
const span = (subsystem, start, end) => ({ subsystem, start, end });
const spike = ring.recordFrame(100, 220, [
  span("physics", 80, 100), span("render", 220, 240),
  span("physics", 90, 110), span("particles", 210, 250),
  span("mobs", 125, 175), span("mobs", 110, 130), span("mobs", 120, 122),
  span("mobs", 190, 195), span("beams", 120, 135),
  span("render", 170, 210), span("react", 160, 165), span("gc_hint", 155, 158),
], { "Mini Godzilla": 3, Boss: 1 });
assert.ok(spike);
assert.equal(spike.severity, "critical");
assert.deepEqual(Object.fromEntries(spike.tags.map(t => [t.subsystem, t.ms])), {
  physics: 10, particles: 10, mobs: 70, beams: 15, render: 40, react: 5, gc_hint: 3,
});
assert.match(ring.snapshot().topStrain, /Mobs.*70/);
assert.match(ring.snapshot().duplicateWarning ?? "", /3 × Mini Godzilla/);
assert.equal(duplicateMobWarning({ Boss: 1, Other: 0 }), undefined);
assert.match(duplicateMobWarning({ Boss: 2, Other: 4 }) ?? "", /4 × Other/);
ring.recordFrame(220, 270, [span("render", 220, 260)]);
ring.recordFrame(270, 290, [span("mobs", 270, 290)]);
assert.match(ring.snapshot().topStrain, /Render.*80/);
ring.recordFrame(290, 310);
assert.equal(ring.snapshot().duplicateWarning, undefined);
assert.equal(ring.snapshot().stutters, 1);

for (let i = 310; i < 10310; i += 10) ring.recordFrame(i, i + 10);
const rolled = ring.snapshot();
assert.deepEqual(rolled.frames.map(f => f.end), [10290, 10300, 10310]);
assert.equal(rolled.fps, 100);
assert.equal(rolled.p99, 10);
assert.equal(rolled.stutters, 0);
assert.equal(rolled.topStrain, "No stutters");
console.log("FPS monitor assertions passed");
