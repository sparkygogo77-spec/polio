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

const { labHost } = await import("../src/features/models/stage/labride.ts");
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");
const { flowSteps } = await import("../src/features/zombies/flow.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { EditedGround } = await import("../src/features/zombies/standing.ts");
const { NightPack, NIGHT_MOB_SPAWN_EGGS: EGGS } = await import("../src/features/play/nightMobs.ts");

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

/* ---- 2. what else asks where you are */
const flat = { solid: (_x, y) => y < 0, heightAt: () => 0, waterAt: () => null, blockAt: () => "stone" };
/** A hill five high with a tunnel J dug into it from the east; its floor steps up one block at x = 3. You are at its west end.
 *  `bend`: at x = 5 it turns off to the south instead. */
function tunnel(bend = false) {
  const edits = new BlockEdits(), inHill = (x, z) => Math.max(Math.abs(x - 0.5), Math.abs(z - 0.5)) < 6.5;
  for (let x = 0; x <= (bend ? 5 : 6); x++) for (const y of x < 3 ? [0, 1, 2] : [1, 2]) edits.broken.add(`${x},${y},0`);
  if (bend) for (let z = 1; z <= 6; z++) for (const y of [1, 2]) edits.broken.add(`5,${y},${z}`);
  return { edits, world: { ...flat, solid: (x, y, z) => y < 0 || (y < 5 && inHill(x, z)), heightAt: (x, z) => (inHill(x, z) ? 5 : 0) } };
}
function zombies({ f, cam }, { edits = new BlockEdits(), world = flat } = {}) {
  return new ZombieMode({ scene: new THREE.Scene(), camera: cam, flyer: f, renderer: { domElement: ear }, controls: { target: new THREE.Vector3(9, 9, 9) }, gen: { waterAt: () => null }, shakeAmp: 0,
    groundAt: (x, z) => world.heightAt(x, z), oneWorld: () => world, playKit: () => ({ edits }) });
}
for (const [how, lift] of Object.entries(WAYS)) {
  test(`${how}: the lab is handed your true feet`, () => {
    const { f } = you([3, 2, 4], lift), pos = labHost.call({ flyer: f }).player.pos;
    assert.deepEqual(pos, [3, 2, 4]);
  });
  test(`${how}: zombies look for you at your feet, in first and in third person`, () => {
    const g = you([3, 2, 4], lift), mode = zombies(g);
    assert.deepEqual(mode.playerAt().toArray(), [3, 2, 4]);
    g.cam.position.add(new THREE.Vector3(0.6, 0.5, 4));
    assert.deepEqual(mode.playerAt().toArray(), [3, 2, 4], "the camera is behind you, you are not");
    mode.dispose();
  });
  test(`${how} in a dug tunnel with a step in it: zombies find the way in`, () => {
    const t = tunnel(), mode = zombies(you([0.5, 0, 0.5], lift), t);
    assert.ok(flowSteps(mode.makeFlow(mode.playerAt()), 9.5, 0.5) > 0);
    mode.dispose();
  });
  test(`${how} behind a wall one block high: what a zombie can reach is still judged from your own eye`, () => {
    const { edits } = { edits: new BlockEdits() }, g = you([0.5, 0, 0.5], lift);
    edits.own.set("1,0,0", { x: 1, y: 0, z: 0, kind: "stone", colour: "#888", placed: true });
    const mode = zombies(g, { edits });
    assert.equal(mode.sees({ p: new THREE.Vector3(2.4, 0, 0.5) }, mode.playerAt()), how === "standing");
    mode.dispose();
  });
}
test("no player in the sandbox: zombies still go for the villager, else what the view looks at", () => {
  const g = you([3, 2, 4]); g.f.on = false;
  const mode = zombies(g);
  assert.deepEqual(mode.playerAt().toArray(), [9, 9, 9]);
  mode.stage.world = { person: { position: new THREE.Vector3(1, 0, 1) } };
  assert.deepEqual(mode.playerAt().toArray(), [1, 0, 1]);
  mode.dispose();
});

/** Night mobs with your eye `lift` over feet at `feet`; the kit tells the pack that lift. */
function night(lift, { world = flat, edits, feet = 0 } = {}) {
  const pack = new NightPack(), ctx = { dt: 1 / 60, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), world, eye: new THREE.Vector3(0.5, feet + lift, 0.5) };
  if (lift !== EYE) pack.eyeLift = lift; // standing: not told, so 1.62
  if (edits) { pack.edited = new EditedGround(); pack.edited.look(world, edits); pack.solid = pack.edited.solid; }
  pack.spawn(ctx, [EGGS.find((e) => e.name === "Zombie")]);
  return { pack, ctx, p: pack.targets[0].root.position };
}
for (const [how, lift] of Object.entries(WAYS)) {
  test(`${how} in a cave whose floor is one block up round you: a night mob comes up inside it, not on its roof`, () => {
    const pool = (x, z) => Math.hypot(x - 0.5, z - 0.5) < 3;
    const cave = { ...flat, solid: (x, y, z) => y < 0 || (y < 1 && !pool(x, z)) || (y >= 5 && y < 7), heightAt: () => 7 };
    assert.equal(night(lift, { world: cave }).p.y, 1);
  });
  test(`${how}: a night mob on a ledge 1.25 over you reaches you, one two blocks up does not`, () => {
    for (const [high, hits] of [[1.25, 1], [2, 0]]) {
      const world = { ...flat, heightAt: (x) => (x > 1 ? high : 0), solid: (x, y) => y < (x > 1 ? high : 0) }, n = night(lift, { world });
      n.p.set(1.2, high, 0.5);
      assert.equal(n.pack.step(n.ctx).length, hits, `${high} up`);
      n.pack.dispose();
    }
  });
  test(`${how} in a dug tunnel with a step and a bend in it: a night mob finds the way round and reaches you`, () => {
    const n = night(lift, tunnel(true)); n.p.set(5.5, 1, 4.5);
    let swipes = 0;
    for (let i = 0; i < 60 * 25; i++) swipes += n.pack.step(n.ctx).length;
    assert.ok(swipes > 0 && n.p.x < 3, `${swipes} swipes, it is at ${n.p.toArray()}`);
    n.pack.dispose();
  });
}
