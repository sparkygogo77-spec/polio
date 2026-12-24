// No server. node --import ./tests/lib/ts-resolve.mjs tests/slide-feel.mjs
// Covers: src/features/play/modPhysics.ts, src/features/play/ModPhysicsPanel.tsx, src/features/play/gun.ts, src/features/play/hand.ts, src/features/play/kit.ts, src/features/models/stage/flycam.ts
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { act, createElement } from "react";
import { JSDOM } from "jsdom";
import { Scene, PerspectiveCamera, Vector3 } from "three";
import { HandMotion } from "../src/features/play/hand.ts";
import { bobView } from "../src/features/playtest/physics.ts";
import { slideDefaults, slideFov, SlideMotion, SLIDE, useModPhysics } from "../src/features/play/modPhysics.ts";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { GunPlay } = await import("../src/features/play/gun.ts");
const { playDress } = await import("../src/features/models/stage/flycam.ts");

const near = (actual, expected, eps = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} expected ${expected}`);
const cfg = { ...slideDefaults, slideFovStart: 6, slideFovPeak: 19, slideFovEnd: 4 };
const active = { state: "slide", dir: [0, 0, -1], carry: 0, speed: SLIDE.sprint * SLIDE.entry };
for (const slideFovPeakAt of [.15, .35, .85]) {
  const sample = u => slideFov(u, { ...cfg, slideFovPeakAt });
  assert.equal(sample(-1), 6);
  assert.equal(sample(0), 6);
  assert.equal(sample(slideFovPeakAt), 19);
  assert.equal(sample(1), 4);
  assert.equal(sample(2), 4);
  near(sample(slideFovPeakAt - 1e-6), 19);
  near(sample(slideFovPeakAt + 1e-6), 19);
  near(sample(slideFovPeakAt / 2), 12.5);
}
const clock = new SlideMotion();
near(clock.step(.05, null, 0, cfg).fov, 0);
const halfway = clock.step(.08, active, 0, cfg);
near(halfway.blend, .5);
const full = clock.step(.08, active, 0, cfg);
near(full.fov, 6);
near(full.blend, 1);
const duration = Math.log(SLIDE.end / active.speed) / Math.log(SLIDE.friction) / 20;
const peak = clock.step(duration * cfg.slideFovPeakAt - .16, active, 0, cfg);
near(peak.fov, 19);
assert.deepEqual(clock.step(0, active, 0, cfg), peak);
const carry = clock.step(.13, { ...active, state: "carry" }, 0, cfg);
near(carry.fov, 4);
near(carry.blend, .5);
assert.equal(carry.active, false);
near(clock.step(.13, null, 0, cfg).fov, 0);
console.log("ok  FOV endpoints, peak timing, pause and slide-hop exit");

const hand = new HandMotion(), stride = { dx: .12, dz: -.8 };
const step = slide => hand.step(.02, { yaw: 1, pitch: .2 }, stride, true, slide);
hand.step(.05, { yaw: 0, pitch: 0 }, stride, true);
const walked = hand.walk;
assert.ok(hand.bob > 0);
step(halfway);
assert.ok(hand.bob > 0 && hand.bob < .05);
const pose = step(full);
for (const v of [...Object.values(pose.bob), ...pose.sway, ...Object.values(bobView(hand.walk, hand.bob))]) near(v, 0);
assert.equal(hand.walk, walked);
assert.ok(step({ ...full, cfg: { ...cfg, swayDamping: 0 } }).sway[1] > 0);
step(carry);
assert.ok(hand.walk > walked && hand.bob > 0);
assert.ok(full.roll > halfway.roll && halfway.roll > 0);
const left = new SlideMotion(), right = new SlideMotion();
for (let i = 0; i < 20; i++) {
  const lean = (motion, x) => motion.step(.02, { ...active, dir: [x, 0, 0] }, 0).roll;
  near(lean(left, -1), -lean(right, 1));
}
console.log("ok  Frozen stride, zero gun and camera bob, adjustable sway and directional roll");

// Use the actual hand pass and trigger with only canvas painting stubbed.
globalThis.ImageData = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
function fixture() {
  const gun = new GunPlay();
  gun.show(true);
  gun.fit = { ...gun.fit, long: true, off: [.28, 0, 0] };
  gun.follow = { now: p => new Vector3(...p) };
  const ctx = { dt: 1 / 60, camera: new PerspectiveCamera(70, 1, .01, 150), scene: new Scene(),
    worldRoot: null, extraRoots: [], creatures: () => [], heightAt: () => -1, moving: false,
    bob: { x: 0, y: 0 }, sway: [0, 0] };
  return { gun, ctx };
}
{
  const { gun, ctx } = fixture();
  function frame(slide) {
    gun.frame({ ...ctx, slide });
    return { grip: new Vector3(...gun.fit.grip).applyMatrix4(gun.holder.matrix),
      left: gun.left.group.position.clone(), right: gun.right.group.position.clone(),
      rotation: gun.holder.quaternion.clone() };
  }
  const rest = frame(), mid = frame(halfway), out = frame(full);
  near(rest.grip.z - out.grip.z, cfg.armExtend);
  near(rest.grip.y - out.grip.y, cfg.gunDrop);
  near(rest.rotation.angleTo(out.rotation), cfg.gunCantDeg * Math.PI / 180);
  near(mid.grip.z, (rest.grip.z + out.grip.z) / 2);
  assert.ok(rest.right.z > mid.right.z && mid.right.z > out.right.z);
  assert.ok(rest.left.y > mid.left.y && mid.left.y > out.left.y);
  assert.ok(out.left.y < -.95);
  near(frame(full).left.y, out.left.y);
  near(frame(carry).left.y, mid.left.y);
  near(frame().grip.z, rest.grip.z);
  gun.aimDown(true);
  for (let i = 0; i < 45; i++) frame(full);
  assert.equal(gun.aim, 1);
  assert.deepEqual(frame(full), frame());
  gun.dispose();
}
function shot(slide, moving, aim = 0) {
  const { gun, ctx } = fixture();
  gun.aim = aim;
  let deviation;
  gun.pellet = (_, dir) => { deviation = Math.hypot(dir.x, dir.y) / -dir.z; };
  const rand = Math.random;
  try {
    Math.random = () => .5;
    gun.pull(true, { ...ctx, slide, moving });
  } finally {
    Math.random = rand;
    gun.dispose();
  }
  assert.ok(deviation > 0);
  return deviation;
}
const moving = shot(undefined, true);
assert.ok(moving > shot(undefined, false));
near(shot(full, true) / moving, cfg.slideHipfireSpread);
near(shot({ ...full, cfg: { ...cfg, slideHipfireSpread: .2 } }, true) / moving, .2);
near(shot(carry, true), moving);
near(shot(full, true, 1), shot(undefined, true, 1));
console.log("ok  Rifle grip, both arms, cant, ADS alignment and measured bullet dispersion");

// Simulate Flyer placing the eye each frame before the stage dresses the view.
{
  const body = { slide: active, yaw: 0, pos: [0, 0, 0], vel: [0, 0, -7], onGround: true,
    shakeNow: 0, time: 0, sprinting: false, flying: false, charge: 0 };
  const flyer = { player: { body }, mode: "walk", play: true, on: true, onGround: true,
    pos: new Vector3(0, 1.62, 0), yaw: 0, pitch: 0, feelFov: 1 };
  const camera = new PerspectiveCamera(70);
  const stage = { flyer, camera, scene: new Scene(), loop: { running: true }, renderer: { domElement: {} },
    oneWorld: () => ({ solid: () => false, heightAt: () => 0 }), guests: [], labRider: () => false, blockCells: () => [] };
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
        near(camera.position.y, 1.62 - .35);
        near(camera.position.x, 0);
        near(camera.rotation.x, 0);
        assert.ok(camera.rotation.z < 0);
      }
    }
    near(widest, 84, .01);
    near(camera.fov, 73);
  } finally {
    globalThis.performance = real;
    flyer.kit?.dispose();
  }
}
console.log("ok  Play camera dips and banks with one FOV boost and no walk oscillation");

const { window } = new JSDOM("<div id='host'></div>", { url: "http://localhost", pretendToBeVisual: true });
Object.defineProperty(globalThis, "localStorage", { value: window.localStorage, configurable: true });
const key = "polio.modPhysics.v1";
const store = useModPhysics.getState();
store.update({ ...cfg, timeSlowRadius: 17, slideEnabled: false, slideFovPeakAt: 3, slideHipfireSpread: -5 });
const saved = () => JSON.parse(localStorage.getItem(key));
assert.equal(saved().slideFovPeakAt, .85);
assert.equal(saved().slideHipfireSpread, .2);
assert.equal(saved().slideFovPeak, 19);
const reloaded = await import(new URL("../src/features/play/modPhysics.ts?reload", import.meta.url));
assert.equal(reloaded.useModPhysics.getState().slideFovPeak, 19);
assert.equal(reloaded.useModPhysics.getState().slideHipfireSpread, .2);

// Mount Move with the shell aliases above.
delete globalThis.document;
const { ModPhysicsPanel } = await import("../src/features/play/ModPhysicsPanel.tsx");
for (const name of ["document", "HTMLElement", "HTMLFormElement", "HTMLInputElement", "Element", "Node",
  "MutationObserver", "CustomEvent", "Event", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"])
  globalThis[name] = window[name];
globalThis.window = window;
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createRoot } = await import("react-dom/client");
const host = document.querySelector("#host");
const root = createRoot(host);
await act(() => root.render(createElement(ModPhysicsPanel, { stage: null, hidden: false, speed: 0,
  superSpeed: false, openPanels: ["Move"], togglePanel() {} })));
const preview = () => host.querySelector("svg[role=img] polyline").getAttribute("points");
const before = preview();
assert.equal(host.querySelectorAll('[role="slider"]').length, 13);
const peakSlider = host.querySelector('[aria-label="Peak FOV boost"] [role="slider"]');
await act(() => peakSlider.focus());
await act(() => peakSlider.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
// The slider keeps a fast drag to one change a frame.
await act(() => new Promise(done => setTimeout(done, 60)));
assert.equal(saved().slideFovPeak, 20);
assert.notEqual(preview(), before);
await act(() => [...host.querySelectorAll("button")].find(b => b.textContent === "Reset defaults").click());
for (const [name, value] of Object.entries(slideDefaults)) {
  assert.equal(saved()[name], value);
  assert.equal(useModPhysics.getState()[name], value);
}
assert.equal(saved().timeSlowRadius, 17);
assert.equal(saved().slideEnabled, false);
await act(() => root.unmount());
window.close();
console.log("ok  Saved settings, bounds, Move sliders, live SVG and isolated slide reset");
