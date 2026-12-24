// No server. node tests/b23r-gunfeel.mjs
// Covers: src/features/play/gun.ts, src/features/play/gunRules.ts, src/features/play/recoilAndPellets.ts, src/features/play/adsViewmodelRules.ts, src/features/play/inventory.ts, src/features/models/held/fit.ts, src/features/sandrounds/RoundUi.tsx
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { GunPlay, adsGunOf, recoilWeaponOf } = await import("../src/features/play/gun.ts");
const { modelTake } = await import("../src/features/agents/shownOption.ts");
const { heldKind } = await import("../src/features/models/held/fit.ts");
const { equipInSandbox, modelItem } = await import("../src/features/play/inventory.ts");
const { useBallistics } = await import("../src/features/play/ballistics.ts");
const { adsEyeDistance, defaultAdsPersp, solveAdsPerspective } = await import("../src/features/play/adsViewmodelRules.ts");

for (const name of "B23R galil ballista dsr stg peacekeeper krig xm4 maddox mp7".split(" ")) {
  assert.equal(heldKind(name), "gun");
  assert.equal(heldKind("Helium Extra High", "/models/" + name + ".glb"), "gun");
}
const options = [
  ["Helium Extra High", "exp-pistol-1200/gun_b23r_1200_helium_xhigh_v1.glb"],
  ["Helium XHigh -> Opus 5.6 Low", "exp-pistol-1200/gun_b23r_1200_hx_to_olow_v2.glb"],
  ["gun_b23r_astra_med_v2.glb", "exp-b23r-reiterate/gun_b23r_astra_med_v2.glb"],
];
const items = options.map(([model, path]) => {
  const ref = modelTake({ model, glb: "C:/Users/Josh/Documents/LanternLive/" + path }, "http://localhost");
  const item = modelItem(ref);
  assert.equal(item.kind, "gun");
  assert.equal(item.url, ref.url);
  assert.equal(recoilWeaponOf(item.take), "b23r");
  return item;
});
assert.equal(new Set(items.map(i => i.id)).size, 3);
assert.equal(recoilWeaponOf(modelItem({ name: "B23R", url: "/models/123.glb" }).take), "b23r");
console.log("PASS all three round formats keep the selected Helper model");

// Exercise the actual gun frame and animation mixer. Only the texture paint
// surface and the model download are replaced. No browser or GL context.
globalThis.ImageData = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
const gun = new GunPlay();
delete globalThis.document;
delete globalThis.ImageData;
const ctx = {
  dt: 1 / 120, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, .01, 100),
  creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10,
  moving: true, sway: [.02, .01], bob: { x: .01, y: .02 },
};
function frames(n) {
  for (let i = 0; i < n; i++) {
    ctx.camera.rotation.set(0, 0, 0);
    gun.frame(ctx);
  }
}
const stage = {
  fly(mode) { assert.equal(mode, "walk"); this.flyer = { on: true, play: true }; return true; },
  playKit: () => ({ equip(item) { gun.show(true); gun.setTake(item.take, item.url); } }),
  wakeFights() {},
};
function fixture(long, animated) {
  const scene = new THREE.Group();
  const box = (name, x, y, length, height) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(length, height, .02), new THREE.MeshStandardMaterial());
    m.position.set(x, y, 0);
    m.name = name;
    scene.add(m);
  };
  box("slide", 0, 0, long ? .82 : .21, .04);
  box("sight_rear", -.08, .025, .02, .014);
  box("sight_front", .09, .025, .01, .01);
  const tracks = animated ? [new THREE.VectorKeyframeTrack("slide.position", [0, .02, .08, .1, .16],
    [0,0,0, -.025,0,0, 0,0,0, -.025,0,0, 0,0,0])] : [];
  const clips = [new THREE.AnimationClip("idle", 1, []), new THREE.AnimationClip("fire", .3, tracks),
    new THREE.AnimationClip("reload", 1.39, [])];
  return { scene, clips };
}
async function equip(item, asset) {
  gun.cache.set(item.url, Promise.resolve(asset));
  assert.ok(equipInSandbox(stage, item));
  assert.equal(stage.holding, item);
  await Promise.resolve();
  assert.equal(gun.file(), item.url);
  assert.ok(gun.info().modelLoaded);
  frames(2);
}
function aim() {
  gun.aimDown(true);
  frames(18);
  assert.ok(gun.aim > .94);
  frames(60);
  const rear = gun.holder.localToWorld(gun.eyeAt.clone());
  assert.ok(Math.hypot(rear.x, rear.y) < .0001, rear.toArray().join(","));
  return -rear.z;
}
function fire() { gun.pull(true, ctx); gun.pull(false, ctx); }
const eyeDist = (name, depth) => depth + solveAdsPerspective(61.6, depth, defaultAdsPersp(name), 1).extraDist;
await equip(items[0], fixture(false, true));
assert.equal(gun.settings().mode, "Burst");
assert.ok(Math.abs(aim() - eyeDist("B23R", .62)) < .001);
const ammo = gun.state.loaded;
fire();
frames(3);
const aimed = gun.recoil.pitch;
assert.ok(aimed > 0 && gun.recoil.back > 0 && gun.recoil.roll && gun.recoil.yaw);
assert.ok(gun.info().flash && gun.info().light > 0);
assert.ok(gun.live.some(f => f.kind === "smoke"));
assert.ok(Math.abs(gun.slide.position.x + .0229167) < .0001, "authored slide isn't driven twice");
assert.ok(gun.state.len.g_fire < .09, "only one baked stroke per round");
frames(35);
assert.equal(gun.state.shots, 3);
assert.equal(gun.state.loaded, ammo - 3);
assert.equal(gun.info().cases, 3);
assert.ok(!gun.info().flash);
frames(120);
assert.ok(!gun.recoil.moving());
assert.equal(gun.slide.position.x, 0);
assert.ok(gun.reload());
frames(180);
assert.equal(gun.state.loaded, ammo);
console.log("PASS aimed burst, slide cycles, flash, smoke, brass, recovery and short reload");

await equip(items[1], fixture(false, false));
fire();
frames(3);
assert.ok(gun.recoil.pitch > aimed);
assert.ok(gun.slide.position.x < -.02, "procedural slide");
frames(36);
assert.equal(gun.slide.position.x, 0);
gun.state.mag = 0;
fire();
frames(60);
assert.equal(gun.state.loaded, 0);
assert.ok(gun.reload());
frames(2);
assert.equal(gun.info().clip, "g_reload_empty");
frames(180);
assert.ok(gun.state.chambered && !gun.state.slideLocked);
useBallistics.getState().update(items[1].url, "b23r", { mode: "Semi" });
await equip(items[2], fixture(false, false));
await equip(items[1], fixture(false, false));
assert.equal(gun.settings().mode, "Semi");
console.log("PASS fallback blowback, empty reload and fire mode retention");

for (const name of ["M16A2", "MP7", "shotgun", "Ballista", "DSR"]) {
  const depth = adsEyeDistance(adsGunOf(name), false);
  assert.ok(depth > .14 && depth < .3);
}
await equip(modelItem({ name: "M16A2", url: "/m16a2.glb" }), fixture(true, false));
assert.ok(Math.abs(aim() - eyeDist("M16A2", .205)) < .001);
gun.dispose();
console.log("PASS centered pistol and closer long-gun rear sight in the live frame");
