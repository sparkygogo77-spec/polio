// No server. node --import ./tests/lib/ts-resolve.mjs tests/mod-physics-sim.mjs
// Covers: src/features/play/modPhysics.ts, src/features/playtest/physics.ts, src/features/world/player.ts
import assert from "node:assert/strict";
import { Group, Scene, Vector3 as V } from "three";
import { Player } from "../src/features/world/player.ts";
import { BlackHoleField, VerletRope, bindModPhysics, canWaterRun, speedFieldMultiplier,
  stepTitanfallSlide, useModPhysics } from "../src/features/play/modPhysics.ts";
import { Debris } from "../src/features/play/debris.ts";
import { materialOf } from "../src/features/play/shred.ts";

const near = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) < tol, `${a} expected ${b}`);
const tick = .05;
const input = { sprint: true, crouch: true, grounded: true, speed: .286 };
const start = stepTitanfallSlide(null, input, 0, tick);
near(start.speed, .286 * 1.3);
const flat = stepTitanfallSlide(start, input, 0, tick);
near(flat.speed, start.speed * .98);
near(stepTitanfallSlide(start, input, -1, tick).speed, flat.speed + .08);
near(stepTitanfallSlide(start, input, 1, tick).speed, flat.speed - .08);
const hop = stepTitanfallSlide(start, { ...input, jump: true }, 0, tick);
assert.equal(hop.state, "carry");
near(hop.speed, start.speed + .06);
const carry = stepTitanfallSlide(hop, { ...input, speed: hop.speed, grounded: false }, 0, tick);
near(carry.speed, hop.speed * .99);
near(stepTitanfallSlide(carry, { ...input, speed: carry.speed }, 0, tick).speed, carry.speed);
assert.equal(stepTitanfallSlide(null, { ...input, sprint: false, speed: .24 }, 0, tick), null);
assert.equal(stepTitanfallSlide(start, { ...input, blocked: true }, 0, tick), null);

const origin = new V(), inside = new V(6, 8, 0);
near(speedFieldMultiplier(origin, 28, true, inside, { radius: 10, scale: .15 }), .15);
near(speedFieldMultiplier(origin, 28, true, inside, { radius: 9 }), 1);
near(speedFieldMultiplier(origin, 28, false, inside), 1);
near(speedFieldMultiplier(origin, 5.6, true, inside), 1);
assert.equal(canWaterRun(11.99, true), false);
assert.equal(canWaterRun(12, true), true);
assert.equal(canWaterRun(28, false), false);

const rope = new VerletRope();
const end = new V(6, 0, 0);
let prev;
for (let i = 0; i < 400; ++i) {
  rope.step(origin, end, 10);
  const points = rope.points();
  assert.equal(points.length, 17);
  assert.deepEqual(points[0], origin);
  assert.deepEqual(points.at(-1), end);
  assert.ok(points.every(p => p.length() < 11));
  assert.ok(points[8].y < -2);
  if (i === 399) assert.ok(points[8].distanceTo(prev) < .001, "settles with fixed pins");
  prev = points[8];
}
// RopeSim blends toward straight from 97% to 100%, then stays straight under load.
rope.step(origin, end.set(9.7, 0, 0), 10);
const sag = -rope.points()[8].y;
rope.step(origin, end.set(9.95, 0, 0), 10);
assert.ok(Math.abs(rope.points()[8].y) < sag);
for (const x of [10, 12]) {
  rope.step(origin, end.set(x, 0, 0), 10);
  rope.points().forEach((p, i) => near(p.distanceTo(new V(x * i / 16, 0, 0)), 0));
}

const field = new BlackHoleField();
const target = { position: new V(2, 0, 0), velocity: new V(), loose: true };
const far = { ...target, position: new V(11, 0, 0) };
field.spawn(origin, 8, 1, 2);
assert.equal(field.group.children.length, 1);
const pull = field.step(tick, [target, far]);
assert.equal(pull.length, 1);
assert.ok(pull[0].impulse.x < 0 && pull[0].impulse.z < 0 && !pull[0].collapse);
near(target.velocity.length(), 0);
const changes = field.step(2 - tick, [target, far]);
const shock = changes.filter(x => x.collapse);
assert.equal(shock.length, 1);
assert.ok(shock[0].impulse.x > 0 && shock[0].impulse.y > 0);
assert.equal(field.group.children.length, 0);
assert.deepEqual(field.step(tick, [target]), []);

