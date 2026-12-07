#!/usr/bin/env node
/**
 * 🏊 SAMEFEEL2 line 1 (J, 6 Dec 2026: "I cant swim and go under the water"). Red on the base, green on the branch. No
 * server. A pool 3 blocks deep (floor at y −3, water's top at y 0). The same keys go through two players, tick by tick:
 *   - THE GAME: a plain model written from Minecraft 26.3's classes (LivingEntity.aiStep / travelInWater /
 *     jumpInLiquid / getFluidFallingAdjustedMovement, Player.travel's swim, LocalPlayer's goDownInWater), NOT from physics.ts;
 *   - THE BUILDER: src/features/playtest/physics.ts at Play's 480 steps a second.
 * The feet must agree at every tick within 0.01 block:
 *   1. stand in the water and sink 40 ticks (the sinking speed settles at −0.025 b/t, the formula's v = 0.8 v − 0.005);
 *   2. from the floor hold Space 40 ticks: swim up (top +0.135 b/t, v = 0.8 (v + 0.04) − 0.005) and bob at the top;
 *   3. eyes under, sprint forward looking 30° down 30 ticks: the sprint-swim (box 0.6, eyes 0.4, drag 0.9, follows the look);
 *   4. a fall from 10 blocks into the pool lands nothing (no crater, no slide, no shake);
 *   5. the sandbox player (world/player.ts) walked into the sea: its eyes go under the water (the base floats them on top).
 *
 *   node tests/samefeel2.mjs
 *
 * Covers: src/features/playtest/physics.ts, src/features/world/player.ts
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const P = await import("../src/features/playtest/physics.ts");
const TOL = 0.01;
const FLOOR = -3, TOP = 0;

/* ───────────── The game's model, from the class files (not from physics.ts) ───────────── */
const G = 0.08, FALL = 0.98, AIR = 0.91;
const WD = 0.8, WD_SPRINT = 0.9, WPUSH = 0.02, WUP = 0.04, WDOWN = 0.04, SINK = G / 16, THRESH = 0.4;
function game(start) {
  const s = { pos: [...start], dm: [0, 0, 0], onGround: false, swimming: false };
  return (k, pitch = 0) => {
    const depth = TOP - s.pos[1], wet = depth > 0.001;
    const under = s.pos[1] + (s.swimming ? 0.4 : 1.62) - 0.11111111 < TOP;
    for (const i of [0, 1, 2]) if (Math.abs(s.dm[i]) < 0.003) s.dm[i] = 0;
    let sprint = false;
    if (wet) {
      sprint = !!k.sprint && !!k.fwd && (s.swimming || under);
      s.swimming = s.swimming ? sprint : sprint && under;
      if (k.shift) s.dm[1] -= WDOWN;
      if (k.jump && (!s.onGround || depth > THRESH)) s.dm[1] += WUP;
      if (s.swimming) {
        const ly = Math.sin(pitch), q = ly < -0.2 ? 0.085 : 0.06;
        if (ly <= 0 || k.jump || depth > 0.9) s.dm[1] += (ly - s.dm[1]) * q;
      }
      if (k.fwd) s.dm[2] -= 0.98 * WPUSH; /* yaw 0: forward is −z */
    } else { s.swimming = false; if (k.fwd) s.dm[2] -= 0.98 * 0.02; }
    /* Entity.move: the floor stops the fall. */
    let ny = s.pos[1] + s.dm[1], hit = false;
    if (ny < FLOOR) { ny = FLOOR; hit = true; }
    s.pos = [s.pos[0] + s.dm[0], ny, s.pos[2] + s.dm[2]];
    if (hit) s.dm[1] = 0;
    s.onGround = hit || (s.dm[1] <= 0 && s.pos[1] - FLOOR < 0.001);
    if (wet) { const d = sprint ? WD_SPRINT : WD; s.dm = [s.dm[0] * d, s.dm[1] * 0.8 - (sprint ? 0 : SINK), s.dm[2] * d]; }
    else s.dm = [s.dm[0] * AIR, (s.dm[1] - G) * FALL, s.dm[2] * AIR];
    return { pos: [...s.pos], dm: [...s.dm], swimming: s.swimming };
  };
}

/* ───────────── The Builder ───────────── */
const pool = { solid: (_x, y) => y < FLOOR, water: () => TOP };
function builder(start) {
  const p = P.newPlayer(start, 0, 0);
  const per = Math.round(P.STEPS_PER_SECOND / 20);
  return {
    p,
    tick(k, pitch = 0) {
      const input = { forward: !!k.fwd, jump: !!k.jump, sprint: !!k.sprint, crouch: !!k.shift, yaw: 0, pitch };
      for (let i = 0; i < per; i++) P.step(pool, p, input, 1 / P.STEPS_PER_SECOND);
      return { pos: [...(p.clock?.at ?? p.pos)], swimming: !!p.swimming };
    },
  };
}
const worst = (a, b) => Math.max(...a.map((x, i) => Math.hypot(x[0] - b[i][0], x[1] - b[i][1], x[2] - b[i][2])));
function race(start, keysAt, ticks, pitch = 0) {
  const g = game(start), b = builder(start), gs = [], bs = [], gd = [];
  for (let t = 0; t < ticks; t++) { const k = keysAt(t); const r = g(k, pitch); gs.push(r.pos); gd.push(r.dm); bs.push(b.tick(k, pitch).pos); }
  return { gs, bs, gd, b };
}

