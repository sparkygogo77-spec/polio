// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw8-sandbox-feet.mjs
// Covers: src/features/models/stage/anvil.ts, src/features/models/stage/zombies.ts, src/features/models/stage/labride.ts, src/features/play/nightMobs.ts, src/features/play/portalReflect.ts, src/features/models/float/store.ts
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import * as THREE from "three";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
    if (/^next\/[\w-]+$/.test(spec)) spec += ".js";
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    return /\/src\/.*\.json$/.test(url) ? { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true } : next(url, ctx);
  },
});
const disk = new Map(), noop = () => {};
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: {
  getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, String(v)), removeItem: (k) => void disk.delete(k) } });
globalThis.fetch = async () => { throw new Error("no network in this test"); };
const ear = { addEventListener: noop, removeEventListener: noop, dispatchEvent: noop };
globalThis.requestAnimationFrame = globalThis.cancelAnimationFrame = noop;
globalThis.window = ear;
globalThis.document = { ...ear, pointerLockElement: null, exitPointerLock: noop, querySelector: () => null, createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => () => ({ data: [] }) }) }) };

const { Flyer } = await import("../src/features/models/fly.ts");
const { EYE } = await import("../src/features/world/player.ts");
const { stepAnvil, dropHeld } = await import("../src/features/models/stage/anvil.ts");

const near = (a, b, what, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}, not ${b}`);
/** How high the eye rides over the feet in each way of moving. */
const WAYS = { standing: EYE, crouched: 1.27, swimming: 0.4 };
/** The real Flyer in Play with its feet at `at`, the eye `lift` over them. */
function you(at, lift = EYE) {
  const f = new Flyer({ ...ear, closest: () => null, querySelector: () => null }, noop), cam = new THREE.PerspectiveCamera();
  cam.position.set(at[0], at[1] + EYE, at[2]); cam.lookAt(at[0], at[1] + EYE, at[2] - 10); cam.updateMatrixWorld();
  f.begin(cam, new THREE.Vector3(at[0], at[1] + EYE, at[2] - 10), "walk");
  f.player.eyeLift = lift; f.player.y = at[1] + lift; f.pos.set(at[0], f.player.y, at[2]); cam.position.copy(f.pos);
  return { f, cam };
}

/* ---- 1. the anvil and the forged blocks under and beside you */
function byAnvil(at, lift) {
  const { f, cam } = you(at, lift), dropped = [];
  const anvil = { ground: false, now: null, step: noop, holder: { visible: true }, previewPaused: false, group: { position: new THREE.Vector3(0, 0, 0) },
    forge: { step: noop, solids: () => [new THREE.Vector3(5, 0, 0)] }, dropOn: async (p) => { dropped.push(p); } };
  return { f, dropped, st: { anvil, flyer: f, camera: cam, paused: false, anvilOf: () => anvil, groundAt: () => null } };
}
for (const [how, lift] of Object.entries(WAYS)) {
  for (const [what, x, reach] of [["the anvil", 0, 0.62], ["a forged block", 5, 0.8]]) {
    test(`${how} on top of ${what}: you stay where you are`, () => {
      const { f, st } = byAnvil([x + 0.2, 1, 0.1], lift);
      stepAnvil.call(st, 1 / 60);
      assert.deepEqual([f.player.x, f.player.z], [x + 0.2, 0.1]);
    });
    test(`${how} beside ${what}: it stops you`, () => {
      const { f, st } = byAnvil([x + 0.5, 0, 0.1], lift);
      stepAnvil.call(st, 1 / 60);
      near(f.player.x, x + reach, "pushed out to its side"); assert.equal(f.player.z, 0.1);
    });
  }
  test(`${how}: an item dropped where there is no ground lands level with your feet`, () => {
    const { f, st, dropped } = byAnvil([0, 7, 0], lift);
    f.kit = { hotbar: { held: { id: "a", label: "a", kind: "thing", url: "/a.glb" }, drop: noop }, attack: noop, setItem: noop };
    assert.equal(dropHeld.call(st), true);
    near(dropped[0].y, 7, "landed at");
  });
}
