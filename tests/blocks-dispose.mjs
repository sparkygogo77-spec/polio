/**
 * LIVE-09: the block layer (play/blocks.ts) frees its crack, outline and loose drops when it closes, makes no colour for
 * blocks that are hidden or broken when it reads the world, and no vectors for a drop flying to you.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/blocks-dispose.mjs
 *
 * Covers: src/features/play/blocks.ts
 * Red on base: crack, outline and drop materials were never freed; a colour was made for every block read.
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { BlockEdits } from "../src/features/play/blocks.ts";

const EYE = new T.Vector3(4, 3, 4), HIDE = new T.Matrix4().makeScale(0, 0, 0);
const base = { solid: (x, y) => y < 1, blockAt: () => "stone", heightAt: () => 1 };
const freed = (o) => { const f = { n: 0 }; o.addEventListener("dispose", () => f.n++); return f; };
/** Counts the vectors cloned and the colours read while `f` runs. */
function count(f) {
  const n = { colours: 0, clones: 0 }, get = T.InstancedMesh.prototype.getColorAt, clone = T.Vector3.prototype.clone;
  T.InstancedMesh.prototype.getColorAt = function (...a) { n.colours++; return get.apply(this, a); }; T.Vector3.prototype.clone = function () { n.clones++; return clone.call(this); };
  try { f(); } finally { T.InstancedMesh.prototype.getColorAt = get; T.Vector3.prototype.clone = clone; } return n;
}
/** A piece of world: an 8 by 8 floor with its own colours, one block hidden, and three plants (one hidden). */
function world() {
  const root = new T.Group(), piece = new T.Group(), m = new T.Matrix4(), g = new T.BoxGeometry(), mat = new T.MeshBasicMaterial();
  const floor = new T.InstancedMesh(g, mat, 64), plants = new T.InstancedMesh(g, mat, 3); floor.name = "gen_blocks"; plants.name = "gen_plants"; piece.name = "gen_chunk_0_0";
  for (let i = 0; i < 64; i++) { floor.setMatrixAt(i, m.makeTranslation((i % 8) + 0.5, 0.5, (i >> 3) + 0.5)); floor.setColorAt(i, new T.Color(i / 64, 0.5, 0.25)); }
  for (let i = 0; i < 3; i++) { plants.setMatrixAt(i, m.makeTranslation(i + 1.5, 1, 1.5)); plants.setColorAt(i, new T.Color(0, i / 4, 0)); }
  floor.setMatrixAt(9, HIDE); plants.setMatrixAt(2, HIDE);
  piece.add(floor, plants); root.add(piece); return { root, floor, plants };
}

test("closing frees crack, outline and every drop, once", () => {
  const b = new BlockEdits(), w = world(), scene = new T.Scene().add(b.group); b.index(w.root, EYE);
  b.breakAt(base, [2, 0, 2]); b.breakAt(base, [3, 0, 3]); b.step(0.05, EYE, base);
  assert.equal(b.drops.length, 2);
  const meshes = [b.crack, b.outline, ...b.drops.map((d) => d.mesh)], all = meshes.flatMap((m) => [freed(m.geometry), freed(m.material)]), world0 = freed(w.floor.material), drops = meshes.slice(2);
  b.dispose();
  assert.deepEqual(all.map((f) => f.n), all.map(() => 1));
  assert.equal(b.drops.length, 0); assert.ok(drops.every((m) => !m.parent)); assert.equal(scene.children.length, 0);
  assert.equal(world0.n, 0); // the world's own is the world's
});
test("closing leaves the crack pictures, which every layer shares", () => {
  const b = new BlockEdits(), map = new T.Texture(), f = freed(map); b.crack.material.map = map; b.dispose(); assert.equal(f.n, 0);
});
test("closing with nothing broken, and a drop already picked up: no error, nothing freed twice", () => {
  new BlockEdits().dispose();
  const b = new BlockEdits(); b.breakAt(base, [2, 0, 2]); const f = freed(b.drops[0].mesh.material);
  for (let i = 0; i < 60; i++) b.step(0.05, EYE, base);
  assert.equal(b.drops.length, 0); assert.equal(f.n, 1); b.dispose(); assert.equal(f.n, 1);
});
test("reading the world: each block its own colour, none made for hidden or broken ones", () => {
  const b = new BlockEdits(), w = world(); b.broken.add("5,0,5"); b.broken.add("6,0,5");
  const n = count(() => b.index(w.root, EYE));
  assert.equal(n.colours, 64 - 1 - 2 + 2);
  assert.equal(b.drawn.size, 61); assert.ok(!b.drawn.has("5,0,5") && !b.drawn.has("1,0,1"));
  const m = new T.Matrix4(); w.floor.getMatrixAt(5 * 8 + 5, m); assert.equal(m.elements[0], 0); // hidden where it is drawn
  const c = (k) => b.drawn.get(k).colour; assert.ok(Math.abs(c("3,0,0").r - 3 / 64) < 1e-6); assert.ok(Math.abs(c("4,0,2").r - 20 / 64) < 1e-6); assert.equal(b.drawn.get("3,0,0").kind, "block");
  assert.deepEqual([...b.plants.keys()].sort(), ["1,1,1", "2,1,1"]); // the hidden one is not left standing at 0,0,0
});
test("a drop flies to just under your eyes, with no vector made", () => {
  const b = new BlockEdits(); b.breakAt(base, [2, 0, 2]); b.step(0, EYE, base); /* the uncovered blocks are drawn */ const d = b.drops[0]; d.t = 0.6; d.mesh.position.set(0, 2.1, 4);
  const n = count(() => b.step(0.05, EYE, base));
  assert.equal(n.clones, 0); assert.ok(d.mesh.position.distanceTo(new T.Vector3(0.45, 2.1, 4)) < 1e-9); assert.deepEqual(EYE.toArray(), [4, 3, 4]);
});
