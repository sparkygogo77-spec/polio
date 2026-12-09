#!/usr/bin/env node
/**
 * ⚡ SANDPERF2 (J, 6 Dec: "optimize" the sandbox): `sightClear` (senses.ts) skips a body capsule the ray never comes
 * near with one exact segment-to-segment distance, before the 24-step search and the 20-step halving. Same answers as
 * the old search, in well under half the time on rays that mostly miss (every creature's eyes, every frame).
 *
 *   node tests/sandperf-sight.mjs
 *
 * Red on base: the old search runs for every capsule, so it is no faster than the copy of the old code below.
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const S = await import(new URL("../src/features/creatures/senses.ts", import.meta.url).href);

/* The old search, as it was on base (the reference for "same answers"). */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function capGap(p, c) {
  const a = [c[0], c[1], c[2]], ab = sub([c[3], c[4], c[5]], a), l = dot(ab, ab);
  const t = l < 1e-12 ? 0 : clamp(dot(sub(p, a), ab) / l, 0, 1);
  return len(sub(p, add3(a, ab, t))) - c[6];
}
function oldCaps(from, to, caps) {
  const d = sub(to, from), n = len(d);
  if (n < 1e-6) return 1;
  let best = 1;
  for (const c of caps) {
    if (capGap(from, c) < 0.35 * c[6]) continue;
    let lo = 0, hi = best;
    for (let i = 0; i < 24; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (capGap(add3(from, d, m1), c) < capGap(add3(from, d, m2), c)) hi = m2; else lo = m1; }
    const tm = (lo + hi) / 2;
    if (capGap(add3(from, d, tm), c) > 0) continue;
    let a = 0, z = tm;
    for (let i = 0; i < 20; i++) { const m = (a + z) / 2; if (capGap(add3(from, d, m), c) > 0) a = m; else z = m; }
    best = Math.min(best, a);
  }
  return best;
}

/* A seeded scene: a creature's body as 14 capsules round the origin; rays from its eyes out to 30 m, most of them clear. */
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const caps = [];
for (let i = 0; i < 14; i++) {
  const a = [rnd() * 4 - 2, rnd() * 1.5, rnd() * 4 - 2];
  caps.push([...a, a[0] + rnd() - 0.5, a[1] + rnd() * 0.6, a[2] + rnd() - 0.5, 0.08 + rnd() * 0.35]);
}
caps.push([0, 1, 0, 0, 1, 0, 0.3]); /* a ball (no axis) */
caps.push([0.5, 0.5, 0.5, 0.5, 0.5, 2.5, 0.2]);
const rays = [];
for (let i = 0; i < 3000; i++) {
  const from = [rnd() * 0.6 - 0.3, 1.6 + rnd() * 0.3, 1.8 + rnd() * 0.3];
  const yaw = rnd() * Math.PI * 2, pitch = (rnd() - 0.6) * 1.2, r = 2 + rnd() * 28;
  rays.push([from, [from[0] + Math.sin(yaw) * Math.cos(pitch) * r, from[1] + Math.sin(pitch) * r, from[2] + Math.cos(yaw) * Math.cos(pitch) * r]]);
}
/* plus rays aimed straight through capsules and grazing past them */
for (const c of caps) for (const k of [-1.2, -1.0, -0.999, -0.5, 0, 0.5, 0.999, 1.0, 1.001, 1.2]) {
  const m = [(c[0] + c[3]) / 2, (c[1] + c[4]) / 2 + k * c[6], (c[2] + c[5]) / 2];
  rays.push([[m[0] - 6, m[1], m[2] + 3], [m[0] + 6, m[1], m[2] - 3]]);
}

let same = 0, blocked = 0, worst = 0;
for (const [f, t] of rays) {
  const a = S.sightClear(f, t, { caps }), b = oldCaps(f, t, caps);
  if (b < 1) blocked++;
  const e = Math.abs(a - b);
  worst = Math.max(worst, e);
  if (e < 1e-9) same++;
}
check(`same answers as the old search on ${rays.length} rays (${blocked} blocked; worst difference ${worst.toExponential(1)})`, same === rays.length && blocked > 50);

const time = (fn) => {
  let best = Infinity;
  for (let k = 0; k < 7; k++) { const t0 = performance.now(); for (const [f, t] of rays) fn(f, t); best = Math.min(best, performance.now() - t0); }
  return best;
};
time((f, t) => S.sightClear(f, t, { caps })); time((f, t) => oldCaps(f, t, caps)); /* warm both */
const now = time((f, t) => S.sightClear(f, t, { caps })), was = time((f, t) => oldCaps(f, t, caps));
check(`sightClear at most 45% of the old search's time (${now.toFixed(1)} ms vs ${was.toFixed(1)} ms for ${rays.length} rays)`, now <= was * 0.45);
process.exit(done());