const ground = { waterAt: () => null, heightAt: () => 0 };
function runner() {
  const p = new Player();
  assert.equal(p.superSpeed, false);
  p.setMode("walk");
  p.place(0, 1.62, 0);
  p.held.add("KeyW").add("ControlLeft");
  return p;
}
// The long glide belongs to Frost Walker boots.
useModPhysics.getState().update({ frostWalker: true });
const p = runner();
for (let i = 0; i < 12; i++) p.step(tick, ground);
p.held.add("ShiftLeft");
p.step(tick, ground);
near(p.body.slide.speed, start.speed);
for (let i = 0; i < 12; i++) p.step(tick, ground);
const preJump = p.body.slide.speed;
p.held.add("Space");
p.step(tick, ground);
near(p.body.slide.speed, preJump + .06);
assert.equal(p.body.superAir, false, "holding crouch in a slide does not charge super jump");
p.held.delete("Space");
for (let i = 0; i < 14; i++) p.step(tick, ground);
assert.equal(p.body.slide.state, "slide", "crouch chains on landing");
useModPhysics.getState().update({ slideEnabled: false });
p.step(tick, ground);
assert.equal(p.body.slide, null);
useModPhysics.getState().update({ slideEnabled: true });

const lake = { heightAt: (_, z) => z < -20 ? -8 : 0, waterAt: (_, z) => z < -20 ? 0 : null };
const fast = runner();
fast.superSpeed = true;
for (let i = 0; i < 40; i++) fast.step(tick, lake);
assert.ok(fast.z < -30 && fast.onGround && !fast.swimming);
near(fast.body.pos[1], 0);
fast.superSpeed = false;
for (let i = 0; i < 6; i++) fast.step(tick, lake);
assert.ok(fast.swimming && fast.body.pos[1] < 0);

// Exercise the same Play binding without a renderer. Check rates, impulses and teardown.
const g = { root: new Group(), base: new V(0, 0, -1), pace: 1.2, status: { dead: false } };
const chip = { p: new V(0, 1, -5), v: new V(), age: 1, still: true };
const shot = { at: new V(2, 1, 0), speed: 30 };
const kit = { edits: { drops: [] }, gun: { debris: { pieces: [chip] }, live: [] }, doom: { shots: [shot] } };
const stage = { guests: [g], loose: [], scene: new Scene(), groundAt: () => 0, playKit: () => kit, loop: { running: true } };
const local = runner();
const binding = bindModPhysics(stage, local);
local.body.slide = { ...start, dir: [0, 0, -1] };
local.onPhysicsFrame(tick);
assert.ok(g.base.z < -1 && g.base.y > 0, "slam pushes a live mob forward and up");
local.body.slide = null;
local.superSpeed = local.body.sprinting = true;
local.body.sprintTime = 1.5;
local.body.moved = [0, 0, -1.4];
local.onPhysicsFrame(tick);
near(g.pace, .3);
near(shot.speed, 7.5);
chip.p.x += 1;
local.onPhysicsFrame(tick);
near(chip.p.x, .25);
// Debris writes over its slots: a fresh chip must not be slowed toward where the slot's last chip was.
const pool = new Debris(1), up = new V(0, 2, 0);
kit.gun.debris = pool;
pool.throw(new V(-3, 1, 0), up, materialOf("stone"), 1, 1, undefined, true);
local.onPhysicsFrame(tick);
for (const clear of [true, false]) {
  if (clear) pool.reset();
  pool.throw(new V(3, 1, 0), up, materialOf("stone"), 1, 1, undefined, true);
  const fresh = pool.pieces[0], at = fresh.p.clone(), v = fresh.v.clone();
  local.onPhysicsFrame(tick);
  assert.deepEqual([fresh.p, fresh.v], [at, v], "a reused slot starts where it was thrown");
  fresh.p.x += 1;
  local.onPhysicsFrame(tick);
  near(fresh.p.x, at.x + .25);
  fresh.p.set(-3, 1, 0);
  local.onPhysicsFrame(tick);
}
pool.dispose();
kit.gun.debris = { pieces: [chip] };
local.superSpeed = false;
local.body.line = { kind: "held", anchor: [0, 4, -5], length: 9 };
local.onPhysicsFrame(tick);
near(g.pace, 1.2);
near(shot.speed, 30);
assert.equal(stage.scene.getObjectByName("play_web").geometry.attributes.position.count, 17);
useModPhysics.getState().dropBlackHole();
for (let i = 0; i < 12; i++) local.onPhysicsFrame(tick);
assert.ok(!chip.still && chip.v.z < 0, "the spawned well pulls debris ahead of the player");
binding.dispose();
assert.equal(stage.scene.children.length, 0);
assert.equal(local.onPhysicsFrame, undefined);
console.log("Mod physics passed: slide, slam, hops, water, speed field, rope, vortex and Play integration.");
