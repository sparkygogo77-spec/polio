/**
 * LIVE-38: what the mobs sense, drawn (smart/view.ts): the scent and the rain each run at their own pace, alone or
 * together; a bad frame time or a view with no angle breaks nothing; closed, it draws nothing any more.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/smart-view-lifecycle.mjs
 *
 * Covers: src/features/creatures/smart/view.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { SmartView } from "../src/features/creatures/smart/view.ts";

/* just enough of a page for the card */
const made = [];
const element = () => {
  const e = { dataset: {}, style: {}, children: [], offsetWidth: 100, offsetHeight: 40, append(...x) { e.children.push(...x); }, appendChild(x) { e.children.push(x); x.parent = e; }, replaceChildren(...x) { e.children = x; }, contains: () => true, remove() { if (e.parent) e.parent.children = e.parent.children.filter((x) => x !== e); e.parent = null; }, getBoundingClientRect: () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }) };
  made.push(e); return e;
};
globalThis.document = { createElement: element, elementFromPoint: () => null };

const mob = (id, x = 0, z = 0) => ({ id, seed: 3, scan: null, kind: { hunts: "none" }, b: { id, x, y: 0, z, r: 1, hp: 1, heading: 0.4, speed: 1 } });
function field(n = 2) {
  const f = { mobs: new Map(), land: { ground: () => 0, water: () => null, wind: [1, 0] }, sights: 0, cover: () => null, sightOf: () => (f.sights++, 6), beamOf: () => 9, fovOf: () => 1, loudOf: () => 4,
    report: (id) => ({ name: id, does: "walks", wants: "grass", senses: ["you"] }) };
  for (let i = 0; i < n; i++) f.mobs.set(`m${i}`, mob(`m${i}`, i * 4));
  return f;
}
function open() { const scene = new THREE.Scene(), host = element(), v = new SmartView(scene, host); return { scene, host, v, f: field(), eye: new THREE.Vector3(0, 5, 0) }; }
const named = (scene, name) => scene.children.find((o) => o.name === name);
/** Where everything of that name is drawn now. */
const drawn = (scene, name) => { const o = named(scene, name); return Array.from(o.geometry.getAttribute("position").array).slice(0, o.geometry.drawRange.count === Infinity ? undefined : o.geometry.drawRange.count * 3); };
const FRAMES = 30, DT = 1 / 60;

test("scent and rain run at the same pace together as each alone", () => {
  const scent = open(), rain = open(), both = open(), still = open();
  still.v.senses(still.f, 0); still.v.rain(true, 0, still.eye, still.f.land);
  for (let i = 0; i < FRAMES; i++) {
    scent.v.senses(scent.f, DT); rain.v.rain(true, DT, rain.eye, rain.f.land);
    both.v.senses(both.f, DT); both.v.rain(true, DT, both.eye, both.f.land);
  }
  assert.ok(drawn(both.scene, "smart_scent").every(Number.isFinite));
  assert.deepEqual(drawn(both.scene, "smart_scent"), drawn(scent.scene, "smart_scent"));
  assert.deepEqual(drawn(both.scene, "smart_rain"), drawn(rain.scene, "smart_rain"));
  /* and that pace is the clock's: a drop falls 22 blocks a second */
  const top = (o) => named(o.scene, "smart_rain").geometry.getAttribute("position").getY(0);
  assert.ok(Math.abs(top(still) - top(both) - 22 * FRAMES * DT) < 1e-4, `${top(still)} to ${top(both)}`);
  assert.notDeepEqual(drawn(both.scene, "smart_scent"), drawn(still.scene, "smart_scent"));
});

