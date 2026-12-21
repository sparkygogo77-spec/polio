// Covers: src/features/models/stage/zombies.ts, src/features/play/momentumKnockback.ts
/**
 * 💥 MOMENTUM (J, note 398: "zombies momentum from the way they were moving is accounted for when i shoot them … they
 * fall forward if their momentum is toward me enough"): the real ZombieMode on a stand-in stage, no page. A zombie that
 * has really walked at you carries that velocity into the hit and goes down forward; one standing still goes back;
 * a round tears through a line; spawning, the fall and the clean-up still work.
 */
import assert from "node:assert/strict";
import test from "node:test";
import "./lib/node-ts.mjs";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

registerHooks({ load(url, ctx, next) { return /\/src\/.*\.json$/.test(url) ? { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")}`, shortCircuit: true } : next(url, ctx); } });

/* A browser just big enough for the mode: listeners, and a canvas for the damage numbers. */
const noop = () => {};
const ctx2d = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 10 }) : noop), set: () => true });
globalThis.window ??= /** @type {any} */ ({ addEventListener: noop, removeEventListener: noop });
globalThis.document ??= /** @type {any} */ ({ createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }) });
globalThis.requestAnimationFrame ??= /** @type {any} */ ((f) => setTimeout(f, 16));

const THREE = await import("three");
const { ZombieMode, momentumShot, caliberOf, zoneOfPart } = await import("../src/features/models/stage/zombies.ts");
const R = await import("../src/features/zombies/rules.ts");

function stage() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  return /** @type {any} */ ({
    scene, camera, renderer: { domElement: { addEventListener: noop, removeEventListener: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }) } },
    controls: { target: new THREE.Vector3(0, 0, 0) }, groundAt: () => 0, gen: null, flyer: null, world: null, isDirty: false, shakeAmp: 0,
  });
}
/** A fresh mode with one risen zombie of `speed` at x, z; the player stands at the origin. */
function withZombie(x, speed, z = 0) {
  const mode = new ZombieMode(stage());
  const add = (ax, as, az) => {
    mode.d.spawned++;
    /** @type {any} */ (mode).spawn(R.withTier("run", Math.random, mode.N), 500);
    const zb = mode.zs[mode.zs.length - 1];
    zb.p.set(ax, 0, az); zb.rise = 0; zb.speed = as; zb.fig.root.position.copy(zb.p);
    return zb;
  };
  return { mode, zb: add(x, speed, z), add };
}
/** Play `s` seconds without the director adding more. */
function play(mode, s) { mode.d.phase = "pause"; mode.d.pauseLeft = 1e9; for (let t = 0; t < s; t += 1 / 60) mode.step(1 / 60); }
/** Which way the figure's top leans along x (negative = toward the player at the origin). */
function lean(zb) { return new THREE.Vector3(0, 1, 0).applyQuaternion(zb.fig.root.quaternion).x; }

test("pure: a charging zombie hit by a penetrating 9mm pitches forward; a still one goes back", () => {
  const [charge] = momentumShot("9mm", [{ zone: "chest", vx: -3, vz: 0 }], { x: 1, z: 0 });
  assert.equal(charge.fall, "forward"); assert.equal(charge.pose, "forward_stumble"); assert.equal(charge.tip, -1); assert.ok(charge.penetrated);
  const [still] = momentumShot("9mm", [{ zone: "chest", vx: 0, vz: 0 }], { x: 1, z: 0 });
  assert.equal(still.fall, "backward"); assert.equal(still.tip, 1);
  const [buck] = momentumShot("12ga_buck", [{ zone: "chest", vx: -1, vz: 0 }], { x: 1, z: 0 });
  assert.equal(buck.pose, "backward_launch"); assert.equal(buck.tip, 1);
  assert.equal(momentumShot("9mm", [{ zone: "legs", vx: 0, vz: 0 }], { x: 1, z: 0 })[0].tip, -1, "legs buckle forward");
  assert.deepEqual(momentumShot("9mm", [], { x: 1, z: 0 }), []);
  assert.deepEqual(momentumShot("9mm", [{ zone: "chest", vx: 0, vz: 0 }], { x: 0, z: 0 }), [], "a straight-down shot has no horizontal push");
  assert.equal(caliberOf(40), "9mm"); assert.equal(caliberOf(90), "5.56"); assert.equal(caliberOf(200), ".338_awm"); assert.equal(caliberOf(40, "12ga_buck"), "12ga_buck"); assert.equal(caliberOf(40, undefined, true), "raygun");
  assert.equal(zoneOfPart("body", 0.7), "chest"); assert.equal(zoneOfPart("body", 0.4), "stomach"); assert.equal(zoneOfPart("leg_l", 0.1), "legs"); assert.equal(zoneOfPart("head", 0.9), "head");
});

