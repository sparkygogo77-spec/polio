/**
 * LIVE-54: a fight (src/features/creatures/fight.ts) handed a broken or huge time step: NaN, negative and endless steps
 * change nothing, a long gap runs at most ten game ticks, and ordinary fights, knocks and falls play out as before.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/fight-dt-guards.mjs
 *
 * Covers: src/features/creatures/fight.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { MAX_STEP, MAX_TICKS, SKID_KEEP, duel, makeFighter, move, stepFight } from "../src/features/creatures/fight.ts";
import { flightOf } from "../src/features/creatures/charge.ts";
import { AIR_DRAG_Y, AIR_FRICTION, GRAVITY, GROUND_FRICTION, TPS, mcFallDamage } from "../src/features/creatures/mc.ts";

const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const BAD = [NaN, -1, 0, -Infinity, Infinity];
const pair = () => {
  const R = rng(7);
  return [makeFighter({ id: "wolf", x: 0, z: 0, r: 1, walk: 3 }, R), makeFighter({ id: "zombie", x: 0, z: 12, r: 1, walk: 4 }, R)];
};
/** Every number in it is a real one. */
const real = (o, path = "f") => {
  if (typeof o === "number") assert.ok(Number.isFinite(o), `${path} is ${o}`);
  else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) real(v, `${path}.${k}`);
};
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} is not ${b}`);

test("stepFight: a broken step changes nothing, in every phase and in the air", () => {
  for (const phase of ["approach", "circle", "windup", "charge", "impact", "strike", "recover", "backoff", "stagger", "launched", "down", "getup", "dead"]) for (const dt of BAD) {
    const [f, foe] = pair();
    f.phase = phase; f.t = 0.3; f.vx = 2; f.vy = 3; f.y = 1; f.onGround = false;
    if (phase === "launched") f.air = flightOf([0, 1], 6, 4);
    const was = structuredClone(f);
    assert.deepEqual(stepFight(f, foe, dt, rng(1)), [], `${phase}, dt ${dt}`);
    assert.deepEqual(f, was, `${phase}, dt ${dt}`);
  }
});

test("move: a broken step changes nothing; ticks already broken are mended", () => {
  for (const dt of BAD) {
    const [f] = pair(), out = []; f.vx = 5; f.speed = 2;
    const was = structuredClone(f);
    move(f, 1, 3, dt, 1, 1, out);
    assert.deepEqual(f, was, `dt ${dt}`); assert.equal(out.length, 0);
  }
  for (const acc of [NaN, Infinity]) { const [f] = pair(); f.acc = acc; move(f, 1, 3, 1 / 60, 1, 1, []); near(f.acc, 1 / 60, "ticks owed"); real(f); }
});

test("a huge step runs as one of half a second: ten ticks at most, none owed after", () => {
  assert.equal(MAX_TICKS, 10);
  for (const dt of [0.6, 60, 86400, Number.MAX_VALUE]) {
    const go = (d) => { const [f, foe] = pair(); f.vx = 6; f.acc = 0.02; const out = stepFight(f, foe, d, rng(1)); return { f, out }; };
    const big = go(dt);
    assert.deepEqual(big, go(MAX_STEP), `dt ${dt}`);
    assert.ok(big.f.acc >= 0 && big.f.acc < 1 / TPS, `ticks owed: ${big.f.acc}`);
    real(big.f);
  }
  const [f] = pair(); f.vx = 6; f.y = 1e6; f.onGround = false; f.acc = 1e9;
  move(f, 0, 0, 1e9, 1, 1, []);
  near(f.vx, 6 * AIR_FRICTION ** MAX_TICKS, "drag of ten ticks");
  assert.ok(f.acc < 1 / TPS);
});

test("a whole fight with broken and huge steps mixed in stays real", () => {
  const [a, b] = pair(), R = rng(3), odd = [...BAD, 1e9];
  for (let i = 0; i < 600; i++) for (const [f, foe] of [[a, b], [b, a]]) {
    stepFight(f, foe, i % 10 ? 1 / 30 : odd[(i / 10) % odd.length], R);
    real(f);
  }
});

test("a thrown body flies its arc; a broken throw comes down at once", () => {
  const [f, foe] = pair(); f.phase = "launched"; f.air = flightOf([1, 0], 6, 4);
  const time = f.air.time; let out = [], top = 0, n = 0;
  while (f.air && n++ < 100) { out = stepFight(f, foe, 1 / 60, rng(1)); top = Math.max(top, f.y); }
  near(f.x, 4 * time, "how far it was thrown"); near(f.vx, 4 * SKID_KEEP, "skid");
  assert.ok(Math.abs(top - 0.9) < 0.01, `top ${top}`);
  assert.equal(n, Math.ceil(time * 60 - 1e-6)); assert.equal(out[0].kind, "land"); assert.equal(f.phase, "down");
  for (const bad of [{ time: 0 }, { time: -1 }, { time: NaN }, { time: Infinity }, { vx: NaN }, { vy: Infinity, time: Infinity }, { t: NaN }]) {
    const [g, h] = pair(); g.phase = "launched"; g.air = { ...flightOf([1, 0], 6, 4), ...bad };
    const e = stepFight(g, h, 1 / 60, rng(1));
    assert.equal(g.air, undefined, JSON.stringify(bad)); assert.equal(g.phase, "down"); assert.equal(g.x, 0);
    assert.equal(e.length, 1); assert.equal(e[0].kind, "land"); real(g); real(e);
  }
});

test("knocks and falls: the game's own ticks, at any ordinary frame time", () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 30, 0.05, 0.1]) {
    const [f] = pair(), k = f.scale, out = [];
    f.hp = f.maxHp = 1000;
    Object.assign(f, { vx: 6, vz: -3, vy: 0, y: 12 * k, peak: 12 * k, onGround: false });
    const w = { x: f.x, z: f.z, y: f.y, vx: 6, vz: -3, vy: 0, ground: false, hurt: 0 };
    let acc = 0;
    for (let t = 0; t < 4; t += dt) {
      move(f, f.heading, 0, dt, 1, 1, out);
      for (acc += dt; acc >= 1 / TPS; acc -= 1 / TPS) {
        w.x += w.vx / TPS; w.z += w.vz / TPS;
        if (!w.ground) {
          w.y += w.vy / TPS;
          if (w.y <= 0) { w.y = 0; w.vy = 0; w.ground = true; w.hurt = mcFallDamage(12); }
          else w.vy = (w.vy / (TPS * k) - GRAVITY) * AIR_DRAG_Y * TPS * k;
        }
        const fr = w.ground ? GROUND_FRICTION : AIR_FRICTION;
        w.vx *= fr; w.vz *= fr;
        if (Math.hypot(w.vx, w.vz) < 0.01 * k) w.vx = w.vz = 0;
      }
      for (const key of ["x", "z", "y", "vx", "vz", "vy"]) near(f[key], w[key], `${key} at ${t.toFixed(3)} s, dt ${dt}`);
    }
    assert.equal(f.onGround, true); assert.ok(w.hurt > 0);
    assert.deepEqual(out.filter((e) => e.kind === "fall").map((e) => e.damage), [w.hurt]);
  }
});

test("ordinary fights end just as they did before the guards", () => {
  /* Taken from fight.ts before LIVE-54: seed 3, 30 frames a second. */
  for (const [n1, n2, r1, r2, frames, kinds, end] of [
    ["wolf", "zombie", 1, 1, 481, { step: 28, hit: 4, whiff: 3, dodge: 1, death: 1 }, [[0.0022, 5.9552, 2.835, 0], [0.6057, 4.0485, 5.9766, 16]]],
    ["ravager", "pig", 3, 0.6, 332, { step: 12, hit: 3, land: 2, death: 1 }, [[0.8846, 8.5416, 0.105, 30], [1.2621, 12.1218, 3.5533, 0]]],
  ]) {
    const R = rng(3), a = makeFighter({ id: n1, x: 0, z: 0, r: r1, walk: 3 }, R), b = makeFighter({ id: n2, x: 0, z: 12, r: r2, walk: 4 }, R);
    let n = 0; const seen = {};
    for (const e of duel(a, b, { dt: 1 / 30, rand: R, seconds: 40, onFrame: () => n++ }).events) seen[e.kind] = (seen[e.kind] ?? 0) + 1;
    assert.equal(n, frames); assert.deepEqual(seen, kinds);
    [a, b].forEach((f, i) => [f.x, f.z, f.heading, f.hp].forEach((v, j) => assert.ok(Math.abs(v - end[i][j]) < 2e-4, `${f.id} ${j}: ${v} is not ${end[i][j]}`)));
  }
});
