// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw6-sandbox-land.mjs
// Covers: src/features/models/stage/zombies.ts, src/features/play/nightMobs.ts, src/features/zombies/standing.ts, src/features/zombies/flow.ts, src/features/play/modHubPresets.ts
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
const noop = () => {}, listeners = { addEventListener: noop, removeEventListener: noop };
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: { getItem: () => null, setItem: noop, removeItem: noop } });
globalThis.requestAnimationFrame = noop;
const { NightPack, NIGHT_MOB_SPAWN_EGGS: EGGS } = await import("../src/features/play/nightMobs.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { EditedGround } = await import("../src/features/zombies/standing.ts");
const { flowSteps } = await import("../src/features/zombies/flow.ts");
const H = await import("../src/features/play/modHubPresets.ts");
const { Place } = await import("../src/features/creatures/place.ts");
const { placeWorld } = await import("../src/features/world/world.ts");
globalThis.window = listeners;
globalThis.document = { ...listeners, createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => noop }) }) };
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");

const flat = { solid: (_x, y) => y < 0, heightAt: () => 0, waterAt: () => null, blockAt: () => "stone" };
const preset = (id) => { const file = H.buildPresetPlace(id); return placeWorld(new Place(file, file.cells), file.seed ?? 0); };
const put = (edits, x, y, z) => edits.own.set(`${x},${y},${z}`, { x, y, z, kind: "stone", colour: "#888", placed: true });

/* ---- 1. zombies turned on while you already stand on the cave's ledge */
/** The mode turned on with you at `at`, so its first look is from there. */
function turnOn(world, at, edits = new BlockEdits()) {
  const stage = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: listeners }, controls: { target: new THREE.Vector3(...at) }, gen: { waterAt: () => null }, shakeAmp: 0,
    groundAt: (x, z) => world.heightAt(x, z), oneWorld: () => world, playKit: () => ({ edits }) };
  return new ZombieMode(stage);
}
const cave = preset("hostile_cave_arena");
for (const at of [[-30.5, 0, 0.5], [-29.5, 0, 2.5], [-28.5, 0, 0.5]]) test(`first look from the ledge at ${at}: they come up inside the cave and walk to you`, () => {
  const mode = turnOn(cave, at), way = mode.makeFlow(new THREE.Vector3(...at));
  assert.ok(mode.spawners.length >= 2, `${mode.spawners.length} spots`);
  for (const s of mode.spawners) { assert.ok(s.y < 4, `on the roof at ${s.y}`); assert.ok(flowSteps(way, s.x, s.z) > 0, "it can walk to you"); }
  let near = Infinity, hp = 100;
  for (let i = 0; i < 1600 && !(near < 2 && hp < 100); i++) {
    mode.step(0.05); hp = Math.min(hp, mode.player.hp);
    for (const z of mode.zs) if (z.alive && Math.abs(z.p.y - at[1]) < 1.1) near = Math.min(near, Math.hypot(z.p.x - at[0], z.p.z - at[2]));
  }
  assert.ok(near < 2 && hp < 100, `nearest ${near}, health ${hp}`);
  mode.dispose();
});
test("the ledge with the tunnel walled up by J: the inside can't be walked to, so it is outside", () => {
  const edits = new BlockEdits();
  for (let z = -3; z <= 3; z++) for (let y = 0; y < 5; y++) put(edits, -26, y, z);
  const mode = turnOn(cave, [-30.5, 0, 0.5], edits); assert.equal(mode.roofed, false); mode.dispose();
});
/** A flat world with solid cells where `at(x, y, z)` names a block. */
const built = (at) => ({ waterAt: () => null, solid: (x, y, z) => y < 0 || !!at(Math.floor(x), Math.floor(y), Math.floor(z)), blockAt: (x, y, z) => at(Math.floor(x), Math.floor(y), Math.floor(z)) ?? "stone",
  heightAt: (x, z) => { for (let y = 12; y > 0; y--) if (at(Math.floor(x), y - 1, Math.floor(z))) return y; return 0; } });
