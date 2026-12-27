// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw7-crouch-build.mjs
// Covers: src/features/models/fly.ts, src/features/models/float/hooks/fly.ts, src/features/play/kit.ts, src/features/play/gun.ts, src/features/play/debris.ts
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
const noop = () => {};
/** A place to listen on that can be pressed from here. */
const ear = () => { const on = {}; return { on, addEventListener: (n, f) => (on[n] ??= []).push(f), removeEventListener: noop, dispatchEvent: noop }; };
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: { getItem: () => null, setItem: noop, removeItem: noop } });
const { Flyer } = await import("../src/features/models/fly.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { SpentCases } = await import("../src/features/play/debris.ts");
const { PlayKit } = await import("../src/features/play/kit.ts");
const { flyHooks } = await import("../src/features/models/float/hooks/fly.ts");
const { EYE } = await import("../src/features/world/player.ts");
globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
globalThis.requestAnimationFrame = globalThis.cancelAnimationFrame = noop;
globalThis.window = ear();
globalThis.document = { ...ear(), pointerLockElement: null, exitPointerLock: noop, querySelector: () => null, createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => () => ({ data: [] }) }) }) };

const flat = { solid: (_x, y) => y < 0, heightAt: () => 0, waterAt: () => null, blockAt: () => "stone" };
const STONE = { id: "stone", kind: "block", colour: "#888" };
const put = (edits, x, y, z) => edits.own.set(`${x},${y},${z}`, { x, y, z, kind: "stone", colour: "#888", placed: true });
/** A floor of placed blocks (their tops at y = 1), and you standing on it at `at`, looking down -z. */
function play(at = [0.5, 1, 0.5], floor = [-4, 4, -12, 4]) {
  const edits = new BlockEdits(), el = { ...ear(), closest: () => null, querySelector: () => null };
  for (let x = floor[0]; x <= floor[1]; x++) for (let z = floor[2]; z <= floor[3]; z++) put(edits, x, 0, z);
  const kit = { edits, item: STONE, target: null, worldFor: (w, feet) => edits.world(w, feet), attack: noop, useUp: noop,
    use(body) { this.body = body; return edits.place(this.target, this.item, body); } };
  const f = new Flyer(el, noop), cam = new THREE.PerspectiveCamera(), aim = new THREE.Vector3(at[0], at[1] + EYE, at[2] - 10);
  cam.position.set(at[0], at[1] + EYE, at[2]); cam.lookAt(aim); cam.updateMatrixWorld();
  f.begin(cam, aim, "walk"); f.kit = kit;
  const run = (seconds, ...keys) => { f.held = new Set(keys); for (let i = 0; i < Math.round(seconds * 60); i++) f.step(1 / 60, cam, aim, flat); return f.player; };
  run(0.5);
  return { f, el, kit, edits, run, cam, aim };
}

/* ---- 1. walking on blocks you placed */
for (const crouch of [false, true]) {
  const keys = crouch ? ["ShiftLeft"] : [], how = crouch ? "crouched" : "standing";
  test(`${how}: W walks along the blocks you placed`, () => {
    const g = play(); g.run(0.6, ...keys);
    const z = g.f.player.z, p = g.run(1, "KeyW", ...keys);
    assert.ok(z - p.z > (crouch ? 0.8 : 3.5), `moved ${(z - p.z).toFixed(2)}`);
    assert.ok(Math.abs(g.f.feet - 1) < 1e-4, `feet ${g.f.feet}`);
  });
  for (const high of [1, 2]) test(`${how}: a placed wall ${high} high stops you, and you slide along it`, () => {
    const g = play();
    for (let x = -4; x <= 4; x++) for (let y = 1; y <= high; y++) put(g.edits, x, y, -2);
    g.run(0.6, ...keys);
    const p = g.run(3, "KeyW", ...keys);
    assert.ok(p.z >= -1 + 0.29 && p.z < -0.5, `stopped at ${p.z}`);
    const x = p.x; g.run(1, "KeyW", "KeyD", ...keys);
    assert.ok(p.x - x > 0.5, `slid ${(p.x - x).toFixed(2)}`);
    assert.ok(p.z >= -1 + 0.29, `went in to ${p.z}`);
    assert.ok(Math.abs(g.f.feet - 1) < 1e-4, `feet ${g.f.feet}`);
  });
}
test("crouch pressed and let go in mid-walk: the feet stay level and every step moves", () => {
  const g = play(), p = g.f.player;
  let low = EYE;
  for (let i = 0; i < 90; i++) {
    const z = p.z; g.run(1 / 60, "KeyW", ...(i >= 30 && i < 60 ? ["ShiftLeft"] : []));
    if (i > 5) assert.ok(z - p.z > 0.005, `stuck on frame ${i}`);
    assert.ok(Math.abs(g.f.feet - 1) < 1e-4, `feet ${g.f.feet} on frame ${i}`);
    low = Math.min(low, p.eyeLift);
  }
  assert.ok(low < 1.3 && p.eyeLift > 1.6, `eye ${low} then ${p.eyeLift}`);
});