/* 1. Sink 40 ticks from standing in the water, feet 0.5 under. */
{
  const r = race([0.5, -0.5, 0.5], () => ({}), 40);
  const w = worst(r.gs, r.bs), v = r.gd[39][1];
  check(`1. sinking 40 ticks: game and Builder within ${TOL} b every tick (worst ${w.toFixed(4)}), sinking speed ${v.toFixed(4)} b/t ≈ −0.025`, w < TOL && Math.abs(v + 0.025) < 0.001, { worst: w, v, game: r.gs[39], builder: r.bs[39] });
}
/* 2. Hold Space from the floor: swim up and bob at the top. */
{
  const r = race([0.5, FLOOR, 0.5], () => ({ jump: true }), 40);
  const w = worst(r.gs, r.bs), top = Math.max(...r.gd.slice(0, 15).map((d) => d[1]));
  check(`2. Space 40 ticks from the floor: within ${TOL} b every tick (worst ${w.toFixed(4)}), up speed reaches ${top.toFixed(3)} b/t (top 0.135)`, w < TOL && top > 0.12 && top < 0.136 && r.bs[39][1] > -1, { worst: w, top, game: r.gs.map((p) => +p[1].toFixed(3)), builder: r.bs.map((p) => +p[1].toFixed(3)) });
}
/* 3. Sprint-swim: eyes under (feet at −2.5), Ctrl + W, looking 30° down. */
{
  const pitch = -Math.PI / 6;
  const r = race([0.5, -2.5, 0.5], () => ({ fwd: true, sprint: true }), 30, pitch);
  const w = worst(r.gs, r.bs);
  check(`3. sprint-swim 30 ticks looking 30° down: within ${TOL} b every tick (worst ${w.toFixed(4)}), swimming, eyes 0.4`, w < TOL && !!r.b.p.swimming && Math.abs(P.eyeHeightOf(r.b.p) - 0.4) < 1e-9, { worst: w, game: r.gs[29], builder: r.bs[29], swimming: r.b.p.swimming });
}
/* 4. A fall from 10 blocks over the water into the pool lands nothing. */
{
  const b = builder([0.5, 10, 0.5]);
  let landed = null, shake = 0;
  for (let t = 0; t < 60; t++) { b.tick({}); landed ||= b.p.landing; shake = Math.max(shake, b.p.shakeNow); }
  check(`4. a 10-block fall into the pool: no landing (${landed?.kind ?? "none"}), no shake, under the water`, !landed && shake === 0 && b.p.pos[1] < TOP, { landed, shake, y: b.p.pos[1] });
}
/* 5. The sandbox player in the sea: walk in, stand still 3 s: the eyes go under. */
{
  const { Player } = await import("../src/features/world/player.ts");
  const sea = { heightAt: () => FLOOR, waterAt: () => TOP, solid: (_x, y) => Math.floor(y) < FLOOR };
  const pl = new Player();
  pl.place(0.5, TOP + 1.62 - 0.5, 0.5);
  pl.setMode("walk");
  for (let i = 0; i < 180; i++) pl.step(1 / 60, sea);
  check(`5. sandbox player in water 3 deep, 3 s: eyes at ${pl.y.toFixed(2)} (under the top ${TOP}), in water`, pl.y < TOP && pl.swimming, { eye: pl.y, feet: pl.body.pos, swimming: pl.swimming });
}
/* 6. Line 2: the game's controls live in one file; a lantern in hand charges on left + right, not right alone. */
{
  const fs = await import("node:fs");
  const ctl = fs.existsSync(new URL("../src/features/playtest/controls.ts", import.meta.url)) ? await import("../src/features/playtest/controls.ts") : null;
  const ok = !!ctl && !ctl.chargeHeld({ left: false, right: true }, "hand") && ctl.chargeHeld({ left: true, right: true }, "hand") && ctl.chargeHeld({ left: false, right: true }, "float")
    && ctl.CONTROLS.some((c) => /left \+ right/i.test(c.input) && c.builder === "same");
  const rig = fs.readFileSync(new URL("../src/features/play/chargeRig.ts", import.meta.url), "utf8");
  const pane = fs.readFileSync(new URL("../src/features/models/hub/pane/charge.tsx", import.meta.url), "utf8");
  check("6. controls.ts holds the game's table: right alone does not charge a lantern in hand, left + right does; the sandbox asks it; no right-click switch", ok && /chargeHeld\(/.test(rig) && !/rightClick/.test(rig + pane), { controls: !!ctl });
}
/* 7. Line 3: the Game take is built from numbers read out of the mod's files (game-numbers.json), today's timings. */
{
  const fs = await import("node:fs");
  const u = (p) => new URL(`../src/features/fplab/clips/${p}`, import.meta.url);
  const nums = fs.existsSync(u("game-numbers.json")) ? JSON.parse(fs.readFileSync(u("game-numbers.json"), "utf8")) : null;
  const gen = fs.readFileSync(u("gen-game.mjs"), "utf8");
  const take = JSON.parse(fs.readFileSync(u("lantern-charge.json"), "utf8")).takes.find((t) => t.id === "game");
  const n = (k) => nums?.numbers[k]?.value;
  const full = take.glow.find((k) => k.v >= 5)?.t;
  const want = n("charge_hold") + n("charge_reach") + n("charge_time");
  check(`7. the Game take reads the mod's numbers (hold ${n("charge_hold")} s, reach ${n("charge_reach")} s, charge ${n("charge_time")} s from ${nums?.from.commit}): full glow at ${full} s (the game's ${want} s), no hand-kept timings`,
    !!nums && /RingTuning\.java:\d+/.test(nums.numbers.charge_hold.at) && Math.abs(full - want) < 0.11 && !/const HOLD = \d/.test(gen) && /game-numbers\.json/.test(gen), { full, want, duration: take.duration });
}
done();
