#!/usr/bin/env node
/**
 * LIVE-58: a bad frame time or a bad look cannot poison (or hang) Play's body: `step()` and `catchUp()`, no page.
 * Covers: src/features/playtest/physics.ts
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/playtest-physics-dt-guards.mjs
 *
 * On the code before the guards an endless frame time never returns, so the bad-number checks print first.
 */
import * as P from "../src/features/playtest/physics.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
/** The parts of the player a step moves; `finite`: every number in them is a real one. */
const core = (p) => ({ pos: p.pos, vel: p.vel, dm: p.dm, time: p.time, frame: p.frame, yaw: p.yaw, pitch: p.pitch, clock: p.clock, turned: p.flip?.turned ?? 0 });
const finite = (v) => typeof v === "number" ? Number.isFinite(v) : !!v && Object.values(v).every(finite);
const snap = (p) => JSON.stringify(core(p));
const flat = P.scene("flat").world, H = 1 / P.STEPS_PER_SECOND;
const walk = { yaw: 0.4, pitch: 0.1, forward: true, sprint: true };
/** Mid-stride, part way between two ticks. */
const walker = () => { const p = P.startPlayer(P.scene("flat")); for (let i = 0; i < 490; i++) P.step(flat, p, walk, H); return p; };
/** Mid-air and mid-flip, so the parts that turn every step are live too. */
const flipper = () => {
  const p = P.newPlayer([0, 40, 0]);
  for (let i = 0; i < 60; i++) P.step(flat, p, { yaw: 0, pitch: 0, flip: true }, H);
  return p;
};
/** Near the moon with the view still turning over. */
const moon = P.scene("moon").world;
const turner = () => { const p = P.newPlayer([P.MOON.centre[0], P.MOON.centre[1] - P.MOON.radius - 5, P.MOON.centre[2]]); for (let i = 0; i < 10; i++) P.step(moon, p, { yaw: 0, pitch: 0 }, H); return p; };
const cases = [["walking", walker, flat, walk], ["flipping in the air", flipper, flat, { yaw: 0, pitch: 0 }], ["turning over by the moon", turner, moon, { yaw: 0, pitch: 0 }]];

{
  const p = walker(), f = flipper(), m = turner();
  check("set up: walking, between ticks", P.length(p.vel) > 1 && p.clock.acc > 0, `${P.length(p.vel).toFixed(2)} b/s`);
  check("set up: a flip under way, and a view turning over", f.flip?.turned > 0 && m.onMoon && m.frame[1][1] < 1 && m.frame[1][1] > -0.99);
}

const badTime = (dt) => {
  for (const [name, make, world, input] of cases) {
    const p = make(), was = snap(p), t0 = performance.now();
    P.step(world, p, input, dt); P.step(world, p, input, dt);
    const ms = performance.now() - t0;
    check(`a frame of ${dt}, ${name}: nothing moves, all finite`, finite(core(p)) && snap(p) === was && ms < 500, `${ms.toFixed(1)} ms`);
    /* and the next good frames run exactly as if the bad one never came */
    const q = make();
    for (let i = 0; i < 5; i++) { P.step(world, p, input, 0.05); P.step(world, q, input, 0.05); }
    check(`…and good frames after it run on as normal`, finite(core(p)) && snap(p) === snap(q) && snap(p) !== was);
  }
};
badTime(NaN); badTime(-1); badTime(-Infinity); badTime(undefined); badTime(0);

for (const bad of [NaN, Infinity, undefined]) {
  const p = walker(), { yaw, pitch } = p, pos = [...p.pos];
  P.step(flat, p, { ...walk, yaw: bad, pitch: bad }, 0);
  check(`a look of ${bad}: the last good look and the place stay`, p.yaw === yaw && p.pitch === pitch && p.pos.every((v, i) => v === pos[i]));
  const q = walker();
  for (let i = 0; i < 48; i++) { P.step(flat, p, { ...walk, yaw: bad, pitch: bad }, H); P.step(flat, q, walk, H); }
  check(`…and walking on with it goes the way you last looked`, finite(core(p)) && snap(p) === snap(q));
  P.step(flat, p, { ...walk, yaw: 1, pitch: 9 }, 0.05);
  check(`…and a good look takes over, pitch still held short of straight up`, p.yaw === 1 && Math.abs(p.pitch - (Math.PI / 2 - 0.001)) < 1e-12);
}

{
  const p = walker(), q = walker(), before = { time: p.time, z: p.pos[2], x: p.pos[0] };
  P.step(flat, p, walk, 0.05);
  for (let i = 0; i < 24; i++) P.step(flat, q, walk, H);
  const went = Math.hypot(p.pos[0] - before.x, p.pos[2] - before.z), apart = Math.hypot(...p.pos.map((v, i) => v - q.pos[i]));
  check("a normal 0.05 s step goes exactly as far as 24 small ones", Math.abs(p.time - before.time - 0.05) < 1e-9 && went > 0.5 && apart < 1e-9, `${went.toFixed(3)} blocks`);
}

const catches = (name, acc, frame, steps) => {
  let ran = 0, good = true;
  const left = P.catchUp(acc, frame, (dt) => { ran++; good &&= dt === H; if (ran > 10000) throw new Error("runs on for ever"); });
  check(name, good && Number.isFinite(left) && left >= 0 && left < H && Math.abs(ran - steps) <= 1, `${ran} steps, ${left} left`);
  return left;
};
check("catchUp: a NaN frame keeps what was left over", catches("catchUp(acc, NaN) runs nothing", H / 2, NaN, 0) === H / 2);
catches("catchUp(NaN, 0.02) starts afresh and runs the frame", NaN, 0.02, 0.02 / H);
catches("catchUp(0, -1) runs nothing", 0, -1, 0);
catches("catchUp(0, 0.02) as before", 0, 0.02, 0.02 / H);
catches("catchUp(0, 5) is still capped at FRAME_CAP", 0, 5, P.FRAME_CAP / H);
catches("catchUp(0, Infinity) runs nothing", 0, Infinity, 0);
try { catches("catchUp(Infinity, 0.02) starts afresh", Infinity, 0.02, 0.02 / H); } catch (e) { check("catchUp(Infinity, 0.02) starts afresh", false, e.message); }

{
  const p = walker(), at = p.time;
  P.step(flat, p, walk, 1e6);
  check("one huge step is capped like a slow frame", Math.abs(p.time - at - P.FRAME_CAP) < 1e-9 && finite(core(p)), `${(p.time - at).toFixed(3)} s`);
}
/* Last: before the guards this one never came back. */
badTime(Infinity);

const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