test("live: a zombie that really walked at you carries its velocity in and falls forward, sliding on", () => {
  const { mode, zb } = withZombie(10, 3);
  play(mode, 1);
  assert.ok(zb.p.x < 9.5, `it walked in (x ${zb.p.x.toFixed(2)})`);
  assert.ok(zb.vel.x < -2.4 && Math.abs(zb.vel.z) < 0.5, `its live velocity points at the player (${zb.vel.x.toFixed(2)}, ${zb.vel.z.toFixed(2)})`);
  const body = mode.fireAt(zb, "body");
  assert.equal(body?.fall, "forward"); assert.equal(body?.pose, "forward_stumble"); assert.equal(body?.through, true);
  assert.equal(zb.tip, -1); assert.ok(zb.alive, "body shots never end one");
  mode.gun.refire = 0; zb.body.hp = 1;
  const head = mode.fireAt(zb, "head");
  assert.ok(head?.killed); assert.equal(head?.fall, "forward");
  assert.ok(zb.knock.x < 0, `the dead body slides on toward you (${zb.knock.x.toFixed(2)})`);
  const x0 = zb.p.x;
  play(mode, 0.4);
  assert.ok(zb.p.x < x0, "it carried on toward the player as it fell");
  assert.ok(lean(zb) < -0.5, `its top falls toward the player (lean ${lean(zb).toFixed(2)})`);
});

test("live: a zombie standing still is thrown back along the shot", () => {
  const { mode, zb } = withZombie(4, 0);
  play(mode, 0.2);
  assert.ok(Math.abs(zb.vel.x) < 0.05);
  zb.body.hp = 1;
  const s = mode.fireAt(zb, "head");
  assert.ok(s?.killed); assert.equal(s?.fall, "backward"); assert.equal(zb.tip, 1);
  play(mode, 0.4);
  assert.ok(lean(zb) > 0.5, `its top falls away from the player (lean ${lean(zb).toFixed(2)})`);
  assert.ok(zb.p.x > 4, "shoved back along the shot");
});

test("live: the gun in your hand — a slow walker takes buckshot and launches back, a runner takes a 9mm leg and buckles forward", () => {
  const { mode, zb } = withZombie(5, 1);
  play(mode, 0.6);
  const [t] = mode.handTargets();
  zb.body.hp = 1;
  t.hurt([1, 0], 1, { point: new THREE.Vector3(zb.p.x, 1.4, 0), damage: 300, zone: "head", caliber: "12ga_buck" });
  assert.equal(mode.lastShot?.pose, "backward_launch"); assert.equal(zb.tip, 1);
  const run = withZombie(10, 3); play(run.mode, 1);
  run.mode.handTargets()[0].hurt([1, 0], 1, { point: new THREE.Vector3(run.zb.p.x, 0.2, 0), damage: 30, zone: "leg_l" });
  assert.equal(run.mode.lastShot?.pose, "leg_buckle"); assert.equal(run.zb.tip, -1);
});

test("live: one round tears through a line, weaker in each body", () => {
  const { mode, zb, add } = withZombie(4, 0);
  const back = add(5, 0, 0);
  const s = mode.fireAt(zb, "body", undefined, [{ z: back, part: "body", at: new THREE.Vector3(5, 1, 0) }]);
  assert.equal(s?.through, true);
  const labels = mode.state().damageMade.map(Number);
  assert.equal(labels.length, 2, "both bodies were hit");
  assert.ok(labels[1] < labels[0], `less damage behind (${labels.join(" → ")})`);
  assert.equal(mode.lastShot, s, "the shot reported is the first body's");
});

test("live: spawning, the fall and the clean-up are unchanged", () => {
  const { mode, zb } = withZombie(6, 2);
  assert.equal(mode.group.children.includes(zb.fig.root), true);
  zb.body.hp = 1; mode.fireAt(zb, "head");
  assert.equal(zb.alive, false);
  play(mode, 1);
  assert.equal(mode.zs.includes(zb), false, "the fallen are removed after the fall");
  assert.equal(zb.fig.root.parent, null);
  mode.restart(); play(mode, 0);
  mode.d.phase = "spawning"; mode.d.pauseLeft = 0;
  for (let t = 0; t < 30 && !mode.zs.length; t += 1 / 20) mode.step(1 / 20);
  assert.ok(mode.zs.length > 0 && mode.zs.every((z) => z.vel.lengthSq() >= 0 && z.tip === 1), "the director still spawns, each with a velocity");
});
