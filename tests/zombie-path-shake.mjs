// Covers: src/features/models/stage/zombies.ts, src/features/playtest/feel/feel-builder.json
import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import "./lib/node-ts.mjs";

registerHooks({ load(url, ctx, next) {
  return /\/src\/.*\.json$/.test(url)
    ? { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true }
    : next(url, ctx);
} });
const noop = () => {};
const listeners = { addEventListener: noop, removeEventListener: noop };
globalThis.window = listeners;
globalThis.requestAnimationFrame = noop;
globalThis.document = { createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => noop }) }) };
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");
const { feelSeq, postsSince } = await import("../src/features/playtest/feel/bus.ts");
const { buildFlow } = await import("../src/features/zombies/flow.ts");
const { withTier } = await import("../src/features/zombies/rules.ts");

function fixture(t) {
  const mode = new ZombieMode({
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: listeners },
    controls: { target: new THREE.Vector3() }, groundAt: () => 0, shakeAmp: 0,
  });
  t.after(() => mode.dispose());
  function add(x, y = 0) {
    mode.d.spawned++;
    mode.d.alive++;
    mode.spawn(withTier("run", () => 0.5, mode.N), 500);
    const z = mode.zs.at(-1);
    z.p.set(x, 0, y);
    z.fig.root.position.copy(z.p);
    z.fig.phase = z.rise = z.flankBias = z.gaitSeed = z.slotAngle = 0;
    z.speed = 2;
    return z;
  }
  const step = z => mode.walk(z, 0.05, mode.stage.controls.target, mode.zs);
  return { mode, add, step };
}

test("swipe posts one directional player_hurt and preserves stronger shake", t => {
  const pack = JSON.parse(readFileSync(new URL("../src/features/playtest/feel/feel-builder.json", import.meta.url)));
  assert.deepEqual(pack.events.player_hurt, { fov: .045, pitch: 3.5, roll: 3.2, shake: 1.6, freq: 3.2, streak: .15, in: 1, hold: 1, out: 8 });
  const { mode, add, step } = fixture(t);
  const left = add(-1), right = add(1), seq = feelSeq();
  step(left); step(left);
  assert.equal(mode.stage.shakeAmp, .65);
  mode.stage.shakeAmp = .9;
  step(right);
  assert.equal(mode.stage.shakeAmp, .9);
  assert.deepEqual(postsSince(seq).posts.map(p => [p.kind, p.strength, p.side]), [["player_hurt", 1, -1], ["player_hurt", 1, 1]]);
});

test("hand damage kills without duplicate chips or labels, only explicit bursts hide heads", t => {
  const { mode, add } = fixture(t);
  mode.wounds.chips = mode.label = () => assert.fail("duplicate hit effect");
  mode.wounds.scatter = noop;
  for (const [zone, burst] of [["body", false], ["head", false], ["head", true]]) {
    const z = add(4);
    mode.handTargets()[0].hurt([1, 0], 1, { point: z.p, damage: burst ? 1 : 500, zone, burst });
    assert.equal(z.alive, false);
    assert.equal(z.fig.head.visible, !burst);
  }
  const z = add(4);
  mode.handTargets()[0].hurt([1, 0], 1e6, { point: z.p, damage: 1, zone: "head", caliber: "raygun" });
  assert.equal(z.alive, false);
  assert.equal(z.fig.head.visible, true);
});

test("head stun and emissive flash are temporary and local", t => {
  const { mode, add, step } = fixture(t);
  const z = add(4), other = add(-4);
  mode.handTargets()[0].hurt([1, 0], 1, { point: z.p, damage: 1, zone: "head" });
  mode.drawFrame(.05);
  step(z);
  assert.equal(z.p.x, 4);
  assert.ok(z.skin[0].emissive.r > 0);
  assert.equal(other.skin[0].emissive.r, 0);
  mode.drawFrame(.25);
  assert.equal(z.skin[0].emissive.r, 0);
  for (let i = 0; i < 8; i++) step(z);
  assert.ok(z.p.x < 4);
});

test("opposite flanks diverge on the same flow, yaw is limited, slots close to swipe range", t => {
  const { mode, add, step } = fixture(t);
  mode.flow = buildFlow(0, 0, 10, () => 0);
  const z = add(6.5, .5);
  for (const sign of [-1, 1]) {
    z.p.set(6.5, 0, .5);
    z.flankBias = sign;
    z.yaw = 0;
    step(z);
    assert.ok(z.p.x < 6.5 && (z.p.z - .5) * sign < 0);
    assert.ok(z.yaw > 0 && z.yaw <= 15);
    z.p.set(2.1, 0, 0);
    z.slotAngle = sign * Math.PI / 2;
    step(z);
    assert.ok(z.p.z * sign > 0);
    for (let i = 0; i < 20; i++) step(z);
    assert.ok(z.swipeCd > 0);
  }
});

test("soft separation starts before collision and one lost leg slows the stride", t => {
  const { add, step } = fixture(t);
  const z = add(5), other = add(5, 1);
  step(z);
  assert.ok(z.p.z < 0 && z.p.x < 5);
  other.p.z = 2;
  z.p.set(5, 0, 0);
  z.body.legL = 0;
  step(z);
  assert.equal(z.p.z, 0);
  assert.ok(Math.abs(z.moved - .072) < 1e-8);
});
