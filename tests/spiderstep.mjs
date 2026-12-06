#!/usr/bin/env node
/**
 * 🕸 SPIDERSTEP: the spider walks by its legs (J, 4 Dec 2026): the body goes where its planted feet carry it. Red on
 * the base (the brain moved the body itself; no spiderStep.ts), green with this lane. No page.
 *
 *   node tests/spiderstep.mjs
 *
 * Covers: src/features/creatures/spiderStep.ts, src/features/creatures/brain.ts
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const load = async (p) => { try { return await import(p); } catch (e) { check(`0. ${p} loads`, false, String(e).slice(0, 200)); return null; } };
const B = await load("../src/features/creatures/brain.ts");
const E = await load("../src/features/creatures/spiderStep.ts");
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const DT = 1 / 60;
const flatWorld = () => B.world(5, { ...B.roomCourse(), boxes: [{ min: [-200, -10, -200], max: [200, 0, 200], kind: "rock" }], inner: { min: [-200, 0, -200], max: [200, 20, 200] }, start: [0, 0, 0] });

if (B) {
  /* The legs, not the brain, move it: with no foot allowed down it goes nowhere. */
  const w = flatWorld(), c = w.creatures[0];
  B.step(w, DT); c.speed = 5; c.face = [1, 0, 0];
  for (const l of c.legs) { l.lifted = true; l.t = 0; l.dur = 100; l.from = [...l.foot]; l.to = [...l.foot]; }
  const from = [...c.pos];
  c.force = "walk"; w.marker = [100, 0, 0];
  for (let i = 0; i < 60; i++) B.step(w, DT);
  check("1. no feet down, the body stays put", gap(c.pos, from) < 0.05, `moved ${gap(c.pos, from).toFixed(2)} blocks in 1 s`);
}

if (E) {
  const ground = (height) => ({ foothold: (p) => [p[0], height(p[0]), p[2]], solid: (p) => p[1] < height(p[0]) - 1e-4 });
  let seed = 9;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  /** 10 s at one pace; what the feet and the body did. */
  const walk = (S, speed, height, aim = null, secs = 10) => {
    const { body: b, shape } = E.newSpider(S, ground(height));
    let moved = 0, slid = 0, fewMoved = 0, few = 0, dist = 0, tilt = 0, settled = null;
    for (let i = 0; i < secs * 60; i++) {
      const before = b.legs.map((l) => ({ down: !l.lifted, foot: [...l.foot] })), pos = [...b.pos];
      E.stepSpider(b, shape, { speed, aim, turnRate: 4.5, rand }, DT);
      b.legs.forEach((l, j) => { if (before[j].down && !l.lifted) slid = Math.max(slid, gap(l.foot, before[j].foot)); });
      const down = b.legs.filter((l) => !l.lifted).length;
      moved = gap(b.pos, pos);
      if (down < 3) { few++; fewMoved = Math.max(fewMoved, moved); }
      tilt = Math.max(tilt, Math.acos(Math.min(1, b.up[1])) * 180 / Math.PI);
      if (i === 60) settled = b.pos[0];
      if (i > 60) dist += Math.hypot(b.pos[0] - pos[0], b.pos[2] - pos[2]);
    }
    return { b, slid, fewMoved, few, tilt, pace: dist / (secs - 61 / 60), settled };
  };
  for (const S of [2, 36]) {
    for (const gait of ["walk", "run", "dash"]) {
      const want = E.tableFor(S)[gait], r = walk(S, want, () => 0);
      check(`2. S=${S} ${gait}: within 10% of ${want} blocks/s, feet never slide`, Math.abs(r.pace - want) < want * 0.1 && r.slid < 0.02 * S && r.fewMoved < 1e-9,
        `${r.pace.toFixed(2)} blocks/s · worst slide ${(r.slid / S).toFixed(4)} S · frames under 3 down ${r.few}, moved then ${r.fewMoved.toFixed(4)}`);
    }
    /* A 1-block step in S=2's units: 1/16 of the span up, climbed. */
    const rise = S / 16, at = E.tableFor(S).walk * 3, r = walk(S, E.tableFor(S).walk, (x) => (x > at ? rise : 0));
    check(`3. S=${S}: up a step, tilting as it goes`, r.tilt > 1.5 && Math.abs(r.b.pos[1] - rise) < rise * 0.25 && r.slid < 0.02 * S,
      `most tilt ${r.tilt.toFixed(1)}° · ends at height ${r.b.pos[1].toFixed(2)} of ${rise.toFixed(2)}`);
    const t = walk(S, E.tableFor(S).walk * 0.6, () => 0, [0, 0, 1], 5);
    check(`4. S=${S}: turns on its feet to where it is asked`, t.b.face[2] > 0.97 && t.slid < 0.02 * S, `faces ${t.b.face.map((v) => v.toFixed(2)).join(",")}`);
  }
}

if (B) {
  /* The sandbox spider (the orb weaver): walks and turns on flat ground and over a 1-block step. */
  const w = flatWorld(), c = w.creatures[0];
  w.boxes.push({ min: [12, 0, -40], max: [60, 1, 40], kind: "block" });
  c.force = "walk"; w.marker = [40, 1, 0];
  let slid = 0, worst = 0, climbedWall = false;
  const t0 = performance.now(), N = 60 * 6;
  for (let i = 0; i < N; i++) {
    const before = c.legs.map((l) => ({ down: !l.lifted, foot: [...l.foot] }));
    const s = performance.now(); B.step(w, DT); worst = Math.max(worst, performance.now() - s);
    c.legs.forEach((l, j) => { if (before[j].down && !l.lifted) slid = Math.max(slid, gap(l.foot, before[j].foot)); });
    if (c.n && c.n[1] < 0.9) climbedWall = true;
  }
  const ms = (performance.now() - t0) / N;
  check("5. sandbox spider walks up a 1-block step on its legs", c.pos[0] > 18 && Math.abs(c.pos[1] - 1) < 0.35 && !climbedWall && slid < 0.16,
    `at ${c.pos.map((v) => v.toFixed(1)).join(",")} · wall climbed ${climbedWall} · worst slide ${slid.toFixed(3)}`);
  w.marker = [c.pos[0], 1, 25];
  for (let i = 0; i < 60 * 4; i++) B.step(w, DT);
  check("6. it turns and walks off the new way", c.pos[2] > 10, `at ${c.pos.map((v) => v.toFixed(1)).join(",")} · facing ${c.face.map((v) => v.toFixed(2)).join(",")}`);
  check("7. frame cost", ms < 2, `${ms.toFixed(3)} ms a frame, worst ${worst.toFixed(1)} ms`);
}
done();
