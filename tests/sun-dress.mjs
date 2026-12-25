/**
 * LIVE-19: the one sun (engine/sun.ts) without a browser: who casts, how that is measured and counted, and a sun straight overhead.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/sun-dress.mjs
 *
 * Covers: src/features/models/engine/sun.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { Sun } from "../src/features/models/engine/sun.ts";

const mesh = (size = 1, mat = {}) => new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial(mat));
const group = (...parts) => new THREE.Group().add(...parts);
const at = (o, x, y = 0, z = 0) => { o.position.set(x, y, z); return o; };

test("each part is measured by its own shape's box: one walk of the tree, however deep it hangs", () => {
  const N = 60, root = new THREE.Group(), parts = [];
  for (let i = 0, on = root; i < N; i++, on = parts.at(-1)) { const m = at(mesh(), 0.5); on.add(m); parts.push(m); }
  const P = THREE.Box3.prototype, G = THREE.BufferGeometry.prototype, was = [P.setFromObject, P.expandByObject, G.computeBoundingBox], n = { set: 0, walk: 0 }, boxed = new Set();
  P.setFromObject = function (...a) { n.set++; return was[0].apply(this, a); };
  P.expandByObject = function (...a) { n.walk++; return was[1].apply(this, a); };
  G.computeBoundingBox = function () { boxed.add(this); return was[2].call(this); };
  try { new Sun().dress(root); } finally { [P.setFromObject, P.expandByObject, G.computeBoundingBox] = was; }
  assert.equal(n.set, 1, "the whole, once; never again for a part");
  assert.equal(n.walk, N + 1, "each node visited once");
  assert.ok(parts.every((m) => boxed.has(m.geometry)));
});

test("a sky, a glow and a see-through part do not cast; a body that carries its limbs does", () => {
  const sky = mesh(50), body = mesh(1), limb = at(mesh(0.5), 20, 20, 20), far = at(mesh(0.5), -20, -20, -20);
  const glow = mesh(1, { emissive: 0xffffff, emissiveIntensity: 2 }), glass = mesh(1, { transparent: true });
  body.add(limb, far);
  const sun = new Sun(); sun.stale = false;
  sun.dress(group(sky, body, glow, glass));
  assert.deepEqual([sky, body, limb, far, glow, glass].map((m) => m.castShadow), [false, true, true, true, false, false]);
  assert.deepEqual([sky, body, glow].map((m) => m.receiveShadow), [true, true, false]);
  assert.equal(sun.stale, true, "the shadows are drawn again");
  /* the body with its limbs is as big as the whole here: only its own box tells it from a shell */
  const alone = mesh(1); alone.add(at(mesh(0.5), 5, 5, 5));
  new Sun().dress(alone);
  assert.equal(alone.castShadow, true);
});

test("the box is taken where the part stands, scaled and moved with its parents", () => {
  const dome = mesh(1), big = group(dome); big.scale.setScalar(40);
  const thing = mesh(1);
  new Sun().dress(group(big, thing));
  assert.deepEqual([dome.castShadow, thing.castShadow], [false, true]);
});

test("instanced parts are measured over all their copies", () => {
  const copies = (size, places) => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial(), places.length);
    places.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p))); return m;
  };
  const shell = copies(1, [[-20, -20, -20], [20, 20, 20]]), cluster = copies(1, [[0, 0, 0], [2, 0, 0]]), plain = mesh(1);
  new Sun().dress(group(shell, cluster, plain));
  assert.deepEqual([shell.castShadow, cluster.castShadow, plain.castShadow], [false, true, true]);
});

test("a guest dressed after the scene adds to the casters, and takes only its own away", () => {
  const sun = new Sun(), scene = new THREE.Scene(); sun.addTo(scene);
  const main = group(at(mesh(), 0), at(mesh(), 3), at(mesh(), 6)), guest = group(at(mesh(), 0), at(mesh(), 3), mesh(1, { transparent: true }));
  scene.add(main); sun.dress(main);
  assert.equal(sun.casting, 3);
  scene.add(guest); sun.dress(guest);
  assert.equal(sun.casting, 5);
  assert.equal(sun.stats().casting, 5);
  sun.dress(guest);
  assert.equal(sun.casting, 5, "dressed again, not counted twice");
  guest.removeFromParent();
  assert.equal(sun.casting, 3);
});

const three = () => group(at(mesh(), 0), at(mesh(), 3), at(mesh(), 6)), two = () => group(at(mesh(), 0), at(mesh(), 3), mesh(1, { transparent: true }));

test("things dressed before they stand in a scene add up, each part once", () => {
  for (const placed of [false, true]) {
    const sun = new Sun(), a = three(), b = two();
    if (placed) sun.addTo(new THREE.Scene());
    assert.equal(sun.casting, 0);
    sun.dress(a); assert.equal(sun.casting, 3);
    sun.dress(b); assert.equal(sun.casting, 5); assert.equal(sun.stats().casting, 5);
    sun.dress(a); sun.dress(b); assert.equal(sun.casting, 5, "dressed again, not counted twice");
    a.children[0].castShadow = false; assert.equal(sun.casting, 4, "as they are now, not as they were dressed");
  }
});

test("a thing dressed first and put in the scene later is counted once, and gone when it leaves", () => {
  const sun = new Sun(), scene = new THREE.Scene(), a = three(), b = two(); sun.addTo(scene);
  sun.dress(a); sun.dress(b);
  scene.add(new THREE.Group().add(a)); // some way down, not straight on the scene
  assert.equal(sun.casting, 5);
  sun.dress(a); assert.equal(sun.casting, 5);
  scene.add(b); assert.equal(sun.casting, 5);
  a.removeFromParent(); assert.equal(sun.casting, 2);
  b.removeFromParent(); assert.equal(sun.casting, 0);
});

