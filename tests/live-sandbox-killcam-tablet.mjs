// node tests/live-sandbox-killcam-tablet.mjs
// Covers: src/features/play/kit.ts, src/features/play/SandboxLabs.tsx, src/features/play/KillCamPanel.tsx, src/features/play/KillstreakTabletPanel.tsx
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { Scene, PerspectiveCamera, Vector3, Group } from "three";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/")) spec += ".js";
  return next(spec, ctx);
} });
const { PlayKit } = await import("../src/features/play/kit.ts");
const { bindStage } = await import("../src/features/tune/stageSettings.ts");
const { createKillstreakTabletState, triggerBlast } = await import("../src/features/play/killstreakTablet.ts");

// The arm paints its texture on a canvas. Camera, scene, actors, kit and block edits are real.
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
globalThis.ImageData = class {
  constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w*h*4); }
};
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, {
  get: () => () => ({ data: [] }),
}) }) };

const near = (a, b) => assert.ok(Math.abs(a-b) < 1e-6, a + " vs " + b);
function sandbox(t) {
  const kit = new PlayKit(), scene = new Scene(), camera = new PerspectiveCamera(70, 16/9, .05, 200);
  const eye = new Vector3(10, 6.62, 20), look = { yaw: 0, pitch: .25 }, creatures = [];
  const world = { heightAt: () => 5, solid: (_, y) => y < 5, blockAt: () => "stone" };
  const body = { vel: [0,0,0] };
  const off = bindStage(() => ({ flyer: { kit, player: { body } }, wakeFights() {} }));
  t.after(() => { off(); kit.dispose(); });
  scene.add(camera);
  function actor(id, x, z) {
    const root = new Group(), hits = [];
    root.position.set(x, 5, z);
    scene.add(root);
    creatures.push({ id, root, hurt: (...args) => hits.push(args) });
    return { root, hits };
  }
  function tick(dt = .04) {
    camera.position.copy(eye);
    camera.rotation.set(look.pitch, look.yaw, 0, "YXZ");
    kit.show(true);
    return kit.frame({ camera, scene, eye, look, dt, world, worldRoot: null, onGround: true, creatures: () => creatures });
  }
  tick();
  return { kit, eye, look, camera, scene, world, body, tick, actor };
}

test("tablet locks pitch, follows movement and restores the hand and look", t => {
  const { kit, eye, look, camera, tick } = sandbox(t);
  kit.setTabletState(true);
  const tablet = camera.getObjectByName("play_tablet");
  assert.ok(tablet.visible && tablet.count > 10);
  near(camera.rotation.x, -.95);
  eye.x += 3;
  look.yaw = .75;
  assert.ok(tick());
  near(camera.position.x, eye.x);
  near(camera.rotation.y, look.yaw);
  near(camera.rotation.x, -.95);
  assert.equal(kit.hand.visible, false);
  kit.attack(true);
  assert.equal(kit.attacking, false);
  kit.setTabletState(true, -.8);
  tick();
  near(camera.rotation.x, -.8);
  kit.setTabletState(false);
  near(camera.rotation.x, look.pitch);
  assert.ok(!tablet.visible && kit.hand.visible && kit.hand.parent === camera);
});

test("Map-Safe hits nearby actors, kicks the player and shakes without carving", t => {
  const { kit, camera, look, world, tick, actor, body, scene } = sandbox(t);
  const nearMob = actor("near", 12, 18), far = actor("far", 40, 40);
  const impact = { x: 10, y: 5, z: 18 };
  const { blast } = triggerBlast(createKillstreakTabletState("map_safe"), "rcxd", impact);
  assert.equal(kit.triggerLiveBlast(impact, blast), 0);
  assert.equal(kit.worldFor(world, () => 5).heightAt(10,18), 5);
  assert.equal(kit.edits.own.size, 0);
  assert.ok(nearMob.hits[0][0][0] > 0 && nearMob.hits[0][2].burst);
  assert.equal(far.hits.length, 0);
  assert.ok(body.vel[1] > 0 && body.vel[2] > 0);
  assert.ok(tick());
  assert.notEqual(camera.rotation.x, look.pitch);
  assert.ok(scene.getObjectByName("play_strike").count > 0);
  for (let i = 0; i < 55; i++) tick();
  assert.equal(scene.getObjectByName("play_strike"), undefined);
  near(camera.rotation.x, look.pitch);
});

test("guided impact stays fixed to launch coordinates and real terrain resets", t => {
  const { kit, world, eye, look } = sandbox(t);
  look.yaw = Math.PI/2;
  const project = kit.tabletMap({ x: 0, y: 0, z: 18 });
  eye.x += 4;
  const impact = project({ x: 0, y: 0, z: 0 });
  near(impact.x, -8);
  near(impact.z, 20);
  const { blast } = triggerBlast(createKillstreakTabletState("real_game_guided"), "missile", impact);
  assert.ok(kit.triggerLiveBlast(impact, blast) > 0);
  const terrain = kit.worldFor(world, () => 5);
  assert.equal(terrain.heightAt(impact.x,impact.z), 5-blast.craterDepth);
  kit.edits.resetTerrain();
  assert.equal(terrain.heightAt(impact.x,impact.z), 5);
});

