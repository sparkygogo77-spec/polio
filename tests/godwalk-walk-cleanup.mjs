/**
 * LIVE-35: Godzilla's walk (creatures/godwalk/walk.ts) lets go of the stage when it closes, tilts what he crushes from its
 * own tilt and not from the last frame's, and measures the others' speed by the time that really passed.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/godwalk-walk-cleanup.mjs
 *
 * Covers: src/features/creatures/godwalk/walk.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

const page = new Map();
globalThis.window = Object.assign(globalThis.window ?? {}, {
  addEventListener: (k, f) => page.set(k, (page.get(k) ?? new Set()).add(f)),
  removeEventListener: (k, f) => page.get(k)?.delete(f),
});
const W = await import("../src/features/creatures/godwalk/walk.ts");
const { crushPose, WAYS } = await import("../src/features/creatures/godwalk/crush.ts");
const { preyFieldOf } = await import("../src/features/creatures/prey.ts");
const { Scorch } = await import("../src/features/creatures/godwalk/scorch.ts");
const { PlaceWorld } = await import("../src/features/models/placeWorld.ts");

const near = (a, b, why = "", e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${why} ${a} is not ${b}`);
const guest = (id, name, x, z, radius) => ({ id, name, url: "", item: false, base: new THREE.Vector3(x, 0, z), radius, size: 1, heading: 0, root: new THREE.Group(), status: { dead: false, hp: 10 }, state: "rest" });
function stage(...guests) {
  const listeners = new Set();
  return {
    listeners, guests, scene: new THREE.Scene(), world: null, root: null, life: null, gen: null, sized: 1, dirty: false,
    controls: { addEventListener: (k, f) => { assert.equal(k, "start"); listeners.add(f); }, removeEventListener: (k, f) => { if (k === "start") listeners.delete(f); } },
    renderer: { domElement: {} }, groundAt: () => 0, fightEvent() {}, mainIsItem: () => true,
  };
}
const FT = 1 / 60, forget = () => {};
const step = (st, n = 1, dt = FT) => { for (let i = 0; i < n; i++) W.stepGod(st, dt, forget); };
/** A villager under his foot: `prey` is one of the land's animals, whose shape nothing else poses here. */
function crushing(kind, tilt = 0, prey = true) {
  const god = guest("god", "Godzilla", 0, 0, 20), st = stage(god), mesh = new THREE.Group();
  mesh.rotation.z = tilt; mesh.scale.set(2, 3, 4);
  const p = { id: "p", kind, mesh, radius: 0.5, dead: false, hp: 5, goal: null, get at() { return mesh.position; } };
  if (prey) preyFieldOf(st.scene).list.push(p);
  const walk = (dt = FT) => { god.base.x += 2 * dt; step(st, 1, dt); };
  for (let i = 0; i < 30 && !p.dead; i++) walk();
  assert.equal(p.dead, true, "he stepped on it");
  return { st, god, mesh, p, walk };
}
const way = "crumple", KIND = "villager";

test("closing takes every listener off, and opening again adds just one", () => {
  const st = stage(guest("god", "Godzilla", 0, 0, 20));
  for (let i = 0; i < 3; i++) {
    step(st, 3);
    assert.equal(st.listeners.size, 1); assert.equal(page.get("keydown").size, 1); assert.equal(page.get("pointermove").size, 1);
    W.freeGod(st); W.freeGod(st);
    assert.equal(st.listeners.size, 0); assert.equal(page.get("keydown").size, 0); assert.equal(page.get("pointermove").size, 0);
    assert.equal(st.scene.getObjectByName("godwalk"), undefined);
    assert.equal(W.godState(st), null);
  }
});

test("closing in the middle of a crush gives the body its size and tilt back", () => {
  const { st, mesh, walk } = crushing(KIND, 0.2);
  for (let i = 0; i < 32; i++) walk();
  assert.ok(mesh.scale.y < 2.5 && Math.abs(mesh.rotation.z - 0.2) > 0.05, "it is folded and tilted now");
  W.freeGod(st);
  assert.deepEqual(mesh.scale.toArray(), [2, 3, 4]);
  near(mesh.rotation.z, 0.2);
});

