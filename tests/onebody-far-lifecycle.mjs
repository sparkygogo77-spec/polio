/**
 * LIVE-36: a creature drawn as one body (creatures/oneBody.ts) keeps its far twin when the body is made again or the
 * creature steps out and back, lets go of its own body, and stays whole when the view has no real angle or height.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/onebody-far-lifecycle.mjs
 *
 * Covers: src/features/creatures/oneBody.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { OneBody, drawAsOne, farOfScene, lookOf, retireFar, shownAs } from "../src/features/creatures/oneBody.ts";

/* the clock is the test's: a new look must stay 800 ms before the body is made again */
let now = 1000;
performance.now = () => now;

function box() {
  const g = new THREE.BufferGeometry(), c = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]];
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(c.flat()), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(c.flatMap(() => [0, 1, 0])), 3));
  g.setIndex([0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3]);
  return g;
}
function creature() {
  const scene = new THREE.Scene(), root = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: 0x336633 });
  const parts = Array.from({ length: 10 }, (_, i) => { const m = new THREE.Mesh(box(), skin); m.name = `part_${i}`; m.position.x = i; root.add(m); return m; });
  scene.add(root);
  const geometry = box();
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(16), 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(16).map((_, i) => (i % 4 ? 0 : 255)), 4, true));
  const map = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1), material = new THREE.MeshStandardMaterial({ map });
  const far = { geometry, material, names: ["part_0"], cell: 0.1, looks: new Map([[skin, lookOf(skin)]]) };
  farOfScene.set(root, far);
  const freed = { geometry: 0, material: 0, map: 0 };
  for (const [k, x] of Object.entries({ geometry, material, map })) x.addEventListener("dispose", () => freed[k]++);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000); camera.position.set(0, 0, 400);
  const frame = (roots = [root], high = 720) => drawAsOne(scene, roots, camera, high, () => {});
  const bodies = () => scene.children.filter((o) => o.name === "__one-body");
  const near = () => bodies().find((o) => o.geometry !== geometry), twin = () => bodies().find((o) => o.geometry === geometry);
  return { scene, root, parts, skin, far, freed, camera, frame, bodies, near, twin };
}
/** Counts what is let go of a body: its faces and its skeleton. */
function watch(body) {
  const n = { geometry: 0, skeleton: 0 }, was = body.skeleton.dispose;
  body.geometry.addEventListener("dispose", () => n.geometry++);
  body.skeleton.dispose = function () { n.skeleton++; return was.call(this); };
  return n;
}
const NONE = { geometry: 0, material: 0, map: 0 }, ONCE = { geometry: 1, material: 1, map: 1 };

test("made again after a recolour: the far twin is kept, the old body let go of once", () => {
  const c = creature(); c.frame(); assert.equal(shownAs(c.scene)[0].shown, "far");
  const old = c.near(), oldTwin = c.twin(), n = watch(old), t = watch(oldTwin);
  c.parts[3].material = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  for (let i = 0; i < 25; i++) c.frame();
  assert.equal(c.near(), old, "not before the look has stayed"); now += 900; c.frame();
  assert.notEqual(c.near(), old, "made again"); assert.equal(c.bodies().length, 2, "the old ones are out of the scene");
  assert.deepEqual(n, { geometry: 1, skeleton: 1 }); assert.equal(t.skeleton, 1);
  assert.deepEqual(c.freed, NONE); assert.equal(c.twin().geometry, c.far.geometry); assert.equal(c.twin().material, c.far.material);
  assert.equal(shownAs(c.scene)[0].shown, "far", "and it still draws the twin");
});

test("out of the roots and back: the far twin is kept, the parts get their own layers back", () => {
  const c = creature(), layers = c.parts.map((p) => p.layers); c.frame(); const n = watch(c.near());
  assert.notEqual(c.parts[0].layers, layers[0]); c.frame([]);
  assert.equal(c.bodies().length, 0); assert.deepEqual(n, { geometry: 1, skeleton: 1 }); assert.deepEqual(c.freed, NONE);
  c.parts.forEach((p, i) => assert.equal(p.layers, layers[i])); c.frame();
  assert.equal(shownAs(c.scene)[0].shown, "far"); assert.deepEqual(c.freed, NONE);
});

test("one of two leaves: the other keeps its body", () => {
  const c = creature(), d = creature(); c.scene.add(d.root); c.frame([c.root, d.root]);
  const [first, second] = c.bodies().filter((o) => o.geometry !== c.far.geometry && o.geometry !== d.far.geometry), a = watch(first), b = watch(second);
  c.frame([d.root]); assert.equal(shownAs(c.scene).length, 1); assert.deepEqual([a.geometry, b.geometry], [1, 0]); assert.ok(c.bodies().includes(second));
});

test("gone for good: the far twin is let go of once", () => {
  const c = creature(); c.frame(); c.frame([]); retireFar(c.root); retireFar(c.root);
  assert.deepEqual(c.freed, ONCE); assert.equal(farOfScene.has(c.root), false);
  const d = creature(), b = OneBody.of(d.root, d.far); b.dispose(true); assert.deepEqual(d.freed, ONCE);
  const e = creature(); OneBody.of(e.root, e.far).dispose(); assert.deepEqual(e.freed, NONE, "kept unless asked");
});

test("removed or swapped: the next frame lets go of its far twin once, and of no other", () => {
  const c = creature(), d = creature(); c.scene.add(d.root); c.frame([c.root, d.root]);
  c.root.removeFromParent(); c.frame([d.root]); c.frame([d.root]);
  assert.deepEqual(c.freed, ONCE); assert.equal(farOfScene.has(c.root), false);
  assert.deepEqual(d.freed, NONE); assert.equal(farOfScene.has(d.root), true);
});

test("no real angle or height: the full body, and no number that is not one", () => {
  const ready = OneBody.prototype.ready, seen = [];
  OneBody.prototype.ready = function (s, at, dots) { seen.push(dots); return ready.call(this, s, at, dots); };
  try {
    for (const [fov, high] of [[0, 720], [-10, 720], [NaN, 720], [Infinity, 720], [180, 720], [270, 720], [50, NaN], [50, Infinity], [50, 0], [50, -5]]) {
      const c = creature(); c.camera.fov = fov; seen.length = 0; c.frame([c.root], high);
      assert.deepEqual(seen, [0], `fov ${fov}, high ${high}`); assert.equal(shownAs(c.scene)[0].shown, "near", `fov ${fov}, high ${high}`);
      for (const b of c.bodies()) { const s = b.boundingSphere; if (b.visible) assert.ok([...s.center.toArray(), s.radius].every(Number.isFinite)); }
      c.camera.fov = 50; c.frame(); assert.equal(shownAs(c.scene)[0].shown, "far", "and right again after");
    }
    const c = creature(); seen.length = 0; c.frame(); assert.ok(Math.abs(seen[0] - 720 / (2 * Math.tan((25 * Math.PI) / 180))) < 1e-9, "a real view is measured as before");
  } finally { OneBody.prototype.ready = ready; }
});
