// Covers: src/features/play/villagerBurn.ts
/**
 * VILLAGER_BURN_AND_PROPAGATION, headless:
 *   - fire lights only the touched limb, then climbs strictly along the body graph;
 *   - the tight ~2.2 s save window: one splash/roll inside it, several after;
 *   - panic AI (flinch → panic sprint + arm flail → recovering / down);
 *   - floor/wall/tree heat sources; pig sear drops cooked meat only;
 *   - multiplayer snapshots round-trip and stay in step.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  BURN_ADJACENCY, BURN_ZONES, PIG_SEAR_DROPS, VILLAGER_BURN_SIM_SPEC,
  applyBurnSnapshot, burningZones, cloneBurnState, createBurnState, exportBurnSnapshot,
  extinguish, isBurning, panicInfo, saveWindowLeft, stepBurn, touchFlame, treeEmberContacts, zoneStage,
} from "../src/features/play/villagerBurn.ts";

test("ignition starts only on the touched limb", () => {
  for (const zone of BURN_ZONES) {
    const s = touchFlame(createBurnState(), zone);
    assert.deepEqual(burningZones(s), [zone]);
    assert.equal(s.origin, zone);
    stepBurn(s, 1);
    assert.deepEqual(burningZones(s), [zone], zone + " still alone after 1 s");
    assert.equal(zoneStage(s.zones[zone]), "singed");
  }
});

test("fire climbs leftLeg → torso → arms/head, never skipping a joint", () => {
  const s = touchFlame(createBurnState(), "leftLeg");
  for (let i = 0; i < 200; i++) {
    const lit = new Set(burningZones(s).concat(s.ignitionOrder));
    stepBurn(s, 0.05);
    for (const z of s.ignitionOrder) {
      if (lit.has(z)) continue;
      assert.ok(BURN_ADJACENCY[z].some(n => lit.has(n)), z + " lit without a burning neighbour");
    }
  }
  assert.equal(s.ignitionOrder[0], "leftLeg");
  assert.equal(s.ignitionOrder[1], "torso");
  assert.equal(s.ignitionOrder.length, 6);
});

test("the torso catches before the far limbs do", () => {
  const s = touchFlame(createBurnState(), "leftLeg");
  stepBurn(s, 2);
  assert.deepEqual(burningZones(s).sort(), ["leftLeg", "torso"]);
  assert.equal(zoneStage(s.zones.head), "clean");
});

test("tight save window: one splash or roll inside ~2.2 s puts it out", () => {
  assert.equal(VILLAGER_BURN_SIM_SPEC.saveWindowSeconds, 2.2);
  for (const how of /** @type {const} */ (["water", "roll"])) {
    const s = touchFlame(createBurnState(), "rightArm");
    stepBurn(s, 1.5);
    assert.ok(saveWindowLeft(s) > 0 && saveWindowLeft(s) <= 0.7 + 1e-9);
    assert.equal(extinguish(s, how), true, how);
    assert.equal(isBurning(s), false);
    assert.equal(s.ai, "recovering");
    stepBurn(s, 3);
    assert.equal(isBurning(s), false, "stays out");
  }
});

test("past the window: self-sustaining, takes several splashes or rolls", () => {
  const water = touchFlame(createBurnState(), "leftLeg");
  stepBurn(water, 4);
  assert.equal(water.sustained, true);
  assert.equal(saveWindowLeft(water), 0);
  assert.equal(extinguish(water, "water"), false, "one splash is not enough");
  let splashes = 1;
  while (isBurning(water) && splashes < 10) { stepBurn(water, 0.3); extinguish(water, "water"); splashes++; }
  assert.ok(splashes >= 2 && splashes <= 5, "splashes " + splashes);
  assert.equal(isBurning(water), false);

  const roll = touchFlame(createBurnState(), "leftLeg");
  stepBurn(roll, 4);
  extinguish(roll, "roll");
  assert.equal(roll.ai, "drop_and_roll");
  assert.equal(panicInfo(roll).speedMul, 0);
  let rolls = 1;
  stepBurn(roll, 1.3);
  while (isBurning(roll) && rolls < 10) { extinguish(roll, "roll"); stepBurn(roll, 1.3); rolls++; }
  assert.ok(rolls >= 2 && rolls <= 4, "rolls " + rolls);
  assert.equal(isBurning(roll), false);
});

