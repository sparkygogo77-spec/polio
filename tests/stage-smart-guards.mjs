/**
 * LIVE-51: the mobs' brains in the sandbox (models/stage/smart.ts) survive bad frame times and a creature of no size,
 * and keep only so much of the land in memory. The real step on a stand-in stage; no page, no models.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/stage-smart-guards.mjs
 *
 * Covers: src/features/models/stage/smart.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";

globalThis.self = globalThis;
globalThis.window ??= { location: { search: "" }, setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
/* Two names the app's bundler knows and the test loader does not: tsconfig's "@site", and "next/x" for "next/x.js". */
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[a-z]+$/.test(spec) ? `${spec}.js` : spec, ctx) });
const src = (p) => import(new URL(`../src/features/${p}`, import.meta.url).href);
const S = await src("models/stage/smart.ts"), { SmartField } = await src("creatures/smart/field.ts"), { SmartView } = await src("creatures/smart/view.ts");
const { PlaceWorld } = await src("models/placeWorld.ts");

const BAD = [NaN, Infinity, -Infinity, -1, undefined], CHUNK = 32;
/** The field and the land each stage's brains were last given. */
const given = { field: null, land: null, dts: [] };
const { step } = SmartField.prototype;
SmartField.prototype.step = function (dt, bodies, land) { given.field = this; given.land = land; given.dts.push(dt); return step.call(this, dt, bodies, land); };

function stage() {
  const st = {
    scene: new THREE.Scene(), guests: [], senseOver: {}, zombieMode: null, person: null, gen: flat(), src: "", sized: 1, mainR: 1,
    world: { base: new THREE.Vector3(0, 3, 0), person: null, water: false, clips: [], look: new THREE.Group() },
    status: { dead: false, hp: 10, maxHp: 10, mood: "calm" }, mainHold: 0, mainTask: null, mainMind: null, mainLook: null, mainWhy: "", fallMain: null,
    life: { auto: true, heading: 0, state: "rest", layers: new Set(), sort: { moves: [], speed: 1 } },
    mainIsItem: () => true, mainName: () => "croc", lifeRest() { this.life.state = "rest"; }, layerClip() {}, wakeFights() {},
  };
  return st;
}
function flat() {
  const gen = { ground: "land", seed: 5, reads: 0, groundAt() { gen.reads++; return 3; }, waterAt: () => null, nearestWater: () => null, onMap: () => true };
  return gen;
}

test("a bad frame time never reaches the clock, the wind or the brains", () => {
  const st = stage(), twin = stage();
  for (let i = 0; i < 5; i++) S.stepSmart.call(st, .05);
  const { field, land } = given, t = field.t;
  for (const dt of BAD) {
    given.dts = [];
    S.stepSmart.call(st, dt);
    assert.deepEqual(given.dts, [], `dt ${dt}`);
    assert.equal(field.t, t);
  }
  S.stepSmart.call(st, .05);
  assert.equal(given.field, field);
  const { wind } = given.land;
  for (let i = 0; i < 6; i++) S.stepSmart.call(twin, .05);
  assert.deepEqual(wind, given.land.wind, "the wind is where six good frames put it");
  assert.ok(wind.every(Number.isFinite) && Math.abs(Math.hypot(...wind) - 1.6) < 1e-9);
  assert.notDeepEqual(wind, land.wind, "and still turning");
  given.dts = [];
  S.stepSmart.call(st, 0);
  assert.deepEqual(given.dts, [0], "a frame that takes no time still counts as one");
});

test("switched off, a bad frame time still clears everyone's orders", () => {
  const st = stage();
  st.guests = [{ item: true, smart: { act: "hunt" } }];
  S.stepSmart.call(st, .05);
  st.guests[0].smart = { act: "hunt" };
  S.smartSwitch.call(st, { on: false });
  S.stepSmart.call(st, NaN);
  assert.equal(st.guests[0].smart, null);
});

test("the drawings are never handed a bad frame time", () => {
  const st = stage(), seen = [], was = {};
  for (const [k, f] of Object.entries({ card() {}, hide() {}, clear() {}, dispose() {}, senses: (_f, dt) => seen.push(dt), rain: (_on, dt) => seen.push(dt) })) { was[k] = SmartView.prototype[k]; SmartView.prototype[k] = f; }
  try {
    Object.assign(st, { cursor: null, camera: new THREE.PerspectiveCamera(), renderer: { domElement: {} }, host: { appendChild() {} } });
    S.stepSmart.call(st, .05);
    S.smartSwitch.call(st, { show: true, rain: true });
    for (const dt of [...BAD, 0, .05]) S.drawSmart.call(st, dt);
  } finally { Object.assign(SmartView.prototype, was); }
  assert.deepEqual(seen, [...BAD.flatMap(() => [0, 0]), 0, 0, .05, .05]);
});

