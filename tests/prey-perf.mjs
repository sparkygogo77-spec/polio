/**
 * LIVE-24: the sandbox's animals (prey.ts): a carcass is measured only until it lies still, a bad clock changes nothing,
 * the small food runs from the hunter it always ran from, and the mobs share their boxes.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/prey-perf.mjs
 *
 * Covers: src/features/creatures/prey.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { KINDS, MOBS, PreyAnimal, PreyField, nearestHunter } from "../src/features/creatures/prey.ts";

let seed = 7;
const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const DT = 1 / 60;
const land = { ground: () => 0, water: () => null }, sea = { ground: () => 0, water: () => 10 };
const mob = (kind, y = 0) => new PreyAnimal("x", kind, null, 0.5, "world", 0, y, 0);
const hunter = (x, z, over = {}) => ({ id: "h", name: "croc", at: new THREE.Vector3(x, 0, z), radius: 1, dead: false, ...over });
/** Counts the measuring of one animal. */
function spy(a) { const c = { n: 0 }, was = a.mesh.updateMatrixWorld; a.mesh.updateMatrixWorld = function (...x) { c.n++; return was.apply(this, x); }; return c; }
const boxes = { n: 0 }, setFrom = THREE.Box3.prototype.setFromObject;
THREE.Box3.prototype.setFromObject = function (...a) { boxes.n++; return setFrom.apply(this, a); };
const low = (a) => { a.mesh.updateMatrixWorld(true); return setFrom.call(new THREE.Box3(), a.mesh).min.y; };
const run = (a, w, seconds) => { for (let i = 0; i < seconds * 60; i++) a.step(DT, w, [], r); };

for (const [kind, w, y] of [["cow", land, 0], ["chicken", land, 0], ["squid", sea, 5], ["cod", sea, 5]]) test(`a dead ${kind} falls, lies on the ground, and is not measured again`, () => {
  const a = mob(kind, y); run(a, w, 1); a.hurt(99); run(a, w, 10);
  assert.equal(a.tip, 1); assert.ok(Math.abs(low(a)) < 1e-6, `its lowest corner is at ${low(a)}`);
  const c = spy(a), at = a.at.clone(), b = boxes.n, was = a.deadFor;
  run(a, w, 5);
  assert.equal(c.n, 0); assert.equal(boxes.n, b);
  assert.ok(a.at.equals(at)); assert.ok(Math.abs(a.deadFor - was - 5) < 1e-6, "its time still runs");
});

test("a carcass that is disturbed is measured until it lies still again", () => {
  let ground = 0; const w = { ground: () => ground, water: () => null }, a = mob("pig"); a.hurt(99); run(a, w, 5);
  const c = spy(a), settles = (what, y) => { assert.ok(c.n > 0, `${what}: looked at again`); assert.ok(Math.abs(low(a) - y) < 1e-6, `${what}: ${low(a)}`); c.n = 0; run(a, w, 1); assert.equal(c.n, 0, `${what}: still again`); };
  ground = -3; run(a, w, 1); settles("the ground dug away", -3);
  ground = 1; run(a, w, 1); settles("the ground raised", 1);
  a.at.x += 2; a.at.y += 1; run(a, w, 1); settles("dragged off", 1);
  a.mesh.scale.y = 0.2; run(a, w, 1); settles("trodden flat", 1);
  a.heading += 1; run(a, w, 1); settles("turned", 1); assert.equal(a.mesh.rotation.y, a.heading);
});

test("a sunk one sinks on when its bed is dug away", () => {
  let bed = 5; const w = { ground: () => bed, water: () => 12 }, a = mob("squid", 9); a.hurt(99); run(a, w, 10);
  assert.ok(Math.abs(low(a) - 5) < 1e-6); bed = 2; a.step(DT, w, [], r);
  assert.ok(low(a) > 4.9, "it does not drop at once"); run(a, w, 10); assert.ok(Math.abs(low(a) - 2) < 1e-6);
});

test("a wolf thrown on its side by its pack comes to lie still too", () => {
  const a = mob("wolf"); a.fall(true); run(a, land, 3); const c = spy(a); run(a, land, 1);
  assert.equal(c.n, 0); assert.ok(Math.abs(low(a)) < 1e-6);
});

