/**
 * LIVE-53: the endless block world (src/features/models/genWorld.ts) keeps its ground when it is handed a broken spot,
 * sizes its plants with one shared vector, and builds nothing once it is put away.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/gen-world-guards.mjs
 *
 * Covers: src/features/models/genWorld.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { GenWorld } from "../src/features/models/genWorld.ts";

const BAD = [[NaN, 0], [0, NaN], [NaN, NaN], [Infinity, 0], [0, -Infinity]];
const names = (gen) => gen.group.children.map((c) => c.name).sort();
const state = (gen) => ({ names: names(gen), built: gen.built, radius: gen.radius, extent: gen.extent(), waiting: [...gen.waiting] });
const world = (radius = 1) => { const gen = new GenWorld("land", 5); gen.radius = radius; return gen; };

test("follow: a broken spot keeps every chunk, and the next good one carries on", () => {
  const gen = world(); gen.follow(1, 1);
  const was = state(gen);
  assert.equal(was.names.length, 9);
  for (const [x, z] of BAD) for (const whole of [false, true]) {
    assert.equal(gen.follow(x, z, whole), false, `follow(${x}, ${z}, ${whole})`);
    assert.deepEqual(state(gen), was, `after follow(${x}, ${z}, ${whole})`);
  }
  assert.equal(gen.follow(1, 1), false, "same chunk: nothing to do");
  assert.equal(gen.follow(33, 1), true);
  assert.ok(names(gen).includes("gen_chunk_2_0"));
  gen.dispose();
});

test("follow: a broken first spot builds nothing, and does not spoil the first build", () => {
  const gen = world();
  for (const [x, z] of BAD) assert.equal(gen.follow(x, z), false);
  assert.equal(gen.extent(), null); assert.equal(gen.built, 0);
  gen.follow(1, 1); assert.equal(names(gen).length, 9);
  gen.dispose();
});

test("setRadius: a broken spot or size changes nothing; a good one still builds it all", () => {
  const gen = world(); gen.follow(1, 1);
  const was = state(gen);
  for (const [x, z] of BAD) { assert.equal(gen.setRadius(2, x, z), false); assert.deepEqual(state(gen), was); }
  assert.equal(gen.setRadius(NaN, 1, 1), false); assert.deepEqual(state(gen), was);
  assert.equal(gen.setRadius(2, 1, 1), true);
  assert.equal(names(gen).length, 25);
  gen.dispose();
});

test("dispose: chunks still waiting are let go, and nothing is built afterwards", () => {
  const gen = world(2); gen.follow(1, 1); gen.follow(33, 1);
  assert.ok(gen.waiting.length > 0, "the test needs chunks still waiting");
  gen.dispose();
  assert.equal(gen.waiting.length, 0); assert.equal(gen.extent(), null);
  const { built, radius } = gen;
  assert.equal(gen.follow(33, 1), false);
  assert.equal(gen.follow(500, 500, true), false);
  assert.equal(gen.buildNext(), false);
  gen.waiting.push("0,0"); assert.equal(gen.buildNext(), false); gen.waiting.length = 0;
  gen.add("0,0");
  assert.equal(gen.setRadius(3, 1, 1), false);
  gen.setClearZones([]);
  assert.equal(gen.built, built); assert.equal(gen.radius, radius);
  assert.equal(gen.stats().chunks, 0); assert.equal(gen.group.children.length, 0);
  assert.doesNotThrow(() => gen.dispose());
});

test("plants: each kind keeps its own size, with one vector shared by the whole chunk", () => {
  const seen = new Map(), vectors = new Map(), real = THREE.Matrix4.prototype.scale;
  let chunk = 0;
  THREE.Matrix4.prototype.scale = function (v) {
    seen.set(`${v.x},${v.z}`, (seen.get(`${v.x},${v.z}`) ?? 0) + 1);
    if (!vectors.has(chunk)) vectors.set(chunk, new Set());
    vectors.get(chunk).add(v);
    return real.call(this, v);
  };
  const gens = [];
  try {
    for (const ground of ["land", "sea"]) {
      const gen = new GenWorld(ground, 5); gens.push(gen);
      for (let i = 0; i < 9; i++) { chunk++; gen.build(i % 3, Math.floor(i / 3)); }
    }
  } finally { THREE.Matrix4.prototype.scale = real; }
  for (const [k, set] of vectors) assert.equal(set.size, 1, `chunk ${k} made ${set.size} vectors`);
  const ok = new Set(["0.82,0.82", "0.95,0.95", "1.12,1.12", "0.7,0.7"]);
  assert.ok(seen.size > 1, "more than one kind of plant was seen");
  for (const k of seen.keys()) assert.ok(ok.has(k), `odd plant size ${k}`);
  for (const gen of gens) gen.dispose();
});