/* ---- 2. bridging while crouched, by a real right press */
const rightPress = (g) => {
  document.pointerLockElement = g.el;
  g.el.on.pointerdown[0]({ button: 2, buttons: 2, preventDefault: noop, stopPropagation: noop, stopImmediatePropagation: noop });
  document.pointerLockElement = null;
};
for (const keys of [[], ["ShiftLeft"]]) test(`${keys.length ? "crouched" : "standing"} at an edge: the next block of a bridge goes down, one in your own legs does not`, () => {
  /* the floor ends at z = 0 and you lean 0.1 over it */
  const g = play([0.5, 1, 0.1], [-4, 4, 0, 4]); g.run(0.6, ...keys);
  g.kit.target = { at: [0, 0, 0], face: [0, 0, -1], kind: "stone" };
  rightPress(g);
  assert.ok(g.edits.own.has("0,0,-1"), `refused with feet at ${g.kit.body.feet}`);
  g.kit.target = { at: [0, 0, 0], face: [0, 1, 0], kind: "stone" };
  rightPress(g);
  assert.ok(!g.edits.own.has("0,1,0"), "a block went into your legs");
});

/* ---- 3. what else asks the kit where your feet are */
/** The real kit on the real Flyer, stepped and drawn as the stage does. */
function sandbox(world = flat) {
  const g = play(), kit = new PlayKit(), scene = new THREE.Scene();
  g.f.kit = kit; scene.add(g.cam);
  const tick = (seconds, ...keys) => { let busy = false; g.f.held = new Set(keys); for (let i = 0; i < Math.round(seconds * 60); i++) { g.f.step(1 / 60, g.cam, g.aim, world); kit.show(true); busy = kit.frame({ dt: 1 / 60, camera: g.cam, scene, worldRoot: null, world, look: { yaw: g.f.yaw, pitch: g.f.pitch }, eye: g.f.pos, onGround: g.f.onGround, creatures: () => [] }); } return busy; };
  return { ...g, kit, scene, tick };
}
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-3, `${what}: ${a}, not ${b}`);
for (const keys of [[], ["ShiftLeft"]]) test(`${keys.length ? "crouched" : "standing"}: your shadow, the kill cam, the tablet and a dragged body all have your feet on the ground`, () => {
  const g = sandbox(); g.tick(1, ...keys);
  close(g.f.player.eyeLift, keys.length ? 1.27 : EYE, "eye"); close(g.f.feet, 0, "feet");
  close(g.kit.me.root.position.y, 0, "shadow");
  const [me, rival] = g.kit.actors;
  close(me.y, 0, "kill cam feet"); close(me.y + (me.eyeHeight ?? 1.62), g.f.pos.y, "kill cam eye");
  close(rival.y, 0, "rival feet"); assert.equal(rival.eyeHeight ?? 1.62, 1.62, "the rival stands");
  g.kit.ctx = { ...g.kit.ctx, world: { ...flat, heightAt: () => NaN } };
  close(g.kit.tabletMap({ x: 0, y: 0, z: 0 })({ x: 2, y: 0, z: 2 }).y, 0, "tablet map with no ground");
  /* a floor of blocks half a block over your feet: the body lies on it, not under it */
  put(g.kit.edits, 0, 0, 0); g.f.pos.y = 0.5 + g.f.player.eyeLift;
  g.kit.ctx = { ...g.kit.ctx, world: flat, eye: g.f.pos };
  assert.equal(g.kit.gun.wounds.bodyWorld().heightAt(0.5, 0.5), 1, "ground for a dragged body");
  g.kit.dispose();
});
test("crouched: the test hooks hand the kit your true feet", () => {
  const g = play(); g.run(0.6, "ShiftLeft");
  const hooks = flyHooks({ live: new Map([["a", { stage: { flyer: g.f, playKit: () => g.kit, rest: noop } }]]) });
  hooks.playUse("a"); close(g.kit.body.feet, 1, "playUse");
  g.kit.body = null; hooks.playAim("a", true); close(g.kit.body.feet, 1, "playAim");
});

