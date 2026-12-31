// Covers: src/features/creatures/villagerFall.ts
// No server. node --import ./tests/lib/ts-resolve.mjs tests/villager-live-hooks.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { Ragdoll, VillagerFall, corpseHits } from "../src/features/creatures/villagerFall.ts";
import { BURN_ZONES, burningZones, saveWindowLeft } from "../src/features/play/villagerBurn.ts";

function body() {
  const root = new Group();
  for (const name of ["head", "arms", "left leg", "right leg"]) {
    const joint = new Group();
    joint.name = name;
    root.add(joint);
  }
  return { root, doll: new VillagerFall(root, [1, 0], "head", 1) };
}

test("legacy falls stay cold and release the wound callback on recovery", () => {
  const { root, doll } = body();
  assert.equal(VillagerFall, Ragdoll);
  assert.ok(corpseHits.has(root));
  doll.pose(.05, 0, 1);
  assert.equal(doll.burn, undefined);
  assert.ok(!corpseHits.has(root));
});

test("each contact starts locally and early water or rolling preserves singe marks", () => {
  for (const zone of BURN_ZONES) {
    for (const how of /** @type {const} */ (["water", "roll"])) {
      const { doll } = body();
      const state = doll.touchFlame(zone);
      assert.equal(state.origin, zone);
      assert.deepEqual(burningZones(state), [zone]);
      for (let i = 0; i < 129; i++) doll.pose(1 / 60, 0, 0);
      assert.equal(saveWindowLeft(state), .05);
      assert.ok(doll.extinguish(how));
      assert.deepEqual(burningZones(state), []);
      assert.ok(state.zones[zone].char > 0);
    }
  }
});

test("wall heat accumulates, spreads through torso and keeps ticking after settling", () => {
  const { doll } = body();
  const wall = /** @type {const} */ ([{ zone: "leftLeg", source: "burning_wall" }]);
  for (let i = 0; i < 60; i++) doll.pose(1 / 60, 0, 0, undefined, undefined, wall);
  assert.ok(doll.burn);
  assert.deepEqual(burningZones(doll.burn), ["leftLeg"]);
  for (let i = 0; i < 132; i++) doll.pose(1 / 60, 0, 0);
  assert.equal(doll.burn.t, 3.2);
  assert.deepEqual(doll.burn.ignitionOrder.slice(0, 2), ["leftLeg", "torso"]);
  assert.equal(doll.burn.ai, "panic_sprint");
  assert.equal(doll.extinguish("water"), false);
  assert.equal(body().doll.burn, undefined);
});

test("shot selection drives the corresponding joints or fall and only returns blood and bone", () => {
  const cases = /** @type {const} */ ([
    ["head", 0, "head_snap", "head", "z"],
    ["chest", 0, "shoulder_spin", "arms", "y"],
    ["stomach", 0, "gut_fold", "head", "x"],
    ["legs", 4, "leg_buckle", "left leg", "x"],
    ["chest", -3, "forward_stumble"],
    ["chest", 3, "backward_launch"],
  ]);
  for (const [zone, vx, pose, joint, axis] of cases) {
    // The fall starts each joint with a random turn as big as the shot's own, which hid the shot one run in four: hold it at none.
    const random = Math.random;
    Math.random = () => .5;
    const { root, doll } = body();
    Math.random = random;
    const hit = doll.recoil("9mm", zone, { x: 1, z: 0 }, vx);
    assert.equal(hit.pose, pose);
    assert.deepEqual(hit.events, zone === "stomach" ? ["blood"] : ["blood", "bone"]);
    doll.pose(1 / 120, 0, 0);
    if (joint && axis) {
      const pivot = root.getObjectByName(joint);
      assert.ok(pivot);
      assert.ok(Math.abs(pivot.rotation[axis]) > .01);
    } else assert.equal(Math.sign(root.rotation.z), vx < 0 ? 1 : -1);
  }
});