test("a negative, stopped or broken clock changes nothing", () => {
  const all = (a) => JSON.stringify([a.at.toArray(), a.mesh.rotation.toArray(), a.panic, a.pause, a.deadFor, a.tip, a.vy, a.heading, a.goal, a.legs.map((l) => l.rotation.x), a.stride, a.spin]);
  const hurt = mob("cow"); hurt.hurt(1); run(hurt, land, 1);
  const dead = mob("cow"); dead.hurt(99); run(dead, land, 0.2);
  const clam = new PreyAnimal("b", "beetle", KINDS.beetle, 0.3, "h", 0, 0, 0); run(clam, land, 1);
  for (const a of [hurt, dead, clam]) {
    const was = all(a);
    for (const dt of [NaN, -1, 0, -Infinity, Infinity, undefined]) { a.step(dt, land, [hunter(1, 1)], r); assert.equal(all(a), was, `${a.kind} ${dt}`); }
    a.step(DT, land, [], r); assert.notEqual(all(a), was); assert.ok(a.at.toArray().every(Number.isFinite));
  }
  assert.ok(hurt.panic > 0 && hurt.panic < 5);
});

test("the field with a bad clock: still hides what is far off, and its own clock runs on after", () => {
  const f = new PreyField(), near = mob("cow"), far = mob("cow"); far.at.x = 500; f.list.push(near, far);
  f.step(NaN, land, [], { x: 0, z: 0 });
  assert.deepEqual([near.mesh.visible, far.mesh.visible], [true, false]); assert.equal(f.clock, 0);
  f.step(-5, land, []); assert.equal(f.clock, 0);
  f.step(DT, land, []); assert.equal(f.clock, DT);
});

test("the nearest hunter is the one it was before", () => {
  const before = (hs, x, z) => hs.filter((h) => !h.dead && Math.hypot(h.at.x - x, h.at.z - z) < 8 + h.radius * 3).sort((a, b) => Math.hypot(a.at.x - x, a.at.z - z) - Math.hypot(b.at.x - x, b.at.z - z))[0] ?? null;
  let none = 0, some = 0;
  for (let i = 0; i < 3000; i++) {
    const hs = Array.from({ length: Math.floor(r() * 6) }, () => hunter(r() * 40 - 20, r() * 40 - 20, { radius: r() * 3, dead: r() < 0.3 })), got = nearestHunter(hs, 1, -2);
    assert.equal(got, before(hs, 1, -2)); if (got) some++; else none++;
  }
  assert.ok(none > 100 && some > 100);
  const twins = [hunter(3, 0), hunter(-3, 0)]; assert.equal(nearestHunter(twins, 0, 0), twins[0]);
  assert.equal(nearestHunter([hunter(NaN, 0), hunter(11, 0)], 0, 0), null);
  const a = new PreyAnimal("b", "beetle", KINDS.beetle, 0.3, "h", 0, 0, 0); a.step(DT, land, [hunter(6, 0), hunter(0, 2)], r);
  assert.ok(a.fleeing && a.goal[1] < -9, "it runs straight away from the nearer one");
});

test("mobs of a kind share their boxes; one going leaves the others theirs", () => {
  const shapes = (a) => { const o = []; a.mesh.traverse((m) => m.isMesh && o.push(m.geometry)); return o; };
  let freed = 0; const watch = (a) => shapes(a).forEach((g) => g.addEventListener("dispose", () => freed++));
  for (const kind of Object.keys(MOBS)) { const a = mob(kind), b = mob(kind); assert.deepEqual(shapes(a).map((g) => g.uuid), shapes(b).map((g) => g.uuid)); watch(a); a.dispose(); }
  assert.equal(freed, 0);
  const own = new PreyAnimal("b", "clam", KINDS.clam, 0.3, "h", 0, 0, 0), n = shapes(own).length; watch(own); own.dispose();
  assert.equal(freed, n, "a hunter's small food is made to its own size, and frees it");
});

test("the carcasses whose time is up go in one pass, the rest stay in order", () => {
  const f = new PreyField(), all = Array.from({ length: 6 }, () => mob("cow")); f.list.push(...all); all.forEach((a) => f.group.add(a.mesh));
  for (const i of [0, 2, 3, 5]) { all[i].dead = true; all[i].deadFor = i === 5 ? 59 : 61; }
  f.sync([], land);
  assert.deepEqual(f.list.map((a) => all.indexOf(a)), [1, 4, 5]); assert.equal(f.group.children.length, 3);
  f.sync([], land); assert.equal(f.list.length, 3);
});
