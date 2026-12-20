// Covers: src/features/world/world.ts, src/features/models/genWorld.ts, src/features/models/placeWorld.ts, src/features/models/float/oneFocus.ts, src/features/models/float/RateDrawer.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/water-spawn-rating.mjs
import "./lib/node-ts.mjs";
import assert from "node:assert/strict";
import { Matrix4 } from "three";

const { genWorld, nearestRoom } = await import("../src/features/world/world.ts");
const { GenWorld } = await import("../src/features/models/genWorld.ts");
const { PlaceWorld } = await import("../src/features/models/placeWorld.ts");

function checkSpawn(w, [x, z]) {
  const base = { x, y: w.heightAt(x, z), z };
  const water = w.waterAt(x, z);
  const where = JSON.stringify({ kind: w.kind, seed: w.seed, base, water });
  assert.equal(water, null, where);
  assert.ok(base.y > water + 0.5, where);
  assert.equal(w.solid(x, base.y - 1, z), true, where);
  assert.equal(w.solid(x, base.y, z), false, where);
  assert.equal(w.solid(x, base.y + 1, z), false, where);
}

for (const seed of [0, 1, 3, 5, 6, 10, 13, 17, 42, 77, 4242, 999999999]) {
  const land = genWorld("land", seed), sea = genWorld("sea", seed);
  // setWorld uses these fixed anchors directly, without calling nearestDry.
  for (const at of [[0, 0], [2.6, -1.4], [3, 3], [4, 4]]) checkSpawn(land, at);
  for (const w of [land, sea]) {
    for (const at of [[0, 0], [0, 50], [-600.2, -99.5], [8, 8]]) checkSpawn(w, w.nearestDry(...at));
    checkSpawn(w, nearestRoom(w, 0, 0, 1, { reach: 100 }));
    const [x, z] = w.nearestWater(0, 0, 2);
    assert.ok(w.waterAt(x, z) - w.heightAt(x, z) >= 2);
  }
  const preview = new GenWorld("land", seed, true);
  const [i, k] = preview.nearestDry(8, 8);
  checkSpawn(preview.world, [i + 0.5, k + 0.5]);
  preview.dispose();
}
console.log("ok  dry land, sea shore, fixed anchors, walker and held preview across 12 seeds");

// Inspect actual instance positions, including every surface in a formerly flooded start chunk.
function checkMeshes(drawer, x0, z0, width, depth) {
  const w = drawer.world, matrix = new Matrix4(), tops = new Map(), waters = new Map();
  drawer.group.traverse(mesh => {
    if (!mesh.isInstancedMesh || !/_(blocks|grass|water|logs|leaves)$/.test(mesh.name)) return;
    for (let n = 0; n < mesh.count; n++) {
      mesh.getMatrixAt(n, matrix);
      if (!matrix.elements[0]) continue;
      const [x, y, z] = matrix.elements.slice(12, 15), key = x + "," + z;
      const h = w.heightAt(x, z);
      if (mesh.name.endsWith("_water")) {
        assert.equal(waters.has(key), false);
        assert.ok(y > h && Math.abs(y - w.waterAt(x, z)) < 1e-6);
        waters.set(key, y);
      } else if (/_(logs|leaves)$/.test(mesh.name)) {
        if (w.canStand(x, z)) assert.ok(y < h || y >= h + 2);
      } else {
        assert.equal(w.solid(x, y, z), true);
        tops.set(key, Math.max(tops.get(key) ?? -Infinity, y + 0.5));
      }
    }
  });
  for (let x = x0 + 0.5; x < x0 + width; x++) for (let z = z0 + 0.5; z < z0 + depth; z++) {
    const key = x + "," + z, h = w.heightAt(x, z), t = w.waterAt(x, z);
    if (w.blockAt(x, h, z) === "oak_log") {
      // The trunk hides the underlying block's face and blocks the landing.
      assert.equal(w.solid(x, h, z), true);
      assert.equal(w.canStand(x, z), false);
      continue;
    }
    assert.equal(tops.get(key), h, key);
    assert.equal(w.solid(x, h - 0.001, z), true);
    assert.equal(w.solid(x, h, z), false);
    assert.equal(waters.has(key), t !== null);
    if (t !== null && w.kind !== "place") {
      assert.equal(w.fillAt(x, t - 0.001, z), "water");
      assert.equal(w.fillAt(x, t, z), "air");
    }
  }
  assert.ok(waters.size > 0);
}
for (const [ground, x, z] of [["land", 0, 0], ["land", -32, 32], ["sea", 32, 0]]) {
  const drawer = new GenWorld(ground, 77);
  drawer.radius = 0;
  drawer.follow(x, z);
  checkMeshes(drawer, x, z, 32, 32);
  drawer.dispose();
}

