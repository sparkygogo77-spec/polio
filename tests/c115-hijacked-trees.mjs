// Covers: src/features/models/genWorld.ts, src/features/models/stage/places.ts, src/features/world/world.ts, src/features/sandrounds/scene.ts
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";

// Use real terrain, stage placement and Three meshes without booting Builder.
const hooks = registerHooks({
  load(url, context, next) {
    if (url.endsWith(".json")) return { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true };
    if (!url.endsWith(".ts")) return next(url, context);
    const source = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    return { format: "module", source, shortCircuit: true };
  },
  resolve(name, context, next) {
    // Unused UI dependencies pull in the editor store and React components.
    if (["../light/lab", "../light/gallery", "./anvil", "@/features/agents/coordpanel/files/data"].includes(name))
      return next("data:text/javascript,export const labOf=null,galleryOf=null,makePerson=null,useModelList=null,readModelList=null", context);
    if (name.startsWith("@/")) return next(new URL("../src/" + name.slice(2) + (name.endsWith(".json") ? "" : ".ts"), import.meta.url).href, context);
    if (name.startsWith(".") && !/\.\w+$/.test(name)) return next(name + ".ts", context);
    return next(name, context);
  },
});
assert.equal(typeof document, "undefined");
const { GenWorld } = await import("../src/features/models/genWorld.ts");
const { PlaceWorld } = await import("../src/features/models/placeWorld.ts");
const { syncVessels } = await import("../src/features/models/stage/places.ts");
const { worldTrees } = await import("../src/features/world/world.ts");
const { arenaOf, arenaPlace, isSeaVessel, whereOf, ringR, VESSEL_MARGIN } = await import("../src/features/sandrounds/scene.ts");
hooks.deregister();

const url = "/api/model?path=maps%2Farch_hijacked_helium_r1.glb";
assert.ok(isSeaVessel(url));
assert.equal(whereOf([{ name: "Map", url }]), "place");
assert.ok(!isSeaVessel("forest.glb"));
const arena = arenaOf(url);
for (const count of [1, 6]) {
  const f = arenaPlace(arena, count, 11);
  assert.ok(Math.min(f.w, f.d) / 2 >= ringR(arena, count) + arena.reach + VESSEL_MARGIN);
  const forbidden = f.palette.map(s => /log|leaves|tree|grass/.test(s));
  const sea = f.sea - f.y0;
  const water = f.palette.indexOf("minecraft:water"), air = f.palette.indexOf("minecraft:air");
  for (let q = 0; q < f.cells.length; q++) {
    const j = Math.floor(q / (f.w * f.d)), id = f.cells[q];
    if (forbidden[id] || (j > sea - 10 && id !== (j > sea ? air : water))) {
      assert.fail("Unexpected " + f.palette[id] + " at basin cell " + q);
    }
  }
  console.log("Clear basin", f.w, "x", f.d, "including edge chunks");
}

const gen = new GenWorld("land", 5);
gen.radius = 2;
gen.follow(0, 0);
const forest = [];
for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) forest.push(...worldTrees("land", x, z, 5));
function drawn() {
  const cells = [], m = new THREE.Matrix4();
  gen.group.traverse(o => {
    if (o.name !== "gen_logs" && o.name !== "gen_leaves") return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      cells.push(m.elements.slice(12, 15).map(v => v - 0.5).join(","));
    }
  });
  return cells.sort();
}
const expected = trees => trees.flatMap(t => [...t.logs, ...t.leaves].map(cell => cell.join(","))).sort();
assert.ok(forest.length > 2);
assert.deepEqual(drawn(), expected(forest));
const t = forest[0];
assert.equal(gen.world.canStand(t.x, t.z), false);
for (const x of [t.x, t.x + 2]) {
  // A one-cell slice through the trunk, then through only the outer canopy.
  gen.setClearZones([{ minX: x, maxX: x + 1, minZ: t.z, maxZ: t.z + 1 }]);
  const kept = forest.filter(tree => ![...tree.logs, ...tree.leaves].some(([i,,k]) => i === x && k === t.z));
  assert.ok(kept.length && !kept.includes(t));
  assert.deepEqual(drawn(), expected(kept));
  assert.equal(gen.world.canStand(t.x, t.z), true);
  gen.follow(512, 512, true);
  gen.follow(0, 0, true);
  assert.deepEqual(drawn(), expected(kept));
  gen.setClearZones([]);
  assert.deepEqual(drawn(), expected(forest));
}
const hull = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 4));
hull.position.set(t.x + 0.5, 10, t.z + 0.5);
const stage = { gen, root: hull, src: url, guests: [], sun: {} };
syncVessels(stage);
assert.equal(gen.world.canStand(t.x, t.z), true);
const built = gen.stats().built;
syncVessels(stage);
assert.equal(gen.stats().built, built);
stage.root = null;
stage.guests = [{ root: hull, url }];
syncVessels(stage);
assert.equal(gen.world.canStand(t.x, t.z), true);
hull.position.set(0, 0, 0);
syncVessels(stage);
assert.equal(gen.world.canStand(t.x, t.z), false);
gen.dispose();

const cells = new Uint16Array(32 * 32 * 3);
cells[16 * 32 + 16] = cells[16 * 32 + 31] = 1;
cells[1024 + 16 * 32 + 16] = 2;
const place = stage.gen = new PlaceWorld({ id: "woods", w: 32, d: 32, h: 3, y0: 0, sea: 0,
  palette: ["minecraft:air", "minecraft:oak_log", "minecraft:oak_leaves"], cells });
function visibleTreeBlocks() {
  let count = 0;
  const m = new THREE.Matrix4();
  place.group.traverse(o => {
    if (o.name !== "place_logs" && o.name !== "place_leaves") return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      if (m.determinant()) count++;
    }
  });
  return count;
}
assert.equal(visibleTreeBlocks(), 3);
syncVessels(stage);
assert.equal(visibleTreeBlocks(), 1);
assert.equal(place.world.fillAt(0, 0, 0), "air");
assert.equal(place.world.fillAt(0, 1, 0), "air");
assert.equal(place.world.fillAt(15, 0, 0), "solid");
assert.equal(cells[16 * 32 + 16], 1);
stage.guests = [];
syncVessels(stage);
assert.equal(visibleTreeBlocks(), 3);
assert.equal(place.world.fillAt(0, 0, 0), "solid");
assert.equal(place.world.fillAt(0, 1, 0), "leaves");
place.dispose();
console.log("Trunks, canopy, streaming, distant trees and restoration passed");
