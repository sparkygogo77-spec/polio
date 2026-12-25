/**
 * LIVE-13: a zombie knocked off a ledge falls by the clock, not by the number of ticks, and lands when it is stopped on
 * its own ground; `handTargets()` keeps one list until a zombie comes up, dies or is cleared away.
 * Runs the real ZombieMode on a stand-in stage, no page.
 *
 *   node tests/zombie-air-targets.mjs
 *
 * Covers: src/features/models/stage/zombies.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import "./lib/node-ts.mjs";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import * as THREE from "three";

registerHooks({ load(url, ctx, next) { return /\/src\/.*\.json$/.test(url) ? { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true } : next(url, ctx); } });
const noop = () => {}, listeners = { addEventListener: noop, removeEventListener: noop };
globalThis.window = listeners;
globalThis.requestAnimationFrame = noop;
globalThis.document = { createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => noop }) }) };
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");
const { withTier } = await import("../src/features/zombies/rules.ts");
const P = await import("../src/features/play/physicsSettings.ts");

function fixture(t, ground = () => 0, gen) {
  const mode = new ZombieMode({
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: listeners },
    controls: { target: new THREE.Vector3(0, 0, 40) }, groundAt: ground, gen, shakeAmp: 0,
  });
  mode.d.phase = "pause"; mode.d.pauseLeft = 1e9; /* no zombie comes in by itself */
  t.after(() => { mode.dispose(); P.resetPhysicsSettings(); });
  const add = (x, y = 0, rise = 0) => {
    mode.d.spawned++; mode.d.alive++;
    mode.spawn(withTier("walk", () => 0.5, mode.N), 500);
    const z = mode.zs.at(-1); z.p.set(x, y, 0); z.rise = rise; return z;
  };
  const run = (seconds, dt) => { for (let i = 0; i < Math.round(seconds / dt); i++) mode.tick(dt); };
  return { mode, add, run };
}
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} vs ${b}`);
/** Knocked and in the air 20 blocks up: how far it drops in `seconds`, in ticks of `dt`. */
const drop = (t, dt, gravity, seconds = 0.2) => {
  const { add, run } = fixture(t); P.updatePhysicsSettings({ gravityScale: gravity });
  const z = add(0, 20); z.air = true; z.jolt = 1; z.knock.set(3, 0, 0);
  run(seconds, dt); return 20 - z.p.y;
};

test("an airborne zombie drops as far in 0.2 s at 20 ticks a second as at 100", (t) => {
  for (const g of [1, 0.5, 2]) {
    const slow = drop(t, 0.05, g), fast = drop(t, 0.01, g);
    near(slow, 0.2 * 30 * g, `gravity ${g}: 30 blocks a second, the 0.5 a frame it always was at 60 fps`);
    near(fast, slow, `gravity ${g}: 20 small ticks against 4 big ones`);
  }
});

test("it lands on the ground and is no longer in the air", (t) => {
  const { add, run } = fixture(t); P.updatePhysicsSettings({ gravityScale: 2 });
  const z = add(0, 1); z.air = true; z.jolt = 1; z.knock.set(1, 0, 0);
  run(0.05, 0.05); assert.deepEqual([z.p.y, z.air], [0, false]);
});

test("a wall stops the shove: down at once on its own ground, still falling above it", (t) => {
  const wall = (x) => (x > 0.1 ? 50 : 0);
  const low = fixture(t, wall), a = low.add(0); a.air = true; a.jolt = 1; a.knock.set(6, 0, 0);
  low.run(0.05, 0.05); assert.deepEqual([a.air, a.knock.length(), a.p.x, a.p.y], [false, 0, 0, 0]);
  const high = fixture(t, wall); P.updatePhysicsSettings({ gravityScale: 2 });
  const b = high.add(0, 9); b.air = true; b.jolt = 1; b.knock.set(6, 0, 0);
  high.run(0.05, 0.05); assert.deepEqual([b.air, b.knock.length()], [true, 0]);
  high.run(0.2, 0.05); assert.deepEqual([b.air, b.p.y], [false, 0]);
});

test("knocked off a ledge at gravity 1: it falls all the way after the shove has died away", (t) => {
  const { add, run } = fixture(t, (x) => (x > 0.1 ? 0 : 60)); P.updatePhysicsSettings({ gravityScale: 1 });
  const z = add(0, 60); z.jolt = 1; z.stun = 10; z.knock.set(6, 0, 0); /* stunned: its legs never carry it */
  run(0.05, 0.05); assert.deepEqual([z.air, z.p.y], [true, 58.5]);
  run(1.5, 0.05); assert.ok(z.knock.lengthSq() < 1e-4, "the shove is over"); assert.ok(z.air && z.p.y > 0, "and it is still falling");
  run(0.6, 0.05); assert.deepEqual([z.air, z.p.y], [false, 0]);
});

test("in the air and stopped by water: it goes on falling, beside the water or over it", (t) => {
  for (const [where, from] of [["beside", 0.1], ["over", -Infinity]]) for (const g of [1, 2]) {
    const { add, run } = fixture(t, () => 0, { waterAt: (x) => (x > from ? 1 : null) }); P.updatePhysicsSettings({ gravityScale: g });
    const z = add(0, 10), why = `${where} the water, gravity ${g}`; z.air = true; z.jolt = 1; z.stun = 10; z.knock.set(6, 0, 0);
    for (let i = 1; i <= 3; i++) {
      run(0.05, 0.05); near(z.p.y, 10 - 1.5 * g * i, `${why}, tick ${i}`);
      assert.deepEqual([z.air, z.p.x, z.knock.length()], [z.p.y > 0, 0, 0], why);
    }
    run(0.2, 0.05); assert.deepEqual([z.air, z.p.y], [false, 0], why);
  }
});

test("handTargets keeps one list while the same zombies are up", (t) => {
  const { mode, add, run } = fixture(t);
  const a = add(0), b = add(3); const first = mode.handTargets(), entries = [...first], ids = () => mode.handTargets().map((x) => x.id);
  assert.deepEqual(ids(), [a, b].map((z) => `zombie_${z.id}`));
  run(0.5, 0.05); entries[0].hurt([0, 1], 1, { point: a.p.clone(), damage: 5, zone: "body" });
  assert.equal(mode.handTargets(), first, "walking and a hit that does not kill change nothing");
  mode.handTargets().forEach((x, i) => assert.equal(x, entries[i]));

  const c = add(6, 0, 0.12); /* comes in, still rising */
  const rising = mode.handTargets(); assert.equal(rising.length, 2);
  run(0.1, 0.05); assert.equal(mode.handTargets(), rising, "still rising");
  run(0.05, 0.05); assert.equal(c.rise, 0); assert.equal(ids().at(-1), `zombie_${c.id}`, "up: it can be hit");

  const before = mode.handTargets();
  before[0].hurt([0, 1], 1e6, { point: a.p.clone(), damage: 999, zone: "body" });
  assert.equal(a.alive, false); assert.equal(before.length, 3, "a list being walked is not changed under its reader");
  assert.deepEqual(ids(), [b, c].map((z) => `zombie_${z.id}`), "the dead one is gone at once");
  const after = mode.handTargets(); run(2, 0.05);
  assert.equal(mode.zs.length, 2); assert.equal(mode.handTargets(), after, "clearing its body away changes nothing");
  mode.restart(); assert.equal(mode.handTargets().length, 0);
  add(0); assert.equal(mode.handTargets().length, 1);
  mode.dispose(); assert.equal(mode.handTargets().length, 0);
});

test("each hit from the hand goes its own way", (t) => {
  const { mode, add } = fixture(t), a = add(0), b = add(5), [ta, tb] = mode.handTargets();
  ta.hurt([1, 0], 1, { point: a.p.clone().setY(1), damage: 40, zone: "body" });
  const axis = a.joltAxis.clone(), knock = a.knock.clone();
  tb.hurt([0, 1], 1, { point: b.p.clone().setY(1), damage: 40, zone: "body" });
  assert.ok(a.joltAxis.equals(axis) && a.knock.equals(knock));
  assert.ok(a.knock.x > 0 && Math.abs(a.knock.z) < 1e-9 && b.knock.z > 0 && Math.abs(b.knock.x) < 1e-9);
});