const house = (half) => (x, y, z) => { const r = Math.max(Math.abs(x), Math.abs(z)); return r > half || y < 0 || y > 4 ? null : y === 4 ? "oak_planks" : r === half && !(x === half && z === 0 && y < 2) ? "stone" : null; };
test("beside a tree, a house and an overhang is still outside: the same open ring as before", () => {
  const tree = (x, y, z) => (x === 0 && z === 0 && y >= 0 && y < 5 ? "oak_log" : Math.max(Math.abs(x), Math.abs(z)) <= 3 && (y === 5 || y === 6) ? "oak_leaves" : null);
  const overhang = (x, y, z) => (Math.abs(z) <= 4 && ((x === -4 && y >= 0 && y < 5) || (x >= -4 && x <= 2 && y === 5)) ? "stone" : null);
  for (const [name, at, x] of [["tree", tree, 4.5], ["house", house(4), 6.5], ["big house", house(7), 9.5], ["overhang", overhang, 4.5]]) {
    const mode = turnOn(built(at), [x, 0, 0.5]);
    assert.equal(mode.roofed, false, name); assert.equal(mode.spawners.length, 6, name);
    for (const s of mode.spawners) assert.ok(Math.hypot(s.x - x, s.z - 0.5) > 19, `${name}: out at the edge`);
    mode.dispose();
  }
  const edits = new BlockEdits(), at = house(4);
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) for (let y = 0; y < 5; y++) if (at(x, y, z)) put(edits, x, y, z);
  const mode = turnOn(flat, [6.5, 0, 0.5], edits); assert.equal(mode.roofed, false, "a house of J's own blocks"); mode.dispose();
});
test("a big cave's mouth in a hillside counts as the cave", () => {
  const hill = (x, y, z) => (x > 0 || x < -30 || Math.abs(z) > 14 || y < 0 || y > 8 ? null : y >= 5 || x < -28 || Math.abs(z) > 12 || (x === 0 && Math.abs(z) > 1) ? "stone" : null);
  const mode = turnOn(built(hill), [3.5, 0, 0.5]);
  assert.equal(mode.roofed, true); assert.ok(mode.spawners.some((s) => s.x < 0)); mode.dispose();
});

