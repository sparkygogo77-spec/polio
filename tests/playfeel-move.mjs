#!/usr/bin/env node
/**
 * 🎮 PLAYFEEL (J, 30 Nov 2026: "moving doesnt feel like the game"). Red on the base, green on the branch. No server:
 * Play's physics run in Node and are held to Minecraft's own numbers (per tick, 20 ticks a second):
 *   1. walking tops out at 4.317 blocks/s (0.1 push, 0.546 kept a tick) and sprinting at 5.612;
 *   2. it gets there the game's way: 90% of walking speed in 0.15-0.25 s (the game: 3.8 ticks, 0.19 s), not a ramp;
 *   3. letting go stops the same way: under 10% of the speed in 0.25 s;
 *   4. a jump peaks at 1.2522 blocks (0.42 up, 0.08 gravity, 0.98 kept) and lands in 0.52-0.62 s (the game: 12 ticks);
 *   5. a sprinting jump pushes 4 blocks/s forward (0.2 a tick): just after it, over 9 blocks/s;
 *   6. in the air with no key held you slow as the game (0.91 a tick): after 1 s under 20% of the run left;
 *   7. a ledge 0.5 high is stepped onto without a jump (the game steps 0.6);
 *   8. a full block is not (it needs a jump);
 *   9. 🔁 SAMEFEEL: a swing let go at 20 blocks/s has the game's air (0.91 a tick): the mod keeps 0.99 only on a line
 *      (WebShooterClient.afterMove) or after a fling, so after 1 s under 4 blocks/s are left (0.91^20 × 20 = 3.0).
 *
 *   node tests/playfeel-move.mjs          (PHYSICS=C:/path/physics.ts to hold another copy to it, e.g. the base's)
 *
 * Covers: src/features/playtest/physics.ts
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
let P;
try { P = await import(process.env.PHYSICS ? new URL("file:///" + process.env.PHYSICS).href : "../src/features/playtest/physics.ts"); } catch (e) { check("0. physics.ts loads", false, String(e).slice(0, 200)); done(); process.exit(1); }

/* J's super speed (FAST) builds on a long sprint; it is his mod's, not the game's, so it is off here. */
P.TUNE.superSprint = P.TUNE.sprint;
const flat = P.worldOf([]);
const I = { yaw: 0, pitch: 0 };
const dt = 1 / P.STEPS_PER_SECOND;
const hs = (p) => Math.hypot(p.vel[0], p.vel[2]);
const settle = (p, w = flat) => P.run(w, p, I, 0.3);

/* 1-2. Walking and sprinting, from standing. */
{
  const p = P.newPlayer([0.5, 0, 0.5]); settle(p);
  let t90 = null;
  for (let t = 0; t < 2; t += dt) { P.step(flat, p, { ...I, forward: true }, dt); if (t90 === null && hs(p) >= 0.9 * 4.317) t90 = t; }
  const walk = hs(p);
  const q = P.newPlayer([0.5, 0, 0.5]); settle(q);
  P.run(flat, q, { ...I, forward: true, sprint: true }, 1.4);
  const sprint = hs(q);
  check("1. walk tops out at 4.317 blocks/s and sprint at 5.612", Math.abs(walk - 4.317) < 0.02 && Math.abs(sprint - 5.612) < 0.03, `walk ${walk.toFixed(3)}, sprint ${sprint.toFixed(3)}`);
  check("2. 90% of walking speed in 0.15-0.25 s (the game: 0.19 s)", t90 !== null && t90 >= 0.15 && t90 <= 0.25, `t90 ${t90?.toFixed(3)} s`);
  /* 3. Let go. */
  P.run(flat, p, I, 0.25);
  check("3. letting go: under 10% of the speed after 0.25 s", hs(p) < 0.1 * 4.317, `left ${hs(p).toFixed(3)}`);
}

