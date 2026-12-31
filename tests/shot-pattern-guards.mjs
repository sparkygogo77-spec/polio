// No server. node --import ./tests/lib/ts-resolve.mjs tests/shot-pattern-guards.mjs
// Covers: src/features/play/shotPattern.ts
import assert from "node:assert/strict";
import { energyAt, gunKick, KICKS, kickTable, shotMotion, shotPattern } from "../src/features/play/shotPattern.ts";

const NOT_REAL = [NaN, Infinity, -Infinity, undefined];
const guns = ["1911", "olympia", "awm", "deagle", "ak47", "m16", "mp5", "mp40", "glock", "railgun", "raygun", "blast"];

for (const gun of guns) {
  const row = gunKick(gun), kicks = kickTable(gun);

  /* ── shotMotion ── */
  for (const [index, slot] of [[0, 0], [5, 5], [KICKS, 0], [-1, KICKS - 1], [2.7, 2], [-0.5, 0], [-1.5, KICKS - 1], [KICKS + 3.2, 3], [1e300, 1e300 % KICKS]]) {
    assert.equal(shotMotion(gun, index).kick, kicks[slot], `${gun} shot ${index} is kick ${slot}`);
  }
  for (const bad of NOT_REAL) {
    const { strength, rand, kick } = shotMotion(gun, bad);
    assert.equal(kick, kicks[0], `${gun} shot ${bad} is the first kick`);
    assert.deepEqual([strength, rand(), rand()], [kick.strength, kick.yaw, kick.roll]);
  }

  /* ── shotPattern ── */
  const hip = shotPattern(gun, 3, 0), aimed = shotPattern(gun, 3, 1);
  assert.equal(hip.length, row.count);
  for (const bad of NOT_REAL) assert.deepEqual(shotPattern(gun, bad, 0), shotPattern(gun, 0, 0), `${gun} pattern ${bad}`);
  for (const [aim, meant] of [[-1, hip], [-Infinity, hip], [NaN, hip], [5, aimed], [Infinity, aimed]]) {
    assert.deepEqual(shotPattern(gun, 3, aim), meant, `${gun} aim ${aim}`);
  }
  for (const index of [0, 7, -4, 2.5, ...NOT_REAL]) for (const aim of [-1, 0, 0.5, 1, 5, ...NOT_REAL]) {
    for (const { x, y, energy } of shotPattern(gun, index, aim)) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x, y) <= row.cone + 1e-12, `${gun} ${index} ${aim}: inside the cone`);
      assert.equal(energy, row.energy);
    }
  }
  // Aiming pulls every pellet straight in by 22%, never across the middle.
  hip.forEach((pellet, i) => {
    assert.ok(Math.abs(aimed[i].x - pellet.x * 0.78) < 1e-12 && Math.abs(aimed[i].y - pellet.y * 0.78) < 1e-12);
  });

  /* ── energyAt ── */
  const floor = row.energy * row.floor;
  for (const dist of [NaN, undefined, -Infinity, -5, -0, 0, row.near]) assert.equal(energyAt(gun, dist), row.energy, `${gun} at ${dist}`);
  assert.equal(energyAt(gun, Infinity), floor);
  for (const dist of [row.far, row.far + 500, 1e300]) assert.ok(Math.abs(energyAt(gun, dist) - floor) < 1e-12, `${gun} at ${dist}`);
  const middle = energyAt(gun, (row.near + row.far) / 2);
  assert.ok(Math.abs(middle - (row.energy + floor) / 2) < 1e-12, `${gun} half way down`);
}

console.log(`ok  shot pattern guards: ${guns.length} guns, broken shot numbers, aim and distance`);
