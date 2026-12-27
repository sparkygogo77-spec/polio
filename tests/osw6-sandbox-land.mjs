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
