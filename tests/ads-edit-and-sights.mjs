// No server. node tests/ads-edit-and-sights.mjs
// Covers: src/features/models/held/fit.ts, src/features/models/held/place.ts, src/features/play/gun.ts, src/features/home/ModelsPane.tsx
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { registerHooks } from "node:module";
import * as THREE from "three";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });

const { gunFit } = await import("../src/features/models/held/fit.ts");
const { sightLine, setPose, poseFor, placeGun, posePreviewGun, previewEye } = await import("../src/features/models/held/place.ts");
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
// Same outer bounds, with an open U between the two rear blades.
const notch = new THREE.Group();
notch.name = "sight_rear";
scene.add(notch);
for (const z of [-0.007, 0.007]) {
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.0094, 0.006));
  blade.position.set(-0.03, 0.03, z);
  notch.add(blade);
}
const base = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.003, 0.02));
base.position.set(-0.03, 0.0268, 0);
notch.add(base);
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

// Always exercise a transformed aperture, even on machines without LanternLive.
const ring = new THREE.Group();
ring.name = "sight_rear";
ring.position.set(-0.1, 0.03, 0);
for (const [y, height] of [[0.01, 0.02], [0.027, 0.006], [0.044, 0.004]]) {
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.02, height, 0.03));
  lip.position.y = y;
  ring.add(lip);
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} differs from ${b}`);
close(sightLine(ring, galilFit).point.y, 0.066);
function checkPlay(model, fit, name, point) {
  const play = Object.assign(Object.create(GunPlay.prototype), {
    model, fit, worn: {}, gunName: () => name, eyeAt: new THREE.Vector3(),
  });
  play.applySight();
  close(play.eyeAt.y, point.y + play.sight.y);
  close(play.eyeAt.z, point.z + play.sight.z);
  play.worn.dot = { y: 0.09 };
  play.applySight();
  close(play.eyeAt.y, 0.09);
}
checkPlay(ring, galilFit, "Galil", new THREE.Vector3(-0.1, 0.066, 0));

const library = process.env.LANTERN_LIVE ?? "C:/Users/Josh/Documents/LanternLive";
// GLTFLoader needs an image decoder in Node. Only geometry is used here.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
const bounds = obj => {
  const b = new THREE.Box3().setFromObject(obj);
  return { min: b.min.toArray(), max: b.max.toArray() };
};
for (const [file, expected] of [
  ["exp-3way-an94/exp_solo_opus56low_gun_an94_v1.glb", 0.068],
  ["exp-galil-maxlow/gun_galil_low_to_max_r1_low.glb", 0.068],
  ["exp-galil-maxlow/gun_galil_low_to_max_r2_max.glb", 0.068],
  ["exp-galil-maxlow/gun_galil_max_to_low_r1_max.glb", 0.064],
  ["exp-galil-maxlow/gun_galil_max_to_low_r2_low.glb", 0.064],
  ["exp-pass3-bench/gun_galil_pass3_opus_low_v3.glb", 0.068],
  ["exp-pistol-1200/gun_b23r_bo2_truesights_hx_v1.glb", 0.0319691],
  ["exp-anim-v1/gun_b23r_anim_v1.glb", 0.031384],
  ["exp-anim-v1/gun_m16a2_anim_v1.glb", 0.066825],
  ["exp-anim-v1/gun_mp5a3_anim_v1.glb", 0.04865],
  ["exp-proportional-guns/gun_m16a2_1850_neon_xhigh_v1.glb", 0.066],
  ["exp-proportional-guns/gun_m16a2_1850_nx_to_olow_v2.glb", 0.06348],
  ["exp-proportional-guns/gun_mp5_1500_helium_xhigh_v1.glb", 0.0489],
  ["exp-proportional-guns/gun_mp5_1500_hx_to_olow_v2.glb", 0.0485],
]) {
  const path = join(library, file);
  if (!existsSync(path)) { console.log("SKIP missing", file); continue; }
  const { scene: root } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(path)).buffer, "");
  const part = name => root.getObjectByName(name) ?? root.getObjectByName("g_" + name);
  const rear = bounds(part("sight_rear")), front = bounds(part("sight_front"));
  const fit = gunFit(bounds(root), { sight_rear: rear, sight_front: front });
  const h = rear.max[1] - rear.min[1];
  const before = rear.min[1] + h * (h > 0.02 ? 0.58 : 0.72);
  const line = sightLine(root, fit);
  console.log(file, "sightY", before.toFixed(8), "->", line.point.y.toFixed(8));
  close(line.point.y, expected);
  close(line.axis.y, 0);
  assert.ok(line.axis.x > 0.999);
  checkPlay(root, fit, file, line.point);
  const group = new THREE.Group(), holder = new THREE.Group();
  group.add(holder);
  holder.add(root);
  placeGun(holder, fit, 1);
  group.position.z = 0.9; // Force the near-plane clamp.
  posePreviewGun(group, holder, root, fit, 1, 1);
  const eye = holder.localToWorld(line.point);
  close(eye.x, 0);
  close(eye.y, 0);
  close(eye.z, previewEye(root, fit).peep ? -0.12 : -0.14); // the nearest a sight may come: a shouldered gun's ring 12 cm, any other 14 cm as in gun.ts
  close(line.axis.transformDirection(holder.matrixWorld).z, -1);
  // Roll combined with a small windage correction can tilt the bore by a few microradians.
  assert.ok(Math.abs(new THREE.Vector3(1, 0, 0).transformDirection(holder.matrixWorld).y) < 1e-5);
}
