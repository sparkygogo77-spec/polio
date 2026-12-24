/**
 * LIVE-11: every shake wave draws one shared ring that outlives it (only its own material is freed), and a crash's dust
 * is freed at once, asking for no more frames, when its view closes.
 * Runs the real `stage/fights.ts` on a small stand-in stage, with the clock and the animation frames set by hand.
 *
 *   node --experimental-transform-types --import ./tests/lib/ts-resolve.mjs tests/fights-dispose.mjs
 *
 * Covers: src/features/models/stage/fights.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";

/* Only its static ring looks are read from the viewer (all of the Builder is behind it), and only for sense rings. */
registerHooks({
  resolve(spec, ctx, next) { return spec === "../viewer" && ctx.parentURL?.endsWith("/stage/fights.ts") ? { url: "stub:viewer", shortCircuit: true } : next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : spec, ctx); },
  load(url, ctx, next) { return url === "stub:viewer" ? { format: "module", shortCircuit: true, source: "export class ModelStage { static RING_LOOK = []; }" } : next(url, ctx); },
});
let queue = [], clock = 1000;
globalThis.requestAnimationFrame = (f) => queue.push(f);
performance.now = () => clock;
const runFrame = (ms = 16) => { clock += ms; const now = queue; queue = []; for (const f of now) f(clock); };
const F = await import("../src/features/models/stage/fights.ts");

const stage = () => ({
  scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), ringGroup: null, waves: [], ringMeshes: new Map(), ringIds: new Set(), guests: [], world: null, flyer: null,
  shakeMode: "full", shakeAmp: 0, shakeT: 0, fightClock: 0, fightLog: [], disposed: false, dirty: false,
  groundAt: () => 0, radiusOf: () => 1, drawSenses() {}, ringLayer: F.ringLayer, wave: F.wave,
});
const counted = (o) => { const c = { n: 0 }; o.addEventListener("dispose", () => c.n++); return c; };
const land = (st) => F.fightEvent.call(st, { kind: "land", from: "a", to: "b", at: [2, 3], mass: 2, speed: 4, damage: 0, dir: [1, 0], knock: 0, gap: 0 });
const dustOf = (st) => st.scene.getObjectByName("sim_crash_dust");
const at = new THREE.Vector3();

test("waves share one ring, which stays when they end; each frees its own material once", () => {
  const st = stage(), other = stage();
  for (const m of [1, 2, 3]) F.wave.call(st, at, m, 1);
  F.wave.call(other, at, 1, 0.45);
  const meshes = st.waves.map((w) => w.mesh), ring = meshes[0].geometry, freed = counted(ring), mats = meshes.map((m) => counted(m.material));
  assert.ok([...meshes, other.waves[0].mesh].every((m) => m.geometry === ring));
  assert.equal(new Set(meshes.map((m) => m.material)).size, 3);
  F.drawFightRings.call(st, 0.1);
  assert.deepEqual([st.waves.length, ...mats.map((c) => c.n)], [3, 0, 0, 0]);
  F.drawFightRings.call(st, 10);
  assert.deepEqual([st.waves.length, st.ringGroup.children.length, ...mats.map((c) => c.n), freed.n], [0, 0, 1, 1, 1, 0]);
  F.wave.call(st, at, 1, 1);
  assert.equal(st.waves[0].mesh.geometry, ring);
});

test("too many waves: the oldest goes, its material freed and the ring kept", () => {
  const st = stage();
  F.wave.call(st, at, 1, 1);
  const first = st.waves[0].mesh, mat = counted(first.material), ring = counted(first.geometry);
  for (let i = 0; i < 25; i++) F.wave.call(st, at, 1, 1);
  assert.deepEqual([st.waves.length, first.parent, mat.n, ring.n], [25, null, 1, 0]);
});

test("closing the view frees the dust on its next frame and asks for no more", () => {
  const st = stage(); land(st);
  const dust = dustOf(st), geo = counted(dust.geometry), mat = counted(dust.material);
  runFrame();
  assert.deepEqual([queue.length, geo.n, mat.n], [1, 0, 0]);
  st.disposed = true; st.dirty = false;
  runFrame();
  assert.deepEqual([queue.length, dust.parent, geo.n, mat.n, st.dirty], [0, null, 1, 1, false]);
});

test("a crash on a closed view makes no dust; on an open one it still fades out in 0.8 s", () => {
  const shut = stage(); shut.disposed = true; land(shut);
  assert.deepEqual([dustOf(shut), queue.length], [undefined, 0]);
  const st = stage(); land(st);
  const dust = dustOf(st), geo = counted(dust.geometry);
  runFrame(400);
  assert.ok(Math.abs(dust.material.opacity - 0.425) < 1e-9 && st.dirty);
  runFrame(400);
  assert.deepEqual([queue.length, dust.parent, geo.n], [0, null, 1]);
});

test("the hurt red is the same red, and goes back to the model's own", () => {
  const st = stage(), mat = new THREE.MeshStandardMaterial({ emissive: 0x112233 }), was = mat.emissive.clone();
  st.root = new THREE.Mesh(new THREE.BoxGeometry(), mat); st.world = { hurtAt: clock, reds: new Map() };
  for (let i = 0; i < 3; i++) {
    F.flashHurt.call(st);
    const k = (mat.emissiveIntensity - 1) || 0; assert.equal(k, 0);
    assert.ok(mat.emissive.r > was.r);
    const red = (mat.emissive.r - was.r) / (new THREE.Color("#ff1a1a").r - was.r), want = was.clone().lerp(new THREE.Color("#ff1a1a"), red);
    assert.ok(Math.abs(mat.emissive.g - want.g) < 1e-9 && Math.abs(mat.emissive.b - want.b) < 1e-9);
  }
  clock += 5000; F.flashHurt.call(st);
  assert.ok(mat.emissive.equals(was)); assert.equal(st.world.hurtAt, -1);
});