test("live death falls toward the ground, then replays recorded POV and releases on Skip", t => {
  const { kit, camera, scene, eye, look, tick, actor } = sandbox(t);
  const { root } = actor("shooter", 10, 12);
  actor("bystander", 20, 13);
  for (let i = 0; i < 110; i++) { root.position.x += .02; eye.x += .01; tick(); }
  const original = root.position.clone();
  assert.ok(kit.triggerLiveKillCam({ zone: "Chest" }));
  assert.equal(kit.liveKillCam.phase, "death_3p");
  assert.ok(camera.position.z > eye.z && camera.getWorldDirection(new Vector3()).z < 0);
  const mesh = scene.getObjectByName("play_killcam");
  assert.ok(mesh.count >= 10);
  const start = kit.liveKillView.body.skull.y;
  for (let i = 0; i < 51; i++) assert.ok(tick());
  assert.equal(kit.liveKillView.body.state, "settled");
  assert.ok(kit.liveKillView.body.skull.y < start-1);
  tick(.08);
  assert.equal(kit.liveKillCam.phase, "killcam");
  const frame = kit.liveKillView.frame;
  assert.ok(frame.actors.some(a => a.id === "bystander"));
  near(camera.position.x, frame.actors.find(a => a.id === "shooter").x);
  assert.ok(camera.position.x < original.x-1 && !root.visible);
  assert.ok(frame.actors.find(a => a.id === "player").x < eye.x);
  assert.deepEqual(root.position, original);
  kit.skipLiveKillCam();
  assert.equal(kit.liveKillCam.phase, "live");
  assert.ok(root.visible && kit.hand.visible && !mesh.parent);
  assert.deepEqual(camera.position, eye);
  near(camera.rotation.x, look.pitch);
});

test("empty sandbox has a replay and automatically returns to Play", t => {
  const { kit, camera, tick, eye } = sandbox(t);
  for (let i = 0; i < 80; i++) tick();
  kit.triggerLiveKillCam({ zone: "Legs" }, { settle: 1.8, replay: 2 });
  for (let i = 0; i < 50; i++) tick();
  assert.equal(kit.liveKillCam.phase, "killcam");
  assert.ok(camera.position.z < eye.z - 5);
  for (let i = 0; i < 60; i++) tick();
  assert.equal(kit.liveKillCam.phase, "live");
  assert.ok(kit.hand.visible);
  assert.deepEqual(camera.position, eye);
});

test("panel buttons, impact deduplication, cleanup and standalone previews", async t => {
  const { kit, camera } = sandbox(t);
  const { JSDOM } = await import("jsdom");
  const { act, createElement } = await import("react");
  const { window } = new JSDOM("<div id='root'></div>", { url: "http://localhost" });
  const frames = new Map();
  let serial = 0, now = performance.now();
  Object.assign(globalThis, {
    window, document: window.document, HTMLElement: window.HTMLElement, Node: window.Node,
    HTMLFormElement: window.HTMLFormElement, HTMLInputElement: window.HTMLInputElement,
    getComputedStyle: window.getComputedStyle, IS_REACT_ACT_ENVIRONMENT: true,
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    requestAnimationFrame: fn => { frames.set(++serial, fn); return serial; },
    cancelAnimationFrame: id => frames.delete(id),
  });
  const { createRoot } = await import("react-dom/client");
  const { KillCamPanel } = await import("../src/features/play/KillCamPanel.tsx");
  const { KillstreakTabletPanel } = await import("../src/features/play/KillstreakTabletPanel.tsx");
  const root = createRoot(document.getElementById("root"));
  t.after(() => { act(() => root.unmount()); window.close(); });
  const render = (Component, kit) => act(() => root.render(Component ? createElement(Component, { kit }) : null));
  const button = label => [...document.querySelectorAll("button")].find(b => b.textContent.includes(label));
  const click = label => act(() => { assert.ok(button(label), label); button(label).click(); });
  const advance = () => act(() => {
    const pending = [...frames.values()];
    frames.clear();
    now = Math.max(performance.now(), now) + 50;
    for (const fn of pending) fn(now);
  });
  render(KillCamPanel, null);
  assert.ok(!button("Live 3D Kill Cam"));
  click("Simulate Death");
  click("Skip");
  render(KillCamPanel, kit);
  click("Live 3D Kill Cam");
  assert.equal(kit.liveKillCam.phase, "death_3p");
  click("Skip");
  assert.equal(kit.liveKillCam.phase, "live");
  click("Live 3D Kill Cam");
  render(KillstreakTabletPanel, kit);
  assert.equal(kit.liveKillCam.phase, "live");
  const blasts = t.mock.method(kit, "triggerLiveBlast");
  click("Open Tablet");
  near(camera.rotation.x, -.95);
  click("Cancel Missile");
  assert.equal(blasts.mock.callCount(), 0);
  click("Open Tablet");
  for (let i = 0; i < 70; i++) advance();
  assert.equal(blasts.mock.callCount(), 1);
  assert.equal(blasts.mock.calls[0].arguments[1].source, "missile");
  click("RC-XD (");
  click("Detonate RC-XD");
  advance();
  assert.equal(blasts.mock.callCount(), 2);
  assert.equal(blasts.mock.calls[1].arguments[1].source, "rcxd");
  render(null);
  render(KillstreakTabletPanel, kit);
  advance();
  assert.equal(blasts.mock.callCount(), 2);
  click("Drone (");
  render(null);
  assert.equal(camera.getObjectByName("play_tablet").visible, false);
  render(KillstreakTabletPanel);
  click("Blast Demo");
  assert.equal(blasts.mock.callCount(), 2);
});
