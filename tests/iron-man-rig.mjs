import assert from "node:assert/strict";
import { test } from "node:test";
import {
  IRON_MAN_SIM_SPEC as spec, fitArmor, validateArmorFit, repulsorCurve, createSuit,
  stepSuit, sampleSuit, exportSuitSnapshot, applySuitSnapshot,
} from "../src/features/play/ironManRig.ts";

/** @typedef {import("../src/features/play/ironManRig.ts").SuitSnapshot} Suit */
/** @param {Suit} state @param {number} ticks */
function advance(state, ticks) {
  for (let i = 0; i < ticks; ++i) state = stepSuit(state).state;
  return state;
}

for (const body of /** @type {const} */ (["player", "armor_stand"])) {
  test(body + " has six snapped pieces and rejects displaced seams", () => {
    const fit = fitArmor(body);
    assert.deepEqual(fit, JSON.parse(JSON.stringify(spec))[body]);
    assert.deepEqual(validateArmorFit(body, fit), { valid: true, violations: [] });
    assert.equal(Object.keys(fit).length, 6);
    const bottom = body === "player" ? 24 : 23;
    assert.ok(fit.boots[0] && fit.helmet[0]);
    assert.equal(fit.boots[0][1] + fit.boots[0][4], bottom);
    assert.equal(fit.helmet[0][1], -bottom + 16);
    const boxes = Object.values(fit).flat();
    assert.equal(boxes.length, 10);
    for (const [i, box] of boxes.entries()) {
      for (const other of boxes.slice(i + 1)) {
        const [x, y, z, w, h, d] = box;
        const [a, b, c, u, v, t] = other;
        assert.ok(x + w <= a || a + u <= x || y + h <= b || b + v <= y || z + d <= c || c + t <= z);
      }
      for (const [shift, error] of /** @type {const} */ ([[-1, "gap"], [1, "clip"], [.5, "off grid"]])) {
        box[4] += shift;
        assert.match(validateArmorFit(body, fit).violations.join(), new RegExp(error));
        box[4] -= shift;
      }
    }
  });
}

test("inlaid emitter stays bounded and fades monotonically", () => {
  let last = 0, fade = 1;
  for (let i = -10; i <= 110; ++i) {
    const charge = repulsorCurve("charge", i / 100);
    const cooldown = repulsorCurve("cooldown", i / 100);
    assert.ok(charge.intensity >= last && charge.intensity <= 1);
    assert.ok(cooldown.intensity <= fade && cooldown.intensity >= 0);
    assert.ok(charge.insetPx > 0 && charge.radiusPx + charge.insetPx < 2);
    assert.equal(charge.beamWidthPx + cooldown.beamWidthPx, 0);
    last = charge.intensity;
    fade = cooldown.intensity;
  }
  assert.ok(Math.abs(fade - repulsorCurve("idle").intensity) < 1e-9);
  const pulse = repulsorCurve("fire");
  assert.ok(pulse.beamWidthPx > 0 && pulse.beamWidthPx < 1 && pulse.intensity > last);
  assert.ok(pulse.sparkKick > repulsorCurve("fire", 1).sparkKick);
});

test("boost to dual aim, brace, one 10% chip, recoil and recovery", () => {
  let s = advance(stepSuit(createSuit(), { pose: "boost" }).state, 30);
  let v = sampleSuit(s);
  assert.ok(v.leftDeg < 0 && v.bootJets === 1 && v.leftJet === 1 && v.rightJet === 1);
  let damage = 0, held = 0, peak = 0;
  for (let i = 0; i < 80; i++) {
    const result = stepSuit(s, i ? {} : { pose: "dual_fire", fire: true, unibeam: true });
    s = result.state;
    const next = sampleSuit(s);
    assert.ok(Math.abs(next.leftDeg - v.leftDeg) < 8.1);
    assert.equal(next.leftDeg, next.rightDeg);
    if (s.brace) {
      assert.equal(next.leftDeg, 90);
      held++;
    }
    if (result.blockDamage) assert.ok(next.chestBurst && next.left.beamWidthPx && next.right.beamWidthPx);
    peak = Math.max(peak, next.leftDeg);
    damage += result.blockDamage;
    v = next;
  }
  assert.equal(damage, .1);
  assert.equal(held, spec.timing.brace);
  assert.ok(peak > 90);
  assert.equal(v.leftDeg, 90);
  assert.equal(s.phase, "idle");
});

test("two server streams resume mid-charge and mid-shot without cross-talk or rewind", () => {
  for (const slot of /** @type {const} */ ([1, 2])) {
    let server = stepSuit(createSuit(slot), { pose: slot === 1 ? "fire_left" : "fire_right", fire: true }).state;
    let client = createSuit(slot);
    for (let i = 0; i < 75; i++) {
      const wire = JSON.parse(JSON.stringify(exportSuitSnapshot(server)));
      const old = client;
      client = applySuitSnapshot(client, wire);
      wire.from[0] = 300;
      assert.deepEqual(client, server);
      assert.equal(applySuitSnapshot(client, old), client);
      assert.equal(applySuitSnapshot(client, { ...wire, tick: server.tick + 1 }), client);
      assert.equal(applySuitSnapshot(client, { ...server, tick: server.tick + 1, slot: slot === 1 ? 2 : 1 }), client);
      if (server.phase === "fire") {
        const v = sampleSuit(client);
        assert.equal(v.left.beamWidthPx > 0, slot === 1);
        assert.equal(v.right.beamWidthPx > 0, slot === 2);
      }
      assert.deepEqual(stepSuit(client), stepSuit(server));
      server = stepSuit(server).state;
    }
  }
});
