/**
 * LIVE-07: the held view (held/view.ts) frees its three shadow pictures once when it closes, leaves what the man and the
 * ground freed themselves alone, and asking again for the light that is on does nothing.
 * Runs the real `setRt`, `place` and `dispose` on a stand-in stage with the real generated ground.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/held-dispose.mjs
 *
 * Covers: src/features/models/held/view.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { HeldStage } from "../src/features/models/held/view.ts";
import { GenWorld } from "../src/features/models/genWorld.ts";

const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, putImageData() {}, drawImage() {}, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) };
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
globalThis.window ??= { setTimeout() {} };
globalThis.cancelAnimationFrame ??= () => {};

/** Counts what is freed on anything that can be. */
const count = (o) => { const was = o.dispose; o.freed = 0; o.dispose = function () { this.freed++; was?.call(this); }; return o; };
const box = () => { const m = new T.Mesh(count(new T.BoxGeometry()), count(new T.MeshLambertMaterial({ map: count(new T.Texture()) }))); return m; };
const map = () => count({});
function stage(gen = { group: new T.Group(), groundAt: () => 0, follow: () => false, dispose() { this.freed = (this.freed ?? 0) + 1; } }) {
  const nothing = { dispose() {}, removeFromParent() {} }, seen = { changes: 0, wakes: 0 };
  const man = { root: new T.Group(), dispose() { this.freed = (this.freed ?? 0) + 1; this.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } };
  const st = Object.assign(Object.create(HeldStage.prototype), {
    seen, gen, man, yard: new T.Scene(), world: new T.Group(), me: { x: 0, y: 0, z: 0 }, bale: null, rt: false, sunDisc: null, night: false, shells: [], borrowed: new Map(), model: null, raf: 0,
    sun: new T.DirectionalLight(), glow: new T.PointLight(), lavaLight: new T.PointLight(0xffffff, 0),
    r: { shadowMap: {}, toneMappingExposure: 1.05, domElement: { isConnected: true }, dispose() {} },
    board: { root: nothing, dispose() {} }, hands: nothing, alone: null, shade: { geometry: nothing, material: nothing }, shellMat: nothing, fillMat: nothing, care: { stop() {} },
    unbindSliders() {}, offWorn() {}, offTune() {}, freeCoatings() {}, onChange() { seen.changes++; }, wake() { seen.wakes++; },
  });
  st.world.add(gen.group); st.yard.add(st.world, man.root, st.sun, st.glow, st.lavaLight);
  return st;
}

test("closing: three shadow pictures freed once, the yard's own things once", () => {
  const st = stage(), bale = box(), maps = [st.sun, st.glow, st.lavaLight].map((l) => (l.shadow.map = map()));
  st.world.add(bale); st.dispose();
  assert.deepEqual(maps.map((m) => m.freed), [1, 1, 1]);
  assert.deepEqual([bale.geometry, bale.material, bale.material.map].map((x) => x.freed), [1, 1, 1]);
});
test("closing before anything was drawn: no shadow pictures yet, no error", () => { stage().dispose(); });
test("closing: the man and the ground free their own, the yard does not free them again", () => {
  const st = stage(), arm = box(), block = box(), deep = box();
  arm.add(deep); st.man.root.add(arm); st.gen.group.add(block); st.dispose(); // both still stand in the yard here
  assert.equal(st.man.freed, 1); assert.equal(st.gen.freed, 1);
  assert.deepEqual([arm, deep].map((m) => [m.geometry.freed, m.material.freed]), [[1, 1], [1, 1]]);
  assert.deepEqual([block.geometry.freed, block.material.freed, block.material.map.freed], [0, 0, 0]);
});
test("the light asked for again: nothing is done", () => {
  const st = stage();
  st.setRt(true); assert.equal(st.sun.shadow.mapSize.x, 4096); assert.equal(st.lavaLight.castShadow, true);
  const big = st.sun.shadow.map = map(), disc = st.sunDisc, was = { ...st.seen }; st.dirty = false;
  for (let i = 0; i < 5; i++) st.setRt(true);
  assert.equal(big.freed, 0); assert.equal(st.sun.shadow.map, big); assert.equal(st.sunDisc, disc); assert.deepEqual(st.seen, was); assert.equal(st.dirty, false);
  st.setRt(false); assert.equal(big.freed, 1); assert.equal(st.sun.shadow.map, null); assert.equal(st.sun.shadow.mapSize.x, 1024); assert.equal(disc.visible, false);
  const small = st.sun.shadow.map = map(); st.setRt(false); assert.equal(small.freed, 0);
  st.setRt(true); assert.equal(small.freed, 1); assert.equal(st.sunDisc, disc);
});
test("the first ask counts even when it is off: the lava is lit", () => { const st = stage(); st.setRt(false); assert.equal(st.lavaLight.intensity, 1.5); });
test("ground built as you walk takes the shadows of the look that is on", () => {
  for (const on of [true, false]) {
    const gen = new GenWorld("land", undefined, true), st = stage(gen); st.place(); st.setRt(on);
    const old = new Set(gen.group.children); st.me.x += 48; st.place();
    const fresh = gen.group.children.filter((c) => !old.has(c)); assert.ok(fresh.length);
    let n = 0; for (const c of fresh) c.traverse((o) => { if (o.isMesh && !/water/.test(o.name)) { n++; assert.equal(o.castShadow, on, o.name); } });
    assert.ok(n > 0); st.dispose();
  }
});
test("water first met after the light went on is mirror-bright too", () => {
  const water = new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial({ roughness: 0.3 })); water.name = "gen_water";
  const st = stage({ group: new T.Group(), groundAt: () => 0, follow: () => true, dispose() {} });
  st.setRt(true); st.gen.group.add(water); st.place(); assert.equal(water.material.roughness, 0.04); assert.equal(water.castShadow, false);
  const v = water.material.version; st.place(); assert.equal(water.material.version, v);
  st.setRt(false); assert.equal(water.material.roughness, 0.3); assert.equal(water.material.metalness, 0);
});
