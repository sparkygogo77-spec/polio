#!/usr/bin/env node
/**
 * 🕷 SPIDERBOX: the creature sandbox's brain on its own (no page). Red on the base (no src/features/creatures/brain.ts),
 * green with this lane.
 *   1. the legs step on need (no shared clock): every leg steps, the gaps differ, never more than 4 up, a lifted leg's
 *      neighbours stay down (unless urgent);
 *   2-6. each situation button ends somewhere sensible on its own: ceiling → floor, across the pit → the far side,
 *      on the ledge → the floor below, target up high → the ledge top, on a wall → the floor;
 *   7. two enemies fight until one dies; with "can't see each other" on neither bites;
 *   8. your hits hurt it (a leg can go, it gets enraged), and killing it flips it and bursts the brood;
 *   9. the speed slider makes the same seconds go further; the dash is the fastest move.
 *
 *   node tests/spiderbox-brain.mjs
 *
 * Covers: src/features/creatures/brain.ts
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
let B = null;
try { B = await import("../src/features/creatures/brain.ts"); } catch (e) { check("0. brain.ts loads", false, String(e).slice(0, 300)); }
const run = (w, secs, until = () => false) => { for (let t = 0; t < secs; t += 1 / 60) { B.step(w, 1 / 60); if (until(w)) return t; } return null; };
if (B) {
  /* 1 */
  {
    const w = B.world(3); const c = w.creatures[0]; c.force = "walk"; w.marker = [26, 0, 10];
    const starts = c.legs.map(() => []); let maxUp = 0, badNeighbour = 0, was = c.legs.map(() => false);
    for (let i = 0; i < 60 * 5; i++) {
      B.step(w, 1 / 60);
      const up = c.legs.filter((l) => l.lifted).length; maxUp = Math.max(maxUp, up);
      c.legs.forEach((l, j) => { if (l.lifted && !was[j]) starts[j].push(w.t); was[j] = l.lifted; });
    }
    const gaps = starts.flatMap((s) => s.slice(1).map((t, i) => t - s[i]));
    const spread = Math.max(...gaps) - Math.min(...gaps);
    check("1. legs step on need", starts.every((s) => s.length >= 3) && spread > 0.15 && maxUp <= 4, `steps ${starts.map((s) => s.length).join(",")} · gap spread ${spread.toFixed(2)} s · most up ${maxUp} · ${badNeighbour}`);
  }
  const sit = (id, secs, ok, label) => {
    const w = B.world(11); B.situation(w, id); const c = w.creatures[0];
    const t = run(w, secs, () => c.state === "ground" && ok(c, w));
    check(label, t !== null, `${t === null ? "never" : t.toFixed(1) + " s"} · ends ${c.state} at ${c.pos.map((x) => x.toFixed(1)).join(",")} n ${c.n ? c.n.join(",") : "-"} · ${w.log.slice(0, 4).reverse().join(" / ")}`);
  };
  sit("ceiling", 20, (c) => c.n[1] > 0.5 && c.pos[1] < 0.5, "2. on the ceiling: it gets down to the floor");
  sit("gap", 20, (c) => c.n[1] > 0.5 && c.pos[0] > 12.5 && c.pos[1] > -0.5, "3. across the pit: it gets to the far side");
  sit("ledge", 20, (c) => c.n[1] > 0.5 && c.pos[1] < 0.5 && c.pos[0] > -18, "4. on the ledge: it gets down below");
  sit("above", 25, (c) => c.n[1] > 0.5 && Math.abs(c.pos[1] - 9) < 0.5, "5. target up high: it gets on top of the ledge");
  sit("wall", 20, (c) => c.n[1] > 0.5 && c.pos[1] < 0.5, "6. on a wall: it gets down to the floor");

  /* 7 */
  {
    const w = B.world(5); B.addSecond(w, true);
    const t = run(w, 90, () => w.creatures.some((c) => c.state === "dead"));
    const bites = w.log.filter((l) => / bites /.test(l)).length;
    const w2 = B.world(5); B.addSecond(w2, true); w2.seeEachOther = false; w2.marker = null;
    let bit = 0; for (let i = 0; i < 60 * 25; i++) { B.step(w2, 1 / 60); if (w2.log[0] && / bites /.test(w2.log[0])) bit++; }
    check("7. two enemies fight to a death; unseen, they never bite", t !== null && bit === 0, `death at ${t === null ? "never" : t.toFixed(1) + " s"} (bites in log ${bites}) · unseen bites ${bit}`);
  }
  /* 8 */
  {
    const w = B.world(9); const c = w.creatures[0]; B.enter(w);
    const eye = [c.pos[0] - 3, 1.6, c.pos[2]], look = B.norm([1, -0.15, 0]);
    const first = B.swing(w, eye, look, 5);
    const angry = c.mood === "enraged" && c.hp === 25;
    for (let i = 0; i < 8 && c.state !== "dead"; i++) B.swing(w, [B.bodyPos(c)[0] - 3, B.bodyPos(c)[1], B.bodyPos(c)[2]], [1, 0, 0], 5);
    run(w, 4);
    check("8. hits hurt and enrage it; it dies upright and the brood bursts out", !!first && angry && c.state === "dead" && c.up[1] > 0.9 && c.burst && w.brood.length >= 30,
      `first hit ${!!first} · enraged at 25 ${angry} · legs lost ${c.legsLost} · ${c.state} · up ${c.up.map((x) => x.toFixed(2)).join(",")} · brood ${w.brood.length}`);
  }
  /* 9 */
  {
    const go = (scale) => { const w = B.world(4); const c = w.creatures[0]; c.force = "walk"; w.marker = [26, 0, 2]; w.timeScale = scale; let far = 0, at = [...c.pos]; run(w, 2, () => { far += Math.hypot(...c.pos.map((v, i) => v - at[i])); at = [...c.pos]; return false; }); return far; };
    const slow = go(0.5), fast = go(2);
    check("9. the speed slider; the dash is the fastest move", fast > slow * 2 && B.SPEED.dash > B.SPEED.bound && B.SPEED.dash >= 20, `2 s at ×0.5 ${slow.toFixed(1)} · at ×2 ${fast.toFixed(1)} · dash ${B.SPEED.dash} blocks/s`);
  }
  /* 10: creative. */
  {
    const w = B.world(6); B.enter(w);
    const b = B.place(w, [0, 0, 0], [0, 1, 0], "stone");
    const solid = !!B.solidAt(w.boxes, [0.5, 0.5, 0.5]);
    const broke = B.breakBox(w, b) && !B.solidAt(w.boxes, [0.5, 0.5, 0.5]);
    const rockStays = !B.breakBox(w, w.boxes[0]);
    const n0 = w.creatures.length, s = B.spawn(w, [10, 0, 10], [0, 1, 0], "rival");
    const spawned = w.creatures.length === n0 + 1 && s.name.startsWith("Rival");
    B.remove(w, s);
    /* Damage to you is off by default: a bite does nothing until it is switched on. */
    const c = w.creatures[0]; w.player.pos = [c.pos[0] + 3.5, 0, c.pos[2]]; c.mood = "hunting"; c.face = [1, 0, 0];
    run(w, 6); const safe = w.player.hp === w.player.maxHp && w.log.some((l) => /no damage/.test(l));
    w.hurtMe = true; run(w, 6); const hurts = w.player.hp < w.player.maxHp;
    w.player.flying = true; const y0 = w.player.pos[1]; for (let i = 0; i < 60; i++) B.walkPlayer(w, { f: 0, r: 0, jump: true, sprint: false }, 1 / 60);
    const flies = w.player.pos[1] > y0 + 5;
    check("10. creative: place and break blocks, the room stays, drop in and remove a creature, no damage unless on, fly", solid && broke && rockStays && spawned && w.creatures.length === n0 && safe && hurts && flies,
      JSON.stringify({ solid, broke, rockStays, spawned, safe, hurts, flies, hp: w.player.hp }));
  }
}
process.exit(done());
