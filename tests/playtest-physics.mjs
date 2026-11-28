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
  /* A pendulum with no push: the fastest speed is about what the drop gives (v² = 2 g h), a little under for the drag. */
  const fromDrop = Math.sqrt(2 * P.GRAVITY * (top - lowest));
  check("2. held for 1 s it swings like a pendulum: fastest speed from the drop alone (within 15%), still held", held && fastest > 0.85 * fromDrop && fastest < 1.05 * fromDrop + 6, `fastest ${fastest.toFixed(2)} drop gives ${fromDrop.toFixed(2)} (top ${top.toFixed(2)} lowest ${lowest.toFixed(2)})`);
  /* Let go near the bottom: momentum kept, then a free fall to the ground. */
  const vAtRelease = P.length(p.vel);
  P.run(s.world, p, { ...I }, 0.01);
  check("3. letting go drops the line and keeps the speed", p.line === null && Math.abs(P.length(p.vel) - vAtRelease) < 0.6, `${vAtRelease.toFixed(2)} → ${P.length(p.vel).toFixed(2)}`);
  for (let i = 0; i < 20 && !p.onGround; i++) P.run(s.world, p, I, 0.25);
  /* Where this lands with the numbers in physics.ts (worked out once, 28 Nov 2026). A change to any number moves it. */
  const EXPECT = [4.3, 0, 2], dist = Math.hypot(p.pos[0] - EXPECT[0], p.pos[1] - EXPECT[1], p.pos[2] - EXPECT[2]);
  check("4. click, run, jump, hold 1 s, let go: lands within 1.5 blocks of the expected spot", p.onGround && dist < 1.5, `at ${p.pos.map((v) => v.toFixed(2))} (${dist.toFixed(2)} off)`);
  const r = P.raycast(s.world, [10, 1.62, 2], [0, 1, 0], 50);
  check("5. a web straight up from under the beam hits its underside at 22", !!r && Math.abs(r.point[1] - 22) < 1e-6, JSON.stringify(r));
  const q = P.startPlayer(P.scene("flat"));
  P.run(P.scene("flat").world, q, { yaw: 0, pitch: 1.4, fire: true }, 0.2);
  check("6. a web into the empty sky says so and makes no rope", q.line === null && /nothing within/.test(q.note), q.note);
}
done();
