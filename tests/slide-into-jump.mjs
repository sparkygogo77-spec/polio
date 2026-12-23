// No server. node tests/slide-into-jump.mjs
// Covers: src/features/play/modPhysics.ts, src/features/play/gun.ts, src/features/models/stage/flycam.ts
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { SlideMotion, stepTitanfallSlide } = await import("../src/features/play/modPhysics.ts");
const { GunPlay } = await import("../src/features/play/gun.ts");
const { playDress } = await import("../src/features/models/stage/flycam.ts");
const input = { sprint: true, crouch: true, grounded: true, speed: .286 };
const dir = [0, 0, -1];
const slide = { ...stepTitanfallSlide(null, input, 0, .05), dir };
const carry = { ...stepTitanfallSlide(slide, { ...input, jump: true }, 0, .05), dir };
const motion = new SlideMotion();
const step = (state, dt = .01) => motion.step(dt, state, 0);
function quiet(frame) {
  assert.equal(frame.hopActive, false);
  for (const key of ["hop", "hopLiftY", "hopRollDeg", "hopPitchDeg", "hopFovDeg", "hopCamPitchDeg"])
    assert.equal(frame[key], 0, key);
}
for (const crouch of [false, true]) {
  const normal = { ...input, sprint: false, speed: .1, crouch };
  quiet(step(stepTitanfallSlide(null, normal, 0, .05)));
  quiet(step(stepTitanfallSlide(null, { ...normal, grounded: false, jump: true }, 0, .05)));
}
quiet(step(carry));
quiet(step(slide, .16));
quiet(step(null));
quiet(step(carry));
const low = step(slide, .16);
const frames = Array.from({ length: 34 }, () => step(carry));
const peak = frames[8];
assert.ok(peak.hopLiftY > low.cfg.gunDrop && peak.hopPitchDeg > 0 && peak.hopRollDeg < 0);
assert.ok(peak.hopFovDeg > 0 && peak.hopCamPitchDeg > 0);
assert.ok(frames[22].hopLiftY < 0 && frames[22].hopPitchDeg < 0);
for (const [i, frame] of frames.entries()) {
  if (i < 33) {
    assert.ok(frame.hopActive && frame.blend > 0);
    assert.ok(Math.abs(frame.hop - (i + 1) / 34) < 1e-8);
  }
  const prev = frames[i - 1] ?? low;
  assert.ok(Math.abs(frame.hopLiftY - prev.hopLiftY) < .032);
  assert.ok(Math.abs(frame.hopFovDeg - prev.hopFovDeg) < .9);
}
quiet(frames.at(-1));
quiet(step(carry));
step(slide, .01);
assert.deepEqual(step(carry, .09), step(carry, 0));
assert.ok(step(null, .01).blend > 0, "short slide still animates after landing");
quiet(step(null, .25));

// Exercise the held weapon and wrist solver with canvas painting stubbed.
globalThis.ImageData = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
const gun = new GunPlay();
gun.show(true);
gun.fit = { ...gun.fit, long: true, off: [.28, 0, 0] };
gun.follow = { now: p => new Vector3(...p) };
const ctx = { dt: 1 / 60, camera: new PerspectiveCamera(70), scene: new Scene(), worldRoot: null,
  extraRoots: [], creatures: () => [], heightAt: () => -1, moving: false, bob: { x: 0, y: 0 }, sway: [0, 0] };
function pose(slide) {
  gun.frame({ ...ctx, slide });
  return { grip: new Vector3(...gun.fit.grip).applyMatrix4(gun.holder.matrix),
    left: gun.left.group.position.clone(), right: gun.right.group.position.clone(),
    rotation: gun.holder.quaternion.clone() };
}
const rest = pose(), down = pose(low), up = pose(peak);
assert.ok(up.grip.y > rest.grip.y && up.left.y > down.left.y && up.right.y > down.right.y);
assert.ok(up.rotation.angleTo(down.rotation) > .1);
assert.deepEqual(pose(frames.at(-1)), rest);
gun.aimDown(true);
for (let i = 0; i < 45; i++) pose(low);
assert.equal(gun.aim, 1);
assert.deepEqual(pose(peak), pose());
gun.dispose();

// Flyer resets the camera and applies the previous lens multiplier before each pass.
const body = { slide, yaw: 0, pos: [0, 0, 0], vel: [0, 0, 0], onGround: true,
  shakeNow: 0, time: 0, sprinting: false, flying: false, charge: 0 };
const flyer = { player: { body }, mode: "walk", play: true, on: true, onGround: true,
  pos: new Vector3(0, 1.62, 0), yaw: 0, pitch: 0, feelFov: 1 };
const camera = new PerspectiveCamera(70);
const stage = { flyer, camera, guests: [], scene: new Scene(), loop: { running: true }, renderer: { domElement: {} },
  oneWorld: () => ({ solid: () => false, heightAt: () => 0 }), labRider: () => false, blockCells: () => [] };
const real = globalThis.performance;
let time = 0;
function draw(ms) {
  time += ms;
  camera.position.copy(flyer.pos);
  camera.rotation.set(0, 0, 0);
  camera.fov = 70 * flyer.feelFov;
  playDress.call(stage);
}
try {
  globalThis.performance = { now: () => time };
  draw(0);
  draw(80);
  draw(80);
  body.slide = carry;
  draw(90);
  assert.ok(Math.abs(camera.rotation.x - peak.hopCamPitchDeg * Math.PI / 180) < 1e-6);
  assert.ok(Math.abs(70 * (flyer.feelFov - 1) - peak.fov - peak.hopFovDeg) < 1e-6);
  draw(100);
  draw(100);
  draw(60);
  assert.ok(Math.abs(camera.rotation.x) < 1e-6 && Math.abs(flyer.feelFov - 1) < 1e-6);
} finally {
  globalThis.performance = real;
  flyer.kit?.dispose();
}
console.log("Slide jump passed: transition, spring, lens, hand poses and ADS.");
