#!/usr/bin/env node
/**
 * 🎮 PLAYTEST part 2: the playable swing's physics on its own (no page): a scripted click, hold and release in the
 * tower-and-beam scene ends where it should, and the swing is a true pendulum (speed from the drop, not a push).
 * Red on the base (no src/features/playtest/physics.ts), green with this lane.
 *
 *   node tests/playtest-physics.mjs
 *
 * Covers: src/features/playtest/physics.ts
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
let P = null;
try { P = await import("../src/features/playtest/physics.ts"); } catch (e) { check("0. physics.ts loads", false, String(e).slice(0, 200)); }
if (P) {
  const s = P.scene("tower");
  const p = P.startPlayer(s);
  /* Aim at the underside of the beam's end (14, 22, 2) from the roof across the gap. */
  const eye = P.eyeOf(p);
  const yaw = Math.PI / 2, pitch = Math.atan2(22 - eye[1], eye[0] - 14);
  const I = { yaw, pitch };
  P.run(s.world, p, I, 0.2);
  P.run(s.world, p, { ...I, fire: true }, 0.2);
  const anchor = p.line?.anchor;
  check("1. a click shoots the web at the crosshair: it sticks under the beam's end (14, 22, 2)", p.line?.kind === "held" && Math.abs(anchor[0] - 14) < 0.05 && Math.abs(anchor[1] - 22) < 0.01 && Math.abs(anchor[2] - 2) < 0.05, JSON.stringify(p.line));
  P.run(s.world, p, { ...I, fire: true, forward: true, sprint: true }, 0.6);
  P.run(s.world, p, { ...I, fire: true, forward: true, jump: true }, 0.1);
  const top = p.pos[1];
  let fastest = 0, lowest = Infinity;
  for (let i = 0; i < 480 * 1.0; i++) { P.step(s.world, p, { ...I, fire: true }, 1 / 480); fastest = Math.max(fastest, P.length(p.vel)); lowest = Math.min(lowest, p.pos[1]); }
  const held = p.line?.kind === "held";
  /* 🔁 SAMEFEEL: the game's swing line also pulls you along itself (WebRope.AUTO_PULL, 40 blocks/s²) up to 36 blocks/s
     (it was a pendulum with no pull here): faster than the drop alone gives, never over the top speed. */
  const fromDrop = Math.sqrt(2 * P.TUNE.gravity * Math.max(0, top - lowest));
  check("2. held for 1 s the swing line pulls you along it: faster than the drop alone, never over 36 blocks/s", (held || p.line === null) && fastest > fromDrop + 3 && fastest <= P.TUNE.zipTop + 0.01, `fastest ${fastest.toFixed(2)} drop gives ${fromDrop.toFixed(2)} (top ${top.toFixed(2)} lowest ${lowest.toFixed(2)})`);
  /* Let go near the bottom: momentum kept, then a free fall to the ground. */
  const vAtRelease = P.length(p.vel);
  P.run(s.world, p, { ...I }, 1 / 20); /* 🔁 SAMEFEEL: letting go counts at the next game tick */
  check("3. letting go drops the line and keeps the speed (one tick of gravity aside)", p.line === null && Math.abs(P.length(p.vel) - vAtRelease) < 1.6, `${vAtRelease.toFixed(2)} → ${P.length(p.vel).toFixed(2)}`);
  for (let i = 0; i < 20 && !p.onGround; i++) P.run(s.world, p, I, 0.25);
  /* Where this lands with the numbers in physics.ts (worked out once, 28 Nov 2026; again 6 Dec for 🔁 SAMEFEEL's game
     ticks and the swing line's pull). A change to any number moves it. */
  const EXPECT = [11.85, 0, 2], dist = Math.hypot(p.pos[0] - EXPECT[0], p.pos[1] - EXPECT[1], p.pos[2] - EXPECT[2]);
  check("4. click, run, jump, hold 1 s, let go: lands within 1.5 blocks of the expected spot", p.onGround && dist < 1.5, `at ${p.pos.map((v) => v.toFixed(2))} (${dist.toFixed(2)} off)`);
  const r = P.raycast(s.world, [10, 1.62, 2], [0, 1, 0], 50);
  check("5. a web straight up from under the beam hits its underside at 22", !!r && Math.abs(r.point[1] - 22) < 1e-6, JSON.stringify(r));
  const q = P.startPlayer(P.scene("flat"));
  P.run(P.scene("flat").world, q, { yaw: 0, pitch: 1.4, fire: true }, 0.2);
  check("6. a web into the empty sky says so and makes no rope", q.line === null && /nothing within/.test(q.note), q.note);
  /* Round 2: sprint, crouch, super jump, zip, flight, the moon. */
  const flat = P.scene("flat"), at = (x) => { const a = P.startPlayer(flat); P.run(flat.world, a, { yaw: 0, pitch: 0 }, 0.1); return a; };
  const w = at(), sp = at(), cr = at();
  P.run(flat.world, w, { yaw: 0, pitch: 0, forward: true }, 1); P.run(flat.world, sp, { yaw: 0, pitch: 0, forward: true, sprint: true }, 1); P.run(flat.world, cr, { yaw: 0, pitch: 0, forward: true, crouch: true }, 1);
  check("7. sprint is faster than the walk, crouch slower, eyes lower", Math.abs(P.length(w.vel) - P.TUNE.walk) < 0.05 && Math.abs(P.length(sp.vel) - P.superSpeedOf(sp)) < 0.6 && P.length(sp.vel) > P.TUNE.sprint && sp.sprinting && Math.abs(P.length(cr.vel) - P.TUNE.crouch) < 0.05 && P.eyeHeightOf(cr) === P.CROUCH_EYE, `${P.length(w.vel).toFixed(2)} ${P.length(sp.vel).toFixed(2)} ${P.length(cr.vel).toFixed(2)}`);
  /* The mountain scene's launch: stand on the moon scene's 1-block pad (3 blocks to its edge) and walk off crouched. */
  const pad = P.scene("moon"), e1 = P.startPlayer(pad), e2 = P.startPlayer(pad);
  P.TUNE.moonPull = 0;
  P.run(pad.world, e1, { yaw: 0, pitch: 0, forward: true, crouch: true }, 6);
  P.run(pad.world, e2, { yaw: 0, pitch: 0, forward: true }, 2);
  check("8. crouching you cannot walk off a block edge; walking you can", Math.abs(e1.pos[1] - 1) < 0.01 && e1.pos[2] > -3.35 && e1.pos[2] < -2.6 && Math.abs(e2.pos[1]) < 0.01, `crouched at ${e1.pos.map((v) => v.toFixed(2))}, walked to ${e2.pos.map((v) => v.toFixed(2))}`);
  P.TUNE.moonPull = P.DEFAULTS.moonPull;
  const sj = at(); let sjTop = 0;
  P.run(flat.world, sj, { yaw: 0, pitch: 0, crouch: true }, P.TUNE.superFull + 0.1);
  P.run(flat.world, sj, { yaw: 0, pitch: 0, crouch: true, jump: true }, 0.01);
  for (let i = 0; i < 480 * 3; i++) { P.step(flat.world, sj, { yaw: 0, pitch: 0 }, 1 / 480); sjTop = Math.max(sjTop, sj.pos[1]); }
  check("9. super jump: a full crouch charge then Space goes about 28 blocks up (a little under, for the drag)", sjTop > 22 && sjTop < 28.5, `top ${sjTop.toFixed(1)}`);
  P.TUNE.superHeight = 50; const sj2 = at(); let top2 = 0;
  P.run(flat.world, sj2, { yaw: 0, pitch: 0, crouch: true }, P.TUNE.superFull + 0.1); P.run(flat.world, sj2, { yaw: 0, pitch: 0, crouch: true, jump: true }, 0.01);
  for (let i = 0; i < 480 * 4; i++) { P.step(flat.world, sj2, { yaw: 0, pitch: 0 }, 1 / 480); top2 = Math.max(top2, sj2.pos[1]); }
  P.TUNE.superHeight = P.DEFAULTS.superHeight;
  check("…and its slider value is live: full height 50 jumps higher", top2 > sjTop + 10, `top ${top2.toFixed(1)}`);
  const tw = P.scene("tower"), z = P.startPlayer(tw); const ze = P.eyeOf(z);
  const zI = { yaw: Math.PI / 2, pitch: Math.atan2(22 - ze[1], ze[0] - 14) };
  P.run(tw.world, z, zI, 0.1); let zTop = 0;
  for (let i = 0; i < 480 * 1.2 && (i < 30 || z.zip); i++) { P.step(tw.world, z, { ...zI, zip: true }, 1 / 480); zTop = Math.max(zTop, P.length(z.vel)); }
  const zd = Math.hypot(z.pos[0] - 14, z.pos[1] + 1.9 - 22, z.pos[2] - 2);
  check("10. web zip: a held right click pulls you to the anchor at up to 36 blocks/s and lets go there", zTop > 20 && zTop <= P.TUNE.zipTop + 0.01 && zd < 3 && z.zip === null, `top ${zTop.toFixed(1)}, ${zd.toFixed(2)} from the anchor`);
  const fl = at();
  P.run(flat.world, fl, { yaw: 0, pitch: 0.5, fly: true, forward: true }, 1);
  check("11. flight: W flies where you look at 60 blocks/s, and stops when you let go", fl.flying && Math.abs(P.length(fl.vel) - 60) < 0.5 && fl.pos[1] > 10, `${P.length(fl.vel).toFixed(1)} at ${fl.pos[1].toFixed(1)} up`);
  P.run(flat.world, fl, { yaw: 0, pitch: 0.5, fly: true }, 0.5);
  check("…the ring holds you still in the air", P.length(fl.vel) < 0.01 && fl.pos[1] > 10, P.length(fl.vel).toFixed(2));
  const mn = P.scene("moon"), m = P.startPlayer(mn), up = { yaw: 0, pitch: 1.57, fly: true, forward: true };
  P.run(mn.world, m, up, 3);
  const early = m.pos[1]; let mFast = 0, t = 3;
  while (t < 40 && !m.onMoon) { P.run(mn.world, m, up, 0.25); t += 0.25; mFast = Math.max(mFast, P.length(m.vel)); }
  check("12. moon flight starts: straight up from the pad, faster above 600, into the moon's pull in under 20 s", early > 100 && mFast > 150 && mFast <= 240.5 && m.onMoon && t < 20, `y ${early.toFixed(0)} after 3 s, fastest ${mFast.toFixed(0)}, pull at ${t.toFixed(1)} s`);
  P.run(mn.world, m, { yaw: 0, pitch: 0 }, 1);
  const upNow = P.upOf(m);
  for (let i = 0; i < 480 * 60 && !m.onGround; i++) P.step(mn.world, m, { yaw: 0, pitch: 0 }, 1 / 480);
  /* 🔁 SAMEFEEL: the tick's own feet (pos is drawn between the last two ticks, a fast touchdown a little behind). */
  const mAt = m.clock?.at ?? m.pos;
  const mDist = Math.hypot(mAt[0] - P.MOON.centre[0], mAt[1] - P.MOON.centre[1], mAt[2] - P.MOON.centre[2]);
  check("…down flips towards the moon and you land on it", upNow[1] < -0.99 && m.onGround && Math.abs(mDist - P.MOON.radius) < 0.01, `up ${upNow.map((v) => v.toFixed(2))}, ${mDist.toFixed(2)} from its middle`);
}
done();
