#!/usr/bin/env node
/**
 * LIVE-57: the mountain lift's veins are written over in place, a bad frame time cannot poison it, and its flying
 * blocks stay capped with the oldest making way. The real engine and view, on the test mountain, with no canvas.
 * Covers: src/features/play/mountainLift.ts
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/mountain-lift-perf-guards.mjs
 */
import { MAX_DEBRIS, MountainLift, MountainLiftView, VoxelMountain } from "../src/features/play/mountainLift.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const finite = (...xs) => xs.flat(Infinity).every(Number.isFinite);
const make = () => { const m = new VoxelMountain(), c = m.size / 2; return { m, c, e: new MountainLift(m, m, () => m.mobs) }; };

/* 1: the veins */
{
  const { e, c } = make(), view = new MountainLiftView();
  view.update(e, 0.016);
  const geo = view.veins.geometry, attr = geo.getAttribute("position"), array = attr?.array;
  check("idle: the veins' points are there and none are drawn", !!attr && geo.drawRange.count === 0 && view.stats().veins === 0);
  check("the cap is gripped", e.grip([c, 40, c]) && e.state === "gripped");
  let crackles = 0, version = attr?.version ?? 0, same = true, good = true, last = "";
  for (let i = 0; i < 40; i++) {
    view.update(e, 0.016);
    const now = geo.getAttribute("position");
    same &&= now === attr && now.array === array;
    if (now.version === version) continue;
    version = now.version; crackles++;
    const n = geo.drawRange.count, drawn = Array.from(now.array.slice(0, n * 3)), key = drawn.join();
    good &&= n >= 80 && n <= 600 && n % 10 === 0 && finite(drawn) && key !== last && view.stats().veins === n / 2;
    last = key;
  }
  check("several crackles went by", crackles >= 5 && crackles <= 12, `${crackles} in 40 frames`);
  check("every crackle keeps the same attribute and array", same);
  check("every crackle draws fresh, finite points", good, `${geo.drawRange.count} points`);
  check("the veins' bounds are finite", finite(geo.boundingSphere?.radius ?? NaN));
  const counts = view.debrisCounts;
  e.spawn([0, 0, 0], [0, 0, 0], "stone", 0.3, 5); e.spawn([0, 0, 0], [0, 0, 0], "stone", 0.3, 5);
  view.update(e, 0.016); view.update(e, 0.016);
  check("debris counts: one map kept, not added up between frames", counts instanceof Map && view.debrisCounts === counts && view.stats().debris === 2, `${view.stats().debris} drawn`);
  e.chunk = [];
  view.update(e, 0.05); view.update(e, 0.05);
  check("no cap left: no veins drawn", geo.drawRange.count === 0);
  view.dispose();
}

/* 2: a bad frame time, in every state */
{
  const { e, c } = make(), view = new MountainLiftView();
  const bad = (state) => {
    e.spawn([c, 60, c], [1, 2, 3], "stone", 0.3, 5); e.spawn([c, 60, c], [1, 2, 3], "energy", 0.3, 5, 2);
    e.waves.push({ c: [c, 50, c], r: 0, max: 5, t: 0, dur: 0.7 });
    const in_ = e.state, t = e.t, off = [...e.off];
    for (const dt of [NaN, Infinity, -Infinity, undefined]) { e.step(dt); view.update(e, dt); }
    const ok = in_ === state && finite(e.t, e.off, e.vel, e.tumble, view.veinClock) && e.t === t && off.every((v, i) => v === e.off[i])
      && e.particles.length > 0 && e.particles.every((q) => finite(q.p, q.v, q.rot, q.age)) && e.waves.every((w) => finite(w.t, w.r));
    check(`a bad frame time while ${state}: all finite, no time passes`, ok, `t ${e.t}, veins ${view.veinClock}`);
  };
  const run = (until, max = 600) => { for (let i = 0; i < max && e.state !== until; i++) { e.step(0.016); view.update(e, 0.016); } };
  bad("idle");
  e.aim = { eye: [c, 60, c - 30], dir: [0, 0, 1] };
  e.grip([c, 40, c]); bad("gripped");
  e.leftDown(); bad("lifting");
  run("carrying"); bad("carrying");
  e.rightDown(); bad("thrown");
  run("impacted"); check("it still flies and lands after them", e.state === "impacted" && e.tel.impacts === 1, e.state);
  e.reset(); e.grip([c, 40, c]); e.implode(); bad("imploding");
  view.dispose();
}

/* 3: the cap on flying blocks */
{
  const { e } = make(), view = new MountainLiftView();
  const EXTRA = 500;
  let over = 0;
  const spawn = (id, life = 100) => { e.spawn([id, 500, 0], [0, 0, 0], "stone", 0.3, life); over = Math.max(over, e.particles.length); };
  const ids = () => e.particles.map((q) => q.p[0]);
  /* every third of the ones that stay is short-lived, so gaps open on both sides of the seam */
  for (let i = 0; i < MAX_DEBRIS + EXTRA; i++) spawn(i, i % 3 === 0 ? 0.03 : 100);
  check("never more than the cap", over === MAX_DEBRIS && e.particles.length === MAX_DEBRIS, `${over}`);
  const kept = ids().sort((a, b) => a - b);
  check("the oldest 500 made way, the rest are all there once", kept.every((v, i) => v === i + EXTRA));
  check("every spawn counted", e.tel.debrisSpawned === MAX_DEBRIS + EXTRA);
  e.step(0.016); view.update(e, 0.016);
  check("live count right while full, and all drawn", e.tel.debrisLive === MAX_DEBRIS && view.stats().debris === MAX_DEBRIS, `${e.tel.debrisLive}`);
  e.step(0.016);
  const want = []; for (let i = EXTRA; i < MAX_DEBRIS + EXTRA; i++) if (i % 3) want.push(i);
  check("spent ones go, the rest lie oldest first", ids().join() === want.join() && e.tel.debrisLive === want.length, `${e.tel.debrisLive} live`);
  /* fill up again and go over: still the oldest that make way */
  const room = MAX_DEBRIS - want.length;
  for (let i = 0; i < room + 10; i++) spawn(10000 + i);
  const now = new Set(ids());
  check("full again: the ten oldest make way", now.size === MAX_DEBRIS && want.slice(0, 10).every((v) => !now.has(v)) && want.slice(10).every((v) => now.has(v)) && now.has(10000 + room + 9));
  e.reset();
  spawn(1); spawn(2);
  check("reset starts a clean list", ids().join() === "1,2");
  view.dispose();
}

const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
