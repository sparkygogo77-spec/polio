// Covers: src/features/play/momentumKnockback.ts
import assert from "node:assert/strict";
import test from "node:test";
import { simulateShot, MOMENTUM_SIM_SPEC } from "../src/features/play/momentumKnockback.ts";

/** @import { Caliber, MomentumTarget, HitZone } from "../src/features/play/momentumKnockback.ts" */
/** @type {MomentumTarget} */
const zombie = { mob: "zombie", zone: "chest", vx: -5, vz: 0 };
/**
 * @param {Caliber} round
 * @param {Partial<MomentumTarget>} changes
 */
function shoot(round, changes = {}) {
  const [hit] = simulateShot(round, [{ ...zombie, ...changes }]);
  assert.ok(hit);
  return hit;
}

test("a charging zombie carries a penetrating 9mm forward", () => {
  const hit = shoot("9mm");
  assert.ok(hit.penetrated && hit.vx < 0 && hit.vx > zombie.vx);
  assert.equal(hit.fall, "forward");
  assert.equal(hit.pose, "forward_stumble");
});

test("heavy rounds reverse a slow runner", () => {
  for (const round of /** @type {const} */ (["12ga_buck", ".338_awm"])) {
    const hit = shoot(round, { vx: -1 });
    assert.ok(hit.vx > 0);
    assert.equal(hit.fall, "backward");
    assert.equal(hit.pose, "backward_launch");
  }
});

test("low hit buckles forward even when a chest hit would launch", () => {
  const hit = shoot("12ga_buck", { vx: -1, zone: "legs" });
  assert.equal(hit.pose, "leg_buckle");
  assert.equal(hit.fall, "forward");
});

test("energy carries through in order and stops at zero", () => {
  const line = [zombie, zombie, zombie];
  const [first, second] = simulateShot(".338_awm", line);
  assert.ok(first && second);
  assert.equal(second.incoming, first.residual);
  assert.ok(second.incoming > 0 && second.incoming < first.incoming);
  assert.ok(second.impulse < first.impulse);
  const weak = simulateShot("9mm", line);
  assert.equal(weak.length, 2);
  assert.ok(weak[1]);
  assert.equal(weak[1].residual, 0);
  assert.deepEqual(weak[1].events, ["blood"]);
});

test("villager recoil uses only blood and bone effects", () => {
  for (const [zone, pose] of Object.entries({
    head: "head_snap", chest: "shoulder_spin", stomach: "gut_fold", legs: "leg_buckle",
  })) {
    const hit = shoot("9mm", { mob: "villager", vx: 0, zone: /** @type {HitZone} */ (zone) });
    assert.equal(hit.pose, pose);
    assert.deepEqual(hit.events, zone === "stomach" ? ["blood"] : ["blood", "bone"]);
  }
});

test("direction is normalized, lateral motion retained and mass matters", () => {
  const target = { ...zombie, vx: 3, vz: 5 };
  const [hit] = simulateShot("9mm", [target], { x: 0, z: -4 });
  assert.ok(hit);
  assert.equal(hit.vx, 3);
  assert.equal(hit.vz, -shoot("9mm").vx);
  assert.equal(hit.fall, "forward");
  assert.ok(shoot("5.56", { mob: "brute" }).vx < shoot("5.56", { mob: "crawler" }).vx);
  assert.throws(() => simulateShot("9mm", [target], { x: 0, z: 0 }), RangeError);
  assert.deepEqual(JSON.parse(JSON.stringify(MOMENTUM_SIM_SPEC)), MOMENTUM_SIM_SPEC);
  assert.deepEqual(shoot("raygun"), shoot("raygun"));
});
