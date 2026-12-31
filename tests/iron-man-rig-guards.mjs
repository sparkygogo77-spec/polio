// Bad-input guards for the Iron Man rig.
// Run: node --import ./tests/lib/ts-resolve.mjs tests/iron-man-rig-guards.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fitArmor, validateArmorFit, createSuit, stepSuit, applySuitSnapshot, exportSuitSnapshot,
} from "../src/features/play/ironManRig.ts";

const bodies = /** @type {const} */ (["player", "armor_stand"]);
const pieces = /** @type {const} */ (["helmet", "chest", "pauldrons", "arms", "legs", "boots"]);

for (const body of bodies) {
  test(body + " rejects a hole in any slot of any box", () => {
    for (const piece of pieces) {
      for (let part = 0; part < fitArmor(body)[piece].length; part++) {
        for (let slot = 0; slot < 6; slot++) {
          const fit = fitArmor(body);
          delete (/** @type {any} */ (fit[piece][part])[slot]);
          assert.deepEqual(validateArmorFit(body, fit), { valid: false, violations: [piece + " off grid"] });
        }
      }
    }
  });

  test(body + " rejects a missing box in a full-length list", () => {
    for (const piece of pieces) {
      for (let part = 0; part < fitArmor(body)[piece].length; part++) {
        const fit = fitArmor(body);
        delete fit[piece][part];
        assert.deepEqual(validateArmorFit(body, fit), { valid: false, violations: [piece + " off grid"] });
      }
    }
  });

  test(body + " rejects lists and boxes that are not arrays", () => {
    for (const bad of [undefined, null, 1, "x", { length: 1, 0: [-4, -8, -4, 8, 8, 8] }]) {
      const fit = { ...fitArmor(body), helmet: /** @type {any} */ (bad) };
      assert.deepEqual(validateArmorFit(body, fit).violations, ["helmet missing or extra part"]);
    }
    for (const bad of [null, 6, "abcdef", { ...fitArmor(body).helmet[0], length: 6 }]) {
      const fit = { ...fitArmor(body), helmet: /** @type {any} */ ([bad]) };
      assert.deepEqual(validateArmorFit(body, fit).violations, ["helmet off grid"]);
    }
    assert.ok(validateArmorFit(body).valid);
  });
}

test("a hole filled in by the array prototype is still a hole", () => {
  const fit = fitArmor("player");
  const x = fit.helmet[0]?.[0];
  delete (/** @type {any} */ (fit.helmet[0])[0]);
  Object.defineProperty(Array.prototype, 0, { value: x, configurable: true, writable: true });
  let result;
  try {
    result = validateArmorFit("player", fit);
  } finally {
    delete (/** @type {any} */ (Array.prototype)[0]);
  }
  assert.equal(result.valid, false);
});

test("empty and primitive packets leave the suit alone", () => {
  const suit = createSuit();
  const before = exportSuitSnapshot(suit);
  for (const packet of [undefined, null, 0, 1, NaN, "", "packet", true, false, 1n, Symbol("packet"), () => {}, {}, []]) {
    assert.equal(applySuitSnapshot(suit, /** @type {any} */ (packet)), suit);
  }
  assert.deepEqual(suit, before);
  const next = stepSuit(suit).state;
  assert.deepEqual(applySuitSnapshot(suit, next), next);
});

test("unknown poses are ignored, including names every object inherits", () => {
  const suits = [createSuit(), stepSuit(createSuit(), { pose: "fire_left", fire: true }).state];
  for (const suit of suits) {
    for (const pose of ["moonwalk", "toString", "constructor", "__proto__", ""]) {
      assert.deepEqual(stepSuit(suit, { pose: /** @type {any} */ (pose) }), stepSuit(suit));
    }
  }
  assert.equal(stepSuit(createSuit(), { pose: "hover" }).state.pose, "hover");
});
