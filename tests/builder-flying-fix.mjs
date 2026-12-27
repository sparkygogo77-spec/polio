// No server. node tests/builder-flying-fix.mjs
// Covers: src/features/world/player.ts, src/features/models/fly.ts, src/features/models/ViewBar.tsx, src/features/models/stage/flycam.ts
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { EYE, FLY_SPEED, Player } from "../src/features/world/player.ts";
import { Flyer } from "../src/features/models/fly.ts";
import { BlockEdits } from "../src/features/play/blocks.ts";

const roof = {
  heightAt: () => 5, waterAt: () => null,
  solid: (_, y) => y < 0 || (y >= 4 && y < 5),
};
const near = (x, y, tolerance = 0.001) => assert.ok(Math.abs(x - y) < tolerance, `${x} expected near ${y}`);
const p = new Player();
p.place(0, 2, 0, 0, 1);
p.press("KeyW", 0);
p.step(1 / 60, roof);
const first = -p.z;
p.step(1 / 60, roof);
assert.ok(first > 0 && -p.z > 2 * first, "accelerates");
for (let i = 0; i < 30; ++i) p.step(1 / 60, roof);
near(p.y, 2);
near(p.body.vel[2], -FLY_SPEED);
p.release("KeyW");
const released = p.z;
p.step(1 / 60, roof);
assert.ok(p.busy() && p.z < released && -p.body.vel[2] < FLY_SPEED);
for (let i = 0; i < 40; ++i) p.step(1 / 60, roof);
assert.ok(!p.busy() && released - p.z < 0.6, "short glide ends");
p.held.add("KeyS");
p.step(0.1, roof);
assert.ok(p.body.vel[2] > 0);
p.held.clear();
p.place(0, 0.8, 0);
p.step(0.05, roof);
assert.ok(p.y >= EYE && p.y < 2, "recover embedded feet locally");
p.place(0, 1, 0);
p.step(0.05, { heightAt: () => 2.25, waterAt: () => null });
near(p.y, EYE + 2.25);

const edits = new BlockEdits();
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { querySelector: () => null });
const el = new EventTarget(), cam = new PerspectiveCamera(), target = new Vector3();
cam.position.set(0.5, 2, 0.5);
const f = new Flyer(el, () => {});
const step = (dt = 0.1) => f.step(dt, cam, target, roof);
const key = (code, type = "keydown", repeat = false) =>
  window.dispatchEvent(Object.assign(new Event(type), { code, repeat }));
const space = () => { key("Space"); key("Space", "keyup"); };
const modes = [];
el.addEventListener("builder-flight-change", () => modes.push(f.state().mode));
f.begin(cam, target, "walk");
const player = f.player;
function toggle(mode) {
  Object.assign(player.body, { peak: 999, landing: {}, soft: {}, takeoff: {}, flightEnded: true, vel: [1, 2, 3] });
  space();
  assert.notEqual(f.mode, mode);
  key("Space");
  key("Space", "keydown", true);
  key("Space", "keyup");
  assert.equal(f.mode, mode);
  assert.equal(modes.at(-1), mode);
  assert.equal(f.play, true);
  const b = player.body;
  near(b.peak, player.y - EYE);
  assert.deepEqual([b.flying, b.wasFly, b.flightEnded], [mode === "fly", mode === "fly", false]);
  assert.deepEqual([b.landing, b.soft, b.takeoff], [null, null, null]);
  assert.deepEqual(b.vel, [0, 0, 0]);
}
toggle("fly");
step();
near(cam.position.y, 2);
f.held.add("Space");
for (let i = 0; i < 8; i++) step();
near(player.y, 4 - 1.8 + EYE);
f.held = new Set(["ShiftRight"]);
for (let i = 0; i < 8; i++) step();
near(player.y, EYE);
f.held.clear();
toggle("walk");
for (let i = 0; i < 10; i++) step();
near(player.y, EYE);
assert.equal(player.body.landing, null);
toggle("fly");
assert.deepEqual(modes, ["fly", "walk", "fly"]);

edits.setModels([[0, 1, -3]]);
f.kit = { edits, worldFor: (base, feet) => edits.world(base, feet), attack() {}, useUp() {} };
key("KeyW");
key("ControlRight");
step();
near(-player.body.vel[2], FLY_SPEED * 2, 0.01);
assert.deepEqual([...player.keys], ["KeyW", "ControlRight"]);
key("ControlRight", "keyup");
f.moves.sprint = true;
player.onPhysicsFrame = () => assert.deepEqual([...player.keys], ["KeyW"]);
f.speed = 400;
step();
near(player.z, -1.7);
assert.equal(player.body.vel[2], 0);
assert.equal(edits.blocks(player.x, player.y - EYE, player.z), false);
player.onPhysicsFrame = undefined;
key("Escape");
assert.ok(f.cursor && !player.keys.size);
const wheel = deltaY => el.dispatchEvent(Object.assign(new Event("wheel"), { deltaY }));
wheel(-1);
assert.equal(f.speed, 400);
for (let i = 0; i < 40; i++) wheel(1);
assert.equal(f.speed, 1);
f.end();
f.begin(cam, target, "fly");
assert.equal(f.speed, FLY_SPEED);
assert.ok(!f.play && !f.busy());
// Out of the free Fly, Space twice lands in Play itself, told once.
const told = modes.length;
space(); space();
assert.deepEqual([f.mode, f.play, f.fov], ["walk", true, 70]);
assert.deepEqual(modes.slice(told), ["walk"]);
f.end();
f.begin(cam, target, "fly");
f.edits = edits;
f.held.add("KeyW");
step();
near(player.y, EYE);
near(player.z, -1.7);
f.end();
console.log("Builder flight passed: roof, floor, glide, mode changes, sprint, edited wall, Escape and speed reset.");
