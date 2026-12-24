/**
 * LIVE-43: water running off a creature (creatures/drip.ts) survives bad and very long frames, keeps its own count of
 * the drops in the air, and makes no new vectors while it runs.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/drips-guards-alloc.mjs
 *
 * Covers: src/features/creatures/drip.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { DRY_AFTER, Drips } from "../src/features/creatures/drip.ts";

const N = 600, FT = 1 / 60;
const box = (size, y = 5) => new THREE.Box3(new THREE.Vector3(-size / 2, y, -size / 2), new THREE.Vector3(size / 2, y + size, size / 2));
const sea = () => 100, dry = () => null, ground = () => 0;
const random = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
/** A creature of these parts, just out of the water. */
function risen(...boxes) {
  const d = new Drips(0.2), r = random();
  d.step(FT, boxes, sea, ground, r);
  assert.equal(d.wetness, 1);
  assert.equal(d.count, 0);
  return { d, run: (dt = FT, land = ground, parts = boxes) => d.step(dt, parts, dry, land, r) };
}
const slots = (d) => d.live.reduce((n, v) => n + v, 0);
const state = (d) => ({ pos: d.pos.slice(), vel: d.vel.slice(), live: d.live.slice(), wet: [...d.wet], next: d.next, owed: d.owed, shed: d.shed, count: d.count });
function healthy(d, why) {
  assert.ok(d.pos.every(Number.isFinite) && d.vel.every(Number.isFinite), `${why}: positions and speeds`);
  assert.ok(Number.isFinite(d.owed) && d.owed >= 0 && d.owed < 1, `${why}: owed ${d.owed}`);
  assert.ok(d.wetness >= 0 && d.wetness <= 1, `${why}: wetness ${d.wetness}`);
  assert.equal(d.count, slots(d), `${why}: count`);
  assert.equal(d.points.visible, d.count > 0, `${why}: drawn`);
}

test("a bad frame time changes nothing", () => {
  const { d, run } = risen(box(2), box(1));
  for (let i = 0; i < 20; i++) run();
  assert.ok(d.count > 0, "it is dripping");
  for (const dt of [NaN, Infinity, -Infinity, -1, 0]) {
    const was = state(d);
    run(dt);
    assert.deepEqual(state(d), was, `dt ${dt}`);
  }
  run();
  healthy(d, "afterwards");
});

test("a very long frame counts as a tenth of a second", () => {
  const a = risen(box(2)), b = risen(box(2));
  a.run(100); b.run(0.1);
  assert.deepEqual(state(a.d), state(b.d));
  assert.ok(Math.abs(a.d.wetness - (1 - 0.1 / DRY_AFTER)) < 1e-9);
  healthy(a.d, "long frame");
});

test("one frame never makes more drops than there are, over all parts together, and owes none after", () => {
  const { d, run } = risen(box(60), box(60), box(60));
  run(100);
  assert.equal(d.shed, N);
  healthy(d, "huge parts");
  run(FT, ground, [box(0.01), box(0.01), box(0.01)]);
  assert.ok(d.shed <= N + 1, `no backlog: ${d.shed - N} more`);
});

test("the count follows the drops as they start, are used again, land and run out", () => {
  const { d, run } = risen(box(3));
  let most = 0;
  for (let i = 0; i < 60 * 8; i++) { run(); healthy(d, `frame ${i}`); most = Math.max(most, d.count); }
  assert.ok(most > 50, `${most} at once`);
  assert.equal(d.count, 0, "all landed");
  assert.equal(d.wetness, 0, "dry");
  const deep = risen(box(8));
  for (let i = 0; i < 120; i++) { deep.run(FT, () => null); healthy(deep.d, `no ground ${i}`); }
  assert.ok(deep.d.shed > N, "slots were used again");
  assert.equal(deep.d.count, N);
});

test("wetness is the wettest part, for any number of parts", () => {
  const d = new Drips(0.2);
  assert.equal(d.wetness, 0);
  d.wet = [0.2, 0.9, 0.4];
  assert.equal(d.wetness, 0.9);
  d.wet = new Array(300_000).fill(0.25); d.wet[299_999] = 0.75;
  assert.equal(d.wetness, 0.75);
});

test("a part with a broken box does not stop the others", () => {
  const bad = box(1); bad.max.x = NaN;
  const { d, run } = risen(bad, box(2));
  for (let i = 0; i < 30; i++) run();
  healthy(d, "broken box");
  assert.ok(d.shed > 0);
});

test("the same two vectors serve every part and frame", () => {
  const seen = new Set(), parts = Array.from({ length: 12 }, () => box(1));
  for (const b of parts) for (const k of ["getCenter", "getSize"]) b[k] = (v) => { seen.add(v); return THREE.Box3.prototype[k].call(b, v); };
  const { run } = risen(...parts);
  for (let i = 0; i < 10; i++) run();
  assert.equal(seen.size, 2);
});
