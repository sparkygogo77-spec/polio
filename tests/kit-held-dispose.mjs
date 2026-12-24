/**
 * LIVE-10: the real PlayKit frees the block in the fist (its shape and all 6 faces) when you switch item or close Play,
 * keeps the ring's shared band until the kit closes, and a drawn frame reuses its lists and matrices.
 *
 *   node --experimental-transform-types tests/kit-held-dispose.mjs
 *
 * Covers: src/features/play/kit.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/")) spec += ".js";
  return next(spec, ctx);
} });
// The arm paints its texture on a canvas; everything else is real.
globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ data: [] }) }) }) };
const { PlayKit, CraterEdits } = await import("../src/features/play/kit.ts");
const { armRest } = await import("../src/features/playtest/arm.ts");

const block = (id, colour) => ({ id, kind: "block", label: id, colour });
const STONE = block("stone", 0x808080), GLASS = block("glass", 0xffffff);
const HAND = { id: "hand", kind: "hand", label: "Hand" }, RING = { id: "lab-ring", kind: "ring", label: "Ring" };
/** Counts how often three is told to free each part. */
const watch = (mesh) => [mesh.geometry, mesh.material].flat().map((o) => { const c = { n: 0 }; o.addEventListener("dispose", () => c.n++); return c; });
const counts = (w) => w.map((c) => c.n);
const held = (kit) => { assert.equal(kit.fistItem.children.length, 1); return kit.fistItem.children[0]; };
const ONCE = Array(7).fill(1), LIVE = Array(7).fill(0);

test("switching items frees the last block once and never the ring's band", () => {
  const kit = new PlayKit(), band = watch(kit.band);
  kit.setItem(STONE); const stone = watch(held(kit));
  assert.equal(stone.length, 7);
  kit.setItem(GLASS); const glass = watch(held(kit));
  assert.deepEqual(counts(stone), ONCE);
  assert.deepEqual(counts(glass), LIVE);
  kit.setItem(HAND);
  assert.deepEqual(counts(glass), ONCE);
  assert.equal(kit.fistItem.children.length, 0);
  kit.setItem(RING); assert.equal(held(kit), kit.band);
  kit.setItem(STONE); kit.setItem(RING); assert.equal(held(kit), kit.band);
  kit.setItem(HAND);
  assert.deepEqual(counts(band), [0, 0]);
  assert.deepEqual(counts(stone), ONCE);
  kit.dispose();
  assert.deepEqual(counts(band), [1, 1]);
});

test("closing the kit frees the block still held", () => {
  const kit = new PlayKit();
  kit.setItem(STONE); const stone = watch(held(kit));
  kit.dispose();
  assert.deepEqual(counts(stone), ONCE);
  assert.equal(kit.fistItem.children.length, 0);
});

test("closing the kit with the ring on frees its band once", () => {
  const kit = new PlayKit(), band = watch(kit.band);
  kit.setItem(RING); kit.dispose();
  assert.deepEqual(counts(band), [1, 1]);
});

test("a frame reuses one creature list, and the arm, aim and shadow land where they did", () => {
  const kit = new PlayKit(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 16 / 9, .05, 200);
  const eye = new THREE.Vector3(10, 6.62, 20), cow = { id: "cow", root: new THREE.Group(), hurt() {} }, own = [cow];
  const world = { heightAt: () => 5, solid: (_, y) => y < 5, blockAt: () => "stone" };
  scene.add(camera, cow.root);
  const tick = () => {
    camera.position.copy(eye); camera.rotation.set(-.6, .3, 0, "YXZ");
    kit.show(true);
    kit.frame({ camera, scene, eye, look: { yaw: .3, pitch: -.6 }, dt: .04, world, worldRoot: null, onGround: true, creatures: () => own });
  };
  tick();
  assert.equal(kit.ctx.creatures(), own, "no night mobs: the world's own list, not a copy");
  kit.spawnNight([{ name: "Zombie" }, { name: "Spider" }]);
  tick(); const first = kit.ctx.creatures();
  assert.deepEqual(first.map((c) => c.id), ["cow", ...kit.night.targets.map((c) => c.id)]);
  assert.equal(first.length, 3);
  eye.x += .3; kit.motion.swing(); tick();
  assert.equal(kit.ctx.creatures(), first, "the same list again");
  assert.equal(first.length, 3, "filled afresh, not added to");
  assert.equal(own.length, 1, "the world's own list is left alone");

  const p = kit.pose.arm, M = () => new THREE.Matrix4(), q = Math.PI / 4;
  const tail = M().makeRotationY(q).invert().multiply(M().makeTranslation(-0.64000005, 0.6, 0.71999997)).multiply(armRest());
  const want = M().makeTranslation(0.64000005 + p.x, -0.6 + p.y, -0.71999997 + p.z).multiply(M().makeRotationY(q + p.ry)).multiply(M().makeRotationZ(p.rz)).multiply(tail);
  kit.armInner.matrix.elements.forEach((v, i) => assert.ok(Math.abs(v - want.elements[i]) < 1e-9, `arm matrix ${i}`));
  assert.ok(kit.me.root.position.distanceTo(new THREE.Vector3(eye.x, eye.y - 1.62, eye.z)) < 1e-9);
  assert.ok(kit.aim, "looking down still finds the ground");

  for (const mob of [...kit.night.targets]) mob.hurt([0, 0], 1, { damage: 999 });
  tick();
  assert.equal(kit.ctx.creatures(), own);
  assert.equal(kit.combinedCreatures.length, 0, "dead mobs are let go of");
  kit.dispose();
});

test("crater fragments each keep their own place", () => {
  const edits = new CraterEdits(), world = { heightAt: () => 1, solid: (_, y) => y < 1, blockAt: () => "stone" };
  const rays = [{ vx: 1, vy: 5, vz: 0 }, { vx: 0, vy: 6, vz: 2 }];
  edits.burst([0, 0, 0], rays);
  edits.step(.1, new THREE.Vector3(), world);
  const mesh = edits.group.children.find((m) => m.isInstancedMesh && m.count === 2), m = new THREE.Matrix4();
  assert.ok(mesh);
  rays.forEach(({ vx, vy, vz }, i) => {
    mesh.getMatrixAt(i, m);
    assert.ok(new THREE.Vector3().setFromMatrixPosition(m).distanceTo(new THREE.Vector3(vx * .1, vy * .1 - .1, vz * .1)) < 1e-6);
  });
  edits.dispose();
});
