// Broken numbers in the scorch, burning tree and pig lab. No server or browser needed.
// Run: node --import ./tests/lib/ts-resolve.mjs tests/scorch-godzilla-guards.mjs
// Covers: src/features/play/scorchAndGodzilla.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { BurningTree, ScorchMap, cookPig, createPig } from "../src/features/play/scorchAndGodzilla.ts";

const BAD = [NaN, Infinity, -Infinity];
const INTACT = { stage: "intact", emission: 0 };
/** @param {ScorchMap} map @returns {Map<string, number>} */
const cells = (map) => /** @type {any} */ (map).lit;
/** @param {number} y @param {"trunk" | "canopy"} [kind] */
const wood = (y, kind = "trunk") => ({ x: 0, y, z: 0, kind });

/** Burns a tree to the ground. @param {ReturnType<typeof wood>[]} blocks */
function burn(blocks) {
  const tree = new BurningTree(blocks), ground = new ScorchMap();
  let ticks = 0, firstFall = 0, last = 1;
  for (;;) {
    const gone = tree.step(ground, ticks === 0);
    ticks++;
    assert.ok(Number.isFinite(tree.integrity) && tree.integrity >= 0 && tree.integrity <= last, `integrity ${tree.integrity}`);
    assert.ok(tree.fallDegrees >= 0 && tree.fallDegrees <= 90);
    last = tree.integrity;
    if (!firstFall && tree.fallDegrees > 0) firstFall = ticks;
    if (gone.length) return { ticks, firstFall, gone: gone.length, tree };
    assert.ok(ticks < 1000, "the tree never fell");
  }
}

test("a broken place lights nothing, stores nothing and reads as intact", () => {
  const map = new ScorchMap();
  map.ignite(0, 0);
  for (const bad of BAD) for (const [x, z] of /** @type {[number, number][]} */ ([[bad, 0], [0, bad], [bad, bad]])) {
    map.ignite(x, z);
    assert.deepEqual([...cells(map).keys()], ["0,0"]);
    assert.deepEqual(map.sample(x, z), INTACT);
    map.unload(x, z);
    assert.equal(cells(map).size, 1);
  }
});

test("-0 and 0 are one cell", () => {
  const map = new ScorchMap();
  map.ignite(-0, -0);
  map.ignite(0, 0);
  assert.deepEqual([...cells(map).keys()], ["0,0"]);
  assert.equal(map.sample(-0, 0).stage, "singed_glowing");
  map.unload(0, -0);
  assert.equal(cells(map).size, 0);
});

test("scorched ground glows, cools to ash, relights and unloads", () => {
  const map = new ScorchMap();
  map.ignite(-1.5, 2.5);
  assert.deepEqual(map.sample(-2, 2), { stage: "singed_glowing", emission: 1 });
  for (let i = 0; i < 60; i++) map.step();
  assert.equal(map.sample(-2, 2).emission, 0.25);
  for (let i = 0; i < 60; i++) map.step();
  assert.deepEqual(map.sample(-2, 2), { stage: "charred_ash", emission: 0 });
  map.ignite(-2, 2);
  assert.equal(map.sample(-2, 2).emission, 1);
  map.unload(-2, 2);
  assert.deepEqual(map.sample(-2, 2), INTACT);
});

test("a pig with a broken dose is not cooked by nothing", () => {
  for (const bad of BAD) {
    const ground = new ScorchMap(), actor = createPig("p", 0, 0);
    actor.dose = bad;
    assert.deepEqual(cookPig(actor, ground), []);
    assert.deepEqual([actor.dose, actor.stage], [0, "alive"]);
    let drops = 0;
    for (let i = 1; i <= 20; i++) {
      drops += cookPig(actor, ground, true).length;
      assert.equal(drops, i < 16 ? 0 : 1);
    }
    assert.equal(actor.stage, "crisp");
  }
});

test("a pig at a broken place feels no ground heat", () => {
  for (const bad of BAD) {
    const ground = new ScorchMap(), actor = createPig("p", bad, 0);
    ground.ignite(bad, 0);
    for (let i = 0; i < 30; i++) assert.deepEqual(cookPig(actor, ground), []);
    assert.deepEqual([actor.dose, actor.stage], [0, "alive"]);
  }
});

test("a pig cooks in fire: singed at 1, crisp at 16, one drop", () => {
  const ground = new ScorchMap(), actor = createPig("p", 3, 4);
  cookPig(actor, ground, true);
  assert.equal(actor.stage, "singed");
  for (let i = 0; i < 14; i++) assert.deepEqual(cookPig(actor, ground, true), []);
  assert.deepEqual(cookPig(actor, ground, true, "bacon"), [{ item: "bacon", count: 2, shape: "block", x: 3, z: 4, source: "p" }]);
  assert.deepEqual(cookPig(actor, ground, true), []);
});

test("a tree with a broken block, wherever it is listed, burns down in its own time", () => {
  for (const bad of BAD) for (let i = 0; i <= 3; i++) for (const kind of /** @type {const} */ (["trunk", "canopy"])) {
    const blocks = [wood(0), wood(1), wood(2)];
    blocks.splice(i, 0, wood(bad, kind));
    const { firstFall, gone, tree } = burn(blocks);
    assert.equal(tree.base.y, 0, "the base is a real block");
    assert.ok(firstFall > 24, `${kind} ${bad} at ${i}: fell on tick ${firstFall}`);
    assert.equal(gone, 4);
  }
});

test("a tree with no real trunk at all still burns before it falls", () => {
  for (const bad of BAD) assert.ok(burn([wood(bad), wood(bad)]).firstFall > 24);
});

test("the base is a trunk with a real place, so the ground can light the tree", () => {
  const ground = new ScorchMap();
  ground.ignite(0, 0);
  const tree = new BurningTree([{ ...wood(0), x: NaN }, wood(1)]);
  tree.step(ground);
  assert.equal(tree.blocks[1]?.stage, "burning");
});

test("a sound tree stands until lit, then falls over 16 ticks and hands its blocks over once", () => {
  const ground = new ScorchMap(), idle = new BurningTree([wood(0), wood(1)]);
  for (let i = 0; i < 50; i++) assert.deepEqual(idle.step(ground), []);
  assert.deepEqual([idle.integrity, idle.fallDegrees], [1, 0]);
  const { ticks, firstFall, gone, tree } = burn([wood(0), wood(1), wood(2), wood(3, "canopy")]);
  /* Trunks lit 0, 8 and 16 ticks in burn 48 each: a quarter is left 44 ticks after lighting, the 45th step. */
  assert.deepEqual({ ticks, firstFall, gone }, { ticks: 60, firstFall: 45, gone: 4 });
  assert.equal(tree.fallDegrees, 90);
  assert.deepEqual(tree.step(ground, true), []);
  assert.throws(() => new BurningTree([wood(0, "canopy")]), /needs a trunk/);
});
