// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw4-sandbox-truth.mjs
// Covers: src/features/zombies/standing.ts, src/features/models/stage/zombies.ts, src/features/play/nightMobs.ts, src/features/play/modPhysics.ts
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
const listeners = { addEventListener: noop, removeEventListener: noop };
globalThis.requestAnimationFrame = noop;

const { NightPack, NIGHT_MOB_SPAWN_EGGS: EGGS } = await import("../src/features/play/nightMobs.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { EditedGround, standingFloor } = await import("../src/features/zombies/standing.ts");
const { flowSteps } = await import("../src/features/zombies/flow.ts");
const H = await import("../src/features/play/modHubPresets.ts");
const { Place } = await import("../src/features/creatures/place.ts");
const { placeWorld } = await import("../src/features/world/world.ts");
globalThis.window = listeners;
globalThis.document = { createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => noop }) }) };
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");

/* ---- 1. blocks J places and digs */
const flat = { solid: (_x, y) => y < 0, heightAt: () => 0, waterAt: () => null, blockAt: () => "stone" };
function field({ edits = new BlockEdits(), kit = true, world = flat } = {}) {
  const stage = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: listeners }, controls: { target: new THREE.Vector3(0.5, 0, 0.5) }, gen: { waterAt: () => null }, shakeAmp: 0,
    groundAt: (x, z) => world.heightAt(x, z), oneWorld: () => world, playKit: () => (kit ? { edits } : null) };
  return { stage, edits, mode: new ZombieMode(stage) };
}
const put = (edits, x, y, z) => edits.own.set(`${x},${y},${z}`, { x, y, z, kind: "stone", colour: "#888", placed: true });
/** Walls three high round the player's 3 by 3 room, with a lid. `door`: a doorway two high on the east side. */
function box(edits, door = false) {
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
    put(edits, x, 3, z);
    if (Math.max(Math.abs(x), Math.abs(z)) === 2) for (let y = 0; y < 3; y++) if (!(door && x === 2 && z === 0 && y < 2)) put(edits, x, y, z);
  }
}
const inside = (z) => z.p.x > -1 && z.p.x < 2 && z.p.z > -1 && z.p.z < 2;
function play(mode, seconds) {
  let got = 0, hp = 100;
  for (let t = 0; t < seconds * 20; t++) {
    mode.step(0.05);
    got = Math.max(got, mode.zs.filter((z) => z.alive && inside(z)).length);
    hp = Math.min(hp, mode.player.hp);
  }
  return { got, hp, up: mode.zs.length, nearest: Math.min(...mode.zs.map((z) => Math.hypot(z.p.x - 0.5, z.p.z - 0.5))) };
}
test("sealed in placed blocks: nobody gets in and nobody hurts you through the wall", () => {
  const { mode, edits } = field(); box(edits);
  const r = play(mode, 90);
  assert.ok(r.up >= 6, `${r.up} came`); assert.ok(r.nearest < 6, `they came up to the wall (${r.nearest})`);
  assert.deepEqual([r.got, r.hp], [0, 100]);
  mode.dispose();
});
test("a sealed box with its corners left out is still sealed", () => {
  const { mode, edits } = field(); box(edits);
  for (const x of [-2, 2]) for (const z of [-2, 2]) for (let y = 0; y < 3; y++) edits.own.delete(`${x},${y},${z}`);
  const r = play(mode, 90); assert.deepEqual([r.got, r.hp], [0, 100]); mode.dispose();
});
test("a doorway dug in it: they come through and reach you", () => {
  const { mode, edits } = field(); box(edits, true);
  const r = play(mode, 90); assert.ok(r.got >= 1 && r.hp < 100, JSON.stringify(r)); mode.dispose();
});
test("a doorway dug into a hill of the world's own rock, and a pit too deep to climb down", () => {
  const hill = { ...flat, solid: (x, y, z) => y < 0 || (y < 5 && Math.max(Math.abs(x - 0.5), Math.abs(z - 0.5)) < 6.5), heightAt: (x, z) => (Math.max(Math.abs(x - 0.5), Math.abs(z - 0.5)) < 6.5 ? 5 : 0) };
  const edits = new BlockEdits();
  for (let x = 0; x <= 7; x++) for (const y of [0, 1]) edits.broken.add(`${x},${y},0`);
  const { mode } = field({ edits, world: hill });
  assert.equal(mode.ground(4.5, 0.5, 0), 0, "the tunnel's floor, not the hilltop");
  assert.ok(flowSteps(mode.makeFlow(new THREE.Vector3(0.5, 0, 0.5)), 12.5, 0.5) > 0);
  mode.dispose();
  const dug = (_x, y) => y < -6;
  assert.equal(standingFloor(dug, 0.5, 0.5, 0, 0), -6);
});
test("a step of one block is walked up, two is a wall, and a roof over a room is not its floor", () => {
  const stack = (...cells) => (_x, y) => y < 0 || cells.includes(Math.floor(y));
  assert.equal(standingFloor(stack(0), 0, 0, 0, 0), 1);
  assert.equal(standingFloor(stack(0, 1), 0, 0, 0, 0), 2);
  assert.equal(standingFloor(stack(2), 0, 0, 0, 0), 0);
  assert.equal(standingFloor(stack(1), 0, 0, 0, 0), 2, "one block of head room is not enough");
  assert.equal(standingFloor(stack(), 0, 0, 0, 0.06), 0.06, "a worn path keeps its height");
});
test("untouched outdoors: the same spots, floors and paths with a kit as without one", () => {
  const file = H.buildPresetPlace("nuketown_match"), world = placeWorld(new Place(file, file.cells), file.seed ?? 0);
  const a = field({ world }), b = field({ world, kit: false });
  assert.deepEqual(a.mode.spawners, b.mode.spawners);
  const me = a.mode.playerAt(), fa = a.mode.makeFlow(me), fb = b.mode.makeFlow(me);
  assert.deepEqual([fa.h, fa.dist], [fb.h, fb.dist]);
  for (let i = 0; i < fa.h.length; i += 11) if (!Number.isNaN(fa.h[i])) assert.equal(fa.h[i], Math.fround(world.heightAt(fa.x0 + i % fa.size + 0.5, fa.z0 + Math.floor(i / fa.size) + 0.5)));
  /* the cost of a path: untouched, then with a box round you */
  const cost = (f) => { const all = []; for (let i = 0; i < 15; i++) { const t = performance.now(); f.mode.lookRound(me); f.mode.makeFlow(me); all.push(performance.now() - t); } return all.sort((x, y) => x - y)[7]; };
  const plain = cost(b), kit = cost(a); box(a.edits); const built = cost(a);
  console.log(`# one path build: ${plain.toFixed(2)} ms without a kit, ${kit.toFixed(2)} ms with one, ${built.toFixed(2)} ms with a box built`);
  a.mode.dispose(); b.mode.dispose();
});
test("night mobs walk along a wall J built, not over it, and come through his doorway", () => {
  for (const door of [false, true]) {
    const edits = new BlockEdits(); box(edits, door);
    const pack = new NightPack(), scene = new THREE.Scene(), ctx = { dt: 0.05, scene, camera: new THREE.PerspectiveCamera(), world: flat, eye: new THREE.Vector3(0.5, 1.62, 0.5) };
    pack.edited = new EditedGround(); pack.edited.look(flat, edits); pack.solid = pack.edited.solid;
    pack.spawn(ctx, [EGGS.find((e) => e.name === "Zombie")]);
    const p = pack.targets[0].root.position; p.set(7.5, 0, 0.5);
    let swipes = 0, high = 0;
    for (let i = 0; i < 600; i++) { swipes += pack.step(ctx).length; high = Math.max(high, p.y); }
    assert.equal(high, 0); assert.equal(swipes > 0, door, `door ${door}: ${swipes} swipes`); assert.equal(p.x < 2.5, door);
    pack.dispose();
  }
});
