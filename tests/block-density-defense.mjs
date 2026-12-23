// node tests/block-density-defense.mjs
// Covers: src/features/play/blockDensity.ts, src/features/play/defenseBuild.ts, src/features/play/ballistics.ts
import assert from "node:assert/strict";
import { BLOCK_DENSITY as density, resolvePenetration, resolveRay } from "../src/features/play/blockDensity.ts";
import { createDefenseBuild } from "../src/features/play/defenseBuild.ts";
import { penetrationPower } from "../src/features/play/ballistics.ts";

assert.equal(density.planks, density.log / 4);
const tiers = ["leaves", "glass", "wool", "drywall", "planks", "dirt", "sand", "plaster", "brick", "log", "stone", "ore"];
let previous = Infinity;
for (const block of tiers) {
  const hit = resolvePenetration(block, 1);
  assert.ok(hit.maxPenetration > 0 && hit.maxPenetration < previous, block);
  assert.equal(hit.stopsBullet, density[block] >= 1);
  previous = hit.maxPenetration;
}
for (const block of ["iron", "steel", "iron_block", "reinforced_steel", "minecraft:iron_block"]) {
  const hit = resolvePenetration(block, Number.MAX_VALUE, 0.001);
  assert.equal(hit.stopsBullet, true);
  assert.equal(hit.embedBullet, true);
  assert.equal(hit.maxPenetration, 0);
  assert.equal(hit.remainingPower, 0);
}
for (const block of ["obsidian", "bedrock"]) assert.ok(resolvePenetration(block, 1000).stopsBullet);
const shot = penetrationPower({ bulletMm: 9, power: 1 });
assert.equal(shot, 1);
assert.equal(resolveRay(["planks", "planks"], shot).stoppedAt, 1);
assert.equal(resolveRay([{ material: "oak_planks", thickness: 2 }], shot).stoppedAt, 0);
assert.equal(resolveRay(["sand", "planks"], shot).stoppedAt, 1);
assert.equal(resolveRay(["sand", "air", "planks"], shot).stoppedAt, 2);
assert.equal(resolveRay(["sand", "air", "planks"], shot).remainingPower, 0);
assert.equal(resolveRay(["planks", "air", "planks"], 1.5).remainingPower, 0.5);
const embedded = resolveRay(["glass", "iron_block", "air", "leaves"], shot);
assert.equal(embedded.embedBullet, true);
assert.equal(embedded.hits.length, 2);
for (const gun of [{ bulletMm: 18, power: 1 }, { bulletMm: 9, power: 2 }]) {
  assert.equal(resolveRay(["sand", "planks"], penetrationPower(gun)).stopsBullet, false);
}
console.log("ok  Density tiers, embedding, adjacent layers, air gaps and caliber scaling");

for (const [map, cap] of Object.entries({ nuketown: 16, hijacked: 12, arena: 24, moon_crater: 32, unknown: 0 })) {
  const kit = createDefenseBuild(map);
  const start = kit.snapshot();
  assert.equal(kit.cap, cap);
  let placed = 0;
  for (const { block, count, density: cost } of kit.inventory()) {
    assert.equal(cost, density[block]);
    assert.equal(kit.refund(block), false);
    for (let i = 0; i < count; i++) {
      assert.ok(kit.canPlace(block) && kit.consume(block));
      placed++;
    }
    assert.equal(kit.canPlace(block), false);
    assert.equal(kit.consume(block), false);
    assert.equal(kit.refund(block), count > 0);
    assert.equal(kit.consume(block), count > 0);
  }
  assert.equal(placed, cap);
  kit.refund("planks");
  const peer = createDefenseBuild(map);
  const packet = JSON.parse(JSON.stringify(kit.snapshot()));
  assert.ok(peer.restore(packet));
  assert.equal(peer.restore({ ...packet, map: "other" }), false);
  for (const invalid of [-1, 0.5, cap + 1]) {
    packet.remaining.iron_block = invalid;
    assert.equal(peer.restore(packet), false);
    assert.deepEqual(peer.snapshot(), kit.snapshot());
  }
  kit.reset();
  assert.deepEqual(kit.snapshot(), start);
}
console.log("ok  Defense limits, exhaustion, refunds, reset and multiplayer snapshot parity");
