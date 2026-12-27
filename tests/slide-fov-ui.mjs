// No server. node tests/slide-fov-ui.mjs
// Covers: src/features/play/modPhysics.ts, src/features/play/hand.ts, src/features/play/gun.ts, src/features/play/kit.ts, src/features/play/ModPhysicsPanel.tsx
import assert from "node:assert/strict";
import "./lib/ts-resolve.mjs";
import { PerspectiveCamera, Scene, Vector3 } from "three";
const { SlideMotion, slideFov, slideDefaults, useModPhysics } = await import("../src/features/play/modPhysics.ts");
const { HandMotion } = await import("../src/features/play/hand.ts");
const { GunPlay } = await import("../src/features/play/gun.ts");
const near = (x, y, tolerance = 1e-8) => assert.ok(Math.abs(x - y) < tolerance, x + " expected " + y);
const cfg = { ...slideDefaults, slideFovStart: 5, slideFovPeak: 21, slideFovEnd: 2,
  slideFovPeakAt: .42, cameraDrop: .54, slideHipfireSpread: 1.8 };
const curve = t => slideFov(t, cfg);
near(curve(0), 5);
near(curve(.42), 21);
near(curve(1), 2);
for (let i = 1; i <= 1000; i++) {
  const delta = curve(i / 1000) - curve((i - 1) / 1000);
  assert.ok(Math.abs(delta) < .06 && (i <= 420 ? delta >= 0 : delta <= 0));
}
for (const t of [0, .42, 1]) {
  near(curve(t - .000001), curve(t));
  near(curve(t + .000001), curve(t));
}
console.log("ok  Smooth start, peak and end FOV");

const { playDress } = await import("../src/features/models/stage/flycam.ts");
globalThis.ImageData = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
function rifle() {
  const gun = new GunPlay();
  gun.show(true);
  gun.fit = { ...gun.fit, long: true, off: [.28, 0, 0] };
  gun.follow = { now: p => new Vector3(...p) };
  return gun;
}
const ctx = { dt: .01, camera: new PerspectiveCamera(70), scene: new Scene(), worldRoot: null,
  extraRoots: [], creatures: () => [], heightAt: () => -1, moving: true, bob: { x: 0, y: 0 }, sway: [0, 0] };
const clock = new SlideMotion(), hand = new HandMotion(), gun = rifle();
const active = { state: "slide", speed: .38, carry: 0, dir: [0, 0, -1] };
const stride = slide => hand.step(.01, { yaw: 0, pitch: 0 }, { dx: 0, dz: -.16 }, true, slide);
stride();
assert.ok(hand.bob > 0);
const walk = hand.walk;
function sample(slide) {
  gun.frame({ ...ctx, slide });
  return { z: new Vector3(...gun.fit.grip).applyMatrix4(gun.holder.matrix).z, y: gun.left.group.position.y };
}
const rest = sample();
let last = rest, full;
for (let i = 1; i <= 40; i++) {
  full = clock.step(.01, active, 0, cfg);
  const pose = stride(full), now = sample(full);
  assert.equal(hand.walk, walk);
  near(rest.z - now.z, cfg.armExtend * full.blend);
  assert.ok(last.y - now.y >= -1e-8 && last.y - now.y < .13);
  if (i >= 16) {
    near(hand.bob, 0);
    for (const v of Object.values(pose.bob)) near(v, 0);
    near(now.z, rest.z - cfg.armExtend);
    assert.ok(now.y < -.95);
  }
  last = now;
}
const exit = clock.step(.01, null, 0, cfg);
const standing = clock.step(.26, null, 0, cfg);
near(sample(standing).z, rest.z);
near(sample(standing).y, rest.y);
gun.dispose();
console.log("ok  Frozen stride, smooth extension, support hand drop and recovery");

function spread(slide, aim = 0) {
  const g = rifle(), random = Math.random;
  let radius;
  g.aim = aim;
  g.pellet = (_, d) => { radius = Math.hypot(d.x, d.y) / -d.z; };
  try {
    Math.random = () => .5;
    g.pull(true, { ...ctx, slide });
    return radius;
  } finally {
    Math.random = random;
    g.dispose();
  }
}
const base = spread();
assert.ok(base > 0);
near(spread(full) / base, cfg.slideHipfireSpread);
near(spread(exit), base);
near(spread(standing), base);
near(spread(full, 1), spread(undefined, 1));
console.log("ok  Hipfire penalty, immediate reset and unchanged ADS");
useModPhysics.getState().update(cfg);
near(useModPhysics.getState().cameraDrop, .54);
// Simulate Flyer placing the eye each frame before the stage dresses the view.
{
  const body = { slide: active, yaw: 0, pos: [0, 0, 0], vel: [0, 0, -7], onGround: true,
    shakeNow: 0, time: 0, sprinting: false, flying: false, charge: 0 };
  const flyer = { player: { body }, mode: "walk", play: true, on: true, onGround: true,
    pos: new Vector3(0, 1.62, 0), yaw: 0, pitch: 0, feelFov: 1 };
  const camera = new PerspectiveCamera(70);
  const stage = { flyer, camera, scene: new Scene(), loop: { running: true }, renderer: { domElement: {} },
    oneWorld: () => ({ solid: () => false, heightAt: () => 0 }), labRider: () => false, blockCells: () => [], guests: [] };
  const real = globalThis.performance;
  let time = 0, widest = 0;
  try {
    globalThis.performance = { now: () => time };
    for (let i = 0; i < 180; i++) {
      time += 20;
      flyer.pos.z -= .16;
      camera.position.copy(flyer.pos);
      camera.rotation.set(0, 0, 0);
      camera.fov = 70 * flyer.feelFov;
      playDress.call(stage);
      widest = Math.max(widest, camera.fov);
      if (i >= 12) {
        near(camera.position.y, 1.62 - cfg.cameraDrop);
        near(camera.position.x, 0);
        near(camera.rotation.x, 0);
        assert.ok(camera.rotation.z < 0);
      }
    }
    near(widest, 70 + cfg.slideFovPeak, .01);
    near(camera.fov, 70 + cfg.slideFovEnd);
  } finally {
    globalThis.performance = real;
    flyer.kit?.dispose();
  }
}
console.log("ok  Play camera dips and banks with one FOV boost and no walk oscillation");
useModPhysics.getState().resetSlide();
near(useModPhysics.getState().cameraDrop, .35);
