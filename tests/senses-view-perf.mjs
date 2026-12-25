/**
 * LIVE-22: the drawn senses (sensesView.ts) leave nothing behind when creatures go, share their shapes, never say a cone
 * is cut by "not a number", and keep every handle and field where it was.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/senses-view-perf.mjs
 *
 * Covers: src/features/creatures/sensesView.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { SenseView, cutShare } from "../src/features/creatures/sensesView.ts";

/** Every shape freed, and how often. */
const freed = new Map(), was = THREE.BufferGeometry.prototype.dispose;
THREE.BufferGeometry.prototype.dispose = function () { freed.set(this, (freed.get(this) ?? 0) + 1); return was.call(this); };

const dom = () => { const on = new Set(); return { on, addEventListener: (n) => on.add(n), removeEventListener: (n) => on.delete(n), getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) }; };
function view() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100), el = dom();
  camera.position.set(3, 4, 12); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  return { scene, camera, el, v: new SenseView(scene, camera, el, { enabled: true }, () => {}) };
}
const shape = (x = 0, dir = [0, 0, 1]) => ({ eyes: [{ at: [x + 0.2, 1.5, 0], dir }, { at: [x - 0.2, 1.5, 0], dir }], ear: [x, 1.6, 0], feet: [x, 0, 0], tipAt: [x, 1, 0.5], headY: 1.5 });
const senses = (over = {}) => ({ half: 50, see: 8, hear: 5, feel: 3, reach: 0.4, ...over });
/** Every shape in the scene now, by the name of what wears it. */
const worn = (scene) => { const all = new Map(); scene.traverse((o) => { if (o.isMesh) { const k = o.name === "edge" ? `${o.parent.name}/edge` : o.name; if (!all.has(k)) all.set(k, new Set()); all.get(k).add(o.geometry); } }); return all; };
const wall = { solid: (x, y, z) => z > 3 && z < 4 }, open = { solid: () => false };
const near = (a, b, what) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 1e-9, `${what}: ${a} is not ${b}`));

test("20 creatures drawn and dropped: one wire for all, every shape of their own freed once", () => {
  const { v, scene, el } = view(), before = new Set(), halves = [40, 50, 60, 70];
  for (let i = 0; i < 20; i++) for (let f = 0; f < 4; f++) { v.draw(`c${i}`, shape(i * 3), senses({ half: halves[(i >> 1) % 4] }), 6, 3, i % 2 ? wall : open); worn(scene).forEach((s) => s.forEach((g) => before.add(g))); }
  const now = worn(scene), wires = new Set([...now.get("sim_hear/edge"), ...now.get("sim_heard/edge")]);
  assert.equal(wires.size, 1, "40 wire spheres, one shape");
  assert.equal(now.get("sim_hear").size, 1);
  const round = [...before].filter((g) => g.type === "LatheGeometry"), cut = [...before].filter((g) => g.type === "BufferGeometry");
  assert.equal(round.length, 4, "one round cone for each width");
  assert.equal(cut.length, 20, "two cut cones for each of the ten that look at the wall");
  freed.clear();
  v.keep(new Set(["c0"]));
  assert.deepEqual(v.ids(), ["c0"]);
  const kept = [...worn(scene).get("sim_cone_0")][0];
  assert.ok(round.includes(kept) && !freed.has(kept), "the one still drawn keeps its cone");
  v.dispose();
  for (const g of [...round, ...cut]) assert.equal(freed.get(g), 1, `${g.type} freed ${freed.get(g)} times`);
  assert.equal(freed.size, 4 + 40, "four widths and two cut cones a creature, worn or not; nothing shared by all");
  for (const g of wires) assert.equal(freed.has(g), false);
  assert.equal(scene.children.length, 0);
  assert.equal(el.on.size, 0);
});

test("a cone two views draw with is freed with the last of them, then made again when asked", () => {
  const a = view(), b = view();
  a.v.draw("x", shape(), senses(), 6, 3); b.v.draw("x", shape(), senses(), 6, 3);
  const cone = [...worn(a.scene).get("sim_cone_0")][0];
  assert.equal([...worn(b.scene).get("sim_cone_0")][0], cone);
  freed.clear();
  a.v.dispose(); assert.equal(freed.has(cone), false);
  b.v.dispose(); assert.equal(freed.get(cone), 1);
  const c = view(); c.v.draw("x", shape(), senses(), 6, 3);
  const fresh = [...worn(c.scene).get("sim_cone_0")][0];
  assert.notEqual(fresh, cone); assert.equal(freed.has(fresh), false);
  c.v.dispose();
});

test("dragging the width through every degree keeps one round cone", () => {
  const { v, scene } = view(); freed.clear();
  for (let half = 10; half <= 170; half++) {
    v.draw("x", shape(), senses({ half }), 6, 3);
    const g = [...worn(scene).get("sim_cone_0"), ...worn(scene).get("sim_cone_1"), ...worn(scene).get("sim_cone_0/edge")];
    assert.equal(new Set(g).size, 1); assert.equal(freed.has(g[0]), false, "what is drawn is never a freed one");
  }
  assert.equal(freed.size, 160);
  v.dispose(); assert.equal([...freed.keys()].filter((g) => g.type === "LatheGeometry").length, 161);
});

