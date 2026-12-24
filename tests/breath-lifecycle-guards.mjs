/**
 * LIVE-55: a creature's breath and its bubbles (src/features/creatures/breath.ts): nothing is touched once it is put
 * away, a broken time step leaves its air and bubbles alone, and a frame with no bubbles sends nothing to the card.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/breath-lifecycle-guards.mjs
 *
 * Covers: src/features/creatures/breath.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { Breath, breaths } from "../src/features/creatures/breath.ts";

const FT = 1 / 60, TOP = 10;
const HEAD = new THREE.Vector3(3, 4, 5);
const world = () => { const w = new THREE.Group(); w.position.set(1, 2, -3); w.updateMatrixWorld(true); return w; };
const under = (b, w, dt = FT, size = 1) => b.step(dt, true, HEAD, TOP, w, size);
const dry = (b, w, dt = FT) => b.step(dt, false, HEAD, TOP, w, 1);
const attr = (b) => b.pts.geometry.getAttribute("position");
const active = (b) => { let n = 0; for (let i = 1; i < b.pos.length; i += 3) if (b.pos[i] > -1e3) n++; return n; };
const state = (b) => ({ air: b.air, drowned: b.drowned, puffs: b.puffs, puffIn: b.puffIn, hurtIn: b.hurtIn, next: b.next, pos: [...b.pos], vel: [...b.vel], sent: b.pts ? attr(b).version : null });
/** A breath with bubbles on their way up. */
const bubbling = (id, w) => { const b = new Breath(id); for (let i = 0; i < 60; i++) under(b, w); assert.ok(b.pts && active(b) > 0); return b; };

test("put away: its bubbles are freed once, and late frames touch nothing", () => {
  const w = world(), b = bubbling("a", w), pts = b.pts, at = attr(b);
  let freed = 0;
  pts.geometry.addEventListener("dispose", () => freed++); pts.material.addEventListener("dispose", () => freed++);
  b.dispose("a");
  assert.equal(freed, 2); assert.equal(b.pts, null); assert.equal(w.children.length, 0); assert.equal(breaths.has("a"), false);
  const was = state(b), sent = at.version;
  for (let i = 0; i < 2000; i++) { assert.equal(under(b, w), 0); assert.equal(dry(b, w), 0); }
  assert.deepEqual(state(b), was); assert.equal(at.version, sent);
  assert.equal(w.children.length, 0); assert.equal(breaths.has("a"), false);
  b.dispose("a"); assert.equal(freed, 2);
});

test("a broken time step changes nothing, under water or out of it", () => {
  const w = world(), b = bubbling("b", w), was = state(b);
  for (const dt of [NaN, -1, -Infinity, Infinity, 0]) {
    assert.equal(under(b, w, dt), 0); assert.equal(dry(b, w, dt), 0);
    assert.deepEqual(state(b), was, `dt ${dt}`);
  }
  under(b, w); assert.ok(b.air < was.air);
  b.dispose("b");
});

test("a broken size or head spot never reaches the bubbles", () => {
  const w = world(), b = new Breath("c");
  for (const size of [NaN, Infinity]) for (let i = 0; i < 120; i++) under(b, w, FT, size);
  assert.ok(b.puffs > 0 && b.pos.every(Number.isFinite));
  const n = b.puffs;
  for (let i = 0; i < 120; i++) b.step(FT, true, new THREE.Vector3(NaN, 1, 1), TOP, w, 1);
  assert.equal(b.puffs, n); assert.ok(b.pos.every(Number.isFinite));
  b.dispose("c");
});

test("bubbles are sent while they move, once more as the last one goes, and never on an idle frame", () => {
  const w = world(), b = bubbling("d", w);
  let n = 0;
  while (active(b) && n++ < 2000) { const v = attr(b).version; dry(b, w); assert.ok(attr(b).version > v, "a moving bubble was not sent"); }
  assert.equal(active(b), 0);
  const idle = attr(b).version;
  for (let i = 0; i < 600; i++) dry(b, w);
  assert.equal(attr(b).version, idle, "idle frames sent the bubbles again");
  while (!active(b)) under(b, w);
  assert.ok(attr(b).version > idle, "a new puff was not sent");
  b.dispose("d");
});

test("no new vectors on ordinary frames, and the head's own spot is left alone", () => {
  const w = world(), b = bubbling("e", w), head = HEAD.clone(), real = THREE.Vector3.prototype.clone;
  let clones = 0; const spots = new Set(), to = w.worldToLocal;
  THREE.Vector3.prototype.clone = function () { clones++; return real.call(this); };
  w.worldToLocal = function (v) { spots.add(v); return to.call(this, v); };
  const puffs = b.puffs;
  try { for (let i = 0; i < 300; i++) b.step(FT, true, head, TOP, w, 1); } finally { THREE.Vector3.prototype.clone = real; }
  assert.ok(b.puffs > puffs); assert.equal(clones, 0); assert.equal(spots.size, 1);
  assert.deepEqual(head.toArray(), HEAD.toArray());
  b.dispose("e");
});

test("the breath itself is as it was: 15 s of air, a point a second after, air back in 3 s", () => {
  const w = world(), b = new Breath("f"); let hurt = 0;
  for (let i = 0; i < 18.5 * 60; i++) hurt += under(b, w);
  assert.equal(b.air, 0); assert.equal(b.bubbles, 0); assert.equal(hurt, 3); assert.equal(b.drowned, 3);
  for (let i = 0; i < 3 * 60 + 1; i++) assert.equal(dry(b, w), 0);
  assert.equal(b.air, 15); assert.equal(b.bubbles, 10);
  b.dispose("f");
});