test("a frame time that is no number or backwards moves nothing and does not upset the cones' turn", () => {
  const { v, f, scene, eye } = open(); v.senses(f, DT); v.rain(true, DT, eye, f.land);
  const now = () => [drawn(scene, "smart_scent"), drawn(scene, "smart_rain")], was = now(), looks = f.sights;
  for (const bad of [NaN, Infinity, -Infinity, undefined, -0.1, -1e6, 0]) { v.senses(f, bad); v.rain(true, bad, eye, f.land); assert.deepEqual(now(), was, `after ${bad}`); assert.equal(f.sights, looks, `cones left alone after ${bad}`); }
  for (let i = 0; i < 8; i++) v.senses(f, DT);
  assert.ok(f.sights > looks, "the cones are drawn again a tenth of a second on");
});

test("a long stall counts as a tenth of a second", () => {
  const a = open(), b = open(); for (const [o, dt] of [[a, 40], [b, 0.1]]) { o.v.senses(o.f, dt); o.v.rain(true, dt, o.eye, o.f.land); }
  for (const name of ["smart_scent", "smart_rain"]) assert.deepEqual(drawn(a.scene, name), drawn(b.scene, name));
});

test("one list of mobs, sixty at most, that keeps none once put away", () => {
  const { v, scene } = open(), f = field(75); v.senses(f, DT); const list = v.mobs;
  assert.equal(list.length, 60); assert.equal(named(scene, "smart_scent").geometry.drawRange.count, 60 * 14);
  f.mobs = new Map([...f.mobs].slice(0, 3)); v.senses(f, DT); assert.ok(v.mobs === list); assert.deepEqual(list.map((m) => m.id), ["m0", "m1", "m2"]);
  v.hide(); assert.equal(list.length, 0);
});

const POINTER = { x: 400, y: 300 };
function looking() { const c = new THREE.PerspectiveCamera(50, 800 / 600, 0.1, 100); c.position.set(0, 0.6, 12); c.updateMatrixWorld(); return c; }

test("a view with no real angle: no card, no bad number, and right again after", () => {
  const { v, f, host } = open(), cam = looking(), canvas = element(); v.card(f, cam, canvas, POINTER);
  assert.equal(v.over, "m0"); const box = host.children[0]; assert.equal(box.style.display, "block");
  for (const fov of [0, -20, NaN, Infinity, 180]) {
    cam.fov = fov; v.card(f, cam, canvas, POINTER); assert.equal(v.over, null, `fov ${fov}`); assert.equal(box.style.display, "none");
    assert.ok([box.style.left, box.style.top].every((s) => Number.isFinite(parseFloat(s))));
  }
  cam.fov = 50; v.card(f, cam, canvas, POINTER); assert.equal(v.over, "m0"); assert.equal(box.style.display, "block");
});

test("closed: all let go of once, nothing kept, nothing drawn after", () => {
  const { v, f, scene, host, eye } = open(), cam = looking(), canvas = element();
  v.senses(f, DT); v.rain(true, DT, eye, f.land); v.card(f, cam, canvas, POINTER);
  const freed = new Map(); for (const o of scene.children) for (const x of [o.geometry, o.material]) { freed.set(x, 0); x.addEventListener("dispose", () => freed.set(x, freed.get(x) + 1)); }
  assert.equal(freed.size, 8); assert.equal(host.children.length, 1);
  v.dispose(); v.dispose();
  assert.deepEqual([...freed.values()], Array(8).fill(1)); assert.equal(scene.children.length, 0); assert.equal(host.children.length, 0);
  assert.deepEqual([v.cones, v.rings, v.scent, v.drops, v.box, v.text, v.over, v.raining, v.left, v.mobs.length], [null, null, null, null, null, "", null, false, 0, 0]);
  const elements = made.length, looks = f.sights;
  v.senses(f, DT); v.rain(true, DT, eye, f.land); v.card(f, cam, canvas, POINTER); v.hide(); v.clear();
  assert.equal(scene.children.length, 0); assert.equal(host.children.length, 0); assert.equal(made.length, elements); assert.equal(f.sights, looks);
  assert.deepEqual([v.over, v.raining], [null, false]);
});

test("closed before anything was drawn", () => { const { v, f, scene } = open(); v.dispose(); v.senses(f, DT); assert.equal(scene.children.length, 0); });
