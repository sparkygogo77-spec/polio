// No server. node --experimental-transform-types --import ./tests/lib/ts-resolve.mjs tests/explosion-shrapnel.mjs
// Covers: src/features/play/kit.ts, src/features/play/recoilAndPellets.ts
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { PerspectiveCamera, Vector3 } from "three";
import { craterPlan } from "../src/features/play/craterSim.ts";
import { simulateShot } from "../src/features/play/recoilAndPellets.ts";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/")) spec += ".js";
  return next(spec, ctx);
} });
const { computeCraterShrapnel, CraterEdits, PlayKit } = await import("../src/features/play/kit.ts");
const blast = computeCraterShrapnel(5, 3, 441);
assert.deepEqual(blast, computeCraterShrapnel(5, 3, 441));
assert.notDeepEqual(blast.rays, computeCraterShrapnel(5, 3, 442).rays);
assert.equal(blast.rays.length, 18);
const { hits } = simulateShot("frag", 5, 441);
let previous = Infinity;
for (const [i, { vx, vy, vz }] of blast.rays.entries()) {
  const { x, y } = hits[i];
  assert.ok(vy > 0 && vx*x + vz*y > 0 && Math.abs(vx*y - vz*x) < 1e-8);
  const speed = Math.hypot(vx, vy, vz);
  assert.ok(speed < previous);
  previous = speed;
}
let total = 0;
for (let seed = 0; seed < 1000; seed++) {
  const { chips } = computeCraterShrapnel(5, 3, seed);
  assert.equal(new Set(chips.map(({x,z}) => x + "," + z)).size, chips.length);
  for (const { x, z } of chips) assert.ok(Math.hypot(x,z) >= 5 && Math.hypot(x,z) < 6.5);
  total += chips.length;
}
assert.ok(Math.abs(total / 18000 - .1) < .001);

// Exercise the actual crater and block undo paths without constructing hands or a renderer.
const edits = new CraterEdits();
const world = { heightAt: () => 1, solid: (_, y) => y < 1, blockAt: () => "stone" };
const ctx = { world, camera: new PerspectiveCamera(), eye: new Vector3() };
const at = [0,0,0];
const options = { radius: 5, depth: 3, layers: true, rim: true, debris: 0 };
const drop = () => PlayKit.prototype.crater.call({ edits, ctx, aim: { at } }, options);
const { cells } = craterPlan(at, options);
const { chips } = computeCraterShrapnel(5, 3, 0);
assert.ok(chips.length);
assert.equal(drop(), cells.length + chips.length);
for (const cell of cells) assert.equal(edits.solid(world, ...cell), false);
for (const { x,z } of chips) {
  assert.equal(edits.solid(world,x,0,z), false);
  assert.equal(edits.solid(world,x,-1,z), true);
}
edits.step(.05, ctx.eye, world);
const burst = edits.group.children.find(m => m.isInstancedMesh && m.count === 18);
assert.ok(burst);
edits.resetTerrain();
assert.equal(burst.parent, null);
for (const { x,z } of chips) assert.equal(edits.solid(world,x,0,z), true);
world.solid = () => false;
assert.equal(drop(), 0);
edits.dispose();
console.log("ok  18 seeded frag rays, speed falloff, 10% rim damage, live carve and reset");
