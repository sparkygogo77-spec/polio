// No server. node tests/ads-edit-and-sights.mjs
// Covers: src/features/models/held/fit.ts, src/features/models/held/place.ts, src/features/play/gun.ts, src/features/home/ModelsPane.tsx
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });

const { gunFit } = await import("../src/features/models/held/fit.ts");
const { sightLine, setPose, poseFor } = await import("../src/features/models/held/place.ts");
const { GunPlay } = await import("../src/features/play/gun.ts");
const { setValue, resetPart } = await import("../src/features/models/anvil/tune.ts");

// 1. Galil-style tall rear aperture ring + taller front hood must aim THROUGH the rear ring, not over the front hood!
const galilFit = gunFit(
  { min: [-0.2, -0.08, -0.03], max: [0.55, 0.084, 0.03] },
  {
    sight_rear: { min: [-0.126, 0.0314, -0.015], max: [-0.082, 0.0796, 0.015] },
    sight_front: { min: [0.3612, -0.0294, -0.012], max: [0.4116, 0.084, 0.012] },
    barrel: { min: [0.17, -0.017, -0.01], max: [0.55, 0.035, 0.01] },
  },
);
assert.ok(galilFit.sight[1] > 0.05 && galilFit.sight[1] < 0.068, `Galil sightY should sit inside rear ring, got ${galilFit.sight[1]}`);

// sightLine in 3D preview must also aim through the rear ring, not over max.y
const galilRoot = new THREE.Group();
const addBox = (name, x, y, w, h) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), new THREE.MeshStandardMaterial());
  m.position.set(x, y, 0);
  m.name = name;
  galilRoot.add(m);
};
addBox("sight_rear", -0.104, 0.0555, 0.044, 0.0482);
addBox("sight_front", 0.386, 0.0273, 0.05, 0.1134);
const sl = sightLine(galilRoot, galilFit);
assert.ok(sl.point.y > 0.05 && sl.point.y < 0.068, `sightLine rear point should sit inside ring, got ${sl.point.y}`);
console.log("PASS Galil tall aperture rear sight aims through ring center, not over front hood");

// 2. B23R default ADS size is smaller & live ADS sliders (GunTune + PoseControls ADS) actually move/scale B23R in ADS!
globalThis.ImageData = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
const gun = new GunPlay();
delete globalThis.document;
delete globalThis.ImageData;
const ctx = {
  dt: 1 / 120, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, 0.01, 100),
  creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10,
  moving: false, sway: [0, 0], bob: { x: 0, y: 0 },
};
const url = "/models/gun_b23r_bo2_truesights_hx_v1.glb";
const scene = new THREE.Group();
const box = (name, x, y, l, h) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.02), new THREE.MeshStandardMaterial());
  m.position.set(x, y, 0); m.name = name; scene.add(m);
};
box("slide", 0.08, 0.007, 0.25, 0.04);
box("sight_rear", -0.03, 0.03, 0.026, 0.0094);
box("sight_front", 0.19, 0.03, 0.016, 0.0093);
gun.cache.set(url, Promise.resolve({ scene, clips: [new THREE.AnimationClip("idle", 1, [])] }));
gun.show(true);
gun.setTake("BO2 B23R True Sights", url);
await Promise.resolve();
gun.aimDown(true);
for (let i = 0; i < 90; i++) { ctx.camera.rotation.set(0, 0, 0); gun.frame(ctx); }
const defaultScale = gun.adsScale;
const defaultRear = gun.holder.localToWorld(new THREE.Vector3(...gun.fit.sight));
assert.ok(defaultScale < 1.65, `B23R default ADS scale should be smaller than old 2.1, got ${defaultScale}`);

// Live per-gun ADS tuning via GunTune (useTune)
setValue(url, "gun", "adsSize", 0.55);
setValue(url, "gun", "adsDist", 0.12);
setValue(url, "gun", "adsX", 0.02);
setValue(url, "gun", "adsY", -0.015);
gun.frame(ctx);
const tunedScale = gun.adsScale;
const tunedRear = gun.holder.localToWorld(new THREE.Vector3(...gun.fit.sight));
assert.ok(tunedScale < defaultScale, `adsSize slider must shrink B23R in ADS (${tunedScale} < ${defaultScale})`);
assert.ok(tunedRear.z < defaultRear.z - 0.1, `adsDist slider must push B23R further from eye`);
assert.ok(Math.abs(tunedRear.x - 0.02) < 0.002, `adsX slider must shift B23R horizontally in ADS`);
assert.ok(Math.abs(tunedRear.y + 0.015) < 0.002, `adsY slider must shift B23R vertically in ADS`);

// Global PoseControls ADS mode
resetPart(url, "gun");
setPose("ads", { out: 4, down: 2, reach: 5, pitch: 0, yaw: 0, roll: 0, size: -20 });
assert.equal(poseFor("ads").size, -20);
gun.frame(ctx);
assert.ok(gun.adsScale < defaultScale, "Global PoseControls ADS size must apply in ADS");
setPose("ads");
gun.dispose();
console.log("PASS B23R smaller default ADS + live GunTune & PoseControls ADS editing");