/* 4. A standing jump. */
{
  const p = P.newPlayer([0.5, 0, 0.5]); settle(p);
  let peak = 0, t = 0, left = false;
  P.step(flat, p, { ...I, jump: true }, dt);
  for (t = dt; t < 2; t += dt) { P.step(flat, p, I, dt); peak = Math.max(peak, p.pos[1]); if (p.pos[1] > 0.01) left = true; if (left && p.onGround) break; }
  check("4. a jump peaks at 1.2522 blocks and lands in 0.52-0.62 s (the game: 12 ticks)", Math.abs(peak - 1.2522) < 0.03 && t >= 0.52 && t <= 0.62, `peak ${peak.toFixed(4)}, air ${t.toFixed(3)} s`);
}

/* 5. A sprinting jump. */
{
  const p = P.newPlayer([0.5, 0, 0.5]); settle(p);
  P.run(flat, p, { ...I, forward: true, sprint: true }, 1.2);
  /* 🔁 SAMEFEEL: a press counts at the next game tick (as in the game), so the jump is held one tick. */
  P.run(flat, p, { ...I, forward: true, sprint: true, jump: true }, 1 / 20);
  check("5. a sprinting jump pushes 4 blocks/s forward: over 9 blocks/s just after", hs(p) > 9, `${hs(p).toFixed(2)} blocks/s`);
}

/* 6. Off a ledge with no key held (a tall tower so the fall lasts). */
{
  const w = P.worldOf([{ min: [0, 0, 0], max: [1, 60, 1] }]);
  const p = P.newPlayer([0.5, 60, 0.5]); settle(p, w);
  P.run(w, p, { ...I, forward: true }, 0.8); /* runs off the top's edge (yaw 0 faces −z) */
  const v0 = hs(p);
  P.run(w, p, I, 1);
  check("6. in the air with no key: under 20% of the run left after 1 s (0.91 a tick)", !p.onGround && hs(p) < 0.2 * v0, `from ${v0.toFixed(2)} to ${hs(p).toFixed(2)}`);
}

/* 7-8. Steps. Feet held at 0.5 up (as on a slab), a block ahead whose top is 1 up: 0.5 above the feet. */
{
  const half = { moon: undefined, solid: (x, y, z) => y < 0 || (y === 0 && z === -2 && x === 0) };
  const q = P.newPlayer([0.5, 0.5, 0.5]);
  q.onGround = true; q.vel = [0, 0, 0];
  /* Hold it at 0.5 on the ground and walk at the ledge (−z): one block up from the ground, 0.5 above the feet. */
  let stepped = false;
  for (let t = 0; t < 1.5; t += dt) {
    if (q.pos[1] < 0.5) { q.pos[1] = 0.5; q.vel[1] = 0; q.onGround = true; }
    if (!stepped) q.onGround = true;
    P.step(half, q, { ...I, forward: true }, dt);
    if (q.pos[1] >= 0.999 && q.pos[2] < -1) stepped = true;
  }
  check("7. a ledge 0.5 above the feet is stepped onto without a jump", stepped, `at y ${q.pos[1].toFixed(3)}, z ${q.pos[2].toFixed(2)}`);
  const r = P.newPlayer([0.5, 0, 0.5]); settle(r, P.worldOf([{ min: [0, 0, -2], max: [1, 1, -1] }]));
  P.run(P.worldOf([{ min: [0, 0, -2], max: [1, 1, -1] }]), r, { ...I, forward: true }, 1.5);
  check("8. a full block is not stepped onto", r.pos[1] < 0.01 && r.pos[2] > -1.01, `at y ${r.pos[1].toFixed(3)}, z ${r.pos[2].toFixed(2)}`);
}

/* 9. A fast carry (a swing let go at 20 blocks/s, high up). */
{
  const p = P.newPlayer([0.5, 200, 0.5]); p.onGround = false; p.vel = [0, 0, -20];
  P.run(flat, p, I, 1);
  check("9. a swing let go has the game's air (0.91 a tick): under 4 of 20 blocks/s after 1 s", hs(p) < 4 && hs(p) > 2, `${hs(p).toFixed(2)} blocks/s`);
}
done();