test("a crushed body's tilt follows the pose, at any frame rate, and ends at its own", () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
    const { st, mesh, walk } = crushing(KIND, 0.2);
    let most = 0;
    for (let i = 0; i < 2 / dt; i++) {
      walk(dt);
      const t = mesh.rotation.z - 0.2; most = Math.max(most, Math.abs(t));
      assert.ok(Math.abs(t) <= 0.25 + 1e-9, `tilt ${t}`);
    }
    assert.ok(most > 0.2, "it does tilt");
    near(mesh.rotation.z, 0.2);
    W.freeGod(st);
  }
  assert.equal(crushPose(way, WAYS[way].takes).roll, 0);
});

test("a body whose own step poses it each frame keeps that pose, plus the tilt", () => {
  const { st, mesh, walk } = crushing(KIND);
  const up = new THREE.Vector3(0, 1, 0), alone = new THREE.Group();
  let tilted = 0;
  /* turning past a quarter turn flips the stored z between 0 and half a turn; falling over tips it a quarter turn */
  for (let i = 0; i < 90; i++) {
    const q = new THREE.Quaternion().setFromAxisAngle(up, 1.2 + i * 0.02).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), i / 90));
    alone.quaternion.copy(q); mesh.quaternion.copy(q); walk();
    const off = mesh.quaternion.angleTo(alone.quaternion); tilted = Math.max(tilted, off);
    assert.ok(off <= 0.25 + 1e-6, `frame ${i}: ${off} off its own pose`);
  }
  assert.ok(tilted > 0.2);
  W.freeGod(st);
});

test("bad frame times change nothing", () => {
  const { st, mesh, walk } = crushing(KIND, 0.1);
  for (let i = 0; i < 20; i++) walk();
  const was = [JSON.stringify(W.godState(st)), ...mesh.scale.toArray(), mesh.rotation.z];
  for (const bad of [NaN, Infinity, -Infinity, -1, 0, undefined]) { W.stepGod(st, bad, forget); assert.deepEqual([JSON.stringify(W.godState(st)), ...mesh.scale.toArray(), mesh.rotation.z], was, `dt ${bad}`); }
  walk();
  assert.ok(mesh.scale.toArray().every(Number.isFinite));
  W.freeGod(st);
});

test("another giant's speed is right at any frame rate, and after he has stood still", (t) => {
  const hits = [];
  t.mock.method(Scorch.prototype, "heat", () => {}); t.mock.method(Scorch.prototype, "step", () => {});
  t.mock.method(Scorch.prototype, "smash", (x, _z, _r, dir, speed) => { hits.push({ x, dir, speed }); return 0; });
  const gen = Object.assign(Object.create(PlaceWorld.prototype), { place: { w: 16, d: 16, ox: 0, oz: 0 } });
  for (const dt of [1 / 10, 1 / 20, 1 / 60, 1 / 144]) {
    const god = guest("god", "Godzilla", 0, 0, 20), rex = guest("rex", "T-rex", 500, 0, 6), st = stage(god, rex);
    st.gen = gen; hits.length = 0;
    /* he stands while the other walks, then both walk */
    for (let i = 0; i < 3 / dt; i++) { rex.base.x += 6 * dt; step(st, 1, dt); }
    assert.equal(hits.length, 0);
    for (let i = 0; i < 3 / dt; i++) { rex.base.x += 6 * dt; god.base.x += 2 * dt; step(st, 1, dt); }
    const his = hits.filter((h) => h.x > 400);
    assert.ok(his.length > 5);
    for (const h of his) { near(h.speed, 6, `at ${Math.round(1 / dt)} frames a second`, 1e-6); near(h.dir[0], 1, "way", 1e-6); near(h.dir[1], 0, "way", 1e-6); }
    W.freeGod(st);
  }
});