/* ---- 4. spent cases lying still */
const v = (...a) => new THREE.Vector3(...a);
const toss = (c) => c.throw(v(0, 1, 0), v(), v(1, 2, 0), v(14, 20, 8));
test("a falling case answers busy, one lying still does not, and it wakes when the floor under it goes", () => {
  const c = new SpentCases(); let floor = 0, frames = 0;
  toss(c); assert.equal(c.step(1 / 60, () => floor, noop), true);
  while (c.step(1 / 60, () => floor, noop)) assert.ok(++frames < 150, "still busy after 2.5 s");
  assert.ok(frames > 30, `at rest after ${frames} frames`); assert.equal(c.count, 1);
  const was = [...c.mesh.instanceMatrix.array.slice(0, 16)];
  assert.equal(c.step(0.1, () => floor, noop), false); assert.deepEqual([...c.mesh.instanceMatrix.array.slice(0, 16)], was, "a slow frame does not make it hop");
  floor = -1; assert.equal(c.step(1 / 60, () => floor, noop), true, "it falls into the hole");
  c.dispose();
});
test("cases lying still are counted while nothing is drawn, and go on time with one wake", () => {
  const c = new SpentCases(); let t = 0;
  const dt = 1 / 60, turn = () => { t += dt; return c.rest(dt); };
  toss(c); do turn(); while (c.step(dt, () => 0, noop));
  while (!turn()) assert.ok(t < 7, "never due");
  assert.ok(Math.abs(t - 6) < 0.05, `due after ${t.toFixed(2)} s`); assert.equal(c.count, 1);
  assert.equal(c.step(dt, () => 0, noop), false); assert.equal(c.count, 0); assert.equal(turn(), false, "no more wakes");
  /* a second shot while the first lies there: each keeps its own six seconds */
  toss(c); while (c.step(dt, () => 0, noop)); for (let i = 0; i < 120; i++) c.rest(dt);
  toss(c); for (let i = 0; i < 180; i++) c.step(dt, () => 0, noop);
  assert.equal(c.count, 1, "the first went, the second is there"); c.dispose();
});
test("the Flyer's turns wake the view once for them, and only while the gun is out", () => {
  const g = play(); let woke = 0; g.f.wake = () => woke++;
  const gun = { due: false, asked: 0, casesDue(dt) { this.asked += dt; return this.due; } };
  g.kit.gun = gun; g.run(0.5); assert.equal(woke, 0); close(gun.asked, 0.5, "time told");
  gun.due = true; g.run(1 / 60); assert.equal(woke, 1);
  const kit = new PlayKit(); toss(kit.gun.cases); while (kit.gun.cases.step(1 / 60, () => 0, noop));
  kit.gun.shown = false; assert.equal(kit.gun.casesDue(10), false); kit.gun.shown = true; assert.equal(kit.gun.casesDue(10), true);
  kit.dispose();
});
