#!/usr/bin/env node
/**
 * 🕷 SPIDERBOX courses (J, 29 Nov 22:59: "more intricate testing structures for every model … a deep tunnel with very
 * difficult terrain"), no page. Red on the base (no courses.ts), green with this lane.
 *   1. every course's start, door and situation spots sit on a surface, and the targets are in open air;
 *   2. the deep tunnel is deep and hard: 50+ deep, 130+ long, a one-block beam, a crevice narrower than the spider;
 *   3-4. in each course the spider, put into each situation, runs 45 s without going inside rock or breaking (NaN),
 *        and gets at least half way to its target in most of them (the numbers per spot are printed);
 *   5. switching course moves the creatures and you to its start, and its situations replace the room's.
 *
 *   node tests/spiderbox-courses.mjs
 *
 * Covers: src/features/creatures/courses.ts, src/features/creatures/brain.ts
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
let B = null, C = null;
try { B = await import("../src/features/creatures/brain.ts"); C = await import("../src/features/creatures/courses.ts"); } catch (e) { check("0. courses.ts loads", false, String(e).slice(0, 300)); }
if (B && C) {
  const courses = [C.tunnel(), C.gauntlet()];
  /* 1 */
  const bad = [];
  for (const k of courses) {
    const on = (p, n, what) => { if (!B.solidAt(k.boxes, [p[0] - n[0] * 0.1, p[1] - n[1] * 0.1, p[2] - n[2] * 0.1]) || B.solidAt(k.boxes, [p[0] + n[0] * 0.5, p[1] + n[1] * 0.5, p[2] + n[2] * 0.5])) bad.push(`${k.id}:${what}`); };
    on(k.start, [0, 1, 0], "start"); on(k.player, [0, 1, 0], "door");
    for (const s of k.spots) { on(s.pos, s.n, s.id); if (B.solidAt(k.boxes, [s.marker[0], s.marker[1] + 0.5, s.marker[2]])) bad.push(`${k.id}:${s.id} target in rock`); }
  }
  check("1. starts, doors and situation spots sit on surfaces; targets in open air", bad.length === 0, bad.join(", "));
  /* 2 */
  const t = courses[0];
  const deep = t.inner.max[1] - t.inner.min[1], long = t.inner.max[0] - t.inner.min[0];
  const beam = t.boxes.some((b) => b.max[2] - b.min[2] <= 1 && b.max[0] - b.min[0] >= 10);
  const crevice = !B.solidAt(t.boxes, [30, -38, 0]) && !!B.solidAt(t.boxes, [30, -38, 2]) && !!B.solidAt(t.boxes, [30, -38, -2]);
  check("2. the deep tunnel is deep and hard", deep >= 50 && long >= 130 && beam && crevice && t.boxes.length > 40, `deep ${deep} · long ${long} · beam ${beam} · crevice ${crevice} · ${t.boxes.length} rock boxes`);
  /* 3-4 */
  courses.forEach((k, ki) => {
    const rows = [];
    let sane = true, near = 0;
    for (const s of k.spots) {
      const w = B.world(13 + ki, k); const c = w.creatures[0];
      B.situation(w, s.id, c);
      const d0 = Math.hypot(...[0, 1, 2].map((i) => c.pos[i] - s.marker[i]));
      let best = d0, inRock = 0;
      for (let i = 0; i < 60 * 45; i++) {
        B.step(w, 1 / 60);
        if (c.pos.some((x) => !Number.isFinite(x))) { sane = false; break; }
        if (c.state === "ground" && B.solidAt(w.boxes, B.bodyPos(c))) inRock++;
        best = Math.min(best, Math.hypot(...[0, 1, 2].map((j) => c.pos[j] - s.marker[j])));
      }
      if (inRock > 30) sane = false;
      if (best < d0 * 0.5 || best < 6) near++;
      rows.push(`${s.id} ${d0.toFixed(0)}→${best.toFixed(0)}${inRock ? ` rock ${inRock}` : ""}`);
    }
    check(`${3 + ki}. ${k.label}: 45 s in each situation, never broken, mostly gets there`, sane && near >= Math.ceil(k.spots.length * 0.6), `${near}/${k.spots.length} half way · ${rows.join(" · ")}`);
  });
  /* 5 */
  {
    const w = B.world(3); B.enter(w); B.addSecond(w, false);
    B.setCourse(w, courses[0]);
    const ok = w.creatures.every((c) => c.pos[0] < -50) && w.player.pos[0] === courses[0].player[0] && w.course.spots[0].id === "top";
    B.situation(w, "beam");
    check("5. switching course moves everyone to its start; its situations replace the room's", ok && Math.abs(w.creatures[0].pos[1] + 10) < 0.01, `x ${w.creatures.map((c) => c.pos[0].toFixed(0)).join(",")} · you ${w.player.pos.join(",")} · spots ${w.course.spots.map((s) => s.id).join(",")}`);
  }
}
process.exit(done());