test("dressed in a scene the sun comes to afterwards: counted once before and after", () => {
  const sun = new Sun(), scene = new THREE.Scene(), a = three(); scene.add(a);
  sun.dress(a); assert.equal(sun.casting, 3);
  sun.addTo(scene); assert.equal(sun.casting, 3);
  a.removeFromParent(); assert.equal(sun.casting, 0);
});

test("a part dressed by itself and with what it hangs on is counted once, whichever came first", () => {
  for (const partFirst of [true, false]) {
    const sun = new Sun(), whole = three(), part = at(two(), 9); whole.add(part);
    for (const o of partFirst ? [part, whole] : [whole, part]) sun.dress(o);
    assert.equal(sun.casting, 5);
    part.removeFromParent(); assert.equal(sun.casting, 5, "apart, both still count");
  }
});

test("nothing is held on to: not once it has stood in a drawn scene, nor after the sun is freed", () => {
  const sun = new Sun(), scene = new THREE.Scene(), a = three(); sun.addTo(scene);
  sun.dress(a); assert.equal(sun.loose.size, 1);
  scene.add(a);
  sun.frame({ shadowMap: {} }, new THREE.PerspectiveCamera());
  assert.equal(sun.loose.size, 0, "a drawn frame lets go, with nobody asking for the count");
  a.removeFromParent(); assert.equal(sun.casting, 0);
  for (let i = 0; i < 20; i++) { const g = two(); scene.add(g); sun.dress(g); g.removeFromParent(); }
  assert.equal(sun.loose.size, 0, "guests that come and go leave nothing");
  sun.dress(a); sun.dispose();
  assert.deepEqual([sun.loose.size, sun.casting, scene.children.length], [0, 0, 0]);
});

test("the sun goes to another scene: nothing dressed for the last one is counted there, before any frame", () => {
  const add = (sun, scene) => sun.addTo(scene), byHand = (sun, scene) => scene.add(sun.light);
  for (const move of [add, byHand]) {
    /* put in scene A after it was dressed; never put anywhere; and in A from the start */
    for (const where of ["later", "never", "first"]) {
      const sun = new Sun(), A = new THREE.Scene(), B = new THREE.Scene(), a = three(); sun.addTo(A);
      if (where === "first") A.add(a);
      sun.dress(a);
      if (where === "later") A.add(a);
      move(sun, B);
      assert.equal(sun.casting, 0, `${where}: the empty scene has no casters`); assert.equal(sun.stats().casting, 0); assert.equal(sun.loose.size, 0);
      B.add(a); assert.equal(sun.casting, 3, `${where}: counted once it comes along`);
      sun.addTo(A); assert.equal(sun.casting, 0, "and back");
    }
    const sun = new Sun(), a = three(), b = two(), B = new THREE.Scene(); sun.addTo(new THREE.Scene());
    sun.dress(a); move(sun, B); sun.dress(b);
    assert.equal(sun.casting, 2, "what is dressed straight after the move still counts");
    sun.addTo(B); assert.equal(sun.casting, 2, "added to the same scene again, nothing is lost");
  }
});

test("dressed in scene A before the sun stands anywhere, then the sun goes to B: not counted; with no scene, it still is", () => {
  const sun = new Sun(), A = new THREE.Scene(), a = three(), b = two(); A.add(a);
  sun.dress(a); sun.dress(b); assert.equal(sun.casting, 5);
  sun.addTo(new THREE.Scene()); assert.equal(sun.casting, 2);
});

test("a freed sun put to use again starts from nothing", () => {
  const sun = new Sun(), a = three(), b = two(); sun.addTo(new THREE.Scene()); sun.dress(a); sun.dispose();
  assert.equal(sun.casting, 0); sun.dress(b); sun.addTo(new THREE.Scene()); assert.equal(sun.casting, 2);
});

test("straight overhead, underfoot and either side of it: sideways and up stay whole, square to the light", () => {
  const near = (v, to, what) => assert.ok(Math.abs(v - to) < 1e-9, `${what}: ${v}`);
  for (const dir of [[0, 1, 0], [0, -1, 0], [1e-6, 1, 0], [0.13, 0.99, 0], [0.15, 0.98, 0], [30, 60, 20], [1, 0, 0]]) {
    const sun = new Sun(); sun.aim(new THREE.Vector3(...dir), new THREE.Color(1, 1, 1));
    const { right, upv, dir: d } = sun;
    near(right.length(), 1, `${dir} sideways`); near(upv.length(), 1, `${dir} up`);
    near(right.dot(d), 0, `${dir} sideways to light`); near(upv.dot(d), 0, `${dir} up to light`); near(right.dot(upv), 0, `${dir} sideways to up`);
  }
});

test("at noon the shadow box still follows what is looked at", () => {
  const sun = new Sun(); sun.aim(new THREE.Vector3(0, 1, 0), new THREE.Color(1, 1, 1));
  sun.fit(new THREE.Vector3(0, 0, 0), 5, 10); sun.stale = false;
  sun.fit(new THREE.Vector3(7, 0, -4), 5, 10);
  assert.equal(sun.stale, true);
  assert.ok(sun.light.target.position.distanceTo(new THREE.Vector3(7, 0, -4)) < 0.01, sun.light.target.position.toArray().join());
});
