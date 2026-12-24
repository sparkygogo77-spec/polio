// No server. node tests/ads-depth-flick.mjs
// Covers: src/features/models/held/place.ts, src/features/play/adsViewmodelRules.ts, src/features/play/gun.ts, src/features/play/gunSettings/rules.ts
// 🎯 C138 (J: "they all look bulky ... maybe i should see it flick up and give me proper depth perception").
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { registerHooks } from "node:module";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { adsFlickPose, placeGun, sightLine } = await import("../src/features/models/held/place.ts");
const { defaultAdsPersp, solveAdsPerspective } = await import("../src/features/play/adsViewmodelRules.ts");
const { AIM_LOOKS } = await import("../src/features/play/gunSettings/rules.ts");
const { GunPlay } = await import("../src/features/play/gun.ts");

/* ---- 1. an open notch is looked through; the real STG-44's too */
const FIT = { long: true, scale: 1, grip: [-.1, -.05, 0], off: [.2, 0, 0], sight: [-.1, .045, 0], muzzle: [.5, .02, 0], port: [0, .02, .01] };
const box = (root, name, x0, x1, y0, y1, z0, z1) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshStandardMaterial());
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.name = name; root.add(m);
};
/** The STG-44's rear sight: 31.4 to 51 mm with its notch floor at 44.6. */
function notched(frontTop) {
  const root = new THREE.Group();
  box(root, "receiver", -.3, .3, -.03, .03, -.02, .02);
  box(root, "sight_rear", -.11, -.09, .0314, .0446, -.012, .012);
  for (const s of [-1, 1]) box(root, "sight_rear", -.11, -.09, .0446, .051, s < 0 ? -.012 : .004, s < 0 ? -.004 : .012);
  box(root, "sight_front", .38, .39, .02, frontTop, -.002, .002);
  return root;
}
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
near(sightLine(notched(.051), FIT).point.y, .051);
near(sightLine(notched(.062), FIT).point.y, .0446 + .0064 * .65);
near(sightLine(notched(.04), FIT).point.y, .0446 + .0064 * .65);
near(sightLine(notched(.051), FIT).axis.y, 0);
const stg = join(process.env.LANTERN_LIVE ?? "C:/Users/Josh/Documents/LanternLive", "exp-anim-v1/gun_stg44_anim_v1.glb");
if (existsSync(stg)) {
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(stg)).buffer, "");
  const y = sightLine(scene, FIT).point.y;
  assert.ok(y >= .047 && y <= .0512, `STG-44 sight at ${y}`);
  console.log("PASS STG-44 looks through its notch at", y.toFixed(4));
} else console.log("SKIP missing", stg);

/* ---- 2. the flick: nothing at either end, up in between, no jumps */
for (const long of [true, false]) {
  for (const e of [0, 1]) for (const v of Object.values(adsFlickPose(e, long))) assert.ok(v === 0, `e=${e}: ${v}`);
  assert.ok(Object.values(adsFlickPose(0, long, 1)).every((v) => v === 0), "no lock-in at the hip");
  const mid = adsFlickPose(.5, long); assert.ok(mid.pitchDeg > 3 && mid.liftY > 0 && mid.pullZ > 0 && mid.rollDeg && mid.yawDeg);
  let was = adsFlickPose(0, long).pitchDeg;
  for (let i = 1; i <= 100; i++) { const p = adsFlickPose(i / 100, long).pitchDeg; assert.ok(p >= 0 && Math.abs(p - was) < .4); was = p; }
  const lock = adsFlickPose(1, long, 1);
  assert.ok(lock.pitchDeg > 0 && lock.pitchDeg < 1.5 && lock.liftY === 0);
  /* turned about the sight, so the lock-in never takes it off the reticle */
  const holder = new THREE.Group(); placeGun(holder, { ...FIT, long }, 1, undefined, FIT.sight, 0, undefined, "rest", 1, 0, 1);
  const s = new THREE.Vector3(...FIT.sight).applyMatrix4(holder.matrix); assert.ok(Math.hypot(s.x, s.y) < 1e-9);
}
console.log("PASS the flick starts and ends at nothing, and the lock-in keeps the sight in the middle");

/* ---- 3. how much less the near end is blown up, against 30 cm down the barrel */
const ratio = (name, eye) => { const d = eye + solveAdsPerspective(61.6, eye, defaultAdsPersp(name), 1).extraDist; return (d + .3) / d; };
const squeeze = 1 - ratio("gun_stg44", .205) / ((.205 + .3) / .205);
assert.ok(squeeze >= .18, `only ${squeeze}`);
assert.equal(defaultAdsPersp("DSR-50", true), 0); assert.equal(defaultAdsPersp("B23R"), .42); assert.equal(defaultAdsPersp("Ray Gun"), .42);
for (const n of ["gun_stg44", "M16A2", "gun_ak74u", "MP7", "gun_railgun"]) assert.equal(defaultAdsPersp(n), .74, n);
const crisp = AIM_LOOKS.find((l) => l.id === "crisp"); assert.deepEqual([crisp?.persp, crisp?.size], [.74, .9]);
console.log(`PASS rear sight ${(squeeze * 100).toFixed(0)}% less blown up against the barrel`);

/* ---- 4. the live gun: it locks in, settles under half a pixel, and a turn moves the muzzle, not the rear sight */
globalThis.ImageData = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
const gun = new GunPlay();
delete globalThis.document; delete globalThis.ImageData;
const ctx = { dt: 1 / 120, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, .01, 100), creatures: () => [], worldRoot: null,
  extraRoots: [], heightAt: () => -10, moving: false, sway: [0, 0], bob: { x: 0, y: 0 } };
const frames = (n, each) => { for (let i = 0; i < n; i++) { ctx.camera.rotation.set(0, 0, 0); gun.frame(ctx); each?.(); } };
const url = "/models/gun_stg44_test.glb";
gun.cache.set(url, Promise.resolve({ scene: notched(.051), clips: [new THREE.AnimationClip("idle", 1, [])] }));
gun.show(true); gun.setTake("STG-44", url); await Promise.resolve(); frames(2);
/** Pixels off the middle of a 720-high view. */
const off = (x) => {
  gun.view.updateMatrixWorld(true);
  const p = gun.holder.localToWorld(gun.eyeAt.clone().setX(x)), f = 360 / Math.tan(gun.handCam.fov * Math.PI / 360);
  return Math.hypot(p.x, p.y) / -p.z * f;
};
gun.aimDown(true);
let pulse = 0; frames(60, () => { pulse = Math.max(pulse, Math.abs(gun.adsSettle)); });
assert.ok(pulse > .2 && pulse < 1, `lock-in ${pulse}`);
frames(120); assert.equal(gun.adsSettle, 0); assert.equal(gun.aim, 1);
assert.ok(off(-.1) < .5 && off(.385) < .5, `settled ${off(-.1)} ${off(.385)}`);
ctx.sway = [.02, .05]; frames(60);
assert.ok(off(-.1) < .5, "a turn leaves the rear sight in the middle"); const drift = off(.385);
assert.ok(drift > .5, `the front drifts, ${drift}`);
ctx.sway = [9, 9]; frames(60); assert.ok(off(.385) < 40 && off(-.1) < .5, "a hard flick is held back");
ctx.sway = [0, 0]; frames(240); assert.ok(off(.385) < .5, "and it comes back");
gun.dispose();
console.log(`PASS live gun settles on the reticle; a turn drifts the front post ${drift.toFixed(1)} px`);