test("panic AI: flinch → panic sprint with arm flail → down", () => {
  const s = touchFlame(createBurnState(), "head");
  assert.equal(s.ai, "flinch_pat");
  stepBurn(s, 2.1);
  assert.equal(s.ai, "flinch_pat");
  stepBurn(s, 0.2);
  assert.equal(s.ai, "panic_sprint");
  const p = panicInfo(s);
  assert.equal(p.armFlail, true);
  assert.ok(p.speedMul > 1);
  stepBurn(s, 60);
  assert.equal(s.ai, "down");
  assert.equal(s.hp, 0);
  assert.deepEqual(s.drops, [], "villagers drop nothing");
  assert.equal(isBurning(s), false);
});

test("singe stages progress clean → warm → singed → charred → burnt_out", () => {
  const s = touchFlame(createBurnState(), "leftLeg");
  const seen = new Set([zoneStage(s.zones.torso)]);
  for (let i = 0; i < 400 && s.ai !== "down"; i++) { stepBurn(s, 0.05); seen.add(zoneStage(s.zones.torso)); }
  for (const st of /** @type {const} */ (["clean", "warm", "singed", "charred"])) assert.ok(seen.has(st), st);
  const head = touchFlame(createBurnState(), "head");
  head.hp = 1e9;
  stepBurn(head, 8);
  assert.equal(zoneStage(head.zones.head), "burnt_out");
  assert.equal(head.zones.head.burning, false, "burnt-out zone has no fuel");
});

test("heat sources: walls and floors slowly light the zone they touch", () => {
  const wall = createBurnState();
  stepBurn(wall, 0.5, [{ zone: "rightArm", source: "burning_wall" }]);
  assert.equal(isBurning(wall), false, "not instant");
  assert.equal(zoneStage(wall.zones.rightArm), "warm");
  stepBurn(wall, 0.5, [{ zone: "rightArm", source: "burning_wall" }]);
  assert.deepEqual(burningZones(wall), ["rightArm"]);

  const floor = createBurnState();
  stepBurn(floor, 3, [{ zone: "torso", source: "ember_patch" }, { zone: "leftLeg", source: "ember_patch" }]);
  assert.equal(floor.origin, "leftLeg", "ember floor only reaches the legs");

  const furnace = createBurnState();
  stepBurn(furnace, 1.6, [{ zone: "head", source: "furnace_breath" }]);
  assert.equal(furnace.origin, "head");

  const tree = createBurnState();
  stepBurn(tree, 2, treeEmberContacts());
  assert.equal(isBurning(tree), false, "embers take time");
  stepBurn(tree, 2, treeEmberContacts());
  assert.ok(["head", "leftArm", "rightArm"].includes(/** @type {string} */ (tree.origin)));
});

test("pig sear: burns down into cooked porkchop / bacon only", () => {
  const pig = touchFlame(createBurnState("pig"), "torso");
  stepBurn(pig, 30);
  assert.equal(pig.ai, "down");
  assert.ok(pig.drops.includes("cooked_porkchop"));
  for (const d of pig.drops) assert.ok(/** @type {readonly string[]} */ (PIG_SEAR_DROPS).includes(d), d);
  assert.ok(!pig.drops.some(d => /organ|occult|raw/.test(d)));
});

test("deterministic: same inputs, same result", () => {
  const run = () => exportBurnSnapshot(stepBurn(touchFlame(createBurnState(), "rightLeg"), 5.35));
  assert.deepEqual(run(), run());
});

test("multiplayer snapshots round-trip and clients stay in step", () => {
  const server = touchFlame(createBurnState(), "leftArm");
  stepBurn(server, 2.75);
  const snap = exportBurnSnapshot(server);
  assert.ok(JSON.stringify(snap).length < 260, "compact: " + JSON.stringify(snap).length);
  const a = applyBurnSnapshot(JSON.parse(JSON.stringify(snap)));
  const b = applyBurnSnapshot(JSON.parse(JSON.stringify(snap)));
  assert.deepEqual(exportBurnSnapshot(a), snap);
  for (const z of BURN_ZONES) assert.equal(zoneStage(a.zones[z]), zoneStage(server.zones[z]), z);
  assert.equal(a.ai, server.ai);
  assert.equal(a.origin, "leftArm");
  assert.deepEqual(a.ignitionOrder, server.ignitionOrder);
  stepBurn(a, 1.5); stepBurn(b, 1.5);
  assert.deepEqual(exportBurnSnapshot(a), exportBurnSnapshot(b));
  // Quantised client stays close to the exact server.
  const exact = stepBurn(cloneBurnState(server), 1.5);
  for (const z of BURN_ZONES) assert.equal(a.zones[z].burning, exact.zones[z].burning, z);

  const pig = applyBurnSnapshot(exportBurnSnapshot(stepBurn(touchFlame(createBurnState("pig"), "head"), 30)));
  assert.equal(pig.kind, "pig");
  assert.equal(pig.ai, "down");
  assert.ok(pig.drops.length > 0);
});
