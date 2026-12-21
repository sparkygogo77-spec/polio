/** Covers: src/features/play/gun.ts, src/features/play/kit.ts, src/features/play/nightMobs.ts */
import assert from "node:assert/strict";
import { register } from "node:module";
import * as THREE from "three";

register("./lib/ts-resolve-hooks.mjs", import.meta.url);
// Give the Node test the site's alias and Next's extensionless navigation import.
const site = new URL("../site.config.ts", import.meta.url).href;
register("data:text/javascript," + encodeURIComponent(`
  export function resolve(s, ctx, next) {
    return next(s === "@site" ? ${JSON.stringify(site)} : s === "next/navigation" ? "next/navigation.js" : s, ctx);
  }
`));
const { GunPlay } = await import("../src/features/play/gun.ts");
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
globalThis.ImageData = class {};
const camera = new THREE.PerspectiveCamera();
for (const name of ["neon_gun_raygun_pap_v1", "neon_gun_wunderwaffe_v1", "Ray Gun", "Porter's X2", "m1911"]) {
  const gun = new GunPlay();
  gun.url = name;
  gun.pellet = () => {};
  gun.pull(true, { camera, moving: false });
  assert.equal(gun.state.shots, 1, name);
  assert.equal(gun.audio.played.filter(s => s === "shot").length, Number(name === "m1911"), name);
  console.log("ok  shot audio", name);
}

const { NightPack } = await import("../src/features/play/nightMobs.ts");
const { SpecialWeaponsFx } = await import("../src/features/play/specialWeaponsFx.ts");
const pack = new NightPack(), fx = new SpecialWeaponsFx();
const scene = new THREE.Scene();
camera.position.set(0, 1, 0);
camera.updateMatrixWorld();
// Durable targets survive the chain so we can observe both stun windows.
for (const x of [0, 3, 20]) {
  const root = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1));
  root.position.set(x, 1, -10);
  scene.add(root);
  pack.targets.push({ id: String(x), root, alive: () => true, hurt() {} });
}
const ctx = { dt: 1/60, scene, camera, eye: camera.position, world: { heightAt: () => 1 },
  roots: [], creatures: () => pack.targets, shots: 1, firstPerson: true };
fx.arm("neon_gun_wunderwaffe_v1");
fx.fire(ctx);
assert.deepEqual([...fx.stunned.keys()], ["0", "3"]);
const [first, chained, far] = pack.targets;
const start = pack.targets.map(m => m.root.position.clone());
for (let i = 0; i < 180 && fx.stunned.has(first.id); i++) {
  const paused = fx.stunned.has(chained.id);
  pack.step(ctx, fx.stunned);
  assert.ok(first.root.position.equals(start[0]));
  assert.equal(chained.root.position.equals(start[1]), paused);
  assert.ok(!far.root.position.equals(start[2]));
  fx.frame(ctx);
}
assert.equal(fx.stunned.size, 0);
assert.ok(!chained.root.position.equals(start[1]));
pack.step(ctx, fx.stunned);
assert.ok(!first.root.position.equals(start[0]));
console.log("ok  struck mobs freeze and resume separately as each stun expires");
fx.dispose();
pack.dispose();