// A rectangular place with kelp at the surface, a dry cell under a trunk,
// and either one walkable edge cell or no island anywhere.
for (const flooded of [false, true]) {
  const w = 11, d = 7, layer = w * d;
  const cells = new Uint16Array(layer * 4);
  cells.fill(1, 0, layer);
  cells.fill(2, layer, layer * 2);
  cells[layer + 1] = 3;
  if (!flooded) {
    cells[layer + 38] = 4;
    cells[layer + w - 1] = 0;
  }
  const drawer = new PlaceWorld({ id: "shore", w, d, h: 4, sea: 10, y0: 10, cells,
    palette: ["air", "stone", "water", "kelp", "oak_log"] });
  const at = drawer.nearestDry(-300, 0);
  checkSpawn(drawer.world, at);
  if (!flooded) assert.deepEqual(at, [5.5, -2.5]);
  checkMeshes(drawer, -5, -3, w, d);
  drawer.dispose();
}
console.log("ok  rendered terrain, collision, fractional water, wet plants and fully flooded places");

globalThis.window = globalThis;
globalThis.fetch = () => Promise.reject(new Error("offline"));
const { viewModel, removeFloating } = await import("../src/features/models/float/store.ts");
const { useSandbox } = await import("../src/features/creatures/sandbox.ts");
const { bindStage } = await import("../src/features/tune/stageSettings.ts");
const { targetName, takeKey, joinWorld, focusActor, selection } = await import("../src/features/models/float/oneFocus.ts");
const name = "astra96_godzilla_furnace", url = "/models/" + name + ".glb";
assert.equal(targetName(name + " sandbox sandbox"), name);
assert.equal(takeKey(name + " Sandbox sandbox sandbox san "), "take:" + name);
assert.equal(targetName("my sandbox rifle"), "my sandbox rifle");
const view = viewModel({ name: name + " sandbox sandbox", url }, null);
useSandbox.getState().bind(view, url, name);
const spider = joinWorld({ name: "spider_orb", url: "/models/spider_orb.glb" });
const gun = { name: "astra96_gun_olympia_laurel", url: "/models/astra96_gun_olympia_laurel.glb" };
const id = joinWorld({ name: gun.name + " sandbox sandbox", url: gun.url });
assert.equal(useSandbox.getState().selected, spider);
assert.equal(selection().rateTarget, id);
assert.equal(selection().focus.name, gun.name);
assert.equal(selection().actors[0].name, name);
focusActor("main");
const hotbar = { held: { kind: "gun", url: gun.url, label: "Olympia" } };
const flyer = { on: true, play: true };
const unbind = bindStage(() => ({ src: url, flyer, playKit: () => ({ hotbar }) }));
assert.equal(selection().rateTarget, id);
hotbar.held = { kind: "gun", url: "/models/gun1911b_A.glb", label: "1911" };
assert.equal(selection().focus.name, "gun1911b_A");
assert.equal(selection().rateTarget, "held");
flyer.play = false;
assert.equal(selection().focus.name, name);
unbind();
removeFloating(view);
console.log("ok  normalized rating keys, guest focus, held gun, hotbar swaps and exit from Play");