test("land: at most 200 pieces are kept, the oldest going one at a time", () => {
  const gen = flat(), map = new S.LandMap(gen), at = (i) => map.ground(i * CHUNK + 1, 1);
  at(0);
  const chunk = gen.reads;
  assert.equal(chunk, CHUNK * CHUNK);
  for (let i = 1; i < 1000; i++) { at(i); assert.ok(map.pieces.size <= 200, `${map.pieces.size}`); }
  assert.equal(map.pieces.size, 200);
  gen.reads = 0;
  const [oldest] = map.pieces.keys();
  const newest = [...map.pieces.keys()].slice(1);
  map.ground(-1, -1);
  assert.ok(!map.pieces.has(oldest), `${oldest} went`);
  assert.ok(newest.every((k) => map.pieces.has(k)), "and no other");
  assert.equal(gen.reads, chunk, "only the new piece was read");
});

/** A place whose every top block is a plank. */
function town() {
  const gen = Object.create(PlaceWorld.prototype);
  const place = { block: "oak_planks", asked: 0, ox: 0, oz: 0, groundAt: () => 4, yOf: () => 0, name() { place.asked++; return place.block; } };
  Object.defineProperties(gen, { place: { value: place }, groundAt: { value: () => 4 }, waterAt: { value: () => null } });
  return { gen, place };
}
test("houses: at most 200 flags are kept", () => {
  const { gen } = town(), map = new S.LandMap(gen);
  for (let i = 0; i < 1000; i++) { assert.equal(map.village(i * CHUNK, 0), true); assert.ok(map.houses.size <= 200); }
  assert.equal(map.houses.size, 200);
});

test("forget: both the land and its houses are read again, and only that piece", () => {
  const { gen, place } = town(), map = new S.LandMap(gen);
  for (const x of [5, 500]) { map.village(x, 5); map.ground(x, 5); }
  place.block = "dirt"; place.asked = 0;
  assert.equal(map.village(5, 5), true, "remembered");
  assert.equal(place.asked, 0);
  map.forget(6, 7);
  assert.equal(map.houses.size, 1);
  assert.equal(map.pieces.size, 1);
  assert.equal(map.village(5, 5), false, "the houses are gone");
  assert.equal(map.village(500, 5), true, "the other piece was left alone");
});

/** The first creature told to stand and face a spot. */
function facing(face) {
  const st = stage();
  st.mainMind = { held: false, t: 0, left: 0, needs: {}, log: [] };
  S.stepSmart.call(st, .05);
  const order = { act: "watch", say: "watches", goal: null, via: null, pace: "still", face, target: null };
  given.field.mobs.set("main", { order });
  return { st, order };
}
test("facing: the look is one vector, moved in place", () => {
  const { st, order } = facing([10, 0]);
  assert.equal(S.smartMain.call(st, .05), true);
  const look = st.mainLook;
  assert.deepEqual(look.toArray(), [10, 4, 0]);
  order.face = [0, -8];
  S.smartMain.call(st, .05);
  assert.equal(st.mainLook, look);
  assert.deepEqual(look.toArray(), [0, 4, -8]);
  order.face = null;
  S.smartMain.call(st, .05);
  assert.equal(st.mainLook, null);
  order.face = [10, 0];
  S.smartMain.call(st, .05);
  assert.deepEqual(st.mainLook.toArray(), [10, 4, 0]);
});

test("facing: turns as fast as before, and a creature of no size or a bad time never breaks its heading", () => {
  const { st } = facing([10, 0]);
  st.sized = 4;
  S.smartMain.call(st, .1);
  assert.ok(Math.abs(st.life.heading - .09 / 2) < 1e-12);
  for (const sized of [0, -1, NaN]) for (const t of [.05, 0, ...BAD]) {
    const { st: s } = facing([10, 0]);
    s.sized = sized;
    for (let i = 0; i < 3; i++) S.smartMain.call(s, t);
    const why = `size ${sized}, time ${t}`;
    assert.ok(Number.isFinite(s.life.heading) && Math.abs(s.life.heading) <= Math.PI, `${why}: ${s.life.heading}`);
    assert.ok(Number.isFinite(s.mainMind.t) && s.mainMind.t >= 0, why);
    assert.deepEqual(s.mainLook.toArray(), [10, 4, 0], why);
  }
});

test("freeSmart: the drawings go, and a new visit starts afresh", () => {
  const st = stage();
  S.stepSmart.call(st, .05);
  const { field } = given;
  assert.equal(S.smartOn(st), true);
  S.freeSmart(st);
  assert.equal(S.smartOn(st), false);
  assert.equal(S.smartState.call(st), null);
  S.stepSmart.call(st, .05);
  assert.notEqual(given.field, field);
});