/* ---- 2. night mobs look for the way in */
/** J's room: 5 by 5 outside, three high, with a lid. `door`: a doorway two high on the far (west) side. */
function room(edits, door) {
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
    put(edits, x, 3, z);
    if (Math.max(Math.abs(x), Math.abs(z)) === 2) for (let y = 0; y < 3; y++) if (!(door && x === -2 && z === 0 && y < 2)) put(edits, x, y, z);
  }
}
/** `count` night zombies set down in rows on the east side, as Play steps them; `look` reads J's blocks again. */
function pack(edits, count = 1, world = flat, eye = [0.5, 1.62, 0.5]) {
  const night = new NightPack(), ctx = { dt: 1 / 60, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), world, eye: new THREE.Vector3(...eye) };
  const look = () => { (night.edited ??= new EditedGround()).look(world, edits); night.solid = night.edited.solid; };
  look(); night.spawn(ctx, Array(count).fill(EGGS.find((e) => e.name === "Zombie")));
  night.targets.forEach((m, i) => m.root.position.set(6.5 + Math.floor(i / 5) * 1.2, 0, -1.9 + (i % 5) * 1.2));
  const run = (seconds, each = noop) => { let swipes = 0; for (let i = 0; i < seconds * 60; i++) { swipes += night.step(ctx).length; each(i); } return swipes; };
  return { night, ctx, look, run, at: () => night.targets.map((m) => m.root.position) };
}
const within = (p) => p.x > -1 && p.x < 2 && p.z > -1 && p.z < 2;
test("a sealed room: no night mob gets in or hits you, and they wait at the wall without jitter", () => {
  for (const corners of [true, false]) for (const count of [1, 8]) {
    const edits = new BlockEdits(); room(edits, false);
    if (!corners) for (const x of [-2, 2]) for (const z of [-2, 2]) for (let y = 0; y < 3; y++) edits.own.delete(`${x},${y},${z}`);
    const p = pack(edits, count); let got = 0;
    const swipes = p.run(40, () => { got += p.at().filter(within).length; });
    assert.deepEqual([got, swipes], [0, 0]);
    assert.ok(Math.min(...p.at().map((q) => Math.hypot(q.x - 0.5, q.z - 0.5))) < 4, "they came up to it");
    const was = p.at().map((q) => q.clone()); let moved = 0;
    p.run(5, () => { p.at().forEach((q, i) => { moved = Math.max(moved, q.distanceTo(was[i])); }); });
    assert.ok(moved < 0.05, `${count} waiting: moved ${moved}`);
    p.night.dispose();
  }
});
test("a doorway on the far side: they walk round and come in through it", () => {
  const edits = new BlockEdits(); room(edits, true);
  const p = pack(edits, 3); let by = false, high = 0;
  const swipes = p.run(60, () => { for (const q of p.at()) { high = Math.max(high, q.y); if (Math.floor(q.x) === -2 && Math.floor(q.z) === 0) by = true; } });
  assert.ok(by, "through the doorway"); assert.ok(swipes > 0 && p.at().some(within)); assert.equal(high, 0, "never over the wall");
  p.night.dispose();
});
test("you stand against the wall with a mob right behind it: it still goes round to the door", () => {
  const edits = new BlockEdits(); room(edits, true);
  const p = pack(edits, 1, flat, [1.7, 1.62, 0.5]); p.at()[0].set(3.2, 0, 0.5);
  assert.ok(p.run(40) > 0); assert.ok(within(p.at()[0])); p.night.dispose();
});
test("the wall opened later: the ones waiting find it", () => {
  const edits = new BlockEdits(); room(edits, false);
  const p = pack(edits, 2); assert.equal(p.run(30), 0);
  for (const y of [0, 1]) edits.own.delete(`-2,${y},0`);
  p.look(); assert.ok(p.run(40) > 0); assert.ok(p.at().some(within)); p.night.dispose();
});
test("20 mobs: at most one search a frame and two a second for them all, none at all in the open", () => {
  for (const door of [false, true]) {
    const edits = new BlockEdits(); room(edits, door);
    const p = pack(edits, 20); let was = 0, most = 0, slow = 0, t = performance.now();
    p.run(30, () => { most = Math.max(most, p.night.searches - was); was = p.night.searches; const n = performance.now(); slow = Math.max(slow, n - t); t = n; });
    assert.equal(most, 1); assert.ok(p.night.searches <= 61, `${p.night.searches} searches in 30 s`);
    console.log(`# 20 mobs, door ${door}: ${p.night.searches} searches in 30 s, slowest frame ${slow.toFixed(1)} ms`);
    p.night.dispose();
  }
  const p = pack(new BlockEdits(), 20); p.run(10); assert.equal(p.night.searches, 0); p.night.dispose();
});
test("in the cave with nothing built, a night mob still comes from the hall to the ledge", () => {
  const p = pack(new BlockEdits(), 1, cave, [-30.5, 1.62, 0.5]); p.at()[0].set(-12.5, 0, 7.5);
  assert.ok(p.run(90) > 0, `stopped at ${p.at()[0].toArray()}`); p.night.dispose();
});
test("and down the ramp to you in the lower room", () => {
  const p = pack(new BlockEdits(), 1, cave, [25.5, -3.38, 17.5]); p.at()[0].set(8.5, 0, 12.5);
  assert.ok(p.run(90) > 0, `stopped at ${p.at()[0].toArray()}`); p.night.dispose();
});