test("each eye by itself: one cut, the other round, and a new width while cut", () => {
  const { v, scene } = view(), s = shape(); s.eyes[1].dir = [0, 0, -1];
  const cone = (i) => scene.getObjectByName(`sim_cone_${i}`);
  v.draw("x", s, senses(), 6, 3, wall);
  assert.equal(cone(0).geometry.type, "BufferGeometry"); assert.equal(cone(1).geometry.type, "LatheGeometry");
  const [left, right] = v.cut("x"); assert.ok(left > 0 && left <= 1); assert.equal(right, 0);
  const cut = cone(0).geometry, old = cone(1).geometry; freed.clear();
  v.draw("x", s, senses({ half: 30 }), 6, 3, wall);
  assert.equal(cone(0).geometry, cut); assert.notEqual(cone(1).geometry, old); assert.equal(freed.get(old), 1);
  v.draw("x", s, senses({ half: 30 }), 6, 3, null);
  assert.equal(cone(0).geometry, cone(1).geometry, "nothing in the way: both the new round one");
  assert.equal(cone(0).children[0].geometry, cone(0).geometry);
  v.dispose();
});

test("the cut is always a number from 0 to 1", () => {
  assert.equal(cutShare([], 8), 0);
  assert.equal(cutShare([8, 8, 8, 2], 8), 0.25);
  assert.equal(cutShare([1, 1], 8), 1);
  const { v } = view();
  for (const see of [0, 0.01, 8]) for (const b of [null, open, wall]) for (let f = 0; f < 3; f++) {
    v.draw("x", shape(), senses({ see }), 6, 3, b);
    for (const c of [...v.cut("x"), ...v.fields().filter((x) => x.type === "sight").map((x) => x.cut)]) assert.ok(c >= 0 && c <= 1, `${c}`);
  }
  v.dispose();
});

test("handles and fields are where they were, and are the caller's own", () => {
  const { v, scene, camera } = view(), s = senses();
  for (const dir of [[0, 0, 1], [0.6, 0.1, -2], [0, 1, 0]]) {
    const sh = shape(2, dir); v.draw("x", sh, s, 6, 3);
    /* the sums as they were written before */
    const V = (a) => new THREE.Vector3(...a), d = V(dir).normalize(), side = new THREE.Vector3().crossVectors(V([0, 1, 0]), d).normalize();
    const rim = d.clone().applyAxisAngle(side.lengthSq() > 1e-6 ? side : V([1, 0, 0]), -(s.half * Math.PI) / 180), right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    const want = { see: V(sh.eyes[0].at).addScaledVector(d, s.see), width: V(sh.eyes[0].at).addScaledVector(rim, s.see), hear: V(sh.ear).addScaledVector(right, s.hear), reach: V(sh.tipAt).addScaledVector(right, s.reach) };
    const got = v.handleAt("x");
    assert.deepEqual(Object.keys(got), ["see", "width", "hear", "reach"]);
    for (const k of Object.keys(want)) { near(got[k], want[k].toArray(), k); near(scene.getObjectByName(`sim_handle_${k}`).position.toArray(), got[k], `${k} drawn`); }
    near(V([0, 1, 0]).applyQuaternion(scene.getObjectByName("sim_cone_0").quaternion).toArray(), d.toArray(), "cone");
  }
  const a = v.handleAt("x"), kept = structuredClone(a);
  v.draw("y", shape(9), senses({ see: 3 }), 6, 3); v.handleAt("y");
  assert.deepEqual(a, kept);
  assert.equal(v.handleAt("nobody"), null);
  const f = v.fields().filter((x) => x.owner === "x");
  assert.deepEqual(f.map((x) => x.id), ["x:sight:0", "x:sight:1", "x:hearing", "x:heard", "x:feel", "x:reach"]);
  assert.deepEqual(f[0], { id: "x:sight:0", type: "sight", owner: "x", origin: [2.2, 1.5, 0], size: 8, dir: [0, 1, 0], angle: 50, cut: 0 });
  assert.deepEqual(f.slice(2).map((x) => x.size), [5, 6, 3, 0.4]);
  v.dispose();
});

test("drawing again keeps the same meshes, shapes and materials", () => {
  const { v, scene } = view(); v.draw("x", shape(), senses(), 6, 3, wall);
  const all = () => { const o = []; scene.traverse((m) => o.push(m, m.geometry, m.material)); return o; }, one = all();
  for (let i = 1; i < 30; i++) v.draw("x", shape(i), senses(), 6, 3, wall);
  all().forEach((o, i) => assert.equal(o, one[i]));
  v.dispose();
});
